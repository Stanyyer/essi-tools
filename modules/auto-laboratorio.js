// ESSI Tools — Auto-Laboratorio & Imagenología (v2.2 Contrato Real SGSS)
// Middleware CPOE offline para Patología Clínica e Imagenología (hsolexaauxformhosemev2*)
// - Soporta Estado 1 (Solicitud == 0: _CPSCOD, _SOLEXDIND, BTN_GRABAR) y Estado 2 Web Component dinámico (_SOLEXDCPSCOD, textarea _SOLEXDIND, *INGRESAR, table[id$="MIGRILLA"])
// - Paridad visual y funcional con Auto-Receta: 4 Skins en vivo, Iconos 3D, arrastrable y redimensionable
// - Selección estilo Windows, Ctrl+C/V entre paquetes, Renombrar con clic derecho, Undo/Redo (Ctrl+Z/Y)
// - Cola diferencial (salta códigos CPS ya registrados en la grilla SGSS), indicaciones por estudio, frecuencia de uso local

(function () {
  'use strict';

  const APP_VERSION = '3.0.8';

  // ==========================================
  // 0. SELECTORES GENEXUS CENTRALIZADOS (RESILIENTES A WC DINÁMICOS)
  // ==========================================
  const SELECTORS = {
    codigoInput: [
      'input[id$="_SOLEXDCPSCOD"]',
      'input[name$="_SOLEXDCPSCOD"]',
      'input#_CPSCOD',
      'input[name="_CPSCOD"]'
    ],
    descripcionSpan: [
      'span[id$="_SOLEXDCPSDES"]',
      'span[id*="SOLEXDCPSDES"]',
      '#span__CPSDES',
      'span[id*="CPSDES"]'
    ],
    indicacionesInput: [
      'textarea[id$="_SOLEXDIND"]',
      'textarea[name$="_SOLEXDIND"]',
      'input#_SOLEXDIND',
      'input[name="_SOLEXDIND"]',
      'input[id$="_SOLEXDIND"]',
      '#_INDICACIONES',
      'input[name="_INDICACIONES"]'
    ],
    btnValidarCodigo: [
      'img[id$="BUSDESCODIGO"]',
      '#BUSDESCODIGO',
      'img#BUSDESCODIGO',
      'a[onclick*="BUSCAR"]',
      'img[onclick*="BUSCAR"]',
      'a[onclick*="EENTER"]',
      'img[onclick*="EENTER"]'
    ],
    btnAgregarExamen: [
      'input[name$="INGRESAR"]',
      'input[id$="INGRESAR"]',
      'input[value="Agregar Examen"]',
      '#_W0184INGRESAR'
    ],
    btnGrabar: [
      'input[name="BTN_GRABAR"]',
      '#BTN_GRABAR',
      'input[name="BTNGRABAR"]',
      '#BTNGRABAR',
      'input[value="Grabar"]',
      'input[type="button"][value*="Grabar"]'
    ],
    errorViewer: ['#gxErrorViewer', '.ErrorViewer', '.gx-warning-message', '.ErrorMessages', '.gx_ev', '#TXB_MSG', 'span[id$="TXB_MSG"]'],
    grillaSolicitados: ['table[id$="MIGRILLA"] tbody tr', '#GridLabTbl tbody tr', 'table[id*="MIGRILLA"] tbody tr']
  };

  function isVisibleControl(el) {
    if (!el) return false;
    if (el.tagName === 'INPUT' && (el.type || '').toLowerCase() === 'hidden') return false;
    const cs = window.getComputedStyle ? window.getComputedStyle(el) : null;
    if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
    return el.offsetParent !== null;
  }

  function queryFirst(selectorList, requireVisible = true) {
    let fallback = null;
    for (const sel of selectorList) {
      const nodes = document.querySelectorAll(sel);
      for (const el of nodes) {
        if (el.tagName === 'INPUT' && (el.type || '').toLowerCase() === 'hidden') continue;
        if (!requireVisible || isVisibleControl(el)) return el;
        if (!fallback) fallback = el;
      }
    }
    return requireVisible ? null : fallback;
  }

  function queryAllUnique(selectorList) {
    const out = [];
    const seen = new Set();
    for (const sel of selectorList) {
      document.querySelectorAll(sel).forEach(el => {
        if (!seen.has(el)) {
          seen.add(el);
          out.push(el);
        }
      });
    }
    return out;
  }

  const normText = s => String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();

  function detectarContextoArea() {
    // 1. Parámetro explícito del simulador local (?vista=...)
    const vistaParam = (new URLSearchParams(location.search).get('vista') || '').toLowerCase();
    if (vistaParam === 'anatomia') return 'anatomia';
    if (vistaParam === 'imagenologia') return 'imagenologia';
    if (vistaParam === 'patologia') return 'patologia';

    // 2. Cabeceras específicas visibles en el formulario SGSS (fuente humana directa, inmune a códigos numéricos invertidos)
    const headerSelectors = [
      '.sgss-section-header',
      '#sim-stage h1, #sim-stage h2, #sim-stage h3',
      '.Title, .SectionTitle, span[id*="TITULO"], span[id*="SUBTITULO"], td[class*="Title"]'
    ];
    for (const sel of headerSelectors) {
      const els = document.querySelectorAll(sel);
      for (const el of els) {
        if (el.closest('nav, .sim-nav, #al-panel')) continue;
        if (!isVisibleControl(el)) continue;
        const t = normText(el.innerText || el.textContent);
        if (t.includes('ANATOMIA PATOLOGICA')) return 'anatomia';
        if (t.includes('IMAGENOLOGIA')) return 'imagenologia';
        if (t.includes('PATOLOGIA CLINICA')) return 'patologia';
      }
    }

    // 3. Línea visible del título completo ("SOLICITUD DE EXAMENES AUXILIARES ... - IMAGENOLOGIA / PATOLOGIA CLINICA")
    const rawLines = document.body ? String(document.body.innerText || '').split(/\r?\n/) : [];
    for (const rawLine of rawLines) {
      const line = normText(rawLine);
      if (!line.includes('EXAMENES AUXILIARES')) continue;
      if (line.includes('ANATOMIA PATOLOGICA')) return 'anatomia';
      if (line.includes('IMAGENOLOGIA')) return 'imagenologia';
      if (line.includes('PATOLOGIA CLINICA') || line.includes('LABORATORIO')) return 'patologia';
    }

    // 4. Campo GeneXus _SOLEXATIPEXACOD (en ESSI real: 01=Imagenología, 02=Patología Clínica, 03=Anatomía Patológica)
    const tipExaEl = document.getElementById('_SOLEXATIPEXACOD') ||
                     document.querySelector('input[name="_SOLEXATIPEXACOD"], select[name="_SOLEXATIPEXACOD"]');
    if (tipExaEl) {
      if (tipExaEl.tagName === 'SELECT' && tipExaEl.selectedOptions && tipExaEl.selectedOptions[0]) {
        const optTxt = normText(tipExaEl.selectedOptions[0].textContent);
        if (optTxt.includes('ANATOMIA')) return 'anatomia';
        if (optTxt.includes('IMAGEN')) return 'imagenologia';
        if (optTxt.includes('PATOLOGIA') || optTxt.includes('LABORATORIO')) return 'patologia';
      }
      const v = String(tipExaEl.value || '').trim().replace(/^0+/, '');
      if (v === '1') return 'imagenologia';
      if (v === '2') return 'patologia';
      if (v === '3') return 'anatomia';
    }

    // 5. Señales secundarias por contenedores propios visibles
    const tblCito = document.getElementById('TBL_INFO_COMP_CITO');
    if (tblCito && isVisibleControl(tblCito)) return 'anatomia';
    const tblSeda = document.getElementById('TBL_SEDA_CONT');
    if (tblSeda && isVisibleControl(tblSeda)) return 'imagenologia';

    return 'patologia';
  }

  // Anatomía Patológica NO usa _CPSCOD / _SOLEXDCPSCOD visible; salir sin tocar el DOM
  function existeFormularioLab() {
    if (detectarContextoArea() === 'anatomia') return false;
    return Boolean(queryFirst(SELECTORS.codigoInput, true));
  }

  function esperarFormularioLab(timeoutMs = 3500) {
    return new Promise(resolve => {
      if (existeFormularioLab()) return resolve(true);
      const deadline = Date.now() + timeoutMs;
      const timer = setInterval(() => {
        if (existeFormularioLab()) {
          clearInterval(timer);
          resolve(true);
        } else if (Date.now() >= deadline) {
          clearInterval(timer);
          resolve(false);
        }
      }, 150);
    });
  }

  function __bootAutoLaboratorio() {
  // ==========================================
  // 1. DETECCIÓN DE ÁREA CLÍNICA Y ESTADO
  // ==========================================
  const AREA = detectarContextoArea(); // 'patologia' | 'imagenologia'
  if (AREA === 'anatomia') return;
  const IS_IMG = AREA === 'imagenologia';

  const AREA_META = IS_IMG
    ? {
        titulo: 'AUTO-IMÁGENES',
        emojiBase: '🩻',
        etiquetaArea: 'IMÁGENES',
        sustantivo: 'Estudios',
        sustantivoSing: 'Estudio',
        placeholder: 'BUSCAR ESTUDIO O CÓDIGO CPS · EJ: RX TORAX, ANGIO TAC...',
        wandPlaceholder: 'Ejemplo: Rx torax, Eco abdominal, Angio TAC torax, TAC cerebro',
        catalogFile: 'data/imagenes.json',
        lsCustomPacks: 'al_img_custom_packs',
        lsDeletedDefaults: 'al_img_deleted_defaults'
      }
    : {
        titulo: 'AUTO-LABORATORIO',
        emojiBase: '🧪',
        etiquetaArea: 'PATOLOGÍA CLÍNICA',
        sustantivo: 'Análisis',
        sustantivoSing: 'Análisis',
        placeholder: 'BUSCAR ANÁLISIS O CÓDIGO CPS · EJ: HEMOGRAMA, PCR, ORINA...',
        wandPlaceholder: 'Ejemplo: Hemograma, Examen de orina, Glucosa, Creatinina, PCR',
        catalogFile: 'data/laboratorio.json',
        lsCustomPacks: 'al_custom_packs',
        lsDeletedDefaults: 'al_deleted_defaults'
      };

  if (!window.name) window.name = 'essi_lab_' + Math.random().toString(36).slice(2, 11);
  const TID = `${AREA}_${window.name}`;

  const STORAGE = {
    idx: 'al_idx_' + TID,
    queue: 'al_queue_' + TID,
    fase: 'al_fase_' + TID,
    activo: 'al_activo_' + TID,
    paquete: 'al_paquete_' + TID,
    items: 'al_items_' + TID,
    notes: 'al_notes_' + TID,
    hist_stack: 'al_hist_stack_' + TID,
    hist_ptr: 'al_hist_ptr_' + TID,
    min: 'al_min',
    editor: 'al_editor_' + TID,
    paciente: 'al_paciente_' + TID
  };

  const LS = {
    CUSTOM_PACKS: AREA_META.lsCustomPacks,
    DELETED_DEFAULTS: AREA_META.lsDeletedDefaults,
    LAST_PACK: 'al_last_pack_' + AREA,
    DICCIONARIO: 'al_diccionario_custom',
    MUESTRA_CUSTOM: 'al_muestra_custom',
    VIEW_MODE: 'al_view_mode',
    SPEED: 'al_speed',
    SKIN: 'ar_skin_v3',
    ICON_MODE: 'ar_icon_mode_v41',
    MUTED: 'ar_muted_v3',
    PANEL_WIDTH: 'al_panel_width_v2',
    ROW_CLIPBOARD: 'al_row_clipboard_v2',
    USAGE_FREQ: 'al_usage_freq_' + AREA
  };

  const VALID_SKINS = ['studio', 'light', 'teal', 'win95'];
  const SPEEDS = {
    turbo: { ms: 200, label: 'TURBO', badge: '▌▌▌ TURBO · Directo sin flecha (200ms)' },
    std:   { ms: 460, label: 'STD',   badge: '▌▌· ESTÁNDAR · Con flecha · precarga nombre (460ms)' },
    audit: { ms: 860, label: 'LENTO', badge: '▌·· LENTO · Con flecha (860ms)' }
  };

  const EMPTY_ROW = () => ({ codigo: '', indicacion: '', omitido: false });

  let isPageUnloading = false;
  let selectedRowIndices = new Set();
  let selectionAnchorIdx = -1;
  let ignorarGrillaSGSS = false;
  let lastErrorIdx = -1;
  let statusTimer = null;
  let iconosExternos = { fluent: {} };
  let ICO = {};

  window.addEventListener('beforeunload', () => { isPageUnloading = true; });

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
  }

  // ==========================================
  // 2. APARIENCIA GLOBAL, ICONOS Y SONIDO
  // ==========================================
  function getSkinActual() {
    const s = localStorage.getItem(LS.SKIN) || 'light';
    return VALID_SKINS.includes(s) ? s : 'light';
  }

  function aplicarSkinDOM() {
    const s = getSkinActual();
    if (document.documentElement) {
      document.documentElement.setAttribute('data-ar-skin', s);
    }
  }

  function setSkinActual(skinName) {
    if (!VALID_SKINS.includes(skinName)) return;
    localStorage.setItem(LS.SKIN, skinName);
    aplicarSkinDOM();
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      try { chrome.storage.local.set({ suite_skin: skinName }); } catch {}
    }
  }

  function getIconMode() {
    return 'fluent';
  }

  function setIconMode() {
    localStorage.setItem(LS.ICON_MODE, 'fluent');
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      try { chrome.storage.local.set({ suite_icon_mode: 'fluent' }); } catch {}
    }
  }

  function isMuted() {
    return localStorage.getItem(LS.MUTED) === '1';
  }

  function setMuted(val) {
    const m = (val === '1' || val === true) ? '1' : '0';
    localStorage.setItem(LS.MUTED, m);
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      try { chrome.storage.local.set({ suite_muted: m }); } catch {}
    }
  }

  function getSpeedMode() {
    const s = localStorage.getItem(LS.SPEED) || 'std';
    return SPEEDS[s] ? s : 'std';
  }
  function setSpeedMode(spd) {
    if (!SPEEDS[spd]) return false;
    localStorage.setItem(LS.SPEED, spd);
    return true;
  }
  function getPauseMs() { return SPEEDS[getSpeedMode()].ms; }
  function getViewMode() { return localStorage.getItem(LS.VIEW_MODE) || 'name'; }

  function renderIconoOficial(emojiKey, sizePx = 15) {
    const altKey = emojiKey.includes('\uFE0F') ? emojiKey.replace(/\uFE0F/g, '') : `${emojiKey}\uFE0F`;
    const src = (iconosExternos.fluent && (iconosExternos.fluent[emojiKey] || iconosExternos.fluent[altKey])) || '';
    if (src) {
      return `<img class="al-ico-img" src="${src}" width="${sizePx}" height="${sizePx}" style="width:${sizePx}px;height:${sizePx}px;" alt="${escapeHtml(emojiKey)}" draggable="false">`;
    }
    return `<span>${escapeHtml(emojiKey)}</span>`;
  }

  const SVG_MINI_LAB = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6"/><path d="M10 3v6.5L5.2 18a2 2 0 0 0 1.7 3h10.2a2 2 0 0 0 1.7-3L14 9.5V3"/><path d="M7.5 15h9"/></svg>`;
  const SVG_MINI_IMG = `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="2.2"/><path d="M2.80 12.00 A9.2 9.2 0 0 1 7.40 4.03 L10.10 8.71 A3.8 3.8 0 0 0 8.20 12.00 Z M16.60 4.03 A9.2 9.2 0 0 1 21.20 12.00 L15.80 12.00 A3.8 3.8 0 0 0 13.90 8.71 Z M16.60 19.97 A9.2 9.2 0 0 1 7.40 19.97 L10.10 15.29 A3.8 3.8 0 0 0 13.90 15.29 Z"/></svg>`;

  function buildUIIcons() {
    return {
      area: renderIconoOficial(AREA_META.emojiBase, 16),
      areaMini: IS_IMG ? SVG_MINI_IMG : SVG_MINI_LAB,
      rayo: renderIconoOficial('⚡', 15),
      menu: renderIconoOficial('⚙️', 16),
      tema: renderIconoOficial('🎨', 14),
      ind: renderIconoOficial('📝', 14),
      mas: renderIconoOficial('➕', 14),
      magia: renderIconoOficial('🪄', 15),
      borrar: renderIconoOficial('❌', 13),
      editar: renderIconoOficial('✏️', 15),
      escoba: renderIconoOficial('🧹', 14),
      basura: renderIconoOficial('🗑️', 14),
      copiar: renderIconoOficial('📋', 14),
      manual: renderIconoOficial('📖', 14),
      reset: renderIconoOficial('🔄', 14),
      sonido: renderIconoOficial('🔊', 14),
      silencio: renderIconoOficial('🔇', 14),
      clonar: renderIconoOficial('📄', 14),
      paquetes: renderIconoOficial('📦', 14),
      turbo: renderIconoOficial('⚡', 13),
      estandar: renderIconoOficial('⚙️', 13),
      pausado: renderIconoOficial('🐢', 13)
    };
  }

  let audioCtx;
  function playSound(type) {
    if (isMuted()) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const now = audioCtx.currentTime;
      if (type === 'pop' || type === 'std' || type === 'turbo' || type === 'audit') {
        const osc = audioCtx.createOscillator(); const gain = audioCtx.createGain();
        osc.type = 'sine'; osc.frequency.setValueAtTime(400, now); osc.frequency.exponentialRampToValueAtTime(820, now + 0.06);
        gain.gain.setValueAtTime(0.05, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.connect(gain); gain.connect(audioCtx.destination); osc.start(now); osc.stop(now + 0.065);
      } else if (type === 'click') {
        const osc = audioCtx.createOscillator(); const gain = audioCtx.createGain();
        osc.type = 'sine'; osc.frequency.setValueAtTime(1020, now); gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055); osc.connect(gain); gain.connect(audioCtx.destination); osc.start(now); osc.stop(now + 0.06);
      } else if (type === 'done') {
        [880, 1320, 1760].forEach((freq, idx) => {
          const osc = audioCtx.createOscillator(); const gain = audioCtx.createGain(); const start = now + (idx * 0.08);
          osc.type = 'triangle'; osc.frequency.setValueAtTime(freq, start); gain.gain.setValueAtTime(0.07, start);
          gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24); osc.connect(gain); gain.connect(audioCtx.destination); osc.start(start); osc.stop(start + 0.25);
        });
      } else if (type === 'error') {
        const osc = audioCtx.createOscillator(); const gain = audioCtx.createGain();
        osc.type = 'sawtooth'; osc.frequency.setValueAtTime(220, now); osc.frequency.linearRampToValueAtTime(140, now + 0.2);
        gain.gain.setValueAtTime(0.07, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
        osc.connect(gain); gain.connect(audioCtx.destination); osc.start(now); osc.stop(now + 0.22);
      }
    } catch {}
  }

  function showToast(msg) {
    notificarEstadoTemporal(String(msg || ''));
  }

  function notificarEstadoTemporal(msg) {
    const sb = document.getElementById('al-status-text');
    if (!sb) return;
    if (statusTimer) clearTimeout(statusTimer);
    sb.textContent = msg;
    statusTimer = setTimeout(() => {
      if (sb) sb.textContent = textoResumenEstado();
    }, 2400);
  }

  // ==========================================
  // 3. CATÁLOGOS, PESOS CLÍNICOS Y MOTOR DE BÚSQUEDA
  // ==========================================
  const CATALOGO_PATOLOGIA_FALLBACK = {
    'B0001': 'PERFIL PRE-QUIRURGICO GENERAL', 'B0042': 'PERFIL HEPATICO', 'B0008': 'PERFIL LIPIDICO',
    'B0048': 'PERFIL DE ANEMIA', 'B0070': 'PERFIL NEONATO / RECIEN NACIDO', 'B0071': 'PERFIL BASICO', 'B0031': 'PERFIL DE COAGULACION - GENERAL',
    'B0047': 'PERFIL DE FUNCION RENAL', 'B0017': 'PERFIL TIROIDEO', 'B0044': 'PERFIL ELECTROLITOS SERICOS',
    'B0011': 'PERFIL DE EXAMEN GENERAL GESTANTES', 'B0010': 'PERFIL ENFERMEDAD HIPERTENSIVA EN EL EMBARAZO',
    'B0024': 'PERFIL TOPICO - EMERGENCIA', 'B0026': 'PERFIL SHOCK TRAUMA - EMERGENCIA',
    'B0028': 'PERFIL HEPATICO - EMERGENCIA', 'B0025': 'PERFIL COAGULACION BASICA - EMERGENCIA',
    'B0058': 'PERFIL CARDIOLOGICO', 'B0063': 'PERFIL TORCH', 'B0040': 'PERFIL DEPURACION DE CREATININA',
    'B0041': 'PERFIL TOLERANCIA A LA GLUCOSA', 'B0189': 'PERFIL APENDICECTOMIA', 'B0190': 'PERFIL COLECISTECTOMIA',
    '85025': 'HEMOGRAMA COMPLETO AUTOMATIZADO', '82947': 'GLUCOSA EN SANGRE', '84520': 'NITROGENO UREICO (BUN) / UREA',
    '82565': 'CREATININA EN SANGRE', '81000': 'EXAMEN COMPLETO DE ORINA', '86140': 'PROTEINA C REACTIVA (PCR)',
    '84295': 'SODIO SERICO', '84132': 'POTASIO SERICO', '82435': 'CLORO SERICO',
    '82803': 'GASOMETRIA ARTERIAL (AGA)', '82803.01': 'GASES ARTERIALES Y ELECTROLITOS (AGA)',
    '84550': 'ACIDO URICO', '82040': 'ALBUMINA', '84155': 'PROTEINAS TOTALES',
    '82247': 'BILIRRUBINA TOTAL Y FRACCIONADA', '84460': 'ALANINO AMINOTRANSFERASA (ALT / TGP)',
    '84450': 'ASPARTATO AMINOTRANSFERASA (AST / TGO)', '84075': 'FOSFATASA ALCALINA',
    '82150': 'AMILASA', '83690': 'LIPASA', '82550': 'CREATINA KINASA (CK TOTAL)',
    '82553': 'CREATINA KINASA MB (CK-MB)', '84484': 'TROPONINA I', '83880': 'PEPTIDO NATRIURETICO (BNP)',
    '83036': 'HEMOGLOBINA GLICOSILADA (HBA1C)', '82310': 'CALCIO TOTAL', '82330': 'CALCIO IONIZADO', '83735': 'MAGNESIO',
    '85027': 'RECUENTO SANGUINEO COMPLETO (PLAQUETAS/LEUCOCITOS)', '85045': 'RECUENTO DE RETICULOCITOS',
    '85651': 'VELOCIDAD DE SEDIMENTACION GLOBULAR (VSG)', '85610': 'TIEMPO DE PROTROMBINA (TP / INR)',
    '85730': 'TIEMPO DE TROMBOPLASTINA PARCIAL (TTP)', '85384': 'FIBRINOGENO',
    '85379': 'DIMERO D CUANTITATIVO', '86900': 'GRUPO SANGUINEO ABO Y FACTOR RH',
    '84443': 'HORMONA ESTIMULANTE TIROIDEA (TSH)', '84439': 'TIROXINA LIBRE (T4 LIBRE)',
    '84153': 'ANTIGENO PROSTATICO ESPECIFICO (PSA)', '87087.01': 'UROCULTIVO Y ANTIBIOGRAMA CON MIC',
    '87040.01': 'HEMOCULTIVO CON MIC', '87205': 'FROTIS DE ESPUTO (BACILOSCOPIA BK)',
    '87177': 'EXAMEN PARASITOLOGICO SERIADO DE HECES'
  };

  const CATALOGO_IMAGENOLOGIA_FALLBACK = {
    '71010': 'RX DE TORAX; VISTA UNICA, INCIDENCIA POSTERO-ANTERIOR',
    '71020': 'TORAX, DOS VISTAS, INCIDENCIA FRONTAL Y LATERAL',
    '74000': 'EXAMEN RADIOLOGICO, ABDOMEN; INCIDENCIA ANTEROPOSTERIOR',
    '74002': 'ABDOMEN SIMPLE, INCIDENCIA DE PIE',
    '70250': 'CRANEO, FRONTAL, LATERAL MENOS DE CUATRO VISTAS',
    '72170': 'RX SIMPLE DE PELVIS',
    '73560': 'RX SIMPLE DE RODILLA',
    '73600': 'RX SIMPLE DE TOBILLO',
    '73120': 'RX SIMPLE DE MANO',
    '70450': 'TOMOGRAFIA AXIAL COMPUTARIZADA, CABEZA O CEREBRO; SIN MATERIAL DE CONTRASTE',
    '70460': 'TOMOGRAFIA AXIAL COMPUTARIZADA, CABEZA O CEREBRO; CON MATERIALES DE CONTRASTE',
    '71250': 'TOMOGRAFIA COMPUTARIZADA DE TORAX; SIN MATERIAL DE CONTRASTE',
    '71260': 'TOMOGRAFIA AXIAL COMPUTARIZADA, TORAX; CON MATERIALES DE CONTRASTE',
    '71275': 'ANGIOGRAFIA TOMOGRAFICA COMPUTARIZADA, TORAX (NO CORONARIA), CON CONTRASTE (ANGIO-TAC TORAX)',
    '74150': 'TOMOGRAFIA AXIAL COMPUTARIZADA, ABDOMEN; SIN MATERIAL DE CONTRASTE',
    '74176': 'TOMOGRAFIA COMPUTARIZADA DE ABDOMEN Y PELVIS, SIN MATERIAL DE CONTRASTE',
    '74177': 'TOMOGRAFIA COMPUTARIZADA DE ABDOMEN Y PELVIS, CON MATERIAL(ES) DE CONTRASTE',
    '76700': 'ECOGRAFIA ABDOMINAL COMPLETA, TIEMPO REAL CON DOCUMENTACION DE IMAGEN',
    '76770.01': 'ECOGRAFIA RENAL',
    '76814': 'ECOGRAFIA OBSTETRICA PELVICA O TRANSVAGINAL',
    '76856': 'ECOGRAFIA PELVICA (NO OBSTETRICA)',
    '76999.01': 'ECOGRAFIA DE PARTES BLANDAS DE REGION NO ESPECIFICADA'
  };

  // Pesos clínicos prioritarios (95-100) para que los exámenes habituales de emergencia nunca pierdan contra rarezas de peso 50
  const PESO_FRECUENTE_MIN = 80;

  const PESOS_PRIORITARIOS = {
    '85025': 100, '82947': 99, '82565': 99, '84520': 98, '81000': 99, '86140': 100, 'B0070': 98, 'B0024': 98,
    '82803': 97, '82803.01': 98, '84295': 96, '84132': 96, '82435': 95, 'B0044': 98,
    '84450': 97, '84460': 97, '82247': 97, '84075': 95, '82150': 96, '83690': 96,
    '85610': 97, '85730': 96, '85379': 96, '86900': 96, '83036': 96, '84484': 96,
    '87087.01': 97, '87040.01': 96, '85031': 96, '85023': 95, '85018.01': 94,
    '71010': 100, '71020': 99, '74000': 99, '74002': 97, '76700': 100, '76770.01': 99,
    '70450': 100, '70460': 97, '71250': 99, '71260': 97, '71275': 99, '74150': 98,
    '74176': 98, '74177': 97, '74174': 96, '76814': 98, '76856': 98, '76999.01': 97,
    '70250': 97, '72170': 97, '73560': 96, '73600': 96, '73120': 96
  };

  // Alias con raíces morfológicas (ej: TOMOGRAF cubre TOMOGRAFIA y TOMOGRAFICA -> Angio-TAC 71275)
  const ALIAS_CLINICOS = IS_IMG
    ? {
        'RX': ['RADIOLOG', 'RADIOGRAF', 'RAYOS X', 'RX'],
        'RXTX': ['RADIOLOG', 'RADIOGRAF', 'RX DE TORAX', 'TORAX'],
        'RXTORAX': ['RADIOLOG', 'RADIOGRAF', 'RX DE TORAX', 'TORAX'],
        'RAD': ['RADIOLOG', 'RADIOGRAF'],
        'ECO': ['ECOGRAF', 'ECOENCEFALOGRAF'],
        'USG': ['ECOGRAF', 'ULTRASON'],
        'ECOTRANSFONTANELAR': ['ECOENCEFALOGRAF', 'TRANSFONTANELAR'],
        'TRANSFONTANELAR': ['ECOENCEFALOGRAF', 'TRANSFONTANELAR'],
        'ECOCARDIO': ['ECOCARDIOGRAF'],
        'ETT': ['ECOCARDIOGRAF', 'TRANSTORACICA'],
        'TAC': ['TOMOGRAF', 'ANGIO TAC'],
        'TC': ['TOMOGRAF', 'ANGIO TAC'],
        'TEM': ['TOMOGRAF', 'ANGIO TAC'],
        'ANGIO': ['ANGIOGRAF', 'ANGIO'],
        'ANGIOTAC': ['ANGIOGRAFIA TOMOGRAF', 'ANGIOGRAFIA POR TOMOGRAF', 'ANGIO TAC'],
        'ANGIOTEM': ['ANGIOGRAFIA TOMOGRAF', 'ANGIOGRAFIA POR TOMOGRAF', 'ANGIO TAC'],
        'TEP': ['ANGIOGRAFIA TOMOGRAFICA COMPUTARIZADA, TORAX', 'PULMONAR', 'TEP'],
        'RM': ['RESONANCIA'],
        'RMN': ['RESONANCIA'],
        'TX': ['TORAX', 'TORAC'],
        'TORAX': ['TORAX', 'TORAC', 'PULMONAR'],
        'ABD': ['ABDOMEN', 'ABDOMINAL'],
        'OBST': ['OBSTETRIC'],
        'PELV': ['PELVIS', 'PELVIC'],
        'CEREBRAL': ['CEREBRO', 'CABEZA'],
        'CRANEAL': ['CRANEO', 'CABEZA'],
        'PB': ['PARTES BLANDAS'],
        'SC': ['SIN MATERIAL DE CONTRASTE', 'SIN CONTRASTE'],
        'CC': ['CON MATERIAL DE CONTRASTE', 'CON MATERIALES DE CONTRASTE', 'CON CONTRASTE']
      }
    : {
        'HEMO': ['HEMOGRAMA'],
        'HGMA': ['HEMOGRAMA'],
        'HMG': ['HEMOGRAMA'],
        'HM': ['HEMOGRAMA'],
        'HB': ['HEMOGLOBINA'],
        'HTO': ['HEMATOCRITO'],
        'PLQ': ['PLAQUETA', 'HEMOGRAMA'],
        'PLAQ': ['PLAQUETA', 'HEMOGRAMA'],
        'HGT': ['TIRA REACTIVA', 'GLUCOSA'],
        'HEMOGLUCOTEST': ['TIRA REACTIVA', 'GLUCOSA'],
        'HEMOGLUCOSTEST': ['TIRA REACTIVA', 'GLUCOSA'],
        'HBA1C': ['GLICOSILADA', 'GLUCOSILADA'],
        'GLU': ['GLUCOSA'],
        'CREA': ['CREATININA'],
        'CR': ['CREATININA'],
        'UREA': ['UREICO', 'UREA'],
        'BUN': ['UREICO'],
        'PCR': ['PROTEINA C REACTIVA'],
        'PCT': ['PROCALCITONINA'],
        'VSG': ['SEDIMENTACION'],
        'AGA': ['GASES ARTERIALES', 'GASES EN SANGRE', 'GASOMETRIA'],
        'LAC': ['LACTATO'],
        'LACTATO': ['LACTATO'],
        'TGO': ['ASPARTATO', 'TGO'],
        'AST': ['ASPARTATO', 'AST'],
        'TGP': ['ALANINO', 'TGP'],
        'ALT': ['ALANINO', 'ALT'],
        'FA': ['FOSFATASA, ALCALINA', 'FOSFATASA ALCALINA'],
        'BT': ['BILIRRUBINA; TOTAL', 'BILIRRUBINA'],
        'BD': ['BILIRRUBINA; DIRECTA', 'BILIRRUBINA'],
        'BI': ['BILIRRUBINA; TOTAL Y DIRECTA', 'BILIRRUBINA'],
        'BF': ['BILIRRUBINA; TOTAL Y DIRECTA', 'BILIRRUBINA'],
        'BILIRRUBINAS': ['BILIRRUBINA; TOTAL Y DIRECTA', 'BILIRRUBINA'],
        'TP': ['PROTROMBINA'],
        'INR': ['PROTROMBINA'],
        'TTP': ['TROMBOPLASTINA'],
        'ORINA': ['ANALISIS DE ORINA', 'EXAMEN COMPLETO DE ORINA'],
        'ECO': ['ANALISIS DE ORINA', 'EXAMEN COMPLETO DE ORINA'],
        'EGO': ['ANALISIS DE ORINA', 'EXAMEN COMPLETO DE ORINA'],
        'UROCULTIVO': ['CULTIVO BACTERIANO, ORINA', 'UROCULTIVO'],
        'HEMOC': ['HEMOCULTIVO', 'CULTIVO BACTERIANO DEFINITIVO; SANGRE'],
        'HEMOCULTIVO': ['HEMOCULTIVO', 'CULTIVO BACTERIANO DEFINITIVO; SANGRE'],
        'GYF': ['GRUPO SANGUINEO'],
        'NA': ['SODIO SERICO', 'SODIO'],
        'K': ['POTASIO SERICO', 'POTASIO'],
        'CL': ['CLORURO', 'CLORO'],
        'CA': ['CALCIO; TOTAL', 'CALCIO'],
        'P': ['FOSFORO INORGANICO', 'FOSFORO'],
        'ELP': ['ELECTROLITOS SERICOS', 'ELECTROLITOS'],
        'TSH': ['ESTIMULANTE DE LA TIROIDES', 'TSH'],
        'BK': ['BACILOSCOPIA', 'ESPUTO'],
        'GS': ['GRUPO SANGUINEO']
      };

  // Coincidencias exactas prioritarias (ej: "pcr" siempre saca 86140 en #1 antes que PCR molecular CMV/COVID)
  const ALIAS_EXACTO_CODIGO = IS_IMG
    ? {
        'RX TORAX': '71010', 'RX DE TORAX': '71010', 'RXTX': '71010', 'RXTORAX': '71010',
        'RX TORAX PA': '71010', 'RX TORAX PORTATIL': '71010.01', 'RX TORAX 2 VISTAS': '71020',
        'TAC CEREBRO': '70450', 'TAC TORAX': '71250',
        'ANGIO TAC TORAX': '71275', 'ANGIOTAC TORAX': '71275',
        'ECO ABDOMINAL': '76700', 'ECO RENAL': '76770.01',
        'ECO TRANSFONTANELAR': '76506', 'ECOTRANSFONTANELAR': '76506', 'ECOGRAFIA TRANSFONTANELAR': '76506',
        'ECOCARDIO': '93306', 'ECOCARDIOGRAFIA': '93306', 'ETT': '93306'
      }
    : {
        'PCR': '86140', 'PCT': '84145',
        'HEMO': '85025', 'HEMOGRAMA': '85025', 'HGMA': '85025', 'HMG': '85025', 'HM': '85025',
        'PLQ': '85025', 'PLAQ': '85025', 'PLAQUETAS': '85025',
        'HTO': '85014', 'HEMATOCRITO': '85014', 'HB': '85018.01', 'HEMOGLOBINA': '85018.01',
        'HEMOCULTIVO': '87040', 'HEMOC': '87040', 'UROCULTIVO': '87086',
        'ORINA': '81000', 'EX ORINA': '81000', 'EGO': '81000', 'ECO ORINA': '81000',
        'GLUCOSA': '82947', 'GLU': '82947',
        'HGT': '82948', 'HEMOGLUCOTEST': '82948', 'HEMOGLUCOSTEST': '82948',
        'CREATININA': '82565', 'CR': '82565', 'CREA': '82565',
        'UREA': '84520', 'UREA N': '84520', 'BUN': '84520',
        'FA': '84075', 'LAC': '83605', 'LACTATO': '83605',
        'BT': '82247', 'BD': '82248', 'BF': '82251', 'BI': '82251', 'BILIRRUBINAS': '82251',
        'NA': '84295', 'K': '84132', 'CL': '82435', 'ELP': 'B0044', 'ELECTROLITOS': 'B0044', 'ELECTROLITOS SERICOS': 'B0044',
        'CA': '82310', 'CALCIO': '82310', 'CA++': '82330', 'CALCIO IONIZADO': '82330',
        'P': '84100', 'FOSFORO': '84100',
        'TSH': '84443', 'GYF': '86900.01', 'GYF RH': '86900.01', 'GS': '86900.01',
        'AGA': '82803.01', 'AGA VENOSO': '82803',
        'TP': '85610', 'INR': '85610', 'TTP': '85730',
        'PERFIL HEPATICO': 'B0042', 'PERFIL RENAL': 'B0047', 'NEONATO': 'B0070', 'PERFIL NEONATO': 'B0070'
      };

  const CATALOGO_AREA = { ...(IS_IMG ? CATALOGO_IMAGENOLOGIA_FALLBACK : CATALOGO_PATOLOGIA_FALLBACK) };
  const CATALOGO_META = {};
  let SEARCH_INDEX = [];

  function getDiccionarioCustom() {
    try {
      const parsed = JSON.parse(localStorage.getItem(LS.DICCIONARIO) || '{}');
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  function getNombreCatalogo(codigo) {
    if (!codigo) return '';
    const custom = getDiccionarioCustom();
    return custom[codigo] || CATALOGO_AREA[codigo] || '';
  }

  function guardarEnDiccionario(codigo, nombre) {
    if (!codigo) return;
    const dic = getDiccionarioCustom();
    const limpio = String(nombre || '').trim().toUpperCase();
    if (!limpio) {
      delete dic[codigo];
    } else {
      dic[codigo] = limpio;
    }
    localStorage.setItem(LS.DICCIONARIO, JSON.stringify(dic));
    try { window.dispatchEvent(new CustomEvent('sgss-presets-dirty')); } catch {}
    rebuildSearchIndex();
  }

  function getUsageFreqMap() {
    try {
      const p = JSON.parse(localStorage.getItem(LS.USAGE_FREQ) || '{}');
      return p && typeof p === 'object' && !Array.isArray(p) ? p : {};
    } catch { return {}; }
  }

  function registrarUsoCodigo(codigo) {
    const cod = String(codigo || '').trim().toUpperCase();
    if (!cod || cod.length < 3) return;
    try {
      const map = getUsageFreqMap();
      map[cod] = Math.min(200, (Number(map[cod]) || 0) + 1);
      localStorage.setItem(LS.USAGE_FREQ, JSON.stringify(map));
    } catch {}
  }

  function getPackCodesSet() {
    const set = new Set();
    try {
      const packs = getTodosLosPaquetes();
      Object.keys(packs).forEach(k => {
        const arr = packs[k];
        if (!Array.isArray(arr)) return;
        arr.forEach(it => {
          const c = String((it && it.codigo) || '').trim().toUpperCase();
          if (c) set.add(c);
        });
      });
    } catch {}
    return set;
  }

  function rebuildSearchIndex() {
    const custom = getDiccionarioCustom();
    const merged = { ...CATALOGO_AREA, ...custom };
    SEARCH_INDEX = Object.entries(merged).map(([codigo, nombre]) => {
      const meta = CATALOGO_META[codigo] || {};
      const upperNom = String(nombre || '').toUpperCase();
      const esPerfil = !IS_IMG && (meta.tipo === 'PERFIL' || codigo.startsWith('B') || codigo.startsWith('800') || upperNom.includes('PERFIL') || upperNom.includes('BATERIA'));
      const basePeso = Math.max(PESOS_PRIORITARIOS[codigo] || 0, Number(meta.peso) || 50);
      const normNombre = normText(nombre);
      const normCorto = meta.corto ? normText(meta.corto) : '';
      const normAlias = Array.isArray(meta.alias) ? meta.alias.map(a => normText(a)).filter(Boolean) : [];
      const aliasBlob = normAlias.join(' ');
      const firstWord = normCorto.split(/[\s,;(/-]+/)[0] || normNombre.split(/[\s,;(/-]+/)[0] || '';
      const modalidad = IS_IMG ? (meta.modalidad || obtenerModalidadImagen(codigo, nombre).label) : '';
      const parts = [modalidad, normCorto, normNombre, aliasBlob].filter(Boolean);
      return {
        codigo,
        normCodigo: normText(codigo),
        nombre: String(nombre || ''),
        corto: meta.corto || '',
        normNombre,
        normCorto,
        normAlias,
        searchBlob: parts.join(' '),
        firstWord,
        esPerfil,
        peso: basePeso
      };
    });
  }

  function obtenerModalidadImagen(codigo, nombre) {
    const cod = String(codigo || '').trim().toUpperCase();
    const metaMod = CATALOGO_META[cod] && CATALOGO_META[cod].modalidad;
    if (metaMod) {
      return { label: metaMod, cls: `al-mod-${metaMod.toLowerCase()}` };
    }
    const t = normText(nombre);
    if (t.includes('DOPPLER')) return { label: 'DOP', cls: 'al-mod-dop' };
    if (t.includes('MAMOGRAF')) return { label: 'MAMO', cls: 'al-mod-mamo' };
    if (t.includes('DENSITOMETR')) return { label: 'DENS', cls: 'al-mod-dens' };
    if (t.includes('ECOGRAF') || t.includes('ULTRASON')) return { label: 'ECO', cls: 'al-mod-eco' };
    if (t.includes('RESONANCIA') || /\bRMN?\b/.test(t)) return { label: 'RMN', cls: 'al-mod-rmn' };
    if (t.includes('TOMOGRAF') || /\bANGIO\s*TAC\b/.test(t) || /\b(TAC|TEM|TEP)\b/.test(t)) return { label: 'TAC', cls: 'al-mod-tac' };
    if (t.includes('ANGIOGRAF') || t.includes('ARTERIOGRAF') || t.includes('AORTOGRAF') || t.includes('VENOGRAF') || t.includes('FLEBOGRAF')) return { label: 'ANG', cls: 'al-mod-ang' };
    if (t.includes('GAMMAGRAF') || t.includes('CENTELLO') || t.includes('SPECT') || cod.startsWith('78')) return { label: 'MN', cls: 'al-mod-mn' };
    if (t.includes('RADIOTERAP') || t.includes('TELETERAP') || t.includes('BRAQUITERAP') || t.includes('DOSIMETR') || cod.startsWith('77')) return { label: 'RT', cls: 'al-mod-rt' };
    if (t.includes('BIOPSIA') || t.includes('INSERCION') || t.includes('REMPLAZO') || t.includes('RETIRO') || t.includes('DRENAJE') || t.includes('CATETER') || t.includes('FLUOROSCOP') || t.includes('PERCUTAN')) return { label: 'PROC', cls: 'al-mod-proc' };
    if (t.includes('RADIOLOG') || t.includes('RADIOGRAF') || t.includes('RAYOS X') || /\bRX\b/.test(t) || t.includes('INCIDENCIA') || t.includes('VISTAS') || /^7[0-4]/.test(cod)) return { label: 'RX', cls: 'al-mod-rx' };
    if (cod.startsWith('76')) return { label: 'ECO', cls: 'al-mod-eco' };
    if (cod.startsWith('75')) return { label: 'ANG', cls: 'al-mod-ang' };
    return { label: 'PROC', cls: 'al-mod-proc' };
  }

  const MUESTRA_ORDER = ['SANG', 'ORI', 'HEC', 'ESP', 'LCR', 'LIQ', 'SEC', 'GEN', 'PERF'];
  const MUESTRA_META = {
    SANG: { cls: 'al-mue-sang', title: 'Sangre / Suero / Plasma' },
    ORI:  { cls: 'al-mue-ori',  title: 'Orina' },
    HEC:  { cls: 'al-mue-hec',  title: 'Heces / Coprológico' },
    ESP:  { cls: 'al-mue-esp',  title: 'Esputo / BK' },
    LCR:  { cls: 'al-mue-lcr',  title: 'Líquido Cefalorraquídeo (LCR)' },
    LIQ:  { cls: 'al-mue-liq',  title: 'Líquido Corporal (Pleural/Ascítico/etc.)' },
    SEC:  { cls: 'al-mue-sec',  title: 'Secreción / Hisopado' },
    GEN:  { cls: 'al-mue-gen',  title: 'Genética / Biología Molecular' },
    PERF: { cls: 'al-mue-perf', title: 'Perfil / Batería (múltiples pruebas)' }
  };

  function getMuestrasCustom() {
    try {
      const p = JSON.parse(localStorage.getItem(LS.MUESTRA_CUSTOM) || '{}');
      return p && typeof p === 'object' && !Array.isArray(p) ? p : {};
    } catch { return {}; }
  }

  function obtenerMuestraLab(codigo, nombre, esPerfil) {
    const cod = String(codigo || '').trim().toUpperCase();
    const custom = getMuestrasCustom()[cod];
    if (custom && MUESTRA_META[custom]) return { label: custom, ...MUESTRA_META[custom] };

    const metaMuestra = CATALOGO_META[cod] && CATALOGO_META[cod].muestra;
    if (metaMuestra && MUESTRA_META[metaMuestra]) return { label: metaMuestra, ...MUESTRA_META[metaMuestra] };

    if (esPerfil) return { label: 'PERF', ...MUESTRA_META.PERF };
    const t = normText(nombre);
    if (/\b(LCR|CEFALORRAQ\w*)\b/.test(t)) return { label: 'LCR', ...MUESTRA_META.LCR };
    if (/\b(ORINA|URINARI\w*|UROCULT\w*|MICCION)\b/.test(t)) return { label: 'ORI', ...MUESTRA_META.ORI };
    if (/\b(HECES|FECAL\w*|COPRO\w*|PARASITOL\w*|THEVENON|ROTAVIRUS|SANGRE OCULTA)\b/.test(t)) return { label: 'HEC', ...MUESTRA_META.HEC };
    if (/\b(ESPUTO|BACILOSC\w*|BK)\b/.test(t)) return { label: 'ESP', ...MUESTRA_META.ESP };
    if (/\b(LIQUIDO|PLEURAL|ASCIT\w*|SINOVIAL|PERITON\w*|AMNIOTIC\w*)\b/.test(t)) return { label: 'LIQ', ...MUESTRA_META.LIQ };
    if (/\b(SECRECION\w*|HISOPADO|FARINGE\w*|VAGINAL|URETRAL|EXUDADO|HERIDA)\b/.test(t)) return { label: 'SEC', ...MUESTRA_META.SEC };
    if (/\b(ANALISIS GENETICO|GENETICA|MUTACION\w*|ADN|DNA|CARIOTIPO|SECUENCIA GENETICA)\b/.test(t)) return { label: 'GEN', ...MUESTRA_META.GEN };
    return { label: 'SANG', ...MUESTRA_META.SANG };
  }

  function rotarMuestraCodigo(codigo) {
    if (!codigo || IS_IMG) return;
    const datos = obtenerDatosAnalisis(codigo);
    const actual = obtenerMuestraLab(codigo, datos.texto, datos.esPerfil).label;
    const next = MUESTRA_ORDER[(MUESTRA_ORDER.indexOf(actual) + 1) % MUESTRA_ORDER.length];
    const map = getMuestrasCustom();
    map[codigo] = next;
    localStorage.setItem(LS.MUESTRA_CUSTOM, JSON.stringify(map));
    playSound('pop');
    renderLista();
    notificarEstadoTemporal(`Muestra [${codigo}] -> ${next} (${MUESTRA_META[next].title})`);
  }

  function renderBadgeTipo(codigo, nombre, esPerfil, rowIdx = -1) {
    if (IS_IMG) {
      const mod = obtenerModalidadImagen(codigo, nombre);
      return `<span class="al-badge-mod ${mod.cls}">${mod.label}</span>`;
    }
    const mue = obtenerMuestraLab(codigo, nombre, esPerfil);
    const dataAttr = rowIdx >= 0 ? ` data-cod="${escapeHtml(codigo)}"` : '';
    const tip = rowIdx >= 0 ? `${mue.title} (Clic derecho para cambiar)` : mue.title;
    return `<span class="al-badge-mod ${mue.cls}"${dataAttr} title="${escapeHtml(tip)}">${mue.label}</span>`;
  }

  function obtenerDatosAnalisis(codigo) {
    if (!codigo || codigo.length < 3) return { emoji: '⚠️', texto: 'Código vacío o inválido', esPerfil: false, conocido: false };
    const nombre = getNombreCatalogo(codigo);
    const meta = CATALOGO_META[codigo] || {};
    const esPerfil = !IS_IMG && (meta.tipo === 'PERFIL' || codigo.startsWith('B') || codigo.startsWith('800') || nombre.includes('PERFIL') || nombre.includes('BATERIA'));
    if (!nombre) return { emoji: '❓', texto: 'Código CPS no registrado en catálogo local', esPerfil, conocido: false };
    return { emoji: AREA_META.emojiBase, texto: nombre, esPerfil, conocido: true };
  }

  function formatearValorCelda(codigo) {
    if (!codigo) return '';
    if (getViewMode() === 'name') {
      const nombre = getNombreCatalogo(codigo);
      return nombre || codigo;
    }
    return codigo;
  }

  function buscarEnCatalogoDetallado(rawQuery, limit = 12) {
    const q = normText(rawQuery);
    const usageFreq = getUsageFreqMap();
    const packCodes = getPackCodesSet();
    const totalCatalogo = SEARCH_INDEX.length;
    const esFrecuente = item => Number(item.peso) >= PESO_FRECUENTE_MIN ||
      (Number(usageFreq[item.codigo]) || 0) > 0 || packCodes.has(item.codigo);
    const totalFrecuentes = SEARCH_INDEX.reduce((acc, it) => acc + (esFrecuente(it) ? 1 : 0), 0);

    if (!q) {
      const freqItems = SEARCH_INDEX.filter(esFrecuente);
      const base = freqItems.length > 0 ? freqItems : SEARCH_INDEX;
      const ordenados = base.slice().sort((a, b) => {
        const fa = Number(usageFreq[a.codigo]) || 0;
        const fb = Number(usageFreq[b.codigo]) || 0;
        if (fb !== fa) return fb - fa;
        if (b.peso !== a.peso) return b.peso - a.peso;
        return (a.corto || a.nombre).length - (b.corto || b.nombre).length;
      });
      return { results: ordenados.slice(0, limit), scopeAplicado: freqItems.length > 0 ? 'freq' : 'fallback', totalCatalogo, totalFrecuentes };
    }

    // Detectar intención explícita de contraste en Imagenología (con contraste vs sin contraste)
    const wantsWithContrast = IS_IMG && (/\bCON\s+(?:MATERIAL(?:ES)?\s+DE\s+)?CONTRASTE\b|\bC\/C\b|\bCC\b/.test(q));
    const wantsWithoutContrast = IS_IMG && (/\bSIN\s+(?:MATERIAL(?:ES)?\s+DE\s+)?CONTRASTE\b|\bS\/C\b|\bSC\b/.test(q));
    const STOP_TOKENS = new Set(['DE', 'DEL', 'LA', 'EL', 'EN', 'CON', 'SIN', 'POR', 'PARA', 'LOS', 'LAS']);

    const tokens = q.split(/\s+/).filter(t => {
      if (STOP_TOKENS.has(t)) return false;
      return t.length >= 2 || Boolean(ALIAS_CLINICOS[t]);
    });
    const results = [];

    for (const item of SEARCH_INDEX) {
      let score = 0;

      if (ALIAS_EXACTO_CODIGO[q] === item.codigo) {
        score += 950;
      }

      if (item.normCodigo === q) {
        score += 1400;
      } else if (item.normCodigo.startsWith(q)) {
        score += 720;
      } else if (q.length >= 3 && item.normCodigo.includes(q)) {
        score += 340;
      }

      if (item.normNombre === q) {
        score += 1100;
      } else if (item.normNombre.startsWith(q)) {
        score += 480;
      } else if (item.firstWord.startsWith(q) && q.length >= 3) {
        score += 390;
      } else if (item.normNombre.includes(q)) {
        score += 220;
      }

      // El nombre corto (CORTO) es la clave clínica más usada por el médico
      if (item.normCorto) {
        if (item.normCorto === q) score += 1050;
        else if (item.normCorto.startsWith(q)) score += 620;
        else if (q.length >= 3 && item.normCorto.includes(q)) score += 360;
      }
      // Alias exactos (ej: BHC, EGO, TAC CEREBRO)
      if (item.normAlias && item.normAlias.length) {
        let aliasExact = false, aliasStarts = false, aliasIncl = false;
        for (const al of item.normAlias) {
          if (al === q) { aliasExact = true; break; }
          if (q.length >= 3 && al.startsWith(q)) aliasStarts = true;
          else if (q.length >= 3 && al.includes(q)) aliasIncl = true;
        }
        if (aliasExact) score += 980;
        else if (aliasStarts) score += 430;
        else if (aliasIncl) score += 180;
      }

      if (tokens.length > 0) {
        let matched = 0;
        let boundaryBonus = 0;
        for (const tok of tokens) {
          const candidates = [...(ALIAS_CLINICOS[tok] || []), tok];
          let tokHit = false;
          for (const cand of candidates) {
            if (item.normCodigo === cand || item.normCodigo.startsWith(cand)) {
              tokHit = true;
              boundaryBonus += 50;
              break;
            }
            const pos = item.searchBlob.indexOf(cand);
            if (pos !== -1) {
              tokHit = true;
              if (pos === 0) boundaryBonus += 55;
              else if (/[\s,;(/-]/.test(item.searchBlob[pos - 1])) boundaryBonus += 32;
              break;
            }
          }
          if (tokHit) matched++;
        }

        if (matched === tokens.length) {
          score += 240 + boundaryBonus;
        } else if (tokens.length > 1 && matched >= Math.ceil(tokens.length * 0.7)) {
          score += 55 * matched;
        } else if (!item.normCodigo.includes(q) && !item.normNombre.includes(q) && !item.normCorto.includes(q)) {
          score = 0;
        }
      }

      if (score > 0) {
        // Priorizar coincidencia exacta de modalidad de contraste cuando el médico la especifica
        if (wantsWithContrast || wantsWithoutContrast) {
          const hasSin = /\bSIN\s+(?:MATERIAL(?:ES)?\s+DE\s+)?CONTRASTE\b/.test(item.normNombre);
          const hasCon = /\bCON\s+(?:MATERIAL(?:ES)?(?:\(ES\))?\s+DE\s+)?CONTRASTE\b|\bSEGUID[OA]\s+(?:DE|POR)\s+MATERIAL/.test(item.normNombre);
          if (wantsWithContrast && !wantsWithoutContrast) {
            if (hasCon && !hasSin) score += 320;
            else if (hasCon && hasSin) score += 120;
            else if (hasSin && !hasCon) score -= 260;
          } else if (wantsWithoutContrast && !wantsWithContrast) {
            if (hasSin && !hasCon) score += 320;
            else if (hasCon && !hasSin) score -= 260;
          }
        }

        // Peso clínico (frecuentes primero) + aprendizaje por uso local + códigos de tus paquetes
        const freqHits = Number(usageFreq[item.codigo]) || 0;
        const freqBonus = freqHits > 0 ? Math.min(140, Math.round(Math.log2(freqHits + 1) * 16)) : 0;
        const mioBonus = packCodes.has(item.codigo) ? 60 : 0;
        score += item.peso * 5 + freqBonus + mioBonus;
        score -= Math.min(42, item.normNombre.length * 0.06);
        results.push({ ...item, score });
      }
    }

    results.sort((a, b) => b.score - a.score || b.peso - a.peso || a.normNombre.length - b.normNombre.length);

    // Automático: primero los frecuentes; si no alcanzan, se completan con el catálogo completo
    const soloFrecuentes = results.filter(esFrecuente);
    const resto = results.filter(it => !esFrecuente(it));
    let scopeAplicado = 'fallback';
    let finales = results;
    if (soloFrecuentes.length > 0) {
      scopeAplicado = resto.length > 0 && soloFrecuentes.length < limit ? 'mixed' : 'freq';
      finales = resto.length > 0 && soloFrecuentes.length < limit
        ? soloFrecuentes.concat(resto)
        : soloFrecuentes;
    }
    return { results: finales.slice(0, limit), scopeAplicado, totalCatalogo, totalFrecuentes };
  }

  function buscarEnCatalogo(rawQuery, limit = 12) {
    return buscarEnCatalogoDetallado(rawQuery, limit).results;
  }

  function resolverEntradaLab(rawInput, currentCodigo = '') {
    const str = String(rawInput || '').trim().toUpperCase();
    if (!str) return '';

    const bracketMatch = str.match(/\[([A-Z]?\d{4,6}(?:\.\d{1,2})?[A-Z]?)\]\s*$/i);
    if (bracketMatch) return bracketMatch[1].toUpperCase();

    const directCod = str.match(/^([A-Z]?\d{4,6}(?:\.\d{1,2})?[A-Z]?)$/i);
    if (directCod) return directCod[1].toUpperCase();

    const embeddedCod = str.match(/\b([A-Z]?\d{4,6}(?:\.\d{1,2})?[A-Z]?)\b/i);
    if (embeddedCod && getNombreCatalogo(embeddedCod[1].toUpperCase())) {
      return embeddedCod[1].toUpperCase();
    }

    const hits = buscarEnCatalogo(str, 1);
    if (hits.length > 0 && hits[0].score >= 250) {
      return hits[0].codigo;
    }

    if (embeddedCod && embeddedCod[1].length >= 4) {
      return embeddedCod[1].toUpperCase();
    }
    return currentCodigo || str;
  }

  // ==========================================
  // 4. PAQUETES, HISTORIAL (UNDO/REDO) Y SELECCIÓN
  // ==========================================
  const PAQUETES_DEFECTO_POR_AREA = {
    patologia: {
      'EMERGENCIA': [
        { codigo: '85025' }, { codigo: '82947' }, { codigo: '84520' }, { codigo: '82565' },
        { codigo: '86140' }, { codigo: '84132' }, { codigo: '84295' }, { codigo: '81000' }
      ],
      'HEPÁTICO': [{ codigo: 'B0042' }, { codigo: '85610' }],
      'PREQUIRÚRGICO': [{ codigo: 'B0001' }, { codigo: '81000' }],
      'METABÓLICO': [{ codigo: '82947' }, { codigo: '83036' }, { codigo: 'B0008' }, { codigo: '82565' }],
      'GESTANTE': [{ codigo: 'B0011' }, { codigo: '81000' }]
    },
    imagenologia: {
      'TÓRAX': [{ codigo: '71010' }, { codigo: '71020' }],
      'ABDOMEN': [{ codigo: '74000' }, { codigo: '76700' }, { codigo: '76770.01' }],
      'TRAUMA': [{ codigo: '70250' }, { codigo: '72170' }, { codigo: '73560' }, { codigo: '73600' }],
      'NEURO': [{ codigo: '70450' }, { codigo: '71250' }, { codigo: '74150' }],
      'GINECO': [{ codigo: '76814' }, { codigo: '76856' }]
    }
  };

  const PAQUETES_DEFECTO = PAQUETES_DEFECTO_POR_AREA[AREA] || PAQUETES_DEFECTO_POR_AREA.patologia;

  function normalizarItem(x) {
    return {
      codigo: String((x && x.codigo) || '').trim().toUpperCase(),
      indicacion: String((x && x.indicacion) || '').trim(),
      omitido: Boolean(x && x.omitido)
    };
  }

  function getDeletedDefaults() {
    try {
      const arr = JSON.parse(localStorage.getItem(LS.DELETED_DEFAULTS) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  function getCustomPacksMap() {
    try {
      const parsed = JSON.parse(localStorage.getItem(LS.CUSTOM_PACKS) || '{}');
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  function getTodosLosPaquetes() {
    const custom = getCustomPacksMap();
    const combinados = {};
    Object.keys(custom).forEach(k => {
      if (k && k !== '⚡ TEMP' && Array.isArray(custom[k])) combinados[k] = custom[k].map(normalizarItem);
    });
    if (Array.isArray(custom['⚡ TEMP']) && custom['⚡ TEMP'].length) {
      combinados['⚡ TEMP'] = custom['⚡ TEMP'].map(normalizarItem);
    } else {
      combinados['⚡ TEMP'] = [EMPTY_ROW()];
    }
    return combinados;
  }

  function cargarPaquetesSugeridos() {
    if (bloqueadoPorInyeccion()) return;
    if (!confirm('¿Deseas cargar los paquetes base? Se agregarán sin borrar tus paquetes actuales.')) return;
    const custom = getCustomPacksMap();
    let added = 0;
    Object.keys(PAQUETES_DEFECTO).forEach(k => {
      if (!custom[k] && Array.isArray(PAQUETES_DEFECTO[k])) {
        custom[k] = PAQUETES_DEFECTO[k].map(normalizarItem);
        added++;
      }
    });
    localStorage.setItem(LS.CUSTOM_PACKS, JSON.stringify(custom));
    localStorage.setItem(LS.DELETED_DEFAULTS, JSON.stringify([]));
    playSound(added > 0 ? 'done' : 'pop');
    renderTabs();
    renderLista();
    actualizarBotonInicioSegunSGSS();
    notificarEstadoTemporal(added > 0 ? `${added} paquetes base cargados` : 'Los paquetes base ya están cargados');
  }

  function clonarItems(nombre) {
    const packs = getTodosLosPaquetes();
    const list = (packs[nombre] || packs['⚡ TEMP']).map(normalizarItem);
    return list.length ? list : [EMPTY_ROW()];
  }

  function getPaqueteActual() {
    const packs = getTodosLosPaquetes();
    const g = sessionStorage.getItem(STORAGE.paquete);
    if (g && packs[g]) return g;
    const last = localStorage.getItem(LS.LAST_PACK);
    if (last && packs[last]) return last;
    return '⚡ TEMP';
  }
  function setPaqueteActual(nombre) {
    sessionStorage.setItem(STORAGE.paquete, nombre);
    localStorage.setItem(LS.LAST_PACK, nombre);
  }

  // ==========================================
  // 4.1 REINICIO POR PACIENTE NUEVO (BORRADOR + HISTORIAL)
  // ==========================================
  function leerCampoPaciente(sel) {
    const el = document.querySelector(sel);
    if (!el) return '';
    const val = el.tagName === 'INPUT' ? el.value : el.textContent;
    return String(val || '').replace(/\s+/g, ' ').trim();
  }

  function obtenerFirmaPacienteLab() {
    let nombre = leerCampoPaciente('#MPW0009TXBAPENOM');
    if (!nombre && document.body) {
      const m = (document.body.textContent || '').match(/Apellidos y Nombres\s*:\s*([^\n\r]+)/i);
      if (m) nombre = m[1].replace(/\s+/g, ' ').trim().slice(0, 80);
    }
    const acto = leerCampoPaciente('#_ACTMEDNUM, input[name="_ACTMEDNUM"], span[id*="ACTMEDNUM"]');
    const partes = [nombre, acto].filter(Boolean);
    return `${location.pathname}|${partes.join('|')}`;
  }

  function reiniciarBorradorSiCambioPaciente() {
    let firma = '';
    try { firma = obtenerFirmaPacienteLab(); } catch { return false; }
    const previa = sessionStorage.getItem(STORAGE.paciente);
    if (previa === firma) return false;

    const tienePanel = Boolean(document.getElementById('al-panel'));
    if (getActivo()) {
      if (tienePanel) {
        detenerEmergencia(-1, true);
      } else {
        sessionStorage.removeItem(STORAGE.activo);
        sessionStorage.removeItem(STORAGE.queue);
      }
    }

    // Renovar solo BORRADOR y el historial de la sesión; los paquetes guardados no se tocan
    persistPackOnly([EMPTY_ROW()], '⚡ TEMP');
    [STORAGE.items, STORAGE.notes, STORAGE.hist_stack, STORAGE.hist_ptr, STORAGE.queue,
     STORAGE.activo, STORAGE.idx, STORAGE.fase, FAILED_SET_KEY, DEBUG_LOG_KEY]
      .forEach(k => { try { sessionStorage.removeItem(k); } catch {} });
    ignorarGrillaSGSS = false;
    lastErrorIdx = -1;
    clearSelection();

    const pack = getPaqueteActual();
    const base = pack === '⚡ TEMP' ? [EMPTY_ROW()] : clonarItems(pack);
    setItems(base);
    if (tienePanel) {
      closeAutocomplete();
      pushHistory(base, pack, 'Nuevo paciente');
      renderTabs();
      renderLista();
      actualizarBotonInicioSegunSGSS();
      notificarEstadoTemporal('👤 Paciente nuevo · Borrador e historial reiniciados');
    }
    try { sessionStorage.setItem(STORAGE.paciente, firma); } catch {}
    return true;
  }

  function getItems() {
    try {
      const raw = sessionStorage.getItem(STORAGE.items);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length) return arr.map(normalizarItem);
      }
    } catch {}
    const base = clonarItems(getPaqueteActual());
    setItems(base);
    return base;
  }
  function setItems(items) {
    const clean = (items && items.length ? items : [EMPTY_ROW()]).map(normalizarItem);
    sessionStorage.setItem(STORAGE.items, JSON.stringify(clean));
  }

  function getOpenNotes() {
    try {
      const arr = JSON.parse(sessionStorage.getItem(STORAGE.notes) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }
  function setOpenNotes(arr) {
    sessionStorage.setItem(STORAGE.notes, JSON.stringify(Array.from(new Set(arr))));
  }

  // Historial Undo / Redo (hasta 30 pasos por pestaña)
  function getHistoryStack() {
    try {
      const arr = JSON.parse(sessionStorage.getItem(STORAGE.hist_stack) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }
  function getHistoryPtr() {
    const n = parseInt(sessionStorage.getItem(STORAGE.hist_ptr) || '-1', 10);
    return Number.isFinite(n) ? n : -1;
  }
  function pushHistory(items, packName, label = '') {
    try {
      let stack = getHistoryStack();
      let ptr = getHistoryPtr();
      if (ptr >= 0 && ptr < stack.length - 1) {
        stack = stack.slice(0, ptr + 1);
      }
      const snap = { pack: packName, items: items.map(normalizarItem), label };
      const prev = stack[stack.length - 1];
      if (prev && prev.pack === snap.pack && JSON.stringify(prev.items) === JSON.stringify(snap.items)) return;
      stack.push(snap);
      if (stack.length > 30) stack = stack.slice(stack.length - 30);
      sessionStorage.setItem(STORAGE.hist_stack, JSON.stringify(stack));
      sessionStorage.setItem(STORAGE.hist_ptr, String(stack.length - 1));
    } catch {}
  }

  function persistPackOnly(itemsArray, packName) {
    const custom = getCustomPacksMap();
    custom[packName] = itemsArray.map(normalizarItem);
    localStorage.setItem(LS.CUSTOM_PACKS, JSON.stringify(custom));
    try { window.dispatchEvent(new CustomEvent('sgss-presets-dirty')); } catch {}
  }

  function autoGuardar(itemsArray, paqueteDestino = null, histLabel = 'Edición') {
    const clean = (itemsArray && itemsArray.length ? itemsArray : [EMPTY_ROW()]).map(normalizarItem);
    const nom = paqueteDestino || getPaqueteActual();
    persistPackOnly(clean, nom);
    if (!paqueteDestino || paqueteDestino === getPaqueteActual()) {
      setItems(clean);
    }
    pushHistory(clean, nom, histLabel);
  }

  function undo() {
    if (bloqueadoPorInyeccion()) return;
    const stack = getHistoryStack();
    const ptr = getHistoryPtr();
    if (ptr <= 0 || !stack[ptr - 1]) {
      notificarEstadoTemporal('↩️ Sin más cambios para deshacer');
      return;
    }
    const target = stack[ptr - 1];
    sessionStorage.setItem(STORAGE.hist_ptr, String(ptr - 1));
    setPaqueteActual(target.pack);
    setItems(target.items);
    persistPackOnly(target.items, target.pack);
    clearSelection();
    playSound('pop');
    renderTabs();
    renderLista();
    actualizarBotonInicioSegunSGSS();
    notificarEstadoTemporal('↩️ Deshacer aplicado');
  }

  function redo() {
    if (bloqueadoPorInyeccion()) return;
    const stack = getHistoryStack();
    const ptr = getHistoryPtr();
    if (ptr < 0 || ptr >= stack.length - 1 || !stack[ptr + 1]) {
      notificarEstadoTemporal('↪️ Sin más cambios para rehacer');
      return;
    }
    const target = stack[ptr + 1];
    sessionStorage.setItem(STORAGE.hist_ptr, String(ptr + 1));
    setPaqueteActual(target.pack);
    setItems(target.items);
    persistPackOnly(target.items, target.pack);
    clearSelection();
    playSound('pop');
    renderTabs();
    renderLista();
    actualizarBotonInicioSegunSGSS();
    notificarEstadoTemporal('↪️ Rehacer aplicado');
  }

  function clearSelection() {
    selectedRowIndices = new Set();
    selectionAnchorIdx = -1;
  }

  function clampSelection(len) {
    const next = new Set();
    selectedRowIndices.forEach(i => { if (i >= 0 && i < len) next.add(i); });
    selectedRowIndices = next;
    if (selectionAnchorIdx >= len) selectionAnchorIdx = len - 1;
  }

  // Detección de códigos CPS ya grabados en la tabla SGSS (cola diferencial anti-duplicados)
  function esTablaIgnorableLab(el) {
    const tbl = el && el.closest ? el.closest('table') : null;
    if (!tbl) return false;
    if (tbl.offsetParent === null) return true;
    return /PLANTILLA|SOLEXAGEN|HIST|ANTEC/i.test(tbl.id || '');
  }

  function obtenerCodigosGrabadosSGSS() {
    const grabados = new Set();
    if (ignorarGrillaSGSS) return grabados;
    const rows = queryAllUnique(SELECTORS.grillaSolicitados);
    for (const tr of rows) {
      if (esTablaIgnorableLab(tr)) continue;
      const tds = tr.querySelectorAll('td');
      if (!tds || tds.length < 2) continue;
      for (let k = 0; k < Math.min(3, tds.length); k++) {
        const txt = (tds[k].innerText || tds[k].textContent || '').trim().toUpperCase();
        if (/^[A-Z]?\d{4,6}(?:\.\d{1,2})?[A-Z]?$/.test(txt)) {
          grabados.add(txt);
        }
      }
    }
    document.querySelectorAll('span[id*="CPSCOD_"], input[id*="CPSCOD_"], input[name*="CPSCOD_"], input[name*="SOLEXDCPSCOD_"], input[id*="SOLEXDCPSCOD_"]').forEach(el => {
      if (esTablaIgnorableLab(el)) return;
      const v = (el.value || el.textContent || '').trim().toUpperCase();
      if (/^[A-Z]?\d{4,6}(?:\.\d{1,2})?[A-Z]?$/.test(v)) grabados.add(v);
    });
    return grabados;
  }

  function contarActivos(itemsArray = null) {
    const arr = itemsArray || getItems();
    return arr.filter(x => !x.omitido && x.codigo.trim().length >= 3).length;
  }

  function textoResumenEstado() {
    if (selectedRowIndices.size > 0) {
      return `☑ ${selectedRowIndices.size} sel. · Ctrl+C copiar · Supr borrar`;
    }
    const items = getItems();
    const activos = contarActivos(items);
    const grabados = obtenerCodigosGrabadosSGSS();
    const yaEnSGSS = items.filter(x => !x.omitido && x.codigo && grabados.has(x.codigo)).length;
    if (yaEnSGSS > 0) {
      return `Listo · ${activos} activos · ${yaEnSGSS} ya en ESSI`;
    }
    return `Listo · ${activos} activo${activos === 1 ? '' : 's'} · ${SEARCH_INDEX.length} en catálogo`;
  }

  // ==============================================================
  // 4B. CLASIFICADOR COMPARTIDO LAB <-> IMÁGENES (VARITA MÁGICA)
  // ==============================================================
  const EXAM_IMG_PATTERNS = /\b(RXTX|RXTORAX|RX|RADIOGRAF|RAYOS\s+X|ECOGRAF|ECOENCEFALOGRAF|ECOCARDIO|ECOTRANSFONTANELAR|TRANSFONTANELAR|ETT|TAC|TEM|ANGIOTAC|ANGIOTEM|ANGIO\s+TAC|TOMOGRAF|RMN|RM|RESONANCIA|MAMOGRAF|DENSITOMETR|DOPPLER|USG)\b/i;
  const EXAM_LAB_PATTERNS = /\b(HMG|HEMOGRAMA|HGMA|HEMO|HTO|HEMATOCRITO|HB|HEMOGLOBINA|PLQ|PLAQ|PLAQUETAS|PCR|PCT|PROCALCITONINA|VSG|HEMOCULTIVO|HEMOC|UROCULTIVO|COPROCULTIVO|CULTIVO|ORINA|EGO|EX\s*ORINA|AGA|GASOMETR|LAC|LACTATO|GLU|GLUCOSA|HGT|HEMOGLUCOTEST|HEMOGLUCOSTEST|CREA|CREATININA|CR|UREA|BUN|TGO|AST|TGP|ALT|FA|GGT|FOSFATASA|BT|BD|BI|BF|BILIRRUBIN|TP|INR|TTP|PROTROMBINA|TROMBOPLASTINA|NA|SODIO|K|POTASIO|CL|CLORURO|CLORO|CA|CALCIO|P|FOSFORO|ELP|ELECTROLIT|TSH|T4L|T4|T3|GYF|GRUPO\s+SANGUINEO|FACTOR\s+RH|BK|BASILOSCOP|BACILOSCOP|FROTIS|PERFIL\s+(?:HEPATIC|RENAL|LIPIDIC|COAGULAC|ANEMIA|NEONAT|BASIC|QUIRURG|TOPICO)|PERFIL)\b/i;
  const EXAM_NOISE_CPT_RE = /\b(36416|94760|99091|96905|94799\.02|36000|90782|96545\.01|99188\.01|99199\.11|99206\.01|99207\.03|99209\.04|99401\.02|99436\.02|99460|99477|C700[1-3])\b/i;
  const EXAM_STOP_WORDS_RE = /\b(DIETA|CFV|CSV|OSA|NPO|BALANCE|REPOSO|AVISAR|RETIRAR|RETIRO|OXIGENO|O2|CBN|FIO2|FI02|SPO2|SP02|SATO2|SAT02|RP|INDICACIONES|INTERCONSULTA|TAMIZAJE\s+ROP|TAMIZAJE\s+NEONATAL|PULSO\s*OXIMETRIA|PULSIOXIMETRIA|CURACION|MU[NÑ]ON|CUIDADOS\s+GENERALES|VACUNAS|VIT(?:AMINA)?\s*K|PARACETAMOL|GENTAMICINA|CEFALEXINA|DEXAMETASONA|DX\s*\d+%|DEXTROSA|SOG|CVP|FT|FOTOTERAPIA|PO\s*\+\s*PG|PO\s+Y\s+PG|LME|LMD|FM|DIU|DEP|VIG|CPP|ATB)\b/i;

  function normalizarSegmentoExamen(raw) {
    let s = String(raw || '').toUpperCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    s = s.replace(/\(\s*SOL\.?\s*[^)]*\)/gi, ' ');
    let prev = '';
    while (s !== prev) {
      prev = s;
      s = s.replace(/^\s*(?:\d+[\.\-\)]+\s*)+/, '');
      s = s.replace(/^\s*(?:S\/S|SS|SOLICITAR|SOLICITO|PENDIENTES?|REVISAR|VALORAR|SEGUIR|COMPLETAR|TOMAR|LAB\.?\s*RN|LAB\.?|EX\.?\s*AUXILIARES|PLAN)\s*[:\-]?\s*/i, '');
    }
    s = s.replace(/\b(?:DE\s+RN|DEL\s+RN|PARA\s+MA[NÑ]ANA|EN\s+AYUNAS|\d+EIC)\b/gi, ' ');
    s = s.replace(/\bHEMOGLUCOSTEST\b|\bHEMOGLUCOTEST\b/g, 'HGT');
    s = s.replace(/\bRX\s*\.?\s*TX\b|\bRXTORAX\b/g, 'RX TORAX');
    s = s.replace(/\bRX\s*\.?\s*DE\s+TORAX\b/g, 'RX TORAX');
    s = s.replace(/\bECOTRANSFONTANELAR\b/g, 'ECO TRANSFONTANELAR');
    s = s.replace(/\bHEMOC\.?(?=\s|$)/g, 'HEMOCULTIVO');
    s = s.replace(/\bEX\.?\s*ORINA\b/g, 'ORINA');
    s = s.replace(/\bGYF\s+RH\b/g, 'GYF RH');
    s = s.replace(/\bUREA\s+N\b/g, 'UREA');
    s = s.replace(/\bCA\+\+/g, 'CALCIO IONIZADO');
    s = s.replace(/[\.\:;\s]+$/g, '').replace(/^[\.\:;\s\-]+/g, '');
    s = s.replace(/\s+/g, ' ').trim();
    return s;
  }

  function extraerModificadoresExamen(texto) {
    const mods = [];
    const tests = [
      [/\bPORTATIL\b/i, 'PORTÁTIL'],
      [/\bCONTROL\b/i, 'CONTROL'],
      [/\bURGENTE\b/i, 'URGENTE'],
      [/\bSTAT\b/i, 'STAT'],
      [/\bSERIAD[OA]\b/i, 'SERIADO'],
      [/\bX\s*2\b/i, 'X2'],
      [/\bPART\.?\b|\bPARTICULAR\b/i, 'PART.'],
      [/\b2\s+VISTAS\b/i, '2 VISTAS'],
      [/\bC\/\s*12H\b/i, 'C/12H'],
      [/\bC\/\s*24H\b/i, 'C/24H'],
    ];
    let clean = texto;
    tests.forEach(([re, label]) => {
      if (re.test(clean)) {
        mods.push(label);
        clean = clean.replace(re, ' ');
      }
    });
    // Limpiar paréntesis vacíos o descriptivos de subparámetros (ej. "(PH,PCO2,LAC)", "(PLAQUETAS)")
    const parenNotes = [];
    clean = clean.replace(/\(([^)]*)\)/g, (_, inner) => {
      const up = inner.trim().toUpperCase();
      if (/^ORINA$/i.test(up)) return ' ORINA ';
      if (/^PLAQUETAS?$/i.test(up)) return ' ';
      if (/^(PH|PCO2|PO2|HCO3|BE|LAC|CA\+\+|NA|K|CL|,|\s)+$/i.test(up)) return ' ';
      if (/^PART\.?$/i.test(up)) { mods.push('PART.'); return ' '; }
      if (/^SOL\.?\s+/i.test(up)) return ' ';
      if (up.length >= 2 && up.length <= 24) parenNotes.push(up);
      return ' ';
    });
    clean = clean.replace(/\bDE\s+CONTROL\b/gi, ' ').replace(/\s+/g, ' ').replace(/[\.\:;\s]+$/g, '').trim();
    const uniqueMods = [...new Set([...mods, ...parenNotes])];
    return { clean, indicacion: uniqueMods.join(' · ') };
  }

  function clasificarAreaExamen(seg) {
    const s = String(seg || '').toUpperCase();
    if (!s) return 'noise';
    // Bloques explícitamente no clínicos / interconsultas / CPT de enfermería
    if (/^I\/C\b/.test(s) || EXAM_NOISE_CPT_RE.test(s)) return 'noise';
    // "ECO (ORINA)" o "ECO ORINA" SIEMPRE es Laboratorio
    if (/\bECO\s*\(?\s*ORINA\s*\)?/.test(s) || /\bEGO\b/.test(s)) return 'lab';
    // "ECO" solo (sin órgano ni orina) es ambiguo: depende del área actual
    if (/^ECO$/.test(s)) return IS_IMG ? 'img' : 'lab';
    if (EXAM_IMG_PATTERNS.test(s)) return 'img';
    if (EXAM_LAB_PATTERNS.test(s)) return 'lab';
    if (EXAM_STOP_WORDS_RE.test(s)) return 'noise';
    return 'unknown';
  }

  function dividirPartesExamen(rawTexto) {
    let text = String(rawTexto || '').toUpperCase();
    // Si hay bloque "ANTEC: ... | PLAN: ...", descartar todo lo que precede al "|"
    if (text.includes('|')) {
      const segs = text.split('|').filter(seg => !/^\s*ANTEC(?:EDENTES?)?\s*:/i.test(seg));
      text = segs.join('\n');
    }
    // Proteger comas dentro de paréntesis (ej: "AGA VENOSO(PH,PCO2,LAC,CA++)")
    const protectedText = text.replace(/\([^)]*\)/g, m => m.replace(/[,;+\/]/g, '\u0001'));
    const rawParts = protectedText.split(/[\n,;+]+|\s+\b(?:Y|E)\b\s+/);
    const expanded = [];
    rawParts.forEach(part => {
      const restored = part.replace(/\u0001/g, ',').trim();
      if (!restored) return;
      // Si tiene "/" y NO es prefijo protegido (S/S, I/C, C/12H, C/24H, D/C, DIU/DEP), separar pares compactos (BT/BF, NA/K/CL, CA/P, HB/HTO, TSH/T4L)
      const cleaned = restored.replace(/\bS\/S\b/g, 'S\u0002S').replace(/\bI\/C\b/g, 'I\u0002C').replace(/\bC\/(\d+H)\b/g, 'C\u0002$1').replace(/\bD\/C\b/g, 'D\u0002C');
      if (cleaned.includes('/') && !cleaned.includes('::')) {
        cleaned.split('/').forEach(sub => {
          const fin = sub.replace(/\u0002/g, '/').trim();
          if (fin) expanded.push(fin);
        });
      } else {
        expanded.push(restored);
      }
    });
    return expanded;
  }

  function parsearTextoLaboratorioDetallado(texto) {
    const items = [];
    const seen = new Set();
    let skippedOtherArea = 0;
    let skippedUnknown = 0;
    const targetArea = IS_IMG ? 'img' : 'lab';
    const otherArea = IS_IMG ? 'lab' : 'img';

    const partes = dividirPartesExamen(texto);

    partes.forEach(rawPart => {
      const trimmed = String(rawPart || '').trim();
      if (!trimmed || (trimmed.length < 2 && !/^[PK]$/i.test(trimmed))) return;

      // Formato estructurado explícito COD::NOMBRE::IND
      if (trimmed.includes('::')) {
        const segs = trimmed.split('::').map(x => x.trim());
        const cod = segs[0].toUpperCase();
        if (cod && cod.length >= 3 && !seen.has(cod)) {
          if (segs[1] && segs[1].length > 2) guardarEnDiccionario(cod, segs[1]);
          seen.add(cod);
          items.push({ codigo: cod, indicacion: segs[2] || '', omitido: false });
          return;
        }
      }

      // Descartar bloques explícitos de ruido/antecedentes/enfermería antes de buscar
      if (/^\s*(?:ANTEC(?:EDENTES?)?:|I\/C\b)/i.test(trimmed)) return;
      if (EXAM_NOISE_CPT_RE.test(trimmed)) return;
      if (/^\s*E-\b|\bE-\s*\d+/i.test(trimmed) || /\b\d+\s*(?:CC|ML|GTAS|GOTAS|GTS)\b/i.test(trimmed) || /^\s*\d+\s*(?:H|HRS|HORAS)\s*$/i.test(trimmed)) return;

      // Extraer modificadores y normalizar abreviaturas/puntuación
      const { clean: withoutMods, indicacion } = extraerModificadoresExamen(trimmed);
      const limpio = normalizarSegmentoExamen(withoutMods);
      if (!limpio || (limpio.length < 2 && !/^[PK]$/i.test(limpio))) return;

      // Normalizar sub-pares internos conocidos de bilirrubinas
      if (!IS_IMG && /^(BT|BD|BI|BF)$/.test(limpio)) {
        const bilCod = ALIAS_EXACTO_CODIGO[limpio] || '82251';
        if (!seen.has(bilCod)) {
          seen.add(bilCod);
          items.push({ codigo: bilCod, indicacion, omitido: false });
        }
        return;
      }

      const area = clasificarAreaExamen(limpio);
      if (area === otherArea) {
        skippedOtherArea++;
        return;
      }
      if (area === 'noise') return;
      if (EXAM_STOP_WORDS_RE.test(limpio) && area !== targetArea) return;

      // Coincidencia exacta prioritaria (incluyendo variante portátil para Rx de tórax)
      const aliasKey = (IS_IMG && limpio === 'RX TORAX' && indicacion.includes('PORTÁTIL'))
        ? 'RX TORAX PORTATIL'
        : limpio;
      const exactAliasCod = ALIAS_EXACTO_CODIGO[aliasKey] || ALIAS_EXACTO_CODIGO[limpio];
      if (exactAliasCod && getNombreCatalogo(exactAliasCod)) {
        if (!seen.has(exactAliasCod)) {
          seen.add(exactAliasCod);
          items.push({ codigo: exactAliasCod, indicacion, omitido: false });
        }
        return;
      }

      // En Laboratorio/Imágenes, si viene exactamente un código numérico/CPS válido
      const directCod = limpio.match(/^([A-Z]?\d{4,6}(?:\.\d{1,2})?[A-Z]?)$/i);
      if (directCod) {
        const c = directCod[1].toUpperCase();
        if (getNombreCatalogo(c) && !seen.has(c)) {
          seen.add(c);
          items.push({ codigo: c, indicacion, omitido: false });
        } else {
          skippedUnknown++;
        }
        return;
      }

      const hits = buscarEnCatalogo(limpio, 1);
      if (hits.length > 0 && hits[0].score >= 250) {
        const codResuelto = hits[0].codigo;
        if (!seen.has(codResuelto)) {
          seen.add(codResuelto);
          items.push({ codigo: codResuelto, indicacion, omitido: false });
        }
      } else {
        // Nunca insertar texto libre sin resolver como fila "?" desde la varita mágica
        skippedUnknown++;
      }
    });

    return { items, skippedOtherArea, skippedUnknown };
  }

  function parsearTextoLaboratorio(texto) {
    return parsearTextoLaboratorioDetallado(texto).items;
  }

  if (typeof window !== 'undefined' && window.__ESSI_LAB_TEST_EXPORT__) {
    window.__ESSI_LAB_TEST_EXPORT__.parsearTextoLaboratorioDetallado = parsearTextoLaboratorioDetallado;
    window.__ESSI_LAB_TEST_EXPORT__.parsearTextoLaboratorio = parsearTextoLaboratorio;
    window.__ESSI_LAB_TEST_EXPORT__.clasificarAreaExamen = clasificarAreaExamen;
    window.__ESSI_LAB_TEST_EXPORT__.setCatalogo = (arr) => {
      Object.keys(CATALOGO_AREA).forEach(k => delete CATALOGO_AREA[k]);
      Object.keys(CATALOGO_META).forEach(k => delete CATALOGO_META[k]);
      arr.forEach(item => {
        if (item && item.CODIGO && item.NOMBRE) {
          CATALOGO_AREA[item.CODIGO] = item.NOMBRE;
          CATALOGO_META[item.CODIGO] = {
            corto: item.CORTO || '',
            alias: Array.isArray(item.ALIAS) ? item.ALIAS : [],
            muestra: item.MUESTRA || '',
          };
        }
      });
      rebuildSearchIndex();
    };
    return;
  }

  // ==============================================================
  // 5. MOTOR DE INYECCIÓN ADAPTATIVO Y COLA DIFERENCIAL
  // ==============================================================
  function getActivo() { return sessionStorage.getItem(STORAGE.activo) === '1'; }
  function getStepIdx() { return parseInt(sessionStorage.getItem(STORAGE.idx) || '0', 10); }
  function getFase() { return sessionStorage.getItem(STORAGE.fase) || 'CODIGO'; }

  function getStoredQueue() {
    try {
      const arr = JSON.parse(sessionStorage.getItem(STORAGE.queue) || 'null');
      if (Array.isArray(arr)) return arr;
    } catch {}
    return null;
  }

  function buildExecutionQueue() {
    const grabados = obtenerCodigosGrabadosSGSS();
    const queue = [];
    const seenInBatch = new Set();
    getItems().forEach((it, idx) => {
      const cod = (it.codigo || '').trim().toUpperCase();
      if (it.omitido || cod.length < 3) return;
      if (grabados.has(cod) || seenInBatch.has(cod)) return;
      seenInBatch.add(cod);
      queue.push(idx);
    });
    return queue;
  }

  function getExecutionQueue() {
    if (getActivo()) {
      const saved = getStoredQueue();
      if (saved) return saved;
    }
    return buildExecutionQueue();
  }

  function bloqueadoPorInyeccion() {
    if (getActivo()) {
      playSound('error');
      notificarEstadoTemporal('Carga en curso · pulsa Esc o Detener');
      return true;
    }
    return false;
  }

  const wait = ms => new Promise(r => setTimeout(r, ms));

  async function waitForCondition(fnResolver, timeoutMs = 4000) {
    const start = performance.now();
    while (performance.now() - start < timeoutMs) {
      if (isPageUnloading || !getActivo()) return null;
      const res = fnResolver();
      if (res && !res.disabled) return res;
      await wait(25);
    }
    if (isPageUnloading || !getActivo()) return null;
    const last = fnResolver();
    return (last && !last.disabled) ? last : null;
  }

  function setValGX(el, val) {
    if (!el) return;
    let str = String(val ?? '');
    const maxLen = typeof el.maxLength === 'number' && el.maxLength > 0 ? el.maxLength : 0;
    if (maxLen > 0 && str.length > maxLen) str = str.slice(0, maxLen).trimEnd();
    el.focus();
    el.value = str;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new Event('blur', { bubbles: false }));
  }

  function hacerClicRobusto(el) {
    if (!el || el.disabled) return false;
    // Usar siempre .click() real para ejecutar tanto onclick inline de GeneXus como el submit nativo de <input type="submit">
    if (el.parentElement && el.parentElement.tagName === 'A' && el.tagName !== 'INPUT' && el.tagName !== 'BUTTON') {
      el.parentElement.click();
    } else {
      el.click();
    }
    return true;
  }

  const DEBUG_LOG_KEY = 'al_debug_log_' + AREA;
  const FAILED_SET_KEY = 'al_failed_idx_' + AREA;

  function sanitizarLogSinPII(str) {
    return String(str || '')
      .replace(/\b\d{7,}\b/g, '[ID]')
      .replace(/[\r\n]+/g, ' ')
      .trim()
      .slice(0, 180);
  }

  function debugLog(evento, detalle = '') {
    try {
      const d = new Date();
      const ts = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}.${String(d.getMilliseconds()).padStart(3, '0')}`;
      const arr = JSON.parse(sessionStorage.getItem(DEBUG_LOG_KEY) || '[]');
      arr.push(`${ts} [${evento}] ${sanitizarLogSinPII(detalle)}`);
      while (arr.length > 100) arr.shift();
      sessionStorage.setItem(DEBUG_LOG_KEY, JSON.stringify(arr));
    } catch {}
  }

  function copiarLogDiagnostico() {
    let entries = [];
    try { entries = JSON.parse(sessionStorage.getItem(DEBUG_LOG_KEY) || '[]'); } catch {}
    const inpCod = queryFirst(SELECTORS.codigoInput, true);
    const btnFlecha = queryFirst(SELECTORS.btnValidarCodigo, true);
    const btnAgr = queryFirst(SELECTORS.btnAgregarExamen, true);
    const btnGrb = queryFirst(SELECTORS.btnGrabar, true);
    const viewerRaw = leerViewerGeneXus();
    const lines = [
      `=== ESSI TOOLS · LOG DIAGNÓSTICO (${AREA_META.titulo} v${APP_VERSION}) ===`,
      `Fecha: ${new Date().toISOString()} | Servlet: ${location.pathname}`,
      `Area: ${AREA} | Velocidad: ${getSpeedMode()} | Activo: ${getActivo()} | Fase: ${getFase()} | Step: ${getStepIdx()}`,
      `DOM: codInput=${inpCod ? (inpCod.id || inpCod.name) : 'NONE'} | desc="${sanitizarLogSinPII(getDescripcionActualGX())}" | flecha=${btnFlecha ? (btnFlecha.id || btnFlecha.tagName) : 'NONE'} | btnAgregar=${btnAgr ? (btnAgr.name || btnAgr.id) : 'NONE'} | btnGrabar=${btnGrb ? (btnGrb.name || btnGrb.id) : 'NONE'}`,
      `ErrorViewer visible: "${sanitizarLogSinPII(viewerRaw)}" | Grabados en grilla: ${obtenerCodigosGrabadosSGSS().size}`,
      `--- Últimos ${entries.length} eventos (sin datos de paciente) ---`,
      ...(entries.length ? entries : ['(Sin eventos registrados en esta pestaña todavía)'])
    ];
    const report = lines.join('\n');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(report).then(() => {
        playSound('pop');
        notificarEstadoTemporal('📋 Log de diagnóstico copiado al portapapeles');
      }).catch(() => {
        prompt('Copia el log de diagnóstico (sin datos del paciente):', report);
      });
    } else {
      prompt('Copia el log de diagnóstico (sin datos del paciente):', report);
    }
  }

  function getDescripcionActualGX() {
    const span = queryFirst(SELECTORS.descripcionSpan, false);
    return span ? (span.textContent || '').trim() : '';
  }

  function esMensajePositivoGX(txt) {
    const t = String(txt || '').trim();
    if (!t) return false;
    // Asegurar que no sea una negación ("no es válido", "inválido", "no se grabó")
    if (/\b(NO\s+ES\s+V[AÁ]LID|NO\s+V[AÁ]LID|INV[AÁ]LID|NO\s+SE\s+GRAB|NO\s+FUE\s+GRAB|NO\s+SE\s+PUDO)\b/i.test(t)) return false;
    return /\b(ES\s+V[AÁ]LID[OA]|INGRESADO\s+ES\s+V[AÁ]LID[OA]|SE\s+GRAB[OÓ]\s+CON\s+[EÉ]XITO|GRAB[OÓ]\s+CORRECTAMENTE|REGISTR[OÓ]\s+CON\s+[EÉ]XITO|C[OÓ]DIGO\s+DE\s+EX[AÁ]MEN\s+GRABADO|EX[AÁ]MEN\s+GRABADO|AGREGADO\s+CORRECTAMENTE)\b/i.test(t);
  }

  function esConfirmacionReintentoGX(txt) {
    const t = String(txt || '').trim();
    if (!t) return false;
    return /debe\s+confirmar\s+si\s+desea\s+volver\s+a\s+solicitar|presionando\s+nuevamente\s+el\s+bot[oó]n|volver\s+a\s+solicitar\s+el\s+mismo\s+ex[aá]men/i.test(t)
      || (/se\s+encontr[oó]\s+este\s+c[oó]digo\s+de\s+ex[aá]men/i.test(t) && /confirmar|nuevamente|grabar|agregar/i.test(t));
  }

  function esErrorRealGeneXus(txt) {
    const t = String(txt || '').trim();
    if (!t || esMensajePositivoGX(t) || esConfirmacionReintentoGX(t)) return false;
    return /\b(NO\s+EXISTE|NO\s+ENCONTRAD|INEXISTENTE|INV[AÁ]LID|NO\s+ES\s+V[AÁ]LID|NO\s+V[AÁ]LID|OTRO\s+TIPO|NO\s+INGRESAD|YA\s+EXISTE|DUPLICAD|YA\s+SE\s+ENCUENTRA|YA\s+FUE|OBLIGATORI|DEBE\s+INGRESAR|DEBE\s+SELECCIONAR|INDIQUE|INACTIV|ANULAD|BLOQUEAD|NO\s+CORRESPONDE|NO\s+PERMITID|NO\s+PUEDE|SIN\s+STOCK|ERROR|SESI[OÓ]N\s+EXPIRAD|NO\s+EST[AÁ]\s+ACTIVO)\b/i.test(t);
  }

  const EXT_UI_SELECTOR = '#al-panel, #ar-panel, #sgss-hud-v22, #ess-glass-hud, #al-autocomplete, #al-tooltip';

  function obtenerTextoHostSinExtension() {
    if (!document.body) return '';
    const chunks = [];
    for (const child of document.body.children) {
      const tag = (child.tagName || '').toUpperCase();
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEMPLATE') continue;
      if (child.matches && child.matches(EXT_UI_SELECTOR)) continue;
      if (child.querySelector && child.querySelector(EXT_UI_SELECTOR)) {
        const clone = child.cloneNode(true);
        clone.querySelectorAll(`${EXT_UI_SELECTOR}, script, style, noscript, template`).forEach(n => n.remove());
        chunks.push(clone.innerText || '');
      } else {
        chunks.push(child.innerText || '');
      }
    }
    return chunks.join('\n');
  }

  function leerViewerGeneXus() {
    const viewers = queryAllUnique(SELECTORS.errorViewer);
    const msgs = [];
    for (const v of viewers) {
      if (v.closest && v.closest(EXT_UI_SELECTOR)) continue;
      const style = window.getComputedStyle(v);
      const visible = style.display !== 'none' && style.visibility !== 'hidden' && v.offsetParent !== null;
      const txt = (v.innerText || v.textContent || '').replace(/\s+/g, ' ').trim();
      if (visible && txt && !msgs.includes(txt)) msgs.push(txt);
    }
    return msgs.join(' | ');
  }

  function detectarMensajeErrorGeneXus() {
    const viewers = queryAllUnique(SELECTORS.errorViewer);
    for (const v of viewers) {
      if (v.closest && v.closest(EXT_UI_SELECTOR)) continue;
      const style = window.getComputedStyle(v);
      const visible = style.display !== 'none' && style.visibility !== 'hidden' && v.offsetParent !== null;
      const txt = (v.innerText || v.textContent || '').replace(/\s+/g, ' ').trim();
      if (visible && txt && esErrorRealGeneXus(txt)) return txt;
    }

    const textoDoc = obtenerTextoHostSinExtension();
    const patterns = [
      /El C[oó]digo ingresado pertenece a otro Tipo[^\n\r]*/i,
      /C[oó]digo no ingresado[^\n\r]*/i,
      /C[oó]digo CPS[^\n\r]*no encontrado[^\n\r]*/i
    ];
    for (const re of patterns) {
      const m = textoDoc.match(re);
      if (m) {
        const matched = (m[1] || m[0]).trim();
        if (matched && esErrorRealGeneXus(matched)) return matched;
      }
    }
    return null;
  }

  function detectarConfirmacionReintentoGX() {
    const viewers = queryAllUnique(SELECTORS.errorViewer);
    for (const v of viewers) {
      if (v.closest && v.closest(EXT_UI_SELECTOR)) continue;
      const style = window.getComputedStyle(v);
      const visible = style.display !== 'none' && style.visibility !== 'hidden' && v.offsetParent !== null;
      const txt = (v.innerText || v.textContent || '').replace(/\s+/g, ' ').trim();
      if (visible && txt && esConfirmacionReintentoGX(txt)) return txt;
    }
    const textoDoc = obtenerTextoHostSinExtension();
    const m = textoDoc.match(/Se\s+encontr[oó]\s+este\s+c[oó]digo\s+de\s+ex[aá]men[^\n\r]{0,280}(?:Grabar|Agregar)/i);
    return m ? m[0].replace(/\s+/g, ' ').trim() : null;
  }

  async function esperarRespuestaValidacion(prevDesc, prevErr, prevViewer, maxWaitMs) {
    await wait(120);
    const deadline = performance.now() + Math.max(300, maxWaitMs - 120);
    while (performance.now() < deadline) {
      if (isPageUnloading || !getActivo()) return 'UNLOADING';
      const errNow = detectarMensajeErrorGeneXus();
      if (errNow && errNow !== prevErr) return 'ERROR';
      const curDesc = getDescripcionActualGX();
      if (curDesc && curDesc !== prevDesc) return 'VALIDATED';
      const viewerNow = leerViewerGeneXus();
      if (viewerNow && viewerNow !== prevViewer && esMensajePositivoGX(viewerNow)) return 'VALIDATED';
      await wait(40);
    }
    return 'TIMEOUT';
  }

  function saltarItemLab(stepIdx, realIdx, item, motivo) {
    const queue = getExecutionQueue();
    lastErrorIdx = realIdx;
    try {
      const f = JSON.parse(sessionStorage.getItem(FAILED_SET_KEY) || '[]');
      if (!f.includes(item.codigo)) f.push(item.codigo);
      sessionStorage.setItem(FAILED_SET_KEY, JSON.stringify(f));
    } catch {}
    debugLog('ERR_SKIP', `step=${stepIdx + 1}/${queue.length} cod=${item.codigo} motivo="${motivo}"`);
    playSound('error');
    showToast(`⚠️ [${item.codigo}] ${motivo} (saltado)`, 'error');
    const siguienteStep = stepIdx + 1;
    sessionStorage.setItem(STORAGE.idx, String(siguienteStep));
    sessionStorage.setItem(STORAGE.fase, siguienteStep >= queue.length ? 'DONE' : 'CODIGO');
    actualizarVisual(siguienteStep);
    if (!isPageUnloading && getActivo()) {
      setTimeout(() => { if (!isPageUnloading && getActivo()) ejecutar(); }, Math.max(getPauseMs(), 180));
    }
  }

  async function faseCodigo(stepIdx) {
    const queue = getExecutionQueue();
    const realIdx = queue[stepIdx];
    const item = getItems()[realIdx];
    if (!item) return;

    lastErrorIdx = -1;
    const pct = queue.length > 0 ? Math.round(((stepIdx + 0.4) / queue.length) * 100) : 0;
    actualizarSmartButton(`⏹ Detener · ${stepIdx + 1}/${queue.length} · Esc`, 'proceso', pct);
    actualizarVisual(stepIdx);

    const inputCodigo = await waitForCondition(() => queryFirst(SELECTORS.codigoInput, true), 4000);
    const btnAgregarYaListo = queryFirst(SELECTORS.btnAgregarExamen, true);
    const esEstadoWC = Boolean(inputCodigo && /_SOLEXDCPSCOD$/i.test(inputCodigo.id || inputCodigo.name || ''));
    // En TURBO con Estado 2 (Agregar Examen ya visible), se puede ir directo Código -> Agregar Examen sin pasar por la flecha
    const modoDirectoSinFlecha = getSpeedMode() === 'turbo' && Boolean(btnAgregarYaListo && !btnAgregarYaListo.disabled);
    const btnFlecha = modoDirectoSinFlecha
      ? null
      : (queryFirst(SELECTORS.btnValidarCodigo, true) || await waitForCondition(() => queryFirst(SELECTORS.btnValidarCodigo, true), 1200));

    debugLog('CODIGO', `step=${stepIdx + 1}/${queue.length} cod=${item.codigo} wc=${esEstadoWC} direct=${modoDirectoSinFlecha} flecha=${btnFlecha ? (btnFlecha.id || btnFlecha.tagName) : 'NONE'}`);

    if (!inputCodigo || inputCodigo.disabled || (!btnFlecha && !esEstadoWC && !modoDirectoSinFlecha)) {
      debugLog('STOP_NO_FIELD', `cod=${item.codigo} input=${Boolean(inputCodigo)} disabled=${Boolean(inputCodigo && inputCodigo.disabled)}`);
      playSound('error');
      showToast('No se encontró el campo de código CPS ni el botón de validar en ESSI', 'error');
      detenerEmergencia(realIdx);
      return;
    }

    const prevDesc = getDescripcionActualGX();
    const prevErr = detectarMensajeErrorGeneXus();
    const prevViewer = leerViewerGeneXus();
    setValGX(inputCodigo, item.codigo);

    const inputInd = queryFirst(SELECTORS.indicacionesInput, true);
    if (inputInd && !inputInd.disabled) {
      setValGX(inputInd, item.indicacion || '');
    }
    await wait(50);
    if (isPageUnloading || !getActivo()) return;

    sessionStorage.setItem(STORAGE.fase, 'CONFIRMAR');
    if (modoDirectoSinFlecha) {
      // Modo Turbo directo: salta la flecha de precarga y pasa inmediato a Agregar Examen
      debugLog('DIRECT_SKIP_ARROW', `cod=${item.codigo}`);
      await wait(45);
    } else if (btnFlecha) {
      playSound('click');
      const t0 = performance.now();
      hacerClicRobusto(btnFlecha);
      const resVal = await esperarRespuestaValidacion(prevDesc, prevErr, prevViewer, Math.max(getPauseMs() + 2000, 3600));
      debugLog('ARROW_WAIT', `cod=${item.codigo} res=${resVal} ms=${Math.round(performance.now() - t0)} desc="${getDescripcionActualGX()}" viewer="${leerViewerGeneXus()}"`);
    } else {
      // Estado 2 WC sin flecha visible: blur ya disparó validación GX
      const t0 = performance.now();
      const resVal = await esperarRespuestaValidacion(prevDesc, prevErr, prevViewer, Math.max(getPauseMs() + 900, 1400));
      debugLog('BLUR_WAIT', `cod=${item.codigo} res=${resVal} ms=${Math.round(performance.now() - t0)} viewer="${leerViewerGeneXus()}"`);
    }

    if (!isPageUnloading && getActivo() && getFase() === 'CONFIRMAR') {
      ejecutar();
    }
  }

  async function faseConfirmar(stepIdx) {
    const queue = getExecutionQueue();
    const realIdx = queue[stepIdx];
    const item = getItems()[realIdx];
    if (!item) return;

    const viewerAlEntrar = leerViewerGeneXus();
    const msgErr = detectarMensajeErrorGeneXus();
    if (msgErr) {
      saltarItemLab(stepIdx, realIdx, item, msgErr);
      return;
    }

    const btnAgregar = queryFirst(SELECTORS.btnAgregarExamen, true);
    const btnGrabar = queryFirst(SELECTORS.btnGrabar, true);
    const btnAccion = (btnAgregar && !btnAgregar.disabled) ? btnAgregar : ((btnGrabar && !btnGrabar.disabled) ? btnGrabar : null);
    if (!btnAccion) {
      debugLog('STOP_NO_BTN', `cod=${item.codigo} viewer="${viewerAlEntrar}"`);
      playSound('error');
      showToast('No se encontró el botón Agregar Examen ni Grabar en ESSI', 'error');
      detenerEmergencia(realIdx);
      return;
    }

    // Verificar que el código CPS realmente está presente o validado antes de confirmar
    const inputCodNow = queryFirst(SELECTORS.codigoInput, true);
    const codEnCampo = inputCodNow ? String(inputCodNow.value || '').trim().toUpperCase() : '';
    const descEnCampo = getDescripcionActualGX();
    if (inputCodNow && !codEnCampo && !descEnCampo) {
      debugLog('RETRY_EMPTY_COD', `cod=${item.codigo} -> vuelve a CODIGO`);
      sessionStorage.setItem(STORAGE.fase, 'CODIGO');
      if (!isPageUnloading && getActivo()) ejecutar();
      return;
    }

    // Reafirmar indicación por si el postback de validación limpió el campo
    const inputInd = queryFirst(SELECTORS.indicacionesInput, true);
    if (inputInd && !inputInd.disabled) {
      setValGX(inputInd, item.indicacion || '');
    }

    const prevErr = detectarMensajeErrorGeneXus();
    const prevConfirm = detectarConfirmacionReintentoGX();
    const prevGridSize = obtenerCodigosGrabadosSGSS().size;
    const pendingReconfirmKey = `al_reconfirm_${TID}`;
    const siguienteStep = stepIdx + 1;
    try {
      sessionStorage.setItem(pendingReconfirmKey, JSON.stringify({
        stepIdx,
        realIdx,
        codigo: item.codigo,
        tried: false,
        ts: Date.now()
      }));
    } catch {}
    sessionStorage.setItem(STORAGE.idx, String(siguienteStep));
    sessionStorage.setItem(STORAGE.fase, siguienteStep >= queue.length ? 'DONE' : 'CODIGO');

    const pct = queue.length > 0 ? Math.round((siguienteStep / queue.length) * 100) : 100;
    actualizarSmartButton(`⏹ Detener · ${Math.min(siguienteStep, queue.length)}/${queue.length} · Esc`, 'proceso', pct);
    playSound('click');
    registrarUsoCodigo(item.codigo);

    debugLog('CLICK_CONFIRM', `step=${stepIdx + 1}/${queue.length} cod=${item.codigo} btn=${btnAccion.name || btnAccion.value} viewer="${viewerAlEntrar}"`);
    const tSave = performance.now();
    hacerClicRobusto(btnAccion);

    // Esperar confirmación real (recarga POST, advertencia de reconfirmar, error real, grilla o limpieza del campo CPS)
    let saveOutcome = 'TIMEOUT';
    let yaReconfirmado = false;
    let saveDeadline = performance.now() + 6000;
    while (performance.now() < saveDeadline) {
      if (isPageUnloading || !getActivo()) return;
      const postSaveErr = detectarMensajeErrorGeneXus();
      if (postSaveErr && postSaveErr !== prevErr) {
        saveOutcome = `ERR:${postSaveErr}`;
        debugLog('SAVE_ERR', `cod=${item.codigo} ms=${Math.round(performance.now() - tSave)} err="${postSaveErr}"`);
        playSound('error');
        showToast(`⚠️ [${item.codigo}] ${postSaveErr}`, 'error');
        try {
          const f = JSON.parse(sessionStorage.getItem(FAILED_SET_KEY) || '[]');
          if (!f.includes(item.codigo)) f.push(item.codigo);
          sessionStorage.setItem(FAILED_SET_KEY, JSON.stringify(f));
        } catch {}
        break;
      }
      const confirmNow = detectarConfirmacionReintentoGX();
      if (confirmNow && !yaReconfirmado && (confirmNow !== prevConfirm || (performance.now() - tSave) > 350)) {
        yaReconfirmado = true;
        try {
          sessionStorage.setItem(pendingReconfirmKey, JSON.stringify({
            stepIdx,
            realIdx,
            codigo: item.codigo,
            tried: true,
            ts: Date.now()
          }));
        } catch {}
        await wait(180);
        if (isPageUnloading || !getActivo()) return;
        const btnRetryAgregar = queryFirst(SELECTORS.btnAgregarExamen, true);
        const btnRetryGrabar = queryFirst(SELECTORS.btnGrabar, true);
        const btnReconfirm = (btnRetryAgregar && !btnRetryAgregar.disabled)
          ? btnRetryAgregar
          : ((btnRetryGrabar && !btnRetryGrabar.disabled) ? btnRetryGrabar : null);
        if (btnReconfirm) {
          debugLog('AUTO_RECONFIRM', `cod=${item.codigo} btn=${btnReconfirm.name || btnReconfirm.value}`);
          showToast(`ℹ️ [${item.codigo}] ya tenía resultado previo · confirmando 2.º clic`, 'info');
          playSound('click');
          hacerClicRobusto(btnReconfirm);
          saveDeadline = performance.now() + 6000;
          await wait(120);
          continue;
        }
      }
      const curSet = obtenerCodigosGrabadosSGSS();
      if (curSet.has(item.codigo) || curSet.size > prevGridSize) {
        saveOutcome = 'GRID_OK';
        break;
      }
      const curCodEl = queryFirst(SELECTORS.codigoInput, true);
      if (codEnCampo && curCodEl && !String(curCodEl.value || '').trim()) {
        saveOutcome = 'FORM_CLEARED';
        break;
      }
      await wait(45);
    }

    if (isPageUnloading || !getActivo()) return;
    try { sessionStorage.removeItem(pendingReconfirmKey); } catch {}
    debugLog('SAVE_DONE', `cod=${item.codigo} outcome=${saveOutcome} reconfirmed=${yaReconfirmado} ms=${Math.round(performance.now() - tSave)} viewer="${leerViewerGeneXus()}"`);
    await wait(Math.max(getPauseMs(), 220));
    if (isPageUnloading || !getActivo()) return;

    const postSaveErrLate = detectarMensajeErrorGeneXus();
    if (postSaveErrLate && postSaveErrLate !== prevErr && !saveOutcome.startsWith('ERR:')) {
      debugLog('SAVE_ERR_LATE', `cod=${item.codigo} err="${postSaveErrLate}"`);
      playSound('error');
      showToast(`⚠️ [${item.codigo}] ${postSaveErrLate}`, 'error');
      try {
        const f = JSON.parse(sessionStorage.getItem(FAILED_SET_KEY) || '[]');
        if (!f.includes(item.codigo)) f.push(item.codigo);
        sessionStorage.setItem(FAILED_SET_KEY, JSON.stringify(f));
      } catch {}
    }

    if (getFase() !== 'CONFIRMAR') {
      ejecutar();
    }
  }

  async function intentarReconfirmacionTrasRecarga() {
    const pendingReconfirmKey = `al_reconfirm_${TID}`;
    let pending = null;
    try {
      const raw = sessionStorage.getItem(pendingReconfirmKey);
      if (raw) pending = JSON.parse(raw);
    } catch {}
    if (!pending || pending.tried || (Date.now() - Number(pending.ts || 0)) > 20000) {
      if (pending) {
        try { sessionStorage.removeItem(pendingReconfirmKey); } catch {}
      }
      return false;
    }
    const confirmTxt = detectarConfirmacionReintentoGX();
    if (!confirmTxt) {
      try { sessionStorage.removeItem(pendingReconfirmKey); } catch {}
      return false;
    }
    const inputCodNow = queryFirst(SELECTORS.codigoInput, true);
    const codEnCampo = inputCodNow ? String(inputCodNow.value || '').trim().toUpperCase() : '';
    const codEsperado = String(pending.codigo || '').trim().toUpperCase();
    if (!codEnCampo || (codEsperado && codEnCampo !== codEsperado && !confirmTxt.includes(codEsperado))) {
      try { sessionStorage.removeItem(pendingReconfirmKey); } catch {}
      return false;
    }
    const btnRetryAgregar = queryFirst(SELECTORS.btnAgregarExamen, true);
    const btnRetryGrabar = queryFirst(SELECTORS.btnGrabar, true);
    const btnReconfirm = (btnRetryAgregar && !btnRetryAgregar.disabled)
      ? btnRetryAgregar
      : ((btnRetryGrabar && !btnRetryGrabar.disabled) ? btnRetryGrabar : null);
    if (!btnReconfirm) return false;

    try {
      sessionStorage.setItem(pendingReconfirmKey, JSON.stringify({ ...pending, tried: true, ts: Date.now() }));
    } catch {}
    debugLog('AUTO_RECONFIRM_POSTLOAD', `cod=${codEsperado} btn=${btnReconfirm.name || btnReconfirm.value}`);
    showToast(`ℹ️ [${codEsperado}] ya tenía resultado previo · confirmando 2.º clic`, 'info');
    playSound('click');
    hacerClicRobusto(btnReconfirm);

    const prevGridSize = obtenerCodigosGrabadosSGSS().size;
    const deadline = performance.now() + 6000;
    while (performance.now() < deadline) {
      if (isPageUnloading || !getActivo()) return true;
      const curSet = obtenerCodigosGrabadosSGSS();
      if ((codEsperado && curSet.has(codEsperado)) || curSet.size > prevGridSize) break;
      const curCodEl = queryFirst(SELECTORS.codigoInput, true);
      if (curCodEl && !String(curCodEl.value || '').trim()) break;
      await wait(45);
    }
    try { sessionStorage.removeItem(pendingReconfirmKey); } catch {}
    return false;
  }

  async function ejecutar() {
    if (!getActivo()) return;
    const reconfirmHandled = await intentarReconfirmacionTrasRecarga();
    if (reconfirmHandled || isPageUnloading || !getActivo()) return;
    const queue = getExecutionQueue();
    const stepIdx = getStepIdx();

    if (getFase() === 'DONE' || stepIdx >= queue.length) {
      let failedList = [];
      try { failedList = JSON.parse(sessionStorage.getItem(FAILED_SET_KEY) || '[]'); } catch {}
      sessionStorage.removeItem(STORAGE.activo);
      sessionStorage.removeItem(STORAGE.queue);
      sessionStorage.removeItem(FAILED_SET_KEY);
      try { sessionStorage.removeItem(`al_reconfirm_${TID}`); } catch {}
      ignorarGrillaSGSS = false;
      lastErrorIdx = -1;
      const okCount = Math.max(0, queue.length - failedList.length);
      debugLog('DONE', `total=${queue.length} ok=${okCount} skipped=${failedList.length} (${failedList.join(',')})`);
      const doneLabel = failedList.length > 0
        ? `✓ Listo · ${okCount} agregados · ${failedList.length} omitidos`
        : `✓ Solicitud lista · ${queue.length} ${AREA_META.sustantivo.toLowerCase()}`;
      actualizarSmartButton(doneLabel, 'exito', 0);
      renderLista();
      playSound('done');
      showToast(failedList.length > 0 ? `${okCount} agregados · ${failedList.length} con aviso ESSI` : `${queue.length} ${AREA_META.sustantivo.toLowerCase()} agregados`, 'success');
      return;
    }

    if (getFase() === 'CONFIRMAR') await faseConfirmar(stepIdx);
    else await faseCodigo(stepIdx);
  }

  function iniciarSecuencia() {
    reiniciarBorradorSiCambioPaciente();
    const queue = buildExecutionQueue();
    if (queue.length === 0) {
      const activos = contarActivos();
      if (activos > 0) {
        playSound('pop');
        showToast(`Todos los ${AREA_META.sustantivo.toLowerCase()} activos ya están grabados en ESSI · usa ↺ para forzar`, 'info');
      } else {
        playSound('error');
        showToast(`No hay ${AREA_META.sustantivo.toLowerCase()} activos`, 'error');
      }
      return;
    }
    lastErrorIdx = -1;
    clearSelection();
    sessionStorage.removeItem(FAILED_SET_KEY);
    sessionStorage.setItem(STORAGE.queue, JSON.stringify(queue));
    sessionStorage.setItem(STORAGE.activo, '1');
    sessionStorage.setItem(STORAGE.idx, '0');
    sessionStorage.setItem(STORAGE.fase, 'CODIGO');
    debugLog('START', `area=${AREA} speed=${getSpeedMode()} queueLen=${queue.length} codes=${queue.map(idx => getItems()[idx]?.codigo).join(',')}`);
    ejecutar();
  }

  function detenerEmergencia(errIdx = -1, userCancelled = false) {
    debugLog(userCancelled ? 'USER_STOP' : 'EMERGENCY_STOP', `errIdx=${errIdx}`);
    sessionStorage.removeItem(STORAGE.activo);
    sessionStorage.removeItem(STORAGE.queue);
    lastErrorIdx = errIdx;
    actualizarVisual(getStepIdx());
    actualizarBotonInicioSegunSGSS();
    if (userCancelled) {
      playSound('error');
      notificarEstadoTemporal('Carga detenida · Esc');
    }
  }

  // ==========================================
  // 6. TOOLTIP CLÍNICO FLOTANTE Y AUTOCOMPLETADO
  // ==========================================
  let acActiveInput = null;
  let acResults = [];
  let acSelectedIdx = -1;

  function getOrCreateTooltip() {
    let tip = document.getElementById('al-tooltip');
    if (!tip) {
      tip = document.createElement('div');
      tip.id = 'al-tooltip';
      document.body.appendChild(tip);
    }
    return tip;
  }

  function showClinicalTooltip(anchorEl, codigo, nombre, badgeHtml, indicacion = '') {
    if (!codigo && !nombre) return;
    const tip = getOrCreateTooltip();
    const indHtml = indicacion ? `<div class="al-tip-ind">📝 ${escapeHtml(indicacion)}</div>` : '';
    const tipMaxW = Math.min(310, window.innerWidth - 20);
    tip.style.maxWidth = `${tipMaxW}px`;
    tip.style.width = 'max-content';
    tip.innerHTML = `<div class="al-tip-head"><span class="al-ac-code">${escapeHtml(codigo || '---')}</span>${badgeHtml || ''}</div><div class="al-tip-body">${escapeHtml(nombre || 'Sin descripción')}</div>${indHtml}`;
    tip.style.display = 'block';
    const rect = anchorEl.getBoundingClientRect();
    const actualW = tip.getBoundingClientRect().width;
    const actualH = tip.getBoundingClientRect().height;
    // Pegado justo encima (o debajo) de la fila examinada para que nunca flote lejos
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - actualW - 8));
    let top = rect.top - actualH - 6;
    if (top < 8) top = Math.min(rect.bottom + 6, window.innerHeight - actualH - 8);
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  }

  function hideClinicalTooltip() {
    const tip = document.getElementById('al-tooltip');
    if (tip) tip.style.display = 'none';
  }

  function getOrCreateAutocomplete() {
    let box = document.getElementById('al-autocomplete');
    if (!box) {
      box = document.createElement('div');
      box.id = 'al-autocomplete';
      document.body.appendChild(box);
    }
    return box;
  }

  function closeAutocomplete() {
    const box = document.getElementById('al-autocomplete');
    if (box) {
      box.style.display = 'none';
      box.innerHTML = '';
    }
    hideClinicalTooltip();
    acActiveInput = null;
    acResults = [];
    acSelectedIdx = -1;
  }

  function enfocarFilaAlFinal(rowIdx) {
    const target = document.querySelector(`#al-lista .al-item[data-i="${rowIdx}"] input.al-cod`);
    if (!target) return;
    target.focus();
    try {
      const len = target.value.length;
      target.setSelectionRange(len, len);
    } catch {}
  }

  function agregarFilaVacia() {
    if (bloqueadoPorInyeccion()) return;
    const items = getItems();
    items.push(EMPTY_ROW());
    autoGuardar(items, null, 'Añadir fila');
    playSound('pop');
    renderLista();
    actualizarBotonInicioSegunSGSS();
    const inputs = document.querySelectorAll('#al-lista input.al-cod');
    if (inputs.length) {
      const box = document.getElementById('al-lista-scroll') || document.getElementById('al-lista');
      if (box) box.scrollTop = box.scrollHeight;
      inputs[inputs.length - 1].focus();
    }
  }

  function agregarDesdeBuscadorRapido(item) {
    if (!item || !item.codigo) return;
    if (bloqueadoPorInyeccion()) return;
    const items = getItems().filter(x => x.codigo && x.codigo.length >= 3);
    if (items.some(x => x.codigo === item.codigo)) {
      playSound('pop');
      notificarEstadoTemporal(`⚠️ [${item.codigo}] ya está en la lista`);
      return;
    }
    items.push({ codigo: item.codigo, indicacion: '', omitido: false });
    registrarUsoCodigo(item.codigo);
    autoGuardar(items, null, `Añadir ${item.codigo}`);
    sessionStorage.setItem(STORAGE.editor, '1');
    actualizarEditor();
    playSound('pop');
    renderTabs();
    renderLista();
    actualizarBotonInicioSegunSGSS();
    notificarEstadoTemporal(`➕ Añadido [${item.codigo}]`);
  }

  function selectAutocompleteItem(item) {
    if (!acActiveInput || !item) return;
    if (acActiveInput.id === 'al-quick-search') {
      acActiveInput.value = '';
      closeAutocomplete();
      agregarDesdeBuscadorRapido(item);
      document.getElementById('al-quick-search')?.focus();
      return;
    }
    const rowIdx = +acActiveInput.dataset.i;
    const items = getItems();
    if (!items[rowIdx]) return;
    items[rowIdx].codigo = item.codigo;
    items[rowIdx].omitido = false;
    registrarUsoCodigo(item.codigo);
    autoGuardar(items, null, `Selección ${item.codigo}`);
    closeAutocomplete();
    playSound('pop');
    renderLista();
    actualizarBotonInicioSegunSGSS();
    enfocarFilaAlFinal(rowIdx);
  }

  function renderAutocomplete(inputEl, query) {
    const qRaw = String(query || '').trim();
    if (!qRaw && (!inputEl || inputEl.id !== 'al-quick-search')) {
      closeAutocomplete();
      return;
    }
    const meta = buscarEnCatalogoDetallado(qRaw, 12);
    const hits = meta.results;
    if (!hits.length) {
      closeAutocomplete();
      return;
    }
    acActiveInput = inputEl;
    acResults = hits;
    acSelectedIdx = 0;

    const box = getOrCreateAutocomplete();
    const rect = inputEl.getBoundingClientRect();
    const dropW = Math.min(460, window.innerWidth - 24);
    box.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - dropW - 12))}px`;
    box.style.width = `${Math.max(rect.width, dropW)}px`;

    const spaceBelow = window.innerHeight - rect.bottom;
    if (spaceBelow < 260 && rect.top > 240) {
      box.style.top = 'auto';
      box.style.bottom = `${window.innerHeight - rect.top + 4}px`;
    } else {
      box.style.bottom = 'auto';
      box.style.top = `${rect.bottom + 4}px`;
    }

    box.innerHTML = hits.map((h, idx) => {
      const badge = renderBadgeTipo(h.codigo, h.nombre, h.esPerfil);
      const nombreVisible = h.corto || h.nombre;
      return `<div class="al-ac-item${idx === 0 ? ' is-active' : ''}" data-ac-idx="${idx}" title="[${escapeHtml(h.codigo)}] ${escapeHtml(h.nombre)}">
        <span class="al-ac-code">${escapeHtml(h.codigo)}</span>
        <span class="al-ac-name">${escapeHtml(nombreVisible)}</span>
        ${badge}
      </div>`;
    }).join('');
    box.style.display = 'block';

    box.querySelectorAll('.al-ac-item').forEach(el => {
      el.addEventListener('mousedown', (e) => {
        e.preventDefault();
        const idx = Number(el.dataset.acIdx);
        if (acResults[idx]) selectAutocompleteItem(acResults[idx]);
      });
    });

  }

  function highlightAutocomplete(newIdx) {
    const box = document.getElementById('al-autocomplete');
    if (!box || !acResults.length) return;
    acSelectedIdx = (newIdx + acResults.length) % acResults.length;
    box.querySelectorAll('.al-ac-item').forEach((el, idx) => {
      el.classList.toggle('is-active', idx === acSelectedIdx);
      if (idx === acSelectedIdx) el.scrollIntoView({ block: 'nearest' });
    });
  }

  // ==========================================
  // 7. ACCIONES DE PAQUETES, PORTAPAPELES Y RENDER UI
  // ==========================================
  function renombrarPaquete(oldName, rawNewName) {
    if (!oldName || oldName === '⚡ TEMP') {
      return { ok: false, error: 'BORRADOR no se puede renombrar' };
    }
    const next = String(rawNewName || '').trim().toUpperCase();
    if (!next) return { ok: false, error: 'Escribe un nombre válido' };
    if (next === '⚡ TEMP') return { ok: false, error: 'Ese nombre está reservado para BORRADOR' };
    if (next === oldName) return { ok: false, error: '' };
    const custom = getCustomPacksMap();
    if (!Object.prototype.hasOwnProperty.call(custom, oldName)) {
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
    if (getPaqueteActual() === oldName) {
      setPaqueteActual(next);
    }
    try { window.dispatchEvent(new CustomEvent('sgss-presets-dirty')); } catch {}
    return { ok: true, name: next };
  }

  let renameTargetPack = null;
  function abrirModalRenombrar(packName) {
    if (bloqueadoPorInyeccion()) return;
    if (!packName || packName === '⚡ TEMP') {
      notificarEstadoTemporal('BORRADOR no se puede renombrar · usa Guardar como nuevo');
      return;
    }
    const modal = document.getElementById('al-rename-modal');
    const inp = document.getElementById('al-rename-input');
    const lbl = document.getElementById('al-rename-label');
    if (!modal || !inp) return;
    renameTargetPack = packName;
    if (lbl) lbl.textContent = `Nuevo nombre para "${packName}":`;
    inp.value = packName;
    closeAllModals();
    setModalOpenState(true);
    modal.style.display = 'flex';
    setTimeout(() => {
      inp.focus();
      inp.select();
    }, 20);
  }

  function copiarFilasSeleccionadas() {
    if (!selectedRowIndices.size) return false;
    const items = getItems();
    const indices = Array.from(selectedRowIndices).sort((a, b) => a - b);
    const copiados = indices.map(i => items[i]).filter(x => x && x.codigo);
    if (!copiados.length) return false;
    localStorage.setItem(LS.ROW_CLIPBOARD, JSON.stringify(copiados));
    playSound('pop');
    notificarEstadoTemporal(`${copiados.length} ${AREA_META.sustantivo.toLowerCase()} copiados · Ctrl+V en otro paquete`);
    return true;
  }

  function pegarFilasEnActual() {
    if (bloqueadoPorInyeccion()) return false;
    let clip = [];
    try { clip = JSON.parse(localStorage.getItem(LS.ROW_CLIPBOARD) || '[]'); } catch {}
    if (!Array.isArray(clip) || !clip.length) {
      notificarEstadoTemporal('Portapapeles de filas vacío');
      return false;
    }
    const items = getItems().filter(x => x.codigo && x.codigo.length >= 3);
    const existentes = new Set(items.map(x => x.codigo));
    let pegados = 0;
    clip.map(normalizarItem).forEach(it => {
      if (it.codigo && !existentes.has(it.codigo)) {
        existentes.add(it.codigo);
        items.push({ ...it, omitido: false });
        pegados++;
      }
    });
    if (!items.length) items.push(EMPTY_ROW());
    autoGuardar(items, null, 'Pegar filas');
    sessionStorage.setItem(STORAGE.editor, '1');
    actualizarEditor();
    playSound('pop');
    renderLista();
    actualizarBotonInicioSegunSGSS();
    notificarEstadoTemporal(pegados > 0 ? `+${pegados} pegados · Ctrl+Z deshacer` : 'Sin nuevos · códigos ya presentes');
    return true;
  }

  function eliminarFilasSeleccionadas() {
    if (bloqueadoPorInyeccion() || !selectedRowIndices.size) return;
    const items = getItems();
    const count = selectedRowIndices.size;
    const restantes = items.filter((_, idx) => !selectedRowIndices.has(idx));
    if (!restantes.length) restantes.push(EMPTY_ROW());
    clearSelection();
    autoGuardar(restantes, null, 'Eliminar selección');
    playSound('pop');
    renderLista();
    actualizarBotonInicioSegunSGSS();
    notificarEstadoTemporal(`${count} eliminadas · Ctrl+Z deshacer`);
  }

  function actualizarBotonInicioSegunSGSS() {
    if (getActivo()) return;
    const queue = buildExecutionQueue();
    const totalActivos = contarActivos();
    if (totalActivos > 0 && queue.length === 0) {
      actualizarSmartButton(`✓ Ya en ESSI · ${totalActivos} · Usa ↺`, 'exito', 0);
    } else if (queue.length < totalActivos && queue.length > 0) {
      actualizarSmartButton(`▶ Cargar ${queue.length} pendiente${queue.length > 1 ? 's' : ''}`, 'inicio', 0);
    } else {
      const noun = (queue.length === 1 ? AREA_META.sustantivoSing : AREA_META.sustantivo).toLowerCase();
      actualizarSmartButton(`▶ Cargar ${queue.length} ${noun}`, 'inicio', 0);
    }
  }

  function renderHeaderColMode() {
    const colToggle = document.getElementById('al-col-mode-toggle');
    if (!colToggle) return;
    colToggle.textContent = getViewMode() === 'name' ? `ABC ${AREA_META.sustantivo.toUpperCase()} ⇄` : '# CÓDIGO CPS ⇄';
  }

  function sincronizarMenuAcciones() {
    const actual = getPaqueteActual();
    const esTemp = actual === '⚡ TEMP';
    const packLbl = document.getElementById('al-menu-pack-name');
    if (packLbl) {
      if (esTemp) {
        packLbl.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;">${ICO.rayo}<span>BORRADOR</span></span>`;
      } else {
        packLbl.textContent = actual;
      }
    }
    const btnDel = document.getElementById('al-menu-delete');
    if (btnDel) btnDel.style.display = esTemp ? 'none' : 'inline-flex';
    actualizarBotonBorrador(actual);

    const spd = getSpeedMode();
    document.querySelectorAll('#al-menu-modal [data-set-speed]').forEach(b => {
      b.classList.toggle('active', b.dataset.setSpeed === spd);
    });
    actualizarIndicadorVelocidad();
  }

  function actualizarIndicadorVelocidad() {
    const areaIco = document.getElementById('al-hdr-area-ico');
    if (areaIco) areaIco.title = 'Doble clic: cambiar velocidad · Lento (con flecha), Estándar (con flecha), Turbo (directo)';
  }

  function aplicarIconosEnDOM() {
    ICO = buildUIIcons();
    actualizarIndicadorVelocidad();
    const setHtml = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };
    setHtml('al-hdr-area-ico', ICO.area);
    setHtml('al-mini-ico', ICO.areaMini);
    setHtml('al-btn-menu', ICO.menu);
    setHtml('al-btn-clear-temp', ICO.escoba);
    setHtml('al-grid-hdr-ico', renderIconoOficial(AREA_META.emojiBase, 15));
    setHtml('al-grid-hdr-ind', ICO.ind);
    const resetEl = document.getElementById('al-btn-reset-run');
    if (resetEl) resetEl.textContent = '↺';
    setHtml('al-menu-title-ico', ICO.menu);
    setHtml('al-menu-clone', `${ICO.clonar} Guardar como nuevo`);
    setHtml('al-menu-load-defaults', `${ICO.paquetes} ¿Deseas cargar paquetes base?`);
    setHtml('al-menu-clear', `${ICO.escoba} Vaciar lista`);
    setHtml('al-menu-delete', `${ICO.basura} Eliminar paquete`);
    setHtml('al-menu-help', `${ICO.manual} Manual`);
    setHtml('al-menu-debug', `${ICO.bug} Diagnóstico`);
    setHtml('al-menu-factory', `${ICO.reset} Restaurar`);
    setHtml('al-wand-ok', `Cargar en ${ICO.rayo} BORRADOR`);
    setHtml('al-wand-title-ico', ICO.magia);
    const spdLabels = {
      audit: `${ICO.pausado} Lento`,
      std: `${ICO.estandar} Estándar`,
      turbo: `${ICO.turbo} Turbo`
    };
    document.querySelectorAll('#al-menu-modal [data-set-speed]').forEach(b => {
      if (spdLabels[b.dataset.setSpeed]) b.innerHTML = spdLabels[b.dataset.setSpeed];
    });
    sincronizarMenuAcciones();
  }

  function eliminarPaquete(nom) {
    if (bloqueadoPorInyeccion()) return;
    if (!nom || nom === '⚡ TEMP') return;
    if (!confirm(`¿Eliminar el paquete "${nom}"?`)) return;
    const custom = getCustomPacksMap();
    delete custom[nom];
    localStorage.setItem(LS.CUSTOM_PACKS, JSON.stringify(custom));
    if (PAQUETES_DEFECTO[nom]) {
      const del = getDeletedDefaults();
      if (!del.includes(nom)) {
        del.push(nom);
        localStorage.setItem(LS.DELETED_DEFAULTS, JSON.stringify(del));
      }
    }
    try { window.dispatchEvent(new CustomEvent('sgss-presets-dirty')); } catch {}
    setPaqueteActual('⚡ TEMP');
    const base = clonarItems('⚡ TEMP');
    setItems(base);
    pushHistory(base, '⚡ TEMP', `Eliminar ${nom}`);
    closeAllModals();
    playSound('pop');
    renderTabs();
    renderLista();
    actualizarBotonInicioSegunSGSS();
    notificarEstadoTemporal(`Eliminado: ${nom}`);
  }

  function actualizarBotonBorrador(actual = getPaqueteActual()) {
    const esTemp = actual === '⚡ TEMP';
    const row = document.getElementById('al-editor-tools');
    if (row) row.style.setProperty('display', esTemp ? 'flex' : 'none', 'important');
    const btn = document.getElementById('al-btn-clear-temp');
    if (btn) btn.style.setProperty('display', esTemp ? 'inline-flex' : 'none', 'important');
  }

  let lastTabClickPack = null;
  let lastTabClickTs = 0;

  function renderTabs() {
    const container = document.getElementById('al-tabs-container');
    if (!container) return;
    container.innerHTML = '';
    const packs = getTodosLosPaquetes();
    const actual = getPaqueteActual();
    actualizarBotonBorrador(actual);

    Object.keys(packs).forEach(p => {
      const isAct = p === actual;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'al-tab-btn' + (isAct ? ' active' : '');
      if (p === '⚡ TEMP') {
        btn.innerHTML = `${ICO.rayo} <span>BORRADOR</span>`;
        btn.title = 'Borrador temporal\n1 clic: abrir lista · Doble clic: ocultar';
      } else {
        btn.textContent = p;
        btn.title = `${p}\nClic: seleccionar · Doble clic: mostrar/ocultar lista · Clic derecho: renombrar`;
      }

      btn.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        if (bloqueadoPorInyeccion()) return;
        const now = Date.now();
        const esTempTab = (p === '⚡ TEMP');
        if (lastTabClickPack === p && (now - lastTabClickTs) < 420) {
          lastTabClickPack = null;
          lastTabClickTs = 0;
          sessionStorage.setItem(STORAGE.editor, sessionStorage.getItem(STORAGE.editor) === '1' ? '0' : '1');
          playSound('pop');
          actualizarEditor();
          renderTabs();
          return;
        }
        lastTabClickPack = p;
        lastTabClickTs = now;
        if (p === getPaqueteActual()) {
          if (esTempTab && sessionStorage.getItem(STORAGE.editor) !== '1') {
            sessionStorage.setItem(STORAGE.editor, '1');
            playSound('pop');
            actualizarEditor();
            renderTabs();
          }
          return;
        }

        const ae = document.activeElement;
        if (ae && ae.closest && ae.closest('#al-lista') && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) {
          ae.dataset.skipRender = '1';
          ae.dispatchEvent(new Event('change'));
          ae.blur();
        }
        setPaqueteActual(p);
        const cloned = clonarItems(p);
        setItems(cloned);
        pushHistory(cloned, p, `Cambio a ${p}`);
        clearSelection();
        lastErrorIdx = -1;
        if (esTempTab && sessionStorage.getItem(STORAGE.editor) !== '1') {
          sessionStorage.setItem(STORAGE.editor, '1');
          actualizarEditor();
        }
        renderTabs();
        renderLista();
        actualizarBotonInicioSegunSGSS();
      });

      btn.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        abrirModalRenombrar(p);
      });

      container.appendChild(btn);
    });

    const btnAdd = document.createElement('button');
    btnAdd.type = 'button';
    btnAdd.className = 'al-tab-btn';
    btnAdd.innerHTML = ICO.mas;
    btnAdd.title = 'Crear nuevo paquete';
    btnAdd.onclick = () => {
      if (bloqueadoPorInyeccion()) return;
      const nom = prompt('Nombre del nuevo paquete:');
      if (nom && nom.trim()) {
        const n = nom.trim().toUpperCase();
        const inicial = [EMPTY_ROW()];
        setPaqueteActual(n);
        autoGuardar(inicial, n, `Crear ${n}`);
        clearSelection();
        sessionStorage.setItem(STORAGE.editor, '1');
        playSound('pop');
        actualizarEditor();
        renderTabs();
        renderLista();
        actualizarBotonInicioSegunSGSS();
      }
    };
    container.appendChild(btnAdd);

    const btnWand = document.createElement('button');
    btnWand.type = 'button';
    btnWand.className = 'al-tab-btn';
    btnWand.innerHTML = ICO.magia;
    btnWand.title = 'Pegar lista de exámenes o texto clínico';
    btnWand.onclick = () => {
      if (bloqueadoPorInyeccion()) return;
      setModalOpenState(true);
      document.getElementById('al-wand-modal').style.display = 'flex';
      const ta = document.getElementById('al-wand-text');
      ta.value = '';
      ta.focus();
      playSound('pop');
    };
    container.appendChild(btnWand);

    const btnEdit = document.createElement('button');
    btnEdit.type = 'button';
    btnEdit.className = 'al-tab-btn' + (sessionStorage.getItem(STORAGE.editor) === '1' ? ' active' : '');
    btnEdit.innerHTML = ICO.editar;
    btnEdit.title = 'Mostrar / ocultar editor de filas';
    btnEdit.onclick = () => {
      sessionStorage.setItem(STORAGE.editor, sessionStorage.getItem(STORAGE.editor) === '1' ? '0' : '1');
      playSound('pop');
      actualizarEditor();
      renderTabs();
    };
    container.appendChild(btnEdit);
  }

  function renderLista() {
    const box = document.getElementById('al-lista');
    const scrollBox = document.getElementById('al-lista-scroll') || box;
    const sb = document.getElementById('al-status-text');
    if (!box) return;
    closeAutocomplete();

    const prevScroll = scrollBox ? scrollBox.scrollTop : 0;
    const items = getItems();
    const openNotes = getOpenNotes();
    const isNameMode = getViewMode() === 'name';
    const fontClass = isNameMode ? 'al-name-font' : 'al-mono';
    clampSelection(items.length);

    const counts = new Map();
    items.forEach(it => {
      if (!it.omitido && it.codigo) counts.set(it.codigo, (counts.get(it.codigo) || 0) + 1);
    });

    box.innerHTML = items.map((it, i) => {
      const datos = obtenerDatosAnalisis(it.codigo);
      const isDup = !it.omitido && it.codigo && (counts.get(it.codigo) || 0) > 1;
      const isInvalid = Boolean(it.codigo && it.codigo.length < 3);
      const badgeTipo = renderBadgeTipo(it.codigo, datos.texto, datos.esPerfil, i);
      const noteOpen = openNotes.includes(i);
      const hasNote = Boolean(it.indicacion && it.indicacion.trim());
      const icoHtml = renderIconoOficial(datos.emoji, 15);

      return `
        <div class="al-item ${it.omitido ? 'is-omitted' : ''}" data-i="${i}">
          <div class="al-row">
            <span id="al-ico-${i}" class="al-row-ico" data-i="${i}" title="Clic: seleccionar · Ctrl+Clic: múltiple · Shift+Clic: rango · Clic der.: omitir ⊘">${icoHtml}</span>
            <input type="text" class="al-cod ${fontClass} ${isDup ? 'is-duplicate' : ''} ${isInvalid ? 'is-invalid' : ''}" data-i="${i}" autocomplete="one-time-code" spellcheck="false" value="${escapeHtml(formatearValorCelda(it.codigo))}" placeholder="${escapeHtml(AREA_META.placeholder)}" />
            <div style="display:flex;justify-content:center;">${badgeTipo}</div>
            <button type="button" class="al-tab-btn al-btn-nota ${noteOpen ? 'active' : ''} ${hasNote ? 'has-note' : ''}" data-i="${i}" title="Clic: indicación clínica · Shift+Clic: abrir o cerrar todas">${ICO.ind}</button>
            <button type="button" class="al-tab-btn al-del-row" data-i="${i}" title="Eliminar fila · Ctrl+Z deshacer">${ICO.borrar}</button>
          </div>
          <div class="al-ind-panel ${noteOpen ? 'open' : ''}" id="al-ind-panel-${i}">
            <textarea class="al-ind-text" data-i="${i}" placeholder="INDICACIÓN CLÍNICA OPCIONAL · EJ: RODILLA DERECHA, D/C FRACTURA">${escapeHtml(it.indicacion || '')}</textarea>
          </div>
        </div>
      `;
    }).join('');

    if (scrollBox) scrollBox.scrollTop = prevScroll;
    if (sb) sb.textContent = textoResumenEstado();
    actualizarVisual(getStepIdx());
    enlazarEventosLista();
  }

  function enlazarEventosLista() {
    // Selección estilo Windows + Clic derecho para omitir en el icono de fila
    document.querySelectorAll('#al-lista .al-row-ico').forEach(ico => {
      ico.addEventListener('click', (e) => {
        if (bloqueadoPorInyeccion()) return;
        const i = +ico.dataset.i;
        if (e.shiftKey && selectionAnchorIdx >= 0) {
          const desde = Math.min(selectionAnchorIdx, i);
          const hasta = Math.max(selectionAnchorIdx, i);
          selectedRowIndices = new Set();
          for (let k = desde; k <= hasta; k++) selectedRowIndices.add(k);
        } else if (e.ctrlKey || e.metaKey) {
          if (selectedRowIndices.has(i)) selectedRowIndices.delete(i);
          else { selectedRowIndices.add(i); selectionAnchorIdx = i; }
        } else {
          const eraUnica = selectedRowIndices.size === 1 && selectedRowIndices.has(i);
          selectedRowIndices = new Set();
          if (!eraUnica) { selectedRowIndices.add(i); selectionAnchorIdx = i; }
          else selectionAnchorIdx = -1;
        }
        actualizarVisual(getStepIdx());
        const sb = document.getElementById('al-status-text');
        if (sb) sb.textContent = textoResumenEstado();
      });

      ico.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (bloqueadoPorInyeccion()) return;
        const items = getItems();
        const i = +ico.dataset.i;
        if (!items[i]) return;
        const targets = (selectedRowIndices.size > 1 && selectedRowIndices.has(i))
          ? Array.from(selectedRowIndices)
          : [i];
        const nextVal = !items[i].omitido;
        targets.forEach(idx => { if (items[idx]) items[idx].omitido = nextVal; });
        autoGuardar(items, null, 'Omitir/Reactivar');
        playSound('pop');
        renderLista();
        actualizarBotonInicioSegunSGSS();
      });
    });

    // Inputs de código / búsqueda + tooltip + renombrado local
    document.querySelectorAll('#al-lista input.al-cod').forEach(inp => {
      inp.addEventListener('mouseenter', () => {
        const it = getItems()[+inp.dataset.i];
        if (!it || !it.codigo) return;
        const datos = obtenerDatosAnalisis(it.codigo);
        showClinicalTooltip(inp, it.codigo, datos.texto, renderBadgeTipo(it.codigo, datos.texto, datos.esPerfil), it.indicacion);
      });
      inp.addEventListener('mouseleave', hideClinicalTooltip);

      inp.addEventListener('input', e => {
        hideClinicalTooltip();
        const val = e.target.value.trim();
        if (val.length >= 2) renderAutocomplete(e.target, val);
        else closeAutocomplete();
      });

      inp.addEventListener('blur', () => {
        setTimeout(() => { if (acActiveInput === inp) closeAutocomplete(); }, 130);
      });

      inp.addEventListener('change', e => {
        if (bloqueadoPorInyeccion()) return;
        const items = getItems();
        const i = +e.target.dataset.i;
        if (!items[i]) return;
        const resuelto = resolverEntradaLab(e.target.value, items[i].codigo);
        items[i].codigo = resuelto;
        if (resuelto && items[i].omitido) items[i].omitido = false;
        e.target.value = formatearValorCelda(resuelto);
        autoGuardar(items, null, `Editar fila ${i + 1}`);
        if (e.target.dataset.skipRender === '1') {
          delete e.target.dataset.skipRender;
          return;
        }
        renderLista();
        actualizarBotonInicioSegunSGSS();
      });

      inp.addEventListener('keydown', e => {
        if (acActiveInput === inp && acResults.length > 0) {
          if (e.key === 'ArrowDown') { e.preventDefault(); highlightAutocomplete(acSelectedIdx + 1); return; }
          if (e.key === 'ArrowUp') { e.preventDefault(); highlightAutocomplete(acSelectedIdx - 1); return; }
          if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeAutocomplete(); return; }
          if (e.key === 'Enter' && acSelectedIdx >= 0 && acResults[acSelectedIdx]) {
            e.preventDefault();
            e.stopPropagation();
            selectAutocompleteItem(acResults[acSelectedIdx]);
            if (e.shiftKey || e.ctrlKey || e.metaKey) agregarFilaVacia();
            return;
          }
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          const rowIdx = +e.target.dataset.i;
          e.target.dispatchEvent(new Event('change'));
          if (e.shiftKey || e.ctrlKey || e.metaKey) {
            agregarFilaVacia();
          } else {
            enfocarFilaAlFinal(rowIdx);
          }
        }
      });

      // Solo Ctrl + Clic derecho para renombrar (evita cambios accidentales con doble clic)
      inp.addEventListener('contextmenu', (e) => {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          const cod = getItems()[+inp.dataset.i]?.codigo || '';
          if (!cod || cod.length < 3) return;
          const official = CATALOGO_AREA[cod] || '';
          const actual = getNombreCatalogo(cod);
          const nuevo = prompt(
            `Personalizar etiqueta local para ${cod}:\nDéjalo vacío para restaurar el nombre oficial.`,
            actual
          );
          if (nuevo === null) return;
          guardarEnDiccionario(cod, nuevo.trim());
          playSound('pop');
          renderLista();
          notificarEstadoTemporal(nuevo.trim() ? `Etiqueta guardada para ${cod}` : `Nombre oficial restaurado · ${official ? cod : 'base'}`);
        }
      });
    });

    // Botón de indicaciones (📝) + Shift+Clic abre/cierra todas
    document.querySelectorAll('#al-lista .al-btn-nota').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const i = +btn.dataset.i;
        const items = getItems();
        let openNotes = getOpenNotes();
        if (e.shiftKey) {
          openNotes = openNotes.length === items.length ? [] : items.map((_, idx) => idx);
        } else if (openNotes.includes(i)) {
          openNotes = openNotes.filter(x => x !== i);
        } else {
          openNotes.push(i);
        }
        setOpenNotes(openNotes);
        playSound('pop');
        renderLista();
        if (openNotes.includes(i) && !e.shiftKey) {
          document.querySelector(`#al-ind-panel-${i} textarea`)?.focus();
        }
      });
    });

    document.querySelectorAll('#al-lista textarea.al-ind-text').forEach(ta => {
      ta.addEventListener('change', () => {
        const items = getItems();
        const i = +ta.dataset.i;
        if (!items[i]) return;
        items[i].indicacion = ta.value.trim();
        autoGuardar(items, null, 'Editar indicación');
        renderLista();
      });
    });

    // Clic derecho en badge de muestra (Patología Clínica) para corregir/rotar muestra
    if (!IS_IMG) {
      document.querySelectorAll('#al-lista .al-badge-mod[data-cod]').forEach(b => {
        b.style.cursor = 'pointer';
        b.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          rotarMuestraCodigo(b.dataset.cod);
        });
      });
    }

    // Eliminar fila individual
    document.querySelectorAll('#al-lista .al-del-row').forEach(btn => {
      btn.addEventListener('click', () => {
        if (bloqueadoPorInyeccion()) return;
        const items = getItems();
        const idx = +btn.dataset.i;
        if (items.length <= 1) items[0] = EMPTY_ROW();
        else items.splice(idx, 1);
        clearSelection();
        autoGuardar(items, null, 'Eliminar fila');
        playSound('pop');
        renderLista();
        actualizarBotonInicioSegunSGSS();
      });
    });
  }

  function actualizarSmartButton(texto, tipo = 'inicio', progressPct = 0) {
    const btn = document.getElementById('al-btn-smart');
    const txt = document.getElementById('al-smart-text');
    const prog = document.getElementById('al-smart-prog');
    if (!btn || !txt) return;
    txt.textContent = texto;
    btn.className = `al-tab-btn al-smart-btn state-${tipo}`;
    const miniBolt = document.getElementById('al-mini-bolt');
    if (miniBolt) miniBolt.classList.toggle('is-running', tipo === 'proceso');
    if (prog) prog.style.width = `${Math.max(0, Math.min(100, progressPct))}%`;
  }

  function actualizarVisual(stepIdx) {
    const items = getItems();
    const running = getActivo();
    const queue = getExecutionQueue();
    const currentRealIdx = (running && stepIdx < queue.length) ? queue[stepIdx] : -1;
    const completedInRun = running ? new Set(queue.slice(0, stepIdx)) : new Set();
    const grabadosSGSS = obtenerCodigosGrabadosSGSS();

    items.forEach((it, i) => {
      const ico = document.getElementById('al-ico-' + i);
      const row = document.querySelector(`#al-lista .al-item[data-i="${i}"]`);
      const datos = obtenerDatosAnalisis(it.codigo);
      const isErr = (i === lastErrorIdx);
      const isCurrent = (!isErr && running && i === currentRealIdx && !it.omitido);
      const isDone = (!isErr && !it.omitido && it.codigo && (completedInRun.has(i) || grabadosSGSS.has(it.codigo)));
      const isSelected = (!running && selectedRowIndices.has(i));

      if (ico) {
        if (it.omitido) ico.innerHTML = '<span style="font-weight:800;">⊘</span>';
        else if (isErr) ico.innerHTML = '<span style="color:#ef4444;font-weight:800;">✖</span>';
        else if (isCurrent) ico.innerHTML = '<span style="color:#818cf8;font-weight:800;">▶</span>';
        else if (isDone) ico.innerHTML = '<span style="color:#10b981;font-weight:800;">✓</span>';
        else if (isSelected) ico.innerHTML = '<span style="font-weight:800;">☑</span>';
        else ico.innerHTML = renderIconoOficial(datos.emoji, 15);
      }
      if (row) {
        row.classList.toggle('is-error', isErr);
        row.classList.toggle('is-current', isCurrent);
        row.classList.toggle('is-selected', isSelected);
        row.classList.toggle('is-done', Boolean(isDone));
        row.classList.toggle('is-omitted', Boolean(it.omitido));
      }
    });
  }

  function setModalOpenState(open) {
    const panel = document.getElementById('al-panel');
    if (panel) {
      panel.classList.toggle('al-modal-open', Boolean(open));
      anclarEnEsquina(panel);
    }
  }

  function closeAllModals() {
    ['al-wand-modal', 'al-rename-modal', 'al-menu-modal', 'al-help-modal'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    });
    setModalOpenState(false);
  }

  function getPanelCorner() {
    const c = localStorage.getItem('al_panel_corner_v1') || 'br';
    return ['br', 'bl', 'tr', 'tl'].includes(c) ? c : 'br';
  }

  function anclarEnEsquina(panel, cornerOverride = null) {
    if (!panel) return;
    const valid = ['br', 'bl', 'tr', 'tl'];
    const corner = (cornerOverride && valid.includes(cornerOverride)) ? cornerOverride : getPanelCorner();
    if (cornerOverride && valid.includes(cornerOverride)) {
      try { localStorage.setItem('al_panel_corner_v1', corner); } catch {}
    }
    const margin = 16;
    if (!panel.classList.contains('al-minimized')) {
      const maxW = Math.max(280, Math.min(580, window.innerWidth - margin * 2));
      const curW = parseFloat(panel.style.width || '');
      if (Number.isFinite(curW) && curW > maxW) {
        panel.style.width = `${maxW}px`;
      }
    }
    panel.style.left = corner.endsWith('l') ? `${margin}px` : 'auto';
    panel.style.right = corner.endsWith('r') ? `${margin}px` : 'auto';
    panel.style.top = corner.startsWith('t') ? `${margin}px` : 'auto';
    panel.style.bottom = corner.startsWith('b') ? `${margin}px` : 'auto';
    panel.classList.toggle('al-anchor-left', corner.endsWith('l'));
  }

  function toggleMinimize() {
    const panel = document.getElementById('al-panel');
    if (!panel) return;
    const isMin = sessionStorage.getItem(STORAGE.min) === '1';
    sessionStorage.setItem(STORAGE.min, isMin ? '0' : '1');
    panel.classList.toggle('al-minimized', !isMin);
    anclarEnEsquina(panel);
    closeAutocomplete();
    closeAllModals();
    playSound('pop');
  }

  function actualizarEditor() {
    const ed = document.getElementById('al-editor-container');
    if (ed) ed.style.display = sessionStorage.getItem(STORAGE.editor) === '1' ? 'block' : 'none';
    anclarEnEsquina(document.getElementById('al-panel'));
  }

  // ==========================================
  // 8. ESTILOS CON LOS 4 SKINS DE AUTO-RECETA + PANEL DOM
  // ==========================================
  function inyectarEstilosSkins() {
    if (document.getElementById('al-style-v21')) return;
    const styleEl = document.createElement('style');
    styleEl.id = 'al-style-v21';
    styleEl.textContent = `
      @keyframes al-shimmer { 0% { background-position: -200% 0; } 100% { background-position: 200% 0; } }
      @keyframes al-fade-in { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
      @keyframes al-done-flash { 0% { background-color: rgba(16, 185, 129, 0.34); } 100% { background-color: transparent; } }
      @keyframes al-err-shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-3px); } 75% { transform: translateX(3px); } }
      @keyframes al-busy-pulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(59, 91, 219, 0.45); } 50% { box-shadow: 0 0 0 8px rgba(59, 91, 219, 0); } }
      #al-panel, #al-panel *, #al-autocomplete, #al-autocomplete *, #al-tooltip, #al-tooltip * { box-sizing: border-box !important; -webkit-font-smoothing: antialiased !important; }
      #al-panel { position: fixed; z-index: 99998; bottom: 16px; right: 16px; width: 358px; min-width: 342px; max-width: min(580px, calc(100vw - 32px)) !important; max-height: calc(100vh - 32px) !important; font-size: 12.5px !important; user-select: none !important; resize: none !important; overflow: hidden; transition: border-color 0.14s ease, box-shadow 0.14s ease; }
      .al-resize-handle { position: absolute; bottom: 2px; left: 2px; width: 14px; height: 14px; display: flex; align-items: flex-end; justify-content: flex-start; cursor: ew-resize; z-index: 25; opacity: 0.52; color: #64748b; transition: opacity 0.14s ease, color 0.14s ease; user-select: none !important; }
      .al-resize-handle:hover { opacity: 1; color: #3b5bdb; }
      #al-panel.al-anchor-left .al-resize-handle { left: auto; right: 2px; transform: scaleX(-1); }
      #al-panel.al-minimized #al-resize-handle { display: none !important; }
      #al-panel #al-status-bar { padding-left: 14px; padding-right: 4px; }
      #al-panel.al-anchor-left #al-status-bar { padding-left: 4px; padding-right: 14px; }
      html[data-ar-skin="studio"] .al-resize-handle { color: #94a3b8; }
      html[data-ar-skin="studio"] .al-resize-handle:hover { color: #a5b4fc; }
      html[data-ar-skin="teal"] .al-resize-handle { color: #4dd0e1; }
      html[data-ar-skin="teal"] .al-resize-handle:hover { color: #00e5ff; }
      html[data-ar-skin="win95"] .al-resize-handle { color: #000000; }
      #al-quick-search-wrap { margin-bottom: 6px; }
      #al-quick-search { width: 100% !important; height: 27px !important; padding: 4px 8px !important; font-size: 11.5px !important; font-weight: 500 !important; outline: none !important; }
      #al-panel.al-modal-open { min-height: 350px !important; }
      #al-lista input, .al-ind-text, #al-wand-text, #al-tooltip { user-select: text !important; }

      #al-panel button:focus-visible, #al-panel input:focus-visible, #al-panel textarea:focus-visible { outline: 2px solid #3b5bdb !important; outline-offset: 1px !important; }
      #al-lista-scroll { max-height: min(218px, 36vh); overflow-y: auto !important; overflow-x: hidden !important; margin-bottom: 6px; padding: 0 !important; scrollbar-width: thin !important; scrollbar-color: rgba(148,163,184,0.45) transparent !important; }
      #al-lista { overflow: visible !important; padding: 0 !important; margin: 0 !important; }
      #al-lista-scroll::-webkit-scrollbar, #al-lista::-webkit-scrollbar, #al-autocomplete::-webkit-scrollbar, .al-modal-box::-webkit-scrollbar { width: 5px !important; height: 5px !important; }
      #al-lista-scroll::-webkit-scrollbar-track, #al-lista::-webkit-scrollbar-track, #al-autocomplete::-webkit-scrollbar-track, .al-modal-box::-webkit-scrollbar-track { background: transparent !important; }
      #al-lista-scroll::-webkit-scrollbar-thumb, #al-lista::-webkit-scrollbar-thumb, #al-autocomplete::-webkit-scrollbar-thumb, .al-modal-box::-webkit-scrollbar-thumb { background: rgba(148,163,184,0.45) !important; border-radius: 10px !important; }
      #al-header { display: flex !important; align-items: center !important; justify-content: space-between !important; margin-bottom: 7px !important; cursor: grab; padding: 4px 6px !important; font-weight: 800 !important; font-size: 13px !important; text-transform: uppercase !important; letter-spacing: 0.4px !important; position: relative; }
      #al-header:active { cursor: grabbing; }
      .al-drag-grip { opacity: 0.45; font-size: 11px; letter-spacing: 1px; pointer-events: none; }

      #al-tabs-container { display: flex !important; flex-wrap: wrap !important; gap: 4px !important; margin-bottom: 7px !important; overflow: visible !important; }
      #al-tabs-container .al-tab-btn { max-width: 145px; overflow: hidden; text-overflow: ellipsis; }
      .al-tab-btn { display: inline-flex !important; align-items: center !important; justify-content: center !important; gap: 4px !important; font-size: 11px !important; font-weight: 600 !important; padding: 4px 8px !important; outline: none !important; white-space: nowrap !important; cursor: pointer !important; transition: transform 0.12s cubic-bezier(0.2, 0, 0, 1), background 0.14s ease, border-color 0.14s ease; }
      .al-tab-btn:active:not(:disabled) { transform: scale(0.97) !important; }
      .al-tab-btn.has-note { border-color: #38bdf8 !important; box-shadow: 0 0 6px rgba(56,189,248,0.35) !important; }

      #al-editor-container { padding: 6px !important; margin-bottom: 6px !important; animation: al-fade-in 0.14s cubic-bezier(0.2, 0, 0, 1); }
      .al-item { margin-bottom: 4px; padding: 2px 3px !important; border-left: 3px solid transparent !important; width: 100% !important; transition: background-color 0.16s ease; }
      .al-item.is-omitted { opacity: 0.42 !important; filter: grayscale(0.85); }
      .al-item.is-omitted input { text-decoration: line-through !important; }
      .al-item.is-error { border-left-color: #ef4444 !important; background: rgba(239,68,68,0.16) !important; border-radius: 5px; animation: al-err-shake 0.24s ease-in-out; }
      .al-item.is-done { animation: al-done-flash 0.35s ease-out; }
      .al-item.is-done .al-cod { opacity: 0.86; }

      .al-row { display: grid !important; grid-template-columns: 24px minmax(0, 1fr) 48px 26px 26px !important; gap: 5px !important; align-items: center !important; width: 100% !important; }
      .al-grid-header { position: sticky !important; top: 0 !important; z-index: 3 !important; display: grid !important; grid-template-columns: 24px minmax(0, 1fr) 48px 26px 26px !important; gap: 5px !important; margin-bottom: 2px !important; font-size: 11px !important; font-weight: 700 !important; text-align: center !important; padding: 2px 3px 4px 3px !important; border-left: 3px solid transparent !important; align-items: center !important; width: 100% !important; }
      .al-grid-header > span { display: inline-flex !important; align-items: center !important; justify-content: center !important; min-width: 0 !important; width: 100% !important; }
      .al-grid-header > #al-col-mode-toggle { justify-content: flex-start !important; padding-left: 4px !important; }
      .al-row-ico, #al-grid-hdr-ico { cursor: pointer !important; display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 23px; border-radius: 5px; transition: transform 0.12s ease; }
      .al-row-ico:hover, #al-grid-hdr-ico:hover { transform: scale(1.06); }
      .al-ico-img { display: inline-block !important; object-fit: contain !important; pointer-events: none !important; flex-shrink: 0 !important; }

      .al-mono { font-family: "JetBrains Mono", Consolas, monospace !important; font-variant-numeric: tabular-nums !important; font-weight: 600 !important; font-size: 11.5px !important; }
      .al-name-font { font-family: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif !important; font-weight: 500 !important; font-size: 11px !important; }
      #al-lista input.al-cod { padding: 3px 6px !important; outline: none !important; text-align: left !important; width: 100% !important; height: 24px !important; text-overflow: ellipsis !important; }
      #al-lista input.is-duplicate { border-color: #f59e0b !important; background-color: rgba(245,158,11,0.16) !important; }
      #al-lista input.is-invalid { border-color: #ef4444 !important; color: #ef4444 !important; font-weight: 700 !important; }
      .al-btn-nota, .al-del-row { width: 26px !important; min-width: 26px !important; height: 24px !important; padding: 0 !important; }

      .al-ind-panel { display: none; margin: 3px 2px 2px 26px; padding: 4px; border-radius: 5px; border-left: 2px solid #3b5bdb; }
      .al-ind-panel.open { display: block; }
      .al-ind-text { width: 100% !important; height: 28px !important; min-height: 28px !important; resize: none !important; font-family: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif !important; font-size: 11px !important; padding: 3px 6px !important; outline: none !important; }

      .al-badge-perfil { background: #0284c7; color: #fff; font-size: 9px; font-weight: 700; padding: 2px 4px; border-radius: 4px; flex-shrink: 0; }
      .al-badge-exa { background: #334155; color: #cbd5e1; font-size: 9px; font-weight: 700; padding: 2px 4px; border-radius: 4px; flex-shrink: 0; }
      .al-badge-mod { color: #fff; font-size: 9px; font-weight: 700; padding: 2px 5px; border-radius: 4px; letter-spacing: 0.2px; flex-shrink: 0; }
      .al-mod-rx { background: #0284c7; } .al-mod-eco { background: #059669; } .al-mod-dop { background: #0d9488; }
      .al-mod-tac { background: #d97706; } .al-mod-rmn { background: #7c3aed; } .al-mod-mamo { background: #db2777; }
      .al-mod-ang { background: #e11d48; } .al-mod-dens { background: #4f46e5; } .al-mod-mn { background: #65a30d; }
      .al-mod-rt { background: #b45309; } .al-mod-proc { background: #475569; }
      .al-mue-sang { background: #dc2626; } .al-mue-ori { background: #d97706; } .al-mue-hec { background: #92400e; }
      .al-mue-esp { background: #0891b2; } .al-mue-lcr { background: #7c3aed; } .al-mue-liq { background: #4f46e5; }
      .al-mue-sec { background: #be185d; } .al-mue-gen { background: #475569; } .al-mue-perf { background: #0284c7; }

      .al-action-row { display: flex; gap: 5px; align-items: stretch; margin-bottom: 6px; }
      .al-smart-btn { font-weight: 700 !important; position: relative !important; display: flex !important; align-items: center !important; justify-content: center !important; padding: 8px 0 !important; flex: 1 !important; font-size: 12.5px !important; overflow: hidden !important; }
      #al-smart-prog { position: absolute; left: 0; top: 0; height: 100%; width: 0%; background: rgba(255,255,255,0.24); z-index: 1; transition: width 0.25s ease; pointer-events: none; }
      #al-smart-text { position: relative; z-index: 2; }
      #al-status-bar { padding: 4px 6px !important; font-size: 11px !important; font-weight: 600 !important; min-height: 25px !important; display: flex; justify-content: space-between; align-items: center; border-radius: 6px; gap: 6px; }

      .al-modal-overlay { position: absolute !important; top: 0 !important; left: 0 !important; width: 100% !important; height: 100% !important; background: rgba(6,10,18,0.78) !important; z-index: 9999 !important; display: none; align-items: center; justify-content: center; backdrop-filter: blur(5px) !important; padding: 8px !important; }
      .al-modal-box { width: 96% !important; max-height: 95% !important; overflow-y: auto; padding: 10px 11px !important; font-size: 11.5px; border-radius: 8px; box-shadow: 0 12px 32px rgba(0,0,0,0.55) !important; animation: al-fade-in 0.14s cubic-bezier(0.2, 0, 0, 1); }
      .al-menu-sec { margin-bottom: 8px; padding-bottom: 7px; border-bottom: 1px solid rgba(148,163,184,0.2); }
      .al-menu-lbl { display: flex; justify-content: space-between; font-size: 10.5px; font-weight: 700; opacity: 0.85; margin-bottom: 5px; text-transform: uppercase; }
      .al-menu-row { display: flex; gap: 5px; flex-wrap: wrap; }
      .al-menu-btn { flex: 1; }
      .al-menu-seg { display: grid; gap: 4px; margin-bottom: 5px; }
      .al-menu-seg.cols-4 { grid-template-columns: repeat(4, 1fr); }
      .al-menu-seg.cols-3 { grid-template-columns: repeat(3, 1fr); }
      .al-menu-seg.cols-2 { grid-template-columns: repeat(2, 1fr); }

      #al-autocomplete { position: fixed; z-index: 2147483647; display: none; max-height: 290px; overflow-y: auto; border-radius: 8px; padding: 3px; box-shadow: 0 14px 32px rgba(0,0,0,0.6) !important; font-family: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif !important; animation: al-fade-in 0.14s cubic-bezier(0.2, 0, 0, 1); }
      .al-ac-item { display: flex; align-items: flex-start; gap: 8px; padding: 6px 8px; border-radius: 5px; cursor: pointer; font-size: 11.5px; }
      .al-ac-code { font-family: "JetBrains Mono", Consolas, monospace; font-size: 11px; font-weight: 600; flex: 0 0 auto; padding-top: 1px; opacity: 0.9; }
      .al-ac-name { flex: 1; min-width: 0; white-space: normal; line-height: 1.3; word-break: break-word; }

      #al-tooltip { position: fixed !important; z-index: 2147483647 !important; display: none; pointer-events: none !important; border-radius: 7px; padding: 7px 10px !important; box-shadow: 0 10px 26px rgba(0,0,0,0.55); font-family: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif !important; }
      #al-help-modal .al-modal-box { font-family: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif !important; font-size: 11.5px !important; line-height: 1.42 !important; }
      #al-help-modal .al-modal-box code { font-family: "JetBrains Mono", Consolas, monospace !important; font-size: 10.5px !important; padding: 1px 4px; border-radius: 4px; background: rgba(148,163,184,0.18); }
      #al-wand-text { font-family: "JetBrains Mono", Consolas, monospace !important; }
      .al-tip-head { display: flex; align-items: center; gap: 6px; margin-bottom: 4px; }
      .al-tip-body { font-size: 11.5px; line-height: 1.35; white-space: normal; word-break: break-word; }
      .al-tip-ind { margin-top: 4px; padding-top: 4px; border-top: 1px solid rgba(148,163,184,0.25); font-size: 10.5px; opacity: 0.92; }

      #al-mini-bolt { display: flex !important; align-items: center !important; justify-content: center !important; width: 50px !important; height: 50px !important; border-radius: 50% !important; cursor: pointer !important; transition: transform 0.18s ease !important; }
      #al-mini-bolt:hover { transform: scale(1.08) !important; }
      #al-mini-bolt.is-running { animation: al-busy-pulse 1.6s infinite ease-in-out !important; }
      @media (prefers-reduced-motion: reduce) { #al-panel, #al-panel * { animation: none !important; transition: none !important; } }

      /* SKIN 1: STUDIO DARK */
      html[data-ar-skin="studio"] #al-panel { font-family: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif !important; color: #f1f5f9 !important; border-radius: 12px !important; padding: 10px !important; border: 1px solid transparent !important; background: linear-gradient(#121824, #121824) padding-box, linear-gradient(135deg, rgba(255,255,255,0.28), rgba(99,102,241,0.38) 48%, rgba(255,255,255,0.06)) border-box !important; box-shadow: 0 16px 36px -6px rgba(0,0,0,0.7) !important; }
      html[data-ar-skin="studio"] #al-quick-search { background: #0f1624 !important; color: #f1f5f9 !important; border: 1px solid rgba(129,140,248,0.38) !important; border-radius: 7px !important; }
      html[data-ar-skin="studio"] #al-quick-search:focus { border-color: #818cf8 !important; box-shadow: 0 0 0 2px rgba(99,102,241,0.28) !important; }
      html[data-ar-skin="studio"] #al-header { color: #f8fafc !important; border-bottom: 1px solid rgba(255,255,255,0.08) !important; padding-bottom: 7px !important; }
      html[data-ar-skin="studio"] .al-area-pill { background: rgba(99,102,241,0.2); color: #c7d2fe; border: 1px solid rgba(129,140,248,0.45); }
      html[data-ar-skin="studio"] #al-editor-container { background: #182234 !important; border: 1px solid rgba(255,255,255,0.09) !important; border-radius: 8px !important; }
      html[data-ar-skin="studio"] .al-tab-btn { background: linear-gradient(180deg, #253352 0%, #1a253d 100%) !important; color: #cbd5e1 !important; border: 1px solid rgba(255,255,255,0.14) !important; border-radius: 6px !important; }
      html[data-ar-skin="studio"] .al-tab-btn:hover:not(:disabled) { background: linear-gradient(180deg, #2e4066 0%, #212f4d 100%) !important; color: #fff !important; border-color: rgba(129,140,248,0.45) !important; }
      html[data-ar-skin="studio"] .al-tab-btn.active { color: #fff !important; border: 1px solid transparent !important; background: linear-gradient(180deg, #3b5bdb 0%, #2b44b8 100%) padding-box, linear-gradient(135deg, rgba(255,255,255,0.45), rgba(129,140,248,0.6), rgba(255,255,255,0.12)) border-box !important; box-shadow: 0 2px 10px rgba(59,91,219,0.38) !important; }
      html[data-ar-skin="studio"] .al-row-ico { background: rgba(255,255,255,0.08) !important; border: 1px solid rgba(255,255,255,0.12) !important; }
      html[data-ar-skin="studio"] .al-ico-img { filter: brightness(1.12) saturate(1.15) drop-shadow(0 1px 2px rgba(0,0,0,0.82)) drop-shadow(0 0 1.5px rgba(255,255,255,0.28)) !important; }
      html[data-ar-skin="studio"] #al-lista input, html[data-ar-skin="studio"] .al-ind-text, html[data-ar-skin="studio"] #al-wand-text { background: #0f1624 !important; color: #f1f5f9 !important; border: 1px solid rgba(129,140,248,0.24) !important; border-radius: 6px !important; }
      html[data-ar-skin="studio"] #al-lista input:focus, html[data-ar-skin="studio"] .al-ind-text:focus, html[data-ar-skin="studio"] #al-wand-text:focus { border-color: rgba(129,140,248,0.85) !important; box-shadow: 0 0 0 2px rgba(99,102,241,0.28) !important; background: #141d30 !important; }
      html[data-ar-skin="studio"] .al-item.is-selected { border-left-color: #818cf8 !important; background-color: rgba(99,102,241,0.18) !important; border-radius: 6px; }
      html[data-ar-skin="studio"] .al-item.is-current { border-left-color: #818cf8 !important; background-color: rgba(99,102,241,0.16) !important; background-image: linear-gradient(90deg, rgba(129,140,248,0) 0%, rgba(129,140,248,0.28) 50%, rgba(129,140,248,0) 100%) !important; background-size: 200% 100% !important; animation: al-shimmer 2s infinite linear !important; border-radius: 6px; }
      html[data-ar-skin="studio"] .al-tab-btn.state-inicio { color: #fff !important; border-radius: 8px !important; background: linear-gradient(180deg, #3b5bdb 0%, #283f9e 100%) !important; border: 1px solid rgba(129,140,248,0.5) !important; }
      html[data-ar-skin="studio"] .al-tab-btn.state-proceso { background: linear-gradient(180deg, #ef4444 0%, #dc2626 100%) !important; color: #fff !important; border-radius: 8px !important; }
      html[data-ar-skin="studio"] .al-tab-btn.state-exito { background: linear-gradient(180deg, #10b981 0%, #059669 100%) !important; color: #fff !important; border-radius: 8px !important; }
      html[data-ar-skin="studio"] #al-status-bar { background: rgba(255,255,255,0.04) !important; color: #cbd5e1 !important; border: 1px solid rgba(255,255,255,0.08) !important; }
      html[data-ar-skin="studio"] #al-tooltip, html[data-ar-skin="studio"] .al-modal-box, html[data-ar-skin="studio"] #al-autocomplete { color: #f1f5f9 !important; background: #141d2e !important; border: 1px solid rgba(129,140,248,0.45) !important; }
      html[data-ar-skin="studio"] .al-ac-code { color: #7dd3fc; }
      html[data-ar-skin="studio"] .al-ac-item:hover, html[data-ar-skin="studio"] .al-ac-item.is-active { background: #3b5bdb !important; color: #fff !important; }
      html[data-ar-skin="studio"] #al-mini-bolt { background: #121824 !important; color: #818cf8 !important; border: 1px solid rgba(129,140,248,0.5) !important; box-shadow: 0 8px 24px rgba(0,0,0,0.6) !important; }

      /* SKIN 2: STUDIO LIGHT */
      html[data-ar-skin="light"] #al-panel { font-family: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif !important; background: #ffffff !important; color: #0f172a !important; border-radius: 12px !important; padding: 10px !important; border: 1px solid #cbd5e1 !important; box-shadow: 0 18px 40px -8px rgba(15,23,42,0.22) !important; }
      html[data-ar-skin="light"] #al-header { color: #0f172a !important; border-bottom: 1px solid #e2e8f0 !important; padding-bottom: 7px !important; }
      html[data-ar-skin="light"] .al-area-pill { background: #e0e7ff; color: #1e3a8a; border: 1px solid #6366f1; }
      html[data-ar-skin="light"] #al-editor-container { background: #f1f5f9 !important; border: 1px solid #cbd5e1 !important; border-radius: 8px !important; }
      html[data-ar-skin="light"] .al-tab-btn { background: linear-gradient(180deg, #fff 0%, #f8fafc 100%) !important; color: #1e293b !important; border: 1px solid #94a3b8 !important; border-radius: 6px !important; }
      html[data-ar-skin="light"] .al-tab-btn:hover:not(:disabled) { background: #fff !important; color: #2b44b8 !important; border-color: #3b5bdb !important; }
      html[data-ar-skin="light"] .al-tab-btn.active { color: #fff !important; border: 1px solid #1e3a8a !important; background: linear-gradient(180deg, #3b5bdb 0%, #2b44b8 100%) !important; }
      html[data-ar-skin="light"] .al-row-ico { background: rgba(15,23,42,0.06) !important; border: 1px solid rgba(15,23,42,0.12) !important; }
      html[data-ar-skin="light"] .al-ico-img { filter: contrast(1.08) saturate(1.1) drop-shadow(0 1px 1.5px rgba(15,23,42,0.42)) !important; }
      html[data-ar-skin="light"] #al-lista input, html[data-ar-skin="light"] #al-quick-search, html[data-ar-skin="light"] .al-ind-text, html[data-ar-skin="light"] #al-wand-text { background: #fff !important; color: #0f172a !important; border: 1px solid #94a3b8 !important; border-radius: 6px !important; }
      html[data-ar-skin="light"] #al-lista input:focus, html[data-ar-skin="light"] #al-quick-search:focus, html[data-ar-skin="light"] .al-ind-text:focus, html[data-ar-skin="light"] #al-wand-text:focus { border-color: #3b5bdb !important; box-shadow: 0 0 0 2px rgba(59,91,219,0.22) !important; }
      html[data-ar-skin="light"] .al-item.is-selected, html[data-ar-skin="light"] .al-item.is-current { border-left-color: #3b5bdb !important; background-color: rgba(59,91,219,0.14) !important; border-radius: 6px; }
      html[data-ar-skin="light"] .al-tab-btn.state-inicio { color: #fff !important; border-radius: 8px !important; border: 1px solid #1e3a8a !important; background: linear-gradient(180deg, #3b5bdb 0%, #2b44b8 100%) !important; }
      html[data-ar-skin="light"] .al-tab-btn.state-proceso { background: linear-gradient(180deg, #ef4444 0%, #dc2626 100%) !important; color: #fff !important; border-radius: 8px !important; }
      html[data-ar-skin="light"] .al-tab-btn.state-exito { background: linear-gradient(180deg, #10b981 0%, #059669 100%) !important; color: #fff !important; border-radius: 8px !important; }
      html[data-ar-skin="light"] #al-status-bar { background: #f8fafc !important; color: #1e293b !important; border: 1px solid #cbd5e1 !important; }
      html[data-ar-skin="light"] #al-tooltip, html[data-ar-skin="light"] .al-modal-box, html[data-ar-skin="light"] #al-autocomplete { background: #fff !important; color: #0f172a !important; border: 1px solid #94a3b8 !important; }
      html[data-ar-skin="light"] .al-ac-code { color: #1d4ed8; }
      html[data-ar-skin="light"] .al-ac-item:hover, html[data-ar-skin="light"] .al-ac-item.is-active { background: #3b5bdb !important; color: #fff !important; }
      html[data-ar-skin="light"] .al-ac-item.is-active .al-ac-code, html[data-ar-skin="light"] .al-ac-item:hover .al-ac-code { color: #e0f2fe; }
      html[data-ar-skin="light"] #al-mini-bolt { background: linear-gradient(135deg, #3b5bdb, #2b44b8) !important; color: #fff !important; box-shadow: 0 8px 22px rgba(30,58,138,0.38) !important; }
      html[data-ar-skin="light"] .al-wand-handle { stroke: #334155 !important; }

      /* SKIN 3: TEAL SGSS */
      html[data-ar-skin="teal"] #al-panel, html[data-ar-skin="teal"] .al-modal-box { font-family: Tahoma, "Segoe UI", sans-serif !important; background: linear-gradient(180deg, rgba(8,30,40,0.95) 0%, rgba(4,15,20,0.98) 100%) !important; backdrop-filter: blur(16px) !important; color: #E0F7FA !important; border: 1px solid rgba(77,208,225,0.45) !important; box-shadow: 0 12px 32px rgba(0,0,0,0.72) !important; padding: 9px !important; border-radius: 8px !important; }
      html[data-ar-skin="teal"] #al-header { color: #00E5FF !important; border-bottom: 1px solid rgba(77,208,225,0.22) !important; }
      html[data-ar-skin="teal"] .al-area-pill { background: rgba(0,229,255,0.16); color: #00E5FF; border: 1px solid rgba(0,229,255,0.5); }
      html[data-ar-skin="teal"] #al-editor-container { background: rgba(13,59,76,0.45) !important; border-radius: 6px !important; border: 1px solid rgba(77,208,225,0.24) !important; }
      html[data-ar-skin="teal"] .al-tab-btn { background: linear-gradient(180deg, rgba(16,68,88,0.85) 0%, rgba(9,42,56,0.9) 100%) !important; color: #B2EBF2 !important; border: 1px solid rgba(77,208,225,0.28) !important; border-radius: 5px !important; }
      html[data-ar-skin="teal"] .al-tab-btn:hover:not(:disabled) { background: rgba(22,86,110,0.95) !important; color: #fff !important; border-color: rgba(0,229,255,0.55) !important; }
      html[data-ar-skin="teal"] .al-tab-btn.active { background: linear-gradient(180deg, rgba(0,184,212,0.45) 0%, rgba(0,131,143,0.55) 100%) !important; color: #00E5FF !important; border: 1px solid rgba(0,229,255,0.75) !important; }
      html[data-ar-skin="teal"] .al-row-ico { background: rgba(0,229,255,0.1) !important; border: 1px solid rgba(77,208,225,0.22) !important; }
      html[data-ar-skin="teal"] .al-ico-img { filter: brightness(1.14) saturate(1.15) drop-shadow(0 1px 2px rgba(0,0,0,0.82)) drop-shadow(0 0 1.5px rgba(0,229,255,0.28)) !important; }
      html[data-ar-skin="teal"] #al-lista input, html[data-ar-skin="teal"] #al-quick-search, html[data-ar-skin="teal"] .al-ind-text, html[data-ar-skin="teal"] #al-wand-text { background: rgba(6,22,30,0.85) !important; color: #fff !important; border: 1px solid rgba(0,229,255,0.28) !important; border-radius: 4px !important; }
      html[data-ar-skin="teal"] #al-lista input:focus, html[data-ar-skin="teal"] #al-quick-search:focus, html[data-ar-skin="teal"] .al-ind-text:focus { border-color: #00E5FF !important; box-shadow: 0 0 0 2px rgba(0,229,255,0.3) !important; }
      html[data-ar-skin="teal"] .al-item.is-selected, html[data-ar-skin="teal"] .al-item.is-current { background-color: rgba(77,208,225,0.18) !important; border-left-color: #00E5FF !important; border-radius: 5px; }
      html[data-ar-skin="teal"] .al-tab-btn.state-inicio { background: linear-gradient(180deg, #00e676 0%, #00c853 100%) !important; color: #002211 !important; border-radius: 6px !important; border: 1px solid #69f0ae !important; }
      html[data-ar-skin="teal"] .al-tab-btn.state-proceso { background: linear-gradient(180deg, #ff5252 0%, #d32f2f 100%) !important; color: #fff !important; border-radius: 6px !important; }
      html[data-ar-skin="teal"] .al-tab-btn.state-exito { background: linear-gradient(180deg, #00e5ff 0%, #00b8d4 100%) !important; color: #000 !important; border-radius: 6px !important; }
      html[data-ar-skin="teal"] #al-status-bar { background: rgba(13,59,76,0.45) !important; border: 1px solid rgba(77,208,225,0.22) !important; }
      html[data-ar-skin="teal"] #al-tooltip, html[data-ar-skin="teal"] #al-autocomplete { background: rgba(8,30,40,0.98) !important; color: #E0F7FA !important; border: 1px solid #4dd0e1 !important; }
      html[data-ar-skin="teal"] .al-ac-code { color: #00E5FF; }
      html[data-ar-skin="teal"] .al-ac-item:hover, html[data-ar-skin="teal"] .al-ac-item.is-active { background: #00838f !important; color: #fff !important; }
      html[data-ar-skin="teal"] #al-mini-bolt { background: #051720 !important; color: #00e5ff !important; border: 1px solid rgba(0,229,255,0.5) !important; box-shadow: 0 10px 26px rgba(0,0,0,0.7) !important; }

      /* SKIN 4: WIN95 CLASSIC */
      html[data-ar-skin="win95"] #al-panel, html[data-ar-skin="win95"] .al-modal-box { font-family: Tahoma, "MS Sans Serif", sans-serif !important; background: #c0c0c0 !important; color: #000 !important; border-top: 2px solid #fff !important; border-left: 2px solid #fff !important; border-right: 2px solid #808080 !important; border-bottom: 2px solid #808080 !important; box-shadow: 1px 1px 0 1px #000 !important; padding: 4px !important; border-radius: 0 !important; }
      html[data-ar-skin="win95"] #al-header { background: linear-gradient(90deg, #000080, #1084d0) !important; color: #fff !important; }
      html[data-ar-skin="win95"] .al-area-pill { background: #c0c0c0; color: #000080; border: 1px solid #fff; border-radius: 0; }
      html[data-ar-skin="win95"] .al-tab-btn { background: #c0c0c0 !important; color: #000 !important; border-top: 2px solid #fff !important; border-left: 2px solid #fff !important; border-right: 2px solid #808080 !important; border-bottom: 2px solid #808080 !important; border-radius: 0 !important; }
      html[data-ar-skin="win95"] .al-tab-btn.active { border-top: 2px solid #808080 !important; border-left: 2px solid #808080 !important; border-right: 2px solid #fff !important; border-bottom: 2px solid #fff !important; background: #dfdfdf !important; color: #000080 !important; }
      html[data-ar-skin="win95"] .al-row-ico { background: #dfdfdf !important; border-top: 1px solid #fff !important; border-left: 1px solid #fff !important; border-right: 1px solid #808080 !important; border-bottom: 1px solid #808080 !important; border-radius: 0 !important; }
      html[data-ar-skin="win95"] .al-ico-img { filter: contrast(1.08) saturate(1.1) drop-shadow(0 1px 1.5px rgba(15,23,42,0.42)) !important; }
      html[data-ar-skin="win95"] #al-editor-container, html[data-ar-skin="win95"] #al-status-bar { border-top: 2px solid #808080 !important; border-left: 2px solid #808080 !important; border-right: 2px solid #fff !important; border-bottom: 2px solid #fff !important; background: #c0c0c0 !important; border-radius: 0 !important; }
      html[data-ar-skin="win95"] #al-lista input, html[data-ar-skin="win95"] #al-quick-search, html[data-ar-skin="win95"] .al-ind-text, html[data-ar-skin="win95"] #al-wand-text { background: #fff !important; color: #000 !important; border-top: 2px solid #808080 !important; border-left: 2px solid #808080 !important; border-right: 2px solid #fff !important; border-bottom: 2px solid #fff !important; border-radius: 0 !important; }
      html[data-ar-skin="win95"] .al-item.is-selected, html[data-ar-skin="win95"] .al-item.is-current { background-color: rgba(0,0,128,0.14) !important; border-left: 3px solid #000080 !important; }
      html[data-ar-skin="win95"] .al-tab-btn.state-proceso { background: #d32f2f !important; color: #fff !important; }
      html[data-ar-skin="win95"] .al-tab-btn.state-exito { background: #2e7d32 !important; color: #fff !important; }
      html[data-ar-skin="win95"] #al-tooltip, html[data-ar-skin="win95"] #al-autocomplete { background: #ffffe1 !important; color: #000 !important; border: 1px solid #000 !important; border-radius: 0 !important; }
      html[data-ar-skin="win95"] .al-ac-code { color: #000080; }
      html[data-ar-skin="win95"] .al-ac-item:hover, html[data-ar-skin="win95"] .al-ac-item.is-active { background: #000080 !important; color: #fff !important; border-radius: 0 !important; }
      html[data-ar-skin="win95"] .al-ac-item.is-active .al-ac-code, html[data-ar-skin="win95"] .al-ac-item:hover .al-ac-code { color: #ffff00; }
      html[data-ar-skin="win95"] #al-mini-bolt { border: 2px outset #fff !important; background: #c0c0c0 !important; color: #000080 !important; }

      /* CABECERA STICKY DE COLUMNAS POR SKIN */
      html[data-ar-skin="studio"] .al-grid-header { background: #182234 !important; }
      html[data-ar-skin="light"] .al-grid-header { background: #f1f5f9 !important; }
      html[data-ar-skin="teal"] .al-grid-header { background: rgba(9, 40, 52, 0.96) !important; }
      html[data-ar-skin="win95"] .al-grid-header { background: #c0c0c0 !important; }

      /* PRIORIDAD FINAL: BURBUJA MINIMIZADA CIRCULAR SOBRE TODOS LOS SKINS */
      html[data-ar-skin] #al-panel.al-minimized, #al-panel.al-minimized { width: 52px !important; height: 52px !important; min-width: 52px !important; min-height: 52px !important; border-radius: 50% !important; padding: 0 !important; border: none !important; box-shadow: none !important; background: transparent !important; backdrop-filter: none !important; resize: none !important; overflow: visible !important; }
      html[data-ar-skin] #al-panel.al-minimized #al-full-content, #al-panel.al-minimized #al-full-content { display: none !important; }
      html[data-ar-skin] #al-panel.al-minimized #al-mini, #al-panel.al-minimized #al-mini { display: flex !important; align-items: center !important; justify-content: center !important; width: 52px !important; height: 52px !important; }
    `;
    document.head.appendChild(styleEl);
  }

  function habilitarArrastreYResize(panel) {
    const savedW = parseInt(localStorage.getItem(LS.PANEL_WIDTH) || '0', 10);
    if (savedW >= 342 && savedW <= 580) panel.style.width = `${savedW}px`;
    anclarEnEsquina(panel);

    window.addEventListener('resize', () => {
      if (panel.dataset.dragging === '1') return;
      anclarEnEsquina(panel);
    });

    const resizeHandle = document.getElementById('al-resize-handle');
    if (resizeHandle) {
      resizeHandle.addEventListener('mousedown', (e) => {
        if (e.button !== 0 || panel.classList.contains('al-minimized')) return;
        e.preventDefault();
        e.stopPropagation();
        const startX = e.clientX;
        const startW = panel.getBoundingClientRect().width;
        const isLeft = getPanelCorner().endsWith('l');
        panel.dataset.resizing = '1';

        const onMove = (ev) => {
          const delta = isLeft ? (ev.clientX - startX) : (startX - ev.clientX);
          const maxW = Math.max(342, Math.min(580, window.innerWidth - 32));
          const nextW = Math.round(Math.max(342, Math.min(maxW, startW + delta)));
          panel.style.width = `${nextW}px`;
        };
        const onUp = () => {
          document.removeEventListener('mousemove', onMove);
          document.removeEventListener('mouseup', onUp);
          delete panel.dataset.resizing;
          const w = Math.round(panel.getBoundingClientRect().width);
          if (w >= 342 && w <= 580) {
            try { localStorage.setItem(LS.PANEL_WIDTH, String(w)); } catch {}
          }
          anclarEnEsquina(panel);
        };
        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
      });
      resizeHandle.addEventListener('dblclick', (e) => {
        e.preventDefault();
        e.stopPropagation();
        panel.style.width = '358px';
        try { localStorage.setItem(LS.PANEL_WIDTH, '358'); } catch {}
        anclarEnEsquina(panel);
      });
    }

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => {
        if (panel.dataset.dragging === '1' || panel.dataset.resizing === '1') return;
        anclarEnEsquina(panel);
      });
      ro.observe(panel);
    }

    const hdr = document.getElementById('al-header');
    if (!hdr) return;
    let dragging = false, startX = 0, startY = 0, origLeft = 0, origTop = 0;

    hdr.addEventListener('mousedown', (e) => {
      if (e.target.closest('button') || e.target.closest('#al-hdr-area-ico')) return;
      closeAutocomplete();
      dragging = true;
      panel.dataset.dragging = '1';
      const rect = panel.getBoundingClientRect();
      startX = e.clientX;
      startY = e.clientY;
      origLeft = rect.left;
      origTop = rect.top;
      panel.style.right = 'auto';
      panel.style.bottom = 'auto';
      panel.style.left = `${origLeft}px`;
      panel.style.top = `${origTop}px`;
      e.preventDefault();
    });

    window.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      const pad = 8;
      const maxL = Math.max(pad, window.innerWidth - panel.offsetWidth - pad);
      const maxT = Math.max(pad, window.innerHeight - panel.offsetHeight - pad);
      const nextLeft = Math.max(pad, Math.min(maxL, origLeft + (e.clientX - startX)));
      const nextTop = Math.max(pad, Math.min(maxT, origTop + (e.clientY - startY)));
      panel.style.left = `${nextLeft}px`;
      panel.style.top = `${nextTop}px`;
    });

    window.addEventListener('mouseup', () => {
      if (!dragging) return;
      dragging = false;
      delete panel.dataset.dragging;
      const r = panel.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const snapCorner = `${cy < window.innerHeight / 2 ? 't' : 'b'}${cx < window.innerWidth / 2 ? 'l' : 'r'}`;
      anclarEnEsquina(panel, snapCorner);
    });
  }

  function inyectarPanelLab() {
    if (document.getElementById('al-panel')) return;
    aplicarSkinDOM();
    inyectarEstilosSkins();
    ICO = buildUIIcons();

    const panel = document.createElement('div');
    panel.id = 'al-panel';
    if (sessionStorage.getItem(STORAGE.min) === '1') panel.classList.add('al-minimized');

    panel.innerHTML = `
      <div id="al-full-content">
        <div id="al-header" title="Arrastrar panel · Alt+A mostrar/minimizar">
          <div style="display:flex;align-items:center;gap:6px;min-width:0;">
            <span id="al-hdr-area-ico" style="display:inline-flex;align-items:center;cursor:pointer;" title="Doble clic: cambiar velocidad · Lento (con flecha), Estándar (con flecha), Turbo (directo)">${ICO.area}</span>
            <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(AREA_META.titulo)}</span>
          </div>
          <span class="al-drag-grip" title="Arrastrar ventana">⋮⋮</span>
          <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
            <button type="button" id="al-btn-menu" class="al-tab-btn" style="padding:2px 6px!important;height:24px;display:inline-flex;align-items:center;" title="Menú y ajustes">${ICO.menu}</button>
            <button type="button" id="al-btn-min" class="al-tab-btn" style="padding:2px 7px!important;height:24px;font-size:13px;font-weight:800;" title="Minimizar · Alt+A">—</button>
          </div>
        </div>

        <div id="al-quick-search-wrap">
          <input type="text" id="al-quick-search" autocomplete="one-time-code" spellcheck="false" aria-label="Buscar y añadir examen" placeholder="Buscar y añadir ${AREA_META.sustantivoSing.toLowerCase()}..." />
        </div>

        <div id="al-tabs-container"></div>

        <div id="al-editor-container">
          <div id="al-editor-tools" style="display:none;justify-content:flex-end;align-items:center;gap:5px;margin-bottom:5px;">
            <button type="button" id="al-btn-clear-temp" class="al-tab-btn" style="padding:2px 7px!important;display:inline-flex;align-items:center;justify-content:center;" title="Vaciar Borrador · Ctrl+Z deshacer">${ICO.escoba}</button>
          </div>
          <div id="al-lista-scroll">
            <div class="al-grid-header">
              <span id="al-grid-hdr-ico" title="Clic: seleccionar o deseleccionar todas las filas">${renderIconoOficial(AREA_META.emojiBase, 15)}</span>
              <span id="al-col-mode-toggle" style="cursor:pointer;text-align:left;" title="Alternar Nombre / Código CPS">ABC ${AREA_META.sustantivo.toUpperCase()} ⇄</span>
              <span>${IS_IMG ? 'MOD.' : 'MUESTRA'}</span>
              <span id="al-grid-hdr-ind" title="Indicaciones">${ICO.ind}</span>
              <span></span>
            </div>
            <div id="al-lista"></div>
          </div>
          <button type="button" id="al-btn-add-row" class="al-tab-btn" style="width:100%;" title="Añadir fila vacía · Shift+Enter">+ Añadir ${AREA_META.sustantivoSing.toLowerCase()}</button>
        </div>

        <div class="al-action-row">
          <button type="button" id="al-btn-smart" class="al-tab-btn al-smart-btn state-inicio">
            <div id="al-smart-prog"></div>
            <span id="al-smart-text">▶ Cargar</span>
          </button>
          <button type="button" id="al-btn-reset-run" class="al-tab-btn" style="padding:4px 12px!important;font-size:15px;font-weight:700;" title="Reiniciar marcas para volver a cargar toda la lista">↺</button>
        </div>

        <div id="al-status-bar">
          <span id="al-status-text" aria-live="polite" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">Listo</span>
          <span style="opacity:0.75;flex-shrink:0;">v${APP_VERSION}</span>
        </div>
      </div>

      <div id="al-mini" style="display:none;" title="Clic: abrir panel\nCtrl+Clic: cargar directo\nAlt+A: mostrar u ocultar">
        <div id="al-mini-bolt"><span id="al-mini-ico">${ICO.areaMini}</span></div>
      </div>

      <!-- Modal Texto Libre -->
      <div id="al-wand-modal" class="al-modal-overlay">
        <div class="al-modal-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <b style="font-size:12px;display:flex;align-items:center;gap:6px;"><span id="al-wand-title-ico">${ICO.magia}</span> PEGAR TEXTO LIBRE</b>
            <button type="button" id="al-wand-close" class="al-tab-btn" style="padding:1px 6px!important;">×</button>
          </div>
          <textarea id="al-wand-text" style="width:100%;height:110px;resize:none;padding:6px;font-size:11px;margin-bottom:8px;" placeholder="${escapeHtml(AREA_META.wandPlaceholder)}"></textarea>
          <div style="display:flex;justify-content:flex-end;gap:6px;">
            <button type="button" id="al-wand-cancel" class="al-tab-btn">Cancelar</button>
            <button type="button" id="al-wand-ok" class="al-tab-btn active">Cargar en ${ICO.rayo} BORRADOR</button>
          </div>
        </div>
      </div>

      <!-- Modal Renombrar Paquete -->
      <div id="al-rename-modal" class="al-modal-overlay" role="dialog" aria-label="Renombrar paquete">
        <div class="al-modal-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <b style="font-size:12px;">RENOMBRAR PAQUETE</b>
            <button type="button" id="al-rename-close" class="al-tab-btn" aria-label="Cerrar" style="padding:1px 6px!important;">×</button>
          </div>
          <div id="al-rename-label" style="font-size:11.5px;margin-bottom:6px;opacity:0.88;">Nuevo nombre:</div>
          <input type="text" id="al-rename-input" style="width:100%;padding:6px 8px;font-size:12px;margin-bottom:8px;box-sizing:border-box;" placeholder="Ej: PERFIL HEPÁTICO, NEONATO...">
          <div style="display:flex;justify-content:flex-end;gap:6px;">
            <button type="button" id="al-rename-cancel" class="al-tab-btn">Cancelar</button>
            <button type="button" id="al-rename-ok" class="al-tab-btn active">Renombrar</button>
          </div>
        </div>
      </div>

      <!-- Modal Menú -->
      <div id="al-menu-modal" class="al-modal-overlay" role="dialog" aria-label="Menú">
        <div class="al-modal-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:7px;">
            <b style="display:flex;align-items:center;gap:5px;"><span id="al-menu-title-ico">${ICO.menu}</span> MENÚ</b>
            <button type="button" id="al-menu-close" class="al-tab-btn" aria-label="Cerrar menú" style="padding:1px 6px!important;">×</button>
          </div>

          <div class="al-menu-sec">
            <div class="al-menu-lbl"><span>Paquete activo</span><span id="al-menu-pack-name" style="font-weight:800;"></span></div>
            <div class="al-menu-row" style="margin-bottom:4px;">
              <button type="button" id="al-menu-clone" class="al-tab-btn al-menu-btn">${ICO.clonar} Guardar como nuevo</button>
            </div>
            <div class="al-menu-row" style="margin-bottom:4px;">
              <button type="button" id="al-menu-load-defaults" class="al-tab-btn al-menu-btn" title="Agregar paquetes base sin borrar los tuyos">${ICO.paquetes} ¿Deseas cargar paquetes base?</button>
            </div>
            <div class="al-menu-row">
              <button type="button" id="al-menu-clear" class="al-tab-btn al-menu-btn">${ICO.escoba} Vaciar lista</button>
              <button type="button" id="al-menu-delete" class="al-tab-btn al-menu-btn" style="color:#ef4444!important;border-color:rgba(239,68,68,0.45)!important;">${ICO.basura} Eliminar paquete</button>
            </div>
          </div>

          <div class="al-menu-sec">
            <div class="al-menu-lbl"><span>Velocidad de carga</span></div>
            <div class="al-menu-seg cols-3" style="margin-bottom:0;">
              <button type="button" class="al-tab-btn" data-set-speed="audit">${ICO.pausado} Lento</button>
              <button type="button" class="al-tab-btn" data-set-speed="std">${ICO.estandar} Estándar</button>
              <button type="button" class="al-tab-btn" data-set-speed="turbo">${ICO.turbo} Turbo</button>
            </div>
          </div>

          <div class="al-menu-row">
            <button type="button" id="al-menu-help" class="al-tab-btn al-menu-btn">${ICO.manual} Manual</button>
            <button type="button" id="al-menu-debug" class="al-tab-btn al-menu-btn" title="Copiar log técnico sin datos del paciente para soporte">${ICO.bug} Diagnóstico</button>
            <button type="button" id="al-menu-factory" class="al-tab-btn al-menu-btn" style="color:#ef4444!important;border-color:rgba(239,68,68,0.45)!important;">${ICO.reset} Restaurar</button>
          </div>
          <div style="margin-top:8px;padding-top:6px;border-top:1px solid rgba(148,163,184,0.2);text-align:center;font-size:10.5px;opacity:0.78;">
            Temas y sonido en el icono de ESSI Tools · v${APP_VERSION}
          </div>
        </div>
      </div>

      <!-- Modal Manual y Atajos -->
      <div id="al-help-modal" class="al-modal-overlay">
        <div class="al-modal-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <b>GUÍA RÁPIDA Y ATAJOS</b>
            <button type="button" id="al-help-close" class="al-tab-btn" style="padding:1px 6px!important;">×</button>
          </div>
          <ul style="margin:0;padding-left:16px;line-height:1.42;font-size:11.5px;">
            <li><b>Pestañas y BORRADOR:</b> <b>1 clic</b> en <code>BORRADOR</code> abre la lista directo. En paquetes guardados, <b>doble clic</b> muestra u oculta la lista y <b>clic derecho</b> permite renombrar el paquete.</li>
            <li><b>Paquetes base:</b> empieza limpio o carga los paquetes base desde el menú en <b>¿Deseas cargar paquetes base?</b>.</li>
            <li><b>Buscador superior:</b> escribe nombre, sigla o código CPS y pulsa <code>Enter</code> para añadir. Muestra primero los exámenes <b>frecuentes</b> (⭐) y, si no hay suficientes, completa solo con el resto del catálogo.</li>
            <li><b>Selección en el icono:</b> <code>Clic</code> marca una fila, <code>Ctrl+Clic</code> suma o quita, <code>Shift+Clic</code> marca un rango y clic en la cabecera selecciona todas.</li>
            <li><b>Omitir o reactivar:</b> haz <b>clic derecho</b> sobre el icono de la fila para alternar <code>⊘</code>.</li>
            <li><b>Copiar y mover filas:</b> selecciona iconos y usa <code>Ctrl+C</code>, cambia de paquete y pulsa <code>Ctrl+V</code>, o <code>Supr</code> para borrar.</li>
            <li><b>Deshacer y rehacer:</b> <code>Ctrl+Z</code> y <code>Ctrl+Y</code>.</li>
            <li><b>Etiqueta local:</b> <code>Ctrl+Clic derecho</code> sobre un examen personaliza su nombre; déjalo vacío para restaurar el nombre oficial.</li>
            <li><b>Muestra en laboratorio:</b> haz <b>clic derecho</b> sobre la etiqueta de muestra como <code>SANG</code> u <code>ORI</code> para cambiarla.</li>
            <li><b>Atajos globales:</b> <code>Alt+A</code> minimiza o despliega · <code>Esc</code> detiene la carga · <code>Ctrl+Clic</code> en la burbuja inicia directo · <code>Shift+Enter</code> (o <code>Ctrl+Enter</code>) añade fila.</li>
          </ul>
          <div style="margin-top:8px;padding-top:6px;border-top:1px solid rgba(148,163,184,0.2);text-align:center;font-size:10.5px;opacity:0.85;">
            ESSI Tools · ${escapeHtml(AREA_META.titulo)} v${APP_VERSION} · by <a href="#" id="al-author-link" style="color:inherit;font-weight:700;text-decoration:underline;">Stanyyer Garcia</a>
          </div>
        </div>
      </div>
      <div id="al-resize-handle" class="al-resize-handle" title="Arrastra para ajustar el ancho · doble clic restablece" aria-label="Cambiar ancho de ventana">
        <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
          <line x1="2" y1="2" x2="10" y2="10" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/>
          <line x1="2" y1="6" x2="6" y2="10" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/>
          <line x1="2" y1="10" x2="2.6" y2="10.6" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/>
        </svg>
      </div>
    `;

    document.body.appendChild(panel);
    habilitarArrastreYResize(panel);
    actualizarIndicadorVelocidad();

    const initItems = getItems();
    if (getHistoryPtr() < 0) pushHistory(initItems, getPaqueteActual(), 'Inicio');

    renderTabs();
    renderHeaderColMode();
    renderLista();
    actualizarEditor();
    actualizarBotonInicioSegunSGSS();

    // Buscador rápido superior (añade directo a la lista activa sin depender de TEMP)
    const quickInp = document.getElementById('al-quick-search');
    if (quickInp) {
      quickInp.addEventListener('focus', () => {
        if (!quickInp.value.trim()) renderAutocomplete(quickInp, '');
      });
      quickInp.addEventListener('input', (e) => {
        const val = e.target.value.trim();
        if (val.length >= 2) renderAutocomplete(quickInp, val);
        else if (!val) renderAutocomplete(quickInp, '');
        else closeAutocomplete();
      });
      quickInp.addEventListener('blur', () => {
        setTimeout(() => { if (acActiveInput === quickInp) closeAutocomplete(); }, 130);
      });
      quickInp.addEventListener('keydown', (e) => {
        const wantsNewRow = e.key === 'Enter' && (e.shiftKey || e.ctrlKey || e.metaKey) && !e.altKey;
        if (acActiveInput === quickInp && acResults.length > 0) {
          if (e.key === 'ArrowDown') { e.preventDefault(); highlightAutocomplete(acSelectedIdx + 1); return; }
          if (e.key === 'ArrowUp') { e.preventDefault(); highlightAutocomplete(acSelectedIdx - 1); return; }
          if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeAutocomplete(); quickInp.blur(); return; }
          if (e.key === 'Enter' && acSelectedIdx >= 0 && acResults[acSelectedIdx]) {
            e.preventDefault();
            e.stopPropagation();
            selectAutocompleteItem(acResults[acSelectedIdx]);
            if (wantsNewRow) {
              sessionStorage.setItem(STORAGE.editor, '1');
              actualizarEditor();
              agregarFilaVacia();
            }
            return;
          }
        }
        if (wantsNewRow) {
          e.preventDefault();
          e.stopPropagation();
          if (quickInp.value.trim()) {
            const cod = resolverEntradaLab(quickInp.value, '');
            if (cod && cod.length >= 3) {
              quickInp.value = '';
              closeAutocomplete();
              agregarDesdeBuscadorRapido({ codigo: cod });
            }
          }
          sessionStorage.setItem(STORAGE.editor, '1');
          actualizarEditor();
          agregarFilaVacia();
          return;
        }
        if (e.key === 'Enter' && quickInp.value.trim()) {
          e.preventDefault();
          const cod = resolverEntradaLab(quickInp.value, '');
          if (cod && cod.length >= 3) {
            quickInp.value = '';
            closeAutocomplete();
            agregarDesdeBuscadorRapido({ codigo: cod });
          }
        }
      });
    }

    // Eventos principales del panel
    const hdrAreaIco = document.getElementById('al-hdr-area-ico');
    if (hdrAreaIco) {
      hdrAreaIco.addEventListener('dblclick', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const order = ['audit', 'std', 'turbo'];
        const next = order[(order.indexOf(getSpeedMode()) + 1) % order.length];
        setSpeedMode(next);
        sincronizarMenuAcciones();
        playSound(next);
        notificarEstadoTemporal(`[ ${SPEEDS[next].badge} ]`);
      });
    }
    document.getElementById('al-btn-min').addEventListener('click', toggleMinimize);
    document.getElementById('al-mini').addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey) {
        iniciarSecuencia();
      } else {
        toggleMinimize();
      }
    });

    document.getElementById('al-col-mode-toggle').addEventListener('click', () => {
      localStorage.setItem(LS.VIEW_MODE, getViewMode() === 'code' ? 'name' : 'code');
      playSound('pop');
      renderHeaderColMode();
      renderLista();
    });

    document.getElementById('al-grid-hdr-ico').addEventListener('click', () => {
      if (bloqueadoPorInyeccion()) return;
      const items = getItems();
      if (selectedRowIndices.size === items.length) clearSelection();
      else selectedRowIndices = new Set(items.map((_, idx) => idx));
      playSound('pop');
      actualizarVisual(getStepIdx());
      const sb = document.getElementById('al-status-text');
      if (sb) sb.textContent = textoResumenEstado();
    });

    const btnAddRow = document.getElementById('al-btn-add-row');
    if (btnAddRow) btnAddRow.addEventListener('click', agregarFilaVacia);

    let lastSmartClickTs = 0;
    document.getElementById('al-btn-smart').addEventListener('click', () => {
      const nowTs = Date.now();
      if (nowTs - lastSmartClickTs < 350) return;
      lastSmartClickTs = nowTs;
      if (getActivo()) detenerEmergencia(-1, true);
      else iniciarSecuencia();
    });

    document.getElementById('al-btn-reset-run').addEventListener('click', () => {
      if (getActivo()) detenerEmergencia(-1, true);
      ignorarGrillaSGSS = true;
      lastErrorIdx = -1;
      clearSelection();
      playSound('pop');
      renderLista();
      actualizarBotonInicioSegunSGSS();
      notificarEstadoTemporal('↺ Estado reiniciado · se ignorarán marcas de ESSI en la próxima pasada');
    });

    // Menú ⚙️ y Modales
    document.getElementById('al-btn-menu').addEventListener('click', () => {
      closeAllModals();
      sincronizarMenuAcciones();
      setModalOpenState(true);
      document.getElementById('al-menu-modal').style.display = 'flex';
      playSound('pop');
    });
    document.getElementById('al-menu-close').addEventListener('click', closeAllModals);
    document.getElementById('al-help-close').addEventListener('click', closeAllModals);
    document.getElementById('al-wand-close').addEventListener('click', closeAllModals);
    document.getElementById('al-wand-cancel').addEventListener('click', closeAllModals);

    const confirmarRenombrar = () => {
      const inp = document.getElementById('al-rename-input');
      const target = renameTargetPack;
      if (!target || !inp) { closeAllModals(); return; }
      const val = inp.value;
      const res = renombrarPaquete(target, val);
      closeAllModals();
      renameTargetPack = null;
      if (res.ok) {
        playSound('pop');
        renderTabs();
        sincronizarMenuAcciones();
        notificarEstadoTemporal(`Renombrado a "${res.name}"`);
      } else if (res.error) {
        playSound('error');
        notificarEstadoTemporal(res.error);
      }
    };
    const btnRenClose = document.getElementById('al-rename-close');
    const btnRenCancel = document.getElementById('al-rename-cancel');
    const btnRenOk = document.getElementById('al-rename-ok');
    const inpRen = document.getElementById('al-rename-input');
    if (btnRenClose) btnRenClose.addEventListener('click', () => { renameTargetPack = null; closeAllModals(); });
    if (btnRenCancel) btnRenCancel.addEventListener('click', () => { renameTargetPack = null; closeAllModals(); });
    if (btnRenOk) btnRenOk.addEventListener('click', confirmarRenombrar);
    if (inpRen) {
      inpRen.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          confirmarRenombrar();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          renameTargetPack = null;
          closeAllModals();
        }
      });
    }

    document.getElementById('al-menu-clone').addEventListener('click', () => {
      if (bloqueadoPorInyeccion()) return;
      const nom = prompt('Nombre para guardar el paquete actual como nuevo:');
      if (!nom || !nom.trim()) return;
      const n = nom.trim().toUpperCase();
      const items = getItems();
      setPaqueteActual(n);
      autoGuardar(items, n, `Clonar en ${n}`);
      closeAllModals();
      playSound('pop');
      renderTabs();
      renderLista();
      actualizarBotonInicioSegunSGSS();
      notificarEstadoTemporal(`Guardado como "${n}"`);
    });

    document.getElementById('al-menu-load-defaults').addEventListener('click', () => {
      closeAllModals();
      cargarPaquetesSugeridos();
    });

    const vaciarListaActual = (cerrarMenu = false) => {
      if (bloqueadoPorInyeccion()) return;
      const nom = getPaqueteActual();
      autoGuardar([EMPTY_ROW()], nom, `Vaciar ${nom}`);
      setOpenNotes([]);
      clearSelection();
      if (cerrarMenu) closeAllModals();
      playSound('pop');
      renderLista();
      actualizarBotonInicioSegunSGSS();
      notificarEstadoTemporal(`Lista "${nom}" vaciada · Ctrl+Z deshacer`);
    };

    const btnClearTemp = document.getElementById('al-btn-clear-temp');
    if (btnClearTemp) btnClearTemp.addEventListener('click', () => {
      if (getPaqueteActual() !== '⚡ TEMP') return;
      vaciarListaActual(false);
    });

    document.getElementById('al-menu-clear').addEventListener('click', () => vaciarListaActual(true));

    document.getElementById('al-menu-delete').addEventListener('click', () => {
      eliminarPaquete(getPaqueteActual());
    });

    document.querySelectorAll('#al-menu-modal [data-set-speed]').forEach(b => {
      b.addEventListener('click', () => {
        setSpeedMode(b.dataset.setSpeed);
        sincronizarMenuAcciones();
        playSound(b.dataset.setSpeed);
        notificarEstadoTemporal(`[ ${SPEEDS[b.dataset.setSpeed].badge} ]`);
      });
    });

    const alAuthorLink = document.getElementById('al-author-link');
    if (alAuthorLink) {
      alAuthorLink.addEventListener('click', (e) => {
        e.preventDefault();
        closeAllModals();
        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
          chrome.runtime.sendMessage({ type: 'SGSS_OPEN_MANUAL', section: 'about-me' });
        } else {
          window.open('https://stanyyer.github.io/essi-tools/manual.html#about-me', '_blank', 'noopener,noreferrer');
        }
      });
    }

    document.getElementById('al-menu-help').addEventListener('click', () => {
      document.getElementById('al-menu-modal').style.display = 'none';
      playSound('pop');
      const sec = IS_IMG ? 'auto-imagenes' : 'auto-laboratorio';
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage({ type: 'SGSS_OPEN_MANUAL', section: sec }, (res) => {
          if (chrome.runtime.lastError || !res || !res.ok) {
            setModalOpenState(true);
            document.getElementById('al-help-modal').style.display = 'flex';
          }
        });
        return;
      }
      setModalOpenState(true);
      document.getElementById('al-help-modal').style.display = 'flex';
    });

    const btnMenuDebug = document.getElementById('al-menu-debug');
    if (btnMenuDebug) {
      btnMenuDebug.addEventListener('click', () => {
        closeAllModals();
        copiarLogDiagnostico();
      });
    }

    document.getElementById('al-menu-factory').addEventListener('click', () => {
      if (bloqueadoPorInyeccion()) return;
      if (!confirm(`¿Borrar todos los paquetes guardados de ${AREA_META.titulo} y volver a empezar solo con BORRADOR?`)) return;
      localStorage.removeItem(LS.CUSTOM_PACKS);
      localStorage.removeItem(LS.DELETED_DEFAULTS);
      try { window.dispatchEvent(new CustomEvent('sgss-presets-dirty')); } catch {}
      setPaqueteActual('⚡ TEMP');
      const base = clonarItems('⚡ TEMP');
      setItems(base);
      closeAllModals();
      playSound('pop');
      renderTabs();
      renderLista();
      actualizarBotonInicioSegunSGSS();
      notificarEstadoTemporal('↺ Reiniciado · solo BORRADOR');
    });

    document.getElementById('al-wand-ok').addEventListener('click', () => {
      const raw = document.getElementById('al-wand-text').value;
      closeAllModals();
      if (raw && raw.trim()) {
        const res = parsearTextoLaboratorioDetallado(raw);
        const items = res.items;
        const otherLabel = IS_IMG ? 'Laboratorio' : 'Imágenes';
        const extras = [];
        if (res.skippedOtherArea > 0) extras.push(`${res.skippedOtherArea} de ${otherLabel}`);
        if (res.skippedUnknown > 0) extras.push(`${res.skippedUnknown} sin coincidencia`);
        if (items.length) {
          setPaqueteActual('⚡ TEMP');
          autoGuardar(items, '⚡ TEMP', 'Varita mágica');
          sessionStorage.setItem(STORAGE.editor, '1');
          actualizarEditor();
          renderTabs();
          renderLista();
          actualizarBotonInicioSegunSGSS();
          playSound('done');
          const msg = extras.length
            ? `Cargados ${items.length} · omitidos: ${extras.join(', ')}`
            : `Cargados ${items.length} en BORRADOR`;
          showToast(msg, 'info');
        } else {
          playSound('error');
          const hint = res.skippedOtherArea > 0
            ? ` (${res.skippedOtherArea} corresponden a ${otherLabel})`
            : '';
          showToast(`No se identificaron ${AREA_META.sustantivo.toLowerCase()} en el catálogo${hint}`, 'error');
        }
      }
    });

    document.addEventListener('mousedown', (e) => {
      const box = document.getElementById('al-autocomplete');
      if (box && box.style.display === 'block' && !box.contains(e.target) && e.target !== acActiveInput) {
        closeAutocomplete();
      }
    });

    // Atajos de teclado globales (Alt+L, Escape, Ctrl+C/V, Supr, Ctrl+Z/Y)
    document.addEventListener('keydown', (e) => {
      const panelEl = document.getElementById('al-panel');
      if (!panelEl) return;

      // Alt + A: Mostrar / Minimizar panel (sin choque con Alt+L del HUD Clínico)
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        toggleMinimize();
        return;
      }

      const isOpen = !panelEl.classList.contains('al-minimized');
      const activeEl = document.activeElement;
      const isEditable = Boolean(activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.tagName === 'SELECT' || activeEl.isContentEditable));

      if (e.key === 'Escape') {
        if (getActivo()) {
          e.preventDefault();
          detenerEmergencia(-1, true);
          return;
        }
        const anyModal = ['al-wand-modal', 'al-menu-modal', 'al-help-modal'].some(id => {
          const m = document.getElementById(id);
          return m && m.style.display === 'flex';
        });
        if (anyModal) {
          e.preventDefault();
          closeAllModals();
          return;
        }
        if (acActiveInput) {
          e.preventDefault();
          closeAutocomplete();
          return;
        }
        if (isOpen && !isEditable && selectedRowIndices.size > 0) {
          e.preventDefault();
          clearSelection();
          actualizarVisual(getStepIdx());
          const sb = document.getElementById('al-status-text');
          if (sb) sb.textContent = textoResumenEstado();
          return;
        }
      }

      // Shift + Enter (o Ctrl + Enter): añadir nueva fila vacía y enfocarla
      if (isOpen && e.key === 'Enter' && (e.shiftKey || e.ctrlKey || e.metaKey) && !e.altKey) {
        const inPanel = Boolean(activeEl && panelEl.contains(activeEl));
        const inTextarea = Boolean(activeEl && activeEl.tagName === 'TEXTAREA');
        const inHostEditable = Boolean(!inPanel && isEditable);
        const anyModal = ['al-wand-modal', 'al-menu-modal', 'al-help-modal'].some(id => {
          const m = document.getElementById(id);
          return m && m.style.display === 'flex';
        });
        if (!anyModal && !inTextarea && !inHostEditable) {
          e.preventDefault();
          if (sessionStorage.getItem(STORAGE.editor) !== '1') {
            sessionStorage.setItem(STORAGE.editor, '1');
            actualizarEditor();
          }
          agregarFilaVacia();
          return;
        }
      }

      // Permitir Ctrl+Z / Ctrl+Y incluso si el cursor está en una fila recién creada vacía
      if (isOpen && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
        const k = e.key.toLowerCase();
        const inEmptyRow = Boolean(activeEl && activeEl.classList && activeEl.classList.contains('al-cod') && !activeEl.value.trim());
        if (k === 'z' && (!isEditable || inEmptyRow)) {
          e.preventDefault();
          undo();
          return;
        }
        if (k === 'y' && (!isEditable || inEmptyRow)) {
          e.preventDefault();
          redo();
          return;
        }
      }

      if (!isOpen || isEditable) return;

      if ((e.key === 'Delete' || e.key === 'Backspace') && !e.ctrlKey && !e.metaKey && !e.altKey && selectedRowIndices.size > 0) {
        e.preventDefault();
        eliminarFilasSeleccionadas();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === 'c' && selectedRowIndices.size > 0) {
          if (copiarFilasSeleccionadas()) e.preventDefault();
        } else if (k === 'v') {
          if (pegarFilasEnActual()) e.preventDefault();
        } else if (k === 'z') {
          e.preventDefault();
          undo();
        } else if (k === 'y') {
          e.preventDefault();
          redo();
        }
      }
    });
  }

  // Reaccionar en vivo a cambios de Apariencia Global desde el Popup o desde Auto-Receta
  window.addEventListener('sgss-appearance-changed', () => {
    aplicarSkinDOM();
    if (document.getElementById('al-panel')) {
      aplicarIconosEnDOM();
      renderTabs();
      renderLista();
      sincronizarMenuAcciones();
    }
  });

  window.addEventListener('sgss-presets-imported', () => {
    try {
      sessionStorage.removeItem(STORAGE.items);
      sessionStorage.removeItem(STORAGE.activo);
      sessionStorage.removeItem(STORAGE.queue);
      if (document.getElementById('al-panel')) {
        setItems(clonarItems(getPaqueteActual()));
        renderTabs();
        renderLista();
        actualizarBotonInicioSegunSGSS();
      }
    } catch {}
  });

  window.addEventListener('focus', () => {
    if (isPageUnloading) return;
    reiniciarBorradorSiCambioPaciente();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) reiniciarBorradorSiCambioPaciente();
  });

  // ==========================================
  // 9. CARGA OFFLINE DE CATÁLOGO E ICONOS MV3
  // ==========================================
  async function cargarRecursosOfflineMV3() {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL) {
      const fetchJson = rel => fetch(chrome.runtime.getURL(rel)).then(r => r.ok ? r.json() : null).catch(() => null);
      const [catArr, icoObj] = await Promise.all([
        fetchJson(AREA_META.catalogFile),
        fetchJson('data/iconos_essalud.json')
      ]);

      if (icoObj && typeof icoObj === 'object') {
        iconosExternos = {
          fluent: icoObj.fluent || {}
        };
      }

      if (Array.isArray(catArr)) {
        for (const item of catArr) {
          if (!item || !item.CODIGO || !item.NOMBRE) continue;
          const cod = String(item.CODIGO).trim().toUpperCase();
          if (!CATALOGO_AREA[cod]) {
            CATALOGO_AREA[cod] = String(item.NOMBRE).trim();
          }
          CATALOGO_META[cod] = {
            tipo: item.TIPO || 'EXAMEN',
            corto: item.CORTO ? String(item.CORTO).trim() : '',
            alias: Array.isArray(item.ALIAS) ? item.ALIAS : [],
            muestra: item.MUESTRA ? String(item.MUESTRA).trim().toUpperCase() : '',
            modalidad: item.MODALIDAD ? String(item.MODALIDAD).trim().toUpperCase() : '',
            contraste: item.CONTRASTE ? String(item.CONTRASTE).trim().toUpperCase() : '',
            peso: Math.max(PESOS_PRIORITARIOS[cod] || 0, Number(item.PESO) || 50)
          };
        }
      }
    }
    rebuildSearchIndex();
  }

  async function init() {
    await cargarRecursosOfflineMV3();
    reiniciarBorradorSiCambioPaciente();
    if (!sessionStorage.getItem(STORAGE.editor)) {
      const pInit = getPaqueteActual();
      const kInit = Object.keys(getTodosLosPaquetes());
      sessionStorage.setItem(STORAGE.editor, (pInit === '⚡ TEMP' && kInit.length <= 1) ? '1' : '0');
    }
    inyectarPanelLab();
    if (getActivo()) {
      setTimeout(ejecutar, getPauseMs());
    }
  }

  init();
  } // fin __bootAutoLaboratorio

  function startLabMV3() {
    const flags = { mod_lab: true, mod_img: true };
    let bootedLab = false;
    let lazyObserver = null;

    const tryBootIfReady = () => {
      if (bootedLab || !existeFormularioLab()) return false;
      const area = detectarContextoArea();
      if (area === 'anatomia') return false;
      if (area === 'imagenologia' && flags.mod_img === false) return false;
      if (area === 'patologia' && flags.mod_lab === false) return false;
      bootedLab = true;
      if (lazyObserver) {
        lazyObserver.disconnect();
        lazyObserver = null;
      }
      __bootAutoLaboratorio();
      return true;
    };

    const launch = async () => {
      const ok = await esperarFormularioLab(3500);
      if (ok && tryBootIfReady()) return;
      // Respaldo: si _CPSCOD se monta tras elegir Tipo de Estudio (DEFINE_TIPO_ESTUDIO), montar al aparecer
      if (!bootedLab && document.body && typeof MutationObserver !== 'undefined') {
        lazyObserver = new MutationObserver(() => { tryBootIfReady(); });
        lazyObserver.observe(document.body, { childList: true, subtree: true });
      }
    };
    const go = () => {
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', launch, { once: true });
      else setTimeout(launch, 120);
    };
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(['mod_lab', 'mod_img'], (res) => {
        if (res) {
          flags.mod_lab = res.mod_lab !== false;
          flags.mod_img = res.mod_img !== false;
        }
        if (flags.mod_lab || flags.mod_img) go();
      });
      if (chrome.storage.onChanged) {
        chrome.storage.onChanged.addListener((changes, area) => {
          if (area !== 'local') return;
          if (changes.mod_lab) flags.mod_lab = changes.mod_lab.newValue !== false;
          if (changes.mod_img) flags.mod_img = changes.mod_img.newValue !== false;
          if (changes.mod_lab || changes.mod_img) {
            const curArea = detectarContextoArea();
            const allowed = curArea === 'imagenologia' ? flags.mod_img : flags.mod_lab;
            const panel = document.getElementById('al-panel');
            if (panel) panel.style.display = allowed ? '' : 'none';
            if (allowed && !bootedLab) tryBootIfReady();
          }
        });
      }
    } else {
      go();
    }
  }

  if (typeof window !== 'undefined' && window.__ESSI_LAB_TEST_EXPORT__) {
    __bootAutoLaboratorio();
    return;
  }
  startLabMV3();
})();
