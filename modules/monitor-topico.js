(function () {
  'use strict';

  function __initMonitor() {
    // ESSI Tools — Monitor de Tópico v2.1 (Contrato real SGSS hbusatentopico)
    // - Solo monta el HUD si existe #IMAGE3
    // - Soporta grilla real SGSS table[id$="MIGRID"] (Web Component dinámico ej. W0062MIGRID)
    // - Prioriza clave única Acto Médico (input[name*="ADMEMEACTMEDNUM_"]) para DNI/CE/Pasaporte/RN
    // - Soporta recarga completa POST GeneXus en #IMAGE3 sin absorber pacientes nuevos
    // - Expiración diaria de START_TS y seenMap con TTL + protección de filas visibles
    // - Cero PII en ntfy.sh y jamás lee atributos onclick (FUGAPACIENTE expone PII en confirm)

    const CFG = {
      NTFY_TOPIC_DEFAULT: '',             // Configurable en popup.html (tópico aleatorio largo)
      REFRESH_SEC: 30,
      MAX_SEEN: 2500,
      SEEN_TTL_MS: 24 * 60 * 60 * 1000,   // 24 horas para purga de vistos no presentes en tabla
      START_MAX_AGE_MS: 24 * 60 * 60 * 1000, // Expiración máxima de base de referencia (24h / cambio de día)
      START_TOLERANCE_MS: 20 * 60 * 1000, // 20 min de tolerancia ante desfase de reloj PC vs Servidor
      PENDING_SCAN_TTL_MS: 60 * 1000,     // Ventana para reconocer recarga completa iniciada por #IMAGE3
      CHANGE_DETECT_TIMEOUT_MS: 5000,     // Tiempo máx esperando que el DOM empiece a cambiar tras clic
      STABILIZE_TIMEOUT_MS: 12000,        // Tiempo máx total esperando que la tabla termine de cargar
      STABILIZE_INTERVAL_MS: 600,
      BOOT_TIMEOUT_MS: 20000,
      HUD_HIDDEN_BY_DEFAULT: true,
      ENABLE_AUDIO: true,
      ENABLE_HIGHLIGHT: false,
      ENABLE_SCROLL: false,
      ENABLE_LOGS: true
    };

    const KEYS = {
      ENABLED: 'sgss_enabled_v22',
      START_TS: 'sgss_start_ts_v22',
      START_DAY: 'sgss_start_day_v22',
      START_SAVED_AT: 'sgss_start_saved_at_v22',
      CALIBRATED: 'sgss_calibrated_v22',
      PENDING_SCAN_TS: 'sgss_pending_scan_ts_v22',
      SEEN: 'sgss_seen_v22',
      HUD_VISIBLE: 'sgss_hud_visible_v22',
      NTFY_ENABLED: 'sgss_ntfy_enabled_v22',
      AUDIO_ENABLED: 'sgss_audio_enabled_v22'
    };

    const UI = {
      PANEL_ID: 'sgss-panel-v22',
      OPEN_ID: 'sgss-open-v22',
      STYLE_ID: 'sgss-style-v22',
      LOG_MAX: 8
    };

    let countdown = CFG.REFRESH_SEC;
    let countdownTimer = null;
    let cycleTimer = null;
    let audioCtx = null;
    let seenMap = new Map(); // Map<key, lastSeenTs>
    let scanning = false;
    let booted = false;
    let tableRoot = null;
    let lastNew = 0;
    let logLines = [];
    let notifyQueue = Promise.resolve();
    let activeNtfyTopic = CFG.NTFY_TOPIC_DEFAULT;
    let activeShiftLabel = '';
    let qrVisible = false;

    const norm = s => (s || '').replace(/\s+/g, ' ').trim();
    const lnorm = s => norm(s).toLowerCase();
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const now = () => Date.now();
    const hhmmss = () => {
      const d = new Date();
      return [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, '0')).join(':');
    };
    const getCurrentShiftSlot = (d = new Date()) => {
      const h = d.getHours();
      const base = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      let code = '08';
      if (h < 8 || h >= 20) {
        code = '20';
        if (h < 8) base.setDate(base.getDate() - 1);
      }
      const ymd = `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(base.getDate()).padStart(2, '0')}`;
      return `${ymd}-${code}`;
    };
    function diagLog(ev, data = null) {
      try {
        if (typeof window.__ESSI_DIAG_PUSH === 'function') {
          window.__ESSI_DIAG_PUSH('monitor', ev, data);
        }
      } catch {}
    }

    const findTopicoSelect = () => {
      const direct = document.querySelector('select[name="_TOPEMECOD"], #_TOPEMECOD, select[id$="_TOPEMECOD"], select[name$="_TOPEMECOD"]');
      if (direct) return direct;
      const selects = Array.from(document.querySelectorAll('select'));
      for (const sel of selects) {
        const row = sel.closest('tr, td, div');
        if (row && /t[oó]pico\s*:/i.test(row.textContent || '')) return sel;
        const opts = Array.from(sel.options || []).map(o => (o.textContent || '').toUpperCase());
        if (opts.some(t => /PEDIATRIA|MEDICINA|SHOCK TRAUMA|TRIAJE|GINECOLOGIA/.test(t))) return sel;
      }
      return null;
    };

    const getTopicoMeta = () => {
      const sel = findTopicoSelect();
      if (!sel) return { code: '', label: 'General', slug: 'general' };
      const opt = sel.selectedOptions && sel.selectedOptions[0];
      const rawLabel = opt ? (opt.textContent || '').replace(/\s+/g, ' ').trim() : '';
      const code = String(sel.value || '').trim();
      if (!rawLabel || /^\[?\s*seleccionar\s*\]?$/i.test(rawLabel)) {
        return { code, label: 'General', slug: 'general' };
      }
      const slug = rawLabel
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 28) || 'general';
      return { code, label: rawLabel, slug };
    };

    const getTopicoScope = () => {
      const meta = getTopicoMeta();
      return meta.slug && meta.slug !== 'general' ? `t_${meta.slug}` : 't_default';
    };
    const scopedKey = base => `${base}_${getTopicoScope()}`;
    const fmtTs = ts => {
      if (!ts) return '--:--';
      const d = new Date(ts);
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    };
    const escapeHtml = str => String(str || '').replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));

    let isPageUnloading = false;
    window.addEventListener('beforeunload', () => { isPageUnloading = true; });

    const lsGet = (k, fallback = null) => {
      try {
        const v = localStorage.getItem(k);
        return v === null ? fallback : v;
      } catch {
        return fallback;
      }
    };
    const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
    const lsDel = k => { try { localStorage.removeItem(k); } catch {} };

    const getEnabled = () => lsGet(KEYS.ENABLED, '1') !== '0';
    const setEnabled = v => lsSet(KEYS.ENABLED, v ? '1' : '0');
    const getHudVisible = () => lsGet(KEYS.HUD_VISIBLE, CFG.HUD_HIDDEN_BY_DEFAULT ? '0' : '1') === '1';
    const setHudVisible = v => lsSet(KEYS.HUD_VISIBLE, v ? '1' : '0');
    const getNtfyEnabled = () => lsGet(KEYS.NTFY_ENABLED, '1') !== '0';
    const setNtfyEnabled = v => lsSet(KEYS.NTFY_ENABLED, v ? '1' : '0');
    const getAudioEnabled = () => lsGet(KEYS.AUDIO_ENABLED, CFG.ENABLE_AUDIO ? '1' : '0') !== '0';
    const setAudioEnabled = v => lsSet(KEYS.AUDIO_ENABLED, v ? '1' : '0');
    const getStartTs = () => {
      const n = Number(lsGet(scopedKey(KEYS.START_TS), '0'));
      return Number.isFinite(n) && n > 0 ? n : 0;
    };
    const setStartTs = ts => lsSet(scopedKey(KEYS.START_TS), String(ts));
    const getStartDay = () => lsGet(scopedKey(KEYS.START_DAY), '') || '';
    const setStartDay = slot => lsSet(scopedKey(KEYS.START_DAY), slot);
    const getStartSavedAt = () => {
      const n = Number(lsGet(scopedKey(KEYS.START_SAVED_AT), '0'));
      return Number.isFinite(n) && n > 0 ? n : 0;
    };
    const setStartSavedAt = ts => lsSet(scopedKey(KEYS.START_SAVED_AT), String(ts));
    const isCalibrated = () => lsGet(scopedKey(KEYS.CALIBRATED), '0') === '1';
    const setCalibrated = v => lsSet(scopedKey(KEYS.CALIBRATED), v ? '1' : '0');
    const setPendingScanTs = ts => lsSet(scopedKey(KEYS.PENDING_SCAN_TS), String(ts));
    const clearPendingScanTs = () => lsDel(scopedKey(KEYS.PENDING_SCAN_TS));
    const consumePendingScan = () => {
      const ts = Number(lsGet(scopedKey(KEYS.PENDING_SCAN_TS), '0'));
      clearPendingScanTs();
      return Number.isFinite(ts) && ts > 0 && (now() - ts) <= CFG.PENDING_SCAN_TTL_MS;
    };

    function isBaseExpired() {
      const startTs = getStartTs();
      const startSlot = getStartDay();
      const savedAt = getStartSavedAt();
      if (!startTs || !startSlot) return true;
      // Usar turno de guardia (08:00/20:00) para no resetear a las 00:00 en guardia nocturna
      if (startSlot !== getCurrentShiftSlot()) return true;
      if (savedAt > 0 && (now() - savedAt) > CFG.START_MAX_AGE_MS) return true;
      return false;
    }

    function loadNtfyTopicFromStorage(forceRotate = false) {
      return new Promise(resolve => {
        const meta = getTopicoMeta();
        try {
          if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
            chrome.runtime.sendMessage({
              type: 'SGSS_GET_SHIFT_TOPIC',
              forceRotate,
              scopeSlug: meta.slug,
              scopeLabel: meta.label
            }, (res) => {
              const err = chrome.runtime.lastError;
              if (!err && res && res.ok) {
                const prev = activeNtfyTopic;
                activeNtfyTopic = String(res.topic || '').trim();
                activeShiftLabel = String(res.label || '');
                if (res.rotated && prev && prev !== activeNtfyTopic) {
                  addLog(`Nuevo canal · ${meta.label}`, 'warn');
                }
                diagLog('ntfy_topic_loaded', { scopeSlug: meta.slug, scopeLabel: meta.label, rotated: Boolean(res.rotated) });
                renderMonitorQR();
                refreshHUD();
                resolve(activeNtfyTopic);
                return;
              }
              resolve(activeNtfyTopic);
            });
            return;
          }
        } catch {
          // Extensión recargada durante la guardia: no interrumpir el auto-refresh
        }
        resolve(activeNtfyTopic);
      });
    }

    function renderMonitorQR() {
      const p = document.getElementById(UI.PANEL_ID);
      if (!p) return;
      const box = p.querySelector('.sgss-qr-box');
      if (!box) return;
      if (!qrVisible || !activeNtfyTopic || !window.EssiQR) {
        box.style.display = 'none';
        return;
      }
      const meta = getTopicoMeta();
      const url = `https://ntfy.sh/${activeNtfyTopic}`;
      const scopeTag = meta.label && meta.label !== 'General' ? `${meta.label} · ` : '';
      try {
        box.innerHTML = `<div class="sgss-qr-svg">${window.EssiQR.toSvg(url, 136, 4)}</div><div class="sgss-qr-txt">${escapeHtml(scopeTag)}${escapeHtml(activeShiftLabel || 'Guardia actual')} · Rota 08:00/20:00</div>`;
        box.style.display = 'block';
      } catch {
        box.style.display = 'none';
      }
    }

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, areaName) => {
        if (areaName !== 'local') return;
        if (changes.ntfy_topics_by_scope && changes.ntfy_topics_by_scope.newValue) {
          const meta = getTopicoMeta();
          const entry = changes.ntfy_topics_by_scope.newValue[meta.slug];
          if (entry && entry.topic && entry.topic !== activeNtfyTopic) {
            activeNtfyTopic = String(entry.topic).trim();
            if (entry.label) activeShiftLabel = String(entry.label);
            renderMonitorQR();
            refreshHUD();
            addLog(`Canal actualizado · ${meta.label}`, 'info');
          }
        }
        if (changes.suite_skin && document.documentElement) {
          document.documentElement.setAttribute('data-ar-skin', String(changes.suite_skin.newValue || 'light'));
        }
        if (changes.mod_monitor) {
          const active = changes.mod_monitor.newValue !== false;
          setEnabled(active);
          const p = document.getElementById(UI.PANEL_ID);
          const o = document.getElementById(UI.OPEN_ID);
          if (!active) {
            if (p) p.style.display = 'none';
            if (o) o.style.display = 'none';
          } else {
            if (p) p.style.display = '';
            if (o) o.style.display = '';
            if (!cycleTimer) scheduleNextCycle(CFG.REFRESH_SEC);
            refreshHUD('Vigilando');
          }
        }
      });
    }

    function loadSeen() {
      seenMap = new Map();
      const cutoff = now() - CFG.SEEN_TTL_MS;
      try {
        const parsed = JSON.parse(lsGet(scopedKey(KEYS.SEEN), '{}'));
        if (Array.isArray(parsed)) {
          const ts = now();
          for (const key of parsed) {
            if (typeof key === 'string' && key) seenMap.set(key, ts);
          }
        } else if (parsed && typeof parsed === 'object') {
          for (const [key, tsRaw] of Object.entries(parsed)) {
            const ts = Number(tsRaw);
            if (key && Number.isFinite(ts) && ts >= cutoff) {
              seenMap.set(key, ts);
            }
          }
        }
      } catch {
        seenMap = new Map();
      }
    }

    window.addEventListener('storage', (e) => {
      if (!e || e.key !== scopedKey(KEYS.SEEN) || !e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          for (const [k, v] of Object.entries(parsed)) {
            const ts = Number(v);
            if (k && Number.isFinite(ts) && (!seenMap.has(k) || seenMap.get(k) < ts)) {
              seenMap.set(k, ts);
            }
          }
        }
      } catch {}
    });

    function persistSeen(protectedKeys = []) {
      const protectedSet = new Set(protectedKeys.filter(Boolean));
      const cutoff = now() - CFG.SEEN_TTL_MS;

      // Fusionar con posibles escrituras de otra pestaña del mismo tópico antes de guardar
      try {
        const remote = JSON.parse(lsGet(scopedKey(KEYS.SEEN), '{}'));
        if (remote && typeof remote === 'object' && !Array.isArray(remote)) {
          for (const [k, v] of Object.entries(remote)) {
            const ts = Number(v);
            if (k && Number.isFinite(ts) && ts >= cutoff && (!seenMap.has(k) || seenMap.get(k) < ts)) {
              seenMap.set(k, ts);
            }
          }
        }
      } catch {}

      for (const [key, ts] of seenMap.entries()) {
        if (!protectedSet.has(key) && ts < cutoff) {
          seenMap.delete(key);
        }
      }

      if (seenMap.size > CFG.MAX_SEEN) {
        const entries = [...seenMap.entries()].sort((a, b) => a[1] - b[1]);
        const excess = seenMap.size - CFG.MAX_SEEN;
        let removed = 0;
        for (const [key] of entries) {
          if (removed >= excess) break;
          if (protectedSet.has(key)) continue;
          seenMap.delete(key);
          removed++;
        }
      }

      const obj = {};
      for (const [k, v] of seenMap.entries()) obj[k] = v;
      lsSet(scopedKey(KEYS.SEEN), JSON.stringify(obj));
    }

    const hasSeen = key => !!key && seenMap.has(key);

    function touchVisibleSeen(rows) {
      const ts = now();
      let touched = false;
      for (const row of rows) {
        if (row.key && seenMap.has(row.key)) {
          seenMap.set(row.key, ts);
          touched = true;
        }
      }
      return touched;
    }

    function rememberMany(keys, protectedKeys = []) {
      const ts = now();
      let changed = false;
      for (const key of keys) {
        if (key) {
          if (!seenMap.has(key)) changed = true;
          seenMap.set(key, ts);
        }
      }
      if (changed || protectedKeys.length > 0) {
        persistSeen(protectedKeys);
      }
    }

    const clearSeen = () => {
      seenMap = new Map();
      lsDel(scopedKey(KEYS.SEEN));
    };

    function addLog(msg, type = 'info') {
      if (!CFG.ENABLE_LOGS) return;
      const color = type === 'ok' ? '#86efac' : type === 'warn' ? '#fde68a' : type === 'err' ? '#fca5a5' : '#93c5fd';
      logLines.unshift({ msg: `${hhmmss()} ${msg}`, color });
      if (logLines.length > UI.LOG_MAX) logLines.pop();
      renderLog();
    }

    function renderLog() {
      const p = document.getElementById(UI.PANEL_ID); if (!p) return;
      const el = p.querySelector('.sgss-log'); if (!el) return;
      el.innerHTML = logLines.map(l => `<div style="color:${l.color};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(l.msg)}</div>`).join('');
    }

    function getBtn() { return document.getElementById('IMAGE3'); }

    function parseIngresoToTs(s) {
      const cleaned = norm(s);
      const m = cleaned.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
      if (!m) return 0;
      const [, dd, mm, yyyy, hh, mi, ss] = m;
      return new Date(Number(yyyy), Number(mm) - 1, Number(dd), Number(hh), Number(mi), Number(ss || 0)).getTime();
    }

    function scoreRow(cells) {
      const text = lnorm(cells.join(' | '));
      let s = 0;
      if (cells.length >= 8) s += 2;
      if (parseIngresoToTs(cells[0] || '') > 0) s += 4;
      if (/\b(d\.?n\.?i\.?|c\.?e\.?|carnet|pasap\w*|p\.?t\.?p\.?|c\.?p\.?p\.?|c\.?n\.?v\.?|r\.?n\.?|sin\s*doc|s\/d|acta|otro)\b/i.test(text)) s += 2;
      const docCell = (cells[2] || '').replace(/[^a-zA-Z0-9-]/g, '');
      if (docCell.length >= 4 || /\b\d{8,12}\b/.test(text)) s += 2;
      if (/(fuga|atendido|pendiente|espera|en atenci[oó]n|alta|observ|triaje)/i.test(text)) s += 1;
      if (/(top\.|topico|tópico|emerg|pediat|medicina|cirug|ginec|traum|shock|obst)/i.test(text)) s += 1;
      if (/apellidos y nombre paciente/i.test(text)) s -= 15;
      if (/^ingreso\b/i.test(text)) s -= 15;
      if (/tipo\s*doc/i.test(text)) s -= 10;
      return s;
    }

    function locateTableRoot(forceRescan = false) {
      if (!forceRescan && tableRoot && document.contains(tableRoot)) return tableRoot;
      tableRoot = null;

      // Prioridad 1: Grilla real de SGSS/GeneXus (prefijo WC dinámico ej. W0062MIGRID)
      const gxGrids = [...document.querySelectorAll('table[id$="MIGRID"]')];
      for (const tbl of gxGrids) {
        if (tbl.offsetParent !== null) {
          tableRoot = tbl.tBodies && tbl.tBodies.length ? tbl.tBodies[0] : tbl;
          return tableRoot;
        }
      }

      // Prioridad 2: Heurística general (compatibilidad simulador y tablas alternativas)
      const candidates = [...document.querySelectorAll('tbody, table')];
      let best = null;
      let bestScore = -1;
      for (const el of candidates) {
        const rows = [...el.querySelectorAll('tr')].slice(0, 15);
        if (!rows.length) continue;
        let score = 0;
        for (const tr of rows) {
          const cells = [...tr.querySelectorAll('td')].map(td => norm(td.innerText));
          if (!cells.length) continue;
          score += scoreRow(cells);
        }
        if (score > bestScore) {
          bestScore = score;
          best = el;
        }
      }
      if (bestScore >= 5) tableRoot = best;
      return tableRoot;
    }

    function readRowHidden(tr, pattern) {
      const inp = tr.querySelector(`input[name*="${pattern}"], input[id*="${pattern}"]`);
      return inp ? norm(inp.value) : '';
    }

    function getAllPatientRows(forceRescan = false) {
      const root = locateTableRoot(forceRescan);
      if (!root) return [];
      const trs = root.querySelectorAll('tr');
      const out = [];
      for (const tr of trs) {
        if (tr.offsetParent === null) continue;
        const tds = tr.querySelectorAll('td');
        if (!tds || tds.length < 8) continue;

        // Leer hidden inputs GeneXus por fila cuando existan (nunca leer atributos onclick por PII)
        const gxActoMed = readRowHidden(tr, 'ADMEMEACTMEDNUM_');
        const gxIngreso = readRowHidden(tr, '_FECHORING_');
        const gxDoc = readRowHidden(tr, '_DOCUMENTO_');
        const gxNombre = readRowHidden(tr, '_APENOMPAC_');
        const gxEdad = readRowHidden(tr, '_EDADATE_');
        const gxTopico = readRowHidden(tr, '_ADMEMDTOPEMEDES_');
        const gxPrioridad = readRowHidden(tr, '_ADMEMEPRIATEDESCOR_');
        const gxEstado = readRowHidden(tr, '_ESTPEEDES_');

        const cells = [];
        for (const td of tds) cells.push(norm(td.innerText));

        const ingreso = gxIngreso || cells[0] || '';
        const ingresoTs = parseIngresoToTs(ingreso);
        const nombre = gxNombre || cells[3] || '';

        // En SGSS real (13 cols) col[2] trae "Tipo + Nro" unificados; en simulador legacy col[1]=Tipo, col[2]=Nro
        const docSource = gxDoc || cells[2] || '';
        const rawDocClean = docSource.replace(/[^a-zA-Z0-9-]/g, '').replace(/^-+|-+$/g, '').trim();
        const rawDoc = /[a-zA-Z0-9]/.test(rawDocClean) ? rawDocClean : '';
        const fallbackDoc = (cells.join(' | ').match(/\b\d{8,12}\b/) || [])[0] || '';
        const docId = rawDoc || fallbackDoc;
        const actoMed = gxActoMed || cells[5] || '';

        const isGxStructured = Boolean(gxActoMed || gxIngreso || gxNombre);
        const score = isGxStructured ? 10 : scoreRow(cells);

        if (score < 5 || ingresoTs <= 0 || !nombre) continue;

        // Clave única: priorizar Acto Médico (único incluso para RN, CE, Pasaporte o sin DNI)
        const key = gxActoMed
          ? `ACT:${gxActoMed}`
          : `${docId || (actoMed ? `ACT:${actoMed}` : `NOM:${lnorm(nombre)}`)}__${ingreso}`;

        out.push({
          tr,
          tipoDoc: cells[1] || '',
          dni: docId,
          actoMed,
          ingreso,
          nombre,
          edad: gxEdad || cells[4] || '',
          hcl: actoMed,
          topico: gxTopico || cells[6] || '',
          prioridad: gxPrioridad || cells[7] || '',
          estado: gxEstado || cells[8] || '',
          hasLabReady: Boolean(tr.querySelector('a[onclick*="VERRESULTADO"]')),
          ingresoTs,
          key,
          top: tr.getBoundingClientRect().top
        });
      }
      out.sort((a, b) => a.top - b.top);
      return out;
    }

    // Obtiene la hora de referencia priorizando el reloj de la tabla del servidor SGSS
    function computeAnchorTimestamp(rows) {
      const validTs = (rows || []).map(r => r.ingresoTs).filter(ts => ts > 0);
      if (validTs.length > 0) {
        return Math.max(...validTs);
      }
      return now();
    }

    function rolloverDailyIfNeeded(rows) {
      const slot = getCurrentShiftSlot();
      if (getStartDay() === slot) return;
      const anchorTs = Math.max(getStartTs(), computeAnchorTimestamp(rows));
      setStartTs(anchorTs);
      setStartDay(slot);
      setStartSavedAt(now());
      persistSeen((rows || []).map(r => r.key));
      addLog(`Cambio de turno aplicado · ${slot}`, 'info');
    }

    let audioUnlockBound = false;
    function ensureAudio() {
      if (!getAudioEnabled()) return;
      try {
        if (!audioCtx) {
          const Ctx = window.AudioContext || window.webkitAudioContext;
          audioCtx = new Ctx();
        }
        if (audioCtx.state === 'suspended') {
          audioCtx.resume().catch(() => {});
        }
        if (!audioUnlockBound) {
          audioUnlockBound = true;
          const unlock = () => {
            if (audioCtx && audioCtx.state === 'suspended') {
              audioCtx.resume().catch(() => {});
            }
          };
          document.addEventListener('pointerdown', unlock, { passive: true });
          document.addEventListener('keydown', unlock, { passive: true });
        }
      } catch {}
    }

    function playToneNow() {
      if (!audioCtx || audioCtx.state !== 'running') return false;
      try {
        const t = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(820, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.exponentialRampToValueAtTime(0.06, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(t); osc.stop(t + 0.16);
        return true;
      } catch {
        return false;
      }
    }

    function beep() {
      if (!getAudioEnabled()) return;
      ensureAudio();
      if (!audioCtx) return;
      if (audioCtx.state === 'running') {
        playToneNow();
        return;
      }
      audioCtx.resume().then(() => {
        if (!playToneNow()) addLog('Audio bloqueado por navegador · alerta local enviada', 'warn');
      }).catch(() => {
        addLog('Audio bloqueado hasta 1 clic · alerta local enviada', 'warn');
      });
    }

    function injectStyle() {
      if (document.getElementById(UI.STYLE_ID)) return;
      if (document.documentElement && !document.documentElement.getAttribute('data-ar-skin')) {
        document.documentElement.setAttribute('data-ar-skin', localStorage.getItem('ar_skin_v3') || 'light');
      }
      const s = document.createElement('style');
      s.id = UI.STYLE_ID;
      s.textContent = `
        #${UI.PANEL_ID}{position:fixed;left:16px;bottom:16px;z-index:2147483647;width:292px;max-width:calc(100vw - 32px);max-height:calc(100vh - 32px);overflow-y:auto;border-radius:12px;padding:10px 11px;font-family:"IBM Plex Sans","Segoe UI",system-ui,sans-serif;box-sizing:border-box;transition:background .15s ease,color .15s ease}
        #${UI.PANEL_ID} button:focus-visible,#${UI.OPEN_ID}:focus-visible{outline:2px solid #3b5bdb;outline-offset:2px}
        #${UI.PANEL_ID}.hidden{display:none}
        #${UI.PANEL_ID} .hdr-row{display:flex;align-items:center;justify-content:space-between;gap:6px;padding-bottom:6px;margin-bottom:7px;border-bottom:1px solid rgba(148,163,184,.28);font-size:12px;font-weight:800;letter-spacing:.4px;text-transform:uppercase}
        #${UI.PANEL_ID} .btn-close-x{width:24px;height:22px;padding:0;border-radius:6px;font-size:14px;line-height:1;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
        #${UI.PANEL_ID} .top-row{display:flex;align-items:center;gap:10px}
        #${UI.PANEL_ID} .icon-wrap{width:44px;height:44px;flex:0 0 44px;display:grid;place-items:center;border-radius:10px}
        #${UI.PANEL_ID} .meta{display:flex;flex-direction:column;gap:3px;min-width:0}
        #${UI.PANEL_ID} .count{font-family:"JetBrains Mono",Consolas,monospace;font-size:23px;font-weight:600;line-height:1;letter-spacing:-.6px;font-variant-numeric:tabular-nums}
        #${UI.PANEL_ID} .status{font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
        #${UI.PANEL_ID} .badge{display:inline-block;font-size:10.5px;padding:2px 8px;border-radius:999px;color:#fff;font-weight:700;width:fit-content}
        #${UI.PANEL_ID} .bar-wrap{margin-top:8px;height:5px;border-radius:999px;overflow:hidden}
        #${UI.PANEL_ID} .bar{width:0%;height:100%;transition:width 1s linear}
        #${UI.PANEL_ID} .subline{margin-top:7px;font-size:11px;display:flex;justify-content:space-between;font-weight:600;font-variant-numeric:tabular-nums}
        #${UI.PANEL_ID} .ntfy-row{margin-top:6px;display:flex;align-items:center;gap:6px;font-size:11px;cursor:pointer;font-weight:600}
        #${UI.PANEL_ID} .ntfy-topic-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0;font-family:"JetBrains Mono",Consolas,monospace;font-size:10.5px}
        #${UI.PANEL_ID} .sgss-qr-box{display:none;margin-top:7px;padding:7px;border-radius:8px;background:#fff;border:1px solid #cbd5e1;text-align:center;color:#0f172a;animation:sgssFadeIn .14s ease-out}
        @keyframes sgssFadeIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}
        #${UI.PANEL_ID} .sgss-qr-svg{display:inline-flex}
        #${UI.PANEL_ID} .sgss-qr-txt{margin-top:4px;font-size:10.5px;color:#334155;font-weight:600}
        #${UI.PANEL_ID} .sgss-log{margin-top:7px;font-family:"JetBrains Mono",Consolas,monospace;font-size:10.5px;line-height:1.45;max-height:84px;overflow:hidden;padding-top:5px}
        #${UI.PANEL_ID} .actions{margin-top:8px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px}
        #${UI.PANEL_ID} .actions button{border-radius:7px;padding:5px 3px;font-size:10.5px;font-weight:600;cursor:pointer;white-space:nowrap;font-family:inherit}
        #${UI.OPEN_ID}{position:fixed;left:16px;bottom:16px;z-index:2147483646;width:44px;height:44px;min-width:44px;min-height:44px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;padding:0;margin:0;line-height:1;border-radius:50%;cursor:pointer;font-size:19px;transition:transform .16s ease}
        #${UI.OPEN_ID}:hover{transform:scale(1.07)}
        #${UI.OPEN_ID}.hide{display:none}
        .sgss-new-row{background-color:#fff59d !important;outline:2px solid #d32f2f !important}

        /* SKIN 1: STUDIO LIGHT (Predeterminado) */
        html[data-ar-skin="light"] #${UI.PANEL_ID}{background:#ffffff;color:#0f172a;border:1px solid #cbd5e1;box-shadow:0 18px 40px -8px rgba(15,23,42,.22)}
        html[data-ar-skin="light"] #${UI.PANEL_ID} .icon-wrap{background:#f1f5f9;border:1px solid #e2e8f0}
        html[data-ar-skin="light"] #${UI.PANEL_ID} .count{color:#2b44b8}
        html[data-ar-skin="light"] #${UI.PANEL_ID} .status, html[data-ar-skin="light"] #${UI.PANEL_ID} .subline, html[data-ar-skin="light"] #${UI.PANEL_ID} .ntfy-row{color:#334155}
        html[data-ar-skin="light"] #${UI.PANEL_ID} .bar-wrap{background:#cbd5e1}
        html[data-ar-skin="light"] #${UI.PANEL_ID} .bar{background:linear-gradient(90deg,#3b5bdb,#10b981)}
        html[data-ar-skin="light"] #${UI.PANEL_ID} .sgss-log{border-top:1px solid #cbd5e1;background:#0f172a;border-radius:6px;padding:5px 6px}
        html[data-ar-skin="light"] #${UI.PANEL_ID} .actions button, html[data-ar-skin="light"] #${UI.PANEL_ID} .btn-close-x{background:linear-gradient(180deg,#fff,#f8fafc);color:#1e293b;border:1px solid #94a3b8}
        html[data-ar-skin="light"] #${UI.PANEL_ID} .actions button:hover, html[data-ar-skin="light"] #${UI.PANEL_ID} .btn-close-x:hover{border-color:#3b5bdb;color:#2b44b8}
        html[data-ar-skin="light"] #${UI.OPEN_ID}{background:linear-gradient(135deg,#3b5bdb,#2b44b8);color:#fff;border:1px solid #1e3a8a;box-shadow:0 8px 22px rgba(30,58,138,.36)}

        /* SKIN 2: STUDIO DARK */
        html[data-ar-skin="studio"] #${UI.PANEL_ID}{background:linear-gradient(#121824,#121824) padding-box,linear-gradient(135deg,rgba(255,255,255,.28),rgba(99,102,241,.42),rgba(255,255,255,.06)) border-box;color:#f1f5f9;border:1px solid transparent;box-shadow:0 16px 36px -6px rgba(0,0,0,.7)}
        html[data-ar-skin="studio"] #${UI.PANEL_ID} .icon-wrap{background:#182234;border:1px solid rgba(255,255,255,.1)}
        html[data-ar-skin="studio"] #${UI.PANEL_ID} .count{background:linear-gradient(135deg,#818cf8,#34d399);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}
        html[data-ar-skin="studio"] #${UI.PANEL_ID} .status, html[data-ar-skin="studio"] #${UI.PANEL_ID} .subline, html[data-ar-skin="studio"] #${UI.PANEL_ID} .ntfy-row{color:#cbd5e1}
        html[data-ar-skin="studio"] #${UI.PANEL_ID} .bar-wrap{background:rgba(255,255,255,.08)}
        html[data-ar-skin="studio"] #${UI.PANEL_ID} .bar{background:linear-gradient(90deg,#6366f1,#34d399)}
        html[data-ar-skin="studio"] #${UI.PANEL_ID} .sgss-log{border-top:1px solid rgba(255,255,255,.08)}
        html[data-ar-skin="studio"] #${UI.PANEL_ID} .actions button, html[data-ar-skin="studio"] #${UI.PANEL_ID} .btn-close-x{background:linear-gradient(180deg,#253352,#1a253d);color:#e2e8f0;border:1px solid rgba(255,255,255,.14)}
        html[data-ar-skin="studio"] #${UI.OPEN_ID}{background:#121824;color:#818cf8;border:1px solid rgba(129,140,248,.5);box-shadow:0 10px 26px rgba(0,0,0,.6)}

        /* SKIN 3: TEAL SGSS */
        html[data-ar-skin="teal"] #${UI.PANEL_ID}{background:linear-gradient(180deg,rgba(8,30,40,.95),rgba(4,15,20,.98));color:#e0f7fa;border:1px solid rgba(77,208,225,.45);border-radius:8px;box-shadow:0 12px 32px rgba(0,0,0,.72)}
        html[data-ar-skin="teal"] #${UI.PANEL_ID} .icon-wrap{background:rgba(13,59,76,.6);border:1px solid rgba(77,208,225,.3)}
        html[data-ar-skin="teal"] #${UI.PANEL_ID} .count{color:#00e5ff}
        html[data-ar-skin="teal"] #${UI.PANEL_ID} .status, html[data-ar-skin="teal"] #${UI.PANEL_ID} .subline, html[data-ar-skin="teal"] #${UI.PANEL_ID} .ntfy-row{color:#b2ebf2}
        html[data-ar-skin="teal"] #${UI.PANEL_ID} .bar-wrap{background:rgba(77,208,225,.15)}
        html[data-ar-skin="teal"] #${UI.PANEL_ID} .bar{background:linear-gradient(90deg,#00e5ff,#00e676)}
        html[data-ar-skin="teal"] #${UI.PANEL_ID} .sgss-log{border-top:1px solid rgba(77,208,225,.22)}
        html[data-ar-skin="teal"] #${UI.PANEL_ID} .actions button, html[data-ar-skin="teal"] #${UI.PANEL_ID} .btn-close-x{background:linear-gradient(180deg,#104458,#092a38);color:#e0f7fa;border:1px solid rgba(77,208,225,.32);border-radius:5px}
        html[data-ar-skin="teal"] #${UI.OPEN_ID}{background:#051720;color:#00e5ff;border:1px solid rgba(0,229,255,.55);box-shadow:0 10px 26px rgba(0,0,0,.7)}

        /* SKIN 4: WIN95 CLASSIC */
        html[data-ar-skin="win95"] #${UI.PANEL_ID}{background:#c0c0c0;color:#000;border-radius:0;border-top:2px solid #fff;border-left:2px solid #fff;border-right:2px solid #808080;border-bottom:2px solid #808080;box-shadow:1px 1px 0 1px #000;font-family:Tahoma,"MS Sans Serif",sans-serif}
        html[data-ar-skin="win95"] #${UI.PANEL_ID} .icon-wrap{background:#dfdfdf;border-radius:0;border:1px inset #808080}
        html[data-ar-skin="win95"] #${UI.PANEL_ID} .count{color:#000080}
        html[data-ar-skin="win95"] #${UI.PANEL_ID} .bar-wrap{background:#fff;border:1px inset #808080;border-radius:0}
        html[data-ar-skin="win95"] #${UI.PANEL_ID} .bar{background:#000080}
        html[data-ar-skin="win95"] #${UI.PANEL_ID} .sgss-log{background:#000;border:2px inset #808080;padding:4px 5px}
        html[data-ar-skin="win95"] #${UI.PANEL_ID} .actions button, html[data-ar-skin="win95"] #${UI.PANEL_ID} .btn-close-x{background:#c0c0c0;color:#000;border-radius:0;border-top:2px solid #fff;border-left:2px solid #fff;border-right:2px solid #808080;border-bottom:2px solid #808080}
        html[data-ar-skin="win95"] #${UI.OPEN_ID}{background:#c0c0c0;color:#000080;border:2px outset #fff}
        @media (prefers-reduced-motion: reduce){#${UI.PANEL_ID},#${UI.PANEL_ID} *,#${UI.OPEN_ID}{animation:none !important;transition:none !important}}
      `;
      (document.head || document.documentElement).appendChild(s);
    }

    function buildHUD() {
      if (!document.body) return;
      injectStyle();
      let panel = document.getElementById(UI.PANEL_ID);
      if (!panel) {
        panel = document.createElement('div');
        panel.id = UI.PANEL_ID;
        panel.setAttribute('role', 'region');
        panel.setAttribute('aria-label', 'MONITOR DE TÓPICO');
        if (!getHudVisible()) panel.classList.add('hidden');
        panel.innerHTML = `
          <div class="hdr-row">
            <span>MONITOR DE TÓPICO</span>
            <button type="button" class="btn-close-x btn-hide" aria-label="Minimizar Monitor de Tópico" title="Minimizar">×</button>
          </div>
          <div class="top-row">
            <div class="icon-wrap"><svg class="sgss-bell" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 8c-5.5 0-10 4.5-10 10v5.2c0 1.9-.7 3.8-2 5.1l-1.7 1.8c-.8.8-.2 2.1 1 2.1h25.4c1.2 0 1.8-1.3 1-2.1L36 28.3c-1.3-1.3-2-3.2-2-5.1V18c0-5.5-4.5-10-10-10z" fill="#f59e0b"/><circle cx="24" cy="34" r="2.4" fill="#fde68a"/></svg></div>
            <div class="meta"><div class="count">${CFG.REFRESH_SEC}s</div><div class="status" aria-live="polite">Iniciando...</div><div class="badge" style="background:rgba(31,41,55,.55)">Sin nuevos</div></div>
          </div>
          <div class="bar-wrap"><div class="bar"></div></div>
          <div class="subline"><span>Base: <span class="start-hhmm">--:--</span></span><span>Vistos: <span class="seen-count">0</span></span></div>
          <div class="ntfy-row" title="Clic para activar o pausar alertas al celular"><span class="ntfy-topic-label"></span><span class="ntfy-state">ON</span></div>
          <div class="sgss-qr-box"></div>
          <div class="sgss-log"></div>
          <div class="actions"><button type="button" class="btn-toggle">Pausar</button><button type="button" class="btn-audio">Mutear</button><button type="button" class="btn-now">Actualizar</button><button type="button" class="btn-qr">Generar QR</button><button type="button" class="btn-test">Probar</button><button type="button" class="btn-reset">Reset</button></div>
        `;
        document.body.appendChild(panel);
      }
      let open = document.getElementById(UI.OPEN_ID);
      if (!open) {
        open = document.createElement('button');
        open.type = 'button';
        open.id = UI.OPEN_ID;
        open.title = 'Abrir Monitor de Tópico';
        open.setAttribute('aria-label', 'Abrir Monitor de Tópico');
        open.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>';
        if (getHudVisible()) open.classList.add('hide');
        document.body.appendChild(open);
      }
      bindUI();
      refreshHUD('Iniciando...');
    }

    function bindUI() {
      const p = document.getElementById(UI.PANEL_ID);
      const ob = document.getElementById(UI.OPEN_ID);
      if (!p || !ob) return;

      p.querySelector('.btn-toggle').onclick = () => {
        setEnabled(!getEnabled());
        refreshHUD(getEnabled() ? 'Vigilando' : 'Pausado');
        addLog(getEnabled() ? 'Reanudado' : 'Pausado', 'warn');
        if (getEnabled() && !cycleTimer) scheduleNextCycle(CFG.REFRESH_SEC);
      };
      p.querySelector('.btn-audio').onclick = () => {
        setAudioEnabled(!getAudioEnabled());
        ensureAudio();
        if (getAudioEnabled()) beep();
        addLog(`Audio ${getAudioEnabled() ? 'ON' : 'OFF'}`, getAudioEnabled() ? 'ok' : 'warn');
        refreshHUD(getAudioEnabled() ? 'Audio ON' : 'Audio OFF');
      };
      p.querySelector('.btn-now').onclick = async () => {
        addLog('Refresh manual', 'info');
        await doScan(true);
      };
      p.querySelector('.btn-qr').onclick = async () => {
        qrVisible = !qrVisible;
        if (qrVisible) await loadNtfyTopicFromStorage(false);
        renderMonitorQR();
      };
      p.querySelector('.btn-test').onclick = () => sendTestNtfy();
      p.querySelector('.btn-reset').onclick = () => {
        const rows = getAllPatientRows(true);
        const anchorTs = computeAnchorTimestamp(rows);
        setStartTs(anchorTs);
        setStartDay(getCurrentShiftSlot());
        setStartSavedAt(now());
        setCalibrated(rows.length > 0);
        clearSeen();
        if (rows.length > 0) {
          const keys = rows.map(r => r.key);
          rememberMany(keys, keys);
        }
        lastNew = 0;
        addLog(
          rows.length > 0
            ? `Base reseteada ${fmtTs(anchorTs)} · ${rows.length} pac.`
            : 'Base reseteada · tabla vacía, calibrará luego',
          'warn'
        );
        refreshHUD('Base reseteada');
      };
      p.querySelector('.btn-hide').onclick = () => {
        qrVisible = false;
        renderMonitorQR();
        setHudVisible(false);
        p.classList.add('hidden');
        ob.classList.remove('hide');
      };
      p.querySelector('.ntfy-row').onclick = () => {
        setNtfyEnabled(!getNtfyEnabled());
        addLog(`ntfy ${getNtfyEnabled() ? 'ON' : 'OFF'}`, getNtfyEnabled() ? 'ok' : 'warn');
        refreshHUD(getNtfyEnabled() ? 'ntfy ON' : 'ntfy OFF');
      };
      ob.onclick = () => {
        ensureAudio();
        setHudVisible(true);
        p.classList.remove('hidden');
        ob.classList.add('hide');
      };
    }

    function refreshHUD(status) {
      const p = document.getElementById(UI.PANEL_ID);
      const ob = document.getElementById(UI.OPEN_ID);
      if (!p || !ob) return;
      const enabled = getEnabled();
      const st = status !== undefined ? status : (enabled ? (lastNew > 0 ? `Nuevos: ${lastNew}` : 'Vigilando') : 'Pausado');
      p.querySelector('.count').textContent = `${countdown}s`;
      p.querySelector('.status').textContent = st;
      p.querySelector('.btn-toggle').textContent = enabled ? 'Pausar' : 'Reanudar';
      p.querySelector('.btn-audio').textContent = getAudioEnabled() ? 'Mutear' : 'Quitar mute';
      p.querySelector('.start-hhmm').textContent = getStartTs() ? fmtTs(getStartTs()) : '--:--';
      p.querySelector('.seen-count').textContent = String(seenMap.size);
      const hdrTitle = p.querySelector('.hdr-row span');
      if (hdrTitle) {
        const meta = getTopicoMeta();
        hdrTitle.textContent = (meta.label && meta.label !== 'General') ? `MONITOR · ${meta.label}` : 'MONITOR DE TÓPICO';
      }
      const topicEl = p.querySelector('.ntfy-topic-label');
      if (topicEl) {
        topicEl.textContent = activeNtfyTopic ? activeNtfyTopic : 'Generando canal...';
      }
      const ntfyState = p.querySelector('.ntfy-state');
      if (ntfyState) {
        const active = getNtfyEnabled() && !!activeNtfyTopic;
        ntfyState.textContent = !getNtfyEnabled() ? 'OFF' : (activeNtfyTopic ? 'ON' : 'LOCAL');
        ntfyState.style.color = active ? '#34d399' : (getNtfyEnabled() ? '#fbbf24' : '#f87171');
      }
      const badge = p.querySelector('.badge');
      if (!enabled) {
        badge.textContent = 'Pausado';
        badge.style.background = 'rgba(107,114,128,.55)';
      } else if (lastNew > 0) {
        badge.textContent = `Nuevos: ${lastNew}`;
        badge.style.background = 'linear-gradient(135deg,rgba(245,158,11,.65),rgba(239,68,68,.55))';
      } else {
        badge.textContent = 'Sin nuevos';
        badge.style.background = 'rgba(31,41,55,.55)';
      }
      const pct = ((CFG.REFRESH_SEC - countdown) / CFG.REFRESH_SEC) * 100;
      p.querySelector('.bar').style.width = `${Math.max(0, Math.min(100, pct))}%`;
      if (getHudVisible()) {
        p.classList.remove('hidden');
        ob.classList.add('hide');
      } else {
        p.classList.add('hidden');
        ob.classList.remove('hide');
      }
    }

    function sendLocalNotification(title, body) {
      try {
        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
          chrome.runtime.sendMessage({ type: 'SGSS_NOTIFY_LOCAL', title, body }, () => {
            void chrome.runtime.lastError;
          });
        }
      } catch {}
    }

    function sendNtfy(title, body, cb) {
      if (!getNtfyEnabled()) {
        addLog('ntfy desactivado · solo alerta local', 'info');
        if (cb) cb(false);
        return;
      }
      notifyQueue = notifyQueue.then(() => new Promise(resolve => {
        try {
          const meta = getTopicoMeta();
          const topic = String(activeNtfyTopic || '').trim();
          if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
            chrome.runtime.sendMessage({
              type: 'SGSS_SEND_NTFY',
              topic,
              scopeSlug: meta.slug,
              scopeLabel: meta.label,
              title,
              body
            }, (r) => {
              const err = chrome.runtime.lastError;
              const ok = !err && Boolean(r && r.ok);
              if (r && r.topic && r.topic !== activeNtfyTopic) {
                activeNtfyTopic = String(r.topic).trim();
                renderMonitorQR();
                refreshHUD();
              }
              addLog(
                ok ? `ntfy OK ${r.status || 200}` : `ntfy ERROR ${(err && err.message) || (r && (r.status || r.error)) || 'red'}`,
                ok ? 'ok' : 'err'
              );
              diagLog('ntfy_send', { scopeSlug: meta.slug, ok, status: r && r.status });
              if (cb) cb(ok);
              resolve();
            });
          } else {
            addLog('ntfy no disponible', 'err');
            if (cb) cb(false);
            resolve();
          }
        } catch {
          addLog('ntfy exception', 'err');
          if (cb) cb(false);
          resolve();
        }
      }));
    }

    // CERO PII: Jamás envía nombres, iniciales, DNI/CE ni HCL fuera del navegador
    function notifyNewPatients(nuevos, allRows) {
      const count = nuevos.length;
      const meta = getTopicoMeta();
      const scopeTag = (meta.label && meta.label !== 'General') ? ` [${meta.label}]` : '';
      const enEspera = (allRows || []).filter(r => /pendiente|espera/i.test(r.estado)).length || (allRows ? allRows.length : count);
      const title = count === 1
        ? `ESSI${scopeTag}: Nuevo paciente en Topico`
        : `ESSI${scopeTag}: ${count} nuevos pacientes en Topico`;
      const body = [
        count === 1
          ? `Nuevo paciente en ${meta.label || 'Topico'} · En espera: ${enEspera}`
          : `${count} nuevos pacientes en ${meta.label || 'Topico'} · En espera: ${enEspera}`,
        `Total en lista: ${allRows ? allRows.length : count}`,
        `Hora alerta: ${hhmmss()}`
      ].join('\n');

      // Respaldo offline inmediato (notificación local del sistema operativo)
      sendLocalNotification(title, body);
      // Notificación remota sin PII (si el tópico está configurado y activo)
      sendNtfy(title, body);
    }

    function sendTestNtfy() {
      const meta = getTopicoMeta();
      const scopeTag = (meta.label && meta.label !== 'General') ? ` [${meta.label}]` : '';
      const title = `ESSI${scopeTag} Prueba Monitor`;
      const body = `Prueba operativa · ${meta.label || 'Topico'}\nSin datos de pacientes\nHora: ${hhmmss()}`;
      addLog(`Enviando prueba (${meta.label})...`, 'info');
      sendLocalNotification(title, body);
      sendNtfy(title, body, ok => refreshHUD(ok ? 'Prueba enviada' : 'Sin respuesta ntfy'));
    }

    function seedSeenFromCurrent() {
      const rows = getAllPatientRows(true);
      if (rows.length > 0) {
        const keys = rows.map(r => r.key);
        rememberMany(keys, keys);
      }
      refreshHUD();
      return rows;
    }

    function clearHighlights() {
      if (!CFG.ENABLE_HIGHLIGHT) return;
      document.querySelectorAll('.sgss-new-row').forEach(el => el.classList.remove('sgss-new-row'));
    }

    function highlightRow(row) {
      if (!CFG.ENABLE_HIGHLIGHT || !row || !row.tr) return;
      row.tr.classList.add('sgss-new-row');
      if (CFG.ENABLE_SCROLL) {
        try { row.tr.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch {}
      }
    }

    function buildSnapshot(rows) {
      return rows.slice(0, 12).map(r => `${r.key}_${r.estado}`).join('||');
    }

    // Evalúa las filas actuales contra seenMap (usado en doScan y tras recarga completa)
    function evaluateRows(rows, source = 'scan') {
      if (!rows.length) {
        lastNew = 0;
        rolloverDailyIfNeeded([]);
        refreshHUD('Sin filas');
        addLog(source === 'scan' ? 'Tabla vacía tras refresh' : 'Tabla vacía en espera', 'info');
        return 0;
      }

      const visibleKeys = rows.map(r => r.key);
      touchVisibleSeen(rows);

      // Si el monitor arrancó con la tabla vacía, calibra el reloj base con la primera carga real del servidor
      if (!isCalibrated()) {
        const anchorTs = computeAnchorTimestamp(rows);
        setStartTs(anchorTs);
        setStartDay(getCurrentShiftSlot());
        setStartSavedAt(now());
        setCalibrated(true);
        addLog(`Reloj base calibrado: ${fmtTs(anchorTs)}`, 'ok');
      }

      // Una vez sembrado seenMap con los pacientes iniciales de este tópico, cualquier Acto Médico
      // no visto previamente en esta guardia es un ingreso nuevo (incluso si esperó >20 min en Triaje).
      const cutoff24h = now() - CFG.SEEN_TTL_MS;
      const candidates = rows
        .filter(r => Boolean(r.key) && (r.ingresoTs <= 0 || r.ingresoTs >= cutoff24h))
        .sort((a, b) => (a.ingresoTs || 0) - (b.ingresoTs || 0));

      const nuevos = candidates.filter(r => !hasSeen(r.key));

      if (!nuevos.length) {
        persistSeen(visibleKeys);
        lastNew = 0;
        refreshHUD('Sin nuevos');
        addLog(`Sin nuevos · ${candidates.length} en lista`, 'ok');
        rolloverDailyIfNeeded(rows);
        return 0;
      }

      rememberMany(nuevos.map(r => r.key), visibleKeys);
      lastNew = nuevos.length;

      for (const row of nuevos) {
        highlightRow(row);
        addLog(`NUEVO ${row.ingreso || '--:--'} · P:${row.prioridad || '-'} · ${row.estado || '-'}`, 'warn');
      }
      beep();
      notifyNewPatients(nuevos, rows);
      refreshHUD(`Nuevos: ${nuevos.length}`);
      rolloverDailyIfNeeded(rows);
      return nuevos.length;
    }

    // Espera inteligente en 2 fases (observando la tabla, no mutaciones ajenas de document.body)
    async function waitForStableRows(beforeSnap) {
      const startTime = now();
      const changeDeadline = startTime + CFG.CHANGE_DETECT_TIMEOUT_MS;
      const totalDeadline = startTime + CFG.STABILIZE_TIMEOUT_MS;

      let tableMutated = false;
      const obsTarget = locateTableRoot(true);
      const observer = new MutationObserver(() => { tableMutated = true; });

      if (obsTarget) {
        observer.observe(obsTarget, { childList: true, subtree: true, characterData: true });
      }

      try {
        while (now() < changeDeadline) {
          if (isPageUnloading) return null;
          await wait(250);
          if (isPageUnloading) return null;
          const currentRows = getAllPatientRows(true);
          const currentSnap = buildSnapshot(currentRows);
          if (tableMutated || currentSnap !== beforeSnap) {
            break;
          }
        }

        let prevSnap = null;
        while (now() < totalDeadline) {
          if (isPageUnloading) return null;
          await wait(CFG.STABILIZE_INTERVAL_MS);
          if (isPageUnloading) return null;
          const rows = getAllPatientRows(true);
          const snap = buildSnapshot(rows);
          if (prevSnap !== null && snap === prevSnap) {
            return rows;
          }
          prevSnap = snap;
        }

        return isPageUnloading ? null : getAllPatientRows(true);
      } finally {
        observer.disconnect();
      }
    }

    async function doScan(manual = false) {
      if (scanning) {
        addLog('Scan omitido: ya en curso', 'warn');
        return;
      }
      if (!getEnabled() && !manual) return;

      const btn = getBtn();
      if (!btn) {
        refreshHUD('Sin botón');
        addLog('Sin botón IMAGE3', 'err');
        return;
      }
      if (btn.disabled || btn.getAttribute('disabled') !== null) {
        addLog('IMAGE3 deshabilitado', 'warn');
        return;
      }

      scanning = true;
      clearHighlights();
      refreshHUD('Actualizando');

      try {
        await loadNtfyTopicFromStorage(false);
        const preClickRows = getAllPatientRows(true);
        const beforeSnap = buildSnapshot(preClickRows);

        // Marca intención de escaneo antes de clicar #IMAGE3 por si GeneXus hace recarga completa
        setPendingScanTs(now());
        btn.click();

        const rows = await waitForStableRows(beforeSnap);
        if (isPageUnloading || rows === null) return;
        clearPendingScanTs();
        evaluateRows(rows, 'scan');
      } catch (e) {
        if (!isPageUnloading) clearPendingScanTs();
        addLog(`Error scan: ${e.message || e}`, 'err');
        refreshHUD('Error scan');
      } finally {
        scanning = false;
      }
    }

    function startCountdown() {
      if (countdownTimer) clearInterval(countdownTimer);
      countdownTimer = setInterval(() => {
        if (!getEnabled()) {
          refreshHUD('Pausado');
          return;
        }
        countdown--;
        if (countdown < 0) countdown = CFG.REFRESH_SEC;
        refreshHUD();
      }, 1000);
    }

    function scheduleNextCycle(delaySec) {
      if (cycleTimer) clearTimeout(cycleTimer);
      cycleTimer = setTimeout(async () => {
        cycleTimer = null;
        if (getEnabled()) {
          countdown = CFG.REFRESH_SEC;
          await doScan(false);
        }
        scheduleNextCycle(CFG.REFRESH_SEC);
      }, delaySec * 1000);
    }

    // Verifica primero la existencia de #IMAGE3 antes de montar el HUD
    async function waitForBootReady() {
      const deadline = now() + CFG.BOOT_TIMEOUT_MS;
      while (now() < deadline) {
        if (document.body && getBtn()) {
          locateTableRoot(true);
          return true;
        }
        await wait(400);
      }
      return false;
    }

    function initScopeSession(wasPendingReload = false) {
      loadSeen();
      const expired = isBaseExpired();
      const hasExistingSession = !expired || (wasPendingReload && getStartTs() > 0);

      if (!hasExistingSession) {
        clearSeen();
        const initialRows = seedSeenFromCurrent();
        const anchorTs = computeAnchorTimestamp(initialRows);
        setStartTs(anchorTs);
        setStartDay(getCurrentShiftSlot());
        setStartSavedAt(now());
        setCalibrated(initialRows.length > 0);

        addLog(`Base turno: ${fmtTs(anchorTs)}`, 'ok');
        addLog(
          initialRows.length > 0
            ? `Pacientes iniciales: ${initialRows.length}`
            : 'Tabla vacía al inicio · calibrará al primer ingreso',
          initialRows.length > 0 ? 'ok' : 'warn'
        );
      } else {
        const currentRows = getAllPatientRows(true);
        addLog(
          wasPendingReload ? 'Recarga #IMAGE3 detectada: evaluando...' : `Base activa ${fmtTs(getStartTs())}: verificando...`,
          'info'
        );
        evaluateRows(currentRows, wasPendingReload ? 'post-reload' : 'boot-check');
      }
    }

    async function boot() {
      if (booted) return;
      booted = true;

      if (document.readyState === 'loading') {
        await new Promise(r => document.addEventListener('DOMContentLoaded', r, { once: true }));
      }

      // Requisito 1: NO llamar a buildHUD() si no existe #IMAGE3
      const ready = await waitForBootReady();
      if (!ready) {
        booted = false;
        return;
      }

      await loadNtfyTopicFromStorage();
      buildHUD();
      ensureAudio();
      const bootMeta = getTopicoMeta();
      addLog(`Monitor v2.9 · ${bootMeta.label}`, 'info');
      diagLog('boot', { scopeSlug: bootMeta.slug, scopeLabel: bootMeta.label, rows: getAllPatientRows(true).length });

      const topSel = findTopicoSelect();
      if (topSel) {
        topSel.addEventListener('change', () => {
          setTimeout(async () => {
            await loadNtfyTopicFromStorage(false);
            initScopeSession(false);
            refreshHUD();
          }, 300);
        });
      }

      const wasPendingReload = consumePendingScan();
      initScopeSession(wasPendingReload);

      countdown = CFG.REFRESH_SEC;
      startCountdown();
      scheduleNextCycle(CFG.REFRESH_SEC);
      refreshHUD(lastNew > 0 ? `Nuevos: ${lastNew}` : 'Vigilando');
      addLog('Monitor activo', 'ok');
    }

    boot();
  }

  let monitorBooted = false;
  const bootMonitorOnce = () => {
    if (monitorBooted) return;
    monitorBooted = true;
    __initMonitor();
  };

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(['mod_monitor'], (res) => {
      if (res && res.mod_monitor === false) return;
      bootMonitorOnce();
    });
    if (chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes.mod_monitor && changes.mod_monitor.newValue !== false) {
          bootMonitorOnce();
        }
      });
    }
  } else {
    bootMonitorOnce();
  }
})();
