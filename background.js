// ESSI Tools — Service Worker (MV3)
// Alertas ntfy.sh con rotación automática por guardia (08:00 / 20:00), filtro cero PII y respaldo local.

const TOPIC_RE = /^[A-Za-z0-9._-]{4,128}$/;
const PII_LINE_RE = /^\s*(paciente|nombre|apellidos|dni|doc|documento|hcl|historia(\s*cl[ií]nica)?|edad)\s*:/i;

function pad2(n) {
  return String(n).padStart(2, '0');
}

function getCurrentShiftInfo(nowDate = new Date()) {
  const h = nowDate.getHours();
  let base = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
  let shiftCode = '08';
  let label = 'Guardia 08:00–20:00';

  if (h >= 8 && h < 20) {
    shiftCode = '08';
    label = 'Guardia 08:00–20:00';
  } else {
    shiftCode = '20';
    label = 'Guardia 20:00–08:00';
    if (h < 8) {
      base.setDate(base.getDate() - 1);
    }
  }

  const ymd = `${base.getFullYear()}${pad2(base.getMonth() + 1)}${pad2(base.getDate())}`;
  const mmdd = `${pad2(base.getMonth() + 1)}${pad2(base.getDate())}`;
  return {
    slot: `${ymd}-${shiftCode}`,
    shortTag: `${mmdd}-${shiftCode === '08' ? 'am' : 'pm'}`,
    label
  };
}

function generateShiftTopic(shiftInfo) {
  const bytes = new Uint8Array(5);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  return `essi-${shiftInfo.shortTag}-${hex}`;
}

let ensureShiftTopicInFlight = null;

function ensureShiftTopic(forceRotate = false) {
  if (!forceRotate && ensureShiftTopicInFlight) return ensureShiftTopicInFlight;
  const info = getCurrentShiftInfo();
  const promise = new Promise(resolve => {
    chrome.storage.local.get(['ntfy_topic', 'ntfy_shift_slot'], (res) => {
      const data = res || {};
      const currentTopic = String(data.ntfy_topic || '').trim();
      const currentSlot = String(data.ntfy_shift_slot || '').trim();
      const needsRotate = forceRotate || !currentTopic || !TOPIC_RE.test(currentTopic) || currentSlot !== info.slot;

      if (!needsRotate) {
        resolve({ topic: currentTopic, slot: currentSlot, label: info.label, rotated: false });
        return;
      }

      const nextTopic = generateShiftTopic(info);
      chrome.storage.local.set({ ntfy_topic: nextTopic, ntfy_shift_slot: info.slot }, () => {
        resolve({ topic: nextTopic, slot: info.slot, label: info.label, rotated: true });
      });
    });
  }).finally(() => {
    if (ensureShiftTopicInFlight === promise) ensureShiftTopicInFlight = null;
  });

  if (!forceRotate) ensureShiftTopicInFlight = promise;
  return promise;
}

function sanitizeHeaderValue(text, fallback) {
  const cleaned = String(text || fallback || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\b\d{7,}\b/g, '[REDACTADO]')
    .replace(/[^\x20-\x7E]/g, '')
    .trim()
    .slice(0, 120);
  return cleaned || fallback || 'SGSS Alerta Topico';
}

function sanitizeNtfyBody(body) {
  const safeLines = String(body || '')
    .split(/\r?\n/)
    .filter(line => !PII_LINE_RE.test(line))
    .map(line => line.replace(/\b\d{7,}\b/g, '[REDACTADO]').trim())
    .filter(Boolean);
  return safeLines.length ? safeLines.join('\n') : 'Nuevo paciente en Topico';
}

function sendNtfyRequest(topic, title, body, sendResponse, extraMeta = {}) {
  const cleanTopic = String(topic || '').trim();
  if (!cleanTopic || !TOPIC_RE.test(cleanTopic)) {
    sendResponse({ ok: false, error: 'Canal ntfy inválido' });
    return;
  }

  const safeTitle = sanitizeHeaderValue(title, 'SGSS: Nuevo paciente en Topico');
  const safeBody = sanitizeNtfyBody(body);
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), 8000) : null;

  fetch(`https://ntfy.sh/${encodeURIComponent(cleanTopic)}`, {
    method: 'POST',
    signal: controller ? controller.signal : undefined,
    headers: {
      'Title': safeTitle,
      'Priority': 'high',
      'Tags': 'hospital,rotating_light',
      'Content-Type': 'text/plain; charset=utf-8'
    },
    body: safeBody
  })
    .then(r => {
      if (timeoutId) clearTimeout(timeoutId);
      sendResponse({ ok: r.ok, status: r.status, topic: cleanTopic, ...extraMeta });
    })
    .catch(err => {
      if (timeoutId) clearTimeout(timeoutId);
      const msg = (err && err.name === 'AbortError') ? 'Timeout de red/firewall (8s)' : String(err);
      sendResponse({ ok: false, error: msg, topic: cleanTopic, ...extraMeta });
    });
}

chrome.runtime.onInstalled.addListener(() => { ensureShiftTopic(false); });
chrome.runtime.onStartup.addListener(() => { ensureShiftTopic(false); });

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.type) return;

  if (msg.type === 'SGSS_GET_SHIFT_TOPIC') {
    ensureShiftTopic(Boolean(msg.forceRotate)).then(res => sendResponse({ ok: true, ...res }));
    return true;
  }

  if (msg.type === 'SGSS_NOTIFY_LOCAL') {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon48.png',
      title: String(msg.title || 'SGSS: Nuevo paciente en Tópico'),
      message: String(msg.body || 'Nuevo paciente en Tópico')
    }, () => {
      const err = chrome.runtime.lastError;
      sendResponse({ ok: !err, error: err ? err.message : undefined });
    });
    return true;
  }

  if (msg.type === 'SGSS_SEND_NTFY') {
    // Siempre validar que el tópico corresponda al bloque de guardia vigente (08:00 / 20:00)
    ensureShiftTopic(false).then(({ topic, rotated, label }) => {
      sendNtfyRequest(topic, msg.title, msg.body, sendResponse, { rotated, shiftLabel: label });
    });
    return true;
  }
});
