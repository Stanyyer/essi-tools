// Background Service Worker - ESSI / SGSS Suite (v1.2 - Cero PII)
const TOPIC_RE = /^[A-Za-z0-9._-]{4,128}$/;
const PII_LINE_RE = /^\s*(paciente|nombre|apellidos|dni|doc|documento|hcl|historia(\s*cl[ií]nica)?|edad)\s*:/i;

function sanitizeHeaderValue(text, fallback) {
  const cleaned = String(text || fallback || '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\b\d{7,}\b/g, '[REDACTADO]')
    .replace(/[^\x20-\xFF]/g, '')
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

function sendNtfyRequest(topic, title, body, sendResponse) {
  const cleanTopic = String(topic || '').trim();
  if (!cleanTopic) {
    sendResponse({ ok: false, error: 'Tópico ntfy vacío' });
    return;
  }
  if (!TOPIC_RE.test(cleanTopic)) {
    sendResponse({ ok: false, error: 'Formato de tópico inválido (use letras, números, - o _)' });
    return;
  }

  const safeTitle = sanitizeHeaderValue(title, 'SGSS: Nuevo paciente en Topico');
  const safeBody = sanitizeNtfyBody(body);

  fetch(`https://ntfy.sh/${encodeURIComponent(cleanTopic)}`, {
    method: 'POST',
    headers: {
      'Title': safeTitle,
      'Priority': 'high',
      'Tags': 'hospital,rotating_light',
      'Content-Type': 'text/plain; charset=utf-8'
    },
    body: safeBody
  })
    .then(r => sendResponse({ ok: r.ok, status: r.status }))
    .catch(err => sendResponse({ ok: false, error: String(err) }));
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.type) return;

  if (msg.type === 'SGSS_NOTIFY_LOCAL') {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      title: String(msg.title || 'SGSS: Nuevo paciente en Tópico'),
      message: String(msg.body || 'Nuevo paciente en Tópico')
    }, () => {
      const err = chrome.runtime.lastError;
      sendResponse({ ok: !err, error: err ? err.message : undefined });
    });
    return true;
  }

  if (msg.type === 'SGSS_SEND_NTFY') {
    const explicitTopic = String(msg.topic || '').trim();
    if (explicitTopic) {
      sendNtfyRequest(explicitTopic, msg.title, msg.body, sendResponse);
      return true;
    }
    chrome.storage.local.get(['ntfy_topic'], (res) => {
      const storedTopic = String((res && res.ntfy_topic) || '').trim();
      sendNtfyRequest(storedTopic, msg.title, msg.body, sendResponse);
    });
    return true; // Mantiene el canal abierto para respuesta asíncrona
  }
});
