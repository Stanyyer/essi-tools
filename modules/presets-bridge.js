(function () {
  'use strict';

  // Puente compartido de la Suite SGSS (run_at: document_start):
  // 1) Sincroniza Apariencia Global (suite_skin, suite_icon_mode, suite_muted) entre Popup y módulos en vivo.
  // 2) Permite Exportar/Importar JSON de paquetes personalizados en cualquier pantalla del SGSS.
  if (window !== window.top || window.__sgssPresetBridgeInstalled) return;
  window.__sgssPresetBridgeInstalled = true;

  function injectLocalFonts() {
    try {
      if (document.getElementById('essi-local-fonts')) return;
      if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.getURL) return;
      const interUrl = chrome.runtime.getURL('data/fonts/Inter-latin.woff2');
      const plexRegUrl = chrome.runtime.getURL('data/fonts/IBMPlexMono-Regular.woff2');
      const plexSemiUrl = chrome.runtime.getURL('data/fonts/IBMPlexMono-SemiBold.woff2');
      const st = document.createElement('style');
      st.id = 'essi-local-fonts';
      st.textContent = `
        @font-face {
          font-family: "Inter";
          font-style: normal;
          font-weight: 400 800;
          font-display: swap;
          src: url("${interUrl}") format("woff2");
        }
        @font-face {
          font-family: "IBM Plex Mono";
          font-style: normal;
          font-weight: 400;
          font-display: swap;
          src: url("${plexRegUrl}") format("woff2");
        }
        @font-face {
          font-family: "IBM Plex Mono";
          font-style: normal;
          font-weight: 600;
          font-display: swap;
          src: url("${plexSemiUrl}") format("woff2");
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

  function applyAppearanceToPage(skin, iconMode, muted, emitEvent = true) {
    try {
      if (skin && VALID_SKINS.includes(skin)) {
        localStorage.setItem(APPEAR_LS.skin, skin);
        if (document.documentElement) {
          document.documentElement.setAttribute('data-ar-skin', skin);
        }
      }
      if (iconMode && VALID_ICONS.includes(iconMode)) {
        localStorage.setItem(APPEAR_LS.icon, iconMode);
      }
      if (muted !== undefined && muted !== null) {
        localStorage.setItem(APPEAR_LS.muted, (muted === '1' || muted === true) ? '1' : '0');
      }
      if (emitEvent) {
        window.dispatchEvent(new CustomEvent('sgss-appearance-changed', {
          detail: {
            skin: localStorage.getItem(APPEAR_LS.skin) || 'light',
            iconMode: localStorage.getItem(APPEAR_LS.icon) || 'noto',
            muted: localStorage.getItem(APPEAR_LS.muted) || '0'
          }
        }));
      }
    } catch {}
  }

  // Aplicar atributo de skin inmediato desde localStorage para evitar parpadeo visual (Claro por defecto)
  try {
    const initialLocalSkin = localStorage.getItem(APPEAR_LS.skin);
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
        const lsSkin = localStorage.getItem(APPEAR_LS.skin);
        skin = VALID_SKINS.includes(lsSkin) ? lsSkin : 'light';
        toSeed.suite_skin = skin;
      }

      let iconMode = data.suite_icon_mode;
      if (!VALID_ICONS.includes(iconMode)) {
        const lsIcon = localStorage.getItem(APPEAR_LS.icon);
        iconMode = VALID_ICONS.includes(lsIcon) ? lsIcon : 'noto';
        toSeed.suite_icon_mode = iconMode;
      }

      let muted = data.suite_muted;
      if (muted !== '0' && muted !== '1') {
        muted = localStorage.getItem(APPEAR_LS.muted) === '1' ? '1' : '0';
        toSeed.suite_muted = muted;
      }

      if (Object.keys(toSeed).length > 0) {
        chrome.storage.local.set(toSeed);
      }

      applyAppearanceToPage(skin, iconMode, muted, true);

      if (data.sgss_pending_import && data.sgss_pending_import.paquetes) {
        if (applyPagePresets(data.sgss_pending_import.paquetes)) {
          chrome.storage.local.remove('sgss_pending_import');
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
      out.receta.custom_packs = safeParseJson(localStorage.getItem(PRESET_LS_KEYS.receta.custom_packs), {});
      out.receta.deleted_defaults = safeParseJson(localStorage.getItem(PRESET_LS_KEYS.receta.deleted_defaults), []);
      out.receta.diccionario_custom = safeParseJson(localStorage.getItem(PRESET_LS_KEYS.receta.diccionario_custom), {});
      out.laboratorio.custom_packs = safeParseJson(localStorage.getItem(PRESET_LS_KEYS.laboratorio.custom_packs), {});
      out.laboratorio.deleted_defaults = safeParseJson(localStorage.getItem(PRESET_LS_KEYS.laboratorio.deleted_defaults), []);
      out.laboratorio.img_custom_packs = safeParseJson(localStorage.getItem(PRESET_LS_KEYS.laboratorio.img_custom_packs), {});
      out.laboratorio.img_deleted_defaults = safeParseJson(localStorage.getItem(PRESET_LS_KEYS.laboratorio.img_deleted_defaults), []);
      out.laboratorio.diccionario_custom = safeParseJson(localStorage.getItem(PRESET_LS_KEYS.laboratorio.diccionario_custom), {});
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

  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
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
        sendResponse({ ok });
        return;
      }
    });
  }
})();
