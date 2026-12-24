// ESSI Tools — Service Worker (MV3)
// Alertas ntfy.sh aisladas por Tópico con rotación automática por guardia (08:00 / 20:00),
// sincronización en la nube vía chrome.storage.sync (cero PII, sin canales ntfy) y apertura del manual biblioteca.

const TOPIC_RE = /^[A-Za-z0-9._-]{4,128}$/;
const PII_LINE_RE = /^\s*(paciente|nombre|apellidos|dni|doc|documento|hcl|historia(\s*cl[ií]nica)?|edad)\s*:/i;

const SYNC_CFG_KEY = 'essi_sync_cfg_v1';
const SYNC_META_KEY = 'essi_sync_meta_v1';
const SYNC_CHUNK_PREFIX = 'essi_sync_c_';
const SYNC_CHUNK_MAX_BYTES = 5800;
const SYNC_TOTAL_MAX_BYTES = 92000;
const SYNC_LOCAL_WATCH_KEYS = [
  'mod_receta', 'mod_lab', 'mod_img', 'mod_hud', 'mod_monitor',
  'suite_skin', 'suite_icon_mode', 'suite_muted',
  'hud_service', 'hud_exam_mode', 'hud_custom_templates', 'hud_custom_snippets',
  'sgss_presets_backup'
];
let syncPushTimer = null;
let syncApplyingFromCloud = false;
let lastAppliedCloudTs = 0;
let lastSyncError = '';

function utf8ByteLength(str) {
  try { return new TextEncoder().encode(str).length; } catch { return str.length * 2; }
}

function splitUtf8Safe(str, maxBytes) {
  const chunks = [];
  let current = '';
  let currentBytes = 0;
  for (const ch of str) {
    const cb = utf8ByteLength(ch);
    if (currentBytes + cb > maxBytes && current) {
      chunks.push(current);
      current = ch;
      currentBytes = cb;
    } else {
      current += ch;
      currentBytes += cb;
    }
  }
  if (current || !chunks.length) chunks.push(current);
  return chunks;
}

function hasSyncStorage() {
  return Boolean(typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync);
}

function pushToCloud(force = false, overridePaquetes = null) {
  if (!hasSyncStorage()) return Promise.resolve({ ok: false, error: 'sync_unavailable' });
  return new Promise(resolve => {
    chrome.storage.local.get([...SYNC_LOCAL_WATCH_KEYS, 'cloud_sync_enabled', 'cloud_sync_ts'], (res) => {
      const data = res || {};
      if (!force && data.cloud_sync_enabled === false) {
        resolve({ ok: false, skipped: true });
        return;
      }
      const ts = Date.now();
      const cfg = {
        mod_receta: data.mod_receta !== false,
        mod_lab: data.mod_lab !== false,
        mod_img: data.mod_img !== false,
        mod_hud: data.mod_hud !== false,
        mod_monitor: data.mod_monitor !== false,
        suite_skin: String(data.suite_skin || 'light'),
        suite_icon_mode: String(data.suite_icon_mode || 'noto'),
        suite_muted: data.suite_muted === '1' ? '1' : '0',
        hud_service: String(data.hud_service || 'emergencia'),
        hud_exam_mode: data.hud_exam_mode === 'completo' ? 'completo' : 'resumido',
        ts
      };
      const payloadObj = {
        paquetes: overridePaquetes || data.sgss_presets_backup || null,
        hud_custom_templates: (data.hud_custom_templates && typeof data.hud_custom_templates === 'object') ? data.hud_custom_templates : {},
        hud_custom_snippets: Array.isArray(data.hud_custom_snippets) ? data.hud_custom_snippets : []
      };
      const rawJson = JSON.stringify(payloadObj);
      const totalBytes = utf8ByteLength(rawJson) + utf8ByteLength(JSON.stringify(cfg));
      if (totalBytes > SYNC_TOTAL_MAX_BYTES) {
        lastSyncError = `Tamaño excesivo (${Math.round(totalBytes / 1024)} KB / máx 90 KB)`;
        resolve({ ok: false, error: lastSyncError, bytes: totalBytes, maxBytes: SYNC_TOTAL_MAX_BYTES });
        return;
      }
      const chunks = splitUtf8Safe(rawJson, SYNC_CHUNK_MAX_BYTES);
      chrome.storage.sync.get([SYNC_META_KEY], (metaRes) => {
        const prevMeta = (metaRes && metaRes[SYNC_META_KEY]) || {};
        const prevCount = Number(prevMeta.chunks) || 0;
        const toSet = {
          [SYNC_CFG_KEY]: cfg,
          [SYNC_META_KEY]: { v: 1, ts, chunks: chunks.length, bytes: totalBytes }
        };
        chunks.forEach((c, i) => { toSet[`${SYNC_CHUNK_PREFIX}${i}`] = c; });
        const toRemove = [];
        for (let i = chunks.length; i < prevCount; i++) {
          toRemove.push(`${SYNC_CHUNK_PREFIX}${i}`);
        }
        chrome.storage.sync.set(toSet, () => {
          const err = chrome.runtime.lastError;
          if (err) {
            lastSyncError = err.message || 'Error guardando en sync';
            resolve({ ok: false, error: lastSyncError });
            return;
          }
          const finish = () => {
            lastSyncError = '';
            lastAppliedCloudTs = ts;
            chrome.storage.local.set({ cloud_sync_ts: ts, cloud_sync_bytes: totalBytes }, () => {
              resolve({ ok: true, ts, bytes: totalBytes, maxBytes: SYNC_TOTAL_MAX_BYTES, chunks: chunks.length });
            });
          };
          if (toRemove.length) chrome.storage.sync.remove(toRemove, finish);
          else finish();
        });
      });
    });
  });
}

function pullFromCloud(force = false) {
  if (!hasSyncStorage()) return Promise.resolve({ ok: false, error: 'sync_unavailable' });
  return new Promise(resolve => {
    chrome.storage.local.get(['cloud_sync_enabled', 'cloud_sync_ts'], (localRes) => {
      const ldata = localRes || {};
      if (!force && ldata.cloud_sync_enabled === false) {
        resolve({ ok: false, skipped: true });
        return;
      }
      const localTs = Number(ldata.cloud_sync_ts) || 0;
      chrome.storage.sync.get([SYNC_CFG_KEY, SYNC_META_KEY], (metaRes) => {
        const err1 = chrome.runtime.lastError;
        if (err1) { resolve({ ok: false, error: err1.message }); return; }
        const cfg = metaRes && metaRes[SYNC_CFG_KEY];
        const meta = metaRes && metaRes[SYNC_META_KEY];
        if (!meta || !meta.ts) {
          resolve({ ok: true, empty: true });
          return;
        }
        const cloudTs = Number(meta.ts) || 0;
        if (!force && (cloudTs <= localTs || cloudTs <= lastAppliedCloudTs)) {
          resolve({ ok: true, upToDate: true, ts: cloudTs, bytes: Number(meta.bytes) || 0 });
          return;
        }
        const count = Number(meta.chunks) || 0;
        const keys = [];
        for (let i = 0; i < count; i++) keys.push(`${SYNC_CHUNK_PREFIX}${i}`);
        chrome.storage.sync.get(keys, (chunkRes) => {
          const err2 = chrome.runtime.lastError;
          if (err2) { resolve({ ok: false, error: err2.message }); return; }
          let joined = '';
          for (let i = 0; i < count; i++) {
            const part = chunkRes && chunkRes[`${SYNC_CHUNK_PREFIX}${i}`];
            if (typeof part !== 'string') {
              resolve({ ok: false, error: 'Fragmento de sincronización incompleto' });
              return;
            }
            joined += part;
          }
          let payload = null;
          try { payload = JSON.parse(joined); } catch {
            resolve({ ok: false, error: 'Datos de nube corruptos' });
            return;
          }
          const toSave = {
            cloud_sync_ts: cloudTs,
            cloud_sync_bytes: Number(meta.bytes) || 0
          };
          if (cfg && typeof cfg === 'object') {
            ['mod_receta', 'mod_lab', 'mod_img', 'mod_hud', 'mod_monitor'].forEach(k => {
              if (typeof cfg[k] === 'boolean') toSave[k] = cfg[k];
            });
            if (['light', 'studio', 'teal', 'win95'].includes(cfg.suite_skin)) toSave.suite_skin = cfg.suite_skin;
            if (['noto', 'fluent'].includes(cfg.suite_icon_mode)) toSave.suite_icon_mode = cfg.suite_icon_mode;
            if (cfg.suite_muted === '0' || cfg.suite_muted === '1') toSave.suite_muted = cfg.suite_muted;
            if (cfg.hud_service) toSave.hud_service = String(cfg.hud_service);
            if (cfg.hud_exam_mode === 'completo' || cfg.hud_exam_mode === 'resumido') toSave.hud_exam_mode = cfg.hud_exam_mode;
          }
          if (payload && typeof payload === 'object') {
            if (payload.hud_custom_templates && typeof payload.hud_custom_templates === 'object' && !Array.isArray(payload.hud_custom_templates)) {
              toSave.hud_custom_templates = payload.hud_custom_templates;
            }
            if (Array.isArray(payload.hud_custom_snippets)) {
              toSave.hud_custom_snippets = payload.hud_custom_snippets;
            }
            if (payload.paquetes && typeof payload.paquetes === 'object') {
              toSave.sgss_presets_backup = payload.paquetes;
              toSave.sgss_pending_import = { ts: cloudTs, paquetes: payload.paquetes };
            }
          }
          syncApplyingFromCloud = true;
          lastAppliedCloudTs = cloudTs;
          lastSyncError = '';
          chrome.storage.local.set(toSave, () => {
            setTimeout(() => { syncApplyingFromCloud = false; }, 400);
            resolve({ ok: true, applied: true, ts: cloudTs, bytes: Number(meta.bytes) || 0, maxBytes: SYNC_TOTAL_MAX_BYTES });
          });
        });
      });
    });
  });
}

function scheduleCloudPush() {
  if (syncApplyingFromCloud) return;
  if (syncPushTimer) clearTimeout(syncPushTimer);
  syncPushTimer = setTimeout(() => {
    syncPushTimer = null;
    pushToCloud(false);
  }, 2500);
}

function openManualTab(section) {
  const cleanSection = String(section || '').replace(/[^a-z0-9_-]/gi, '');
  const baseUrl = chrome.runtime.getURL('manual.html');
  const targetUrl = cleanSection ? `${baseUrl}#${cleanSection}` : baseUrl;
  return new Promise(resolve => {
    if (!chrome.tabs || !chrome.tabs.create) {
      resolve({ ok: false });
      return;
    }
    chrome.tabs.query({ url: `${baseUrl}*` }, (tabs) => {
      if (!chrome.runtime.lastError && tabs && tabs.length > 0) {
        const t = tabs[0];
        chrome.tabs.update(t.id, { url: targetUrl, active: true }, () => {
          if (chrome.windows && t.windowId) {
            chrome.windows.update(t.windowId, { focused: true }, () => resolve({ ok: true }));
          } else {
            resolve({ ok: true });
          }
        });
        return;
      }
      chrome.tabs.create({ url: targetUrl }, () => {
        resolve({ ok: !chrome.runtime.lastError });
      });
    });
  });
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function normalizeTopicoSlug(raw) {
  const cleaned = String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/^t_/, '')
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 18);
  if (!cleaned || cleaned === 'default' || cleaned === 'seleccionar') return 'general';
  return cleaned;
}

function sanitizeTopicoLabel(raw, slug) {
  const cleaned = String(raw || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);
  if (!cleaned || /^\[?seleccionar\]?$/i.test(cleaned)) {
    return slug === 'general' ? 'General' : slug.toUpperCase();
  }
  return cleaned;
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

function generateShiftTopic(shiftInfo, topicoSlug = 'general') {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  const slug = normalizeTopicoSlug(topicoSlug);
  return slug === 'general'
    ? `essi-${shiftInfo.shortTag}-${hex}`
    : `essi-${shiftInfo.shortTag}-${slug}-${hex}`;
}

const ensureShiftTopicInFlight = new Map();

function ensureShiftTopic(forceRotate = false, rawScope = '', rawLabel = '', persistAsLast = false) {
  const explicitSlug = rawScope ? normalizeTopicoSlug(rawScope) : '';
  const inflightKey = explicitSlug || '__last__';
  if (!forceRotate && ensureShiftTopicInFlight.has(inflightKey)) {
    return ensureShiftTopicInFlight.get(inflightKey);
  }

  const info = getCurrentShiftInfo();
  const promise = new Promise(resolve => {
    chrome.storage.local.get(
      ['ntfy_topic', 'ntfy_shift_slot', 'ntfy_topics_by_scope', 'ntfy_last_topico_slug', 'ntfy_last_topico_label'],
      (res) => {
        const data = res || {};
        const currentSlot = String(data.ntfy_shift_slot || '').trim();
        const slotChanged = currentSlot !== info.slot;
        const topicsMap = (!slotChanged && data.ntfy_topics_by_scope && typeof data.ntfy_topics_by_scope === 'object')
          ? Object.assign({}, data.ntfy_topics_by_scope)
          : {};

        const slug = explicitSlug || normalizeTopicoSlug(data.ntfy_last_topico_slug || 'general');
        const prevEntry = topicsMap[slug];
        const label = rawLabel
          ? sanitizeTopicoLabel(rawLabel, slug)
          : (prevEntry && prevEntry.label)
            ? prevEntry.label
            : sanitizeTopicoLabel(data.ntfy_last_topico_label || '', slug);

        const existingTopic = (prevEntry && typeof prevEntry.topic === 'string')
          ? prevEntry.topic.trim()
          : (!slotChanged && slug === 'general' ? String(data.ntfy_topic || '').trim() : '');

        const needsRotate = forceRotate || slotChanged || !existingTopic || !TOPIC_RE.test(existingTopic);

        if (!needsRotate) {
          const patch = {};
          if (!prevEntry || prevEntry.label !== label) {
            topicsMap[slug] = { topic: existingTopic, label };
            patch.ntfy_topics_by_scope = topicsMap;
          }
          if (persistAsLast && explicitSlug) {
            patch.ntfy_last_topico_slug = slug;
            patch.ntfy_last_topico_label = label;
            patch.ntfy_topic = existingTopic;
          }
          const done = () => resolve({
            topic: existingTopic,
            slot: info.slot,
            label: info.label,
            rotated: false,
            topicoSlug: slug,
            topicoLabel: label,
            topicsMap
          });
          if (Object.keys(patch).length > 0) chrome.storage.local.set(patch, done);
          else done();
          return;
        }

        const nextTopic = generateShiftTopic(info, slug);
        topicsMap[slug] = { topic: nextTopic, label };
        const payload = {
          ntfy_shift_slot: info.slot,
          ntfy_topics_by_scope: topicsMap,
          ntfy_topic: nextTopic
        };
        if (persistAsLast || explicitSlug || !data.ntfy_last_topico_slug) {
          payload.ntfy_last_topico_slug = slug;
          payload.ntfy_last_topico_label = label;
        }
        chrome.storage.local.set(payload, () => {
          resolve({
            topic: nextTopic,
            slot: info.slot,
            label: info.label,
            rotated: true,
            topicoSlug: slug,
            topicoLabel: label,
            topicsMap
          });
        });
      }
    );
  }).finally(() => {
    if (ensureShiftTopicInFlight.get(inflightKey) === promise) {
      ensureShiftTopicInFlight.delete(inflightKey);
    }
  });

  if (!forceRotate) ensureShiftTopicInFlight.set(inflightKey, promise);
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

chrome.runtime.onInstalled.addListener(() => { ensureShiftTopic(false); pullFromCloud(false); });
chrome.runtime.onStartup.addListener(() => { ensureShiftTopic(false); pullFromCloud(false); });

if (chrome.storage && chrome.storage.onChanged) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && (changes[SYNC_META_KEY] || changes[SYNC_CFG_KEY])) {
      pullFromCloud(false);
      return;
    }
    if (area === 'local' && !syncApplyingFromCloud) {
      const relevant = SYNC_LOCAL_WATCH_KEYS.some(k => Object.prototype.hasOwnProperty.call(changes, k));
      if (relevant) scheduleCloudPush();
    }
  });
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.type) return;

  if (msg.type === 'SGSS_OPEN_MANUAL') {
    openManualTab(msg.section || '').then(r => sendResponse(r));
    return true;
  }

  if (msg.type === 'SGSS_CLOUD_PUSH') {
    if (msg.paquetes) {
      pushToCloud(Boolean(msg.force), msg.paquetes).then(r => sendResponse(r));
    } else if (msg.force) {
      pushToCloud(true).then(r => sendResponse(r));
    } else {
      scheduleCloudPush();
      sendResponse({ ok: true, scheduled: true });
    }
    return true;
  }

  if (msg.type === 'SGSS_CLOUD_PULL') {
    pullFromCloud(Boolean(msg.force)).then(r => sendResponse(r));
    return true;
  }

  if (msg.type === 'SGSS_CLOUD_STATUS') {
    chrome.storage.local.get(['cloud_sync_enabled', 'cloud_sync_ts', 'cloud_sync_bytes'], (res) => {
      const d = res || {};
      sendResponse({
        ok: true,
        enabled: d.cloud_sync_enabled !== false,
        lastSyncTs: Number(d.cloud_sync_ts) || 0,
        bytes: Number(d.cloud_sync_bytes) || 0,
        maxBytes: SYNC_TOTAL_MAX_BYTES,
        error: lastSyncError || ''
      });
    });
    return true;
  }

  if (msg.type === 'SGSS_GET_SHIFT_TOPIC') {
    ensureShiftTopic(
      Boolean(msg.forceRotate),
      String(msg.topicoScope || ''),
      String(msg.topicoLabel || ''),
      Boolean(msg.persistAsLast)
    ).then(res => sendResponse({ ok: true, ...res }));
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
    // Resolver el canal específico del Tópico vigente para el bloque de guardia (08:00 / 20:00)
    ensureShiftTopic(
      false,
      String(msg.topicoScope || ''),
      String(msg.topicoLabel || ''),
      false
    ).then(({ topic, rotated, label, topicoSlug, topicoLabel }) => {
      sendNtfyRequest(topic, msg.title, msg.body, sendResponse, {
        rotated,
        shiftLabel: label,
        topicoSlug,
        topicoLabel
      });
    });
    return true;
  }
});
