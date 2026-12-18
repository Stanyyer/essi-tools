(function () {
  'use strict';

  const MODULE_KEYS = ['mod_receta', 'mod_lab', 'mod_hud', 'mod_monitor'];
  const APPEAR_KEYS = ['suite_skin', 'suite_icon_mode', 'suite_muted'];
  const HUD_KEYS = ['hud_service', 'hud_custom_templates'];
  const STORAGE_KEYS = [...MODULE_KEYS, ...APPEAR_KEYS, ...HUD_KEYS, 'ntfy_topic', 'sgss_presets_backup'];
  const VALID_SKINS = ['studio', 'light', 'teal', 'win95'];
  const VALID_ICONS = ['noto', 'fluent'];
  const VALID_HUD_SERVICES = ['emergencia', 'pediatria', 'neonatologia'];
  const TOPIC_RE = /^[A-Za-z0-9._-]{4,128}$/;

  const elTopic = document.getElementById('ntfy_topic');
  const elBtnSave = document.getElementById('btn_save_ntfy');
  const elBtnGen = document.getElementById('btn_gen_ntfy');
  const elBtnQr = document.getElementById('btn_qr_ntfy');
  const elQrPanel = document.getElementById('ntfy_qr_panel');
  const elQrSvg = document.getElementById('ntfy_qr_svg');
  const elQrUrl = document.getElementById('ntfy_qr_url');
  const elBtnTest = document.getElementById('btn_test_ntfy');
  const elNtfyStatus = document.getElementById('ntfy_status');
  const elBtnExport = document.getElementById('btn_export_json');
  const elBtnImport = document.getElementById('btn_import_json');
  const elFileImport = document.getElementById('file_import_json');
  const elJsonStatus = document.getElementById('json_status');

  function setStatus(el, msg, type = '') {
    if (!el) return;
    el.textContent = msg;
    el.className = 'status' + (type ? ` ${type}` : '');
  }

  function generateShiftTopic() {
    const d = new Date();
    const pad = n => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
    const bytes = new Uint8Array(5);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    return `essi-${stamp}-${hex}`;
  }

  function renderQrForTopic(topic, forceOpen = false) {
    if (!elQrPanel || !elQrSvg || !elQrUrl) return;
    const clean = String(topic || '').trim();
    if (!clean || !TOPIC_RE.test(clean)) {
      elQrPanel.classList.remove('open');
      elQrSvg.innerHTML = '';
      elQrUrl.textContent = '';
      return;
    }
    const url = `https://ntfy.sh/${clean}`;
    if (window.EssiQR && typeof window.EssiQR.toSvg === 'function') {
      try {
        elQrSvg.innerHTML = window.EssiQR.toSvg(url, 152, 4);
        elQrUrl.textContent = url;
        if (forceOpen) elQrPanel.classList.add('open');
      } catch (e) {
        setStatus(elNtfyStatus, `No se pudo generar QR: ${e.message || e}`, 'err');
      }
    }
  }

  function formatDateFile() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function hhmmss() {
    const d = new Date();
    return [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, '0')).join(':');
  }

  function syncAppearanceButtons(skin, iconMode, muted) {
    const activeSkin = VALID_SKINS.includes(skin) ? skin : 'light';
    const activeIcon = VALID_ICONS.includes(iconMode) ? iconMode : 'noto';
    const activeMute = muted === '1' || muted === true ? '1' : '0';

    document.documentElement.setAttribute('data-ar-skin', activeSkin);

    document.querySelectorAll('[data-skin]').forEach(b => {
      b.classList.toggle('active', b.dataset.skin === activeSkin);
    });
    document.querySelectorAll('[data-icon]').forEach(b => {
      b.classList.toggle('active', b.dataset.icon === activeIcon);
    });
    document.querySelectorAll('[data-mute]').forEach(b => {
      b.classList.toggle('active', b.dataset.mute === activeMute);
    });
  }

  function sendMessageToActiveTab(payload) {
    return new Promise((resolve) => {
      if (!chrome.tabs || !chrome.tabs.query) {
        resolve(null);
        return;
      }
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const err = chrome.runtime.lastError;
        const tab = (!err && tabs && tabs[0]) ? tabs[0] : null;
        if (!tab || typeof tab.id !== 'number') {
          resolve(null);
          return;
        }
        chrome.tabs.sendMessage(tab.id, payload, (response) => {
          if (chrome.runtime.lastError) {
            resolve(null);
            return;
          }
          resolve(response || null);
        });
      });
    });
  }

  function loadInitialState() {
    chrome.storage.local.get(STORAGE_KEYS, (res) => {
      const data = res || {};
      MODULE_KEYS.forEach((k) => {
        const el = document.getElementById(k);
        if (!el) return;
        el.checked = data[k] !== false;
      });
      if (elTopic) {
        elTopic.value = String(data.ntfy_topic || '');
        if (elQrPanel && elQrPanel.classList.contains('open')) {
          renderQrForTopic(elTopic.value, false);
        }
      }
      syncAppearanceButtons(data.suite_skin || 'light', data.suite_icon_mode || 'noto', data.suite_muted || '0');
    });
  }

  // Escuchar cambios en vivo si el usuario cambia el tema desde el menú ⚙️ de un módulo
  if (chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      if (changes.suite_skin || changes.suite_icon_mode || changes.suite_muted) {
        loadInitialState();
      }
    });
  }

  // Toggles de módulos
  MODULE_KEYS.forEach((k) => {
    const el = document.getElementById(k);
    if (!el) return;
    el.addEventListener('change', () => {
      chrome.storage.local.set({ [k]: el.checked });
    });
  });

  // Controles globales de Apariencia (storage + mensaje directo a la pestaña activa para evitar bloqueos)
  function pushAppearanceToActiveTab(patch) {
    sendMessageToActiveTab({ type: 'SGSS_APPLY_APPEARANCE', ...patch });
  }

  document.querySelectorAll('[data-skin]').forEach(btn => {
    btn.addEventListener('click', () => {
      const s = btn.dataset.skin;
      if (!VALID_SKINS.includes(s)) return;
      chrome.storage.local.set({ suite_skin: s }, loadInitialState);
      pushAppearanceToActiveTab({ skin: s });
    });
  });

  document.querySelectorAll('[data-icon]').forEach(btn => {
    btn.addEventListener('click', () => {
      const ic = btn.dataset.icon;
      if (!VALID_ICONS.includes(ic)) return;
      chrome.storage.local.set({ suite_icon_mode: ic }, loadInitialState);
      pushAppearanceToActiveTab({ iconMode: ic });
    });
  });

  document.querySelectorAll('[data-mute]').forEach(btn => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.mute === '1' ? '1' : '0';
      chrome.storage.local.set({ suite_muted: m }, loadInitialState);
      pushAppearanceToActiveTab({ muted: m });
    });
  });

  function saveTopicValue(rawValue, silent = false) {
    const topic = String(rawValue || '').trim();
    if (topic && !TOPIC_RE.test(topic)) {
      setStatus(elNtfyStatus, 'Formato inválido: usa 4-128 caracteres (letras, números, - o _).', 'err');
      return null;
    }
    chrome.storage.local.set({ ntfy_topic: topic }, () => {
      if (elQrPanel && elQrPanel.classList.contains('open')) {
        renderQrForTopic(topic, false);
      }
      if (!silent) {
        setStatus(
          elNtfyStatus,
          topic ? 'Tópico guardado (sincronizado con Monitor).' : 'Tópico borrado (solo alertas locales).',
          topic ? 'ok' : 'warn'
        );
      }
    });
    return topic;
  }

  if (elBtnSave) {
    elBtnSave.addEventListener('click', () => {
      saveTopicValue(elTopic.value, false);
    });
  }

  if (elTopic) {
    elTopic.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        saveTopicValue(elTopic.value, false);
      }
    });
  }

  if (elBtnGen) {
    elBtnGen.addEventListener('click', () => {
      const generated = generateShiftTopic();
      elTopic.value = generated;
      saveTopicValue(generated, true);
      renderQrForTopic(generated, true);
      setStatus(elNtfyStatus, 'Tópico de turno generado con QR listo para escanear.', 'ok');
    });
  }

  if (elBtnQr) {
    elBtnQr.addEventListener('click', () => {
      if (elQrPanel && elQrPanel.classList.contains('open')) {
        elQrPanel.classList.remove('open');
        return;
      }
      let topic = String(elTopic.value || '').trim();
      if (!topic) {
        topic = generateShiftTopic();
        elTopic.value = topic;
        saveTopicValue(topic, true);
        setStatus(elNtfyStatus, 'Tópico de turno creado automáticamente para el QR.', 'ok');
      } else if (!TOPIC_RE.test(topic)) {
        setStatus(elNtfyStatus, 'Formato inválido: usa 4-128 caracteres antes de generar QR.', 'err');
        return;
      }
      renderQrForTopic(topic, true);
    });
  }

  if (elBtnTest) {
    elBtnTest.addEventListener('click', () => {
      const topic = saveTopicValue(elTopic.value, true);
      if (topic === null) return;

      elBtnTest.disabled = true;
      setStatus(elNtfyStatus, 'Enviando alerta de prueba...', 'warn');

      const title = 'SGSS Test Monitor';
      const body = `Prueba operativa desde Popup (v2.1)\nPrivacidad: Cero PII\nHora: ${hhmmss()}`;

      chrome.runtime.sendMessage({ type: 'SGSS_NOTIFY_LOCAL', title, body }, () => {
        void chrome.runtime.lastError;
      });

      if (!topic) {
        elBtnTest.disabled = false;
        setStatus(elNtfyStatus, 'Alerta local enviada. Configura un tópico para probar ntfy.sh.', 'warn');
        return;
      }

      chrome.runtime.sendMessage({ type: 'SGSS_SEND_NTFY', topic, title, body }, (r) => {
        elBtnTest.disabled = false;
        const err = chrome.runtime.lastError;
        if (err) {
          setStatus(elNtfyStatus, `Error extensión: ${err.message}`, 'err');
          return;
        }
        if (r && r.ok) {
          setStatus(elNtfyStatus, `Prueba enviada OK (HTTP ${r.status || 200}, cero PII).`, 'ok');
        } else {
          setStatus(elNtfyStatus, `Fallo ntfy: ${(r && (r.error || `HTTP ${r.status}`)) || 'sin red/proxy'}`, 'err');
        }
      });
    });
  }

  // Exportar JSON (configuración + apariencia + paquetes personalizados)
  if (elBtnExport) {
    elBtnExport.addEventListener('click', async () => {
      setStatus(elJsonStatus, 'Recopilando configuración y paquetes...', 'warn');
      chrome.storage.local.get(STORAGE_KEYS, async (stored) => {
        const data = stored || {};
        const tabResp = await sendMessageToActiveTab({ type: 'SGSS_EXPORT_PAGE_PRESETS' });
        const paquetes = (tabResp && tabResp.ok && tabResp.paquetes)
          ? tabResp.paquetes
          : (data.sgss_presets_backup || {
              receta: { custom_packs: {}, deleted_defaults: [], diccionario_custom: {} },
              laboratorio: { custom_packs: {}, deleted_defaults: [], img_custom_packs: {}, img_deleted_defaults: [], diccionario_custom: {} }
            });

        if (tabResp && tabResp.ok && tabResp.paquetes) {
          chrome.storage.local.set({ sgss_presets_backup: tabResp.paquetes });
        }

        const backup = {
          schema: 'sgss-suite-backup',
          version: 3,
          exportedAt: new Date().toISOString(),
          config: {
            mod_receta: data.mod_receta !== false,
            mod_lab: data.mod_lab !== false,
            mod_hud: data.mod_hud !== false,
            mod_monitor: data.mod_monitor !== false,
            suite_skin: VALID_SKINS.includes(data.suite_skin) ? data.suite_skin : 'light',
            suite_icon_mode: VALID_ICONS.includes(data.suite_icon_mode) ? data.suite_icon_mode : 'noto',
            suite_muted: data.suite_muted === '1' ? '1' : '0',
            ntfy_topic: String(data.ntfy_topic || ''),
            hud_service: VALID_HUD_SERVICES.includes(data.hud_service) ? data.hud_service : 'emergencia'
          },
          hud_templates: (data.hud_custom_templates && typeof data.hud_custom_templates === 'object') ? data.hud_custom_templates : {},
          paquetes
        };

        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `sgss-suite-backup-${formatDateFile()}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);

        const origen = (tabResp && tabResp.ok) ? 'config + paquetes de pestaña activa' : 'config + respaldo guardado';
        setStatus(elJsonStatus, `Exportado correctamente (${origen}).`, 'ok');
      });
    });
  }

  // Importar JSON
  if (elBtnImport && elFileImport) {
    elBtnImport.addEventListener('click', () => {
      elFileImport.value = '';
      elFileImport.click();
    });

    elFileImport.addEventListener('change', async () => {
      const file = elFileImport.files && elFileImport.files[0];
      if (!file) return;

      try {
        const raw = await file.text();
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('Estructura JSON inválida.');
        }

        const cfg = (parsed.config && typeof parsed.config === 'object') ? parsed.config : parsed;
        const toSave = {};

        MODULE_KEYS.forEach((k) => {
          if (typeof cfg[k] === 'boolean') toSave[k] = cfg[k];
        });

        if (typeof cfg.suite_skin === 'string' && VALID_SKINS.includes(cfg.suite_skin)) {
          toSave.suite_skin = cfg.suite_skin;
        }
        if (typeof cfg.suite_icon_mode === 'string' && VALID_ICONS.includes(cfg.suite_icon_mode)) {
          toSave.suite_icon_mode = cfg.suite_icon_mode;
        }
        if (cfg.suite_muted !== undefined) {
          toSave.suite_muted = (cfg.suite_muted === '1' || cfg.suite_muted === true) ? '1' : '0';
        }

        if (typeof cfg.ntfy_topic === 'string') {
          const cleanTopic = cfg.ntfy_topic.trim();
          if (cleanTopic && !TOPIC_RE.test(cleanTopic)) {
            throw new Error('El JSON contiene un tópico ntfy inválido.');
          }
          toSave.ntfy_topic = cleanTopic;
        }

        if (typeof cfg.hud_service === 'string' && VALID_HUD_SERVICES.includes(cfg.hud_service)) {
          toSave.hud_service = cfg.hud_service;
        }
        if (parsed.hud_templates && typeof parsed.hud_templates === 'object' && !Array.isArray(parsed.hud_templates)) {
          toSave.hud_custom_templates = parsed.hud_templates;
        }

        const hasPaquetes = parsed.paquetes && typeof parsed.paquetes === 'object' && !Array.isArray(parsed.paquetes);
        if (hasPaquetes) {
          toSave.sgss_presets_backup = parsed.paquetes;
        }

        if (!Object.keys(toSave).length) {
          throw new Error('El JSON no contiene claves reconocidas de SGSS Suite.');
        }

        await new Promise((resolve) => chrome.storage.local.set(toSave, resolve));
        loadInitialState();

        let appliedToTab = false;
        if (hasPaquetes) {
          const tabResp = await sendMessageToActiveTab({
            type: 'SGSS_IMPORT_PAGE_PRESETS',
            paquetes: parsed.paquetes
          });
          appliedToTab = Boolean(tabResp && tabResp.ok);
          if (!appliedToTab) {
            await new Promise((resolve) => chrome.storage.local.set({
              sgss_pending_import: { ts: Date.now(), paquetes: parsed.paquetes }
            }, resolve));
          }
        }

        if (hasPaquetes && appliedToTab) {
          setStatus(elJsonStatus, 'Importado y aplicado en la pestaña activa. Recarga para ver cambios.', 'ok');
        } else if (hasPaquetes) {
          setStatus(elJsonStatus, 'Config importada. Los paquetes se aplicarán al abrir el SGSS/Simulador.', 'ok');
        } else {
          setStatus(elJsonStatus, 'Configuración importada correctamente.', 'ok');
        }
      } catch (err) {
        setStatus(elJsonStatus, `Error al importar: ${err.message || err}`, 'err');
      }
    });
  }

  loadInitialState();
})();
