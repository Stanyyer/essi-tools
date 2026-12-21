(function () {
  'use strict';

  // Puente compartido de la Suite SGSS (run_at: document_start, all_frames: true):
  // 1) Sincroniza Apariencia Global (suite_skin, suite_icon_mode, suite_muted) y fuentes locales en top y subframes.
  // 2) Permite Exportar/Importar JSON de paquetes personalizados en vivo en cualquier pantalla del SGSS.
  if (window.__sgssPresetBridgeInstalled) return;
  window.__sgssPresetBridgeInstalled = true;
  const IS_TOP_FRAME = window === window.top;

  function injectLocalFonts() {
    try {
      if (document.getElementById('essi-local-fonts')) return;
      if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.getURL) return;
      const sansUrl = chrome.runtime.getURL('data/fonts/IBMPlexSans-latin.woff2');
      const monoUrl = chrome.runtime.getURL('data/fonts/JetBrainsMono-latin.woff2');
      const st = document.createElement('style');
      st.id = 'essi-local-fonts';
      st.textContent = `
        @font-face {
          font-family: "IBM Plex Sans";
          font-style: normal;
          font-weight: 400 700;
          font-display: swap;
          src: url("${sansUrl}") format("woff2");
        }
        @font-face {
          font-family: "JetBrains Mono";
          font-style: normal;
          font-weight: 500 600;
          font-display: swap;
          src: url("${monoUrl}") format("woff2");
        }
      `;
      (document.head || document.documentElement).appendChild(st);
    } catch {}
  }
  injectLocalFonts();

  const VALID_SKINS = ['studio', 'light', 'teal', 'win95'];
  const VALID_ICONS = ['noto', 'fluent'];

  const APPEAR_LS = {
    skin: 'ar_skin_v3',
    icon: 'ar_icon_mode_v41',
    muted: 'ar_muted_v3'
  };

  const PRESET_LS_KEYS = {
    receta: {
      custom_packs: 'ar_custom_packs_v3',
      deleted_defaults: 'ar_deleted_defaults_v3',
      diccionario_custom: 'ar_diccionario_custom_v3'
    },
    laboratorio: {
      custom_packs: 'al_custom_packs',
      deleted_defaults: 'al_deleted_defaults',
      img_custom_packs: 'al_img_custom_packs',
      img_deleted_defaults: 'al_img_deleted_defaults',
      diccionario_custom: 'al_diccionario_custom'
    }
  };

  function safeLsGet(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  function applyAppearanceToPage(skin, iconMode, muted, emitEvent = true) {
    try {
      if (skin && VALID_SKINS.includes(skin)) {
        try { localStorage.setItem(APPEAR_LS.skin, skin); } catch {}
        if (document.documentElement) {
          document.documentElement.setAttribute('data-ar-skin', skin);
        }
      }
      if (iconMode && VALID_ICONS.includes(iconMode)) {
        try { localStorage.setItem(APPEAR_LS.icon, iconMode); } catch {}
      }
      if (muted !== undefined && muted !== null) {
        try { localStorage.setItem(APPEAR_LS.muted, (muted === '1' || muted === true) ? '1' : '0'); } catch {}
      }
      if (emitEvent) {
        window.dispatchEvent(new CustomEvent('sgss-appearance-changed', {
          detail: {
            skin: safeLsGet(APPEAR_LS.skin) || 'light',
            iconMode: safeLsGet(APPEAR_LS.icon) || 'noto',
            muted: safeLsGet(APPEAR_LS.muted) || '0'
          }
        }));
      }
    } catch {}
  }

  // Aplicar atributo de skin inmediato desde localStorage para evitar parpadeo visual (Claro por defecto)
  try {
    const initialLocalSkin = safeLsGet(APPEAR_LS.skin);
    if (document.documentElement) {
      document.documentElement.setAttribute(
        'data-ar-skin',
        VALID_SKINS.includes(initialLocalSkin) ? initialLocalSkin : 'light'
      );
    }
  } catch {}

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(['suite_skin', 'suite_icon_mode', 'suite_muted', 'sgss_pending_import'], (res) => {
      const data = res || {};
      const toSeed = {};

      let skin = data.suite_skin;
      if (!VALID_SKINS.includes(skin)) {
        const lsSkin = safeLsGet(APPEAR_LS.skin);
        skin = VALID_SKINS.includes(lsSkin) ? lsSkin : 'light';
        if (IS_TOP_FRAME) toSeed.suite_skin = skin;
      }

      let iconMode = data.suite_icon_mode;
      if (!VALID_ICONS.includes(iconMode)) {
        const lsIcon = safeLsGet(APPEAR_LS.icon);
        iconMode = VALID_ICONS.includes(lsIcon) ? lsIcon : 'noto';
        if (IS_TOP_FRAME) toSeed.suite_icon_mode = iconMode;
      }

      let muted = data.suite_muted;
      if (muted !== '0' && muted !== '1') {
        muted = safeLsGet(APPEAR_LS.muted) === '1' ? '1' : '0';
        if (IS_TOP_FRAME) toSeed.suite_muted = muted;
      }

      if (IS_TOP_FRAME && Object.keys(toSeed).length > 0) {
        chrome.storage.local.set(toSeed);
      }

      applyAppearanceToPage(skin, iconMode, muted, true);

      if (IS_TOP_FRAME && data.sgss_pending_import && data.sgss_pending_import.paquetes) {
        if (applyPagePresets(data.sgss_pending_import.paquetes)) {
          chrome.storage.local.remove('sgss_pending_import');
          window.dispatchEvent(new CustomEvent('sgss-presets-imported'));
        }
      }
    });

    if (chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local') return;
        const newSkin = changes.suite_skin ? changes.suite_skin.newValue : null;
        const newIcon = changes.suite_icon_mode ? changes.suite_icon_mode.newValue : null;
        const newMute = changes.suite_muted ? changes.suite_muted.newValue : null;
        if (newSkin !== null || newIcon !== null || newMute !== null) {
          applyAppearanceToPage(newSkin, newIcon, newMute, true);
        }
        if (IS_TOP_FRAME && changes.sgss_pending_import && changes.sgss_pending_import.newValue && changes.sgss_pending_import.newValue.paquetes) {
          if (applyPagePresets(changes.sgss_pending_import.newValue.paquetes)) {
            chrome.storage.local.remove('sgss_pending_import');
            window.dispatchEvent(new CustomEvent('sgss-presets-imported'));
          }
        }
      });
    }
  }

  function safeParseJson(raw, fallback) {
    if (!raw) return fallback;
    try {
      const parsed = JSON.parse(raw);
      return parsed !== null && typeof parsed === 'object' ? parsed : fallback;
    } catch {
      return fallback;
    }
  }

  function readPagePresets() {
    const out = { receta: {}, laboratorio: {} };
    try {
      out.receta.custom_packs = safeParseJson(safeLsGet(PRESET_LS_KEYS.receta.custom_packs), {});
      out.receta.deleted_defaults = safeParseJson(safeLsGet(PRESET_LS_KEYS.receta.deleted_defaults), []);
      out.receta.diccionario_custom = safeParseJson(safeLsGet(PRESET_LS_KEYS.receta.diccionario_custom), {});
      out.laboratorio.custom_packs = safeParseJson(safeLsGet(PRESET_LS_KEYS.laboratorio.custom_packs), {});
      out.laboratorio.deleted_defaults = safeParseJson(safeLsGet(PRESET_LS_KEYS.laboratorio.deleted_defaults), []);
      out.laboratorio.img_custom_packs = safeParseJson(safeLsGet(PRESET_LS_KEYS.laboratorio.img_custom_packs), {});
      out.laboratorio.img_deleted_defaults = safeParseJson(safeLsGet(PRESET_LS_KEYS.laboratorio.img_deleted_defaults), []);
      out.laboratorio.diccionario_custom = safeParseJson(safeLsGet(PRESET_LS_KEYS.laboratorio.diccionario_custom), {});
    } catch {}
    return out;
  }

  function applyPagePresets(paquetes) {
    if (!paquetes || typeof paquetes !== 'object') return false;
    let applied = false;
    try {
      if (paquetes.receta && typeof paquetes.receta === 'object') {
        const r = paquetes.receta;
        if (r.custom_packs && typeof r.custom_packs === 'object' && !Array.isArray(r.custom_packs)) {
          localStorage.setItem(PRESET_LS_KEYS.receta.custom_packs, JSON.stringify(r.custom_packs));
          applied = true;
        }
        if (Array.isArray(r.deleted_defaults)) {
          localStorage.setItem(PRESET_LS_KEYS.receta.deleted_defaults, JSON.stringify(r.deleted_defaults));
          applied = true;
        }
        if (r.diccionario_custom && typeof r.diccionario_custom === 'object' && !Array.isArray(r.diccionario_custom)) {
          localStorage.setItem(PRESET_LS_KEYS.receta.diccionario_custom, JSON.stringify(r.diccionario_custom));
          applied = true;
        }
      }
      if (paquetes.laboratorio && typeof paquetes.laboratorio === 'object') {
        const l = paquetes.laboratorio;
        if (l.custom_packs && typeof l.custom_packs === 'object' && !Array.isArray(l.custom_packs)) {
          localStorage.setItem(PRESET_LS_KEYS.laboratorio.custom_packs, JSON.stringify(l.custom_packs));
          applied = true;
        }
        if (Array.isArray(l.deleted_defaults)) {
          localStorage.setItem(PRESET_LS_KEYS.laboratorio.deleted_defaults, JSON.stringify(l.deleted_defaults));
          applied = true;
        }
        if (l.img_custom_packs && typeof l.img_custom_packs === 'object' && !Array.isArray(l.img_custom_packs)) {
          localStorage.setItem(PRESET_LS_KEYS.laboratorio.img_custom_packs, JSON.stringify(l.img_custom_packs));
          applied = true;
        }
        if (Array.isArray(l.img_deleted_defaults)) {
          localStorage.setItem(PRESET_LS_KEYS.laboratorio.img_deleted_defaults, JSON.stringify(l.img_deleted_defaults));
          applied = true;
        }
        if (l.diccionario_custom && typeof l.diccionario_custom === 'object' && !Array.isArray(l.diccionario_custom)) {
          localStorage.setItem(PRESET_LS_KEYS.laboratorio.diccionario_custom, JSON.stringify(l.diccionario_custom));
          applied = true;
        }
      }
    } catch {
      return false;
    }
    return applied;
  }

  // =========================================================================
  // DIAGNÓSTICO UNIFICADO (.log SIN PII) Y DETECCIÓN DE TÓPICO ACTIVO
  // =========================================================================
  function findTopicoSelectOnPage() {
    const direct = document.querySelector('select[name="_TOPEMECOD"], #_TOPEMECOD, select[id$="_TOPEMECOD"], select[name$="_TOPEMECOD"]');
    if (direct) return direct;
    const selects = Array.from(document.querySelectorAll('select'));
    for (const sel of selects) {
      const row = sel.closest('tr, td, div');
      const rowTxt = row ? (row.textContent || '') : '';
      if (/t[oó]pico\s*:/i.test(rowTxt)) return sel;
      const opts = Array.from(sel.options || []).map(o => (o.textContent || '').toUpperCase());
      if (opts.some(t => /PEDIATRIA|MEDICINA|SHOCK TRAUMA|TRIAJE|GINECOLOGIA/.test(t))) return sel;
    }
    return null;
  }

  function readActiveTopicoFromPage() {
    const sel = findTopicoSelectOnPage();
    if (!sel) return null;
    const opt = sel.selectedOptions && sel.selectedOptions[0];
    const label = opt ? (opt.textContent || '').replace(/\s+/g, ' ').trim() : '';
    const code = String(sel.value || '').trim();
    if (!label || /^\[?\s*seleccionar\s*\]?$/i.test(label)) {
      return { code: '', label: 'General', slug: 'general', selectId: sel.id || '', selectName: sel.name || '' };
    }
    const slug = label
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28) || 'general';
    return { code, label, slug, selectId: sel.id || '', selectName: sel.name || '' };
  }

  function diagPush(mod, ev, data = null) {
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage({
          type: 'SGSS_DIAG_PUSH',
          mod: String(mod || 'suite'),
          ev: String(ev || 'event'),
          path: String(location.pathname || ''),
          data
        }, () => { void chrome.runtime.lastError; });
      }
    } catch {}
  }
  window.__ESSI_DIAG_PUSH = diagPush;

  function captureSanitizedDomSnapshot() {
    const isVis = el => {
      if (!el) return false;
      try {
        const st = window.getComputedStyle(el);
        return st.display !== 'none' && st.visibility !== 'hidden' && el.offsetParent !== null;
      } catch { return false; }
    };
    const safeTxt = s => String(s || '')
      .replace(/\s+/g, ' ')
      .replace(/\b\d{8,}\b/g, '[NUM]')
      .trim()
      .slice(0, 180);

    const errViewers = Array.from(document.querySelectorAll('.ErrorViewer, #gxErrorViewer, span[id*="ERROR"], div[id*="Error"]'))
      .filter(isVis)
      .map(el => ({ id: el.id || '', cls: String(el.className || '').slice(0, 40), text: safeTxt(el.innerText || el.textContent) }))
      .filter(x => x.text);

    const keyFields = Array.from(document.querySelectorAll(
      'input[id*="MATCOD"], input[id*="CPSCOD"], input[id*="SOLEX"], select[id*="SOLEX"], select[name*="TOPEME"], #IMAGE3, img[id*="BUSDES"], input[name*="BTN"], input[type="button"], input[type="submit"], button[id*="BTN"]'
    )).slice(0, 45).map(el => ({
      tag: el.tagName,
      id: el.id || '',
      name: el.name || '',
      type: el.type || '',
      val: (el.tagName === 'INPUT' && (el.type === 'button' || el.type === 'submit'))
        ? safeTxt(el.value)
        : (/(CPSCOD|MATCOD|TIPEXA|TOPEME)/i.test((el.id || '') + (el.name || '')) ? safeTxt(el.value) : (el.value ? '[HAS_VAL]' : '')),
      vis: isVis(el),
      dis: Boolean(el.disabled)
    }));

    const tables = Array.from(document.querySelectorAll('table[id*="GRILLA"], table[id*="GRID"], table.Grid, table.WorkWith'))
      .slice(0, 12)
      .map(t => ({ id: t.id || '', cls: String(t.className || '').slice(0, 40), rows: t.querySelectorAll('tr').length, vis: isVis(t) }));

    const topicoSel = findTopicoSelectOnPage();
    const topicoInfo = topicoSel ? {
      id: topicoSel.id || '',
      name: topicoSel.name || '',
      cls: String(topicoSel.className || '').slice(0, 40),
      selected: readActiveTopicoFromPage(),
      optionsCount: topicoSel.options ? topicoSel.options.length : 0,
      options: Array.from(topicoSel.options || []).slice(0, 20).map(o => ({ v: String(o.value || ''), t: safeTxt(o.textContent) }))
    } : null;

    const headers = Array.from(document.querySelectorAll('.sgss-section-header, .Title, .SectionTitle, span[id*="TITULO"], span[id*="SUBTITULO"]'))
      .filter(isVis)
      .map(el => safeTxt(el.innerText || el.textContent))
      .filter(Boolean)
      .slice(0, 10);

    return {
      pathname: String(location.pathname || ''),
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      skin: document.documentElement ? (document.documentElement.getAttribute('data-ar-skin') || '') : '',
      headers,
      errorViewers: errViewers,
      topicoSelect: topicoInfo,
      tables,
      keyFields,
      mountedPanels: {
        receta: Boolean(document.getElementById('ar-panel')),
        lab: Boolean(document.getElementById('al-panel')),
        hud: Boolean(document.getElementById('ess-glass-hud')),
        monitor: Boolean(document.getElementById('sgss-hud-v22'))
      }
    };
  }

  function formatDiagLogText(bgData, snapshot) {
    const lines = [];
    lines.push('============================================================');
    lines.push(`ESSI TOOLS · DIAGNÓSTICO TÉCNICO (SIN DATOS DE PACIENTES)`);
    lines.push(`Versión: ${bgData.version || '?'} | Fecha: ${bgData.generatedAt || new Date().toISOString()}`);
    lines.push('============================================================');
    lines.push('');
    lines.push('[CONFIGURACIÓN]');
    lines.push(JSON.stringify(bgData.config || {}, null, 2));
    if (snapshot) {
      lines.push('');
      lines.push('[PANTALLA ACTIVA (SNAPSHOT DOM SIN PII)]');
      lines.push(JSON.stringify(snapshot, null, 2));
    }
    lines.push('');
    lines.push(`[EVENTOS RECIENTES (${(bgData.logs || []).length})]`);
    for (const item of (bgData.logs || [])) {
      const dataStr = item.data !== null && item.data !== undefined ? ` | ${JSON.stringify(item.data)}` : '';
      lines.push(`${item.ts} [${item.mod}] ${item.ev} (${item.path || '-'})${dataStr}`);
    }
    return lines.join('\n') + '\n';
  }

  window.__ESSI_EXPORT_DIAG_LOG = function exportDiagLogFromPage(downloadFile = true) {
    return new Promise(resolve => {
      try {
        if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) {
          resolve({ ok: false, text: '' });
          return;
        }
        chrome.runtime.sendMessage({ type: 'SGSS_DIAG_GET' }, async (res) => {
          const err = chrome.runtime.lastError;
          if (err || !res || !res.ok) {
            resolve({ ok: false, text: '' });
            return;
          }
          const snap = captureSanitizedDomSnapshot();
          const text = formatDiagLogText(res, snap);
          let copied = false;
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              await navigator.clipboard.writeText(text);
              copied = true;
            }
          } catch {}
          if (downloadFile) {
            try {
              const d = new Date();
              const pad = n => String(n).padStart(2, '0');
              const fname = `essi-tools-diag-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.log`;
              const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = fname;
              document.body.appendChild(a);
              a.click();
              a.remove();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            } catch {}
          }
          resolve({ ok: true, copied, text });
        });
      } catch {
        resolve({ ok: false, text: '' });
      }
    });
  };

  if (IS_TOP_FRAME && typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
      if (!msg || !msg.type) return;
      if (msg.type === 'SGSS_APPLY_APPEARANCE') {
        applyAppearanceToPage(msg.skin || null, msg.iconMode || null, msg.muted !== undefined ? msg.muted : null, true);
        sendResponse({ ok: true });
        return;
      }
      if (msg.type === 'SGSS_EXPORT_PAGE_PRESETS') {
        sendResponse({ ok: true, paquetes: readPagePresets() });
        return;
      }
      if (msg.type === 'SGSS_IMPORT_PAGE_PRESETS') {
        const ok = applyPagePresets(msg.paquetes);
        if (ok) window.dispatchEvent(new CustomEvent('sgss-presets-imported'));
        sendResponse({ ok });
        return;
      }
      if (msg.type === 'SGSS_CAPTURE_DIAG_SNAPSHOT') {
        sendResponse({ ok: true, snapshot: captureSanitizedDomSnapshot() });
        return;
      }
      if (msg.type === 'SGSS_GET_ACTIVE_TOPICO') {
        sendResponse({ ok: true, topico: readActiveTopicoFromPage() });
        return;
      }
    });
  }
})();
