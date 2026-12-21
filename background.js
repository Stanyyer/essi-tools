// ESSI Tools — Service Worker (MV3)
// Alertas ntfy.sh únicas por Tópico y guardia (08:00 / 20:00), filtro cero PII y log de diagnóstico sin PII.

const TOPIC_RE = /^[A-Za-z0-9._-]{4,128}$/;
const PII_LINE_RE = /^\s*(paciente|nombre|apellidos|dni|doc|documento|hcl|historia(\s*cl[ií]nica)?|edad)\s*:/i;
const MAX_DIAG_ENTRIES = 260;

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

function normalizeScopeSlug(rawSlug, rawLabel) {
  const src = String(rawSlug || rawLabel || '').trim();
  const clean = src
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  if (!clean || clean === 'seleccionar' || clean === 'default' || clean === 't-default') return 'general';
  return clean;
}

function normalizeScopeLabel(rawLabel, scopeSlug) {
  const clean = String(rawLabel || '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\b\d{7,}\b/g, '')
    .trim()
    .slice(0, 40);
  if (clean && !/^\[?\s*seleccionar\s*\]?$/i.test(clean)) return clean;
  if (scopeSlug === 'general') return 'General';
  return scopeSlug.replace(/-/g, ' ').toUpperCase();
}

function generateShiftTopic(shiftInfo, scopeSlug) {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  const tag = scopeSlug && scopeSlug !== 'general' ? `${scopeSlug}-` : '';
  return `essi-${shiftInfo.shortTag}-${tag}${hex}`;
}

const ensureShiftTopicInFlight = new Map();

function ensureShiftTopic(forceRotate = false, rawScopeSlug = '', rawScopeLabel = '') {
  const scopeSlug = normalizeScopeSlug(rawScopeSlug, rawScopeLabel);
  const scopeLabel = normalizeScopeLabel(rawScopeLabel, scopeSlug);
  const flightKey = scopeSlug;

  if (!forceRotate && ensureShiftTopicInFlight.has(flightKey)) {
    return ensureShiftTopicInFlight.get(flightKey);
  }

  const info = getCurrentShiftInfo();
  const promise = new Promise(resolve => {
    chrome.storage.local.get(['ntfy_topics_by_scope', 'ntfy_active_scope', 'ntfy_topic', 'ntfy_shift_slot'], (res) => {
      const data = res || {};
      const prevMap = (data.ntfy_topics_by_scope && typeof data.ntfy_topics_by_scope === 'object' && !Array.isArray(data.ntfy_topics_by_scope))
        ? { ...data.ntfy_topics_by_scope }
        : {};

      // Limpiar canales vencidos de turnos anteriores para mantener privacidad y orden
      const cleanMap = {};
      for (const [k, entry] of Object.entries(prevMap)) {
        if (entry && entry.slot === info.slot && entry.topic && TOPIC_RE.test(entry.topic)) {
          cleanMap[k] = entry;
        }
      }

      // Migrar canal legacy si corresponde al mismo turno y es general
      if (scopeSlug === 'general' && !cleanMap.general && data.ntfy_topic && data.ntfy_shift_slot === info.slot && TOPIC_RE.test(data.ntfy_topic)) {
        cleanMap.general = {
          topic: String(data.ntfy_topic).trim(),
          slot: info.slot,
          label: info.label,
          scopeSlug: 'general',
          scopeLabel: 'General',
          updatedAt: Date.now()
        };
      }

      const existing = cleanMap[scopeSlug];
      const needsRotate = forceRotate || !existing || !existing.topic || !TOPIC_RE.test(existing.topic) || existing.slot !== info.slot;

      let entry;
      if (!needsRotate) {
        entry = {
          ...existing,
          label: info.label,
          scopeLabel: (rawScopeLabel && normalizeScopeLabel(rawScopeLabel, scopeSlug)) || existing.scopeLabel || scopeLabel
        };
        cleanMap[scopeSlug] = entry;
      } else {
        entry = {
          topic: generateShiftTopic(info, scopeSlug),
          slot: info.slot,
          label: info.label,
          scopeSlug,
          scopeLabel,
          updatedAt: Date.now()
        };
        cleanMap[scopeSlug] = entry;
      }

      const toSet = {
        ntfy_topics_by_scope: cleanMap,
        ntfy_active_scope: { scopeSlug: entry.scopeSlug, scopeLabel: entry.scopeLabel },
        ntfy_topic: entry.topic,
        ntfy_shift_slot: info.slot
      };

      chrome.storage.local.set(toSet, () => {
        resolve({
          topic: entry.topic,
          slot: info.slot,
          label: info.label,
          rotated: needsRotate,
          scopeSlug: entry.scopeSlug,
          scopeLabel: entry.scopeLabel,
          scopes: cleanMap
        });
      });
    });
  }).finally(() => {
    if (ensureShiftTopicInFlight.get(flightKey) === promise) {
      ensureShiftTopicInFlight.delete(flightKey);
    }
  });

  if (!forceRotate) ensureShiftTopicInFlight.set(flightKey, promise);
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
  return cleaned || fallback || 'ESSI Alerta Topico';
}

function sanitizeNtfyBody(body) {
  const safeLines = String(body || '')
    .split(/\r?\n/)
    .filter(line => !PII_LINE_RE.test(line))
    .map(line => line.replace(/\b\d{7,}\b/g, '[REDACTADO]').trim())
    .filter(Boolean);
  return safeLines.length ? safeLines.join('\n') : 'Nuevo paciente en Topico';
}

function sanitizeDiagValue(val, depth = 0) {
  if (depth > 3) return '[...]';
  if (val === null || val === undefined) return val;
  if (typeof val === 'number' || typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    return val
      .replace(/\b\d{8,}\b/g, '[NUM_REDACTADO]')
      .replace(/(apellidos\s*y\s*nombres|paciente|historia\s*cl[ií]nica|dni|autogenerado|celular)\s*:\s*[^\n\r|;,]+/gi, '$1: [REDACTADO]')
      .slice(0, 260);
  }
  if (Array.isArray(val)) {
    return val.slice(0, 25).map(v => sanitizeDiagValue(v, depth + 1));
  }
  if (typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val).slice(0, 25)) {
      if (/nombre|apellido|dni|hcl|historia|paciente|celular|doc/i.test(k) && !/cod|count|len|has|selector|tag|id|name/i.test(k)) {
        out[k] = '[REDACTADO]';
      } else {
        out[k] = sanitizeDiagValue(v, depth + 1);
      }
    }
    return out;
  }
  return String(val).slice(0, 120);
}

let diagWriteChain = Promise.resolve();

function appendDiagEntry(entry) {
  const safeEntry = {
    ts: new Date().toISOString(),
    mod: sanitizeDiagValue(String(entry.mod || 'suite').slice(0, 24)),
    ev: sanitizeDiagValue(String(entry.ev || 'event').slice(0, 64)),
    path: sanitizeDiagValue(String(entry.path || '').slice(0, 120)),
    data: sanitizeDiagValue(entry.data || null)
  };
  diagWriteChain = diagWriteChain.then(() => new Promise(resolve => {
    chrome.storage.local.get(['essi_diag_logs'], (res) => {
      const list = Array.isArray(res && res.essi_diag_logs) ? res.essi_diag_logs : [];
      list.push(safeEntry);
      const trimmed = list.length > MAX_DIAG_ENTRIES ? list.slice(list.length - MAX_DIAG_ENTRIES) : list;
      chrome.storage.local.set({ essi_diag_logs: trimmed }, resolve);
    });
  })).catch(() => {});
  return diagWriteChain;
}

function sendNtfyRequest(topic, title, body, sendResponse, extraMeta = {}) {
  const cleanTopic = String(topic || '').trim();
  if (!cleanTopic || !TOPIC_RE.test(cleanTopic)) {
    sendResponse({ ok: false, error: 'Canal ntfy inválido' });
    return;
  }

  const safeTitle = sanitizeHeaderValue(title, 'ESSI: Nuevo paciente en Topico');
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

chrome.runtime.onInstalled.addListener(() => { ensureShiftTopic(false, 'general', 'General'); });
chrome.runtime.onStartup.addListener(() => { ensureShiftTopic(false, 'general', 'General'); });

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.type) return;

  if (msg.type === 'SGSS_GET_SHIFT_TOPIC') {
    ensureShiftTopic(Boolean(msg.forceRotate), msg.scopeSlug || '', msg.scopeLabel || '')
      .then(res => sendResponse({ ok: true, ...res }));
    return true;
  }

  if (msg.type === 'SGSS_NOTIFY_LOCAL') {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon48.png',
      title: String(msg.title || 'ESSI: Nuevo paciente en Tópico'),
      message: String(msg.body || 'Nuevo paciente en Tópico')
    }, () => {
      const err = chrome.runtime.lastError;
      sendResponse({ ok: !err, error: err ? err.message : undefined });
    });
    return true;
  }

  if (msg.type === 'SGSS_SEND_NTFY') {
    ensureShiftTopic(false, msg.scopeSlug || '', msg.scopeLabel || '').then(({ topic, rotated, label, scopeSlug, scopeLabel }) => {
      sendNtfyRequest(topic, msg.title, msg.body, sendResponse, { rotated, shiftLabel: label, scopeSlug, scopeLabel });
    });
    return true;
  }

  if (msg.type === 'SGSS_DIAG_PUSH') {
    appendDiagEntry({
      mod: msg.mod,
      ev: msg.ev,
      path: msg.path || (sender && sender.tab && sender.tab.url ? (() => { try { return new URL(sender.tab.url).pathname; } catch { return ''; } })() : ''),
      data: msg.data
    }).then(() => sendResponse({ ok: true }));
    return true;
  }

  if (msg.type === 'SGSS_DIAG_GET') {
    chrome.storage.local.get(['essi_diag_logs', 'ntfy_topics_by_scope', 'ntfy_active_scope', 'suite_skin', 'suite_icon_mode', 'suite_muted', 'mod_receta', 'mod_lab', 'mod_img', 'mod_hud', 'mod_monitor'], (res) => {
      const d = res || {};
      const manifest = chrome.runtime.getManifest ? chrome.runtime.getManifest() : {};
      sendResponse({
        ok: true,
        version: manifest.version || '2.9.0',
        generatedAt: new Date().toISOString(),
        config: {
          suite_skin: d.suite_skin || 'light',
          suite_icon_mode: d.suite_icon_mode || 'noto',
          suite_muted: d.suite_muted || '0',
          mod_receta: d.mod_receta !== false,
          mod_lab: d.mod_lab !== false,
          mod_img: d.mod_img !== false,
          mod_hud: d.mod_hud !== false,
          mod_monitor: d.mod_monitor !== false,
          activeScope: d.ntfy_active_scope || null,
          activeScopesCount: d.ntfy_topics_by_scope ? Object.keys(d.ntfy_topics_by_scope).length : 0
        },
        logs: Array.isArray(d.essi_diag_logs) ? d.essi_diag_logs : []
      });
    });
    return true;
  }

  if (msg.type === 'SGSS_DIAG_CLEAR') {
    chrome.storage.local.set({ essi_diag_logs: [] }, () => sendResponse({ ok: true }));
    return true;
  }
});
