// ESSI Tools — Auto-Receta SGSS EsSalud (v42.0 MV3 — Contrato Real GeneXus)
// Autor: Stanyyer Isai Garcia Aguilar
// - 100% offline MV3 (recursos cargados desde data/: diccionario_maestro_essalud.json, presets_receta.json, iconos_essalud.json, skins_essalud.css)
// - Selectores GeneXus centralizados (resilientes a Web Components dinámicos como table[id$="MIGRILLA"])
// - Guardia anti-inyección en popup de búsqueda de farmacia (hbusmatselreccas)
// - Fix off-by-one en marcado de errores de stock/almacén bloqueado + toast flotante explícito

(function () {
  'use strict';

  // Evitar montar Auto-Receta dentro del popup de búsqueda de farmacia (hbusmatselreccas)
  if (/hbusmatselreccas/i.test(location.pathname || '')) return;

  const APP_VERSION = '42.3';
  const App = {};

  // =========================================================================
  // 0. SELECTORES GENEXUS CENTRALIZADOS (hregrecetaemer + WC post-grabación)
  // =========================================================================
  const SELECTORS = {
    errorViewer: '.ErrorViewer, span[id*="ERROR"], .gx-warning-message, span.ErrorMessages, .gx_ev',
    descripcionMaterial: 'span[id*="MATDES"], input[id*="MATDES"], span[id*="MATNOM"], span[id*="DESMED"], span[id*="MEDDES"], span[id*="MATDSC"]',
    grillaCodigos: 'span[id*="MATCOD_"], span[id*="SOLMADMATCOD_"], input[id*="MATCOD_"], input[name*="MATCOD_"], td[id*="MATCOD_"]',
    grillaTablas: 'table[id$="MIGRILLA"] td, table[id*="MIGRILLA"] td, table[id*="GRID"] td, table.Grid td, tr[id*="ContainerRow"] td',
    areaHospitalariaInput: 'input[id^="_SOLMADCAN_"], input[name^="_SOLMADCAN_"]',
    btnGrabar: [
      'input[name="BTNCONFMAT"]',
      'input[value="Graba Medicina"]',
      'input[value="Grabar"]',
      'input[type="button"][value*="Grabar"]'
    ],
    lupaBuscar: '#BUSDESCODIGO, a[onclick*="EENTER"]',
    pacienteSpan: '#MPW0009TXBAPENOM'
  };

  // Precarga offline de recursos MV3 (sin bloquear Fast-Path Boot)
  let __mv3AssetsPromise = null;
  const __mv3Assets = { petitorio: null, iconos: null, skins: null, presets: null };
  function __loadMV3Assets() {
    if (__mv3AssetsPromise) return __mv3AssetsPromise;
    if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.getURL) {
      return Promise.resolve(__mv3Assets);
    }
    const fetchText = (rel) => fetch(chrome.runtime.getURL(rel)).then(r => r.ok ? r.text() : '').catch(() => '');
    __mv3AssetsPromise = Promise.all([
      fetchText('data/diccionario_maestro_essalud.json'),
      fetchText('data/iconos_essalud.json'),
      fetchText('data/skins_essalud.css'),
      fetchText('data/presets_receta.json')
    ]).then(([pet, ico, css, pre]) => {
      __mv3Assets.petitorio = pet;
      __mv3Assets.iconos = ico;
      __mv3Assets.skins = css;
      __mv3Assets.presets = pre;
      if (pre) {
        try {
          const parsed = JSON.parse(pre);
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && Object.keys(parsed).length > 0) {
            PAQUETES_DEFECTO = parsed;
          }
        } catch (e) {}
      }
      return __mv3Assets;
    });
    return __mv3AssetsPromise;
  }
  function __getResourceText(name) {
    if (name === 'PETITORIO_JSON') {
      if (__mv3Assets.petitorio) return __mv3Assets.petitorio;
      if (typeof globalThis !== 'undefined' && globalThis.__AR_TEST_PETITORIO__) return globalThis.__AR_TEST_PETITORIO__;
    }
    if (name === 'ICONOS_JSON' && __mv3Assets.iconos) return __mv3Assets.iconos;
    if (name === 'SKINS_CSS' && __mv3Assets.skins) return __mv3Assets.skins;
    if (name === 'PRESETS_JSON' && __mv3Assets.presets) return __mv3Assets.presets;
    return '';
  }

  // =========================================================================
  // 1. AISLAMIENTO DE PESTAÑA, CONSTANTES Y CONFIGURACIÓN
  // =========================================================================
  if (!window.name) window.name = 'essi_tab_' + Math.random().toString(36).substring(2, 11);
  const TID = window.name;

  let isPageUnloading = false;
  let isStepRunning = false;
  let runGeneration = 0;
  let bootScheduleTimer = null;
  let modRecetaEnabled = true;
  let uiHydrated = false;
  let uiHydrationPromise = null;
  let fastEscBound = false;
  let selectedRowIndices = new Set();
  let selectionAnchorIdx = -1;
  let ignorarGrillaSGSS = false;

  window.addEventListener('beforeunload', () => {
    isPageUnloading = true;
    runGeneration++;
    if (bootScheduleTimer) {
      clearTimeout(bootScheduleTimer);
      bootScheduleTimer = null;
    }
    if (App.Engine && typeof App.Engine.cancelarObservadores === 'function') {
      App.Engine.cancelarObservadores();
    }
  });

  // Llaves aisladas por pestaña (sessionStorage)
  const STORAGE = {
    receta:     `ar_receta_${TID}`,
    paquete:    `ar_pack_${TID}`,
    items:      `ar_items_${TID}`,
    temp_items: `ar_temp_items_${TID}`,
    temp_origin:`ar_temp_origin_${TID}`,
    notes:      `ar_notes_${TID}`,
    min:        `ar_min_${TID}`,
    editor:     `ar_editor_${TID}`,
    usa_ind:    `ar_usa_ind_${TID}`,
    modo_ind:   `ar_modo_ind_${TID}`,
    hist_stack: `ar_hist_stack_${TID}`,
    hist_ptr:   `ar_hist_ptr_${TID}`,
    parser_log: `ar_parser_log_${TID}`,
    run_state:  `ar_run_state_${TID}`
  };

  // Llaves persistentes (localStorage)
  const LS = {
    CUSTOM_PACKS:        'ar_custom_packs_v3',
    DELETED_DEFAULTS:    'ar_deleted_defaults_v3',
    DICCIONARIO:         'ar_diccionario_custom_v3',
    DICCIONARIO_BAK_V40: 'ar_diccionario_custom_bak_v40',
    MIGRATED_V41:        'ar_migrated_v41',
    SKIN:                'ar_skin_v3',
    VIEW_MODE:           'ar_view_mode_v3',
    SPEED:               'ar_speed_mode_v3',
    MUTED:               'ar_muted_v3',
    ICON_MODE:           'ar_icon_mode_v41',
    PANEL_WIDTH:         'ar_panel_width_v3',
    METRICS:             'ar_metrics_v41',
    ROW_CLIPBOARD:       'ar_row_clipboard_v41',
    WAND_CORRECTIONS:    'ar_wand_corr_v42',
    RERECETAR_HANDOFF:   'ar_rerecetar_handoff_v1'
  };

  const RUN_STATE_TTL_MS = 180000; // 3 min sin latido invalida una corrida colgada

  const SPEEDS = {
    turbo: { fieldMs: 25, settleMs: 150, badge: '▌▌▌ TURBO · 150ms/25ms' },
    std:   { fieldMs: 25, settleMs: 450, badge: '▌▌· ESTÁNDAR · 450ms/25ms' },
    audit: { fieldMs: 50, settleMs: 850, badge: '▌·· LENTO · 850ms/50ms' }
  };

  const EMPTY_ROW = () => ({
    codigo: '',
    cantidad: '1',
    dias: '1',
    indicacion: '',
    omitido: false,
    nombreSugerido: '',
    ambiguo: false,
    wandQuery: ''
  });

  // Paquetes clínicos base (cargados desde data/presets_receta.json con respaldo mínimo offline)
  let PAQUETES_DEFECTO = {
    'OBSTÉTRICO': [
      { codigo: '020100144', cantidad: '2', dias: '1' },
      { codigo: '020100440', cantidad: '1', dias: '1' },
      { codigo: '020100985', cantidad: '1', dias: '1' },
      { codigo: '020100998', cantidad: '1', dias: '1' },
      { codigo: '020101305', cantidad: '1', dias: '1' }
    ]
  };

  // Respaldo mínimo si data/diccionario_maestro_essalud.json aún no se cargó
  const DICCIONARIO_FALLBACK = [
    { SAP: '020100144', NOMBRE: 'APOSITO AUTOADHESIVO 6 CM X 7 CM', CORTO: 'APOSITO AUTOADHESIVO', DIFERENCIADOR: '6x7 CM', ALIAS: ['aposito', 'opsite', 'tegaderm'], CATEGORIA: 'MATERIAL MEDICO', PESO: 65 },
    { SAP: '020100440', NOMBRE: 'CATETER ENDOVENOSO PERIFERICO N.18 X 1 1/4"', CORTO: 'CATETER ENDOVENOSO PERIFERICO', DIFERENCIADOR: '18G · 1 1/4"', ALIAS: ['abocath', 'branula', 'cateter', 'cateter ev', 'jelco'], CATEGORIA: 'ANESTESIA', PESO: 98 },
    { SAP: '020100445', NOMBRE: 'CATETER ENDOVENOSO PERIFERICO N.20 X 1 1/4"', CORTO: 'CATETER ENDOVENOSO PERIFERICO', DIFERENCIADOR: '20G · 1 1/4"', ALIAS: ['abocath', 'branula', 'cateter', 'cateter ev', 'jelco'], CATEGORIA: 'ANESTESIA', PESO: 98 },
    { SAP: '020100449', NOMBRE: 'CATETER ENDOVENOSO PERIFERICO N.22 X 1"', CORTO: 'CATETER ENDOVENOSO PERIFERICO', DIFERENCIADOR: '22G · 1"', ALIAS: ['abocath', 'branula', 'cateter', 'cateter ev', 'jelco'], CATEGORIA: 'ANESTESIA', PESO: 98 },
    { SAP: '020100451', NOMBRE: 'CATETER ENDOVENOSO PERIFERICO N.24 X 3/4"', CORTO: 'CATETER ENDOVENOSO PERIFERICO', DIFERENCIADOR: '24G · 3/4"', ALIAS: ['abocath', 'branula', 'cateter', 'cateter ev', 'jelco'], CATEGORIA: 'ANESTESIA', PESO: 98 },
    { SAP: '020100985', NOMBRE: 'EQUIPO DE EXTENSION PARA CATETER VENOSO 30 CM', CORTO: 'EQUIPO DE EXTENSION PARA CATETER VENOSO 30 CM', DIFERENCIADOR: '30 CM', ALIAS: ['extension', 'extension dis'], CATEGORIA: 'MATERIAL MEDICO', PESO: 65 },
    { SAP: '020100998', NOMBRE: 'EQUIPO DE VENOCLISIS', CORTO: 'EQUIPO DE VENOCLISIS', DIFERENCIADOR: '', ALIAS: ['equipo venoclisis', 'infusion', 'venoclisis'], CATEGORIA: 'MATERIAL MEDICO', PESO: 96 },
    { SAP: '020101305', NOMBRE: 'LLAVE DE TRIPLE VIA DESCARTABLE', CORTO: 'LLAVE DE TRIPLE VIA DESCARTABLE', DIFERENCIADOR: '', ALIAS: ['llave 3 vias', 'llave triple', 'triple via'], CATEGORIA: 'MATERIAL MEDICO', PESO: 96 },
    { SAP: '020101257', NOMBRE: 'JERINGA DESCARTABLE 10 CC. CON AGUJA', CORTO: 'JERINGA DESCARTABLE CON AGUJA', DIFERENCIADOR: '10 CC', ALIAS: ['cc', 'inyectable', 'jeringa'], CATEGORIA: 'MATERIAL MEDICO', PESO: 95 },
    { SAP: '020101264', NOMBRE: 'JERINGA DESCARTABLE 20 CC. CON AGUJA', CORTO: 'JERINGA DESCARTABLE CON AGUJA', DIFERENCIADOR: '20 CC', ALIAS: ['cc', 'inyectable', 'jeringa'], CATEGORIA: 'MATERIAL MEDICO', PESO: 95 },
    { SAP: '011050016', NOMBRE: 'CLORURO DE SODIO 0.9% 1L FR', CORTO: 'CLORURO DE SODIO', DIFERENCIADOR: '0.9% · 1000ML', ALIAS: ['1l', 'clna', 'clna 0.9', 'cloruro', 'nacl', 'nacl 0.9', 'salino', 'sf', 'suero', 'suero fisiologico'], CATEGORIA: 'FARMACOLOGIA', PESO: 100 },
    { SAP: '011050021', NOMBRE: 'CLORURO DE SODIO 20 % X 20ML AM', CORTO: 'CLORURO DE SODIO', DIFERENCIADOR: '20% · 20ML AMP', ALIAS: ['clna 20', 'cloruro de sodio 20', 'hipersodio', 'nacl 20'], CATEGORIA: 'FARMACOLOGIA', PESO: 96 },
    { SAP: '011050014', NOMBRE: 'CLORURO DE POTASIO 20 % X 10ML AM', CORTO: 'CLORURO DE POTASIO', DIFERENCIADOR: '20% · 10ML AMP', ALIAS: ['cloruro de potasio 20', 'kalium', 'kcl', 'kcl 20', 'potasio'], CATEGORIA: 'FARMACOLOGIA', PESO: 100 },
    { SAP: '011050027', NOMBRE: 'DEXTROSA O GLUCOSA EN AGUA 5 % X 1 L FR', CORTO: 'DEXTROSA', DIFERENCIADOR: '5 % 1 L FCO', ALIAS: ['dextrosa', 'dextrosa 5', 'dx', 'dx 5', 'glucosa', 'suero glucosado'], CATEGORIA: 'FARMACOLOGIA', PESO: 100 },
    { SAP: '010050035', NOMBRE: 'PARACETAMOL 500 MG TB', CORTO: 'PARACETAMOL', DIFERENCIADOR: '500 MG TAB', ALIAS: ['acetaminofen', 'antipiretico', 'atamel', 'panadol', 'pcm'], CATEGORIA: 'FARMACOLOGIA', PESO: 95 },
    { SAP: '010250042', NOMBRE: 'CEFTRIAXONA (COMO SAL 1 G (CON DILUYENTE) AM', CORTO: 'CEFTRIAXONA', DIFERENCIADOR: '1 G AMP', ALIAS: ['cefalosporina', 'ceftria', 'rocephin'], CATEGORIA: 'FARMACOLOGIA', PESO: 95 },
    { SAP: '010050023', NOMBRE: 'METAMIZOL SODICO 500MG/ ML X 2 ML AM', CORTO: 'METAMIZOL', DIFERENCIADOR: '500MG/ML 2ML', ALIAS: ['antalgina', 'dipirona', 'metamizol', 'novalgina'], CATEGORIA: 'FARMACOLOGIA', PESO: 95 }
  ];

  // =========================================================================
  // 2. UTILIDADES GENERALES E ICONOS EXTERNOS (@resource ICONOS_JSON)
  // =========================================================================
  function normalizarTexto(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normalizarUnidades(str) {
    return normalizarTexto(str)
      .replace(/(\d)(%|MG|MCG|UG|G|ML|CC|L|UI|FR|MM|CM|MEQ)\b/g, '$1 $2')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normalizarSap(raw) {
    const clean = String(raw || '').trim();
    if (!clean || clean === 'NO_PETITORIO') return '';
    return /^\d{5,9}$/.test(clean) ? clean.padStart(9, '0') : '';
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // Copia al portapapeles compatible con sitios hospitalarios en HTTP (sin HTTPS)
  function copiarAlPortapapelesSeguro(texto) {
    const str = String(texto ?? '');
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(str).catch(() => {});
      return true;
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = str;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0;';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return Boolean(ok);
    } catch (e) {
      return false;
    }
  }

  // Distancia de edición (Levenshtein) para corregir errores de tipeo en la Varita Mágica
  function levenshtein(a, b) {
    const s = String(a || '');
    const t = String(b || '');
    if (s === t) return 0;
    if (!s.length) return t.length;
    if (!t.length) return s.length;
    const dp = new Array(t.length + 1);
    for (let j = 0; j <= t.length; j++) dp[j] = j;
    for (let i = 1; i <= s.length; i++) {
      let prev = dp[0];
      dp[0] = i;
      for (let j = 1; j <= t.length; j++) {
        const tmp = dp[j];
        const cost = s[i - 1] === t[j - 1] ? 0 : 1;
        dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
        prev = tmp;
      }
    }
    return dp[t.length];
  }

  function isEditableElement(el) {
    if (!el) return false;
    const tag = (el.tagName || '').toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(el.isContentEditable);
  }

  function isPanelOpenForShortcuts() {
    const panel = document.getElementById('ar-panel');
    if (!panel) return false;
    return !panel.classList.contains('ar-minimized') && !panel.classList.contains('ar-modal-open');
  }

  function clearSelection() {
    selectedRowIndices = new Set();
    selectionAnchorIdx = -1;
  }

  function clampSelection(length) {
    const maxIdx = Math.max(0, length - 1);
    const next = new Set();
    selectedRowIndices.forEach(i => {
      if (i >= 0 && i <= maxIdx) next.add(i);
    });
    selectedRowIndices = next;
    if (selectionAnchorIdx > maxIdx) selectionAnchorIdx = maxIdx;
  }

  let iconosExternos = { fluent: {} };

  function cargarIconosExternos() {
    try {
      const raw = __getResourceText('ICONOS_JSON');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          iconosExternos = {
            fluent: parsed.fluent && typeof parsed.fluent === 'object' ? parsed.fluent : {}
          };
        }
      }
    } catch (err) {
      console.warn('[Auto-Receta SGSS] Error al leer ICONOS_JSON, usando emojis del sistema:', err);
    }
  }

  function getIconModeGlobal() {
    return 'fluent';
  }

  function renderIconoOficial(emojiKey, size = 16) {
    if (emojiKey === '⊘') {
      return `<span style="pointer-events:none;user-select:none;font-size:${Math.max(12, size - 2)}px;line-height:1;font-weight:700;opacity:0.75;">⊘</span>`;
    }
    if (emojiKey === '✓') {
      return `<span style="pointer-events:none;user-select:none;font-size:${Math.max(12, size - 2)}px;line-height:1;font-weight:800;color:#10b981;">✓</span>`;
    }
    if (emojiKey === '▶') {
      return `<span style="pointer-events:none;user-select:none;font-size:${Math.max(11, size - 3)}px;line-height:1;font-weight:800;color:#818cf8;">▶</span>`;
    }

    const altKey = emojiKey.includes('\uFE0F') ? emojiKey.replace(/\uFE0F/g, '') : `${emojiKey}\uFE0F`;
    const src = (iconosExternos.fluent && (iconosExternos.fluent[emojiKey] || iconosExternos.fluent[altKey])) || '';

    if (!src) {
      return `<span style="pointer-events:none;user-select:none;font-size:${Math.max(12, size - 1)}px;line-height:1;">${escapeHtml(emojiKey)}</span>`;
    }
    return `<img src="${src}" alt="${escapeHtml(emojiKey)}" width="${size}" height="${size}" class="ar-ico-img" style="width:${size}px;height:${size}px;" draggable="false" />`;
  }

  // =========================================================================
  // 3. MÉTRICAS ANÓNIMAS Y GESTIÓN DE ESTADO ATÓMICO
  // =========================================================================
  App.Metrics = {
    get() {
      try {
        return JSON.parse(localStorage.getItem(LS.METRICS) || '{}');
      } catch (e) {
        return {};
      }
    },

    record(mutator) {
      try {
        const m = Object.assign({
          busquedas: 0,
          recetasCompletadas: 0,
          itemsInyectados: 0,
          tiempoTotalMs: 0,
          erroresServidorGX: 0,
          usosVarita: 0
        }, App.Metrics.get());
        mutator(m);
        localStorage.setItem(LS.METRICS, JSON.stringify(m));
      } catch (e) {}
    }
  };

  function crearRunStateBase() {
    return {
      status: 'IDLE', // 'IDLE' | 'RUNNING' | 'COMPLETED'
      fase: 'CODIGO', // 'CODIGO' | 'GRABAR' | 'DONE'
      stepIdx: 0,
      queue: [],
      skippedSGSS: [],
      warnings: [],
      startedAt: 0,
      updatedAt: 0,
      patientSig: '',
      audit: null,
      listSignature: '',
      lastErrorSeen: ''
    };
  }

  App.State = {
    getRunState() {
      try {
        const raw = sessionStorage.getItem(STORAGE.run_state);
        if (!raw) return crearRunStateBase();
        const parsed = JSON.parse(raw);
        return Object.assign(crearRunStateBase(), parsed || {});
      } catch (e) {
        return crearRunStateBase();
      }
    },

    setRunState(nextObj) {
      const merged = Object.assign(crearRunStateBase(), nextObj || {});
      if (merged.status === 'RUNNING') {
        merged.updatedAt = Date.now();
      }
      try {
        sessionStorage.setItem(STORAGE.run_state, JSON.stringify(merged));
      } catch (e) {}
      return merged;
    },

    patchRunState(mutatorFn) {
      const current = App.State.getRunState();
      const updated = mutatorFn(current) || current;
      return App.State.setRunState(updated);
    },

    resetRunState() {
      return App.State.setRunState(crearRunStateBase());
    },

    getActivo() {
      return App.State.getRunState().status === 'RUNNING';
    },

    getSpeedMode() {
      const m = localStorage.getItem(LS.SPEED) || 'std';
      return SPEEDS[m] ? m : 'std';
    },

    setSpeedMode(spd) {
      if (!SPEEDS[spd]) return false;
      localStorage.setItem(LS.SPEED, spd);
      return true;
    },

    isMuted() {
      return localStorage.getItem(LS.MUTED) === '1';
    },

    getUsaInd() {
      return sessionStorage.getItem(STORAGE.usa_ind) !== '0';
    },

    getModoInd() {
      return sessionStorage.getItem(STORAGE.modo_ind) || 'RP';
    },

    getDeletedDefaults() {
      try {
        const arr = JSON.parse(localStorage.getItem(LS.DELETED_DEFAULTS) || '[]');
        return Array.isArray(arr) ? arr : [];
      } catch (e) {
        return [];
      }
    },

    getTempItems() {
      try {
        const raw = sessionStorage.getItem(STORAGE.temp_items);
        if (!raw) return [EMPTY_ROW()];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) && parsed.length > 0 ? parsed : [EMPTY_ROW()];
      } catch (e) {
        return [EMPTY_ROW()];
      }
    },

    setTempItems(arr) {
      const safe = Array.isArray(arr) && arr.length > 0 ? arr : [EMPTY_ROW()];
      try { sessionStorage.setItem(STORAGE.temp_items, JSON.stringify(safe)); } catch (e) {}
    },

    getTodosLosPaquetes() {
      const res = {};
      try {
        const custom = JSON.parse(localStorage.getItem(LS.CUSTOM_PACKS) || '{}');
        if (custom && typeof custom === 'object') {
          Object.keys(custom).forEach(k => {
            if (k && k !== '⚡ TEMP' && Array.isArray(custom[k])) res[k] = custom[k];
          });
        }
      } catch (e) {}
      res['⚡ TEMP'] = App.State.getTempItems();
      return res;
    },

    getPaqueteActual() {
      const packs = App.State.getTodosLosPaquetes();
      const saved = sessionStorage.getItem(STORAGE.paquete);
      if (saved && packs[saved]) return saved;
      const first = Object.keys(packs)[0] || '⚡ TEMP';
      sessionStorage.setItem(STORAGE.paquete, first);
      return first;
    },

    setPaqueteActual(nombre) {
      sessionStorage.setItem(STORAGE.paquete, nombre);
    },

    clonarItems(packName) {
      const packs = App.State.getTodosLosPaquetes();
      const src = packs[packName];
      if (!Array.isArray(src) || src.length === 0) return [EMPTY_ROW()];
      return src.map(x => ({
        codigo: String(x.codigo || '').trim(),
        cantidad: String(x.cantidad ?? '1'),
        dias: String(x.dias ?? '1'),
        indicacion: String(x.indicacion || ''),
        omitido: Boolean(x.omitido),
        nombreSugerido: String(x.nombreSugerido || '')
      }));
    },

    getItems() {
      try {
        const raw = sessionStorage.getItem(STORAGE.items);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (e) {}
      const cloned = App.State.clonarItems(App.State.getPaqueteActual());
      App.State.setItems(cloned);
      return cloned;
    },

    setItems(arr) {
      const safe = Array.isArray(arr) && arr.length > 0 ? arr : [EMPTY_ROW()];
      try { sessionStorage.setItem(STORAGE.items, JSON.stringify(safe)); } catch (e) {}
    },

    getOpenNotes() {
      try {
        const arr = JSON.parse(sessionStorage.getItem(STORAGE.notes) || '[]');
        return Array.isArray(arr) ? arr : [];
      } catch (e) {
        return [];
      }
    },

    setOpenNotes(arr) {
      try { sessionStorage.setItem(STORAGE.notes, JSON.stringify(Array.isArray(arr) ? arr : [])); } catch (e) {}
    },

    contarActivos(itemsArray = null) {
      const items = itemsArray || App.State.getItems();
      return items.filter(it => !it.omitido && Boolean(normalizarSap(it.codigo))).length;
    },

    getListaActivaFirma(itemsArray = null) {
      const items = itemsArray || App.State.getItems();
      return items
        .filter(it => !it.omitido && Boolean(normalizarSap(it.codigo)))
        .map(it => `${normalizarSap(it.codigo)}|${String(it.cantidad ?? '1')}|${String(it.dias ?? '1')}|${String(it.indicacion || '')}`)
        .join(';;');
    },

    textoResumenEstado() {
      const items = App.State.getItems();
      const activos = App.State.contarActivos(items);
      const omitidos = items.filter(it => it.omitido && (it.codigo || it.nombreSugerido)).length;
      const rs = App.State.getRunState();
      if (rs.status === 'RUNNING') {
        return `Inyectando ${Math.min(rs.stepIdx + 1, rs.queue.length)}/${rs.queue.length}...`;
      }
      if (selectedRowIndices.size > 0) {
        return `☑ ${selectedRowIndices.size} sel. · Ctrl+C copiar`;
      }
      const { colaNueva, yaEnSGSS } = App.Engine.construirColaDiferencial(items);
      if (yaEnSGSS.length > 0) {
        const sufOmit = omitidos > 0 ? ` · ${omitidos} omit.` : '';
        return colaNueva.length > 0
          ? `Listo · ${colaNueva.length} pendiente${colaNueva.length === 1 ? '' : 's'} · ${yaEnSGSS.length} en ESSI${sufOmit}`
          : `✓ ${yaEnSGSS.length} ya en ESSI${sufOmit}`;
      }
      if (omitidos > 0) return `Listo · ${activos} activos · ${omitidos} omitidos`;
      return `Listo · ${activos} activo${activos === 1 ? '' : 's'}`;
    },

    ensureInitialHistory(items, packName) {
      try {
        const stack = JSON.parse(sessionStorage.getItem(STORAGE.hist_stack) || '[]');
        if (!Array.isArray(stack) || stack.length === 0) {
          App.State.pushHistory(items, packName, 'Estado inicial');
        }
      } catch (e) {
        App.State.pushHistory(items, packName, 'Estado inicial');
      }
    },

    pushHistory(items, packName, desc = '') {
      try {
        let stack = JSON.parse(sessionStorage.getItem(STORAGE.hist_stack) || '[]');
        let ptr = parseInt(sessionStorage.getItem(STORAGE.hist_ptr) || '-1', 10);
        if (!Array.isArray(stack)) stack = [];
        if (ptr < stack.length - 1) stack = stack.slice(0, ptr + 1);
        stack.push({
          pack: packName || App.State.getPaqueteActual(),
          items: JSON.parse(JSON.stringify(items)),
          desc
        });
        if (stack.length > 35) stack.shift();
        sessionStorage.setItem(STORAGE.hist_stack, JSON.stringify(stack));
        sessionStorage.setItem(STORAGE.hist_ptr, String(stack.length - 1));
      } catch (e) {}
    },

    aplicarSnapshotHistorial(snap, etiqueta) {
      if (!snap || !Array.isArray(snap.items)) return;
      App.State.setPaqueteActual(snap.pack);
      App.State.setItems(snap.items);
      if (snap.pack === '⚡ TEMP') {
        App.State.setTempItems(snap.items);
      } else {
        try {
          const custom = JSON.parse(localStorage.getItem(LS.CUSTOM_PACKS) || '{}');
          custom[snap.pack] = JSON.parse(JSON.stringify(snap.items));
          localStorage.setItem(LS.CUSTOM_PACKS, JSON.stringify(custom));
          window.dispatchEvent(new CustomEvent('sgss-presets-dirty'));
        } catch (e) {}
      }
      if (!App.State.getActivo()) App.State.resetRunState();
      clampSelection(snap.items.length);
      App.UI.renderTabs();
      App.UI.renderLista();
      App.UI.actualizarBotonInicioSegunSGSS(snap.items);
      App.UI.playSound('pop');
      App.UI.notificarEstadoTemporal(etiqueta);
    },

    undo() {
      if (App.UI.bloqueadoPorInyeccion()) return;
      try {
        const stack = JSON.parse(sessionStorage.getItem(STORAGE.hist_stack) || '[]');
        const ptr = parseInt(sessionStorage.getItem(STORAGE.hist_ptr) || '-1', 10);
        if (ptr <= 0 || !stack[ptr - 1]) {
          App.UI.notificarEstadoTemporal('↩ Nada que deshacer');
          return;
        }
        const nextPtr = ptr - 1;
        sessionStorage.setItem(STORAGE.hist_ptr, String(nextPtr));
        App.State.aplicarSnapshotHistorial(stack[nextPtr], `↩ Deshacer: ${stack[ptr]?.desc || ''}`);
      } catch (e) {}
    },

    redo() {
      if (App.UI.bloqueadoPorInyeccion()) return;
      try {
        const stack = JSON.parse(sessionStorage.getItem(STORAGE.hist_stack) || '[]');
        const ptr = parseInt(sessionStorage.getItem(STORAGE.hist_ptr) || '-1', 10);
        if (ptr < 0 || ptr >= stack.length - 1 || !stack[ptr + 1]) {
          App.UI.notificarEstadoTemporal('↪ Nada que rehacer');
          return;
        }
        const nextPtr = ptr + 1;
        sessionStorage.setItem(STORAGE.hist_ptr, String(nextPtr));
        App.State.aplicarSnapshotHistorial(stack[nextPtr], `↪ Rehacer: ${stack[nextPtr]?.desc || ''}`);
      } catch (e) {}
    },

    autoGuardar(items, targetPack = null, desc = '') {
      const pack = targetPack || App.State.getPaqueteActual();
      const safeItems = Array.isArray(items) && items.length > 0 ? items : [EMPTY_ROW()];
      App.State.setItems(safeItems);

      if (pack === '⚡ TEMP') {
        App.State.setTempItems(safeItems);
      } else {
        try {
          const custom = JSON.parse(localStorage.getItem(LS.CUSTOM_PACKS) || '{}');
          custom[pack] = JSON.parse(JSON.stringify(safeItems));
          localStorage.setItem(LS.CUSTOM_PACKS, JSON.stringify(custom));
          window.dispatchEvent(new CustomEvent('sgss-presets-dirty'));
        } catch (e) {}
      }

      const rs = App.State.getRunState();
      if (rs.status === 'COMPLETED' && rs.listSignature !== App.State.getListaActivaFirma(safeItems)) {
        App.State.resetRunState();
      }

      App.State.pushHistory(safeItems, pack, desc);
    },

    renombrarPaquete(oldName, rawNewName) {
      if (!oldName || oldName === '⚡ TEMP') {
        return { ok: false, error: 'BORRADOR no se puede renombrar' };
      }
      const next = String(rawNewName || '').trim().toUpperCase();
      if (!next) return { ok: false, error: 'Escribe un nombre válido' };
      if (next === '⚡ TEMP') return { ok: false, error: 'Ese nombre está reservado para BORRADOR' };
      if (next === oldName) return { ok: false, error: '' };
      try {
        const custom = JSON.parse(localStorage.getItem(LS.CUSTOM_PACKS) || '{}');
        if (!custom || typeof custom !== 'object' || !Object.prototype.hasOwnProperty.call(custom, oldName)) {
          return { ok: false, error: 'No se encontró el paquete' };
        }
        if (Object.prototype.hasOwnProperty.call(custom, next)) {
          return { ok: false, error: `Ya existe un paquete llamado "${next}"` };
        }
        const rebuilt = {};
        Object.keys(custom).forEach(k => {
          rebuilt[k === oldName ? next : k] = custom[k];
        });
        localStorage.setItem(LS.CUSTOM_PACKS, JSON.stringify(rebuilt));
        if (App.State.getPaqueteActual() === oldName) {
          App.State.setPaqueteActual(next);
        }
        window.dispatchEvent(new CustomEvent('sgss-presets-dirty'));
        return { ok: true, name: next };
      } catch (e) {
        return { ok: false, error: 'Error al renombrar el paquete' };
      }
    },

    logParser(entry) {
      try {
        const arr = JSON.parse(sessionStorage.getItem(STORAGE.parser_log) || '[]');
        arr.push(Object.assign({ ts: new Date().toLocaleTimeString() }, entry));
        if (arr.length > 40) arr.shift();
        sessionStorage.setItem(STORAGE.parser_log, JSON.stringify(arr));
      } catch (e) {}
    },

    copiarTelemetria() {
      const rsRaw = App.State.getRunState();
      const rsSafe = Object.assign({}, rsRaw, {
        patientSig: rsRaw && rsRaw.patientSig ? '[REDACTADO]' : ''
      });
      const errVisible = (App.Engine && App.Engine.leerErrorGeneXus) ? String(App.Engine.leerErrorGeneXus() || '').replace(/\b\d{7,}\b/g, '[ID]') : '';
      const payload = {
        version: APP_VERSION,
        fecha: new Date().toISOString(),
        servlet: location.pathname,
        paqueteActual: App.State.getPaqueteActual(),
        speedMode: App.State.getSpeedMode(),
        skin: App.UI.getSkinActual(),
        iconMode: getIconModeGlobal(),
        diccionarioCargado: diccionarioEsSalud.length,
        errorViewerVisible: errVisible,
        runState: rsSafe,
        metricas: App.Metrics.get(),
        parserLog: (() => {
          try { return JSON.parse(sessionStorage.getItem(STORAGE.parser_log) || '[]'); } catch (e) { return []; }
        })()
      };
      const txt = JSON.stringify(payload, null, 2);
      if (copiarAlPortapapelesSeguro(txt)) {
        App.UI.playSound('done');
        App.UI.notificarEstadoTemporal('Diagnóstico copiado al portapapeles');
      } else {
        console.log('[Auto-Receta SGSS Telemetry]', payload);
        App.UI.notificarEstadoTemporal('Diagnóstico impreso en consola F12');
      }
    }
  };

  // =========================================================================
  // 4. DICCIONARIO EN RAM (SYNC v9), ÍNDICE DE PREFIJOS, CHIPS Y PARSER (NLP)
  // =========================================================================
  let diccionarioEsSalud = [];
  let mapaSAP = {};
  let mapaFamilias = new Map();
  let indicePrefijos = new Map();

  const UNIT_TOKENS_LOW_SELECTIVITY = new Set(['ML', 'CC', 'L', 'MG', 'MCG', 'UG', 'UI', 'FR', 'MM', 'CM', 'MEQ']);

  function construirChipsDesambiguados(variantes) {
    const baseEntries = variantes.map(item => {
      const rawDif = String(item.DIFERENCIADOR || '').trim();
      const baseLabel = rawDif || item.SAP.slice(-4);
      return { item, baseLabel, norm: normalizarUnidades(baseLabel) };
    });

    const conteo = new Map();
    baseEntries.forEach(e => conteo.set(e.norm, (conteo.get(e.norm) || 0) + 1));

    return baseEntries.map(({ item, baseLabel, norm }) => {
      if ((conteo.get(norm) || 0) <= 1) {
        return { item, label: baseLabel };
      }
      const resto = normalizarTexto(item.NOMBRE)
        .replace(normalizarTexto(item.CORTO), '')
        .replace(norm, '')
        .replace(/[^A-Z0-9/%." ]+/g, ' ')
        .trim()
        .split(/\s+/)
        .filter(t => t.length >= 2)
        .slice(0, 2)
        .join(' ');
      const label = resto ? `${baseLabel} · ${resto}`.slice(0, 22) : `${baseLabel} · ${item.SAP.slice(-3)}`;
      return { item, label };
    });
  }

  function tokenizarBusqueda(str) {
    return normalizarUnidades(str)
      .replace(/[()[\],;:]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
  }

  function escapeRegexLiteral(s) {
    return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function matchTokenEstricto(texto, tok) {
    if (!texto || !tok) return false;
    if (tok === '%') return texto.includes('%');
    if (/^\d+(?:[.,]\d+)?$/.test(tok) || tok.length === 1) {
      const re = new RegExp(`(?:^|[^A-Z0-9.])${escapeRegexLiteral(tok)}(?:$|[^A-Z0-9.])`);
      return re.test(texto);
    }
    return texto.includes(tok);
  }

  function tokenScoreEnRegistro(reg, tok, totalTokens = 1) {
    if (tok === 'CC' || tok === 'ML') {
      const reVol = /\b(ML|CC)\b/;
      if (reVol.test(reg._NORM_DIF)) return 24;
      if (reVol.test(reg._NORM_BLOB)) return 14;
      return 0;
    }
    const usarEstricto = /^\d+(?:[.,]\d+)?$/.test(tok) || (tok.length === 1 && totalTokens > 1);
    if (usarEstricto) {
      if (matchTokenEstricto(reg._NORM_DIF, tok)) return 30;
      if (matchTokenEstricto(reg._NORM_CORTO, tok)) return 26;
      if (reg.ALIAS.some(a => matchTokenEstricto(a, tok))) return 24;
      if (matchTokenEstricto(reg._NORM_NOMBRE, tok)) return 18;
      return 0;
    }
    if (reg._NORM_CORTO.startsWith(tok)) return 40;
    if (reg._NORM_CORTO.includes(tok)) return 28;
    if (reg.ALIAS.some(a => a === tok || a.startsWith(tok))) return 36;
    if (reg._NORM_DIF.includes(tok)) return 24;
    if (reg._NORM_BLOB.includes(tok)) return 14;
    return 0;
  }

  App.Dict = {
    getCustom() {
      try { return JSON.parse(localStorage.getItem(LS.DICCIONARIO) || '{}'); } catch (e) { return {}; }
    },

    guardarCustom(sap, nuevoTexto) {
      const cleanSap = normalizarSap(sap);
      if (!cleanSap) return;
      const dic = App.Dict.getCustom();
      const limpio = String(nuevoTexto || '').trim().toUpperCase();
      if (limpio) dic[cleanSap] = limpio;
      else delete dic[cleanSap];
      localStorage.setItem(LS.DICCIONARIO, JSON.stringify(dic));
      try { window.dispatchEvent(new CustomEvent('sgss-presets-dirty')); } catch (e) {}

      if (mapaSAP[cleanSap]) {
        const reg = mapaSAP[cleanSap];
        reg.CUSTOM_DISPLAY = limpio || '';
        reg.DISPLAY = limpio || (reg.DIFERENCIADOR ? `${reg.CORTO} ${reg.DIFERENCIADOR}` : reg.CORTO);
        reg._NORM_CUSTOM = normalizarUnidades(reg.CUSTOM_DISPLAY);
        reg._NORM_BLOB = `${reg._NORM_NOMBRE} ${reg._NORM_CORTO} ${reg._NORM_DIF} ${reg._NORM_CUSTOM} ${reg.ALIAS.join(' ')} ${reg.SAP}`;
        const idx = diccionarioEsSalud.indexOf(reg);
        if (idx >= 0 && reg._NORM_CUSTOM) {
          tokenizarBusqueda(reg._NORM_CUSTOM).forEach(tok => {
            if (tok.length < 2) return;
            const p2 = tok.slice(0, 2);
            if (!indicePrefijos.has(p2)) indicePrefijos.set(p2, new Set());
            indicePrefijos.get(p2).add(idx);
            if (tok.length >= 3) {
              const p3 = tok.slice(0, 3);
              if (!indicePrefijos.has(p3)) indicePrefijos.set(p3, new Set());
              indicePrefijos.get(p3).add(idx);
            }
          });
        }
      }
    },

    migrarCustomV41SiAplica() {
      try {
        if (localStorage.getItem(LS.MIGRATED_V41) === '1') return;
        const raw = localStorage.getItem(LS.DICCIONARIO);
        if (raw && !localStorage.getItem(LS.DICCIONARIO_BAK_V40)) {
          localStorage.setItem(LS.DICCIONARIO_BAK_V40, raw);
        }
        localStorage.setItem(LS.MIGRATED_V41, '1');
      } catch (e) {}
    },

    init() {
      App.Dict.migrarCustomV41SiAplica();
      let fuente = DICCIONARIO_FALLBACK;
      try {
        {
          const raw = __getResourceText('PETITORIO_JSON');
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 0) fuente = parsed;
          }
        }
      } catch (err) {
        console.warn('[Auto-Receta SGSS] Error cargando PETITORIO_JSON, usando fallback:', err);
      }

      const customMap = App.Dict.getCustom();
      diccionarioEsSalud = [];
      mapaSAP = {};
      mapaFamilias = new Map();
      indicePrefijos = new Map();

      fuente.forEach(rawItem => {
        if (!rawItem || !rawItem.SAP) return;
        const sap = String(rawItem.SAP).trim().padStart(9, '0');
        if (mapaSAP[sap]) return;

        const nombre = String(rawItem.NOMBRE || rawItem.CORTO || sap).trim().toUpperCase();
        const corto = String(rawItem.CORTO || nombre).trim().toUpperCase();
        const dif = String(rawItem.DIFERENCIADOR || '').trim().toUpperCase();
        const categoria = String(rawItem.CATEGORIA || '').trim().toUpperCase();
        const peso = Number.isFinite(Number(rawItem.PESO)) ? Number(rawItem.PESO) : 50;
        const aliasArr = Array.isArray(rawItem.ALIAS)
          ? rawItem.ALIAS.map(a => normalizarUnidades(a)).filter(Boolean)
          : [];
        const customDisplay = customMap[sap] || '';
        const display = customDisplay || (dif ? `${corto} ${dif}` : corto);

        const normNombre = normalizarUnidades(nombre);
        const normCorto = normalizarUnidades(corto);
        const normDif = normalizarUnidades(dif);
        const normCustom = normalizarUnidades(customDisplay);
        const searchBlob = `${normNombre} ${normCorto} ${normDif} ${normCustom} ${aliasArr.join(' ')} ${sap}`;
        const tokens = Array.from(new Set(tokenizarBusqueda(searchBlob)));

        const reg = {
          SAP: sap,
          NOMBRE: nombre,
          CORTO: corto,
          DIFERENCIADOR: dif,
          DISPLAY: display,
          CUSTOM_DISPLAY: customDisplay,
          ALIAS: aliasArr,
          CATEGORIA: categoria,
          PESO: peso,
          _NORM_NOMBRE: normNombre,
          _NORM_CORTO: normCorto,
          _NORM_DIF: normDif,
          _NORM_CUSTOM: normCustom,
          _NORM_BLOB: searchBlob
        };

        const idx = diccionarioEsSalud.length;
        diccionarioEsSalud.push(reg);
        mapaSAP[sap] = reg;

        if (!mapaFamilias.has(normCorto)) mapaFamilias.set(normCorto, []);
        mapaFamilias.get(normCorto).push(reg);

        tokens.forEach(tok => {
          if (tok.length < 2) return;
          const p2 = tok.slice(0, 2);
          if (!indicePrefijos.has(p2)) indicePrefijos.set(p2, new Set());
          indicePrefijos.get(p2).add(idx);
          if (tok.length >= 3) {
            const p3 = tok.slice(0, 3);
            if (!indicePrefijos.has(p3)) indicePrefijos.set(p3, new Set());
            indicePrefijos.get(p3).add(idx);
          }
        });
      });

      mapaFamilias.forEach(lista => {
        lista.sort((a, b) => {
          if (b.PESO !== a.PESO) return b.PESO - a.PESO;
          return (a.DIFERENCIADOR || a.SAP).localeCompare(b.DIFERENCIADOR || b.SAP, 'es', { numeric: true });
        });
      });
    },

    getEmoji(nombre = '', display = '', categoria = '', dif = '') {
      const txt = normalizarTexto(`${nombre} ${display} ${dif}`);
      const cat = normalizarTexto(categoria);
      if (cat === 'LABORATORIO' || /\b(HEMOCULTIVO|UROCULTIVO|HECES|PORTAOBJETO|CUBREOBJETO|LANCETA|TUBO CAPILAR|TUBO PARA EXTRACCION|HISOPO|TRANSPORTE)\b/.test(txt)) return '🧪';
      if (/\b(SUTURA|VICRYL|CATGUT|NYLON|POLIGLICOLICO|POLIGLACTIN|POLIPROPILENO|POLIDIOXANONA|SEDA NEGRA)\b/.test(txt)) return '🧵';
      if (/\b(GASA|APOSITO|ESPARADRAPO|VENDA|ALGODON|TORUNDA|COMPRESA|MECHA)\b/.test(txt)) return '🩹';
      if (/\b(CLORURO DE SODIO|DEXTROSA|LACTATO RINGER|AGUA DESTILADA|SOLUCION POLIELECTROLITICA|MANITOL|GOTAS|JARABE|SUSPENSION|LIQUIDO ORAL|ELIXIR|COLIRIO|ALCOHOL ETILICO|CLORHEXIDINA|YODO-POVIDONA|PEROXIDO)\b/.test(txt) && !/\b(TB|TAB|CREMA|UNGUENTO|POMADA|GEL|TU|TUBO)\b/.test(txt)) return '💧';
      if (/\b(INH|INHALADOR|AEROSOL|SPRAY|NBZ|NEBULIZ|MASCARA|CANULA|TUBO ENDOTRAQUEAL|CPAP|CIRCUITO|AEROCAMARA|OXIGENO|FILTRO RESPIRATORIO|VALVULA)\b/.test(txt)) return '💨';
      if (/\b(CREMA|UNGUENTO|POMADA|GEL|LOCION|JALEA|PASTA|\bTU\b|\bTUBO\b)\b/.test(txt)) return '🧴';
      if (/\b(JERINGA|AGUJA|CATETER|SCALP|VENOCLISIS|MICROGOTERO|EXTENSION|LLAVE DE TRIPLE|LINEA PARA BOMBA|\bAM\b|\bAMP\b|AMPOLLA|INYECTABLE|INF IV|VACUNA|INSULINA|CON DILUYENTE)\b/.test(txt)) return '💉';
      if (/\b(SONDA|BOLSA COLECTORA|GUANTE|BISTURI|DREN|ELECTRODO|TIRA REACTIVA|ESPECULO|MANDIL|MASCARILLA|CLAMP|BAJALENGUA)\b/.test(txt)) return '🩺';
      if (/\b(FR|FCO)\b/.test(txt) && /\b(MG\/ML|MG\/5\s*ML|MCG\/ML|UI\/ML|G\/ML|SOLUCION\s+OFTALMICA|SOLUCION\s+ORAL|ENEMA|\d+\s*ML)\b/.test(txt) && !/\b(TB|TAB|CAP|CAPS|SOBRE|P\/INF|INYECTABLE|INY|VIAL|CON DILUYENTE)\b/.test(txt)) return '💧';
      return '💊';
    },

    obtenerInfo(sapRaw, nombreSugerido = '') {
      const raw = String(sapRaw || '').trim();
      if (!raw && !nombreSugerido) {
        return { conocido: false, display: '', texto: 'VACÍO', icono: '❓', reg: null };
      }
      if (raw === 'NO_PETITORIO') {
        const sug = String(nombreSugerido || 'NO ENCONTRADO EN PETITORIO').trim().toUpperCase();
        return { conocido: false, display: sug, texto: `${sug} · NO EN PETITORIO`, icono: '⚠️', reg: null };
      }
      const sap = normalizarSap(raw);
      const reg = sap ? mapaSAP[sap] : null;
      if (reg) {
        return {
          conocido: true,
          display: reg.DISPLAY,
          texto: reg.NOMBRE,
          icono: App.Dict.getEmoji(reg.NOMBRE, reg.DISPLAY, reg.CATEGORIA, reg.DIFERENCIADOR),
          reg
        };
      }
      const fallbackTxt = String(nombreSugerido || raw).trim().toUpperCase();
      return { conocido: false, display: fallbackTxt, texto: fallbackTxt, icono: '❓', reg: null };
    },

    obtenerHermanos(sapRaw) {
      const sap = normalizarSap(sapRaw);
      const reg = sap ? mapaSAP[sap] : null;
      if (!reg) return [];
      return mapaFamilias.get(reg._NORM_CORTO) || [];
    },

    formatearCelda(it) {
      if (!it) return '';
      if (it.codigo === 'NO_PETITORIO') {
        return `⚠️ ${it.nombreSugerido || 'NO EN PETITORIO'}`;
      }
      if (!it.codigo && !it.nombreSugerido) return '';
      if (App.UI && typeof App.UI.getViewMode === 'function' && App.UI.getViewMode() === 'code') {
        return it.codigo || '';
      }
      const info = App.Dict.obtenerInfo(it.codigo, it.nombreSugerido);
      return info.conocido ? info.display : (it.codigo || it.nombreSugerido || '');
    },

    verificarCoherencia(it) {
      if (!it || it.omitido || !it.codigo || it.codigo === 'NO_PETITORIO') return '';
      const cant = parseFloat(String(it.cantidad || '0').replace(',', '.')) || 0;
      const dias = parseFloat(String(it.dias || '0').replace(',', '.')) || 0;
      if (cant <= 0) return 'Cantidad debe ser mayor a 0';
      if (dias > 90) return 'Duración mayor a 90 días';

      const sap = normalizarSap(it.codigo);
      const reg = sap ? mapaSAP[sap] : null;
      if (!reg) return '';

      const nm = `${reg._NORM_NOMBRE} ${reg._NORM_DIF}`;
      if (/\b(JARABE|SUSPENSION|LIQUIDO ORAL|GOTAS|CREMA|UNGUENTO|POMADA|GEL|TU|TUBO|INH|SPRAY|NBZ|COLIRIO)\b/.test(nm) && cant > 4) {
        return `¿Confirmas ${cant} unidades de este envase?`;
      }
      if (/\b(CLORURO DE SODIO 20|CLORURO DE POTASIO 20)\b/.test(nm) && cant > 10) {
        return `Verificar cantidad alta: ${cant} de electrolito concentrado`;
      }
      if (/\b(TB|TAB)\b/.test(nm) && cant > 120) {
        return `Cantidad alta de tabletas: ${cant}`;
      }
      return '';
    },

    buscarSugerenciasAgrupadas(query, maxGrupos = 8) {
      const tokens = tokenizarBusqueda(query);
      if (tokens.length === 0 || diccionarioEsSalud.length === 0) return [];
      App.Metrics.record(m => { m.busquedas += 1; });

      const rawTrim = String(query || '').trim();
      if (/^\d{5,9}$/.test(rawTrim)) {
        const hitsSap = diccionarioEsSalud
          .filter(r => r.SAP.includes(rawTrim))
          .sort((a, b) => {
            const aStarts = a.SAP.startsWith(rawTrim) ? 1 : 0;
            const bStarts = b.SAP.startsWith(rawTrim) ? 1 : 0;
            if (bStarts !== aStarts) return bStarts - aStarts;
            return b.PESO - a.PESO;
          })
          .slice(0, maxGrupos);
        return hitsSap.map(item => ({ tipo: 'ITEM', item, score: 100 }));
      }

      // Intersección rápida de índices por prefijo (2 o 3 letras)
      const tokensSelectivos = tokens.filter(t => t.length >= 2 && !UNIT_TOKENS_LOW_SELECTIVITY.has(t) && t !== '%');
      let candidatosIdx = null;

      for (const tok of tokensSelectivos) {
        const key = tok.length >= 3 ? tok.slice(0, 3) : tok.slice(0, 2);
        const bucket = indicePrefijos.get(key);
        if (!bucket || bucket.size === 0) continue;
        if (candidatosIdx === null) {
          candidatosIdx = new Set(bucket);
        } else {
          const inter = new Set();
          bucket.forEach(idx => { if (candidatosIdx.has(idx)) inter.add(idx); });
          if (inter.size > 0) candidatosIdx = inter;
        }
      }

      const pool = candidatosIdx
        ? Array.from(candidatosIdx).map(i => diccionarioEsSalud[i])
        : diccionarioEsSalud;

      const queryNorm = normalizarUnidades(query);
      const pide09 = /\b0\.9\b/.test(queryNorm);
      const pide20 = /\b20\s*%/.test(queryNorm);

      const scored = [];
      for (let i = 0; i < pool.length; i++) {
        const reg = pool[i];
        let totalScore = 0;
        let allMatched = true;

        for (let t = 0; t < tokens.length; t++) {
          const pts = tokenScoreEnRegistro(reg, tokens[t], tokens.length);
          if (pts <= 0) {
            allMatched = false;
            break;
          }
          totalScore += pts;
        }
        if (!allMatched) continue;

        if (reg._NORM_CORTO.startsWith(tokens[0])) totalScore += 55;
        if (reg.ALIAS.includes(tokens[0])) totalScore += 45;
        if (pide09 && /20\s*%/.test(reg._NORM_NOMBRE)) totalScore -= 120;
        if (pide20 && /0\.9\s*%/.test(reg._NORM_NOMBRE)) totalScore -= 120;
        totalScore += reg.PESO * 0.45;

        scored.push({ reg, score: totalScore });
      }

      if (scored.length === 0) return [];
      scored.sort((a, b) => b.score - a.score || b.reg.PESO - a.reg.PESO);

      const gruposMap = new Map();
      for (const entry of scored) {
        const k = entry.reg._NORM_CORTO;
        if (!gruposMap.has(k)) {
          gruposMap.set(k, { maxScore: entry.score, matched: [] });
        }
        gruposMap.get(k).matched.push(entry.reg);
      }

      const resultados = [];
      gruposMap.forEach(({ maxScore, matched }, normCorto) => {
        if (resultados.length >= maxGrupos) return;
        const familiaCompleta = mapaFamilias.get(normCorto) || matched;

        if (matched.length === 1 && (tokens.length >= 2 || familiaCompleta.length === 1 || matched.length < familiaCompleta.length)) {
          resultados.push({ tipo: 'ITEM', item: matched[0], score: maxScore });
        } else {
          const ref = matched[0];
          const variantesParaChips = matched.length > 1 ? matched : familiaCompleta;
          resultados.push({
            tipo: 'FAMILY',
            corto: ref.CORTO,
            categoria: ref.CATEGORIA,
            nombreRef: ref.NOMBRE,
            difRef: ref.DIFERENCIADOR,
            peso: ref.PESO,
            score: maxScore,
            variants: construirChipsDesambiguados(variantesParaChips)
          });
        }
      });

      return resultados;
    }
  };

  // Palabras genéricas que jamás deben resolver solas a un insumo aleatorio en el recorte progresivo
  const PALABRAS_GENERICAS_NO_DRUG = new Set([
    'CONTROL', 'POR', 'PARA', 'CON', 'SIN', 'SOLUCION', 'AGUA', 'DE', 'EN', 'EL', 'LA', 'LOS', 'LAS',
    'USO', 'VIA', 'CADA', 'HORA', 'HORAS', 'DIA', 'DIAS', 'LUEGO', 'CONDICIONAL', 'DOLOR', 'FIEBRE',
    'ORAL', 'ADULTO', 'ADULTOS', 'PEDIATRICO', 'PEDIATRICA', 'PEDIATRIA', 'CONSULTA', 'EXTERNA',
    'CE', 'LIQUIDO', 'LIQUIDOS', 'TIBIO', 'TIBIOS', 'ORIENTACION', 'CONSEJERIA', 'SIGNOS', 'ALARMA',
    'ALARAM', 'CITA', 'REPOSO', 'DIETA', 'MEDIDAS', 'GENERALES', 'TOMAR', 'APLICAR', 'DAR', 'PASAR',
    'JARABE', 'TABLETA', 'TABLETAS', 'CAPSULA', 'CAPSULAS', 'AMPOLLA', 'AMPOLLAS', 'FRASCO', 'GOTAS',
    'CREMA', 'UNGUENTO', 'SOBRE', 'SOBRES', 'INHALADOR', 'INH', 'PUFF', 'NBZ', 'NEBULIZACION',
    'NEBULIZAR', 'NEBULIZACIONES', 'EV', 'IV', 'IM', 'VO', 'SC', 'SL', 'GTS', 'GT', 'ML', 'CC', 'MG', 'MCG', 'G', 'L'
  ]);

  // Preferencia clínica cuando el usuario especifica presentación (jarabe, gotas, ml oral, amp, tab, concentración)
  function elegirMejorVarianteClinica(candidatos, contextoNorm) {
    if (!Array.isArray(candidatos) || candidatos.length === 0) return null;
    if (candidatos.length === 1) return candidatos[0];

    const esParenteral = /\b(EV|IV|IM|SC|AMP|AMPOLLA|AMPOLLAS|INFUSION|BOLO)\b/.test(contextoNorm);
    const pideGotas = /\b(GOTAS?|GTS?|COLIRIO|OFTALMIC|OTIC)\b/.test(contextoNorm);
    const pideJarabeOLiqOral = /\b(JARABE|JBE|SUSPENSION|SUSP|ELIXIR|LIQUIDO ORAL)\b/.test(contextoNorm) ||
      (!esParenteral && !pideGotas && /\b\d+(?:[.,]\d+)?\s*(ML|CC)\b/.test(contextoNorm) && !/\b(100|250|500|1000)\s*(ML|CC)\b/.test(contextoNorm));
    const pideTab = /\b(TAB|TABLETA|TABLETAS|TB|CAP|CAPSULA|CAPSULAS|COMP)\b/.test(contextoNorm);
    const pideOral = !esParenteral && /\b(VO|VIA ORAL|ORAL)\b/.test(contextoNorm);
    const pideCrema = /\b(CREMA|UNGUENTO|POMADA|GEL|TOPICA?|LOCION)\b/.test(contextoNorm);
    const pideInh = /\b(INH|INHALADOR|PUFF|AEROSOL|SPRAY|NBZ|NEBULIZ)\b/.test(contextoNorm);
    const mencionaSodio = /\b(SODIO|CLNA|NACL|CLORURO|0[.,]9\s*%)\b/.test(contextoNorm);

    // Concentración explícita en la cabecera del medicamento (antes de ":" o primera dosis)
    const cabecera = contextoNorm.split(':')[0];
    const concMatch = cabecera.match(/\b(\d+(?:[.,]\d+)?)\s*(MG|MCG|UG|G|%|UI)\b/);
    const concNum = concMatch ? concMatch[1].replace(',', '.') : '';
    const concUni = concMatch ? concMatch[2] : '';

    let mejor = candidatos[0];
    let mejorPts = -9999;

    for (const reg of candidatos) {
      let pts = reg.PESO * 0.2;
      const nm = `${reg._NORM_NOMBRE} ${reg._NORM_DIF}`;
      const esAmp = /\b(AM|AMP|INF IV|INYECTABLE|JERINGA|VIAL)\b/.test(nm);
      const esTabCap = /\b(TB|TAB|CAP|CAPS|COMP)\b/.test(nm);
      const esOralLiq = /\b(JARABE|SUSPENSION|LIQUIDO ORAL|5\s*ML|GOTAS)\b/.test(nm) && !esAmp;

      // 1. Prioridad máxima: vía / forma farmacéutica explícita
      if (pideGotas) {
        if (/\b(GOTAS|COLIRIO|OFTALMIC)\b/.test(nm)) pts += 180;
        if (esAmp) pts -= 140;
      } else if (pideJarabeOLiqOral) {
        if (/\b(JARABE|SUSPENSION|LIQUIDO ORAL|5\s*ML|FR|FCO)\b/.test(nm) && !/\b(GOTAS|AM|AMP)\b/.test(nm)) pts += 180;
        if (esTabCap) pts -= 60;
        if (esAmp) pts -= 150;
      } else if (esParenteral) {
        if (esAmp) pts += 180;
        if (esTabCap || esOralLiq) pts -= 150;
      } else if (pideTab) {
        if (esTabCap) pts += 180;
        if (esAmp) pts -= 150;
      } else if (pideOral) {
        if (esTabCap || esOralLiq) pts += 150;
        if (esAmp) pts -= 150;
      } else if (pideCrema) {
        if (/\b(CREMA|UNGUENTO|POMADA|GEL|TU|TUBO)\b/.test(nm)) pts += 180;
      } else if (pideInh) {
        if (/\b(INH|NBZ|SPRAY|AEROSOL)\b/.test(nm)) pts += 180;
      }

      // 2. Coincidencia exacta de concentración (ej. WARFARINA 5 MG vs 1 MG, DEXTROSA 5 % vs 10 %)
      if (concNum && concUni) {
        const concEsc = concNum.replace('.', '[.,]');
        const reConc = concUni === '%'
          ? new RegExp(`\\b${concEsc}\\s*%`)
          : new RegExp(`\\b${concEsc}\\s*${concUni}\\b`);
        if (reConc.test(nm)) pts += 120;
      }

      // 3. Evitar combinaciones Dextrosa + Sodio Cloruro cuando no se pidió sodio
      if (!mencionaSodio && /DEXTROSA|GLUCOSA/.test(nm) && /SODIO|CLORURO/.test(nm)) {
        pts -= 160;
      }

      if (pts > mejorPts) {
        mejorPts = pts;
        mejor = reg;
      }
    }
    return mejor;
  }

  // Tolerancia controlada a typos (ej: CETIRIRIZINA -> CETIRIZINA) solo para la primera palabra farmacológica
  function buscarFamiliaPorTypo(primeraPalabra) {
    const w = normalizarTexto(primeraPalabra).replace(/[^A-Z]/g, '');
    if (w.length < 5 || PALABRAS_GENERICAS_NO_DRUG.has(w)) return null;
    const maxDist = w.length >= 7 ? 2 : 1;

    let bestFamily = null;
    let bestDist = maxDist + 1;
    let bestPeso = -1;

    mapaFamilias.forEach((variantes, normCorto) => {
      const primerTokFam = normCorto.split(/\s+/)[0].replace(/[^A-Z]/g, '');
      const candidatosTexto = [primerTokFam];
      if (variantes[0] && Array.isArray(variantes[0].ALIAS)) {
        variantes[0].ALIAS.forEach(a => {
          const al = a.replace(/[^A-Z]/g, '');
          if (al.length >= 5) candidatosTexto.push(al);
        });
      }

      for (const target of candidatosTexto) {
        if (!target || target[0] !== w[0]) continue;
        if (Math.abs(target.length - w.length) > maxDist) continue;
        const d = levenshtein(w, target);
        if (d <= maxDist) {
          const peso = variantes[0]?.PESO || 50;
          if (d < bestDist || (d === bestDist && peso > bestPeso)) {
            bestDist = d;
            bestPeso = peso;
            bestFamily = variantes;
          }
        }
      }
    });

    return bestFamily;
  }

  // Tall Man lettering (ISMP) solo visual en el desplegable para pares LASA
  const LASA_TALLMAN = [
    [/\bDOPAMINA\b/g, 'DOPamina'],
    [/\bDOBUTAMINA\b/g, 'DOBUTamina'],
    [/\bCEFAZOLINA\b/g, 'cefaZOLina'],
    [/\bCEFOTAXIMA\b/g, 'cefoTAXima'],
    [/\bCEFTRIAXONA\b/g, 'ceftriAXona'],
    [/\bCEFTAZIDIMA\b/g, 'cefTAZidima'],
    [/\bCEFEPIMA\b/g, 'cefePIMA'],
    [/\bPREDNISONA\b/g, 'predniSONA'],
    [/\bPREDNISOLONA\b/g, 'prednisoLONA'],
    [/\bMETILPREDNISOLONA\b/g, 'METILprednisolona'],
    [/\bNOREPINEFRINA\b/g, 'NORepinefrina'],
    [/\bEPINEFRINA\b/g, 'EPINEFrina'],
    [/\bEFEDRINA\b/g, 'EFEDrina'],
    [/\bHIDROXIZINA\b/g, 'hidroXIZina'],
    [/\bHIDRALAZINA\b/g, 'hidralAZina'],
    [/\bMETFORMINA\b/g, 'metFORMina'],
    [/\bMETRONIDAZOL\b/g, 'metRONIdazol'],
    [/\bCLONAZEPAM\b/g, 'CLONazepam'],
    [/\bDIAZEPAM\b/g, 'DIAZepam'],
    [/\bLORAZEPAM\b/g, 'LORAzepam'],
    [/\bNIFEDIPINO\b/g, 'NIFEdipino'],
    [/\bNIMODIPINO\b/g, 'NIMOdipino'],
    [/\bCARBAMAZEPINA\b/g, 'CARBAmazepina'],
    [/\bOXCARBAZEPINA\b/g, 'OXcarbazepina'],
    [/\bAMIKACINA\b/g, 'AMIKAcina'],
    [/\bAZITROMICINA\b/g, 'AZITROmicina'],
    [/\bCLARITROMICINA\b/g, 'CLARItromicina'],
    [/\bCLINDAMICINA\b/g, 'CLINDAmicina']
  ];

  function aplicarTallManLASA(texto) {
    let out = String(texto || '');
    for (let i = 0; i < LASA_TALLMAN.length; i++) {
      out = out.replace(LASA_TALLMAN[i][0], LASA_TALLMAN[i][1]);
    }
    return out;
  }

  function getWandCorrections() {
    try {
      const parsed = JSON.parse(localStorage.getItem(LS.WAND_CORRECTIONS) || '{}');
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveWandCorrection(queryKey, sap) {
    const k = normalizarUnidades(queryKey || '');
    const s = normalizarSap(sap || '');
    if (!k || k.length < 3 || !s) return;
    try {
      const map = getWandCorrections();
      map[k] = s;
      const keys = Object.keys(map);
      if (keys.length > 150) delete map[keys[0]];
      localStorage.setItem(LS.WAND_CORRECTIONS, JSON.stringify(map));
    } catch (e) {}
  }

  function resolverCodigoSAP(textoEntrada) {
    const raw = String(textoEntrada || '').trim();
    if (!raw) return '';
    if (/^\d{7,9}$/.test(raw)) return raw.padStart(9, '0');

    const contextoOriginal = normalizarUnidades(raw);
    const limpio = contextoOriginal
      .replace(/^(?:NBZ|NEBULIZACION|NEBULIZAR|INHALAR|APLICAR|COLOCAR|ADMINISTRAR)\s*[:\-]?\s*(?:CON\s+)?/g, '')
      .replace(/^\d+(?:[.,/]\d+)?\s*(TAB|TABLETAS?|TB|CAP|CAPSULAS?|AMP|AMPOLLAS?|ML|CC|GOTAS?|GTS?|SOBRES?|PUFFS?)\s+(DE\s+)?/g, '')
      .replace(/\b\d+(?:[.,]\d+)?\s*(CC|ML|MEQ|UI|MG\/KG|MCG\/KG)\b/g, ' ')
      .replace(/\b(EV|IV|IM|VO|SC|SL|PRN|STAT|C\/\s*\d+\s*H|CADA\s+\d+\s*(?:H|HR|HRS|HORAS?)|POR\s+\d+\s+DIAS?|X\s*\d+\s*D|LUEGO\b.*|CONDICIONAL\b.*)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!limpio) return 'NO_PETITORIO';

    // Priorizar corrección manual previa del médico para este término
    const corrPrev = getWandCorrections()[limpio];
    if (corrPrev && mapaSAP[corrPrev]) return corrPrev;

    if (/\b(HIPERSODIO|CLNA\s*20|NACL\s*20|SODIO\s*20)\b/.test(contextoOriginal)) {
      const hit = diccionarioEsSalud.find(r => /CLORURO DE SODIO/.test(r._NORM_NOMBRE) && /20\s*%/.test(r._NORM_NOMBRE));
      if (hit) return hit.SAP;
    }
    if (/\b(KALIUM|KCL\s*20|CLORURO DE POTASIO)\b/.test(contextoOriginal)) {
      const hit = diccionarioEsSalud.find(r => /CLORURO DE POTASIO/.test(r._NORM_NOMBRE) && /20\s*%/.test(r._NORM_NOMBRE));
      if (hit) return hit.SAP;
    }
    if (/\bGTM\b/.test(contextoOriginal) && /\b(GT|GTS|GOTAS?|OJO|OJOS|OFT|OFTALMIC|AMBOS)\b/.test(contextoOriginal)) {
      const hit = diccionarioEsSalud.find(r => /GENTAMICINA/.test(r._NORM_NOMBRE) && /GOTAS|OFTALMIC|0[.,]3/.test(r._NORM_NOMBRE));
      if (hit) return hit.SAP;
    }
    const mDex = contextoOriginal.match(/\b(?:DEX|DEXTROSA|DX)\s*(\d+(?:[.,]\d+)?)\s*%/);
    if (mDex && !/\b(SODIO|CLNA|NACL|0[.,]9\s*%)\b/.test(contextoOriginal)) {
      const pct = parseFloat(mDex[1].replace(',', '.'));
      const puras = diccionarioEsSalud.filter(r => /DEXTROSA/.test(r._NORM_NOMBRE) && !/SODIO|CLORURO/.test(r._NORM_NOMBRE));
      if (puras.length > 0) {
        const targetPct = pct <= 5 ? /5\s*%/ : /10\s*%/;
        const hit = puras.find(r => targetPct.test(r._NORM_NOMBRE)) || puras[0];
        if (hit) return hit.SAP;
      }
    }

    const elegirDesdeGrupos = (grupos, exigirMatchPrincipal = false, tokUnico = '') => {
      if (!grupos || grupos.length === 0) return '';
      const top = grupos[0];
      let pool = top.tipo === 'FAMILY'
        ? top.variants.map(v => v.item || v)
        : [top.item];

      if (exigirMatchPrincipal && tokUnico) {
        const esValido = pool.some(reg =>
          reg._NORM_CORTO.startsWith(tokUnico) ||
          (reg._NORM_CUSTOM && reg._NORM_CUSTOM.startsWith(tokUnico)) ||
          reg.ALIAS.some(a => a === tokUnico || a.startsWith(tokUnico))
        );
        if (!esValido) return '';
      }

      // Si el motor devolvió solo 1 variante (ej. por coincidir mg con tableta) pero el contexto pide otra vía,
      // ampliar el pool a toda la familia farmacológica para elegir la presentación clínica correcta.
      if (pool.length === 1 && pool[0] && mapaFamilias.has(pool[0]._NORM_CORTO)) {
        const fam = mapaFamilias.get(pool[0]._NORM_CORTO);
        if (fam && fam.length > 1) {
          const pideVia = /\b(EV|IV|IM|SC|VO|VIA ORAL|ORAL|AMP|AMPOLLA|GOTAS?|GTS?|JARABE|JBE|SUSPENSION|SUSP|TAB|TB|CREMA|INH|NBZ)\b/.test(contextoOriginal);
          if (pideVia) pool = fam;
        }
      }

      const elegido = elegirMejorVarianteClinica(pool, contextoOriginal);
      return elegido ? elegido.SAP : '';
    };

    const sugerencias = App.Dict.buscarSugerenciasAgrupadas(limpio, 5);
    const hitDirecto = elegirDesdeGrupos(sugerencias, false);
    if (hitDirecto) return hitDirecto;

    const tokens = tokenizarBusqueda(limpio).filter(t => t.length >= 2 || t === '%');
    for (let len = Math.min(tokens.length - 1, 4); len >= 1; len--) {
      const subToks = tokens.slice(0, len);
      if (len === 1 && PALABRAS_GENERICAS_NO_DRUG.has(subToks[0])) continue;
      const subQuery = subToks.join(' ');
      const subHits = App.Dict.buscarSugerenciasAgrupadas(subQuery, 4);
      const hitSub = elegirDesdeGrupos(subHits, len === 1, subToks[0]);
      if (hitSub) return hitSub;
    }

    // Último intento seguro: tolerancia a error de tipeo en la primera palabra (ej. CETIRIRIZINA)
    if (tokens.length > 0) {
      const famTypo = buscarFamiliaPorTypo(tokens[0]);
      if (famTypo && famTypo.length > 0) {
        const elegido = elegirMejorVarianteClinica(famTypo, contextoOriginal);
        if (elegido) return elegido.SAP;
      }
    }

    return 'NO_PETITORIO';
  }

  // Formatea la indicación sin repetir el fármaco ya impreso por SGSS, respetando SRO, inhaladores y cláusulas clínicas
  function formatearIndicacionClinica(originalTexto, reg, esMezcla) {
    const originalUp = String(originalTexto || '').replace(/\s+/g, ' ').trim().toUpperCase();
    if (!originalUp || esMezcla || !reg) return originalUp;

    const normOrig = normalizarTexto(originalUp);
    const tokensOrig = originalUp.split(/\s+/);
    const tokensNorm = normOrig.split(/\s+/);

    const palabrasDroga = new Set([
      ...normalizarTexto(reg.CORTO).split(/\s+/),
      ...reg.ALIAS.flatMap(a => normalizarTexto(a).split(/\s+/))
    ].filter(w => w.length >= 2));

    const palabrasForma = new Set([
      'JARABE', 'JBE', 'SUSPENSION', 'SUSP', 'TABLETA', 'TABLETAS', 'TAB', 'TB', 'CAPSULA', 'CAPSULAS', 'CAP',
      'AMPOLLA', 'AMPOLLAS', 'AMP', 'AM', 'FRASCO', 'FCO', 'FR', 'CREMA', 'UNGUENTO', 'POMADA', 'GEL', 'LOCION',
      'GOTAS', 'SOLUCION', 'SPRAY', 'INHALADOR', 'INH', 'AEROSOL', 'SOBRE', 'SOBRES', 'SOB', 'OVULO', 'OV',
      'SUPOSITORIO', 'DE', 'EN', 'AL', 'CON', 'SIN'
    ]);

    let startIdx = 0;
    let vioDroga = false;

    while (startIdx < tokensNorm.length) {
      const tokClean = tokensNorm[startIdx].replace(/[^A-Z0-9%/.+-]/g, '');
      const tokAlpha = tokClean.replace(/[^A-Z]/g, '');

      // Si encontramos un número seguido de unidad de dosis de administración (ej. 10 ML, 1 TAB, 2 PUFF, 5 GOTAS, 1 SOBRE)
      // después de haber visto el nombre del fármaco, aquí empieza la posología.
      if (vioDroga && /^\d+(?:[.,/]\d+)?$/.test(tokClean)) {
        const sigRaw = (tokensNorm[startIdx + 1] || '').replace(/[^A-Z0-9%/]/g, '');
        const sig = sigRaw.replace(/[^A-Z%]/g, '');
        const sig2 = (tokensNorm[startIdx + 2] || '').replace(/[^A-Z]/g, '');
        const esConcConDenomSeparado = /^(MG|MCG|UG|G|UI)\/\d+$/.test(sigRaw) && /^(ML|CC|L)$/.test(sig2);
        if (esConcConDenomSeparado) {
          startIdx += 3;
          continue;
        }
        const esConcentracionDePresentacion = /^(MG|MCG|UG|G|%|UI|MG\/ML|MG\/5ML|MCG\/DOSIS)$/.test(sig) ||
          (sig === 'ML' && /\b(100|250|500|1000)\b/.test(tokClean));
        if (!esConcentracionDePresentacion) break;
        startIdx += 2;
        continue;
      }

      // Concentración pegada al número (ej. 500MG, 100MCG, 5%, 1G) antes de la posología
      if (vioDroga && /^\d+(?:[.,]\d+)?(MG|MCG|UG|G|%|UI)(\/\d*(?:ML|5ML|DOSIS))?$/.test(tokClean)) {
        // Si lo que sigue es vía o frecuencia directa (ej: CEFTRIAXONA 1G EV C/12H), esa dosis SÍ es la posología
        const sig = (tokensNorm[startIdx + 1] || '').replace(/[^A-Z/]/g, '');
        if (/^(EV|IV|IM|VO|SC|SL|STAT|PRN|C\/|CADA)$/.test(sig) || /^C\/\d+H$/.test(sig)) {
          break;
        }
        startIdx += 1;
        continue;
      }

      if (palabrasDroga.has(tokAlpha)) {
        vioDroga = true;
        startIdx += 1;
        continue;
      }

      // Typo del nombre principal al inicio (ej. CETIRIRIZINA -> CETIRIZINA)
      if (!vioDroga && startIdx === 0 && tokAlpha.length >= 5) {
        const primerCorto = normalizarTexto(reg.CORTO).split(/\s+/)[0].replace(/[^A-Z]/g, '');
        if (primerCorto && tokAlpha[0] === primerCorto[0] && levenshtein(tokAlpha, primerCorto) <= 2) {
          vioDroga = true;
          startIdx += 1;
          continue;
        }
      }

      if (vioDroga && palabrasForma.has(tokAlpha)) {
        startIdx += 1;
        continue;
      }

      break;
    }

    let posologia = tokensOrig.slice(startIdx).join(' ').replace(/^[:;,\-–]+\s*/, '').trim();
    if (!posologia || posologia.length < 3) return originalUp;

    // Insertar vía VO solo si falta vía explícita, empieza con dosis y es fármaco oral estándar
    // (nunca en SRO, inhaladores, tópicos, oftálmicos/óticos ni parenterales)
    const posNorm = normalizarTexto(posologia);
    const yaTieneVia = /\b(VO|VIA ORAL|ORAL|EV|IV|IM|SC|SL|SUBLINGUAL|INH|INHALAT|NBZ|TOP|TOPICO|OFT|OTIC|RECTAL|VAGINAL|INTRAMUSCULAR|ENDOVENOS|INTRAVENOS)\b/.test(posNorm);
    const nmReg = `${reg._NORM_NOMBRE} ${reg._NORM_DIF}`;
    const esNoOralOespecial = /\b(REHIDRATACION ORAL|SRO|INH|NBZ|SPRAY|AEROSOL|CREMA|UNGUENTO|POMADA|GEL|LOCION|TU|TUBO|OFTALMIC|OTIC|COLIRIO|OV|OVULO|SUPOSITORIO|AM|AMP|INYECTABLE|ENEMA)\b/.test(nmReg) ||
      reg.CATEGORIA !== 'FARMACOLOGIA';

    if (!yaTieneVia && !esNoOralOespecial) {
      const mDosis = posologia.match(/^(\d+(?:[.,/]\d+)?\s*(?:ML|CC|TAB(?:LETA)?S?|CAP(?:SULA)?S?|GOTAS?|GTS?|CUCHARAD(?:A|ITA)S?|COMP(?:RIMIDO)?S?))(\s+.*|$)/i);
      if (mDosis) {
        posologia = `${mDosis[1]} VO${mDosis[2]}`.replace(/\s+/g, ' ').trim();
      }
    }

    return posologia;
  }

  App.NLP = {
    esBasura(linea) {
      const l = String(linea || '').trim();
      if (!l || l.length < 3) return true;
      if (/^(\x60{3}|---+|\*\*\*+|===+|RP:?|INDICACIONES:?|RECETA:?|DIAGNOSTICO:?|PACIENTE:?|FECHA:?)$/i.test(l)) return true;

      const sinNum = normalizarTexto(l.replace(/^[\d.\-*•)]+\s*/, ''));
      if (!sinNum || sinNum.length < 3) return true;

      // Descartar medidas generales, consejería, controles y órdenes no farmacológicas
      if (/^(CONTROL\b|CITA\b|RECONTROL\b|SEGUIMIENTO\b|DIETA\b|LIQUIDOS?\b|ABUNDANTES?\s+LIQUIDOS?\b|ORIENTACION\b|CONSEJERIA\b|EDUCACION\b|SIGNOS?\s+DE\s+ALAR[MA]+\b|REPOSO\b|MEDIDAS\s+GENERALES\b|MEDIOS\s+FISICOS\b|MEDIAS\s+ANTIEMBOLIC\w*\b|MOVILIZACION\s+PRECOZ\b|CABECERA\s+\d+|LAVADO\s+DE\s+MANOS\b|HIGIENE\b|BANO\b|CURACION\b|RETIRO\s+DE\s+PUNTOS\b|INTERCONSULTA\b|REFERENCIA\b|ACUDIR\s+A\s+EMERGENCIA\b|REGRESAR\s+SI\b|NO\s+AUTOMEDICAR\b|LACTANCIA\s+MATERNA\b|CUIDADOS?\b|OBSERVACION\b|CFV\b|BHE\b|BHE\s+ESTRICTO\b|NPOX?\b|VIGILAR\b|MONITOREO\b|ALTA\s+MEDICA\b|FOTOTERAPIA\b|VIA\s+SALINIZADA\b|ABOCATH\s+SALINIZADO\b|S[NO]G\s+A\s+GRAVEDAD\b)/.test(sinNum)) {
        return true;
      }

      return false;
    },

    parsearLineaLibre(linea) {
      const original = String(linea || '').replace(/^[\d.\-*•)]+\s*/, '').trim();
      if (!original) return [];

      const splitRe = /(?:\s+\+\s*|\s*\+\s+|(?<=(?:CC|ML|MG|G|%))\+)/i;
      const tieneSplit = splitRe.test(original);
      const esMezcla = tieneSplit && /\b(DX|DEX|DEXTROSA|CLNA|NACL|HIPERSODIO|KALIUM|KCL|GLUCONATO|SULFATO)\b/i.test(original);
      const partes = tieneSplit
        ? original.split(splitRe).map(p => p.trim()).filter(p => p && !App.NLP.esBasura(p))
        : [original];

      const normOriginal = normalizarTexto(original);
      const mViaCompartida = partes.length > 1
        ? normOriginal.match(/\b(EV|IV|IM|SC)\b/)
        : null;
      const mFreqCompartida = partes.length > 1
        ? normOriginal.match(/(?:C\/\s*|CADA\s+)(\d+)\s*(?:H|HR|HRS|HORAS?)\b/)
        : null;
      const mDiasCompartido = partes.length > 1
        ? normOriginal.match(/(?:POR|X)\s*(\d+)\s*(?:DIAS?|D\b)/)
        : null;

      const resultados = [];
      partes.forEach(parte => {
        const norm = normalizarTexto(parte);
        let dias = '1';
        let cantidad = '1';

        const tieneViaPropia = /\b(EV|IV|IM|VO|SC|SL|INH|NBZ|TAB|TABLETA|TB|CAP|JARABE|JBE|SUSP|GOTAS?)\b/.test(norm);
        const parteParaResolver = (!tieneViaPropia && mViaCompartida)
          ? `${parte} ${mViaCompartida[1]}`
          : parte;

        const mDias = norm.match(/(?:POR|X)\s*(\d+)\s*(?:DIAS?|D\b)/) || (!tieneViaPropia ? mDiasCompartido : null);
        if (mDias) dias = String(Math.max(1, parseInt(mDias[1], 10)));

        const sap = resolverCodigoSAP(parteParaResolver);
        const reg = sap && sap !== 'NO_PETITORIO' ? mapaSAP[sap] : null;
        const normClave = normalizarUnidades(parteParaResolver)
          .replace(/\b(EV|IV|IM|VO|SC|SL|PRN|STAT|C\/\s*\d+\s*H|CADA\s+\d+\s*(?:H|HR|HRS|HORAS?)|POR\s+\d+\s+DIAS?|X\s*\d+\s*D)\b/g, ' ')
          .replace(/\s+/g, ' ').trim();
        let esAmbiguo = false;
        if (sap && sap !== 'NO_PETITORIO' && normClave.length >= 3 && !getWandCorrections()[normClave]) {
          const top2 = App.Dict.buscarSugerenciasAgrupadas(normClave, 2);
          if (top2.length >= 2 && (top2[0].score - top2[1].score) <= 18) {
            esAmbiguo = true;
          }
        }
        const esEnvaseMultidosis = Boolean(reg && /\b(FR|FCO|JARABE|SUSPENSION|LIQUIDO ORAL|GOTAS|CREMA|UNGUENTO|POMADA|GEL|TU|TUBO|INH|SPRAY|NBZ|COLIRIO|LOCION)\b/.test(`${reg._NORM_NOMBRE} ${reg._NORM_DIF}`));

        const mCantExpl = norm.match(/(?:CANT(?:IDAD)?\.?\s*[:=]?\s*|#\s*)(\d+)/);
        const mFreq = norm.match(/(?:C\/\s*|CADA\s+)(\d+)\s*(?:H|HR|HRS|HORAS?)\b/) || (!tieneViaPropia ? mFreqCompartida : null);
        const mDosisUnid = norm.match(/(?:^|\s)(\d+\s+Y\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?)\s*(?:TAB(?:LETA)?S?|TB|CAP(?:SULA)?S?|AMP(?:OLLA)?S?|SOB(?:RE)?S?|OV(?:ULO)?S?)\b/);
        const esDosisUnica = /\b(DU|DOSIS UNICA|STAT)\b/.test(norm);
        const diasNum = parseInt(dias, 10) || 1;

        let unidadesPorToma = 1;
        if (mDosisUnid) {
          const rawD = mDosisUnid[1].replace(',', '.').trim();
          let val = 1;
          const mMixto = rawD.match(/^(\d+)\s+Y\s+(\d+)\/(\d+)$/);
          if (mMixto) {
            const ent = parseFloat(mMixto[1]);
            const num = parseFloat(mMixto[2]);
            const den = parseFloat(mMixto[3]);
            val = den > 0 ? (ent + num / den) : ent;
          } else if (rawD.includes('/')) {
            const [num, den] = rawD.split('/').map(Number);
            val = den > 0 ? (num / den) : 1;
          } else {
            val = parseFloat(rawD);
          }
          if (Number.isFinite(val) && val > 0) unidadesPorToma = Math.min(4, val);
        }

        if (mCantExpl) {
          cantidad = String(Math.max(1, parseInt(mCantExpl[1], 10)));
        } else if (esDosisUnica && !mFreq) {
          cantidad = String(Math.max(1, Math.ceil(unidadesPorToma)));
        } else if (mFreq && !esEnvaseMultidosis) {
          const horas = parseInt(mFreq[1], 10);
          if (horas > 0 && horas <= 24) {
            const tomasDia = Math.max(1, Math.round(24 / horas));
            cantidad = String(Math.max(1, Math.ceil(unidadesPorToma * tomasDia * diasNum)));
          } else if (horas > 24 && horas <= 168) {
            const tomasTotales = Math.max(1, Math.ceil((diasNum * 24) / horas));
            cantidad = String(Math.max(1, Math.ceil(unidadesPorToma * tomasTotales)));
          }
        } else if (mDosisUnid && !esEnvaseMultidosis) {
          cantidad = String(Math.max(1, Math.ceil(unidadesPorToma * diasNum)));
        }

        const indicacionLimpia = formatearIndicacionClinica(esMezcla ? original : parte, reg, esMezcla);

        resultados.push({
          codigo: sap,
          cantidad,
          dias,
          indicacion: indicacionLimpia,
          omitido: sap === 'NO_PETITORIO',
          nombreSugerido: sap === 'NO_PETITORIO' ? parte.toUpperCase().slice(0, 60) : '',
          ambiguo: esAmbiguo,
          wandQuery: normClave
        });
      });

      return resultados;
    },

    parsearTextoClinico(rawText) {
      App.Metrics.record(m => { m.usosVarita += 1; });
      const lineas = String(rawText || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      const out = [];

      lineas.forEach(linea => {
        if (App.NLP.esBasura(linea)) return;

        if (/^AUTO_SAP::/i.test(linea)) {
          const cols = linea.split('::');
          const cant = String(cols[1] || '1').trim() || '1';
          const dias = String(cols[2] || '1').trim() || '1';
          const ref = String(cols[3] || '').trim();
          const ind = String(cols.slice(4).join(' ') || '').trim();
          const sap = resolverCodigoSAP(ref);
          out.push({
            codigo: sap,
            cantidad: cant,
            dias,
            indicacion: ind,
            omitido: sap === 'NO_PETITORIO',
            nombreSugerido: sap === 'NO_PETITORIO' ? ref.toUpperCase() : ''
          });
          return;
        }

        const parsed = App.NLP.parsearLineaLibre(linea);
        parsed.forEach(item => out.push(item));
      });

      App.State.logParser({
        lineasEntrada: lineas.length,
        itemsReconocidos: out.filter(x => x.codigo !== 'NO_PETITORIO').length,
        noHallados: out.filter(x => x.codigo === 'NO_PETITORIO').map(x => x.nombreSugerido)
      });

      return out;
    }
  };

  // =========================================================================
  // 5. MOTOR DE INYECCIÓN GENEXUS (FAST-PATH ULTRALIGERO SIN SOBRECARGA DOM)
  // =========================================================================
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const activeDOMWaiters = new Set();

  function waitCancelable(ms) {
    return new Promise(resolve => {
      let settled = false;
      const done = ok => {
        if (settled) return;
        settled = true;
        clearTimeout(tid);
        activeDOMWaiters.delete(cancel);
        resolve(ok);
      };
      const cancel = () => done(false);
      const tid = setTimeout(() => done(true), ms);
      activeDOMWaiters.add(cancel);
    });
  }

  function isElementInteractive(el, checkReadOnly = false) {
    if (!el || el.disabled) return false;
    if (checkReadOnly && el.readOnly) return false;
    return el.offsetParent !== null;
  }

  App.Engine = {
    getCampo(name) {
      return document.getElementById('_' + name) ||
             document.querySelector(`input[name="_${name}"], textarea[name="_${name}"], select[name="_${name}"]`) ||
             document.getElementById(name) ||
             document.querySelector(`input[name="${name}"], textarea[name="${name}"]`);
    },

    getCampoInteractivo(names, checkReadOnly = false) {
      for (let i = 0; i < names.length; i++) {
        const nm = names[i];
        const candidates = [
          document.getElementById('_' + nm),
          ...document.querySelectorAll(`input[name="_${nm}"], textarea[name="_${nm}"], select[name="_${nm}"]`),
          document.getElementById(nm),
          ...document.querySelectorAll(`input[name="${nm}"], textarea[name="${nm}"]`)
        ];
        for (let j = 0; j < candidates.length; j++) {
          if (isElementInteractive(candidates[j], checkReadOnly)) return candidates[j];
        }
      }
      return null;
    },

    setValGX(el, val) {
      if (!el) return;
      let str = String(val ?? '');
      const maxLen = typeof el.maxLength === 'number' && el.maxLength > 0 ? el.maxLength : 0;
      if (maxLen > 0 && str.length > maxLen) {
        str = str.slice(0, maxLen).trimEnd();
      }
      el.focus();
      el.value = str;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      el.dispatchEvent(new Event('blur', { bubbles: false }));
    },

    getFieldDelayMs() {
      return SPEEDS[App.State.getSpeedMode()].fieldMs;
    },

    getSettleDelayMs() {
      return SPEEDS[App.State.getSpeedMode()].settleMs;
    },

    cancelarObservadores() {
      activeDOMWaiters.forEach(cancelFn => {
        try { cancelFn(); } catch (e) {}
      });
      activeDOMWaiters.clear();
    },

    esTablaIgnorableSGSS(el) {
      const tbl = el && el.closest ? el.closest('table') : null;
      if (!tbl) return false;
      if (tbl.offsetParent === null) return true;
      if (/GRIDKIT|KIT/i.test(tbl.id || '')) return true;
      return Boolean(tbl.querySelector && tbl.querySelector(SELECTORS.areaHospitalariaInput));
    },

    obtenerCodigosEnSGSS() {
      const set = new Set();
      document.querySelectorAll(SELECTORS.grillaCodigos).forEach(el => {
        if (App.Engine.esTablaIgnorableSGSS(el)) return;
        const raw = (el.tagName === 'INPUT' ? el.value : el.textContent || '').trim();
        const m = raw.match(/\b(\d{7,9})\b/);
        if (m) set.add(m[1].padStart(9, '0'));
      });
      if (set.size === 0) {
        document.querySelectorAll(SELECTORS.grillaTablas).forEach(td => {
          if (App.Engine.esTablaIgnorableSGSS(td)) return;
          const txt = (td.textContent || '').trim();
          if (/^0[1-9]\d{7}$/.test(txt)) set.add(txt);
        });
      }
      return set;
    },

    contarSapEnSGSS(targetSap) {
      const normTarget = normalizarSap(targetSap);
      if (!normTarget) return 0;
      let count = 0;
      const seenRows = new Set();
      document.querySelectorAll(SELECTORS.grillaCodigos).forEach(el => {
        if (App.Engine.esTablaIgnorableSGSS(el)) return;
        const raw = (el.tagName === 'INPUT' ? el.value : el.textContent || '').trim();
        const m = raw.match(/\b(\d{7,9})\b/);
        if (m && m[1].padStart(9, '0') === normTarget) {
          const tr = el.closest('tr') || el;
          if (!seenRows.has(tr)) {
            seenRows.add(tr);
            count++;
          }
        }
      });
      if (count === 0) {
        document.querySelectorAll(SELECTORS.grillaTablas).forEach(td => {
          if (App.Engine.esTablaIgnorableSGSS(td)) return;
          const txt = (td.textContent || '').trim();
          if (/^0[1-9]\d{7}$/.test(txt) && txt === normTarget) {
            const tr = td.closest('tr') || td;
            if (!seenRows.has(tr)) {
              seenRows.add(tr);
              count++;
            }
          }
        });
      }
      return count;
    },

    esMensajeExitoSGSS(txt) {
      if (!txt) return false;
      const n = normalizarTexto(txt);
      return /\b(RECETA SE GRABO CON EXITO|SE GRABO CON EXITO|GRABO CORRECTAMENTE|REGISTRO CON EXITO)\b/.test(n);
    },

    leerErrorGeneXus() {
      const viewers = document.querySelectorAll(SELECTORS.errorViewer);
      const msgs = [];
      for (let i = 0; i < viewers.length; i++) {
        const el = viewers[i];
        if (el.offsetParent === null) continue;
        const txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (txt.length > 4 && !App.Engine.esMensajeExitoSGSS(txt) && !msgs.includes(txt)) {
          msgs.push(txt);
        }
      }
      return msgs.join(' · ');
    },

    leerSaldoActualGX() {
      const el = document.getElementById('_SALACT') || document.querySelector('input[name="_SALACT"]');
      if (!el) return null;
      const raw = String(el.value || '').replace(',', '.').trim();
      if (!raw) return null;
      const num = parseFloat(raw);
      return Number.isFinite(num) ? num : null;
    },

    clonarRecetaVisibleSGSS() {
      const rows = [];
      const seen = new Set();

      const formatCleanNum = (num, fallback = '1') => {
        if (!Number.isFinite(num) || num <= 0) return fallback;
        const rounded = Math.round(num * 1000) / 1000;
        return Number.isInteger(rounded) ? String(rounded) : String(rounded);
      };

      const getDirectCells = tr => [...(tr.children || [])].filter(el => el.tagName === 'TD' || el.tagName === 'TH');

      const findHeaderInfo = tbl => {
        const allTrs = tbl.querySelectorAll('tr');
        for (let i = 0; i < Math.min(allTrs.length, 6); i++) {
          const tr = allTrs[i];
          if (tr.closest('table') !== tbl) continue;
          const cells = getDirectCells(tr);
          if (cells.length < 4) continue;
          const normCells = cells.map(c => normalizarTexto(c.textContent || ''));
          const hasCod = normCells.some(t => /\bCODIGO\b/.test(t));
          const hasDesc = normCells.some(t => /\b(DESCRIPCION|MEDICAMENTO)\b/.test(t) && !/\bVIA\b|\bADMIN/.test(t));
          if (!hasCod || !hasDesc) continue;
          return {
            headerTr: tr,
            idxCod: normCells.findIndex(t => /^CODIGO\b/.test(t)),
            idxDesc: normCells.findIndex(t => /\b(DESCRIPCION|MEDICAMENTO)\b/.test(t) && !/\bVIA\b|\bADMIN/.test(t)),
            idxCant: normCells.findIndex(t => /\bCANTIDAD\b/.test(t)),
            idxDias: normCells.findIndex(t => /\b(DURACION|DIAS)\b/.test(t)),
            idxInd: normCells.findIndex(t => /\bINDICACION/.test(t) && !/\bGENERAL/.test(t))
          };
        }
        return null;
      };

      const isTableVisible = tbl => {
        if (!tbl) return false;
        if (tbl.offsetParent !== null) return true;
        const rect = tbl.getBoundingClientRect ? tbl.getBoundingClientRect() : null;
        return Boolean(rect && (rect.width > 0 || rect.height > 0));
      };

      const extractFromDoc = doc => {
        if (!doc || !doc.querySelectorAll) return;
        const candidateSet = new Set();
        doc.querySelectorAll('table[id$="MIGRILLA"], table[id*="MIGRILLA"], #Grid1ContainerTbl').forEach(t => candidateSet.add(t));
        doc.querySelectorAll('span[id*="MATDES_"], span[id*="MATCOD_"], input[name*="MATCOD_"], input[id*="MATCOD_"]').forEach(el => {
          const tbl = el.closest && el.closest('table');
          if (tbl) candidateSet.add(tbl);
        });
        doc.querySelectorAll('table').forEach(tbl => {
          if (findHeaderInfo(tbl)) candidateSet.add(tbl);
        });

        const candidatos = [...candidateSet].filter(tbl => {
          if (!isTableVisible(tbl) || /GRIDKIT|KIT/i.test(tbl.id || '')) return false;
          // Preferir tablas de datos internas, descartando contenedores de layout con otra tabla candidata dentro
          for (const other of candidateSet) {
            if (other !== tbl && tbl.contains(other) && isTableVisible(other) && !/GRIDKIT|KIT/i.test(other.id || '')) {
              return false;
            }
          }
          return true;
        });

        for (let t = 0; t < candidatos.length; t++) {
          const tbl = candidatos[t];
          const esAreaHosp = Boolean(tbl.querySelector(SELECTORS.areaHospitalariaInput));
          const hdr = findHeaderInfo(tbl);
          const trs = tbl.querySelectorAll('tr');
          for (let r = 0; r < trs.length; r++) {
            const tr = trs[r];
            if (hdr && tr === hdr.headerTr) continue;
            if (tr.querySelector('table')) continue;
            const tds = getDirectCells(tr);
            if (tds.length < 3) continue;

            const inpCod = tr.querySelector('input[name*="MATCOD_"], input[id*="MATCOD_"]');
            const spanCod = tr.querySelector('span[id*="MATCOD_"], td[id*="MATCOD_"]');
            let rawCod = inpCod ? inpCod.value : (spanCod ? spanCod.textContent : '');
            if (!rawCod && hdr && hdr.idxCod >= 0 && tds[hdr.idxCod]) {
              rawCod = tds[hdr.idxCod].textContent || '';
            }
            if (!rawCod) {
              for (let k = 0; k < Math.min(3, tds.length); k++) {
                const tx = (tds[k].textContent || '').trim();
                if (/^\d{7,9}$/.test(tx)) { rawCod = tx; break; }
              }
            }
            const sap = normalizarSap((rawCod || '').replace(/\D/g, ''));
            if (!sap || seen.has(sap)) continue;

            const elCant = tr.querySelector('input[name*="SOLMADCAN_"], input[id*="SOLMADCAN_"], span[id*="SOLMADCAN_"], span[id*="CANTSOL_"]');
            const elDias = tr.querySelector('input[name*="SOLMADDIASCAN_"], input[id*="SOLMADDIASCAN_"], span[id*="SOLMADDIASCAN_"], span[id*="DURACION_"]');
            const elInd = tr.querySelector('input[name*="SOLMADIND_"], input[id*="SOLMADIND_"], span[id*="SOLMADIND_"]');
            const elDesc = tr.querySelector('span[id*="MATDES_"], input[name*="MATDES_"]');

            const cantRaw = (
              elCant ? (elCant.tagName === 'INPUT' ? elCant.value : elCant.textContent)
              : (hdr && hdr.idxCant >= 0 && tds[hdr.idxCant] ? tds[hdr.idxCant].textContent : (tds[4]?.textContent || tds[3]?.textContent || '1'))
            ).replace(',', '.').trim();
            const diasRaw = (
              elDias ? (elDias.tagName === 'INPUT' ? elDias.value : elDias.textContent)
              : (hdr && hdr.idxDias >= 0 && tds[hdr.idxDias] ? tds[hdr.idxDias].textContent : (tds[5]?.textContent || tds[4]?.textContent || '1'))
            ).replace(',', '.').trim();
            let indRaw = (
              elInd ? (elInd.tagName === 'INPUT' ? elInd.value : elInd.textContent)
              : (hdr && hdr.idxInd >= 0 && tds[hdr.idxInd] ? tds[hdr.idxInd].textContent : (tds[8]?.textContent || tds[6]?.textContent || ''))
            ).replace(/\s+/g, ' ').trim();
            if (indRaw === '-' || /^NINGUN[OA]?$/i.test(indRaw)) indRaw = '';

            const descRaw = (
              elDesc ? (elDesc.tagName === 'INPUT' ? elDesc.value : elDesc.textContent)
              : (hdr && hdr.idxDesc >= 0 && tds[hdr.idxDesc] ? tds[hdr.idxDesc].textContent : '')
            ).replace(/\s+/g, ' ').trim();

            const cantNum = parseFloat(cantRaw);
            const diasNum = parseFloat(diasRaw);
            // En grilla editable de área hospitalaria, solo clonar filas que realmente tienen cantidad > 0
            if (esAreaHosp && (!Number.isFinite(cantNum) || cantNum <= 0)) continue;

            const enDict = Boolean(App.Dict && typeof App.Dict.existeEnDiccionario === 'function' ? App.Dict.existeEnDiccionario(sap) : false);
            seen.add(sap);
            rows.push({
              codigo: sap,
              cantidad: formatCleanNum(cantNum, '1'),
              dias: formatCleanNum(diasNum, '1'),
              indicacion: indRaw,
              omitido: false,
              nombreSugerido: enDict ? '' : descRaw,
              ambiguo: false,
              wandQuery: ''
            });
          }
        }
      };

      extractFromDoc(document);
      if (!rows.length) {
        const frames = document.querySelectorAll('iframe, frame');
        for (let i = 0; i < frames.length; i++) {
          try {
            const fdoc = frames[i].contentDocument;
            if (fdoc) extractFromDoc(fdoc);
          } catch (e) {}
        }
      }
      return rows;
    },

    clasificarErrorSGSS(errTxt) {
      const norm = normalizarTexto(errTxt || '');
      if (/\bBLOQUEAD[OA]\b/.test(norm)) return 'Almacén bloqueado · clic derecho para otra presentación';
      if (/\b(SIN STOCK|STOCK INSUFICIENTE|SALDO INSUFICIENTE|NO DISPONIBLE|AGOTAD[OA]|SALDO 0|NO TIENE STOCK)\b/.test(norm)) {
        return 'Sin stock en farmacia · clic derecho para otra presentación';
      }
      if (/\b(YA EXISTE|DUPLICAD|YA SE ENCUENTRA REGISTRAD)\b/.test(norm)) {
        return 'Medicamento ya registrado';
      }
      return 'Rechazado por ESSI';
    },

    leerDescripcionActualGX() {
      const direct = document.getElementById('_MATDES') ||
                     document.querySelector('input[name="_MATDES"], span[id="_MATDES"], span[id="span__MATDES"]');
      if (direct) {
        return (direct.tagName === 'INPUT' ? direct.value : direct.textContent || '').trim();
      }
      const candidates = document.querySelectorAll(SELECTORS.descripcionMaterial);
      for (let i = 0; i < candidates.length; i++) {
        const el = candidates[i];
        // Ignorar celdas de filas ya guardadas en grillas (terminan en _0001, _0002, etc.)
        if (/_\d{3,4}$/.test(el.id || '')) continue;
        if (el.closest && el.closest('table[id*="MIGRILLA"], table[id*="GRID"]')) continue;
        const txt = (el.tagName === 'INPUT' ? el.value : el.textContent || '').trim();
        if (txt) return txt;
      }
      return '';
    },

    leerContextoCodigoGX() {
      const cod = App.Engine.getCampo('MATCOD');
      const tr = cod ? cod.closest('tr') : null;
      return tr ? (tr.textContent || '').replace(/\s+/g, ' ').trim() : '';
    },

    esErrorBloqueanteSGSS(errTxt) {
      if (!errTxt || App.Engine.esMensajeExitoSGSS(errTxt)) return false;
      const norm = normalizarTexto(errTxt);
      return /\b(NO SE ENCUENTRA|NO EXISTE|NO REGISTRAD|YA SE ENCUENTRA REGISTRAD[OA]|ALMACEN|SIN STOCK|NO TIENE STOCK|STOCK INSUFICIENTE|SALDO INSUFICIENTE|NO DISPONIBLE|AGOTAD[OA]|INACTIVO|ANULADO|BLOQUEADO|INVALIDO|YA EXISTE|DUPLICAD|NO PERTENECE|NO CORRESPONDE|NO AUTORIZAD|INDIQUE EL CODIGO|DEBE INGRESAR|SELECCIONE DIAGNOSTICO|RESTRINGID[OA]|SUPERA)\b/.test(norm);
    },

    obtenerCamposGrabar() {
      const cCant = App.Engine.getCampoInteractivo(['SOLMADCAN', 'CANTSOL'], true);
      const cDias = App.Engine.getCampoInteractivo(['SOLMADDIASCAN', 'DIASCAN'], true);
      let bGraba = null;
      for (let i = 0; i < SELECTORS.btnGrabar.length; i++) {
        const list = document.querySelectorAll(SELECTORS.btnGrabar[i]);
        for (let j = 0; j < list.length; j++) {
          if (isElementInteractive(list[j], false)) {
            bGraba = list[j];
            break;
          }
        }
        if (bGraba) break;
      }
      if (!bGraba) bGraba = App.Engine.getCampoInteractivo(['BTNCONFMAT'], false);
      return (cCant && cDias && bGraba)
        ? { cCant, cDias, bGraba }
        : null;
    },

    // Espera ultraligera sobre campos concretos (cero MutationObserver global sobre document.body)
    waitForCondition(fnResolver, { timeoutMs = 1800, pollMs = 20, allowWhenIdle = false } = {}) {
      return new Promise(resolve => {
        let settled = false;
        let intervalId = null;
        let timeoutId = null;

        const finish = value => {
          if (settled) return;
          settled = true;
          if (intervalId) clearInterval(intervalId);
          if (timeoutId) clearTimeout(timeoutId);
          activeDOMWaiters.delete(cancelNow);
          resolve(value);
        };

        const cancelNow = () => finish(null);

        const tick = () => {
          if (settled) return;
          if (isPageUnloading || (!allowWhenIdle && !App.State.getActivo())) {
            return finish(null);
          }
          try {
            const res = fnResolver();
            if (res) finish(res);
          } catch (e) {}
        };

        activeDOMWaiters.add(cancelNow);
        tick();
        if (settled) return;

        intervalId = setInterval(tick, pollMs);
        timeoutId = setTimeout(() => {
          if (settled) return;
          let fallbackVal = null;
          if (!isPageUnloading && (allowWhenIdle || App.State.getActivo())) {
            try { fallbackVal = fnResolver(); } catch (e) {}
          }
          finish(fallbackVal);
        }, timeoutMs);
      });
    },

    construirColaDiferencial(itemsArray = null) {
      const items = itemsArray || App.State.getItems();
      const enSGSS = ignorarGrillaSGSS ? new Set() : App.Engine.obtenerCodigosEnSGSS();
      const vistos = new Set();
      const colaNueva = [];
      const yaEnSGSS = [];
      let duplicadosEnLista = 0;

      items.forEach((it, realIdx) => {
        if (it.omitido) return;
        const sap = normalizarSap(it.codigo);
        if (!sap) return;

        if (vistos.has(sap)) {
          duplicadosEnLista++;
          return;
        }
        vistos.add(sap);

        const cantParsed = parseFloat(String(it.cantidad ?? '1').replace(',', '.'));
        const diasParsed = parseFloat(String(it.dias ?? '1').replace(',', '.'));
        const info = App.Dict.obtenerInfo(sap, it.nombreSugerido);
        const entry = {
          sap,
          realIdx,
          display: info.display || sap,
          cantidad: Number.isFinite(cantParsed) && cantParsed > 0 ? String(cantParsed) : '1',
          dias: Number.isFinite(diasParsed) && diasParsed > 0 ? String(diasParsed) : '1',
          indicacion: String(it.indicacion || '')
        };

        if (enSGSS.has(sap)) {
          yaEnSGSS.push({ sap, display: entry.display });
        } else {
          colaNueva.push(entry);
        }
      });

      return { colaNueva, yaEnSGSS, duplicadosEnLista, enSGSSCount: enSGSS.size };
    },

    obtenerPacienteActual() {
      const readVal = sel => {
        const el = document.querySelector(sel);
        if (!el) return '';
        return (el.tagName === 'INPUT' ? el.value : el.textContent || '').replace(/\s+/g, ' ').trim();
      };
      let nombre = readVal('#MPW0009TXBAPENOM');
      if (!nombre && document.body) {
        const m = (document.body.textContent || '').match(/Apellidos y Nombres\s*:\s*([^\n\r]+)/i);
        if (m) nombre = m[1].replace(/\s+/g, ' ').trim().slice(0, 60);
      }
      // Importante: NO incluir _SOLMATDOCNUM (número de solicitud/receta), porque en receta nueva
      // cambia de 0/vacío al número recién creado tras grabar el 1.er medicamento y abortaría la corrida.
      const acto = readVal('#_ACTMEDNUM, input[name="_ACTMEDNUM"], span[id*="ACTMEDNUM"]');
      const parts = [nombre, acto].filter(Boolean);
      return parts.length > 0 ? parts.join('|') : '';
    },

    reiniciarRecetaSiCambioPaciente() {
      const paciente = App.Engine.obtenerPacienteActual();
      const actual = `${location.pathname}|${paciente}`;
      const previa = sessionStorage.getItem(STORAGE.receta);
      if (previa && previa !== actual && !App.State.getActivo()) {
        App.State.setTempItems([EMPTY_ROW()]);
        [STORAGE.run_state, STORAGE.items, STORAGE.notes, STORAGE.hist_stack, STORAGE.hist_ptr, STORAGE.parser_log, STORAGE.temp_origin]
          .forEach(k => sessionStorage.removeItem(k));
        clearSelection();
        App.State.setPaqueteActual(App.State.getPaqueteActual());
      }
      sessionStorage.setItem(STORAGE.receta, actual);
    },

    registrarAvisoInyeccion(sap, motivo, saltado = false) {
      if (!sap || !motivo) return;
      const cleanSap = normalizarSap(sap) || String(sap).trim();
      const cleanMotivo = String(motivo).replace(/\s+/g, ' ').trim();
      App.State.patchRunState(rs => {
        const yaExiste = rs.warnings.some(w => w.sap === cleanSap && w.motivo === cleanMotivo);
        if (!yaExiste) {
          rs.warnings.push({ sap: cleanSap, motivo: cleanMotivo, saltado: Boolean(saltado), ts: Date.now() });
        }
        rs.lastErrorSeen = cleanMotivo;
        return rs;
      });
    },

    saltarItemActual(stepIdx, item, motivo) {
      App.Metrics.record(m => { m.erroresServidorGX += 1; });
      App.Engine.registrarAvisoInyeccion(item.sap, motivo, true);
      App.UI.playSound('error');
      const etiqueta = App.Engine.clasificarErrorSGSS(motivo);
      App.UI.mostrarToast(`${etiqueta}: ${item.display || item.sap}`, motivo, 'error');
      App.UI.notificarEstadoTemporal(`${etiqueta} [${item.sap}]`);

      const siguienteStep = stepIdx + 1;
      App.State.patchRunState(s => {
        s.stepIdx = siguienteStep;
        s.fase = siguienteStep >= s.queue.length ? 'DONE' : 'CODIGO';
        s.lastErrorSeen = String(motivo || '').replace(/\s+/g, ' ').trim();
        return s;
      });
    },

    compararInyeccionFinal(desdeBarraEstado = false) {
      const rs = App.State.getRunState();
      const itemsActuales = App.State.getItems();
      const enSGSS = App.Engine.obtenerCodigosEnSGSS();

      const omitidosActuales = new Set();
      itemsActuales.forEach(it => {
        if (it.omitido) {
          const sap = normalizarSap(it.codigo);
          if (sap) omitidosActuales.add(sap);
        }
      });

      let objetivo = [];
      let yaEnSGSSCount = 0;

      if (!desdeBarraEstado && rs.queue.length > 0) {
        objetivo = rs.queue.filter(q => !omitidosActuales.has(q.sap));
        yaEnSGSSCount = rs.skippedSGSS.length;
      } else {
        const vistos = new Set();
        itemsActuales.forEach((it, realIdx) => {
          if (it.omitido) return;
          const sap = normalizarSap(it.codigo);
          if (!sap || vistos.has(sap)) return;
          vistos.add(sap);
          const info = App.Dict.obtenerInfo(sap, it.nombreSugerido);
          objetivo.push({
            sap,
            realIdx,
            display: info.display || sap,
            cantidad: String(it.cantidad ?? '1'),
            dias: String(it.dias ?? '1'),
            indicacion: String(it.indicacion || '')
          });
        });
      }

      if (objetivo.length === 0) return null;

      const warnBySap = {};
      rs.warnings.forEach(w => {
        if (!warnBySap[w.sap]) warnBySap[w.sap] = [];
        if (w.motivo && !warnBySap[w.sap].includes(w.motivo)) warnBySap[w.sap].push(w.motivo);
      });

      const inyectados = [];
      const faltantes = [];
      objetivo.forEach(entry => {
        const registro = { ...entry, motivo: (warnBySap[entry.sap] || []).join(' | ') };
        if (enSGSS.has(entry.sap)) {
          inyectados.push(registro);
        } else {
          faltantes.push(registro);
        }
      });

      const resultado = {
        fecha: new Date().toLocaleTimeString(),
        enSGSSCount: enSGSS.size,
        yaEnSGSSCount,
        enviados: objetivo,
        inyectados,
        faltantes
      };

      if (!desdeBarraEstado) {
        App.State.patchRunState(curr => {
          curr.audit = resultado;
          return curr;
        });
      }
      return resultado;
    },

    async finalizarYAuditar(expectedGen = null) {
      const myGen = expectedGen !== null ? expectedGen : runGeneration;
      const rsPrev = App.State.getRunState();
      const queueLen = rsPrev.queue.length;

      if (queueLen > 0) {
        const ultimoSap = rsPrev.queue[queueLen - 1].sap;
        if (!App.Engine.obtenerCodigosEnSGSS().has(ultimoSap)) {
          await App.Engine.waitForCondition(() => {
            if (myGen !== runGeneration) return true;
            if (App.Engine.obtenerCodigosEnSGSS().has(ultimoSap)) return true;
            const errNow = App.Engine.leerErrorGeneXus();
            if (errNow && errNow !== rsPrev.lastErrorSeen) return true;
            return null;
          }, { timeoutMs: 900, pollMs: 30, allowWhenIdle: true });
        }
      }

      if (isPageUnloading || myGen !== runGeneration) return;

      if (rsPrev.startedAt > 0) {
        const elapsed = Math.max(0, Date.now() - rsPrev.startedAt);
        App.Metrics.record(m => {
          m.recetasCompletadas += 1;
          m.itemsInyectados += queueLen;
          m.tiempoTotalMs += elapsed;
        });
      }

      if (queueLen > 0) {
        const ultimoItem = rsPrev.queue[queueLen - 1];
        const ultimoSap = ultimoItem.sap;
        const errFinal = App.Engine.leerErrorGeneXus();
        if (errFinal && errFinal !== rsPrev.lastErrorSeen && !App.Engine.obtenerCodigosEnSGSS().has(ultimoSap)) {
          App.Engine.registrarAvisoInyeccion(ultimoSap, errFinal, true);
          const etq = App.Engine.clasificarErrorSGSS(errFinal);
          App.UI.mostrarToast(`${etq}: ${ultimoItem.display || ultimoSap}`, errFinal, 'error');
        }
      }

      // Esperar siempre a que carguen CSS, petitorio e iconos antes de hidratar la UI
      await ensureFullUIHydrated(true);
      if (isPageUnloading || myGen !== runGeneration) return;

      App.State.patchRunState(rs => {
        rs.status = 'COMPLETED';
        rs.fase = 'DONE';
        rs.stepIdx = rs.queue.length;
        rs.startedAt = 0;
        rs.patientSig = rs.patientSig || App.Engine.obtenerPacienteActual();
        return rs;
      });

      App.UI.actualizarVisual();

      const resultado = App.Engine.compararInyeccionFinal(false);
      if (!resultado || resultado.enviados.length === 0) {
        App.UI.actualizarBotonInicioSegunSGSS();
        App.UI.playSound('done');
        return;
      }
      const total = resultado.enviados.length;
      const okCount = resultado.inyectados.length;
      const missCount = resultado.faltantes.length;
      const prevSkip = resultado.yaEnSGSSCount || 0;

      if (missCount === 0) {
        const labelBtn = prevSkip > 0
          ? `✓ Completado · +${okCount} nuevos · ${okCount + prevSkip} en ESSI`
          : `✓ Completado · ${okCount}/${total} en ESSI`;
        App.UI.actualizarSmartButton(labelBtn, 'exito');
        App.UI.playSound('done');
        App.UI.notificarEstadoTemporal(`✓ Verificado: ${okCount}/${total} cargados en ESSI`);
      } else {
        App.UI.actualizarSmartButton(`Faltan ${missCount} · ${okCount}/${total} en ESSI`, 'proceso');
        App.UI.playSound('error');
        App.UI.notificarEstadoTemporal(`${missCount} ítem${missCount === 1 ? '' : 's'} no se cargaron en ESSI`);
        App.UI.mostrarModalAuditoria(resultado);
      }
    },

    async faseCodigo(stepIdx, myGen) {
      const alive = () => !isPageUnloading && myGen === runGeneration && App.State.getActivo();
      const rs = App.State.getRunState();
      const item = rs.queue[stepIdx];
      if (!item || !alive()) return false;

      // Si venimos de una recarga tras Graba Medicina y el ítem previo no entró por error de SGSS, registrarlo al ítem PREVIO (evita off-by-one)
      if (stepIdx > 0) {
        const prevItem = rs.queue[stepIdx - 1];
        const errPrevPost = App.Engine.leerErrorGeneXus();
        if (errPrevPost && errPrevPost !== rs.lastErrorSeen && prevItem && prevItem.sap && !App.Engine.obtenerCodigosEnSGSS().has(prevItem.sap)) {
          App.Engine.registrarAvisoInyeccion(prevItem.sap, errPrevPost, true);
          const etqPrev = App.Engine.clasificarErrorSGSS(errPrevPost);
          App.UI.mostrarToast(`${etqPrev}: ${prevItem.display || prevItem.sap}`, errPrevPost, 'error');
        }
      }

      App.UI.actualizarProgresoCorrida(stepIdx, rs.queue.length);

      const camCod = await App.Engine.waitForCondition(() => App.Engine.getCampoInteractivo(['MATCOD'], true) || App.Engine.getCampo('MATCOD'), { timeoutMs: 3000 });
      if (!alive()) {
        if (!isPageUnloading && myGen === runGeneration) App.Engine.detencionEmergencia();
        return false;
      }
      if (!camCod) {
        App.UI.playSound('error');
        App.Engine.detencionEmergencia(true);
        App.UI.notificarEstadoTemporal('❌ Campo MATCOD no hallado');
        return false;
      }

      // Limpiar descripción previa editable si existe para evitar falsos positivos con texto residual
      const inputMatDes = document.getElementById('_MATDES');
      if (inputMatDes && inputMatDes.tagName === 'INPUT' && !inputMatDes.disabled && !inputMatDes.readOnly) {
        inputMatDes.value = '';
      }

      const dField = App.Engine.getFieldDelayMs();
      camCod.value = '';
      if (dField > 0 && !(await waitCancelable(dField))) return false;
      if (!alive()) return false;

      App.Engine.setValGX(camCod, item.sap);
      if (!(await waitCancelable(Math.max(dField, 40)))) return false;
      if (!alive()) return false;

      const buscarFlechita = () => {
        const direct = document.querySelector('#BUSDESCODIGO');
        if (direct && isElementInteractive(direct, false)) return direct;
        return [...document.querySelectorAll('a')].find(a => a.getAttribute('onclick')?.includes('EENTER') && a.offsetParent !== null) ||
               [...document.querySelectorAll('a')].find(a => a.getAttribute('onclick')?.includes('EENTER')) ||
               null;
      };
      const flechita = await App.Engine.waitForCondition(buscarFlechita, { timeoutMs: 2000 });

      if (!alive()) return false;
      if (!flechita) {
        App.UI.playSound('error');
        App.Engine.detencionEmergencia(true);
        App.UI.notificarEstadoTemporal('❌ Botón EENTER no hallado');
        return false;
      }

      const habiaCamposAntes = Boolean(App.Engine.obtenerCamposGrabar());
      const errAntes = App.Engine.leerErrorGeneXus();
      const descAntes = App.Engine.leerDescripcionActualGX();
      const ctxAntes = App.Engine.leerContextoCodigoGX();
      const tieneInputMatDes = Boolean(document.getElementById('_MATDES'));
      const esModoEmerAjax = habiaCamposAntes && tieneInputMatDes;

      App.State.patchRunState(s => {
        s.fase = 'GRABAR';
        s.lastErrorSeen = errAntes;
        return s;
      });

      const esperarRespuestaEenter = (timeoutMs, tClick) => App.Engine.waitForCondition(() => {
        if (!alive()) return null;
        const campos = App.Engine.obtenerCamposGrabar();
        const errNow = App.Engine.leerErrorGeneXus();

        if (errNow && errNow !== errAntes) return { tipo: 'ERROR', err: errNow };
        if (!habiaCamposAntes && campos) return { tipo: 'CAMPOS', campos };

        const descNow = App.Engine.leerDescripcionActualGX();
        if (campos && descNow && descNow !== descAntes) return { tipo: 'CAMPOS', campos };

        if (esModoEmerAjax) {
          if (campos && descNow && descNow === descAntes && (Date.now() - tClick) >= 700) {
            return { tipo: 'CAMPOS', campos };
          }
          return null;
        }

        const ctxNow = App.Engine.leerContextoCodigoGX();
        if (campos && ctxNow && ctxNow !== ctxAntes) return { tipo: 'CAMPOS', campos };
        return null;
      }, {
        timeoutMs,
        pollMs: 25
      });

      flechita.click();
      // Esperar suficiente tiempo para no abortar un POST GeneXus en red hospitalaria lenta
      let resultadoAjax = await esperarRespuestaEenter(esModoEmerAjax ? 2400 : 4200, Date.now());

      // Si no hubo recarga y _MATDES sigue vacío, reintentar EENTER una sola vez de forma limpia
      if (!resultadoAjax && alive() && !App.Engine.leerDescripcionActualGX()) {
        const camCodRetry = App.Engine.getCampo('MATCOD');
        const flechitaRetry = buscarFlechita();
        if (camCodRetry && flechitaRetry) {
          App.Engine.setValGX(camCodRetry, item.sap);
          if (!(await waitCancelable(65))) return false;
          if (!alive()) return false;
          flechitaRetry.click();
          resultadoAjax = await esperarRespuestaEenter(3000, Date.now());
        }
      }

      if (!alive()) return false;

      if (resultadoAjax && resultadoAjax.tipo === 'ERROR') {
        if (App.Engine.esErrorBloqueanteSGSS(resultadoAjax.err) || !App.Engine.obtenerCamposGrabar()) {
          App.Engine.saltarItemActual(stepIdx, item, resultadoAjax.err);
          await waitCancelable(120);
          return alive();
        }
      }

      // Verificar que SGSS realmente cargó el código o la descripción antes de pasar a Grabar
      const codDespues = normalizarSap(App.Engine.getCampo('MATCOD')?.value || '');
      const descDespues = App.Engine.leerDescripcionActualGX();
      const errDespues = App.Engine.leerErrorGeneXus();
      if (!resultadoAjax && !descDespues && codDespues !== item.sap) {
        const motivo = (errDespues && errDespues !== errAntes) ? errDespues : 'ESSI no respondió al código SAP';
        App.Engine.saltarItemActual(stepIdx, item, motivo);
        await waitCancelable(120);
        return alive();
      }

      const settle = App.Engine.getSettleDelayMs();
      if (settle > 0 && !(await waitCancelable(settle))) return false;
      return alive();
    },

    async faseGrabar(stepIdx, myGen) {
      const alive = () => !isPageUnloading && myGen === runGeneration && App.State.getActivo();
      const rs = App.State.getRunState();
      const item = rs.queue[stepIdx];
      if (!item || !alive()) return false;

      App.UI.actualizarProgresoCorrida(stepIdx, rs.queue.length);

      // Fix off-by-one: ignorar mensajes residuales de ErrorViewer ya atribuidos al ítem anterior cuando el formulario sí se habilitó para ESTE ítem
      const errAlEntrar = App.Engine.leerErrorGeneXus();
      const camposAlEntrar = App.Engine.obtenerCamposGrabar();
      const errEsNuevoParaEste = Boolean(errAlEntrar && (errAlEntrar !== rs.lastErrorSeen || !camposAlEntrar));
      if (errEsNuevoParaEste && App.Engine.esErrorBloqueanteSGSS(errAlEntrar)) {
        App.Engine.saltarItemActual(stepIdx, item, errAlEntrar);
        await waitCancelable(100);
        return alive();
      }

      const esperaCamposMs = (errEsNuevoParaEste && !camposAlEntrar) ? 500 : 2800;
      const camposListos = camposAlEntrar || await App.Engine.waitForCondition(
        () => App.Engine.obtenerCamposGrabar(),
        { timeoutMs: esperaCamposMs, pollMs: 25 }
      );

      if (!alive()) {
        if (!isPageUnloading && myGen === runGeneration) App.Engine.detencionEmergencia();
        return false;
      }

      const errPostWait = App.Engine.leerErrorGeneXus();
      const errActual = (errPostWait && errPostWait !== rs.lastErrorSeen) ? errPostWait : (errEsNuevoParaEste ? errAlEntrar : '');
      const saldoActual = App.Engine.leerSaldoActualGX();

      if (!camposListos) {
        const motivo = errActual || errPostWait || (saldoActual === 0 ? 'Sin stock en almacén · saldo 0' : 'Campos bloqueados por ESSI');
        App.Engine.saltarItemActual(stepIdx, item, motivo);
        await waitCancelable(120);
        return alive();
      }

      // Guardia crítica anti-"Indique el código de la medicina": confirmar que MATCOD coincide con item.sap
      const camCodNow = App.Engine.getCampo('MATCOD');
      const codActualNorm = normalizarSap(camCodNow?.value || '');
      const descActualNow = App.Engine.leerDescripcionActualGX();
      if (camCodNow && codActualNorm !== item.sap && !descActualNow) {
        if (!item._retriedCode) {
          App.State.patchRunState(s => {
            if (s.queue[stepIdx]) s.queue[stepIdx]._retriedCode = true;
            s.fase = 'CODIGO';
            return s;
          });
          return alive();
        }
        App.Engine.saltarItemActual(stepIdx, item, errActual || 'ESSI no cargó el código de la medicina');
        await waitCancelable(120);
        return alive();
      }

      // Saldo 0 en almacén NO bloquea la receta: ESSI permite grabar igual (verificado en SGSS real).
      // Solo avisar y continuar; si ESSI rechaza al Grabar, errGrabarFinal lo reporta como faltante.
      if (saldoActual !== null && saldoActual <= 0 && descActualNow && !App.Engine.obtenerCodigosEnSGSS().has(item.sap)) {
        App.State.patchRunState(s => {
          const ya = s.warnings.some(w => w.sap === item.sap && /saldo 0/i.test(w.motivo || ''));
          if (!ya) s.warnings.push({ sap: item.sap, motivo: 'Sin stock en almacén · saldo 0 (grabado igual)', saltado: false, ts: Date.now() });
          return s;
        });
        App.UI.notificarEstadoTemporal(`⚠️ Saldo 0 [${item.sap}] · grabando igual`);
      }

      if (errActual) {
        if (App.Engine.esErrorBloqueanteSGSS(errActual)) {
          App.Engine.saltarItemActual(stepIdx, item, errActual);
          await waitCancelable(100);
          return alive();
        }
        App.Engine.registrarAvisoInyeccion(item.sap, errActual, false);
        App.UI.notificarEstadoTemporal(`ℹ️ Aviso ESSI: ${errActual.slice(0, 44)}`);
      }

      const { cCant, cDias, bGraba } = camposListos;
      const camInd = App.Engine.getCampo('INDICACIONES');
      const dField = App.Engine.getFieldDelayMs();
      const cantVal = (Number.isFinite(parseFloat(String(item.cantidad).replace(',', '.'))) && parseFloat(String(item.cantidad).replace(',', '.')) > 0)
        ? String(item.cantidad)
        : '1';
      const diasVal = (Number.isFinite(parseFloat(String(item.dias).replace(',', '.'))) && parseFloat(String(item.dias).replace(',', '.')) > 0)
        ? String(item.dias)
        : '1';

      App.Engine.setValGX(cCant, cantVal);
      if (dField > 0 && !(await waitCancelable(dField))) return false;
      if (!alive()) return false;

      App.Engine.setValGX(cDias, diasVal);
      if (dField > 0 && !(await waitCancelable(dField))) return false;
      if (!alive()) return false;

      if (App.State.getUsaInd() && camInd) {
        let txtToInject = App.State.getModoInd() === 'RP' ? 'RP' : (item.indicacion || '');
        txtToInject = txtToInject
          .replace(/[\r\n\t]+/g, ' ')
          .replace(/\s{2,}/g, ' ')
          .trim();

        // En modo Detalle escribir siempre (incluso vacío) para no arrastrar indicaciones del fármaco anterior
        if (App.State.getModoInd() !== 'RP' || txtToInject !== '') {
          App.Engine.setValGX(camInd, txtToInject);
          if (dField > 0 && !(await waitCancelable(dField))) return false;
          if (!alive()) return false;
        }
      }

      // Guardia anti-reset GeneXus (hregrecetaemer): confirmar que Cantidad y Días no hayan vuelto a 0 / 0,00 antes de Grabar
      const cantNumActual = parseFloat(String(cCant.value || '').replace(',', '.'));
      const diasNumActual = parseFloat(String(cDias.value || '').replace(',', '.'));
      if (!Number.isFinite(cantNumActual) || cantNumActual <= 0) {
        App.Engine.setValGX(cCant, cantVal);
        if (!(await waitCancelable(Math.max(dField, 60)))) return false;
        if (!alive()) return false;
      }
      if (!Number.isFinite(diasNumActual) || diasNumActual <= 0) {
        App.Engine.setValGX(cDias, diasVal);
        if (!(await waitCancelable(Math.max(dField, 60)))) return false;
        if (!alive()) return false;
      }

      const errAntesGrabar = App.Engine.leerErrorGeneXus();
      const codAntesGrabar = (App.Engine.getCampo('MATCOD')?.value || '').trim();
      const prevSapCount = App.Engine.contarSapEnSGSS(item.sap);

      const siguienteStep = stepIdx + 1;
      App.State.patchRunState(s => {
        s.stepIdx = siguienteStep;
        s.fase = siguienteStep >= s.queue.length ? 'DONE' : 'CODIGO';
        s.lastErrorSeen = '';
        return s;
      });

      App.UI.playSound('click');
      bGraba.click();

      // Esperar pacientemente a que SGSS complete la recarga completa (sin abortar el POST en redes lentas).
      // Si SGSS graba por AJAX sin recargar, saldrá cuando aumente el conteo del SAP en la grilla,
      // cuando MATCOD pase de lleno a vacío, o cuando aparezca un error en ErrorViewer.
      const resGrabar = await App.Engine.waitForCondition(() => {
        if (!alive()) return null;
        const errNow = App.Engine.leerErrorGeneXus();
        if (errNow && errNow !== errAntesGrabar) return { tipo: 'ERROR', err: errNow };
        if (App.Engine.contarSapEnSGSS(item.sap) > prevSapCount) return { tipo: 'SAVED_AJAX' };
        const codEl = App.Engine.getCampo('MATCOD');
        if (codAntesGrabar && codEl && codEl.value.trim() === '') return { tipo: 'FORM_RESET' };
        return null;
      }, {
        timeoutMs: 8000,
        pollMs: 30
      });

      if (!alive()) return false;

      // Blindaje Emergencia: si el formulario se limpió antes de renderizarse la grilla MIGRILLA, confirmar SAP brevemente
      if (resGrabar && resGrabar.tipo === 'FORM_RESET' && App.Engine.contarSapEnSGSS(item.sap) <= prevSapCount) {
        await App.Engine.waitForCondition(() => {
          if (!alive()) return null;
          const errLate = App.Engine.leerErrorGeneXus();
          if (errLate && errLate !== errAntesGrabar) return { tipo: 'ERROR', err: errLate };
          if (App.Engine.contarSapEnSGSS(item.sap) > prevSapCount) return { tipo: 'SAVED_AJAX' };
          return null;
        }, { timeoutMs: 650, pollMs: 35 });
      }

      if (!alive()) return false;

      // Si Grabar devolvió error vía AJAX (sin stock / material bloqueado), atribuirlo al ítem ACTUAL (no al siguiente) y notificar con toast explícito
      const errLateFinal = App.Engine.leerErrorGeneXus();
      const errGrabarFinal = (resGrabar && resGrabar.tipo === 'ERROR')
        ? resGrabar.err
        : ((errLateFinal && errLateFinal !== errAntesGrabar && App.Engine.contarSapEnSGSS(item.sap) <= prevSapCount) ? errLateFinal : '');

      if (errGrabarFinal) {
        App.Metrics.record(m => { m.erroresServidorGX += 1; });
        App.Engine.registrarAvisoInyeccion(item.sap, errGrabarFinal, true);
        App.UI.playSound('error');
        const etqGrabar = App.Engine.clasificarErrorSGSS(errGrabarFinal);
        App.UI.mostrarToast(`${etqGrabar}: ${item.display || item.sap}`, errGrabarFinal, 'error');
        App.UI.notificarEstadoTemporal(`${etqGrabar} [${item.sap}]`);
      }

      const settle = App.Engine.getSettleDelayMs();
      if (settle > 0 && !(await waitCancelable(settle))) return false;
      return alive();
    },

    async ejecutar() {
      if (isStepRunning) return;
      isStepRunning = true;
      const myGen = ++runGeneration;
      try {
        while (!isPageUnloading && myGen === runGeneration) {
          const rs = App.State.getRunState();
          if (rs.status !== 'RUNNING') break;

          if (rs.fase === 'DONE' || rs.stepIdx >= rs.queue.length) {
            await App.Engine.finalizarYAuditar(myGen);
            break;
          }

          let continuar = false;
          if (rs.fase === 'GRABAR') {
            continuar = await App.Engine.faseGrabar(rs.stepIdx, myGen);
          } else {
            continuar = await App.Engine.faseCodigo(rs.stepIdx, myGen);
          }

          if (!continuar || isPageUnloading || myGen !== runGeneration) break;
        }
      } catch (err) {
        console.error('[Auto-Receta SGSS] Error en ejecutar():', err);
      } finally {
        if (myGen === runGeneration) {
          isStepRunning = false;
        }
      }
    },

    detencionEmergencia(resetText = true) {
      runGeneration++;
      if (bootScheduleTimer) {
        clearTimeout(bootScheduleTimer);
        bootScheduleTimer = null;
      }
      App.Engine.cancelarObservadores();
      App.State.resetRunState();
      isStepRunning = false;
      App.UI.removerFastPill();
      ensureFullUIHydrated(true).then(() => {
        if (isPageUnloading) return;
        if (resetText) {
          App.UI.actualizarBotonInicioSegunSGSS();
        }
        App.UI.actualizarVisual();
      }).catch(() => {});
    }
  };

  // =========================================================================
  // 6. MÓDULO INTERFAZ (FAST-PATH PILL + EMOJI CHECKBOX + FUSIÓN 1-CLIC)
  // =========================================================================
  const SVG_SEND_TEMP = `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;display:inline-block;"><path d="M3 11V8a3 3 0 0 1 3-3h7"/><path d="M10 2l3 3-3 3"/></svg>`;

  function buildUIIcons() {
    const mode = getIconModeGlobal();
    return {
      rayo:      renderIconoOficial('⚡', 15, mode),
      menu:      renderIconoOficial('⚙️', 16, mode),
      tema:      renderIconoOficial('🎨', 14, mode),
      exp:       renderIconoOficial('💾', 14, mode),
      ind:       renderIconoOficial('📝', 14, mode),
      mas:       renderIconoOficial('➕', 14, mode),
      magia:     renderIconoOficial('🪄', 15, mode),
      borrar:    renderIconoOficial('❌', 13, mode),
      ayuda:     renderIconoOficial('❓', 16, mode),
      edit:      renderIconoOficial('✏️', 15, mode),
      escoba:    renderIconoOficial('🧹', 14, mode),
      basura:    renderIconoOficial('🗑️', 14, mode),
      copiar:    renderIconoOficial('📋', 14, mode),
      pegar:     renderIconoOficial('📥', 14, mode),
      manual:    renderIconoOficial('📖', 14, mode),
      bug:       renderIconoOficial('🐞', 14, mode),
      sonido:    renderIconoOficial('🔊', 14, mode),
      silencio:  renderIconoOficial('🔇', 14, mode),
      fabrica:   renderIconoOficial('🔄', 14, mode),
      clonar:    renderIconoOficial('📄', 14, mode),
      rerecetar: renderIconoOficial('🔁', 14, mode),
      paquetes:  renderIconoOficial('📦', 14, mode),
      turbo:     renderIconoOficial('⚡', 13, mode),
      estandar:  renderIconoOficial('⚙️', 13, mode),
      pausado:   renderIconoOficial('🐢', 13, mode)
    };
  }

  let ICO = null;
  let audioCtx = null;
  let tooltipTimer = null;
  let statusTimer = null;
  let acDebounceTimer = null;

  let acMenuEl = null;
  let acActiveInput = null;
  let acGroups = [];
  let acSelectedGroup = 0;
  let acSelectedVariant = 0;

  App.UI = {
    getViewMode: () => localStorage.getItem(LS.VIEW_MODE) || 'name',
    getSkinActual: () => {
      const s = localStorage.getItem(LS.SKIN) || 'light';
      return ['studio', 'light', 'teal', 'win95'].includes(s) ? s : 'light';
    },

    mostrarFastPill(stepIdx, total) {
      if (uiHydrated) return;
      let pill = document.getElementById('ar-fast-pill');
      if (!pill) {
        pill = document.createElement('button');
        pill.id = 'ar-fast-pill';
        pill.type = 'button';
        pill.title = 'Clic o tecla ESC para detener la inyección';
        pill.style.cssText = [
          'position:fixed',
          'bottom:20px',
          'right:20px',
          'z-index:999999',
          'padding:8px 14px',
          'border-radius:999px',
          'border:1px solid rgba(255,255,255,0.28)',
          'background:linear-gradient(180deg,#ef4444 0%,#dc2626 100%)',
          'color:#ffffff',
          'font:700 12px/1 "Segoe UI",Tahoma,sans-serif',
          'box-shadow:0 8px 22px rgba(0,0,0,0.45)',
          'cursor:pointer',
          'user-select:none'
        ].join(';');
        pill.addEventListener('click', () => {
          App.Engine.detencionEmergencia(true);
          App.UI.playSound('error');
          App.UI.notificarEstadoTemporal('🛑 Carga detenida por el usuario');
        });
        document.body.appendChild(pill);
      }
      pill.textContent = `⏹️ ${Math.min(stepIdx + 1, total)}/${total} · ESC`;
    },

    removerFastPill() {
      const pill = document.getElementById('ar-fast-pill');
      if (pill) pill.remove();
    },

    actualizarProgresoCorrida(stepIdx, total) {
      if (uiHydrated) {
        App.UI.actualizarSmartButton(`⏹ Detener · ${Math.min(stepIdx + 1, total)}/${total}`, 'proceso');
        App.UI.actualizarVisual();
      } else {
        App.UI.mostrarFastPill(stepIdx, total);
      }
    },

    bloqueadoPorInyeccion() {
      if (App.State.getActivo()) {
        App.UI.playSound('error');
        App.UI.notificarEstadoTemporal('Carga en curso · pulsa Esc o Detener');
        return true;
      }
      return false;
    },

    setSkinActual(skinName) {
      localStorage.setItem(LS.SKIN, skinName);
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        try { chrome.storage.local.set({ suite_skin: skinName }); } catch (e) {}
      }
      App.UI.aplicarSkinCSS();
    },

    toggleViewMode() {
      localStorage.setItem(LS.VIEW_MODE, App.UI.getViewMode() === 'code' ? 'name' : 'code');
      App.UI.playSound('pop');
      App.UI.renderHeaderColMode();
      App.UI.renderLista();
    },

    aplicarIconos() {
      ICO = buildUIIcons();
      App.UI.actualizarIndicadorVelocidad();
      const setHtml = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
      setHtml('ar-btn-menu', ICO.menu);
      setHtml('ar-menu-title-ico', ICO.menu);
      setHtml('ar-btn-to-temp', `${SVG_SEND_TEMP} ${ICO.rayo}`);
      setHtml('ar-btn-clear-temp', ICO.escoba);
      setHtml('ar-wand-ok', `Cargar en ${ICO.rayo} BORRADOR`);
      setHtml('ar-wand-title-ico', ICO.magia);
      setHtml('ar-grid-hdr-ico', renderIconoOficial('💊', 15));
      setHtml('ar-grid-hdr-ind', ICO.ind);
      setHtml('ar-menu-clone', `${ICO.clonar} Guardar como nuevo`);
      setHtml('ar-menu-represcribe', `${ICO.rerecetar} Re-recetar desde ESSI`);
      setHtml('ar-menu-load-defaults', `${ICO.paquetes} ¿Deseas cargar paquetes base?`);
      setHtml('ar-menu-clear', `${ICO.escoba} Vaciar lista`);
      setHtml('ar-menu-delete', `${ICO.basura} Eliminar paquete`);
      setHtml('ar-menu-copy-packs', `${ICO.copiar} Copiar paquetes`);
      setHtml('ar-menu-paste-packs', `${ICO.pegar} Pegar paquetes`);
      setHtml('ar-menu-help', `${ICO.manual} Manual`);
      setHtml('ar-menu-telemetry', `${ICO.bug} Diagnóstico`);
      setHtml('ar-menu-factory-reset', `${ICO.fabrica} Restaurar`);
      const spdLabels = {
        audit: `${ICO.pausado} Lento`,
        std: `${ICO.estandar} Estándar`,
        turbo: `${ICO.turbo} Turbo`
      };
      document.querySelectorAll('#ar-menu-modal [data-set-speed]').forEach(b => {
        if (spdLabels[b.dataset.setSpeed]) b.innerHTML = spdLabels[b.dataset.setSpeed];
      });
    },

    mostrarToast(titulo, detalle = '') {
      const texto = detalle ? `${titulo} · ${detalle}` : String(titulo || '');
      if (texto) App.UI.notificarEstadoTemporal(texto);
    },

    notificarEstadoTemporal(msg) {
      const sb = document.getElementById('ar-status-text');
      if (!sb) return;
      if (statusTimer) clearTimeout(statusTimer);
      sb.textContent = msg;
      statusTimer = setTimeout(() => {
        if (sb) sb.textContent = App.State.textoResumenEstado();
      }, 2400);
    },

    playSound(type) {
      if (App.State.isMuted()) return;
      try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const now = audioCtx.currentTime;
        if (type === 'pop' || type === 'std') {
          const osc = audioCtx.createOscillator(); const gain = audioCtx.createGain();
          osc.type = 'sine'; osc.frequency.setValueAtTime(380, now); osc.frequency.exponentialRampToValueAtTime(780, now + 0.065);
          gain.gain.setValueAtTime(0.05, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
          osc.connect(gain); gain.connect(audioCtx.destination); osc.start(now); osc.stop(now + 0.07);
        } else if (type === 'click') {
          const osc = audioCtx.createOscillator(); const gain = audioCtx.createGain();
          osc.type = 'sine'; osc.frequency.setValueAtTime(960, now);
          gain.gain.setValueAtTime(0.06, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
          osc.connect(gain); gain.connect(audioCtx.destination); osc.start(now); osc.stop(now + 0.065);
        } else if (type === 'done') {
          [1046.5, 1567.98].forEach((freq, idx) => {
            const osc = audioCtx.createOscillator(); const gain = audioCtx.createGain();
            const start = now + (idx * 0.09);
            osc.type = 'triangle'; osc.frequency.setValueAtTime(freq, start);
            gain.gain.setValueAtTime(0.08, start); gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
            osc.connect(gain); gain.connect(audioCtx.destination); osc.start(start); osc.stop(start + 0.29);
          });
        } else if (type === 'error') {
          const osc = audioCtx.createOscillator(); const gain = audioCtx.createGain();
          osc.type = 'sawtooth'; osc.frequency.setValueAtTime(220, now); osc.frequency.linearRampToValueAtTime(160, now + 0.18);
          gain.gain.setValueAtTime(0.06, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
          osc.connect(gain); gain.connect(audioCtx.destination); osc.start(now); osc.stop(now + 0.2);
        } else if (type === 'turbo') {
          [880, 1760].forEach((freq, idx) => {
            const osc = audioCtx.createOscillator(); const gain = audioCtx.createGain();
            const start = now + (idx * 0.08);
            osc.type = 'square'; osc.frequency.setValueAtTime(freq, start);
            gain.gain.setValueAtTime(0.025, start); gain.gain.exponentialRampToValueAtTime(0.001, start + 0.07);
            osc.connect(gain); gain.connect(audioCtx.destination); osc.start(start); osc.stop(start + 0.08);
          });
        } else if (type === 'audit') {
          const osc = audioCtx.createOscillator(); const gain = audioCtx.createGain();
          osc.type = 'sine'; osc.frequency.setValueAtTime(250, now);
          gain.gain.setValueAtTime(0.08, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
          osc.connect(gain); gain.connect(audioCtx.destination); osc.start(now); osc.stop(now + 0.3);
        }
      } catch (e) {}
    },

    fusionarFilasEnPaqueteActual(sourceRows, origenLabel = '', tipoAccion = 'paste') {
      if (App.UI.bloqueadoPorInyeccion()) return;
      if (!Array.isArray(sourceRows) || sourceRows.length === 0) {
        App.UI.notificarEstadoTemporal('ℹ️ No hay filas para fusionar');
        return;
      }

      const actuales = App.State.getItems();
      const base = actuales.filter(x => (x.codigo && x.codigo.trim()) || (x.nombreSugerido && x.nombreSugerido.trim()));
      const sapsExistentes = new Set();
      const nombresNoPetExistentes = new Set();

      base.forEach(it => {
        const sap = normalizarSap(it.codigo);
        if (sap) sapsExistentes.add(sap);
        else if (it.nombreSugerido) nombresNoPetExistentes.add(normalizarTexto(it.nombreSugerido));
      });

      const agregadas = [];
      let omitidasDup = 0;

      sourceRows.forEach(rawRow => {
        if (!rawRow) return;
        const codTrim = String(rawRow.codigo || '').trim();
        const nomTrim = String(rawRow.nombreSugerido || '').trim();
        if (!codTrim && !nomTrim) return;

        const sap = normalizarSap(codTrim);
        if (sap) {
          if (sapsExistentes.has(sap)) {
            omitidasDup++;
            return;
          }
          sapsExistentes.add(sap);
        } else if (nomTrim) {
          const normNom = normalizarTexto(nomTrim);
          if (nombresNoPetExistentes.has(normNom)) {
            omitidasDup++;
            return;
          }
          nombresNoPetExistentes.add(normNom);
        }

        agregadas.push({
          codigo: sap || codTrim,
          cantidad: String(rawRow.cantidad ?? '1'),
          dias: String(rawRow.dias ?? '1'),
          indicacion: String(rawRow.indicacion || ''),
          omitido: Boolean(rawRow.omitido),
          nombreSugerido: nomTrim
        });
      });

      if (agregadas.length === 0) {
        App.UI.playSound('pop');
        App.UI.notificarEstadoTemporal(
          omitidasDup > 0
            ? `Sin cambios · ${omitidasDup} duplicados omitidos`
            : 'No había ítems válidos nuevos para añadir'
        );
        return;
      }

      const startNewIdx = base.length;
      const combinados = [...base, ...agregadas];
      const desc = tipoAccion === 'merge'
        ? `Fusión de ${origenLabel}`
        : `Pegado de ${agregadas.length} filas`;

      App.State.autoGuardar(combinados, null, desc);

      selectedRowIndices = new Set();
      for (let idx = startNewIdx; idx < combinados.length; idx++) {
        selectedRowIndices.add(idx);
      }
      selectionAnchorIdx = startNewIdx;

      sessionStorage.setItem(STORAGE.editor, '1');
      App.UI.actualizarEditor();
      App.UI.renderTabs();
      App.UI.renderLista();
      App.UI.actualizarBotonInicioSegunSGSS(combinados);
      App.UI.playSound('done');

      const box = document.getElementById('ar-lista-scroll') || document.getElementById('ar-lista');
      if (box) box.scrollTop = box.scrollHeight;

      const sufijoDup = omitidasDup > 0 ? ` · ${omitidasDup} dup. omitidas` : '';
      const prefijo = tipoAccion === 'merge' ? `+${agregadas.length} de ${origenLabel}` : `+${agregadas.length} pegadas`;
      App.UI.notificarEstadoTemporal(`${prefijo}${sufijoDup}`);
    },

    copiarFilasSeleccionadas() {
      const items = App.State.getItems();
      const indices = Array.from(selectedRowIndices).sort((a, b) => a - b);
      const filas = indices
        .map(i => items[i])
        .filter(it => it && ((it.codigo && it.codigo.trim()) || (it.nombreSugerido && it.nombreSugerido.trim())))
        .map(it => ({
          codigo: String(it.codigo || '').trim(),
          cantidad: String(it.cantidad ?? '1'),
          dias: String(it.dias ?? '1'),
          indicacion: String(it.indicacion || ''),
          omitido: Boolean(it.omitido),
          nombreSugerido: String(it.nombreSugerido || '')
        }));

      if (filas.length === 0) {
        App.UI.playSound('error');
        App.UI.notificarEstadoTemporal('⚠️ Haz clic en el emoji de 1 o más filas para seleccionarlas');
        return;
      }

      try {
        localStorage.setItem(LS.ROW_CLIPBOARD, JSON.stringify({
          ts: Date.now(),
          from: App.State.getPaqueteActual(),
          rows: filas
        }));
      } catch (e) {}

      App.UI.playSound('pop');
      App.UI.notificarEstadoTemporal(`${filas.length} copiadas · Ctrl+V en otro paquete`);
    },

    pegarFilasDesdePortapapeles() {
      if (App.UI.bloqueadoPorInyeccion()) return;
      let payload = null;
      try {
        payload = JSON.parse(localStorage.getItem(LS.ROW_CLIPBOARD) || 'null');
      } catch (e) {}
      if (!payload || !Array.isArray(payload.rows) || payload.rows.length === 0) {
        App.UI.notificarEstadoTemporal('Sin filas copiadas · marca iconos y pulsa Ctrl+C');
        return;
      }
      App.UI.fusionarFilasEnPaqueteActual(payload.rows, payload.from || 'portapapeles', 'paste');
    },

    toggleSeleccionarTodasLasFilas(forzarTodas = false) {
      const items = App.State.getItems();
      if (!items.length) return;
      if (!forzarTodas && selectedRowIndices.size === items.length) {
        clearSelection();
        App.UI.actualizarVisual();
        App.UI.playSound('pop');
        App.UI.notificarEstadoTemporal('☐ Selección limpiada');
      } else {
        selectedRowIndices = new Set(items.map((_, idx) => idx));
        selectionAnchorIdx = 0;
        App.UI.actualizarVisual();
        App.UI.playSound('pop');
        App.UI.notificarEstadoTemporal(`☑ ${items.length} seleccionadas · Ctrl+C para copiar`);
      }
    },

    restaurarDeFabrica() {
      App.UI.abrirDialogoInline({
        titulo: 'Restaurar de fábrica',
        mensaje: 'Se borrarán paquetes personalizados, nombres editados y preferencias de Recetas en este navegador. ¿Continuar?',
        conInput: false,
        textoOk: 'Restaurar todo',
        onConfirm: () => {
          App.Engine.cancelarObservadores();
          Object.keys(localStorage).filter(k => k.startsWith('ar_')).forEach(k => localStorage.removeItem(k));
          Object.keys(sessionStorage).filter(k => k.startsWith('ar_')).forEach(k => sessionStorage.removeItem(k));
          location.reload();
        }
      });
    },

    abrirDialogoInline({ titulo, mensaje = '', conInput = false, multiline = false, valorInicial = '', placeholder = '', textoOk = 'Aceptar', onConfirm }) {
      const overlay = document.getElementById('ar-dialog-modal');
      if (!overlay) return;
      const hTitle = document.getElementById('ar-dialog-title');
      const pMsg = document.getElementById('ar-dialog-msg');
      const inp = document.getElementById('ar-dialog-input');
      const ta = document.getElementById('ar-dialog-textarea');
      const btnOk = document.getElementById('ar-dialog-ok');
      const btnCancel = document.getElementById('ar-dialog-cancel');

      hTitle.textContent = titulo;
      pMsg.textContent = mensaje;
      pMsg.style.display = mensaje ? 'block' : 'none';
      inp.style.display = (conInput && !multiline) ? 'block' : 'none';
      ta.style.display = (conInput && multiline) ? 'block' : 'none';
      btnOk.textContent = textoOk;

      const activeField = multiline ? ta : inp;
      if (conInput) {
        activeField.value = valorInicial || '';
        activeField.placeholder = placeholder || '';
      }

      const cerrar = () => {
        overlay.style.display = 'none';
        App.UI.setModalOpenState(false);
        btnOk.onclick = null;
        btnCancel.onclick = null;
        activeField.onkeydown = null;
      };

      btnCancel.onclick = cerrar;
      overlay.onclick = e => { if (e.target === overlay) cerrar(); };
      btnOk.onclick = () => {
        const val = conInput ? activeField.value : true;
        cerrar();
        if (typeof onConfirm === 'function') onConfirm(val);
      };

      if (conInput && !multiline) {
        activeField.onkeydown = e => {
          if (e.key === 'Enter') { e.preventDefault(); btnOk.click(); }
          if (e.key === 'Escape') { e.preventDefault(); cerrar(); }
        };
      }

      App.UI.setModalOpenState(true);
      overlay.style.display = 'flex';
      App.UI.playSound('pop');
      if (conInput) {
        setTimeout(() => { activeField.focus(); if (!multiline) activeField.select(); }, 30);
      } else {
        setTimeout(() => btnOk.focus(), 30);
      }
    },

    copiarPaquetesTexto() {
      const data = {
        version: APP_VERSION,
        fecha: new Date().toISOString().slice(0, 10),
        paquetes: App.State.getTodosLosPaquetes(),
        diccionario: App.Dict.getCustom()
      };
      const jsonStr = JSON.stringify(data);
      if (copiarAlPortapapelesSeguro(jsonStr)) {
        App.UI.playSound('done');
        App.UI.notificarEstadoTemporal('Paquetes copiados al portapapeles');
      } else {
        App.UI.playSound('error');
        App.UI.notificarEstadoTemporal('No se pudo copiar al portapapeles');
      }
    },

    exportarDatos() {
      const data = {
        version: APP_VERSION,
        fecha: new Date().toISOString().slice(0, 10),
        paquetes: App.State.getTodosLosPaquetes(),
        diccionario: App.Dict.getCustom(),
        metricasAnonimas: App.Metrics.get()
      };
      const jsonStr = JSON.stringify(data, null, 2);
      copiarAlPortapapelesSeguro(jsonStr);
      try {
        const b = new Blob([jsonStr], { type: 'application/json' });
        const blobUrl = URL.createObjectURL(b);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = `Recetas_EsSalud_${data.fecha}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
        App.UI.playSound('done');
        App.UI.notificarEstadoTemporal('Respaldo guardado en Descargas');
      } catch (e) {
        App.UI.notificarEstadoTemporal('Respaldo copiado al portapapeles');
      }
    },

    importarDatos() {
      App.UI.abrirDialogoInline({
        titulo: 'Restaurar respaldo',
        mensaje: 'Pega aquí el contenido del respaldo copiado:',
        conInput: true,
        multiline: true,
        placeholder: '{"paquetes": {...}, "diccionario": {...}}',
        textoOk: 'Restaurar',
        onConfirm: (jsonStr) => {
          if (!jsonStr || !jsonStr.trim()) return;
          try {
            const data = JSON.parse(jsonStr);
            const nestedReceta = (data && data.paquetes && data.paquetes.receta && typeof data.paquetes.receta === 'object')
              ? data.paquetes.receta
              : null;
            const srcPacks = nestedReceta
              ? (nestedReceta.custom_packs && typeof nestedReceta.custom_packs === 'object' ? nestedReceta.custom_packs : null)
              : (data && data.paquetes && typeof data.paquetes === 'object' ? data.paquetes : null);
            const srcDic = nestedReceta
              ? (nestedReceta.diccionario_custom && typeof nestedReceta.diccionario_custom === 'object' ? nestedReceta.diccionario_custom : null)
              : (data && data.diccionario && typeof data.diccionario === 'object' ? data.diccionario : null);

            if (!srcPacks && !srcDic) throw new Error('Formato inválido');

            let importedCount = 0;
            let customPacks = {};
            try { customPacks = JSON.parse(localStorage.getItem(LS.CUSTOM_PACKS) || '{}'); } catch (e) {}
            const deletedSet = new Set(App.State.getDeletedDefaults());
            if (srcPacks) {
              Object.keys(srcPacks).forEach(k => {
                if (k && k !== '⚡ TEMP' && Array.isArray(srcPacks[k])) {
                  customPacks[k] = srcPacks[k];
                  deletedSet.delete(k);
                  importedCount++;
                }
              });
              localStorage.setItem(LS.CUSTOM_PACKS, JSON.stringify(customPacks));
              localStorage.setItem(LS.DELETED_DEFAULTS, JSON.stringify(Array.from(deletedSet)));
              try { window.dispatchEvent(new CustomEvent('sgss-presets-dirty')); } catch (e) {}
            }
            const dic = App.Dict.getCustom();
            let dicCount = 0;
            if (srcDic) {
              Object.keys(srcDic).forEach(k => {
                dic[k] = String(srcDic[k]).toUpperCase();
                dicCount++;
              });
              localStorage.setItem(LS.DICCIONARIO, JSON.stringify(dic));
              try { window.dispatchEvent(new CustomEvent('sgss-presets-dirty')); } catch (e) {}
            }
            if (importedCount === 0 && dicCount === 0) throw new Error('Sin paquetes compatibles');
            [STORAGE.items, STORAGE.run_state, STORAGE.notes].forEach(k => sessionStorage.removeItem(k));
            App.UI.playSound('done');
            App.UI.notificarEstadoTemporal(`✅ Importados ${importedCount} paquetes. Recargando...`);
            setTimeout(() => location.reload(), 900);
          } catch (e) {
            App.UI.playSound('error');
            App.UI.notificarEstadoTemporal('❌ Error al importar JSON');
          }
        }
      });
    },

    initAutocompleteDropdown() {
      if (document.getElementById('ar-ac-dropdown')) return;
      acMenuEl = document.createElement('div');
      acMenuEl.id = 'ar-ac-dropdown';
      document.body.appendChild(acMenuEl);

      document.addEventListener('mousedown', e => {
        if (acMenuEl && acMenuEl.style.display === 'block') {
          if (!acMenuEl.contains(e.target) && e.target !== acActiveInput) {
            // No borrar selectedSap antes de blur/change para respetar la variante elegida con flechas
            App.UI.hideAutocomplete();
          }
        }
      });
      window.addEventListener('resize', () => {
        App.UI.anclarEnEsquina(document.getElementById('ar-panel'));
        if (acMenuEl && acMenuEl.style.display === 'block' && acActiveInput) {
          App.UI.posicionarDropdown(acActiveInput);
        }
      });
    },

    posicionarDropdown(inputEl) {
      if (!acMenuEl || !inputEl) return;
      const rect = inputEl.getBoundingClientRect();
      const menuWidth = Math.min(Math.max(rect.width + 125, 325), window.innerWidth - 16);
      acMenuEl.style.width = menuWidth + 'px';
      acMenuEl.style.display = 'block';

      const spaceBelow = window.innerHeight - rect.bottom - 8;
      const spaceAbove = rect.top - 8;
      const menuHeight = acMenuEl.offsetHeight || 200;
      let topPos;
      if (spaceBelow < menuHeight + 6 && spaceAbove > spaceBelow) {
        topPos = Math.max(8, rect.top - menuHeight - 3);
      } else {
        topPos = Math.min(window.innerHeight - Math.min(menuHeight, window.innerHeight - 16) - 8, rect.bottom + 3);
      }
      acMenuEl.style.top = Math.max(8, topPos) + 'px';
      acMenuEl.style.left = Math.max(8, Math.min(rect.left, window.innerWidth - menuWidth - 8)) + 'px';
    },

    showAutocomplete(inputEl, query) {
      if (!acMenuEl) App.UI.initAutocompleteDropdown();
      acActiveInput = inputEl;
      acGroups = App.Dict.buscarSugerenciasAgrupadas(query, 8);

      if (acGroups.length === 0) {
        App.UI.hideAutocomplete();
        return;
      }

      acSelectedGroup = 0;
      acSelectedVariant = 0;
      App.UI.renderAutocompleteItems();
      App.UI.posicionarDropdown(inputEl);
    },

    abrirSelectorHermanos(inputEl, sapActual) {
      const sapNorm = normalizarSap(sapActual);
      const hermanos = App.Dict.obtenerHermanos(sapNorm);
      if (hermanos.length <= 1) {
        App.UI.notificarEstadoTemporal('ℹ️ Sin variantes hermanas para este ítem');
        return;
      }
      if (!acMenuEl) App.UI.initAutocompleteDropdown();
      acActiveInput = inputEl;
      const ref = mapaSAP[sapNorm] || hermanos[0];
      const chips = construirChipsDesambiguados(hermanos);
      acGroups = [{
        tipo: 'FAMILY',
        corto: ref.CORTO,
        categoria: ref.CATEGORIA,
        nombreRef: ref.NOMBRE,
        difRef: ref.DIFERENCIADOR,
        peso: ref.PESO,
        variants: chips
      }];
      acSelectedGroup = 0;
      acSelectedVariant = Math.max(0, chips.findIndex(c => c.item.SAP === sapNorm));
      App.UI.renderAutocompleteItems();
      App.UI.posicionarDropdown(inputEl);
      App.UI.playSound('pop');
    },

    getSelectedAutocompleteItem() {
      const g = acGroups[acSelectedGroup];
      if (!g) return null;
      const entry = g.variants ? (g.variants[acSelectedVariant] || g.variants[0]) : null;
      return entry ? (entry.item || entry) : (g.item || null);
    },

    renderAutocompleteItems() {
      if (!acMenuEl) return;
      acMenuEl.innerHTML = acGroups.map((g, gIdx) => {
        const isGroupActive = gIdx === acSelectedGroup;

        if (g.tipo === 'FAMILY') {
          const emojiKey = App.Dict.getEmoji(g.nombreRef, g.corto, g.categoria, g.difRef || '');
          const emojiHtml = renderIconoOficial(emojiKey, 15);
          const chipsHtml = g.variants.map((entry, vIdx) => {
            const v = entry.item;
            const chipActive = isGroupActive && vIdx === acSelectedVariant;
            const label = escapeHtml(entry.label || v.DIFERENCIADOR || v.SAP);
            return `<button type="button" class="ar-ac-chip ${chipActive ? 'is-active' : ''}" data-g="${gIdx}" data-v="${vIdx}" title="[${v.SAP}] ${escapeHtml(v.NOMBRE)}">${label}</button>`;
          }).join('');

          return `
            <div class="ar-ac-family ${isGroupActive ? 'is-active' : ''}" data-g="${gIdx}">
              <div class="ar-ac-fam-head">
                <span class="ar-ac-emo">${emojiHtml}</span>
                <span class="ar-ac-title" title="${escapeHtml(g.corto)}">${escapeHtml(aplicarTallManLASA(g.corto))}</span>
                <span class="ar-ac-count">${g.variants.length} op.</span>
              </div>
              <div class="ar-ac-chips">${chipsHtml}</div>
            </div>
          `;
        }

        const it = g.item;
        const emojiKey = App.Dict.getEmoji(it.NOMBRE, it.DISPLAY, it.CATEGORIA, it.DIFERENCIADOR);
        const emojiHtml = renderIconoOficial(emojiKey, 15);
        const difBadge = it.DIFERENCIADOR
          ? `<span class="ar-ac-dif">${escapeHtml(it.DIFERENCIADOR)}</span>`
          : '';
        const tituloFila = it.CUSTOM_DISPLAY || aplicarTallManLASA(it.CORTO);

        return `
          <div class="ar-ac-item ${isGroupActive ? 'is-active' : ''}" data-g="${gIdx}" data-v="0" title="${escapeHtml(it.NOMBRE)}">
            <div class="ar-ac-main">
              <span class="ar-ac-emo">${emojiHtml}</span>
              <span class="ar-ac-title">${escapeHtml(tituloFila)}</span>
            </div>
            <div class="ar-ac-meta">
              ${difBadge}
              <span class="ar-ac-sap">${it.SAP}</span>
            </div>
          </div>
        `;
      }).join('');

      acMenuEl.querySelectorAll('.ar-ac-item').forEach(row => {
        row.addEventListener('mousedown', e => {
          e.preventDefault();
          e.stopPropagation();
          App.UI.selectAutocompleteVariant(+row.dataset.g, 0, true);
        });
      });

      acMenuEl.querySelectorAll('.ar-ac-chip').forEach(chip => {
        chip.addEventListener('mousedown', e => {
          e.preventDefault();
          e.stopPropagation();
          App.UI.selectAutocompleteVariant(+chip.dataset.g, +chip.dataset.v, true);
        });
      });
    },

    selectAutocompleteVariant(gIdx, vIdx, focusCantidad = true) {
      if (App.UI.bloqueadoPorInyeccion()) return;
      const g = acGroups[gIdx];
      const entry = g && g.variants ? (g.variants[vIdx] || g.variants[0]) : null;
      const chosen = entry ? (entry.item || entry) : (g?.item || null);
      if (!acActiveInput || !chosen) return;
      const rowIndex = +acActiveInput.dataset.i;

      acActiveInput.dataset.ignoreChange = '1';
      delete acActiveInput.dataset.selectedSap;
      acActiveInput.value = chosen.DISPLAY;

      const items = App.State.getItems();
      if (items[rowIndex]) {
        if (items[rowIndex].wandQuery && chosen.SAP) {
          saveWandCorrection(items[rowIndex].wandQuery, chosen.SAP);
        }
        items[rowIndex].codigo = chosen.SAP;
        items[rowIndex].omitido = false;
        items[rowIndex].nombreSugerido = '';
        items[rowIndex].ambiguo = false;
        App.State.autoGuardar(items, null, `Selección ${chosen.DISPLAY}`);
        App.UI.hideAutocomplete();
        App.UI.playSound('pop');
        App.UI.renderLista();
        App.UI.actualizarBotonInicioSegunSGSS(items);
        if (focusCantidad) {
          setTimeout(() => {
            const cantInput = document.querySelector(`#ar-lista .ar-item[data-i="${rowIndex}"] input[data-kind="cantidad"]`);
            if (cantInput) { cantInput.focus(); cantInput.select(); }
          }, 30);
        }
      }
    },

    hideAutocomplete() {
      if (acDebounceTimer) {
        clearTimeout(acDebounceTimer);
        acDebounceTimer = null;
      }
      if (acMenuEl) acMenuEl.style.display = 'none';
      acActiveInput = null;
      acGroups = [];
      acSelectedGroup = 0;
      acSelectedVariant = 0;
    },

    aplicarSkinCSS() {
      const skin = App.UI.getSkinActual();
      document.documentElement.dataset.arSkin = skin;

      let css = '';
      try {
        css = __getResourceText('SKINS_CSS') || '';
      } catch (err) {
        console.warn('[Auto-Receta SGSS] Error al leer SKINS_CSS:', err);
      }

      let styleEl = document.getElementById('ar-skin-styles');
      const tieneRealCSS = Boolean(css.trim());
      if (!styleEl || (tieneRealCSS && styleEl.dataset.fallback === '1')) {
        if (!styleEl) {
          styleEl = document.createElement('style');
          styleEl.id = 'ar-skin-styles';
          document.head.appendChild(styleEl);
        }
        if (tieneRealCSS) {
          styleEl.textContent = css;
          delete styleEl.dataset.fallback;
        } else {
          console.warn('[Auto-Receta SGSS] SKINS_CSS aún no disponible; usando estilo mínimo temporal.');
          styleEl.dataset.fallback = '1';
          styleEl.textContent = `
            #ar-panel { position: fixed; z-index: 99999; bottom: 20px; right: 20px; width: 342px; padding: 10px; background: #121824; color: #f1f5f9; border: 1px solid #3b5bdb; border-radius: 10px; font-family: "IBM Plex Sans", "Segoe UI", sans-serif; font-size: 12.5px; }
            #ar-panel .ar-modal-overlay { display: none; }
            #ar-panel.ar-minimized { width: 55px; height: 55px; border-radius: 50%; padding: 0; background: transparent; border: none; }
            #ar-panel.ar-minimized #ar-full-content, #ar-panel.ar-minimized .ar-modal-overlay { display: none; }
            #ar-panel.ar-minimized #ar-mini { display: flex; }
          `;
        }
      }

      // Estilos adicionales para marcar ítems grabados en SGSS y errores exactos de stock/bloqueo
      if (!document.getElementById('ar-sgss-status-styles')) {
        const extra = document.createElement('style');
        extra.id = 'ar-sgss-status-styles';
        extra.textContent = `
          .ar-row span[id^="ar-ico-"] { position: relative !important; }
          #ar-panel button:focus-visible, #ar-panel input:focus-visible, #ar-panel textarea:focus-visible { outline: 2px solid #3b5bdb !important; outline-offset: 1px !important; }
          @media (prefers-reduced-motion: reduce) { #ar-panel, #ar-panel *, #ar-toast-container * { animation: none !important; transition: none !important; } }
          .ar-cod.is-ambiguous { border-color: #f59e0b !important; box-shadow: 0 0 0 1px rgba(245, 158, 11, 0.4) !important; }
          .ar-item.is-error:not(.is-selected):not(.is-current) {
            border-left-color: #ef4444 !important;
            background-color: rgba(239, 68, 68, 0.14) !important;
            border-radius: 6px;
          }
          .ar-item.is-error span[id^="ar-ico-"] {
            border-color: rgba(239, 68, 68, 0.7) !important;
          }
          .ar-item.is-error span[id^="ar-ico-"]::after {
            content: "!";
            position: absolute;
            right: -3px;
            bottom: -3px;
            width: 11px;
            height: 11px;
            border-radius: 50%;
            background: #ef4444;
            color: #ffffff;
            font-size: 8px;
            font-weight: 900;
            line-height: 11px;
            text-align: center;
            box-shadow: 0 1px 2px rgba(0, 0, 0, 0.45);
            pointer-events: none;
          }
          .ar-item.is-in-sgss:not(.is-selected):not(.is-current) {
            border-left-color: #10b981 !important;
            background-color: rgba(16, 185, 129, 0.11) !important;
            border-radius: 6px;
          }
          .ar-item.is-in-sgss span[id^="ar-ico-"] {
            border-color: rgba(16, 185, 129, 0.55) !important;
          }
          .ar-item.is-in-sgss span[id^="ar-ico-"]::after {
            content: "✓";
            position: absolute;
            right: -3px;
            bottom: -3px;
            width: 11px;
            height: 11px;
            border-radius: 50%;
            background: #10b981;
            color: #ffffff;
            font-size: 8px;
            font-weight: 900;
            line-height: 11px;
            text-align: center;
            box-shadow: 0 1px 2px rgba(0, 0, 0, 0.45);
            pointer-events: none;
          }
          .ar-menu-sec {
            margin-bottom: 9px;
            padding-bottom: 8px;
            border-bottom: 1px solid rgba(148, 163, 184, 0.22);
          }
          .ar-menu-sec:last-of-type { border-bottom: none; margin-bottom: 4px; padding-bottom: 2px; }
          .ar-menu-lbl {
            font-size: 10px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.4px;
            opacity: 0.7;
            margin-bottom: 5px;
            display: flex;
            justify-content: space-between;
            align-items: center;
          }
          .ar-menu-row {
            display: flex;
            gap: 5px;
            flex-wrap: wrap;
          }
          .ar-menu-btn {
            flex: 1 1 auto;
            padding: 5px 8px !important;
            font-size: 11px !important;
            text-align: center;
            justify-content: center;
          }
          .ar-menu-btn.is-danger {
            color: #ef4444 !important;
            border-color: rgba(239, 68, 68, 0.45) !important;
          }
          .ar-menu-seg {
            display: grid;
            gap: 4px;
            margin-bottom: 5px;
          }
          .ar-menu-seg.cols-4 { grid-template-columns: repeat(4, 1fr); }
          .ar-menu-seg.cols-3 { grid-template-columns: repeat(3, 1fr); }
          .ar-menu-seg.cols-2 { grid-template-columns: repeat(2, 1fr); }
          .ar-menu-seg .ar-tab-btn {
            padding: 4px 4px !important;
            font-size: 10.5px !important;
            text-align: center;
            justify-content: center;
          }
          .ar-menu-credits {
            font-size: 10px;
            opacity: 0.72;
            text-align: center;
            padding-top: 6px;
            border-top: 1px solid rgba(148, 163, 184, 0.22);
            line-height: 1.35;
          }
        `;
        document.head.appendChild(extra);
      }
    },

    actualizarBotonInicioSegunSGSS(itemsArray = null) {
      if (App.State.getActivo()) return;
      const items = itemsArray || App.State.getItems();
      const { colaNueva, yaEnSGSS } = App.Engine.construirColaDiferencial(items);
      if (yaEnSGSS.length > 0 && colaNueva.length === 0) {
        App.UI.actualizarSmartButton(`✓ Todos en ESSI · ${yaEnSGSS.length}`, 'exito');
      } else if (yaEnSGSS.length > 0 && colaNueva.length > 0) {
        App.UI.actualizarSmartButton(`▶ Cargar ${colaNueva.length} pendiente${colaNueva.length > 1 ? 's' : ''} · ${yaEnSGSS.length} en ESSI`, 'inicio');
      } else {
        App.UI.actualizarSmartButton(`▶ Cargar ${colaNueva.length} medicamento${colaNueva.length === 1 ? '' : 's'}`, 'inicio');
      }
    },

    renderHeaderColMode() {
      const colToggle = document.getElementById('ar-col-mode-toggle');
      if (colToggle) colToggle.textContent = App.UI.getViewMode() === 'name' ? 'ABC NOMBRE ⇄' : '# CÓDIGO ⇄';
    },

    setModalOpenState(isOpen) {
      const panel = document.getElementById('ar-panel');
      if (panel) {
        panel.classList.toggle('ar-modal-open', isOpen);
        App.UI.anclarEnEsquina(panel);
      }
    },

    renderPackActionButtons() {
      const esTemp = App.State.getPaqueteActual() === '⚡ TEMP';
      const btnToTemp = document.getElementById('ar-btn-to-temp');
      const btnClearTemp = document.getElementById('ar-btn-clear-temp');
      if (btnToTemp) btnToTemp.style.setProperty('display', esTemp ? 'none' : 'inline-flex', 'important');
      if (btnClearTemp) btnClearTemp.style.setProperty('display', esTemp ? 'inline-flex' : 'none', 'important');
    },

    vaciarListaActual() {
      if (App.UI.bloqueadoPorInyeccion()) return;
      const nom = App.State.getPaqueteActual();
      if (nom === '⚡ TEMP') sessionStorage.removeItem(STORAGE.temp_origin);
      const vacio = [EMPTY_ROW()];
      App.State.autoGuardar(vacio, nom, `Vaciado de ${nom}`);
      App.State.setOpenNotes([]);
      clearSelection();
      App.State.resetRunState();
      App.UI.playSound('pop');
      App.UI.renderPackActionButtons();
      App.UI.renderLista();
      App.UI.actualizarBotonInicioSegunSGSS();
      App.UI.notificarEstadoTemporal(`Lista "${nom}" vaciada · Ctrl+Z deshacer`);
    },

    eliminarPaqueteConfirmado(nom) {
      if (App.UI.bloqueadoPorInyeccion()) return;
      if (!nom || nom === '⚡ TEMP') return App.UI.vaciarListaActual();
      App.UI.abrirDialogoInline({
        titulo: 'Eliminar paquete',
        mensaje: `¿Eliminar el paquete "${nom}"?`,
        conInput: false,
        textoOk: 'Eliminar',
        onConfirm: () => {
          const eraDefault = Boolean(PAQUETES_DEFECTO[nom]);
          let c = {};
          try { c = JSON.parse(localStorage.getItem(LS.CUSTOM_PACKS) || '{}'); } catch (e) {}
          delete c[nom];
          localStorage.setItem(LS.CUSTOM_PACKS, JSON.stringify(c));
          if (eraDefault) {
            const delSet = new Set(App.State.getDeletedDefaults());
            delSet.add(nom);
            localStorage.setItem(LS.DELETED_DEFAULTS, JSON.stringify(Array.from(delSet)));
          }
          try { window.dispatchEvent(new CustomEvent('sgss-presets-dirty')); } catch (e) {}
          const r = Object.keys(App.State.getTodosLosPaquetes());
          const nuevoPack = r.length > 0 ? r[0] : '⚡ TEMP';
          App.State.setPaqueteActual(nuevoPack);
          const nuevosItems = App.State.clonarItems(nuevoPack);
          App.State.setItems(nuevosItems);
          App.State.pushHistory(nuevosItems, nuevoPack, `Borrado paquete ${nom}`);
          App.State.setOpenNotes([]);
          clearSelection();
          App.State.resetRunState();
          App.UI.renderTabs();
          App.UI.renderLista();
          App.UI.actualizarBotonInicioSegunSGSS(nuevosItems);
          App.UI.playSound('pop');
          App.UI.notificarEstadoTemporal(`Eliminado: ${nom}`);
        }
      });
    },

    cargarPaquetesSugeridos() {
      if (App.UI.bloqueadoPorInyeccion()) return;
      App.UI.abrirDialogoInline({
        titulo: 'Paquetes base',
        mensaje: '¿Deseas cargar los paquetes base? Se agregarán sin borrar tus paquetes actuales.',
        conInput: false,
        textoOk: 'Sí, cargar',
        onConfirm: () => {
          let c = {};
          try { c = JSON.parse(localStorage.getItem(LS.CUSTOM_PACKS) || '{}'); } catch (e) { c = {}; }
          if (!c || typeof c !== 'object' || Array.isArray(c)) c = {};
          let added = 0;
          Object.keys(PAQUETES_DEFECTO).forEach(k => {
            if (!c[k] && Array.isArray(PAQUETES_DEFECTO[k])) {
              c[k] = JSON.parse(JSON.stringify(PAQUETES_DEFECTO[k]));
              added++;
            }
          });
          localStorage.setItem(LS.CUSTOM_PACKS, JSON.stringify(c));
          localStorage.setItem(LS.DELETED_DEFAULTS, JSON.stringify([]));
          try { window.dispatchEvent(new CustomEvent('sgss-presets-dirty')); } catch (e) {}
          App.UI.playSound(added > 0 ? 'done' : 'pop');
          App.UI.renderTabs();
          App.UI.renderLista();
          App.UI.actualizarBotonInicioSegunSGSS();
          App.UI.notificarEstadoTemporal(added > 0 ? `${added} paquetes base cargados` : 'Los paquetes base ya están cargados');
        }
      });
    },

    sincronizarMenuAcciones() {
      const actual = App.State.getPaqueteActual();
      const esTemp = actual === '⚡ TEMP';
      const packBadge = document.getElementById('ar-menu-pack-name');
      if (packBadge) {
        if (esTemp) {
          packBadge.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;">${ICO.rayo}<span>BORRADOR</span></span>`;
        } else {
          packBadge.textContent = actual;
        }
      }
      const btnClear = document.getElementById('ar-menu-clear');
      if (btnClear) btnClear.style.setProperty('display', esTemp ? 'none' : 'inline-flex', 'important');
      const btnDel = document.getElementById('ar-menu-delete');
      if (btnDel) btnDel.style.setProperty('display', esTemp ? 'none' : 'inline-flex', 'important');

      const spd = App.State.getSpeedMode();
      document.querySelectorAll('#ar-menu-modal [data-set-speed]').forEach(b => {
        b.classList.toggle('active', b.dataset.setSpeed === spd);
      });
      App.UI.actualizarIndicadorVelocidad();
    },

    actualizarIndicadorVelocidad() {
      const el = document.getElementById('ar-speed-btn');
      if (!el || !ICO) return;
      el.innerHTML = ICO.rayo;
      el.title = 'Doble clic: cambiar velocidad · Lento, Estándar, Turbo';
    },

    renderTabs() {
      const container = document.getElementById('ar-tabs-container');
      if (!container) return;
      container.innerHTML = '';
      const packs = App.State.getTodosLosPaquetes();
      const actual = App.State.getPaqueteActual();

      Object.keys(packs).forEach(p => {
        const isAct = p === actual;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ar-tab-btn' + (isAct ? ' active' : '');
        if (p === '⚡ TEMP') {
          btn.innerHTML = `<span>${ICO.rayo}</span> <span style="margin-left:2px;">BORRADOR</span>`;
          btn.title = 'Borrador temporal\n1 clic: abrir lista · Doble clic: ocultar';
        } else {
          btn.textContent = p;
          btn.title = `${p}\nClic: seleccionar · Doble clic: mostrar/ocultar lista · Clic derecho: renombrar`;
        }

        // Usar mousedown con preventDefault evita que el blur/change de un input mueva la barra antes del clic.
        // En Borrador (⚡ TEMP), 1 solo clic abre la lista directo; en paquetes fijos, 1 clic selecciona y doble clic abre/oculta.
        btn.addEventListener('mousedown', e => {
          if (e.button !== 0) return;
          e.preventDefault();
          if (App.UI.bloqueadoPorInyeccion()) return;
          const now = Date.now();
          const esTempTab = (p === '⚡ TEMP');
          const esDobleClic = (App.UI._lastTabClickPack === p && (now - (App.UI._lastTabClickTs || 0)) < 420);
          if (esDobleClic) {
            App.UI._lastTabClickPack = null;
            App.UI._lastTabClickTs = 0;
            sessionStorage.setItem(STORAGE.editor, sessionStorage.getItem(STORAGE.editor) === '1' ? '0' : '1');
            App.UI.playSound('pop');
            App.UI.actualizarEditor();
            App.UI.renderTabs();
            return;
          }
          App.UI._lastTabClickPack = p;
          App.UI._lastTabClickTs = now;
          if (p === App.State.getPaqueteActual()) {
            if (esTempTab && sessionStorage.getItem(STORAGE.editor) !== '1') {
              sessionStorage.setItem(STORAGE.editor, '1');
              App.UI.playSound('pop');
              App.UI.actualizarEditor();
              App.UI.renderTabs();
            }
            return;
          }

          // Guardar cambio pendiente de input activo sin re-renderizar antes de cambiar de pestaña
          const ae = document.activeElement;
          if (ae && ae.closest && ae.closest('#ar-lista') && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) {
            ae.dataset.skipRender = '1';
            ae.dispatchEvent(new Event('change'));
            ae.blur();
          }
          App.State.setPaqueteActual(p);
          ignorarGrillaSGSS = false;
          const cloned = App.State.clonarItems(p);
          App.State.setItems(cloned);
          App.State.pushHistory(cloned, p, `Cambio a ${p}`);
          App.State.setOpenNotes([]);
          App.State.resetRunState();
          clearSelection();
          if (esTempTab && sessionStorage.getItem(STORAGE.editor) !== '1') {
            sessionStorage.setItem(STORAGE.editor, '1');
            App.UI.actualizarEditor();
          }
          App.UI.renderTabs();
          App.UI.renderLista();
          App.UI.actualizarBotonInicioSegunSGSS(cloned);
        });

        btn.addEventListener('contextmenu', e => {
          e.preventDefault();
          if (App.UI.bloqueadoPorInyeccion()) return;
          if (p === '⚡ TEMP') {
            App.UI.notificarEstadoTemporal('BORRADOR no se puede renombrar · usa Guardar como nuevo');
            return;
          }
          App.UI.abrirDialogoInline({
            titulo: 'Renombrar paquete',
            mensaje: `Nuevo nombre para "${p}":`,
            conInput: true,
            valorInicial: p,
            placeholder: 'Ej: CESÁREA, NEUMONÍA, PEDIATRÍA...',
            textoOk: 'Renombrar',
            onConfirm: (nom) => {
              const res = App.State.renombrarPaquete(p, nom);
              if (res.ok) {
                App.UI.playSound('pop');
                App.UI.renderTabs();
                App.UI.sincronizarMenuAcciones();
                App.UI.notificarEstadoTemporal(`Renombrado a "${res.name}"`);
              } else if (res.error) {
                App.UI.playSound('error');
                App.UI.notificarEstadoTemporal(res.error);
              }
            }
          });
        });

        container.appendChild(btn);
      });

      const btnAdd = document.createElement('button');
      btnAdd.type = 'button';
      btnAdd.className = 'ar-tab-btn';
      btnAdd.innerHTML = ICO.mas;
      btnAdd.title = 'Crear nuevo paquete';
      btnAdd.onclick = () => {
        if (App.UI.bloqueadoPorInyeccion()) return;
        App.UI.abrirDialogoInline({
          titulo: 'Nuevo paquete',
          conInput: true,
          placeholder: 'Ej: CESÁREA, NEUMONÍA, PEDIATRÍA...',
          textoOk: 'Crear',
          onConfirm: (nom) => {
            if (nom && nom.trim()) {
              const n = nom.trim().toUpperCase();
              const inicial = [EMPTY_ROW()];
              App.State.setPaqueteActual(n);
              App.State.autoGuardar(inicial, n, `Nuevo paquete ${n}`);
              App.State.setOpenNotes([]);
              clearSelection();
              sessionStorage.setItem(STORAGE.editor, '1');
              App.UI.playSound('pop');
              App.UI.actualizarEditor();
              App.UI.renderTabs();
              App.UI.renderLista();
              App.UI.actualizarBotonInicioSegunSGSS();
            }
          }
        });
      };
      container.appendChild(btnAdd);

      const btnWand = document.createElement('button');
      btnWand.type = 'button';
      btnWand.className = 'ar-tab-btn';
      btnWand.innerHTML = ICO.magia;
      btnWand.title = 'Pegar lista de medicamentos o evolución';
      btnWand.onclick = () => {
        if (App.UI.bloqueadoPorInyeccion()) return;
        App.UI.setModalOpenState(true);
        document.getElementById('ar-wand-modal').style.display = 'flex';
        const ta = document.getElementById('ar-wand-text');
        ta.value = '';
        ta.focus();
        App.UI.playSound('pop');
      };
      container.appendChild(btnWand);

      const btnEdit = document.createElement('button');
      btnEdit.type = 'button';
      btnEdit.className = 'ar-tab-btn' + (sessionStorage.getItem(STORAGE.editor) === '1' ? ' active' : '');
      btnEdit.innerHTML = ICO.edit;
      btnEdit.title = 'Mostrar/Ocultar Lista de Medicamentos';
      btnEdit.onclick = () => {
        sessionStorage.setItem(STORAGE.editor, sessionStorage.getItem(STORAGE.editor) === '1' ? '0' : '1');
        App.UI.playSound('pop');
        App.UI.actualizarEditor();
        App.UI.renderTabs();
      };
      container.appendChild(btnEdit);

      App.UI.renderPackActionButtons();
    },

    renderLista() {
      const box = document.getElementById('ar-lista');
      const scrollBox = document.getElementById('ar-lista-scroll') || box;
      const sb = document.getElementById('ar-status-text');
      if (!box) return;

      clearTimeout(tooltipTimer);
      clearTimeout(acDebounceTimer);
      acDebounceTimer = null;
      const tt = document.getElementById('ar-global-tooltip');
      if (tt) tt.style.display = 'none';

      const prevScroll = scrollBox ? scrollBox.scrollTop : 0;
      const items = App.State.getItems();
      const openNotes = App.State.getOpenNotes();
      const isNameMode = App.UI.getViewMode() === 'name';
      const fontClass = isNameMode ? 'ar-name-font' : 'ar-mono';
      const placeholderTxt = isNameMode ? 'BUSCAR FÁRMACO, INSUMO O CÓDIGO...' : 'CÓDIGO SAP O NOMBRE...';

      const sapCounts = new Map();
      items.forEach(it => {
        if (it.omitido) return;
        const sap = normalizarSap(it.codigo);
        if (sap) sapCounts.set(sap, (sapCounts.get(sap) || 0) + 1);
      });

      clampSelection(items.length);

      box.innerHTML = items.map((it, i) => {
        const sapNorm = normalizarSap(it.codigo);
        const invalido = it.codigo === 'NO_PETITORIO' || (it.codigo && it.codigo.trim().length < 7);
        const isDup = !it.omitido && Boolean(sapNorm && (sapCounts.get(sapNorm) || 0) > 1);
        const warnCoherencia = App.Dict.verificarCoherencia(it);
        const infoMed = App.Dict.obtenerInfo(it.codigo, it.nombreSugerido);
        const icoHtml = renderIconoOficial(infoMed.icono, 16);

        return `
          <div class="ar-item ${it.omitido ? 'is-omitted' : ''}" data-i="${i}">
            <div class="ar-row">
              <span id="ar-ico-${i}" data-i="${i}" data-emoji="${escapeHtml(infoMed.icono)}" data-rendered-key="${escapeHtml(infoMed.icono)}" title="Clic: seleccionar fila · Ctrl+Clic: múltiple · Shift+Clic: rango · Clic der.: omitir ⊘">${icoHtml}</span>
              <input class="ar-cod ${fontClass} ${invalido ? 'is-invalid' : ''} ${isDup ? 'is-duplicate' : ''} ${it.ambiguo ? 'is-ambiguous' : ''}" autocomplete="one-time-code" data-kind="codigo" data-i="${i}" data-dup="${isDup ? '1' : '0'}" value="${escapeHtml(App.Dict.formatearCelda(it))}" placeholder="${placeholderTxt}" />
              <input class="ar-mono ${warnCoherencia ? 'is-warn' : ''}" data-kind="cantidad" data-i="${i}" value="${escapeHtml(it.cantidad)}" title="${warnCoherencia ? escapeHtml(warnCoherencia) : 'Cantidad · rueda del ratón para ajustar'}" />
              <input class="ar-mono" data-kind="dias" data-i="${i}" value="${escapeHtml(it.dias)}" title="Días · rueda del ratón para ajustar" />
              <button type="button" class="ar-tab-btn ar-btn-nota ${openNotes.includes(i) ? 'active' : ''}" data-i="${i}" title="Clic: ver indicación · Shift+Clic: abrir o cerrar todas">${ICO.ind}</button>
              <button type="button" class="ar-tab-btn ar-del-row" data-i="${i}" title="Eliminar fila · Ctrl+Z deshacer">${ICO.borrar}</button>
            </div>
            <div class="ar-ind-panel ${openNotes.includes(i) ? 'open' : ''}" id="ar-ind-panel-${i}">
              <textarea class="ar-ind-text" data-kind="indicacion" data-i="${i}" placeholder="INDICACIÓN · EJ: 1 TAB VO C/8H POR 5 DÍAS">${escapeHtml(it.indicacion || '')}</textarea>
            </div>
          </div>
        `;
      }).join('');

      if (scrollBox) scrollBox.scrollTop = prevScroll;
      if (sb) sb.textContent = App.State.textoResumenEstado();
      App.UI.actualizarVisual();
      App.UI.enlazarEventosLista();
    },

    enlazarEventosLista() {
      document.querySelectorAll('#ar-lista span[id^="ar-ico-"]').forEach(ico => {
        ico.addEventListener('mousedown', e => {
          if (e.button === 0) e.preventDefault();
        });

        ico.addEventListener('contextmenu', e => {
          e.preventDefault();
          e.stopPropagation();
          if (App.UI.bloqueadoPorInyeccion()) return;
          const i = +ico.dataset.i;
          const items = App.State.getItems();
          if (!items[i]) return;
          items[i].omitido = !items[i].omitido;
          App.State.autoGuardar(items, null, items[i].omitido ? 'Fila omitida' : 'Fila reactivada');
          App.UI.playSound('pop');
          App.UI.renderLista();
          App.UI.actualizarBotonInicioSegunSGSS(items);
        });

        ico.addEventListener('click', e => {
          e.stopPropagation();
          if (document.activeElement && isEditableElement(document.activeElement)) {
            document.activeElement.blur();
          }

          const i = +ico.dataset.i;

          if (e.shiftKey) {
            const anchor = selectionAnchorIdx >= 0 ? selectionAnchorIdx : i;
            const desde = Math.min(anchor, i);
            const hasta = Math.max(anchor, i);
            selectedRowIndices = new Set();
            for (let k = desde; k <= hasta; k++) selectedRowIndices.add(k);
            selectionAnchorIdx = anchor;
          } else if (e.ctrlKey || e.metaKey) {
            if (selectedRowIndices.has(i)) {
              selectedRowIndices.delete(i);
            } else {
              selectedRowIndices.add(i);
              selectionAnchorIdx = i;
            }
          } else {
            const eraUnica = selectedRowIndices.size === 1 && selectedRowIndices.has(i);
            selectedRowIndices = new Set();
            if (!eraUnica) {
              selectedRowIndices.add(i);
              selectionAnchorIdx = i;
            } else {
              selectionAnchorIdx = -1;
            }
          }

          if (!App.State.getActivo()) App.UI.actualizarVisual();
          App.UI.playSound('pop');
          const sb = document.getElementById('ar-status-text');
          if (sb) sb.textContent = App.State.textoResumenEstado();
        });
      });

      document.querySelectorAll('#ar-lista .ar-item').forEach(rowEl => {
        rowEl.addEventListener('mousedown', e => {
          if (e.button !== 0) return;
          if (e.target.closest('span[id^="ar-ico-"]') || e.target.closest('.ar-del-row') || e.target.closest('.ar-btn-nota')) {
            return;
          }
          const idx = +rowEl.dataset.i;
          if (isEditableElement(e.target)) return;

          if (e.shiftKey) {
            e.preventDefault();
            const anchor = selectionAnchorIdx >= 0 ? selectionAnchorIdx : idx;
            const desde = Math.min(anchor, idx);
            const hasta = Math.max(anchor, idx);
            for (let k = desde; k <= hasta; k++) selectedRowIndices.add(k);
            selectionAnchorIdx = idx;
          } else {
            if (selectedRowIndices.has(idx)) selectedRowIndices.delete(idx);
            else { selectedRowIndices.add(idx); selectionAnchorIdx = idx; }
          }
          if (!App.State.getActivo()) App.UI.actualizarVisual();
          App.UI.playSound('pop');
          const sb = document.getElementById('ar-status-text');
          if (sb) sb.textContent = App.State.textoResumenEstado();
        });
      });

      document.querySelectorAll('#ar-lista input, #ar-lista textarea').forEach(inp => {
        const kind = inp.dataset.kind;

        if (kind === 'indicacion') {
          const ajustarAltura = el => {
            if (!el) return;
            el.style.setProperty('height', '28px', 'important');
            if (el.scrollHeight > 30) {
              const nuevoAlto = Math.min(180, el.scrollHeight);
              el.style.setProperty('height', nuevoAlto + 'px', 'important');
            }
          };
          requestAnimationFrame(() => ajustarAltura(inp));
          inp.addEventListener('input', e => ajustarAltura(e.target));
        }

        if (kind === 'codigo') {
          inp.addEventListener('input', () => {
            delete inp.dataset.selectedSap;
            const val = inp.value.replace(/^⚠️\s*/, '').trim();
            if (acDebounceTimer) clearTimeout(acDebounceTimer);
            if (val.length >= 2) {
              const tt = document.getElementById('ar-global-tooltip');
              if (tt) tt.style.display = 'none';
              acDebounceTimer = setTimeout(() => App.UI.showAutocomplete(inp, val), 55);
            } else {
              App.UI.hideAutocomplete();
            }
          });

          inp.addEventListener('contextmenu', e => {
            if (App.UI.bloqueadoPorInyeccion()) return;
            const item = App.State.getItems()[+inp.dataset.i];
            const cod = normalizarSap(item?.codigo || '');
            if (!cod || cod === 'NO_PETITORIO' || cod.length < 7) return;

            if (e.ctrlKey) {
              e.preventDefault();
              const tt = document.getElementById('ar-global-tooltip');
              if (tt) tt.style.display = 'none';
              const med = App.Dict.obtenerInfo(cod);
              App.UI.abrirDialogoInline({
                titulo: `Personalizar ${cod}`,
                mensaje: 'Solo cambia el nombre visible en este navegador sin alterar el código SAP. Déjalo vacío para restaurar el nombre oficial.',
                conInput: true,
                valorInicial: med.conocido ? med.display : '',
                textoOk: 'Guardar',
                onConfirm: (nuevo) => {
                  App.Dict.guardarCustom(cod, nuevo);
                  App.UI.playSound('pop');
                  App.UI.renderLista();
                  App.UI.notificarEstadoTemporal(nuevo && nuevo.trim() ? '✏️ Nombre local actualizado' : '↩ Nombre oficial restaurado');
                }
              });
              return;
            }

            if (App.State.getActivo()) return;
            const hermanos = App.Dict.obtenerHermanos(cod);
            if (hermanos.length > 1) {
              e.preventDefault();
              const tt = document.getElementById('ar-global-tooltip');
              if (tt) tt.style.display = 'none';
              App.UI.abrirSelectorHermanos(inp, cod);
            }
          });

          inp.addEventListener('keydown', e => {
            if (acMenuEl && acMenuEl.style.display === 'block' && acGroups.length > 0) {
              const gActual = acGroups[acSelectedGroup];

              if (e.key === 'ArrowDown') {
                e.preventDefault();
                acSelectedGroup = (acSelectedGroup + 1) % acGroups.length;
                acSelectedVariant = 0;
                App.UI.renderAutocompleteItems();
                const chosen = App.UI.getSelectedAutocompleteItem();
                if (chosen) {
                  inp.value = chosen.DISPLAY;
                  inp.dataset.selectedSap = chosen.SAP;
                }
                const activeEl = acMenuEl.querySelector('.ar-ac-item.is-active, .ar-ac-family.is-active');
                if (activeEl) activeEl.scrollIntoView({ block: 'nearest' });
                return;
              }
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                acSelectedGroup = (acSelectedGroup - 1 + acGroups.length) % acGroups.length;
                acSelectedVariant = 0;
                App.UI.renderAutocompleteItems();
                const chosen = App.UI.getSelectedAutocompleteItem();
                if (chosen) {
                  inp.value = chosen.DISPLAY;
                  inp.dataset.selectedSap = chosen.SAP;
                }
                const activeEl = acMenuEl.querySelector('.ar-ac-item.is-active, .ar-ac-family.is-active');
                if (activeEl) activeEl.scrollIntoView({ block: 'nearest' });
                return;
              }
              if (gActual && gActual.tipo === 'FAMILY' && gActual.variants.length > 1) {
                if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  acSelectedVariant = (acSelectedVariant + 1) % gActual.variants.length;
                  App.UI.renderAutocompleteItems();
                  const chosen = App.UI.getSelectedAutocompleteItem();
                  if (chosen) {
                    inp.value = chosen.DISPLAY;
                    inp.dataset.selectedSap = chosen.SAP;
                  }
                  const activeChip = acMenuEl.querySelector('.ar-ac-chip.is-active');
                  if (activeChip) activeChip.scrollIntoView({ block: 'nearest' });
                  return;
                }
                if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  acSelectedVariant = (acSelectedVariant - 1 + gActual.variants.length) % gActual.variants.length;
                  App.UI.renderAutocompleteItems();
                  const chosen = App.UI.getSelectedAutocompleteItem();
                  if (chosen) {
                    inp.value = chosen.DISPLAY;
                    inp.dataset.selectedSap = chosen.SAP;
                  }
                  const activeChip = acMenuEl.querySelector('.ar-ac-chip.is-active');
                  if (activeChip) activeChip.scrollIntoView({ block: 'nearest' });
                  return;
                }
              }
              if (e.key === 'Enter' || e.key === 'Tab') {
                e.preventDefault();
                e.stopPropagation();
                App.UI.selectAutocompleteVariant(acSelectedGroup, acSelectedVariant, true);
                if (e.key === 'Enter' && (e.shiftKey || e.ctrlKey || e.metaKey)) {
                  document.getElementById('ar-btn-add-row')?.click();
                }
                return;
              }
              if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                delete inp.dataset.selectedSap;
                const origItem = App.State.getItems()[+inp.dataset.i];
                if (origItem) inp.value = App.Dict.formatearCelda(origItem);
                App.UI.hideAutocomplete();
                return;
              }
            }

            if (e.key === 'Enter') {
              e.preventDefault();
              e.stopPropagation();
              inp.dispatchEvent(new Event('change'));
              if (e.shiftKey || e.ctrlKey || e.metaKey) {
                document.getElementById('ar-btn-add-row')?.click();
                return;
              }
              const nextCod = document.querySelector(`#ar-lista .ar-item[data-i="${+inp.dataset.i + 1}"] .ar-cod`);
              if (nextCod) {
                nextCod.focus();
                nextCod.select();
              } else {
                document.getElementById('ar-btn-add-row')?.click();
              }
            }
          });
        } else if (inp.tagName === 'INPUT') {
          inp.addEventListener('keydown', e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.stopPropagation();
              inp.dispatchEvent(new Event('change'));
              if (e.shiftKey || e.ctrlKey || e.metaKey) {
                document.getElementById('ar-btn-add-row')?.click();
                return;
              }
              const nextCod = document.querySelector(`#ar-lista .ar-item[data-i="${+inp.dataset.i + 1}"] .ar-cod`);
              if (nextCod) {
                nextCod.focus();
                nextCod.select();
              } else {
                document.getElementById('ar-btn-add-row')?.click();
              }
            }
          });
        }

        inp.addEventListener('change', () => {
          if (inp.dataset.ignoreChange === '1') return;
          if (App.UI.bloqueadoPorInyeccion()) {
            App.UI.renderLista();
            return;
          }

          const items = App.State.getItems();
          const i = +inp.dataset.i;
          if (!items[i]) return;

          if (kind === 'codigo') {
            App.UI.hideAutocomplete();
            if (inp.dataset.selectedSap) {
              if (items[i].wandQuery) saveWandCorrection(items[i].wandQuery, inp.dataset.selectedSap);
              items[i].codigo = inp.dataset.selectedSap;
              items[i].omitido = false;
              items[i].nombreSugerido = '';
              items[i].ambiguo = false;
              delete inp.dataset.selectedSap;
            } else {
              const rawVal = inp.value.replace(/^⚠️\s*/, '').trim();
              if (!rawVal) {
                items[i].codigo = '';
                items[i].nombreSugerido = '';
                items[i].ambiguo = false;
              } else {
                const resuelto = resolverCodigoSAP(rawVal);
                if (resuelto && resuelto !== 'NO_PETITORIO' && items[i].wandQuery) {
                  saveWandCorrection(items[i].wandQuery, resuelto);
                }
                items[i].codigo = resuelto;
                items[i].ambiguo = false;
                if (resuelto !== 'NO_PETITORIO') {
                  items[i].omitido = false;
                  items[i].nombreSugerido = '';
                } else {
                  items[i].nombreSugerido = rawVal.toUpperCase();
                  items[i].omitido = true;
                }
              }
            }
          } else if (kind === 'indicacion') {
            items[i].indicacion = inp.value
              .replace(/[\r\n\t]+/g, ' ')
              .replace(/\s{2,}/g, ' ')
              .trim();
          } else {
            items[i][kind] = inp.value.toUpperCase().trim();
          }

          const skipRender = inp.dataset.skipRender === '1';
          delete inp.dataset.skipRender;
          App.State.autoGuardar(items, null, `Edición de ${kind}`);
          if (!skipRender) {
            App.UI.renderLista();
            App.UI.actualizarBotonInicioSegunSGSS(items);
          }
        });

        if (inp.tagName === 'INPUT' && (kind === 'cantidad' || kind === 'dias')) {
          inp.addEventListener('wheel', e => {
            e.preventDefault();
            if (App.UI.bloqueadoPorInyeccion()) return;
            const actual = parseFloat((inp.value || '0').replace(',', '.')) || 0;
            inp.value = String(Math.max(1, actual + (e.deltaY < 0 ? 1 : -1)));
            inp.dispatchEvent(new Event('change'));
          }, { passive: false });
        }
      });

      document.querySelectorAll('#ar-lista .ar-del-row').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          if (App.UI.bloqueadoPorInyeccion()) return;
          const items = App.State.getItems();
          if (items.length <= 1) {
            App.UI.playSound('error');
            App.UI.notificarEstadoTemporal('⚠️ Mínimo 1 fila en la lista');
            return;
          }
          const idx = +btn.dataset.i;
          items.splice(idx, 1);
          App.State.autoGuardar(items, null, 'Fila eliminada');
          App.State.setOpenNotes(
            App.State.getOpenNotes().filter(n => n !== idx).map(n => (n > idx ? n - 1 : n))
          );
          const nextSel = new Set();
          selectedRowIndices.forEach(s => {
            if (s < idx) nextSel.add(s);
            else if (s > idx) nextSel.add(s - 1);
          });
          selectedRowIndices = nextSel;
          clampSelection(items.length);
          App.UI.playSound('pop');
          App.UI.renderLista();
          App.UI.actualizarBotonInicioSegunSGSS(items);
          App.UI.notificarEstadoTemporal('Fila borrada · Ctrl+Z deshacer');
        });
      });

      document.querySelectorAll('#ar-lista .ar-btn-nota').forEach(btn => {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          const i = +btn.dataset.i;
          const items = App.State.getItems();
          let openNotes = App.State.getOpenNotes();
          if (e.shiftKey) {
            App.State.setOpenNotes(openNotes.length < items.length ? items.map((_, idx) => idx) : []);
            App.UI.playSound('pop');
            App.UI.renderLista();
            return;
          }
          const panelEl = document.getElementById(`ar-ind-panel-${i}`);
          if (!panelEl) return;
          const isOpen = panelEl.classList.toggle('open');
          btn.classList.toggle('active', isOpen);
          if (isOpen) {
            if (!openNotes.includes(i)) openNotes.push(i);
            const ta = panelEl.querySelector('.ar-ind-text');
            if (ta) {
              requestAnimationFrame(() => {
                ta.style.setProperty('height', '28px', 'important');
                if (ta.scrollHeight > 30) {
                  const nuevoAlto = Math.min(180, ta.scrollHeight);
                  ta.style.setProperty('height', nuevoAlto + 'px', 'important');
                }
              });
            }
          } else {
            openNotes = openNotes.filter(n => n !== i);
          }
          App.State.setOpenNotes(openNotes);
          App.UI.playSound('pop');
        });
      });

      const tt = document.getElementById('ar-global-tooltip');
      document.querySelectorAll('#ar-lista .ar-cod').forEach(el => {
        const mostrarTooltip = targetEl => {
          if (acMenuEl && acMenuEl.style.display === 'block') return;
          const item = App.State.getItems()[+targetEl.dataset.i];
          if (!item || (!item.codigo && !item.nombreSugerido)) return;
          const med = App.Dict.obtenerInfo(item.codigo, item.nombreSugerido);
          const icoPreview = renderIconoOficial(med.icono, 15);
          const normSap = normalizarSap(item.codigo);
          const enSGSSNow = Boolean(normSap && !item.omitido && App.Engine.obtenerCodigosEnSGSS().has(normSap));
          const rsHover = App.State.getRunState();
          const warnHover = (!enSGSSNow && normSap && Array.isArray(rsHover.warnings))
            ? rsHover.warnings.find(w => w.sap === normSap)
            : null;
          const estadoOmitido = item.omitido ? ' <b style="color:#ef4444;">· OMITIDO</b>' : '';
          const avisoErr = warnHover
            ? `<div style="color:#ef4444;font-weight:700;margin-top:2px;">${escapeHtml(App.Engine.clasificarErrorSGSS(warnHover.motivo))}: ${escapeHtml(warnHover.motivo)}</div>`
            : '';
          const avisoSGSS = enSGSSNow
            ? '<div style="color:#10b981;font-weight:700;margin-top:2px;">✓ Ya registrado en esta receta ESSI · se omitirá al iniciar</div>'
            : '';
          const avisoAmb = item.ambiguo
            ? '<div style="color:#f59e0b;font-weight:700;margin-top:2px;">Coincidencia ambigua: verifica la presentación</div>'
            : '';
          const avisoDup = targetEl.dataset.dup === '1'
            ? '<div style="color:#f59e0b;font-weight:700;margin-top:2px;">Insumo duplicado en la lista</div>'
            : '';
          const hermanos = (item.codigo && item.codigo !== 'NO_PETITORIO')
            ? (App.Dict.obtenerHermanos(item.codigo).length > 1
              ? '<div style="opacity:0.75;font-size:10.5px;margin-top:3px;">Clic derecho: presentación · Ctrl+Clic der.: renombrar</div>'
              : '<div style="opacity:0.75;font-size:10.5px;margin-top:3px;">Ctrl+Clic derecho: renombrar etiqueta local</div>')
            : '';
          tt.innerHTML = `${icoPreview} <b>[${escapeHtml(item.codigo || 'SIN CÓDIGO')}]</b> ${escapeHtml(med.texto)}${estadoOmitido}${avisoErr}${avisoAmb}${avisoSGSS}${avisoDup}${hermanos}`;
          tt.style.display = 'block';
          const rect = targetEl.getBoundingClientRect();
          const offsetTop = rect.top - tt.offsetHeight - 5;
          tt.style.top = (offsetTop < 0 ? rect.bottom + 5 : offsetTop) + 'px';
          tt.style.left = Math.max(8, Math.min(rect.left, window.innerWidth - tt.offsetWidth - 8)) + 'px';
        };
        el.addEventListener('mouseenter', e => { tooltipTimer = setTimeout(() => mostrarTooltip(e.target), 220); });
        el.addEventListener('mouseleave', () => { clearTimeout(tooltipTimer); tt.style.display = 'none'; });
        el.addEventListener('focus', () => { clearTimeout(tooltipTimer); el.select(); });
        el.addEventListener('blur', () => {
          tt.style.display = 'none';
          setTimeout(() => {
            delete el.dataset.selectedSap;
            if (acMenuEl && acMenuEl.style.display === 'block' && acActiveInput === el) {
              App.UI.hideAutocomplete();
            }
          }, 150);
        });

      });
    },

    actualizarSmartButton(texto, tipo = 'inicio') {
      const btn = document.getElementById('ar-btn-smart');
      const txt = document.getElementById('ar-smart-text');
      const prog = document.getElementById('ar-smart-prog');
      if (!btn || !txt) return;
      txt.textContent = texto;
      btn.className = `ar-tab-btn ar-smart-btn state-${tipo}`;
      const miniBolt = document.getElementById('ar-mini-bolt');
      if (miniBolt) miniBolt.classList.toggle('is-running', tipo === 'proceso');
      if (prog) {
        if (tipo === 'proceso') {
          const rs = App.State.getRunState();
          const qLen = rs.queue.length;
          const i = rs.stepIdx;
          prog.style.width = `${qLen ? (Math.min(i + 1, qLen) / qLen) * 100 : 0}%`;
        } else if (tipo === 'exito') {
          prog.style.width = '100%';
          setTimeout(() => { if (prog) prog.style.width = '0%'; }, 1200);
        } else {
          prog.style.width = '0%';
        }
      }
    },

    actualizarVisual() {
      if (!uiHydrated) return;
      const items = App.State.getItems();
      const rs = App.State.getRunState();
      const isRunning = rs.status === 'RUNNING';
      const safeStep = isRunning ? Math.max(0, rs.stepIdx) : 0;
      const currentEntry = (isRunning && safeStep < rs.queue.length) ? rs.queue[safeStep] : null;
      const currentSap = currentEntry ? currentEntry.sap : '';
      const completedSaps = new Set(
        isRunning && safeStep > 0 ? rs.queue.slice(0, safeStep).map(q => q.sap) : []
      );
      const enSGSS = (isRunning || ignorarGrillaSGSS) ? new Set() : App.Engine.obtenerCodigosEnSGSS();
      const warnedSaps = new Set(
        Array.isArray(rs.warnings) ? rs.warnings.map(w => normalizarSap(w.sap)).filter(Boolean) : []
      );

      items.forEach((it, i) => {
        const ico = document.getElementById('ar-ico-' + i);
        const row = document.querySelector(`.ar-item[data-i="${i}"]`);
        const normSap = normalizarSap(it.codigo);
        const isCurrent = isRunning && !it.omitido && Boolean(normSap && normSap === currentSap);
        const isSelected = !isRunning && selectedRowIndices.has(i);
        const isDone = isRunning && !it.omitido && Boolean(normSap && completedSaps.has(normSap));
        const isInSGSS = !isRunning && !it.omitido && Boolean(normSap && enSGSS.has(normSap));
        const isError = !isRunning && !it.omitido && !isInSGSS && Boolean(normSap && warnedSaps.has(normSap));
        const baseEmoji = ico?.dataset.emoji || App.Dict.obtenerInfo(it.codigo, it.nombreSugerido).icono;

        if (ico) {
          const markKey = it.omitido ? '⊘' : (isDone ? '✓' : (isCurrent ? '▶' : baseEmoji));
          if (ico.dataset.renderedKey !== markKey) {
            ico.innerHTML = renderIconoOficial(markKey, 16);
            ico.dataset.renderedKey = markKey;
          }
        }
        if (row) {
          row.classList.toggle('is-current', isCurrent);
          row.classList.toggle('is-selected', isSelected);
          row.classList.toggle('is-done', isDone);
          row.classList.toggle('is-in-sgss', isInSGSS);
          row.classList.toggle('is-error', isError);
          row.classList.toggle('is-omitted', Boolean(it.omitido));
          if (isCurrent && isRunning) {
            row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        }
      });
    },

    aplicarMinimizado(panel) {
      if (sessionStorage.getItem(STORAGE.min) === '1') {
        panel.classList.add('ar-minimized');
      } else {
        panel.classList.remove('ar-minimized');
        const savedW = localStorage.getItem(LS.PANEL_WIDTH);
        if (savedW && parseInt(savedW, 10) >= 332) panel.style.width = savedW;
      }
    },

    getPanelCorner() {
      const c = localStorage.getItem('ar_panel_corner_v1') || 'br';
      return ['br', 'bl', 'tr', 'tl'].includes(c) ? c : 'br';
    },

    anclarEnEsquina(panel, cornerOverride = null) {
      if (!panel) return;
      const valid = ['br', 'bl', 'tr', 'tl'];
      const corner = (cornerOverride && valid.includes(cornerOverride)) ? cornerOverride : App.UI.getPanelCorner();
      if (cornerOverride && valid.includes(cornerOverride)) {
        try { localStorage.setItem('ar_panel_corner_v1', corner); } catch {}
      }
      const margin = 16;
      if (!panel.classList.contains('ar-minimized')) {
        const maxW = Math.max(280, Math.min(600, window.innerWidth - margin * 2));
        const curW = parseFloat(panel.style.width || '');
        if (Number.isFinite(curW) && curW > maxW) {
          panel.style.width = `${maxW}px`;
        }
      }
      panel.style.left = corner.endsWith('l') ? `${margin}px` : 'auto';
      panel.style.right = corner.endsWith('r') ? `${margin}px` : 'auto';
      panel.style.top = corner.startsWith('t') ? `${margin}px` : 'auto';
      panel.style.bottom = corner.startsWith('b') ? `${margin}px` : 'auto';
      panel.classList.toggle('ar-anchor-left', corner.endsWith('l'));
    },

    toggleMinimize() {
      const panel = document.getElementById('ar-panel');
      if (!panel) return;
      App.UI.hideAutocomplete();
      clearTimeout(tooltipTimer);
      const tt = document.getElementById('ar-global-tooltip');
      if (tt) tt.style.display = 'none';
      const isMin = sessionStorage.getItem(STORAGE.min) === '1';
      if (isMin) {
        sessionStorage.setItem(STORAGE.min, '0');
        App.UI.playSound('pop');
        App.UI.anclarEnEsquina(panel);
        App.UI.aplicarMinimizado(panel);
      } else {
        ['ar-wand-modal', 'ar-help-overlay', 'ar-dialog-modal', 'ar-menu-modal', 'ar-audit-modal'].forEach(id => {
          const m = document.getElementById(id);
          if (m) m.style.display = 'none';
        });
        App.UI.setModalOpenState(false);
        sessionStorage.setItem(STORAGE.min, '1');
        App.UI.anclarEnEsquina(panel);
        App.UI.aplicarMinimizado(panel);
      }
    },

    toggleSpeed() {
      const modes = ['audit', 'std', 'turbo'];
      const next = modes[(modes.indexOf(App.State.getSpeedMode()) + 1) % modes.length];
      if (!App.State.setSpeedMode(next)) return;
      App.UI.sincronizarMenuAcciones();
      App.UI.playSound(next);
      App.UI.notificarEstadoTemporal(`[ ${SPEEDS[next].badge} ]`);
    },

    actualizarEditor() {
      const ed = document.getElementById('ar-editor-container');
      if (ed) ed.style.display = sessionStorage.getItem(STORAGE.editor) === '1' ? 'block' : 'none';
      App.UI.anclarEnEsquina(document.getElementById('ar-panel'));
    },

    renderSwitchIndicaciones() {
      const usa = App.State.getUsaInd();
      const chk = document.getElementById('ar-chk-indicaciones');
      const btnModo = document.getElementById('ar-btn-modo-ind');
      if (chk) chk.checked = usa;
      if (btnModo) {
        btnModo.disabled = !usa;
        const modo = App.State.getModoInd();
        btnModo.textContent = modo === 'RP' ? '[ RP ]' : '[ Detalle ]';
        btnModo.className = usa ? `ar-tab-btn active ${modo === 'RP' ? 'modo-rp' : 'modo-detalle'}` : 'ar-tab-btn';
      }
    },

    mostrarModalAuditoria(resultado) {
      const panel = document.getElementById('ar-panel');
      const modal = document.getElementById('ar-audit-modal');
      const summaryEl = document.getElementById('ar-audit-summary');
      const listEl = document.getElementById('ar-audit-list');
      const btnRetry = document.getElementById('ar-audit-retry');
      if (!modal || !summaryEl || !listEl) return;

      if (panel && panel.classList.contains('ar-minimized')) {
        sessionStorage.setItem(STORAGE.min, '0');
        App.UI.aplicarMinimizado(panel);
      }

      const total = resultado.enviados.length;
      const ok = resultado.inyectados.length;
      const miss = resultado.faltantes.length;
      if (miss === 0) {
        App.UI.notificarEstadoTemporal(`✓ Todos en ESSI · ${ok}/${total}`);
        return;
      }
      const yaEstaban = resultado.yaEnSGSSCount || 0;
      const notaPrevios = yaEstaban > 0
        ? `<span style="opacity:0.85;">⏭️ Ya en ESSI: ${yaEstaban}</span>`
        : '';
      const notaGrilla = resultado.enSGSSCount === 0
        ? '<div style="width:100%;font-size:10px;opacity:0.75;font-weight:500;">No se detectaron códigos en la receta actual de ESSI.</div>'
        : '';

      summaryEl.innerHTML = `
        <span class="ar-audit-ok">✓ En ESSI: ${ok}/${total}</span>
        <span class="ar-audit-miss">✕ Faltantes: ${miss}</span>
        ${notaPrevios}
        ${notaGrilla}
      `;

      if (miss === 0) {
        listEl.innerHTML = `<div style="padding:10px;text-align:center;color:#10b981;font-weight:700;">✅ Todos los medicamentos activos están presentes en ESSI.</div>`;
        if (btnRetry) btnRetry.style.display = 'none';
      } else {
        if (btnRetry) btnRetry.style.display = 'inline-flex';
        listEl.innerHTML = resultado.faltantes.map(f => {
          const info = App.Dict.obtenerInfo(f.sap);
          const icoHtml = renderIconoOficial(info.icono, 15);
          const motivoHtml = f.motivo ? `<div class="ar-audit-reason">ESSI: ${escapeHtml(f.motivo)}</div>` : '';
          return `
            <div class="ar-audit-row">
              <div class="ar-audit-row-top">
                <span>${icoHtml}</span>
                <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${escapeHtml(f.display)}">${escapeHtml(f.display)}</span>
                <span class="ar-mono" style="opacity:0.8;">${escapeHtml(f.sap)}</span>
              </div>
              <div style="font-size:10px;opacity:0.78;margin-top:2px;">Cant: <b>${escapeHtml(f.cantidad)}</b> · Días: <b>${escapeHtml(f.dias)}</b></div>
              ${motivoHtml}
            </div>
          `;
        }).join('');
      }

      App.UI.setModalOpenState(true);
      modal.style.display = 'flex';
    },

    inyectarPanel() {
      if (document.getElementById('ar-panel')) return;
      App.UI.aplicarSkinCSS();
      App.UI.initAutocompleteDropdown();

      if (!document.getElementById('ar-global-tooltip')) {
        const tt = document.createElement('div');
        tt.id = 'ar-global-tooltip';
        document.body.appendChild(tt);
      }

      const panel = document.createElement('div');
      panel.id = 'ar-panel';

      panel.innerHTML = `
        <div id="ar-full-content" style="height:100%; display:flex; flex-direction:column;">
          <div id="ar-header">
            <div style="display:flex;align-items:center;gap:6px;">
              <span id="ar-speed-btn" style="display:inline-flex;align-items:center;font-size:15px;cursor:pointer;" title="Doble clic: cambiar velocidad · Lento, Estándar, Turbo">${ICO.rayo}</span>
              <span>AUTO-RECETA</span>
            </div>
            <span class="ar-drag-grip" title="Arrastrar ventana">⋮⋮</span>
            <div style="display:flex;gap:4px;">
              <button type="button" id="ar-btn-menu" class="ar-tab-btn" style="padding:2px 6px;font-size:13px;display:inline-flex;align-items:center;" title="Menú: paquetes, Re-recetar, respaldo y ayuda">${ICO.menu}</button>
              <button type="button" id="ar-btn-min-header" class="ar-tab-btn" style="padding:2px 7px;font-size:13px;font-weight:bold;" title="Minimizar panel · Alt+Q">—</button>
            </div>
          </div>
          <div style="padding:0 4px 4px; flex-grow:1; display:flex; flex-direction:column;">
            <div id="ar-tabs-container"></div>
            <div id="ar-editor-container">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:7px;">
                <div style="display:flex; align-items:center; gap:5px;">
                  <label class="ar-checkbox-label"><input type="checkbox" id="ar-chk-indicaciones" class="ar-checkbox-native"> Ind:</label>
                  <button type="button" id="ar-btn-modo-ind" class="ar-tab-btn" style="font-weight:700; padding:2px 7px;" title="Alternar entre colocar RP o la posología detallada"></button>
                </div>
                <div style="display:flex; gap:5px; align-items:center;">
                  <button type="button" id="ar-btn-to-temp" class="ar-tab-btn" style="padding:2px 8px;display:inline-flex;align-items:center;gap:4px;" title="Copiar a Borrador sin alterar el paquete original">${SVG_SEND_TEMP} ${ICO.rayo}</button>
                  <button type="button" id="ar-btn-clear-temp" class="ar-tab-btn" style="padding:2px 7px;display:none;align-items:center;justify-content:center;" title="Vaciar Borrador · Ctrl+Z deshacer">${ICO.escoba}</button>
                </div>
              </div>
              <div id="ar-lista-scroll">
                <div class="ar-grid-header">
                   <span id="ar-grid-hdr-ico" style="cursor:pointer;" title="Clic: seleccionar o deseleccionar todas las filas">${renderIconoOficial('💊', 15)}</span>
                   <span id="ar-col-mode-toggle" title="Clic para alternar entre Nombre y Código SAP">ABC NOMBRE ⇄</span>
                   <span>CANT</span><span>DÍAS</span><span id="ar-grid-hdr-ind" title="Indicaciones">${ICO.ind}</span><span></span>
                </div>
                <div id="ar-lista"></div>
              </div>
              <button type="button" id="ar-btn-add-row" class="ar-tab-btn" style="width:100%;padding:4px 0;font-weight:700;" title="Añadir fila vacía · Shift+Enter">+ Añadir fila</button>
            </div>
            <div style="display:flex; gap:5px; margin-bottom:5px;">
              <button type="button" id="ar-btn-smart" class="ar-tab-btn ar-smart-btn state-inicio">
                <div id="ar-smart-prog"></div><span id="ar-smart-text">▶ Cargar ${App.State.contarActivos()} medicamento${App.State.contarActivos() === 1 ? '' : 's'}</span>
              </button>
              <button type="button" id="ar-btn-reset" class="ar-tab-btn" title="Reiniciar marcas para volver a cargar toda la lista" style="padding:4px 12px;font-size:15px;font-weight:bold;">↺</button>
            </div>
            <div id="ar-status-bar" style="margin-top:auto;">
              <span id="ar-status-text" aria-live="polite" style="cursor:pointer;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="Clic para verificar faltantes contra la receta en ESSI">Cargando...</span>
            </div>
          </div>
        </div>
        <div id="ar-mini" title="Clic: abrir panel\nCtrl+Clic: cargar receta directo\nAlt+Q: mostrar u ocultar" style="display:none; align-items:center; justify-content:center; height:100%; width:100%;">
          <div id="ar-mini-bolt" style="width:50px; height:50px;"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2.3"><path d="M13 2L4 14h6l-1 8 9-12h-6z"/></svg></div>
        </div>

        <div id="ar-wand-modal" class="ar-modal-overlay">
          <div class="ar-modal-box">
             <h4 style="border-bottom:none; margin-bottom:8px; display:flex; align-items:center; gap:6px;"><span id="ar-wand-title-ico">${ICO.magia}</span> PEGAR RECETA O INDICACIONES</h4>
             <textarea id="ar-wand-text" placeholder="Pega aquí indicaciones libres o líneas estructuradas:\n\nEjemplo libre:\nCEFTRIAXONA 1G EV C/12H POR 5 DÍAS\nPARACETAMOL 500MG 1 TAB VO C/8H POR 3 DÍAS"></textarea>
             <div style="display:flex; justify-content:flex-end; gap:6px; flex-wrap:wrap;">
                <button type="button" id="ar-wand-cancel" class="ar-tab-btn" style="padding:5px 10px;">Cancelar</button>
                <button type="button" id="ar-wand-append" class="ar-tab-btn" style="padding:5px 10px;" title="Agregar estos ítems al final del paquete actual">+ Añadir a actual</button>
                <button type="button" id="ar-wand-ok" class="ar-tab-btn active" style="padding:5px 11px; font-weight:700;">Cargar en ${ICO.rayo} BORRADOR</button>
             </div>
          </div>
        </div>

        <div id="ar-dialog-modal" class="ar-modal-overlay">
          <div class="ar-modal-box">
            <h4 id="ar-dialog-title">Confirmar</h4>
            <div id="ar-dialog-msg" style="margin-bottom:8px; line-height:1.4; opacity:0.9;"></div>
            <input type="text" id="ar-dialog-input" autocomplete="off" style="display:none;" />
            <textarea id="ar-dialog-textarea" style="display:none;"></textarea>
            <div style="display:flex; justify-content:flex-end; gap:6px;">
              <button type="button" id="ar-dialog-cancel" class="ar-tab-btn" style="padding:5px 11px;">Cancelar</button>
              <button type="button" id="ar-dialog-ok" class="ar-tab-btn active" style="padding:5px 12px; font-weight:700;">Aceptar</button>
            </div>
          </div>
        </div>

        <div id="ar-help-overlay" class="ar-modal-overlay">
          <div class="ar-modal-box">
            <div style="display:flex; justify-content:space-between; align-items:center;">
               <h4>GUÍA RÁPIDA Y ATAJOS</h4>
               <button type="button" id="ar-btn-close-help" class="ar-tab-btn" style="font-weight:bold; margin-top:-8px; padding:2px 7px!important;">×</button>
            </div>
            <div class="ar-help-section">
              <b>1. Buscador y pestañas</b>
              <ul class="ar-help-list">
                <li>Busca por nombre, código SAP o término habitual como <code>hipersodio</code>, <code>kalium</code>, <code>dextrosa 5% 100cc</code> o <code>vicryl 3/0</code>, con resaltado Tall Man en pares LASA.</li>
                <li>Las presentaciones de una misma familia se agrupan en <b>chips</b> navegables con clic o <code>↑↓</code>, <code>←→</code> y <code>Enter</code>.</li>
                <li><b>1 clic en BORRADOR:</b> abre la lista directo. En paquetes guardados, <b>doble clic</b> muestra u oculta la lista y <b>clic derecho</b> permite renombrar el paquete.</li>
                <li><b>Clic derecho en un fármaco:</b> cambia de presentación. <b>Ctrl + Clic derecho:</b> personaliza su etiqueta local; déjalo vacío para restaurar el nombre oficial.</li>
              </ul>
            </div>
            <div class="ar-help-section">
              <b>2. Selección, omisión y carga</b>
              <ul class="ar-help-list">
                <li><b>Selección en el icono:</b> <code>Clic</code> marca una fila, <code>Ctrl + Clic</code> suma o quita filas, <code>Shift + Clic</code> marca un rango y clic en el icono superior marca todas.</li>
                <li><b>Clic derecho en el icono:</b> omite o reactiva ese medicamento con <code>⊘</code>. El botón <code>↺</code> reinicia las marcas de la corrida.</li>
                <li><b>Copiar y mover filas:</b> selecciona iconos, pulsa <code>Ctrl + C</code>, cambia de paquete y pulsa <code>Ctrl + V</code>, o <code>Supr</code> para borrar.</li>
                <li><b>Carga diferencial:</b> salta los códigos ya presentes en ESSI e ingresa solo los pendientes.</li>
              </ul>
            </div>
            <div class="ar-help-section">
              <b>3. Atajos y menú</b>
              <ul class="ar-help-list">
                <li><code>Esc</code> detiene la carga o cierra ventanas. <code>Alt + Q</code> minimiza o despliega el panel. <code>Shift + Enter</code> añade una nueva fila vacía.</li>
                <li><code>Ctrl + Z</code> y <code>Ctrl + Y</code> deshacen o rehacen cambios con la lista abierta fuera de campos de texto.</li>
                <li><b>Menú:</b> clona la receta visible de ESSI para re-recetar, carga paquetes base, ajusta la velocidad y gestiona respaldos.</li>
                <li><b>Apariencia y sonido:</b> se ajustan desde el icono de ESSI Tools en la barra del navegador.</li>
              </ul>
            </div>
            <div class="ar-modal-footer" style="text-align:center;">
              <span>ESSI Tools · Auto-Receta v${APP_VERSION} · by <a href="#" id="ar-author-link" style="color:inherit;font-weight:700;text-decoration:underline;">Stanyyer Garcia</a></span>
            </div>
          </div>
        </div>

        <div id="ar-menu-modal" class="ar-modal-overlay" role="dialog" aria-label="Menú Auto-Receta">
          <div class="ar-modal-box" style="max-width:308px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
              <h4 style="display:flex;align-items:center;gap:6px;border-bottom:none;margin:0;"><span id="ar-menu-title-ico">${ICO.menu}</span> MENÚ</h4>
              <button type="button" id="ar-menu-close-x" class="ar-tab-btn" aria-label="Cerrar menú" style="font-weight:bold; padding:2px 7px!important;">×</button>
            </div>

            <div class="ar-menu-sec">
              <div class="ar-menu-lbl"><span>Paquete actual</span><span id="ar-menu-pack-name" style="opacity:0.95;font-weight:800;"></span></div>
              <div class="ar-menu-row" style="margin-bottom:4px;">
                <button type="button" id="ar-menu-clone" class="ar-tab-btn ar-menu-btn">${ICO.clonar} Guardar como nuevo</button>
              </div>
              <div class="ar-menu-row" style="margin-bottom:4px;">
                <button type="button" id="ar-menu-represcribe" class="ar-tab-btn ar-menu-btn" title="Clonar medicamentos visibles en ESSI hacia BORRADOR">${ICO.rerecetar} Re-recetar desde ESSI</button>
              </div>
              <div class="ar-menu-row" style="margin-bottom:4px;">
                <button type="button" id="ar-menu-load-defaults" class="ar-tab-btn ar-menu-btn" title="Agregar paquetes base sin borrar los tuyos">${ICO.paquetes} ¿Deseas cargar paquetes base?</button>
              </div>
              <div class="ar-menu-row">
                <button type="button" id="ar-menu-clear" class="ar-tab-btn ar-menu-btn" title="Dejar una sola fila vacía">${ICO.escoba} Vaciar lista</button>
                <button type="button" id="ar-menu-delete" class="ar-tab-btn ar-menu-btn is-danger" title="Eliminar este paquete">${ICO.basura} Eliminar paquete</button>
              </div>
            </div>

            <div class="ar-menu-sec">
              <div class="ar-menu-lbl"><span>Compartir paquetes</span></div>
              <div class="ar-menu-row">
                <button type="button" id="ar-menu-copy-packs" class="ar-tab-btn ar-menu-btn">${ICO.copiar} Copiar paquetes</button>
                <button type="button" id="ar-menu-paste-packs" class="ar-tab-btn ar-menu-btn">${ICO.pegar} Pegar paquetes</button>
              </div>
            </div>

            <div class="ar-menu-sec">
              <div class="ar-menu-lbl"><span>Velocidad de carga</span></div>
              <div class="ar-menu-seg cols-3" style="margin-bottom:0;">
                <button type="button" class="ar-tab-btn" data-set-speed="audit">${ICO.pausado} Lento</button>
                <button type="button" class="ar-tab-btn" data-set-speed="std">${ICO.estandar} Estándar</button>
                <button type="button" class="ar-tab-btn" data-set-speed="turbo">${ICO.turbo} Turbo</button>
              </div>
            </div>

            <div class="ar-menu-sec">
              <div class="ar-menu-lbl"><span>Soporte</span></div>
              <div class="ar-menu-row">
                <button type="button" id="ar-menu-help" class="ar-tab-btn ar-menu-btn">${ICO.manual} Manual</button>
                <button type="button" id="ar-menu-telemetry" class="ar-tab-btn ar-menu-btn">${ICO.bug} Diagnóstico</button>
                <button type="button" id="ar-menu-factory-reset" class="ar-tab-btn ar-menu-btn is-danger">${ICO.fabrica} Restaurar</button>
              </div>
            </div>

            <div class="ar-menu-credits">
              Temas, iconos y sonido en el icono de ESSI Tools · v${APP_VERSION}
            </div>
          </div>
        </div>

        <div id="ar-audit-modal" class="ar-modal-overlay">
          <div class="ar-modal-box">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <h4 style="display:flex;align-items:center;gap:6px;border-bottom:none;margin-bottom:6px;">${renderIconoOficial('⚠️', 15)} FALTANTES EN ESSI</h4>
              <button type="button" id="ar-audit-close-x" class="ar-tab-btn" style="font-weight:bold; margin-top:-6px; padding:2px 7px!important;">×</button>
            </div>
            <div id="ar-audit-summary" class="ar-audit-summary"></div>
            <div id="ar-audit-list" class="ar-audit-list"></div>
            <div style="display:flex; justify-content:flex-end;">
              <button type="button" id="ar-audit-retry" class="ar-tab-btn active" style="width:100%;padding:6px 10px; font-weight:700; justify-content:center;" title="Preparar reintento de faltantes sin modificar tu lista actual">▶ Reintentar faltantes</button>
            </div>
          </div>
        </div>
        <div id="ar-resize-handle" class="ar-resize-handle" title="Arrastra para ajustar el ancho · doble clic restablece" aria-label="Cambiar ancho de ventana">
          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
            <line x1="2" y1="2" x2="10" y2="10" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/>
            <line x1="2" y1="6" x2="6" y2="10" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/>
            <line x1="2" y1="10" x2="2.6" y2="10.6" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/>
          </svg>
        </div>
      `;
      document.body.appendChild(panel);
      App.UI.actualizarIndicadorVelocidad();

      const resizeHandle = document.getElementById('ar-resize-handle');
      if (resizeHandle) {
        resizeHandle.addEventListener('mousedown', e => {
          if (e.button !== 0 || panel.classList.contains('ar-minimized')) return;
          e.preventDefault();
          e.stopPropagation();
          const startX = e.clientX;
          const startW = panel.getBoundingClientRect().width;
          const isLeft = App.UI.getPanelCorner().endsWith('l');
          panel.dataset.resizing = '1';

          const onMove = ev => {
            const delta = isLeft ? (ev.clientX - startX) : (startX - ev.clientX);
            const maxW = Math.max(332, Math.min(600, window.innerWidth - 32));
            const nextW = Math.round(Math.max(332, Math.min(maxW, startW + delta)));
            panel.style.width = `${nextW}px`;
          };
          const onUp = () => {
            document.removeEventListener('mousemove', onMove);
            document.removeEventListener('mouseup', onUp);
            delete panel.dataset.resizing;
            if (panel.style.width) {
              try { localStorage.setItem(LS.PANEL_WIDTH, panel.style.width); } catch {}
            }
            App.UI.anclarEnEsquina(panel);
          };
          document.addEventListener('mousemove', onMove);
          document.addEventListener('mouseup', onUp);
        });
        resizeHandle.addEventListener('dblclick', e => {
          e.preventDefault();
          e.stopPropagation();
          panel.style.width = '342px';
          try { localStorage.setItem(LS.PANEL_WIDTH, '342px'); } catch {}
          App.UI.anclarEnEsquina(panel);
        });
      }
      if (typeof ResizeObserver !== 'undefined') {
        const roPanel = new ResizeObserver(() => {
          if (panel.dataset.dragging === '1' || panel.dataset.resizing === '1') return;
          App.UI.anclarEnEsquina(panel);
        });
        roPanel.observe(panel);
      }

      App.UI.renderHeaderColMode();
      App.UI.renderTabs();
      App.UI.renderSwitchIndicaciones();
      App.UI.renderLista();
      App.UI.actualizarEditor();
      App.UI.aplicarMinimizado(panel);

      document.getElementById('ar-col-mode-toggle').addEventListener('click', App.UI.toggleViewMode);
      document.getElementById('ar-grid-hdr-ico').addEventListener('click', () => {
        if (document.activeElement && isEditableElement(document.activeElement)) {
          document.activeElement.blur();
        }
        App.UI.toggleSeleccionarTodasLasFilas(false);
      });

      let panelInteractedRecently = false;
      document.addEventListener('mousedown', e => {
        panelInteractedRecently = Boolean(panel.contains(e.target));
      }, true);

      document.addEventListener('keydown', e => {
        if (e.repeat) return;
        if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'q') {
          e.preventDefault();
          App.UI.toggleMinimize();
          return;
        }
        if (e.key === 'Escape') {
          if (acMenuEl && acMenuEl.style.display === 'block') {
            if (acActiveInput) delete acActiveInput.dataset.selectedSap;
            App.UI.hideAutocomplete();
            return;
          }
          const modalIds = ['ar-wand-modal', 'ar-help-overlay', 'ar-dialog-modal', 'ar-menu-modal', 'ar-audit-modal'];
          const habiaModalAbierto = modalIds.some(id => {
            const m = document.getElementById(id);
            return m && m.style.display && m.style.display !== 'none';
          });
          if (habiaModalAbierto) {
            modalIds.forEach(id => {
              const m = document.getElementById(id);
              if (m) m.style.display = 'none';
            });
            App.UI.setModalOpenState(false);
            return;
          }
          if (App.State.getActivo()) {
            e.preventDefault();
            App.Engine.detencionEmergencia();
            App.UI.playSound('error');
            App.UI.notificarEstadoTemporal('Carga detenida · Esc');
          } else if (selectedRowIndices.size > 0 && isPanelOpenForShortcuts() && !isEditableElement(document.activeElement)) {
            clearSelection();
            App.UI.actualizarVisual();
            const sb = document.getElementById('ar-status-text');
            if (sb) sb.textContent = App.State.textoResumenEstado();
          }
          return;
        }

        const focusInPanel = panelInteractedRecently || (document.activeElement && panel.contains(document.activeElement));
        const editorVisible = sessionStorage.getItem(STORAGE.editor) === '1';

        // Shift + Enter (o Ctrl + Enter): añadir nueva fila vacía y enfocarla
        if (e.key === 'Enter' && (e.shiftKey || e.ctrlKey || e.metaKey) && !e.altKey) {
          const ae = document.activeElement;
          const inPanel = Boolean(ae && panel.contains(ae));
          const inTextarea = Boolean(ae && ae.tagName === 'TEXTAREA');
          const inHostEditable = Boolean(!inPanel && isEditableElement(ae));
          const anyModal = ['ar-wand-modal', 'ar-help-overlay', 'ar-dialog-modal', 'ar-menu-modal', 'ar-audit-modal'].some(id => {
            const m = document.getElementById(id);
            return m && m.style.display && m.style.display !== 'none';
          });
          if (isPanelOpenForShortcuts() && !anyModal && !inTextarea && !inHostEditable) {
            e.preventDefault();
            if (!editorVisible) {
              sessionStorage.setItem(STORAGE.editor, '1');
              App.UI.actualizarEditor();
            }
            document.getElementById('ar-btn-add-row')?.click();
            return;
          }
        }

        if ((e.key === 'Delete' || e.key === 'Backspace') && !e.ctrlKey && !e.metaKey && !e.altKey) {
          if (focusInPanel && selectedRowIndices.size > 0 && isPanelOpenForShortcuts() && !isEditableElement(document.activeElement) && editorVisible) {
            e.preventDefault();
            if (App.UI.bloqueadoPorInyeccion()) return;
            const items = App.State.getItems();
            const count = selectedRowIndices.size;
            const restantes = items.filter((_, idx) => !selectedRowIndices.has(idx));
            const finalArr = restantes.length > 0 ? restantes : [EMPTY_ROW()];
            App.State.autoGuardar(finalArr, null, `Borrado de ${count} filas`);
            App.State.setOpenNotes([]);
            clearSelection();
            App.State.resetRunState();
            App.UI.playSound('pop');
            App.UI.renderLista();
            App.UI.actualizarBotonInicioSegunSGSS(finalArr);
            App.UI.notificarEstadoTemporal(`${count} eliminadas · Ctrl+Z deshacer`);
            return;
          }
        }

        if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
        if (!focusInPanel || !editorVisible || !isPanelOpenForShortcuts() || isEditableElement(document.activeElement)) return;

        const key = e.key.toLowerCase();
        if (key === 'z') {
          e.preventDefault();
          App.State.undo();
        } else if (key === 'y') {
          e.preventDefault();
          App.State.redo();
        } else if (key === 'a') {
          e.preventDefault();
          App.UI.toggleSeleccionarTodasLasFilas(true);
        } else if (key === 'c') {
          const selTxt = window.getSelection ? window.getSelection().toString().trim() : '';
          if (!selTxt) {
            e.preventDefault();
            App.UI.copiarFilasSeleccionadas();
          }
        } else if (key === 'v') {
          e.preventDefault();
          App.UI.pegarFilasDesdePortapapeles();
        }
      });

      const header = document.getElementById('ar-header');
      let drag = false, oX = 0, oY = 0, oL = 0, oT = 0;
      header.addEventListener('mousedown', e => {
        if (e.target.closest('button, #ar-speed-btn')) return;
        App.UI.hideAutocomplete();
        drag = true; oX = e.clientX; oY = e.clientY;
        panel.dataset.dragging = '1';
        const r = panel.getBoundingClientRect(); oL = r.left; oT = r.top;
        panel.style.bottom = 'auto'; panel.style.right = 'auto';
        panel.style.left = oL + 'px'; panel.style.top = oT + 'px';
        header.style.cursor = 'grabbing'; e.preventDefault();
      });
      document.addEventListener('mousemove', e => {
        if (!drag) return;
        const pad = 8;
        const maxL = Math.max(pad, window.innerWidth - panel.offsetWidth - pad);
        const maxT = Math.max(pad, window.innerHeight - panel.offsetHeight - pad);
        panel.style.left = Math.max(pad, Math.min(oL + (e.clientX - oX), maxL)) + 'px';
        panel.style.top = Math.max(pad, Math.min(oT + (e.clientY - oY), maxT)) + 'px';
      });
      document.addEventListener('mouseup', () => {
        if (!drag) return;
        drag = false;
        delete panel.dataset.dragging;
        header.style.cursor = 'grab';
        const r = panel.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const snapCorner = `${cy < window.innerHeight / 2 ? 't' : 'b'}${cx < window.innerWidth / 2 ? 'l' : 'r'}`;
        App.UI.anclarEnEsquina(panel, snapCorner);
      });

      document.getElementById('ar-speed-btn').addEventListener('dblclick', App.UI.toggleSpeed);

      const menuModal = document.getElementById('ar-menu-modal');
      const abrirMenu = () => {
        App.UI.sincronizarMenuAcciones();
        App.UI.setModalOpenState(true);
        App.UI.playSound('pop');
        menuModal.style.display = 'flex';
      };
      const cerrarMenu = () => {
        menuModal.style.display = 'none';
        App.UI.setModalOpenState(false);
      };

      document.getElementById('ar-btn-menu').addEventListener('click', e => { e.preventDefault(); abrirMenu(); });
      document.getElementById('ar-menu-close-x').addEventListener('click', cerrarMenu);
      menuModal.addEventListener('click', e => { if (e.target === menuModal) cerrarMenu(); });

      // Paquete actual (Duplicar / Eliminar o Vaciar TEMP)
      document.getElementById('ar-menu-clone').addEventListener('click', () => {
        cerrarMenu();
        if (App.UI.bloqueadoPorInyeccion()) return;
        const nA = App.State.getPaqueteActual();
        App.UI.abrirDialogoInline({
          titulo: 'Guardar paquete como nuevo',
          mensaje: 'Nombre para la copia del paquete actual:',
          conInput: true,
          valorInicial: nA === '⚡ TEMP' ? '' : `${nA} 2`,
          placeholder: 'Ej: CIRUGÍA 2',
          textoOk: 'Guardar Copia',
          onConfirm: (nN) => {
            if (nN && nN.trim() && nN.trim().toUpperCase() !== nA) {
              const n = nN.trim().toUpperCase();
              const currentItems = App.State.getItems();
              App.State.setPaqueteActual(n);
              App.State.autoGuardar(currentItems, n, `Clonado a ${n}`);
              App.UI.playSound('pop');
              App.UI.renderTabs();
              App.UI.renderLista();
            }
          }
        });
      });

      document.getElementById('ar-btn-clear-temp').addEventListener('click', () => {
        App.UI.vaciarListaActual();
      });

      document.getElementById('ar-menu-clear').addEventListener('click', () => {
        cerrarMenu();
        App.UI.vaciarListaActual();
      });

      document.getElementById('ar-menu-represcribe').addEventListener('click', () => {
        cerrarMenu();
        if (App.UI.bloqueadoPorInyeccion()) return;
        const clonados = App.Engine.clonarRecetaVisibleSGSS();
        if (!clonados.length) {
          App.UI.playSound('error');
          App.UI.notificarEstadoTemporal('No hay medicamentos visibles en la receta de ESSI');
          return;
        }
        sessionStorage.setItem(STORAGE.temp_origin, 'Receta ESSI');
        App.State.setPaqueteActual('⚡ TEMP');
        App.State.autoGuardar(clonados, '⚡ TEMP', 'Re-recetar desde ESSI');
        try {
          const tsHandoff = Date.now();
          localStorage.setItem(LS.RERECETAR_HANDOFF, JSON.stringify({
            ts: tsHandoff,
            sourceTid: TID,
            origin: 'Receta ESSI',
            items: clonados
          }));
          sessionStorage.setItem('ar_handoff_seen_' + TID, String(tsHandoff));
        } catch (e) {}
        App.State.setOpenNotes([]);
        clearSelection();
        ignorarGrillaSGSS = true;
        sessionStorage.setItem(STORAGE.editor, '1');
        App.State.resetRunState();
        App.UI.actualizarEditor();
        App.UI.renderTabs();
        App.UI.renderLista();
        App.UI.actualizarBotonInicioSegunSGSS(clonados);
        App.UI.playSound('done');
        const esSoloLectura = !esInputRecetaVisible(App.Engine.getCampo('MATCOD'));
        App.UI.notificarEstadoTemporal(
          esSoloLectura
            ? `${clonados.length} clonados a BORRADOR · abre una receta nueva para cargar`
            : `${clonados.length} clonados a BORRADOR`
        );
      });

      document.getElementById('ar-menu-load-defaults').addEventListener('click', () => {
        cerrarMenu();
        App.UI.cargarPaquetesSugeridos();
      });

      document.getElementById('ar-menu-delete').addEventListener('click', () => {
        cerrarMenu();
        App.UI.eliminarPaqueteConfirmado(App.State.getPaqueteActual());
      });

      // Transferir / Respaldo
      document.getElementById('ar-menu-copy-packs').addEventListener('click', () => {
        cerrarMenu();
        App.UI.copiarPaquetesTexto();
      });
      document.getElementById('ar-menu-paste-packs').addEventListener('click', () => {
        cerrarMenu();
        App.UI.importarDatos();
      });

      // Motor
      document.querySelectorAll('#ar-menu-modal [data-set-speed]').forEach(btn => {
        btn.addEventListener('click', () => {
          const spd = btn.dataset.setSpeed;
          if (!App.State.setSpeedMode(spd)) return;
          App.UI.sincronizarMenuAcciones();
          App.UI.playSound(spd);
          App.UI.notificarEstadoTemporal(`[ ${SPEEDS[spd].badge} ]`);
        });
      });

      // Soporte
      const helpOverlay = document.getElementById('ar-help-overlay');
      const authorLink = document.getElementById('ar-author-link');
      if (authorLink) {
        authorLink.addEventListener('click', (e) => {
          e.preventDefault();
          helpOverlay.style.display = 'none';
          App.UI.setModalOpenState(false);
          if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
            chrome.runtime.sendMessage({ type: 'SGSS_OPEN_MANUAL', section: 'about-me' });
          } else {
            window.open('https://stanyyer.github.io/essi-tools/manual.html#about-me', '_blank', 'noopener,noreferrer');
          }
        });
      }
      document.getElementById('ar-menu-help').addEventListener('click', () => {
        cerrarMenu();
        App.UI.playSound('pop');
        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
          chrome.runtime.sendMessage({ type: 'SGSS_OPEN_MANUAL', section: 'auto-receta' }, (res) => {
            if (chrome.runtime.lastError || !res || !res.ok) {
              App.UI.setModalOpenState(true);
              helpOverlay.style.display = 'flex';
            }
          });
          return;
        }
        App.UI.setModalOpenState(true);
        helpOverlay.style.display = 'flex';
      });
      document.getElementById('ar-menu-telemetry').addEventListener('click', () => {
        cerrarMenu();
        App.State.copiarTelemetria();
      });
      document.getElementById('ar-menu-factory-reset').addEventListener('click', () => {
        cerrarMenu();
        App.UI.restaurarDeFabrica();
      });

      document.getElementById('ar-btn-min-header').addEventListener('click', App.UI.toggleMinimize);
      document.getElementById('ar-btn-close-help').addEventListener('click', () => {
        helpOverlay.style.display = 'none';
        App.UI.setModalOpenState(false);
      });
      helpOverlay.addEventListener('click', e => {
        if (e.target === helpOverlay) { helpOverlay.style.display = 'none'; App.UI.setModalOpenState(false); }
      });

      const auditModal = document.getElementById('ar-audit-modal');
      const cerrarAudit = () => { auditModal.style.display = 'none'; App.UI.setModalOpenState(false); };
      document.getElementById('ar-audit-close-x').addEventListener('click', cerrarAudit);
      auditModal.addEventListener('click', e => { if (e.target === auditModal) cerrarAudit(); });

      document.getElementById('ar-audit-retry').addEventListener('click', () => {
        const aud = App.State.getRunState().audit;
        if (!aud || !aud.faltantes || aud.faltantes.length === 0) return cerrarAudit();
        const missCount = aud.faltantes.length;
        cerrarAudit();
        App.State.resetRunState();
        App.UI.renderLista();
        App.UI.actualizarVisual();
        const { colaNueva } = App.Engine.construirColaDiferencial();
        const nPend = colaNueva.length || missCount;
        App.UI.actualizarSmartButton(`▶ Reintentar ${nPend} faltante${nPend === 1 ? '' : 's'}`, 'inicio');
        App.UI.playSound('pop');
        App.UI.notificarEstadoTemporal(`Listo para reintentar ${nPend} · tu lista sigue intacta`);
      });

      document.getElementById('ar-status-text').addEventListener('click', () => {
        if (App.State.getActivo()) return;
        const res = App.Engine.compararInyeccionFinal(true);
        if (!res) {
          App.UI.notificarEstadoTemporal('ℹ️ No hay ítems activos para comparar');
          return;
        }
        App.UI.playSound('pop');
        App.UI.mostrarModalAuditoria(res);
      });

      const wandModal = document.getElementById('ar-wand-modal');
      document.getElementById('ar-wand-cancel').addEventListener('click', () => {
        wandModal.style.display = 'none';
        App.UI.setModalOpenState(false);
      });
      wandModal.addEventListener('click', e => {
        if (e.target === wandModal) { wandModal.style.display = 'none'; App.UI.setModalOpenState(false); }
      });

      const procesarVarita = (modoAppend) => {
        wandModal.style.display = 'none';
        App.UI.setModalOpenState(false);
        if (App.UI.bloqueadoPorInyeccion()) return;
        const raw = document.getElementById('ar-wand-text').value;
        if (!raw || !raw.trim()) return;
        const imps = App.NLP.parsearTextoClinico(raw);
        if (imps.length === 0) {
          App.UI.playSound('error');
          App.UI.notificarEstadoTemporal('❌ No se reconocieron medicamentos válidos');
          return;
        }
        if (modoAppend) {
          App.UI.fusionarFilasEnPaqueteActual(imps, 'Varita', 'merge');
        } else {
          sessionStorage.setItem(STORAGE.temp_origin, 'Texto libre');
          App.State.setPaqueteActual('⚡ TEMP');
          App.State.autoGuardar(imps, '⚡ TEMP', 'Carga con Varita');
          App.State.setOpenNotes([]);
          clearSelection();
          sessionStorage.setItem(STORAGE.editor, '1');
          App.State.resetRunState();
          App.UI.actualizarEditor();
          App.UI.renderTabs();
          App.UI.renderLista();
          App.UI.actualizarBotonInicioSegunSGSS(imps);
          App.UI.playSound('done');
        }
      };
      document.getElementById('ar-wand-ok').addEventListener('click', () => procesarVarita(false));
      document.getElementById('ar-wand-append').addEventListener('click', () => procesarVarita(true));

      document.getElementById('ar-chk-indicaciones').addEventListener('change', e => {
        sessionStorage.setItem(STORAGE.usa_ind, e.target.checked ? '1' : '0');
        App.UI.playSound('pop');
        App.UI.renderSwitchIndicaciones();
      });
      document.getElementById('ar-btn-modo-ind').addEventListener('click', () => {
        if (!App.State.getUsaInd()) return;
        sessionStorage.setItem(STORAGE.modo_ind, App.State.getModoInd() === 'DETALLE' ? 'RP' : 'DETALLE');
        App.UI.playSound('pop');
        App.UI.renderSwitchIndicaciones();
      });

      document.getElementById('ar-mini').addEventListener('click', e => {
        if (e.ctrlKey) iniciarSecuenciaSegura(panel);
        else App.UI.toggleMinimize();
      });

      document.getElementById('ar-btn-add-row').addEventListener('click', () => {
        if (App.UI.bloqueadoPorInyeccion()) return;
        const items = App.State.getItems();
        items.push(EMPTY_ROW());
        App.State.autoGuardar(items, null, 'Fila añadida');
        App.UI.playSound('pop');
        App.UI.renderLista();
        App.UI.actualizarBotonInicioSegunSGSS(items);
        setTimeout(() => {
          const box = document.getElementById('ar-lista-scroll') || document.getElementById('ar-lista');
          if (box) box.scrollTop = box.scrollHeight;
          const lastInput = document.querySelector('#ar-lista .ar-item:last-child .ar-cod');
          if (lastInput) lastInput.focus();
        }, 40);
      });

      document.getElementById('ar-btn-to-temp').addEventListener('click', () => {
        if (App.UI.bloqueadoPorInyeccion()) return;
        const origen = App.State.getPaqueteActual();
        if (origen === '⚡ TEMP') return;
        const copia = JSON.parse(JSON.stringify(App.State.getItems()));
        sessionStorage.setItem(STORAGE.temp_origin, origen);
        App.State.setPaqueteActual('⚡ TEMP');
        App.State.autoGuardar(copia, '⚡ TEMP', `Copia temporal de ${origen}`);
        App.State.setOpenNotes([]);
        clearSelection();
        sessionStorage.setItem(STORAGE.editor, '1');
        App.State.resetRunState();
        App.UI.actualizarEditor();
        App.UI.renderTabs();
        App.UI.renderLista();
        App.UI.actualizarBotonInicioSegunSGSS(copia);
        App.UI.playSound('pop');
        App.UI.notificarEstadoTemporal(`Copiado a BORRADOR · ${origen}`);
      });

      function iniciarSecuenciaSegura(panelRef) {
        App.UI.hideAutocomplete();
        if (!esInputRecetaVisible(App.Engine.getCampo('MATCOD'))) {
          App.UI.playSound('pop');
          App.UI.notificarEstadoTemporal('Solo lectura · abre una receta nueva para cargar este BORRADOR');
          return;
        }
        let items = App.State.getItems();

        const itemsNoVacios = items.filter(x => (x.codigo && x.codigo.trim()) || (x.nombreSugerido && x.nombreSugerido.trim()));
        if (itemsNoVacios.length > 0 && itemsNoVacios.length < items.length) {
          App.State.autoGuardar(itemsNoVacios, null, 'Limpieza de filas vacías');
          items = itemsNoVacios;
          App.UI.renderLista();
        }

        let rsActual = App.State.getRunState();
        const pacAhora = App.Engine.obtenerPacienteActual();
        if (rsActual.status === 'COMPLETED' && rsActual.patientSig && pacAhora && rsActual.patientSig !== pacAhora) {
          App.State.resetRunState();
          rsActual = App.State.getRunState();
        }
        const firmaActual = App.State.getListaActivaFirma(items);
        const { colaNueva, yaEnSGSS, duplicadosEnLista } = App.Engine.construirColaDiferencial(items);
        ignorarGrillaSGSS = false;

        if (colaNueva.length === 0) {
          if (rsActual.status === 'COMPLETED' && rsActual.listSignature === firmaActual && yaEnSGSS.length > 0) {
            App.UI.playSound('pop');
            App.UI.notificarEstadoTemporal('🔒 Todos los ítems activos ya están en ESSI');
            return;
          }
          if (yaEnSGSS.length > 0) {
            App.State.setRunState({
              status: 'COMPLETED',
              fase: 'DONE',
              stepIdx: 0,
              queue: [],
              skippedSGSS: yaEnSGSS,
              warnings: [],
              startedAt: 0,
              patientSig: pacAhora,
              audit: null,
              listSignature: firmaActual,
              lastErrorSeen: ''
            });
            App.UI.actualizarSmartButton(`✓ Todos en ESSI · ${yaEnSGSS.length}`, 'exito');
            App.UI.playSound('done');
            App.UI.notificarEstadoTemporal(`Los ${yaEnSGSS.length} ítems activos ya están en ESSI`);
          } else {
            App.UI.playSound('error');
            App.UI.notificarEstadoTemporal('No hay medicamentos válidos activos');
          }
          return;
        }

        if (yaEnSGSS.length > 0) {
          App.UI.notificarEstadoTemporal(`${yaEnSGSS.length} ya en ESSI · cargando ${colaNueva.length} pendiente${colaNueva.length === 1 ? '' : 's'}`);
        } else if (duplicadosEnLista > 0) {
          App.UI.notificarEstadoTemporal(`${duplicadosEnLista} duplicados omitidos automáticamente`);
        }

        const nowTs = Date.now();
        App.State.setRunState({
          status: 'RUNNING',
          fase: 'CODIGO',
          stepIdx: 0,
          queue: colaNueva,
          skippedSGSS: yaEnSGSS,
          warnings: [],
          startedAt: nowTs,
          updatedAt: nowTs,
          patientSig: pacAhora,
          audit: null,
          listSignature: firmaActual,
          lastErrorSeen: App.Engine.leerErrorGeneXus()
        });

        sessionStorage.setItem(STORAGE.min, '1');
        App.UI.setModalOpenState(false);

        panelRef.style.left = 'auto';
        panelRef.style.top = 'auto';
        panelRef.style.bottom = '20px';
        panelRef.style.right = '20px';
        App.UI.aplicarMinimizado(panelRef);
        App.Engine.ejecutar().catch(err => console.error('[Auto-Receta SGSS] Error en ejecutar():', err));
      }

      let lastSmartClickTs = 0;
      document.getElementById('ar-btn-smart').addEventListener('click', () => {
        const nowTs = Date.now();
        if (nowTs - lastSmartClickTs < 350) return;
        lastSmartClickTs = nowTs;
        if (App.State.getActivo()) {
          App.Engine.detencionEmergencia();
        } else {
          if (isStepRunning) {
            runGeneration++;
            App.Engine.cancelarObservadores();
            isStepRunning = false;
          }
          iniciarSecuenciaSegura(panel);
        }
      });

      window.addEventListener('focus', () => {
        if (!uiHydrated || App.State.getActivo()) return;
        const rsTab = App.State.getRunState();
        const pacTab = App.Engine.obtenerPacienteActual();
        if (rsTab.status === 'COMPLETED' && rsTab.patientSig && pacTab && rsTab.patientSig !== pacTab) {
          App.State.resetRunState();
        }
        App.UI.actualizarBotonInicioSegunSGSS();
        App.UI.actualizarVisual();
      });

      document.getElementById('ar-btn-reset').addEventListener('click', () => {
        runGeneration++;
        App.Engine.cancelarObservadores();
        isStepRunning = false;
        ignorarGrillaSGSS = true;
        App.State.resetRunState();
        clearSelection();
        App.UI.playSound('pop');
        App.UI.actualizarBotonInicioSegunSGSS();
        App.UI.actualizarVisual();
        App.UI.notificarEstadoTemporal('↺ Reiniciado · Receta de ESSI ignorada para la próxima carga');
      });

      const rsInit = App.State.getRunState();
      App.UI.actualizarVisual();

      if (rsInit.status === 'COMPLETED' && rsInit.listSignature === App.State.getListaActivaFirma()) {
        if (rsInit.audit && rsInit.audit.faltantes.length > 0) {
          App.UI.actualizarSmartButton(`Faltan ${rsInit.audit.faltantes.length} · ${rsInit.audit.inyectados.length}/${rsInit.audit.enviados.length} en ESSI`, 'proceso');
        } else {
          App.UI.actualizarBotonInicioSegunSGSS();
        }
      } else {
        App.UI.actualizarBotonInicioSegunSGSS();
      }
    }
  };

  // =========================================================================
  // 7. INICIALIZACIÓN DEL SISTEMA (FAST-PATH BOOT EN RECARGAS DE SGSS)
  // =========================================================================
  function bindFastEscOnce() {
    if (fastEscBound) return;
    fastEscBound = true;
    document.addEventListener('keydown', e => {
      if (!uiHydrated && e.key === 'Escape' && App.State.getActivo()) {
        e.preventDefault();
        App.Engine.detencionEmergencia(true);
        App.UI.playSound('error');
        App.UI.notificarEstadoTemporal('Carga detenida · Esc');
      }
    });
  }

  function aplicarHandoffRerecetarSiAplica(forceFromEvent = false) {
    if (!uiHydrated || isPageUnloading) return false;
    if (!esInputRecetaVisible(App.Engine.getCampo('MATCOD'))) return false;
    if (App.State.getActivo()) return false;
    let payload = null;
    try {
      const raw = localStorage.getItem(LS.RERECETAR_HANDOFF);
      if (!raw) return false;
      payload = JSON.parse(raw);
    } catch (e) {
      return false;
    }
    if (!payload || !Array.isArray(payload.items) || !payload.items.length || !payload.ts) return false;
    if (payload.sourceTid === TID) return false;
    if ((Date.now() - Number(payload.ts)) > 10 * 60 * 1000) return false;
    const seenKey = 'ar_handoff_seen_' + TID;
    try {
      if (sessionStorage.getItem(seenKey) === String(payload.ts)) return false;
      sessionStorage.setItem(seenKey, String(payload.ts));
    } catch (e) {}
    if (!forceFromEvent && App.State.getRunState().status === 'RUNNING') return false;
    sessionStorage.setItem(STORAGE.temp_origin, payload.origin || 'Receta ESSI');
    App.State.setPaqueteActual('⚡ TEMP');
    App.State.autoGuardar(payload.items, '⚡ TEMP', 'Re-recetar desde ESSI');
    App.State.setOpenNotes([]);
    clearSelection();
    ignorarGrillaSGSS = true;
    sessionStorage.setItem(STORAGE.editor, '1');
    App.State.resetRunState();
    App.UI.actualizarEditor();
    App.UI.renderTabs();
    App.UI.renderLista();
    App.UI.actualizarBotonInicioSegunSGSS(payload.items);
    App.UI.playSound('done');
    App.UI.notificarEstadoTemporal(`${payload.items.length} med. recibidos en BORRADOR (Re-recetar)`);
    return true;
  }

  function ensureFullUIHydrated(skipPatientReset = false) {
    if (uiHydrated) return Promise.resolve();
    if (uiHydrationPromise) return uiHydrationPromise;

    uiHydrationPromise = __loadMV3Assets().catch(() => __mv3Assets).then(() => {
      if (uiHydrated || isPageUnloading) return;
      App.UI.removerFastPill();
      cargarIconosExternos();
      App.Dict.init();
      ICO = buildUIIcons();
      if (!sessionStorage.getItem(STORAGE.usa_ind)) sessionStorage.setItem(STORAGE.usa_ind, '1');
      if (!skipPatientReset) App.Engine.reiniciarRecetaSiCambioPaciente();
      if (!sessionStorage.getItem(STORAGE.paquete)) App.State.setPaqueteActual(App.State.getPaqueteActual());
      if (!sessionStorage.getItem(STORAGE.min)) sessionStorage.setItem(STORAGE.min, '1');
      const packInit = App.State.getPaqueteActual();
      const packKeysInit = Object.keys(App.State.getTodosLosPaquetes());
      if (!sessionStorage.getItem(STORAGE.editor)) {
        sessionStorage.setItem(STORAGE.editor, (packInit === '⚡ TEMP' && packKeysInit.length <= 1) ? '1' : '0');
      }
      const itemsIniciales = App.State.getItems();
      App.State.ensureInitialHistory(itemsIniciales, App.State.getPaqueteActual());
      uiHydrated = true;
      App.UI.inyectarPanel();
      aplicarHandoffRerecetarSiAplica(false);
    }).finally(() => {
      uiHydrationPromise = null;
    });
    return uiHydrationPromise;
  }

  function waitForDocumentComplete(timeoutMs = 1500) {
    if (document.readyState === 'complete') return Promise.resolve();
    return new Promise(resolve => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        clearTimeout(tid);
        window.removeEventListener('load', done);
        resolve();
      };
      const tid = setTimeout(done, timeoutMs);
      window.addEventListener('load', done, { once: true });
    });
  }

  const RUTAS_NO_RECETA_RE = /hbusmatselreccas|hsolexaaux|hviewatenact|hepicris|hbusatentopico|hatencmed|hatenceme|hregalt|hintercon|hinform/i;

  function esInputRecetaVisible(el) {
    if (!el) return false;
    const tag = (el.tagName || '').toUpperCase();
    if (tag && tag !== 'INPUT') return false;
    const type = String(el.type || 'text').toLowerCase();
    if (type === 'hidden') return false;
    return el.offsetParent !== null;
  }

  function tieneTablaRecetaHistorica() {
    const path = location.pathname || '';
    if (RUTAS_NO_RECETA_RE.test(path)) return false;
    if (document.querySelector('#_CPSCOD, input[id$="_SOLEXDCPSCOD"], #_SOLEXATIPEXACOD')) return false;
    // Mostrar en vista histórica de solo lectura únicamente en hrecetaregmed
    if (!/hrecetaregmed/i.test(path)) return false;
    if (document.querySelector('input[name$="_CMPPGM"][value*="medrecetados" i], input[name$="_CMPPGM"][value*="receta" i]')) {
      return true;
    }
    if (document.querySelector('span[id*="MATDES_"], span[id*="MATCOD_"], table[id*="TABLE1"], table[id*="GRID"], table[id*="MIGRILLA"]')) {
      return true;
    }
    const tables = document.querySelectorAll('table');
    for (let i = 0; i < tables.length; i++) {
      const tbl = tables[i];
      if (tbl.offsetParent === null) continue;
      const trs = tbl.querySelectorAll('tr');
      for (let j = 0; j < Math.min(trs.length, 4); j++) {
        const tr = trs[j];
        if (tr.closest('table') !== tbl) continue;
        const txt = normalizarTexto(tr.textContent || '');
        if (/\bCODIGO\b/.test(txt) && /\b(DESCRIPCION|MEDICAMENTO)\b/.test(txt) && /\bCANTIDAD\b/.test(txt)) {
          return true;
        }
      }
    }
    return false;
  }

  function esPantallaRecetaValida() {
    const path = location.pathname || '';
    if (RUTAS_NO_RECETA_RE.test(path)) return false;
    // Evitar montar en pantallas de Exámenes Auxiliares (Patología Clínica / Imagenología / Anatomía Patológica)
    if (document.querySelector('#_CPSCOD, input[id$="_SOLEXDCPSCOD"], #_SOLEXATIPEXACOD')) return false;
    // Exigir un campo MATCOD visible/editable más controles reales de receta (evita Epicrisis, vistas resumen y popups con EENTER genérico)
    const tieneMatCodVisible = esInputRecetaVisible(App.Engine.getCampo('MATCOD'));
    const tieneCantidadODias = [
      App.Engine.getCampo('CANTSOL'),
      App.Engine.getCampo('SOLMADCAN'),
      App.Engine.getCampo('DIASCAN'),
      App.Engine.getCampo('SOLMADDIASCAN')
    ].some(esInputRecetaVisible);
    const tieneBtnGrabarReceta = Boolean(
      document.querySelector('input[name="BTNCONFMAT"], input[value="Graba Medicina"]')
    );
    return (tieneMatCodVisible && (tieneCantidadODias || tieneBtnGrabarReceta)) || tieneTablaRecetaHistorica();
  }

  async function init() {
    try {
      const rs = App.State.getRunState();
      const path = location.pathname || '';
      if (RUTAS_NO_RECETA_RE.test(path)) {
        if (rs.status === 'RUNNING') App.State.resetRunState();
        return;
      }

      let camCod = App.Engine.getCampo('MATCOD');
      if (camCod && !esInputRecetaVisible(camCod)) camCod = null;

      // Si MATCOD tarda en montarse en SGSS (en corrida activa o carga inicial lenta), esperar antes de desistir
      if (!camCod && !tieneTablaRecetaHistorica()) {
        camCod = await App.Engine.waitForCondition(
          () => {
            const el = App.Engine.getCampo('MATCOD');
            if (esInputRecetaVisible(el)) return el;
            return tieneTablaRecetaHistorica() ? '__HIST__' : null;
          },
          { timeoutMs: 2500, pollMs: 35, allowWhenIdle: true }
        );
        if (camCod === '__HIST__') camCod = null;
      }
      if (!camCod) {
        const esHistorica = tieneTablaRecetaHistorica();
        if (rs.status === 'RUNNING') App.State.resetRunState();
        if (esHistorica) {
          await ensureFullUIHydrated(false);
        }
        return;
      }
      if (!esPantallaRecetaValida()) {
        // Evitar que una corrida RUNNING huérfana se reanude sola si SGSS redirigió fuera de la pantalla de receta
        if (rs.status === 'RUNNING') App.State.resetRunState();
        return;
      }

      if (rs.status === 'RUNNING') {
        const pacienteAhora = App.Engine.obtenerPacienteActual();
        const cambioPaciente = Boolean(rs.patientSig && pacienteAhora && rs.patientSig !== pacienteAhora);
        const corridaExpirada = Boolean(rs.updatedAt && (Date.now() - rs.updatedAt > RUN_STATE_TTL_MS));
        if (cambioPaciente || corridaExpirada) {
          App.State.resetRunState();
          await ensureFullUIHydrated(false);
          App.UI.notificarEstadoTemporal(
            cambioPaciente
              ? 'Corrida previa cancelada por cambio de paciente'
              : 'Corrida previa expirada · reiniciada'
          );
          return;
        }
        if (rs.fase === 'DONE' || rs.stepIdx >= rs.queue.length) {
          await App.Engine.finalizarYAuditar();
          return;
        }
        // FAST-PATH BOOT: esperar a que GeneXus termine onload para no inyectar antes de inicializar el form
        bindFastEscOnce();
        App.UI.mostrarFastPill(rs.stepIdx, rs.queue.length);
        await waitForDocumentComplete(1200);
        if (isPageUnloading || !App.State.getActivo()) return;
        const settle = App.Engine.getSettleDelayMs();
        if (settle > 0) {
          bootScheduleTimer = setTimeout(() => {
            bootScheduleTimer = null;
            if (!isPageUnloading && App.State.getActivo()) {
              App.Engine.ejecutar().catch(err => console.error('[Auto-Receta SGSS] Error en ejecutar():', err));
            }
          }, settle);
        } else {
          await App.Engine.ejecutar();
        }
        return;
      }

      await ensureFullUIHydrated(false);
    } catch (err) {
      console.error('[Auto-Receta SGSS] Error en init():', err);
    }
  }

  function boot() {
    let hayCorridaActiva = false;
    try {
      const rawRS = sessionStorage.getItem(STORAGE.run_state);
      hayCorridaActiva = Boolean(rawRS && rawRS.includes('"RUNNING"'));
    } catch (e) {}

    if (hayCorridaActiva) {
      init();
    } else {
      setTimeout(init, 120);
    }
  }

  if (typeof globalThis !== 'undefined' && typeof globalThis.__AR_TEST_HOOK__ === 'function') {
    globalThis.__AR_TEST_HOOK__({
      APP_VERSION,
      App,
      SPEEDS,
      RUN_STATE_TTL_MS,
      normalizarTexto,
      normalizarSap,
      resolverCodigoSAP,
      formatearIndicacionClinica,
      crearRunStateBase,
      init
    });
    return;
  }

  function startMV3() {
    let hayCorridaActiva = false;
    try {
      const rawRS = sessionStorage.getItem(STORAGE.run_state);
      hayCorridaActiva = Boolean(rawRS && rawRS.includes('"RUNNING"'));
    } catch (e) {}

    const run = () => {
      if (hayCorridaActiva) {
        // Fast-Path Boot inmediato + precarga en paralelo (ensureFullUIHydrated siempre espera __loadMV3Assets)
        __loadMV3Assets();
        boot();
      } else {
        __loadMV3Assets().finally(() => {
          if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', boot);
          } else {
            boot();
          }
        });
      }
    };

    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(['mod_receta'], (res) => {
        if (res && res.mod_receta === false) {
          modRecetaEnabled = false;
          return;
        }
        modRecetaEnabled = true;
        run();
      });
      if (chrome.storage.onChanged) {
        chrome.storage.onChanged.addListener((changes, area) => {
          if (area !== 'local' || !changes.mod_receta) return;
          modRecetaEnabled = changes.mod_receta.newValue !== false;
          if (!modRecetaEnabled && App.State && App.State.getActivo()) {
            App.Engine.detencionEmergencia(false);
          }
          const panel = document.getElementById('ar-panel');
          if (panel) panel.style.display = modRecetaEnabled ? '' : 'none';
          if (modRecetaEnabled && !uiHydrated) run();
        });
      }
    } else {
      run();
    }
  }

  window.addEventListener('sgss-appearance-changed', () => {
    try {
      if (!modRecetaEnabled || !uiHydrated) return;
      if (App.UI && typeof App.UI.aplicarSkinCSS === 'function') App.UI.aplicarSkinCSS();
      if (App.UI) {
        App.UI.aplicarIconos();
        App.UI.renderTabs();
        App.UI.renderLista();
        App.UI.sincronizarMenuAcciones();
      }
    } catch (e) {}
  });

  window.addEventListener('sgss-presets-imported', () => {
    try {
      if (!uiHydrated) return;
      [STORAGE.items, STORAGE.run_state, STORAGE.notes].forEach(k => sessionStorage.removeItem(k));
      App.Dict.init();
      const pack = App.State.getPaqueteActual();
      App.State.setItems(App.State.clonarItems(pack));
      App.UI.renderTabs();
      App.UI.renderLista();
      App.UI.actualizarBotonInicioSegunSGSS();
    } catch (e) {}
  });

  window.addEventListener('storage', (e) => {
    try {
      if (!e || e.key !== LS.RERECETAR_HANDOFF || !e.newValue) return;
      if (!modRecetaEnabled || !uiHydrated) return;
      aplicarHandoffRerecetarSiAplica(true);
    } catch (err) {}
  });

  startMV3();
})();