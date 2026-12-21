(function () {
  'use strict';

  const MODULE_KEYS = ['mod_receta', 'mod_lab', 'mod_img', 'mod_hud', 'mod_monitor'];
  const APPEAR_KEYS = ['suite_skin', 'suite_icon_mode', 'suite_muted'];
  const HUD_KEYS = ['hud_service', 'hud_exam_mode', 'hud_custom_templates'];
  const STORAGE_KEYS = [...MODULE_KEYS, ...APPEAR_KEYS, ...HUD_KEYS, 'ntfy_topic', 'ntfy_shift_slot', 'ntfy_topics_by_scope', 'ntfy_active_scope', 'sgss_presets_backup', 'essi_welcome_dismissed'];
  const VALID_SKINS = ['studio', 'light', 'teal', 'win95'];
  const VALID_ICONS = ['noto', 'fluent'];
  const VALID_HUD_SERVICES = ['emergencia', 'medicina', 'cirugia', 'posoperado', 'ginecologia', 'obstetricia', 'pediatria', 'neonatologia', 'hospitalizacion'];

  const elScopeSelect = document.getElementById('ntfy_scope_select');
  const elTopic = document.getElementById('ntfy_topic');
  const elShiftBadge = document.getElementById('shift_badge');
  const elBtnQr = document.getElementById('btn_qr_ntfy');
  const elBtnCopy = document.getElementById('btn_copy_ntfy');
  const elBtnRotate = document.getElementById('btn_rotate_ntfy');
  const elBtnTest = document.getElementById('btn_test_ntfy');
  const elQrPanel = document.getElementById('ntfy_qr_panel');
  const elQrSvg = document.getElementById('ntfy_qr_svg');
  const elQrUrl = document.getElementById('ntfy_qr_url');
  const elNtfyStatus = document.getElementById('ntfy_status');
  const elBtnExport = document.getElementById('btn_export_json');
  const elBtnImport = document.getElementById('btn_import_json');
  const elBtnDiagDownload = document.getElementById('btn_diag_download');
  const elBtnDiagCopy = document.getElementById('btn_diag_copy');
  const elFileImport = document.getElementById('file_import_json');
  const elJsonStatus = document.getElementById('json_status');
  const elWelcomeCard = document.getElementById('welcome_card');
  const elBtnWelcomeOk = document.getElementById('btn_welcome_ok');

  let currentScopeSlug = 'general';
  let currentScopeLabel = 'General';
  let knownScopesMap = {};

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

  function renderQrForTopic(topic, forceOpen = false) {
    if (!elQrPanel || !elQrSvg || !elQrUrl) return;
    const clean = String(topic || '').trim();
    if (!clean) {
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

  function renderScopeSelect(scopesMap, activeSlug, activeLabel) {
    if (!elScopeSelect) return;
    knownScopesMap = (scopesMap && typeof scopesMap === 'object') ? { ...scopesMap } : {};
    const entries = Object.values(knownScopesMap).filter(e => e && e.scopeSlug);
    if (activeSlug && !knownScopesMap[activeSlug]) {
      entries.push({ scopeSlug: activeSlug, scopeLabel: activeLabel || activeSlug });
    }
    const nonGeneral = entries.filter(e => e.scopeSlug !== 'general');
    if (nonGeneral.length === 0) {
      elScopeSelect.style.display = 'none';
      return;
    }
    entries.sort((a, b) => {
      if (a.scopeSlug === 'general') return 1;
      if (b.scopeSlug === 'general') return -1;
      return String(a.scopeLabel || a.scopeSlug).localeCompare(String(b.scopeLabel || b.scopeSlug));
    });
    elScopeSelect.innerHTML = '';
    entries.forEach(entry => {
      const opt = document.createElement('option');
      opt.value = entry.scopeSlug;
      opt.textContent = `Tópico: ${entry.scopeLabel || entry.scopeSlug}`;
      if (entry.scopeSlug === activeSlug) opt.selected = true;
      elScopeSelect.appendChild(opt);
    });
    elScopeSelect.style.display = 'block';
  }

  function refreshShiftTopic(forceRotate = false, openQr = false, scopeSlugOverride = null, scopeLabelOverride = null) {
    const reqSlug = scopeSlugOverride !== null ? scopeSlugOverride : currentScopeSlug;
    const reqLabel = scopeLabelOverride !== null ? scopeLabelOverride : currentScopeLabel;
    chrome.runtime.sendMessage({
      type: 'SGSS_GET_SHIFT_TOPIC',
      forceRotate,
      scopeSlug: reqSlug,
      scopeLabel: reqLabel
    }, (res) => {
      const err = chrome.runtime.lastError;
      if (err || !res || !res.ok) return;
      currentScopeSlug = res.scopeSlug || reqSlug || 'general';
      currentScopeLabel = res.scopeLabel || reqLabel || 'General';
      if (elTopic) elTopic.value = res.topic || '';
      if (elShiftBadge && res.label) elShiftBadge.textContent = res.label;
      renderScopeSelect(res.scopes, currentScopeSlug, currentScopeLabel);
      if (openQr || (elQrPanel && elQrPanel.classList.contains('open'))) {
        renderQrForTopic(res.topic, openQr);
      }
      if (forceRotate) {
        setStatus(elNtfyStatus, `Canal rotado para ${currentScopeLabel}. Escanea el nuevo QR.`, 'ok');
      } else if (res.rotated) {
        setStatus(elNtfyStatus, `Canal listo para ${currentScopeLabel}.`, 'ok');
      }
    });
  }

  function loadInitialState() {
    chrome.storage.local.get(STORAGE_KEYS, async (res) => {
      const data = res || {};
      MODULE_KEYS.forEach((k) => {
        const el = document.getElementById(k);
        if (el) el.checked = data[k] !== false;
      });
      syncAppearanceButtons(data.suite_skin || 'light', data.suite_icon_mode || 'noto', data.suite_muted || '0');
      if (elWelcomeCard) elWelcomeCard.classList.toggle('open', data.essi_welcome_dismissed !== true);

      // Priorizar el tópico abierto en la pestaña activa de ESSI, o el último tópico activo guardado
      const tabTop = await sendMessageToActiveTab({ type: 'SGSS_GET_ACTIVE_TOPICO' });
      if (tabTop && tabTop.ok && tabTop.topico && tabTop.topico.slug && tabTop.topico.slug !== 'general') {
        currentScopeSlug = tabTop.topico.slug;
        currentScopeLabel = tabTop.topico.label || tabTop.topico.slug;
      } else if (data.ntfy_active_scope && data.ntfy_active_scope.scopeSlug) {
        currentScopeSlug = data.ntfy_active_scope.scopeSlug;
        currentScopeLabel = data.ntfy_active_scope.scopeLabel || currentScopeSlug;
      }
      refreshShiftTopic(false, false, currentScopeSlug, currentScopeLabel);
    });
  }

  if (elScopeSelect) {
    elScopeSelect.addEventListener('change', () => {
      const slug = elScopeSelect.value || 'general';
      const entry = knownScopesMap[slug];
      currentScopeSlug = slug;
      currentScopeLabel = (entry && entry.scopeLabel) || slug;
      refreshShiftTopic(false, Boolean(elQrPanel && elQrPanel.classList.contains('open')), currentScopeSlug, currentScopeLabel);
    });
  }

  if (elBtnWelcomeOk) {
    elBtnWelcomeOk.addEventListener('click', () => {
      if (elWelcomeCard) elWelcomeCard.classList.remove('open');
      chrome.storage.local.set({ essi_welcome_dismissed: true });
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
      if (changes.ntfy_topics_by_scope && changes.ntfy_topics_by_scope.newValue) {
        const map = changes.ntfy_topics_by_scope.newValue;
        const entry = map[currentScopeSlug];
        renderScopeSelect(map, currentScopeSlug, (entry && entry.scopeLabel) || currentScopeLabel);
        if (entry && entry.topic && elTopic) {
          elTopic.value = String(entry.topic);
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
        refreshShiftTopic(false, true);
      }
    });
  }

  if (elBtnCopy) {
    elBtnCopy.addEventListener('click', async () => {
      const t = String(elTopic && elTopic.value || '').trim();
      if (!t) return;
      const url = `https://ntfy.sh/${t}`;
      try {
        await navigator.clipboard.writeText(url);
        setStatus(elNtfyStatus, 'Enlace copiado al portapapeles.', 'ok');
      } catch {
        setStatus(elNtfyStatus, url, 'warn');
      }
    });
  }

  if (elBtnRotate) {
    elBtnRotate.addEventListener('click', () => {
      refreshShiftTopic(true, true);
    });
  }

  if (elBtnTest) {
    elBtnTest.addEventListener('click', () => {
      elBtnTest.disabled = true;
      setStatus(elNtfyStatus, 'Enviando prueba...', 'warn');

      const scopeTag = (currentScopeLabel && currentScopeLabel !== 'General') ? ` [${currentScopeLabel}]` : '';
      const title = `ESSI${scopeTag} Prueba Monitor`;
      const body = `Prueba operativa · ${currentScopeLabel || 'Topico'}\nSin datos de pacientes\nHora: ${hhmmss()}`;

      chrome.runtime.sendMessage({ type: 'SGSS_NOTIFY_LOCAL', title, body }, () => {
        void chrome.runtime.lastError;
      });

      chrome.runtime.sendMessage({
        type: 'SGSS_SEND_NTFY',
        scopeSlug: currentScopeSlug,
        scopeLabel: currentScopeLabel,
        title,
        body
      }, (r) => {
        elBtnTest.disabled = false;
        const err = chrome.runtime.lastError;
        if (err) {
          setStatus(elNtfyStatus, `Error: ${err.message}`, 'err');
          return;
        }
        if (r && r.topic && elTopic) elTopic.value = r.topic;
        if (r && r.ok) {
          setStatus(elNtfyStatus, `Enviado (HTTP ${r.status || 200}).`, 'ok');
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
          version: 4,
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

  function buildDiagLogText(bgData, snapshot) {
    const lines = [];
    lines.push('============================================================');
    lines.push('ESSI TOOLS · DIAGNÓSTICO TÉCNICO (SIN DATOS DE PACIENTES)');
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

  async function collectAndExportDiag(mode) {
    setStatus(elJsonStatus, 'Generando diagnóstico .log...', 'warn');
    const bgData = await new Promise(resolve => {
      chrome.runtime.sendMessage({ type: 'SGSS_DIAG_GET' }, (res) => {
        if (chrome.runtime.lastError || !res || !res.ok) return resolve(null);
        resolve(res);
      });
    });
    if (!bgData) {
      setStatus(elJsonStatus, 'No se pudo leer el registro técnico.', 'err');
      return;
    }
    const snapResp = await sendMessageToActiveTab({ type: 'SGSS_CAPTURE_DIAG_SNAPSHOT' });
    const snapshot = (snapResp && snapResp.ok && snapResp.snapshot) ? snapResp.snapshot : null;
    const text = buildDiagLogText(bgData, snapshot);

    if (mode === 'copy') {
      try {
        await navigator.clipboard.writeText(text);
        setStatus(elJsonStatus, `Diagnóstico copiado (${(bgData.logs || []).length} eventos${snapshot ? ' + pantalla' : ''}).`, 'ok');
      } catch {
        setStatus(elJsonStatus, 'No se pudo copiar; usa Descargar .log.', 'warn');
      }
      return;
    }

    const d = new Date();
    const pad = n => String(n).padStart(2, '0');
    const fname = `essi-tools-diag-${formatDateFile()}-${pad(d.getHours())}${pad(d.getMinutes())}.log`;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fname;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus(elJsonStatus, `Archivo .log descargado (${(bgData.logs || []).length} eventos${snapshot ? ' + pantalla' : ''}).`, 'ok');
  }

  if (elBtnDiagDownload) {
    elBtnDiagDownload.addEventListener('click', () => collectAndExportDiag('download'));
  }
  if (elBtnDiagCopy) {
    elBtnDiagCopy.addEventListener('click', () => collectAndExportDiag('copy'));
  }

  loadInitialState();
})();
