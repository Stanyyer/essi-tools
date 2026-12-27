(function () {
  'use strict';

  const MODULE_KEYS = ['mod_receta', 'mod_lab', 'mod_img', 'mod_hud', 'mod_monitor'];
  const APPEAR_KEYS = ['suite_skin', 'suite_icon_mode', 'suite_muted'];
  const HUD_KEYS = ['hud_service', 'hud_exam_mode', 'hud_custom_templates', 'hud_custom_snippets'];
  const STORAGE_KEYS = [...MODULE_KEYS, ...APPEAR_KEYS, ...HUD_KEYS, 'ntfy_topic', 'ntfy_shift_slot', 'ntfy_topics_by_scope', 'ntfy_detected_topicos', 'ntfy_last_topico_slug', 'ntfy_last_topico_label', 'ntfy_qr_mode', 'sgss_presets_backup', 'essi_welcome_dismissed', 'cloud_sync_enabled', 'cloud_sync_ts', 'cloud_sync_bytes'];
  const VALID_SKINS = ['studio', 'light', 'teal', 'win95'];
  const VALID_ICONS = ['noto', 'fluent'];
  const VALID_HUD_SERVICES = ['emergencia', 'medicina', 'cirugia', 'posoperado', 'ginecologia', 'obstetricia', 'pediatria', 'neonatologia', 'hospitalizacion'];

  const elTopicoSelect = document.getElementById('ntfy_topico_select');
  const elTopic = document.getElementById('ntfy_topic');
  const elShiftBadge = document.getElementById('shift_badge');
  const elBtnQr = document.getElementById('btn_qr_ntfy');
  const elBtnCopy = document.getElementById('btn_copy_ntfy');
  const elBtnRotate = document.getElementById('btn_rotate_ntfy');
  const elBtnTest = document.getElementById('btn_test_ntfy');
  const elQrPanel = document.getElementById('ntfy_qr_panel');
  const elQrSvg = document.getElementById('ntfy_qr_svg');
  const elQrUrl = document.getElementById('ntfy_qr_url');
  const elQrCaption = document.getElementById('ntfy_qr_caption');
  const elBtnQrModeApp = document.getElementById('btn_qr_mode_app');
  const elBtnQrModeWeb = document.getElementById('btn_qr_mode_web');
  const elNtfyStatus = document.getElementById('ntfy_status');
  const elBtnExport = document.getElementById('btn_export_json');
  const elBtnImport = document.getElementById('btn_import_json');
  const elFileImport = document.getElementById('file_import_json');
  const elJsonStatus = document.getElementById('json_status');
  const elWelcomeCard = document.getElementById('welcome_card');
  const elBtnWelcomeOk = document.getElementById('btn_welcome_ok');
  const elCloudToggle = document.getElementById('cloud_sync_enabled');
  const elBtnCloudSync = document.getElementById('btn_cloud_sync_now');
  const elCloudStatus = document.getElementById('cloud_status');
  const elBtnOpenManual = document.getElementById('btn_open_manual');
  const elBtnOpenAbout = document.getElementById('btn_open_about');
  const NTFY_LANDING_BASE = 'https://stanyyer.github.io/essi-tools/ntfy.html';

  let activeQrMode = 'app';

  function setStatus(el, msg, type = '') {
    if (!el) return;
    el.textContent = msg;
    el.className = 'status' + (type ? ` ${type}` : '');
  }

  function formatDateFile() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function hhmmss() {
    const d = new Date();
    return [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, '0')).join(':');
  }

  function getSelectedTopico() {
    if (!elTopicoSelect) return { slug: 'general', label: 'General' };
    const firstOpt = elTopicoSelect.options && elTopicoSelect.options[0];
    const fallbackSlug = firstOpt ? firstOpt.value : 'general';
    const slug = String(elTopicoSelect.value || fallbackSlug).trim() || fallbackSlug;
    const opt = elTopicoSelect.selectedOptions && elTopicoSelect.selectedOptions[0];
    const label = opt ? String(opt.textContent || slug).trim() : slug;
    return { slug, label };
  }

  function ensureTopicoOption(slug, label) {
    if (!elTopicoSelect || !slug) return;
    if (slug === 'general' && elTopicoSelect.options.length > 0) return;
    const exists = [...elTopicoSelect.options].some(o => o.value === slug);
    if (!exists) {
      const opt = document.createElement('option');
      opt.value = slug;
      opt.textContent = label || slug.toUpperCase();
      elTopicoSelect.insertBefore(opt, elTopicoSelect.firstChild);
    }
  }

  function syncQrModeButtons() {
    if (elBtnQrModeApp) elBtnQrModeApp.classList.toggle('active', activeQrMode === 'app');
    if (elBtnQrModeWeb) elBtnQrModeWeb.classList.toggle('active', activeQrMode === 'web');
  }

  function buildQrUrl(topic, topicoLabel, mode) {
    const clean = String(topic || '').trim();
    if (!clean) return '';
    const disp = String(topicoLabel || 'Topico').replace(/\s+/g, ' ').trim().slice(0, 32);
    if (mode === 'web') return `ntfy://ntfy.sh/${encodeURIComponent(clean)}?display_name=${encodeURIComponent('ESSI ' + disp)}`;
    return `${NTFY_LANDING_BASE}#t=${encodeURIComponent(clean)}&n=${encodeURIComponent(disp)}`;
  }

  function renderQrForTopic(topic, forceOpen = false) {
    if (!elQrPanel || !elQrSvg || !elQrUrl) return;
    const clean = String(topic || '').trim();
    if (!clean) {
      elQrPanel.classList.remove('open');
      elQrSvg.innerHTML = '';
      elQrUrl.textContent = '';
      return;
    }
    const { label } = getSelectedTopico();
    syncQrModeButtons();
    const url = buildQrUrl(clean, label, activeQrMode);
    if (window.EssiQR && typeof window.EssiQR.toSvg === 'function') {
      try {
        elQrSvg.innerHTML = window.EssiQR.toSvg(url, 152, 4);
        elQrUrl.textContent = `Canal (${label}): ${clean}`;
        if (elQrCaption) {
          elQrCaption.innerHTML = activeQrMode === 'app'
            ? 'Escanea con Android o iPhone para abrir la página del canal en <b>ntfy</b>.'
            : 'Enlace directo para la app <b>ntfy</b> en Android. En iPhone usa <b>Móvil</b> o <b>Copiar</b>.';
        }
        if (forceOpen) elQrPanel.classList.add('open');
      } catch (e) {
        setStatus(elNtfyStatus, `Error generando QR: ${e.message || e}`, 'err');
      }
    }
  }

  function syncAppearanceButtons(skin, iconMode, muted) {
    const activeSkin = VALID_SKINS.includes(skin) ? skin : 'light';
    const activeIcon = VALID_ICONS.includes(iconMode) ? iconMode : 'noto';
    const activeMute = muted === '1' || muted === true ? '1' : '0';

    document.documentElement.setAttribute('data-ar-skin', activeSkin);
    document.querySelectorAll('[data-skin]').forEach(b => b.classList.toggle('active', b.dataset.skin === activeSkin));
    document.querySelectorAll('[data-icon]').forEach(b => b.classList.toggle('active', b.dataset.icon === activeIcon));
    document.querySelectorAll('[data-mute]').forEach(b => b.classList.toggle('active', b.dataset.mute === activeMute));
  }

  function sendMessageToActiveTab(payload) {
    return new Promise((resolve) => {
      if (!chrome.tabs || !chrome.tabs.query) return resolve(null);
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const err = chrome.runtime.lastError;
        const tab = (!err && tabs && tabs[0]) ? tabs[0] : null;
        if (!tab || typeof tab.id !== 'number') return resolve(null);
        chrome.tabs.sendMessage(tab.id, payload, (response) => {
          if (chrome.runtime.lastError) return resolve(null);
          resolve(response || null);
        });
      });
    });
  }

  function refreshShiftTopic(forceRotate = false, openQr = false, useSelected = true) {
    const sel = useSelected ? getSelectedTopico() : { slug: '', label: '' };
    chrome.runtime.sendMessage({
      type: 'SGSS_GET_SHIFT_TOPIC',
      forceRotate,
      topicoScope: sel.slug,
      topicoLabel: sel.label,
      persistAsLast: useSelected
    }, (res) => {
      const err = chrome.runtime.lastError;
      if (err || !res || !res.ok) return;
      if (res.topicsMap && typeof res.topicsMap === 'object') {
        Object.entries(res.topicsMap).forEach(([k, v]) => ensureTopicoOption(k, v && v.label));
      }
      if (res.topicoSlug && elTopicoSelect) {
        ensureTopicoOption(res.topicoSlug, res.topicoLabel);
        elTopicoSelect.value = res.topicoSlug;
      }
      if (elTopic) elTopic.value = res.topic || '';
      if (elShiftBadge && res.label) elShiftBadge.textContent = res.label;
      if (openQr || (elQrPanel && elQrPanel.classList.contains('open'))) {
        renderQrForTopic(res.topic, openQr);
      }
      if (forceRotate) {
        setStatus(elNtfyStatus, `Canal rotado para ${res.topicoLabel || 'tópico'}. Escanea el nuevo QR.`, 'ok');
      } else if (res.rotated) {
        setStatus(elNtfyStatus, `Canal listo para ${res.topicoLabel || 'tópico'}.`, 'ok');
      }
    });
  }

  function loadInitialState() {
    chrome.storage.local.get(STORAGE_KEYS, (res) => {
      const data = res || {};
      MODULE_KEYS.forEach((k) => {
        const el = document.getElementById(k);
        if (el) el.checked = data[k] !== false;
      });
      syncAppearanceButtons(data.suite_skin || 'light', data.suite_icon_mode || 'noto', data.suite_muted || '0');
      activeQrMode = data.ntfy_qr_mode === 'web' ? 'web' : 'app';
      syncQrModeButtons();
      if (Array.isArray(data.ntfy_detected_topicos)) {
        data.ntfy_detected_topicos.forEach(item => {
          if (item && item.slug && item.label) ensureTopicoOption(item.slug, item.label);
        });
      }
      if (data.ntfy_topics_by_scope && typeof data.ntfy_topics_by_scope === 'object') {
        Object.entries(data.ntfy_topics_by_scope).forEach(([k, v]) => ensureTopicoOption(k, v && v.label));
      }
      if (data.ntfy_last_topico_slug && data.ntfy_last_topico_slug !== 'general' && elTopicoSelect) {
        ensureTopicoOption(data.ntfy_last_topico_slug, data.ntfy_last_topico_label);
        elTopicoSelect.value = data.ntfy_last_topico_slug;
      }
      if (elCloudToggle) elCloudToggle.checked = data.cloud_sync_enabled !== false;
      refreshCloudStatusText(data.cloud_sync_enabled !== false, Number(data.cloud_sync_ts) || 0, Number(data.cloud_sync_bytes) || 0);
      if (elWelcomeCard) elWelcomeCard.classList.toggle('open', data.essi_welcome_dismissed !== true);
      refreshShiftTopic(false, false, Boolean(data.ntfy_last_topico_slug));
    });
  }

  function refreshCloudStatusText(enabled, ts, bytes) {
    if (!elCloudStatus) return;
    if (!enabled) {
      setStatus(elCloudStatus, 'Sincronización desactivada · solo local.', '');
      return;
    }
    if (ts > 0) {
      const d = new Date(ts);
      const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      const kb = (Math.max(0, bytes) / 1024).toFixed(1);
      setStatus(elCloudStatus, `Nube: sincronizado ${hm} · ${kb} KB / 90 KB`, 'ok');
    } else {
      setStatus(elCloudStatus, 'Nube lista · usa tu cuenta de Chrome o Edge.', '');
    }
  }

  if (elCloudToggle) {
    elCloudToggle.addEventListener('change', () => {
      const enabled = elCloudToggle.checked;
      chrome.storage.local.set({ cloud_sync_enabled: enabled }, () => {
        if (enabled) {
          setStatus(elCloudStatus, 'Sincronizando...', 'warn');
          chrome.runtime.sendMessage({ type: 'SGSS_CLOUD_PULL', force: false }, (pullRes) => {
            if (pullRes && pullRes.applied) {
              refreshCloudStatusText(true, pullRes.ts, pullRes.bytes);
            } else {
              chrome.runtime.sendMessage({ type: 'SGSS_CLOUD_PUSH', force: true }, (pushRes) => {
                if (pushRes && pushRes.ok) refreshCloudStatusText(true, pushRes.ts, pushRes.bytes);
                else setStatus(elCloudStatus, (pushRes && pushRes.error) || 'No se pudo sincronizar.', 'err');
              });
            }
          });
        } else {
          refreshCloudStatusText(false, 0, 0);
        }
      });
    });
  }

  if (elBtnCloudSync) {
    elBtnCloudSync.addEventListener('click', async () => {
      elBtnCloudSync.disabled = true;
      setStatus(elCloudStatus, 'Sincronizando con tu cuenta...', 'warn');
      const tabResp = await sendMessageToActiveTab({ type: 'SGSS_EXPORT_PAGE_PRESETS' });
      const livePaquetes = (tabResp && tabResp.ok && tabResp.paquetes) ? tabResp.paquetes : null;
      if (livePaquetes) {
        await new Promise(resolve => chrome.storage.local.set({ sgss_presets_backup: livePaquetes }, resolve));
        chrome.runtime.sendMessage({ type: 'SGSS_CLOUD_PUSH', force: true, paquetes: livePaquetes }, (res) => {
          elBtnCloudSync.disabled = false;
          if (res && res.ok) refreshCloudStatusText(true, res.ts, res.bytes);
          else setStatus(elCloudStatus, (res && res.error) || 'No se pudo subir a la nube.', 'err');
        });
        return;
      }
      chrome.runtime.sendMessage({ type: 'SGSS_CLOUD_PULL', force: true }, (pullRes) => {
        elBtnCloudSync.disabled = false;
        if (pullRes && pullRes.applied) {
          loadInitialState();
          refreshCloudStatusText(true, pullRes.ts, pullRes.bytes);
        } else if (pullRes && pullRes.empty) {
          chrome.runtime.sendMessage({ type: 'SGSS_CLOUD_PUSH', force: true }, (pushRes) => {
            if (pushRes && pushRes.ok) refreshCloudStatusText(true, pushRes.ts, pushRes.bytes);
            else setStatus(elCloudStatus, (pushRes && pushRes.error) || 'Sin datos aún en la nube.', 'warn');
          });
        } else if (pullRes && pullRes.ok) {
          refreshCloudStatusText(true, pullRes.ts, pullRes.bytes);
        } else {
          setStatus(elCloudStatus, (pullRes && pullRes.error) || 'Error al sincronizar.', 'err');
        }
      });
    });
  }

  if (elBtnOpenManual) {
    elBtnOpenManual.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'SGSS_OPEN_MANUAL', section: '' });
    });
  }
  if (elBtnOpenAbout) {
    elBtnOpenAbout.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'SGSS_OPEN_MANUAL', section: 'about-me' });
    });
  }
  const elBtnOpenSupport = document.getElementById('btn_open_support');
  if (elBtnOpenSupport) {
    elBtnOpenSupport.addEventListener('click', () => {
      chrome.runtime.sendMessage({ type: 'SGSS_OPEN_MANUAL', section: 'about-me' });
    });
  }

  if (elBtnWelcomeOk) {
    elBtnWelcomeOk.addEventListener('click', () => {
      if (elWelcomeCard) elWelcomeCard.classList.remove('open');
      chrome.storage.local.set({ essi_welcome_dismissed: true });
    });
  }

  if (elTopicoSelect) {
    elTopicoSelect.addEventListener('change', () => {
      setStatus(elNtfyStatus, '');
      refreshShiftTopic(false, elQrPanel && elQrPanel.classList.contains('open'), true);
    });
  }

  if (elBtnQrModeApp) {
    elBtnQrModeApp.addEventListener('click', () => {
      activeQrMode = 'app';
      chrome.storage.local.set({ ntfy_qr_mode: 'app' });
      if (elTopic && elTopic.value.trim()) renderQrForTopic(elTopic.value.trim(), true);
    });
  }

  if (elBtnQrModeWeb) {
    elBtnQrModeWeb.addEventListener('click', () => {
      activeQrMode = 'web';
      chrome.storage.local.set({ ntfy_qr_mode: 'web' });
      if (elTopic && elTopic.value.trim()) renderQrForTopic(elTopic.value.trim(), true);
    });
  }

  if (chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      if (changes.suite_skin || changes.suite_icon_mode || changes.suite_muted) {
        chrome.storage.local.get(APPEAR_KEYS, (res) => {
          const d = res || {};
          syncAppearanceButtons(d.suite_skin || 'light', d.suite_icon_mode || 'noto', d.suite_muted || '0');
        });
      }
      if (changes.ntfy_topics_by_scope && elTopic) {
        const map = changes.ntfy_topics_by_scope.newValue || {};
        const { slug } = getSelectedTopico();
        if (map[slug] && map[slug].topic) {
          elTopic.value = String(map[slug].topic);
          if (elQrPanel && elQrPanel.classList.contains('open')) {
            renderQrForTopic(elTopic.value, false);
          }
        }
      }
    });
  }

  MODULE_KEYS.forEach((k) => {
    const el = document.getElementById(k);
    if (!el) return;
    el.addEventListener('change', () => chrome.storage.local.set({ [k]: el.checked }));
  });

  const IS_IMPORT_TAB = new URLSearchParams(location.search).get('import') === '1';
  if (IS_IMPORT_TAB) {
    document.body.classList.add('is-import-tab');
  }

  document.querySelectorAll('[data-skin]').forEach(btn => {
    btn.addEventListener('click', () => {
      const s = btn.dataset.skin;
      if (!VALID_SKINS.includes(s)) return;
      chrome.storage.local.set({ suite_skin: s });
    });
  });

  document.querySelectorAll('[data-icon]').forEach(btn => {
    btn.addEventListener('click', () => {
      const ic = btn.dataset.icon;
      if (!VALID_ICONS.includes(ic)) return;
      chrome.storage.local.set({ suite_icon_mode: ic });
    });
  });

  document.querySelectorAll('[data-mute]').forEach(btn => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.mute === '1' ? '1' : '0';
      chrome.storage.local.set({ suite_muted: m });
    });
  });

  if (elBtnQr) {
    elBtnQr.addEventListener('click', () => {
      if (elQrPanel && elQrPanel.classList.contains('open')) {
        elQrPanel.classList.remove('open');
        return;
      }
      if (elTopic && elTopic.value.trim()) {
        renderQrForTopic(elTopic.value.trim(), true);
      } else {
        refreshShiftTopic(false, true, true);
      }
    });
  }

  if (elBtnCopy) {
    elBtnCopy.addEventListener('click', async () => {
      const t = String(elTopic && elTopic.value || '').trim();
      if (!t) return;
      try {
        await navigator.clipboard.writeText(t);
        setStatus(elNtfyStatus, 'Nombre de canal copiado (pégalo en la app ntfy).', 'ok');
      } catch {
        setStatus(elNtfyStatus, t, 'warn');
      }
    });
  }

  if (elBtnRotate) {
    elBtnRotate.addEventListener('click', () => {
      refreshShiftTopic(true, true, true);
    });
  }

  if (elBtnTest) {
    elBtnTest.addEventListener('click', () => {
      elBtnTest.disabled = true;
      const { slug, label } = getSelectedTopico();
      setStatus(elNtfyStatus, `Enviando prueba a ${label}...`, 'warn');

      const title = `ESSI [${label}] Prueba Monitor`;
      const body = `Prueba operativa del canal de ${label}\nSin datos de pacientes\nHora: ${hhmmss()}`;

      chrome.runtime.sendMessage({ type: 'SGSS_NOTIFY_LOCAL', title, body }, () => {
        void chrome.runtime.lastError;
      });

      chrome.runtime.sendMessage({ type: 'SGSS_SEND_NTFY', topicoScope: slug, topicoLabel: label, title, body }, (r) => {
        elBtnTest.disabled = false;
        const err = chrome.runtime.lastError;
        if (err) {
          setStatus(elNtfyStatus, `Error: ${err.message}`, 'err');
          return;
        }
        if (r && r.topic && elTopic) elTopic.value = r.topic;
        if (r && r.ok) {
          setStatus(elNtfyStatus, `Enviado a ${label} (HTTP ${r.status || 200}).`, 'ok');
        } else {
          setStatus(elNtfyStatus, `Sin respuesta ntfy: ${(r && (r.error || `HTTP ${r.status}`)) || 'red/proxy'}`, 'err');
        }
      });
    });
  }

  if (elBtnExport) {
    elBtnExport.addEventListener('click', () => {
      setStatus(elJsonStatus, 'Exportando...', 'warn');
      chrome.storage.local.get(STORAGE_KEYS, async (stored) => {
        const data = stored || {};
        const tabResp = await sendMessageToActiveTab({ type: 'SGSS_EXPORT_PAGE_PRESETS' });
        const fromLiveTab = Boolean(tabResp && tabResp.ok && tabResp.paquetes);
        const paquetes = fromLiveTab
          ? tabResp.paquetes
          : (data.sgss_presets_backup || {
              receta: { custom_packs: {}, deleted_defaults: [], diccionario_custom: {} },
              laboratorio: { custom_packs: {}, deleted_defaults: [], img_custom_packs: {}, img_deleted_defaults: [], diccionario_custom: {} }
            });

        if (fromLiveTab) {
          chrome.storage.local.set({ sgss_presets_backup: tabResp.paquetes });
        }

        // No exporta el canal ntfy de guardia para mantener privacidad entre turnos
        const backup = {
          schema: 'essi-tools-backup',
          version: 5,
          exportedAt: new Date().toISOString(),
          config: {
            mod_receta: data.mod_receta !== false,
            mod_lab: data.mod_lab !== false,
            mod_img: data.mod_img !== false,
            mod_hud: data.mod_hud !== false,
            mod_monitor: data.mod_monitor !== false,
            suite_skin: VALID_SKINS.includes(data.suite_skin) ? data.suite_skin : 'light',
            suite_icon_mode: VALID_ICONS.includes(data.suite_icon_mode) ? data.suite_icon_mode : 'noto',
            suite_muted: data.suite_muted === '1' ? '1' : '0',
            hud_service: VALID_HUD_SERVICES.includes(data.hud_service) ? data.hud_service : 'emergencia',
            hud_exam_mode: data.hud_exam_mode === 'completo' ? 'completo' : 'resumido'
          },
          hud_templates: (data.hud_custom_templates && typeof data.hud_custom_templates === 'object') ? data.hud_custom_templates : {},
          hud_snippets: Array.isArray(data.hud_custom_snippets) ? data.hud_custom_snippets : [],
          paquetes
        };

        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `essi-tools-backup-${formatDateFile()}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);

        if (fromLiveTab) {
          setStatus(elJsonStatus, 'Archivo descargado con tus paquetes actuales.', 'ok');
        } else if (data.sgss_presets_backup) {
          setStatus(elJsonStatus, 'Descargado con la última copia guardada. Abre ESSI para incluir cambios nuevos.', 'warn');
        } else {
          setStatus(elJsonStatus, 'Descargado solo configuración. Abre una pestaña de ESSI para incluir tus paquetes.', 'warn');
        }
      });
    });
  }

  async function processBackupFile(file) {
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Archivo de respaldo no válido.');
      }

      const cfg = (parsed.config && typeof parsed.config === 'object') ? parsed.config : parsed;
      const toSave = {};

      MODULE_KEYS.forEach((k) => {
        if (typeof cfg[k] === 'boolean') toSave[k] = cfg[k];
      });
      if (typeof cfg.suite_skin === 'string' && VALID_SKINS.includes(cfg.suite_skin)) toSave.suite_skin = cfg.suite_skin;
      if (typeof cfg.suite_icon_mode === 'string' && VALID_ICONS.includes(cfg.suite_icon_mode)) toSave.suite_icon_mode = cfg.suite_icon_mode;
      if (cfg.suite_muted !== undefined) toSave.suite_muted = (cfg.suite_muted === '1' || cfg.suite_muted === true) ? '1' : '0';
      if (typeof cfg.hud_service === 'string' && VALID_HUD_SERVICES.includes(cfg.hud_service)) toSave.hud_service = cfg.hud_service;
      if (cfg.hud_exam_mode === 'completo' || cfg.hud_exam_mode === 'resumido') toSave.hud_exam_mode = cfg.hud_exam_mode;
      if (parsed.hud_templates && typeof parsed.hud_templates === 'object' && !Array.isArray(parsed.hud_templates)) {
        toSave.hud_custom_templates = parsed.hud_templates;
      }
      if (Array.isArray(parsed.hud_snippets)) {
        toSave.hud_custom_snippets = parsed.hud_snippets;
      }

      // Aceptar tanto esquema v4 ({ paquetes: { receta, laboratorio } }) como respaldo plano de Auto-Receta ({ paquetes: { PACK: [...] } })
      let normalizedPaquetes = null;
      if (parsed.paquetes && typeof parsed.paquetes === 'object' && !Array.isArray(parsed.paquetes)) {
        if (parsed.paquetes.receta || parsed.paquetes.laboratorio) {
          normalizedPaquetes = parsed.paquetes;
        } else {
          const flatReceta = {};
          Object.keys(parsed.paquetes).forEach(k => {
            if (Array.isArray(parsed.paquetes[k])) flatReceta[k] = parsed.paquetes[k];
          });
          if (Object.keys(flatReceta).length > 0 || (parsed.diccionario && typeof parsed.diccionario === 'object')) {
            normalizedPaquetes = {
              receta: {
                custom_packs: flatReceta,
                diccionario_custom: (parsed.diccionario && typeof parsed.diccionario === 'object') ? parsed.diccionario : {}
              }
            };
          }
        }
      }

      if (normalizedPaquetes) {
        toSave.sgss_presets_backup = normalizedPaquetes;
        toSave.sgss_pending_import = { ts: Date.now(), paquetes: normalizedPaquetes };
      }

      if (!Object.keys(toSave).length) throw new Error('Sin claves compatibles.');

      await new Promise((resolve) => chrome.storage.local.set(toSave, resolve));
      loadInitialState();

      if (normalizedPaquetes) {
        await sendMessageToActiveTab({
          type: 'SGSS_IMPORT_PAGE_PRESETS',
          paquetes: normalizedPaquetes
        });
      }

      setStatus(
        elJsonStatus,
        normalizedPaquetes
          ? 'Respaldo restaurado y sincronizado con ESSI.'
          : 'Configuración restaurada correctamente.',
        'ok'
      );
    } catch (err) {
      setStatus(elJsonStatus, `Error: ${err.message || err}`, 'err');
    }
  }

  if (elBtnImport && elFileImport) {
    elBtnImport.addEventListener('click', () => {
      // En popup de Chrome, abrir el selector nativo quita foco y cierra el popup antes de disparar change;
      // abrir esta misma vista en una pestaña dedicada garantiza restauración confiable en Windows/macOS/Linux.
      if (!IS_IMPORT_TAB && typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.create && chrome.runtime && chrome.runtime.getURL) {
        chrome.tabs.create({ url: chrome.runtime.getURL('popup.html?import=1') });
        return;
      }
      elFileImport.value = '';
      elFileImport.click();
    });

    elFileImport.addEventListener('change', async () => {
      const file = elFileImport.files && elFileImport.files[0];
      await processBackupFile(file);
    });

    if (IS_IMPORT_TAB) {
      setStatus(elJsonStatus, 'Pulsa "Restaurar respaldo" o arrastra tu archivo .json aquí.', 'warn');
    }
  }

  const elBackupCard = document.getElementById('backup_card');
  if (elBackupCard) {
    elBackupCard.addEventListener('dragover', (e) => {
      e.preventDefault();
      elBackupCard.classList.add('is-drop-hover');
    });
    elBackupCard.addEventListener('dragleave', () => {
      elBackupCard.classList.remove('is-drop-hover');
    });
    elBackupCard.addEventListener('drop', async (e) => {
      e.preventDefault();
      elBackupCard.classList.remove('is-drop-hover');
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      await processBackupFile(file);
    });
  }

  loadInitialState();
})();
