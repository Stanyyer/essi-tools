// ESSI Tools — Editor de Texto (v10.0)
// - Botón flotante clicable + Ctrl+Espacio, listas numeradas/guion, rotación de mayúsculas (Alt+U), limpieza al pegar, contador y visor ¶
// - SOAP fijo + Examen Físico en versión Resumida (Emergencia) y Completa (Hospitalización) para 9 áreas clínicas con memoria por estación
// - Textos programados (snippets): clicables en el panel, Alt+Shift+1..9 y expansor ;abreviatura + Tab
// - Persistencia en chrome.storage.local y temas compartidos (Claro, Oscuro, Teal, Win95)

(function () {
  'use strict';

  function __initHud() {
    if (window.__essiHudInstalled) return;
    window.__essiHudInstalled = true;

    const DEFAULT_MAX_CHARS = 2500;
    const FIXED_SOAP = '(S) \n(O) \n(A) \n(P) ';
    const LS_SERVICE = 'ess_hud_service_v9';
    const LS_EXAM_MODE = 'ess_hud_exam_mode_v9';
    const LS_STATION_MAP = 'ess_hud_station_map_v9';
    const LS_TEMPLATES = 'ess_hud_custom_templates_v9';
    const LS_SNIPPETS = 'ess_hud_custom_snippets_v10';
    const SERVICE_IDS = [
      'emergencia',
      'medicina',
      'cirugia',
      'posoperado',
      'ginecologia',
      'obstetricia',
      'pediatria',
      'neonatologia',
      'hospitalizacion'
    ];

    const DEFAULT_TEMPLATES = {
      emergencia: {
        label: 'Emergencia Adulto',
        resumido: [
          'AREG, AFEBRIL, VENTILANDO A FIO2 21%. PIEL HIDRATADA, LLC < 2 S.',
          '- RESP: MV PASA BIEN EN ACP, NO RALES.',
          '- CV: RCR, NO SOPLOS, BUENA PERFUSIÓN.',
          '- ABD: B/D, NO DOLOROSO, RHA (+), NO SIGNOS PERITONEALES.',
          '- G-U: PPL (-), PRU (-).',
          '- SNC: LOTEP, GLASGOW 15, NO FOCALIZACIÓN.'
        ].join('\n'),
        completo: [
          'AREG, AREN, AREH, AFEBRIL, VENTILANDO ESPONTÁNEAMENTE A FIO2 21%, EN REPOSO.',
          '- PIEL Y MUCOSAS: NORMOCRÓMICAS, TIBIAS, HIDRATADAS, LLC < 2 S, NO EDEMAS, NO PALIDEZ NI ICTERICIA.',
          '- CABEZA Y CUELLO: NORMOCÉFALO, MÓVIL, NO INGURGITACIÓN YUGULAR, NO ADENOPATÍAS, NO MASAS.',
          '- AP. RESPIRATORIO: AMPLEXACIÓN CONSERVADA, SIN TIRAJES, MV PASA BIEN EN ACP, NO RALES.',
          '- AP. CARDIOVASCULAR: RCR DE BUEN TONO, NO SOPLOS, NO FROTES, PULSOS PERIFÉRICOS PRESENTES Y SIMÉTRICOS.',
          '- ABDOMEN: BLANDO, DEPRESIBLE, NO DOLOROSO, RHA (+), NO VMG, NO SIGNOS PERITONEALES.',
          '- G-U: PPL (-), PRU (-), GENITALES SIN ALTERACIONES.',
          '- EXTREMIDADES: SIMÉTRICAS, MÓVILES, NO EDEMAS, NO SIGNOS DE TVP.',
          '- SNC: LOTEP, GLASGOW 15, SIN DÉFICIT MOTOR NI SENSITIVO, NO SIGNOS MENÍNGEOS.'
        ].join('\n')
      },
      medicina: {
        label: 'Medicina Interna',
        resumido: [
          'AREG, AREN, AREH, AFEBRIL, VENTILANDO A FIO2 21%. PIEL HIDRATADA, LLC < 2 S, NO EDEMAS.',
          '- CUELLO: NO INGURGITACIÓN YUGULAR, NO ADENOPATÍAS.',
          '- RESP: MV PASA BIEN EN ACP, NO ESTERTORES NI SIBILANTES.',
          '- CV: RCR, NO SOPLOS, PULSOS PRESENTES.',
          '- ABD: B/D, NO DOLOROSO, RHA (+), NO VMG.',
          '- G-U: PPL (-), PRU (-).',
          '- SNC: LOTEP, GLASGOW 15, NO FOCALIZACIÓN.'
        ].join('\n'),
        completo: [
          'AREG, AREN, AREH, AFEBRIL, VENTILANDO ESPONTÁNEAMENTE A FIO2 21%, EN DECÚBITO DORSAL.',
          '- PIEL Y MUCOSAS: NORMOCRÓMICAS, HIDRATADAS, LLC < 2 S, NO ICTERICIA, NO CIANOSIS, NO LESIONES.',
          '- CABEZA Y CUELLO: NORMOCÉFALO, MUCOSA ORAL HÚMEDA, CUELLO CILÍNDRICO, MÓVIL, NO INGURGITACIÓN YUGULAR, NO ADENOPATÍAS, TIROIDES NO PALPABLE.',
          '- AP. RESPIRATORIO: TÓRAX SIMÉTRICO, AMPLEXACIÓN CONSERVADA, VIBRACIONES VOCALES CONSERVADAS, MV PASA BIEN EN ACP, NO RUIDOS AGREGADOS.',
          '- AP. CARDIOVASCULAR: RCR DE BUEN TONO, NO SOPLOS, NO FROTES, PULSOS PERIFÉRICOS PRESENTES Y SIMÉTRICOS, NO EDEMAS.',
          '- ABDOMEN: PLANO/SIMÉTRICO, BLANDO, DEPRESIBLE, NO DOLOROSO, RHA (+), NO VMG, NO MASAS, NO ASCITIS.',
          '- G-U: PPL (-), PRU (-).',
          '- EXTREMIDADES: SIMÉTRICAS, TONO Y FUERZA CONSERVADOS, NO EDEMAS, NO SIGNOS DE TVP.',
          '- SNC: LOTEP, GLASGOW 15, PARES CRANEALES CONSERVADOS, SIN DÉFICIT MOTOR NI SENSITIVO, NO SIGNOS MENÍNGEOS.'
        ].join('\n')
      },
      cirugia: {
        label: 'Cirugía General',
        resumido: [
          'AREG, AFEBRIL, VENTILANDO A FIO2 21%. PIEL TIBIA, HIDRATADA, LLC < 2 S.',
          '- RESP: MV PASA BIEN EN ACP, NO RUIDOS AGREGADOS.',
          '- CV: RCR, NO SOPLOS, BUENA PERFUSIÓN DISTAL.',
          '- ABD: B/D, NO DOLOROSO, RHA (+), NO SIGNOS PERITONEALES.',
          '- G-U: PPL (-), PRU (-).',
          '- SNC: DESPIERTO, ORIENTADO, NO FOCALIZACIÓN.'
        ].join('\n'),
        completo: [
          'AREG, AREN, AREH, AFEBRIL, VENTILANDO ESPONTÁNEAMENTE A FIO2 21%.',
          '- PIEL Y MUCOSAS: TIBIAS, NORMOCRÓMICAS, HIDRATADAS, LLC < 2 S, NO PALIDEZ MARCADA NI ICTERICIA.',
          '- CUELLO: MÓVIL, NO ADENOPATÍAS, NO MASAS.',
          '- AP. RESPIRATORIO: AMPLEXACIÓN CONSERVADA, SIN TIRAJES, MV PASA BIEN EN ACP, NO RALES.',
          '- AP. CARDIOVASCULAR: RCR DE BUEN TONO, NO SOPLOS, BUENA PERFUSIÓN DISTAL.',
          '- ABDOMEN: SIMÉTRICO, BLANDO, DEPRESIBLE, NO DOLOROSO A LA PALPACIÓN SUPERFICIAL NI PROFUNDA, RHA (+), NO VMG, NO MASAS, NO SIGNOS PERITONEALES, BLUMBERG (-), MURPHY (-), MCBURNEY (-).',
          '- G-U: PPL (-), PRU (-), ORIFICIOS HERNIARIOS LIBRES.',
          '- EXTREMIDADES: SIMÉTRICAS, MÓVILES, NO EDEMAS, NO SIGNOS DE TVP.',
          '- SNC: LOTEP, GLASGOW 15, SIN DÉFICIT MOTOR NI SENSITIVO.'
        ].join('\n')
      },
      posoperado: {
        label: 'Posoperado',
        resumido: [
          'AREG, AFEBRIL, VENTILANDO A FIO2 21%. PIEL TIBIA, HIDRATADA, LLC < 2 S.',
          '- RESP: MV PASA BIEN EN ACP, NO RUIDOS AGREGADOS.',
          '- CV: RCR, NO SOPLOS, BUENA PERFUSIÓN DISTAL.',
          '- ABD: B/D, RHA (+), HERIDA OPERATORIA LIMPIA Y SECA, SIN SIGNOS DE FLOGOSIS, NO SIGNOS PERITONEALES.',
          '- G-U: DIURESIS CONSERVADA.',
          '- SNC: LOTEP, NO FOCALIZACIÓN.'
        ].join('\n'),
        completo: [
          'AREG, AREN, AREH, AFEBRIL, VENTILANDO ESPONTÁNEAMENTE A FIO2 21%.',
          '- PIEL Y MUCOSAS: TIBIAS, NORMOCRÓMICAS, HIDRATADAS, LLC < 2 S, NO PALIDEZ MARCADA.',
          '- AP. RESPIRATORIO: AMPLEXACIÓN CONSERVADA, SIN TIRAJES, MV PASA BIEN EN ACP, NO RALES.',
          '- AP. CARDIOVASCULAR: RCR DE BUEN TONO, NO SOPLOS, BUENA PERFUSIÓN DISTAL.',
          '- ABDOMEN: BLANDO, DEPRESIBLE, RHA (+), NO DISTENSIÓN, HERIDA OPERATORIA CON APÓSITO LIMPIO Y SECO, BORDES AFRONTADOS SIN SIGNOS DE FLOGOSIS NI SANGRADO ACTIVO, NO SIGNOS PERITONEALES.',
          '- G-U: DIURESIS CONSERVADA.',
          '- EXTREMIDADES: SIMÉTRICAS, MÓVILES, NO EDEMAS, NO SIGNOS DE TVP.',
          '- SNC: LOTEP, GLASGOW 15, SIN DÉFICIT MOTOR NI SENSITIVO.'
        ].join('\n')
      },
      ginecologia: {
        label: 'Ginecología',
        resumido: [
          'AREG, AFEBRIL, VENTILANDO A FIO2 21%. PIEL HIDRATADA, LLC < 2 S, NO EDEMAS.',
          '- MAMAS: SIMÉTRICAS, NO NODULACIONES.',
          '- RESP: MV PASA BIEN EN ACP, NO RUIDOS AGREGADOS.',
          '- CV: RCR, NO SOPLOS.',
          '- ABD: B/D, NO DOLOROSO, RHA (+), NO MASAS.',
          '- G-U: PPL (-), PRU (-), NO SANGRADO VAGINAL NI LEUCORREA.',
          '- EXT: MÓVILES, NO SIGNOS DE TVP.',
          '- SNC: LOTEP, NO FOCALIZACIÓN.'
        ].join('\n'),
        completo: [
          'AREG, AREN, AREH, AFEBRIL, VENTILANDO ESPONTÁNEAMENTE A FIO2 21%.',
          '- PIEL Y MUCOSAS: NORMOCRÓMICAS, HIDRATADAS, LLC < 2 S, NO PALIDEZ MARCADA, NO EDEMAS.',
          '- CUELLO: MÓVIL, NO INGURGITACIÓN YUGULAR, NO ADENOPATÍAS.',
          '- MAMAS: SIMÉTRICAS, BLANDAS, NO NODULACIONES, NO SECRECIÓN, NO SIGNOS DE FLOGOSIS.',
          '- AP. RESPIRATORIO: AMPLEXACIÓN CONSERVADA, MV PASA BIEN EN ACP, NO ESTERTORES NI SIBILANTES.',
          '- AP. CARDIOVASCULAR: RCR DE BUEN TONO, NO SOPLOS, NO FROTES, PULSOS PERIFÉRICOS PRESENTES.',
          '- ABDOMEN: BLANDO, DEPRESIBLE, NO DOLOROSO, RHA (+), NO VMG, NO MASAS, NO SIGNOS PERITONEALES.',
          '- G-U: PPL (-), PRU (-). GENITALES EXTERNOS SIN LESIONES, NO SANGRADO VAGINAL, NO LEUCORREA.',
          '- EXTREMIDADES: SIMÉTRICAS, MÓVILES, NO EDEMAS, NO SIGNOS DE TVP.',
          '- SNC: LOTEP, GLASGOW 15, SIN DÉFICIT MOTOR NI SENSITIVO.'
        ].join('\n')
      },
      obstetricia: {
        label: 'Obstetricia',
        resumido: [
          'AREG, AFEBRIL, VENTILANDO A FIO2 21%. PIEL HIDRATADA, LLC < 2 S, NO EDEMAS.',
          '- MAMAS: SIMÉTRICAS, BLANDAS, NO FLOGOSIS.',
          '- RESP: MV PASA BIEN EN ACP. CV: RCR, NO SOPLOS.',
          '- ABD: GRÁVIDO, AU: __ CM, LCF: __ LPM, MF (+), DU (-), TONO UTERINO NORMAL.',
          '- G-U: NO SANGRADO VAGINAL, NO PÉRDIDA DE LÍQUIDO.',
          '- EXT: NO EDEMAS, ROT CONSERVADOS. SNC: LOTEP, SIN SIGNOS DE VASOESPASMO.'
        ].join('\n'),
        completo: [
          'AREG, AREN, AREH, AFEBRIL, VENTILANDO ESPONTÁNEAMENTE A FIO2 21%.',
          '- PIEL Y MUCOSAS: NORMOCRÓMICAS, HIDRATADAS, LLC < 2 S, NO EDEMAS.',
          '- MAMAS: SIMÉTRICAS, TURGENTES, NO NODULACIONES, NO SIGNOS DE FLOGOSIS.',
          '- AP. RESPIRATORIO: AMPLEXACIÓN CONSERVADA, MV PASA BIEN EN ACP, NO RALES.',
          '- AP. CARDIOVASCULAR: RCR DE BUEN TONO, NO SOPLOS, PULSOS PERIFÉRICOS PRESENTES.',
          '- ABDOMEN: GRÁVIDO, AU: __ CM, SPP: __, LCF: __ LPM, MOVIMIENTOS FETALES (+), DINÁMICA UTERINA (-), TONO UTERINO CONSERVADO.',
          '- G-U: GENITALES EXTERNOS SIN LESIONES, NO SANGRADO VAGINAL, NO PÉRDIDA DE LÍQUIDO AMNIÓTICO, PPL (-).',
          '- EXTREMIDADES: SIMÉTRICAS, MÓVILES, NO EDEMAS, ROT CONSERVADOS, NO SIGNOS DE TVP.',
          '- SNC: LOTEP, GLASGOW 15, NO CEFALEA, NO ESCOTOMAS NI TINNITUS.'
        ].join('\n')
      },
      pediatria: {
        label: 'Pediatría',
        resumido: [
          'AREG, AFEBRIL, VENTILANDO ESPONTÁNEAMENTE.',
          '- PIEL: NORMOCRÓMICA, NORMOTÉRMICA, HIDRATADA, LLC < 2 SEG, NO CIANOSIS.',
          '- CUELLO: NO ADENOPATÍAS.',
          '- OROFARINGE: NORMAL.',
          '- AP. CARDIOVASCULAR: RCRR DE BUENA INTENSIDAD, NO SOPLOS.',
          '- AP. RESPIRATORIO: NO TIRAJES, MV PASA BIEN EN ACP, NO RUIDOS AGREGADOS.',
          '- ABD: RHA +, B/D, NO MASAS, NO SIGNOS PERITONEALES.',
          '- G-U: NORMAL',
          '- SNC: DESPIERTO, NO SIGNOS DE FOCALIZACIÓN.'
        ].join('\n'),
        completo: [
          'AREG, AREN, AREH, DESPIERTO, ACTIVO Y REACTIVO AL EXAMEN, AFEBRIL, VENTILANDO ESPONTÁNEAMENTE.',
          '- PIEL Y MUCOSAS: NORMOCRÓMICAS, TIBIAS, HIDRATADAS, LLC < 2 SEG, NO CIANOSIS, NO EXANTEMAS, NO PETEQUIAS, NO ICTERICIA.',
          '- CABEZA: NORMOCÉFALO, FONTANELA ANTERIOR NORMOTENSA, MUCOSA ORAL HÚMEDA.',
          '- CUELLO: MÓVIL, NO ADENOPATÍAS, NO MASAS.',
          '- OROFARINGE: NORMAL.',
          '- AP. CARDIOVASCULAR: RCRR DE BUENA INTENSIDAD, NO SOPLOS, PULSOS PERIFÉRICOS PRESENTES Y SIMÉTRICOS.',
          '- AP. RESPIRATORIO: AMPLEXACIÓN CONSERVADA, NO TIRAJES, NO ALETEO NASAL, MV PASA BIEN EN ACP, NO RUIDOS AGREGADOS.',
          '- ABD: RHA +, B/D, NO DOLOROSO, NO MASAS, NO SIGNOS PERITONEALES.',
          '- G-U: NORMAL, GENITALES ACORDES A SEXO Y EDAD, SIN ALTERACIONES.',
          '- EXTREMIDADES: SIMÉTRICAS, MÓVILES, NO EDEMAS.',
          '- SNC: DESPIERTO, CONECTADO CON EL ENTORNO, NO SIGNOS DE FOCALIZACIÓN NI MENÍNGEOS.'
        ].join('\n')
      },
      neonatologia: {
        label: 'Neonatología',
        resumido: [
          'DESPIERTO, ACTIVO, AFEBRIL, VENTILANDO A FIO2 21%.',
          '- PIEL: ROSADA, LLC < 2 S, SIN ICTERICIA NI CIANOSIS.',
          '- CABEZA: FONTANELAS NORMOTENSAS, SUCCIÓN PRESENTE.',
          '- RESP: SIN TIRAJES, MV PASA BIEN EN ACP, SIN RALES.',
          '- CV: RCR, SIN SOPLOS, PULSOS PRESENTES.',
          '- ABD: B/D, RHA (+), NO VMG, MUÑÓN LIMPIO.',
          '- SNC: TONO Y REFLEJOS PRIMITIVOS CONSERVADOS.'
        ].join('\n'),
        completo: [
          'DESPIERTO, ACTIVO, REACTIVO, VENTILANDO ESPONTÁNEAMENTE A FIO2 21%, AFEBRIL.',
          '- PIEL: ROSADA, HIDRATADA, LLC < 2 S, SIN ICTERICIA NI CIANOSIS.',
          '- CABEZA: NORMOCÉFALO, FONTANELAS NORMOTENSAS, SUTURAS DIASTÁSICAS, SIN CEFALOHEMATOMA NI CAPUT.',
          '- OÍDOS: CAE PERMEABLES, IMPLANTACIÓN ADECUADA.',
          '- CUELLO: CORTO, MÓVIL, NO MASAS, CLAVÍCULAS ÍNTEGRAS.',
          '- BOCA: MUCOSAS HÚMEDAS, PALADAR ÍNTEGRO, REFLEJO DE SUCCIÓN PRESENTE.',
          '- AP. RESPIRATORIO: AMPLEXACIÓN CONSERVADA, SIN TIRAJES, MV PASA BIEN EN ACP, SIN RALES.',
          '- AP. CARDIOVASCULAR: RCR DE BUEN TONO, SIN SOPLOS, PULSOS PRESENTES Y SIMÉTRICOS.',
          '- ABDOMEN: BLANDO, DEPRESIBLE, RHA (+), NO VMG. MUÑÓN UMBILICAL LIMPIO Y SECO.',
          '- EXTREMIDADES: SIMÉTRICAS, ORTOLANI (-), BARLOW (-).',
          '- G-U: GENITALES ACORDES A SEXO Y EDAD, SIN ALTERACIONES. ANO PERMEABLE.',
          '- SNC: TONO ADECUADO, REFLEJOS PRIMITIVOS CONSERVADOS.'
        ].join('\n')
      },
      hospitalizacion: {
        label: 'Adulto Hospitalizado',
        resumido: [
          'AREG, AFEBRIL, VENTILANDO A FIO2 21%. PIEL HIDRATADA, LLC < 2 S, NO EDEMAS.',
          '- RESP: MV PASA BIEN EN ACP, NO RALES.',
          '- CV: RCR, NO SOPLOS, BUENA PERFUSIÓN.',
          '- ABD: B/D, NO DOLOROSO, RHA (+), NO VMG.',
          '- G-U: PPL (-), PRU (-).',
          '- SNC: LOTEP, GLASGOW 15, NO FOCALIZACIÓN.'
        ].join('\n'),
        completo: [
          'AREG, AREN, AREH, AFEBRIL, VENTILANDO ESPONTÁNEAMENTE A FIO2 21%, EN REPOSO.',
          '- PIEL Y MUCOSAS: NORMOCRÓMICAS, TIBIAS, HIDRATADAS, LLC < 2 S, NO EDEMAS, NO LESIONES POR PRESIÓN.',
          '- CABEZA Y CUELLO: NORMOCÉFALO, MUCOSA ORAL HÚMEDA, MÓVIL, NO INGURGITACIÓN YUGULAR, NO ADENOPATÍAS.',
          '- AP. RESPIRATORIO: AMPLEXACIÓN CONSERVADA, SIN TIRAJES, MV PASA BIEN EN ACP, NO RALES.',
          '- AP. CARDIOVASCULAR: RCR DE BUEN TONO, NO SOPLOS, PULSOS PERIFÉRICOS PRESENTES.',
          '- ABDOMEN: BLANDO, DEPRESIBLE, NO DOLOROSO, RHA (+), NO VMG, NO SIGNOS PERITONEALES.',
          '- G-U: PPL (-), PRU (-), DIURESIS CONSERVADA.',
          '- EXTREMIDADES: SIMÉTRICAS, MÓVILES, NO EDEMAS, NO SIGNOS DE TVP.',
          '- SNC: LOTEP, GLASGOW 15, SIN DÉFICIT MOTOR NI SENSITIVO.'
        ].join('\n')
      }
    };

    function inferDefaultExamMode() {
      const p = (location.pathname || '').toLowerCase();
      if (p.includes('hatencmedhosp')) return 'completo';
      return 'resumido';
    }

    let currentService = 'emergencia';
    let currentExamMode = localStorage.getItem(LS_EXAM_MODE) || inferDefaultExamMode();
    if (currentExamMode !== 'completo' && currentExamMode !== 'resumido') currentExamMode = 'resumido';
    let editingService = 'emergencia';
    let editingMode = currentExamMode;
    let detectedStationKey = '';
    let customTemplates = {};
    let customSnippets = [];
    let editingSnippetId = null;
    let activeTextarea = null;
    let ghostOverlay = null;
    let inspectedTextarea = null;
    let resizeObserver = null;
    let domMounted = false;
    let hud = null;
    let launcher = null;
    let snipOverlay = null;
    let editorOverlay = null;
    let helpOverlay = null;

    function detectStationFromDOM() {
      const tamNeo = document.getElementById('TBLTAMNEO');
      if (tamNeo && tamNeo.offsetParent !== null) {
        return { stationKey: 'NEONATOLOGIA', defaultService: 'neonatologia' };
      }
      const scopes = [
        document.getElementById('MPW0009TABLE3'),
        document.getElementById('TABLE3_MPAGE'),
        document.querySelector('.sim-pac-bar'),
        document.querySelector('.sgss-section-header')
      ].filter(Boolean);
      const raw = scopes.map(el => (el.innerText || el.textContent || '')).join(' ')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
      if (/\bNEONAT/.test(raw)) return { stationKey: 'NEONATOLOGIA', defaultService: 'neonatologia' };
      if (/\bPEDIAT/.test(raw)) return { stationKey: 'PEDIATRIA', defaultService: 'pediatria' };
      if (/\bOBSTET/.test(raw)) return { stationKey: 'OBSTETRICIA', defaultService: 'obstetricia' };
      if (/\bGINEC/.test(raw)) return { stationKey: 'GINECOLOGIA', defaultService: 'ginecologia' };
      if (/\bCIRUG/.test(raw)) return { stationKey: 'CIRUGIA', defaultService: 'cirugia' };
      if (/\bHOSPIT/.test(raw)) return { stationKey: 'HOSPITALIZACION', defaultService: 'hospitalizacion' };
      if (/\bMEDICINA/.test(raw)) return { stationKey: 'MEDICINA', defaultService: 'medicina' };
      if (/\b(TRAUMAT|SHOCK|ADULTO|EMERGENCIA)\b/.test(raw)) {
        return { stationKey: 'EMERGENCIA', defaultService: 'emergencia' };
      }
      return { stationKey: '', defaultService: '' };
    }

    function getStationMap() {
      try {
        const parsed = JSON.parse(localStorage.getItem(LS_STATION_MAP) || '{}');
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
      } catch {
        return {};
      }
    }

    function isExtensionTextarea(el) {
      if (!el || el.tagName !== 'TEXTAREA') return true;
      if (el.closest('#ar-panel, #al-panel, #ess-glass-hud, #ess-tpl-modal, #ess-snip-modal, #ess-help-modal')) return true;
      return false;
    }

    function normalizeSnippetTrigger(raw) {
      return String(raw || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/^;+/, '')
        .replace(/[^a-z0-9_-]/g, '')
        .slice(0, 24);
    }

    function sanitizeSnippets(arr) {
      if (!Array.isArray(arr)) return [];
      const out = [];
      const seenIds = new Set();
      for (const s of arr) {
        if (!s || typeof s !== 'object') continue;
        const text = String(s.text || '').replace(/\r\n/g, '\n');
        const title = String(s.title || '').trim().slice(0, 48);
        if (!title || !text.trim()) continue;
        const trigger = normalizeSnippetTrigger(s.trigger || '');
        let id = String(s.id || '').trim() || ('sn_' + Math.random().toString(36).slice(2, 10));
        while (seenIds.has(id)) id = 'sn_' + Math.random().toString(36).slice(2, 10);
        seenIds.add(id);
        out.push({ id, title, trigger, text });
      }
      return out.slice(0, 40);
    }

    function escapeHtmlHud(str) {
      return String(str || '').replace(/[&<>"']/g, m => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      }[m]));
    }

    function isClinicalNotesPage() {
      const p = (location.pathname || '').toLowerCase();
      const q = (location.search || '').toLowerCase();
      if (p.includes('hatencmedhosp') || p.includes('hatencemetopico') || q.includes('vista=atencion')) {
        return true;
      }
      // Si la página tiene textareas clínicos propios del SGSS y NO es Receta ni Ex. Aux. ni Tópico
      if (p.includes('hregreceta') || p.includes('hsolexaaux') || p.includes('hbusatentopico') || p.includes('hbusmatselreccas')) {
        return false;
      }
      if (q.includes('vista=receta') || q.includes('vista=patologia') || q.includes('vista=imagenologia') || q.includes('vista=topico')) {
        return false;
      }
      const tas = [...document.querySelectorAll('textarea')].filter(ta => !isExtensionTextarea(ta) && ta.offsetParent !== null);
      return tas.length > 0;
    }

    function hasAnyClinicalTextarea() {
      return [...document.querySelectorAll('textarea')].some(ta => !isExtensionTextarea(ta));
    }

    function loadLocalState() {
      const det = detectStationFromDOM();
      detectedStationKey = det.stationKey;
      const stationMap = getStationMap();

      if (detectedStationKey && SERVICE_IDS.includes(stationMap[detectedStationKey])) {
        currentService = stationMap[detectedStationKey];
      } else if (det.defaultService && SERVICE_IDS.includes(det.defaultService)) {
        currentService = det.defaultService;
      } else {
        try {
          const s = localStorage.getItem(LS_SERVICE);
          if (s && SERVICE_IDS.includes(s)) currentService = s;
        } catch {}
      }
      try {
        const raw = localStorage.getItem(LS_TEMPLATES);
        const parsed = raw ? JSON.parse(raw) : {};
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) customTemplates = parsed;
      } catch {
        customTemplates = {};
      }
      try {
        const rawSnip = localStorage.getItem(LS_SNIPPETS);
        const parsedSnip = rawSnip ? JSON.parse(rawSnip) : [];
        customSnippets = sanitizeSnippets(parsedSnip);
      } catch {
        customSnippets = [];
      }
    }

    function saveStateToStorage() {
      try {
        localStorage.setItem(LS_SERVICE, currentService);
        localStorage.setItem(LS_EXAM_MODE, currentExamMode);
        if (detectedStationKey) {
          const map = getStationMap();
          map[detectedStationKey] = currentService;
          localStorage.setItem(LS_STATION_MAP, JSON.stringify(map));
        }
        localStorage.setItem(LS_TEMPLATES, JSON.stringify(customTemplates));
        localStorage.setItem(LS_SNIPPETS, JSON.stringify(customSnippets));
      } catch {}
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        try {
          chrome.storage.local.set({
            hud_service: currentService,
            hud_exam_mode: currentExamMode,
            hud_custom_templates: customTemplates,
            hud_custom_snippets: customSnippets
          });
        } catch {}
      }
    }

    let hudEnabled = true;

    function syncFromChromeStorage() {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get(['hud_service', 'hud_exam_mode', 'hud_custom_templates', 'hud_custom_snippets', 'suite_skin'], (res) => {
          const data = res || {};
          if (!detectedStationKey && data.hud_service && SERVICE_IDS.includes(data.hud_service)) {
            currentService = data.hud_service;
            try { localStorage.setItem(LS_SERVICE, currentService); } catch {}
          }
          if (data.hud_exam_mode === 'completo' || data.hud_exam_mode === 'resumido') {
            currentExamMode = data.hud_exam_mode;
            try { localStorage.setItem(LS_EXAM_MODE, currentExamMode); } catch {}
          }
          if (data.hud_custom_templates && typeof data.hud_custom_templates === 'object' && !Array.isArray(data.hud_custom_templates)) {
            customTemplates = data.hud_custom_templates;
            try { localStorage.setItem(LS_TEMPLATES, JSON.stringify(customTemplates)); } catch {}
          }
          if (Array.isArray(data.hud_custom_snippets)) {
            customSnippets = sanitizeSnippets(data.hud_custom_snippets);
            try { localStorage.setItem(LS_SNIPPETS, JSON.stringify(customSnippets)); } catch {}
          }
          if (data.suite_skin && document.documentElement) {
            document.documentElement.setAttribute('data-ar-skin', String(data.suite_skin));
          }
          refreshServiceUI();
          renderSnippetsUI();
        });

        if (chrome.storage.onChanged) {
          chrome.storage.onChanged.addListener((changes, area) => {
            if (area !== 'local') return;
            let dirty = false;
            let snipDirty = false;
            if (changes.suite_skin && document.documentElement) {
              document.documentElement.setAttribute('data-ar-skin', String(changes.suite_skin.newValue || 'light'));
            }
            if (changes.mod_hud) {
              hudEnabled = changes.mod_hud.newValue !== false;
              if (!hudEnabled) {
                if (hud) hud.style.display = 'none';
                if (launcher) launcher.style.display = 'none';
                if (snipOverlay) snipOverlay.style.display = 'none';
                if (editorOverlay) editorOverlay.style.display = 'none';
                if (helpOverlay) helpOverlay.style.display = 'none';
                removeGhostOverlay();
              } else if (launcher && isClinicalNotesPage() && hasAnyClinicalTextarea()) {
                launcher.style.display = (hud && hud.style.display === 'flex') ? 'none' : 'inline-flex';
              }
            }
            if (changes.hud_service && SERVICE_IDS.includes(changes.hud_service.newValue)) {
              currentService = changes.hud_service.newValue;
              try { localStorage.setItem(LS_SERVICE, currentService); } catch {}
              dirty = true;
            }
            if (changes.hud_exam_mode && (changes.hud_exam_mode.newValue === 'completo' || changes.hud_exam_mode.newValue === 'resumido')) {
              currentExamMode = changes.hud_exam_mode.newValue;
              try { localStorage.setItem(LS_EXAM_MODE, currentExamMode); } catch {}
              dirty = true;
            }
            if (changes.hud_custom_templates && changes.hud_custom_templates.newValue && typeof changes.hud_custom_templates.newValue === 'object') {
              customTemplates = changes.hud_custom_templates.newValue;
              try { localStorage.setItem(LS_TEMPLATES, JSON.stringify(customTemplates)); } catch {}
              dirty = true;
            }
            if (changes.hud_custom_snippets && Array.isArray(changes.hud_custom_snippets.newValue)) {
              customSnippets = sanitizeSnippets(changes.hud_custom_snippets.newValue);
              try { localStorage.setItem(LS_SNIPPETS, JSON.stringify(customSnippets)); } catch {}
              snipDirty = true;
            }
            if (dirty) refreshServiceUI();
            if (snipDirty) {
              renderSnippetsUI();
              if (snipOverlay && snipOverlay.style.display === 'flex') renderSnippetManagerList();
            }
          });
        }
      }
    }

    function getActiveExamText(serviceId = currentService, mode = currentExamMode) {
      const def = DEFAULT_TEMPLATES[serviceId] || DEFAULT_TEMPLATES.emergencia;
      const ov = (customTemplates && customTemplates[serviceId]) || {};
      const safeMode = mode === 'completo' ? 'completo' : 'resumido';
      if (typeof ov[safeMode] === 'string' && ov[safeMode].trim()) return ov[safeMode];
      if (safeMode === 'resumido' && typeof ov.exfis === 'string' && ov.exfis.trim()) return ov.exfis;
      return def[safeMode] || def.resumido;
    }

    function refreshServiceUI() {
      if (!hud) return;
      const sel = hud.querySelector('#ess-svc-select');
      if (sel && sel.value !== currentService) sel.value = currentService;
      hud.querySelectorAll('.ess-mode-btn').forEach(b => {
        b.classList.toggle('is-active', b.dataset.mode === currentExamMode);
      });
    }

    function injectStyles() {
      if (document.getElementById('ess-hud-style-v9')) return;
      if (document.documentElement && !document.documentElement.getAttribute('data-ar-skin')) {
        document.documentElement.setAttribute('data-ar-skin', localStorage.getItem('ar_skin_v3') || 'light');
      }
      const style = document.createElement('style');
      style.id = 'ess-hud-style-v9';
      style.textContent = `
        #ess-glass-hud button:focus-visible, #ess-hud-launcher:focus-visible, #ess-tpl-modal button:focus-visible, #ess-tpl-modal textarea:focus-visible, #ess-snip-modal button:focus-visible, #ess-snip-modal input:focus-visible, #ess-snip-modal textarea:focus-visible {
          outline: 2px solid #3b5bdb;
          outline-offset: 2px;
        }
        #ess-hud-launcher {
          position: fixed;
          bottom: 16px;
          right: 16px;
          z-index: 2147483646;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          height: 34px;
          padding: 0 12px;
          border-radius: 999px;
          border: 1px solid #cbd5e1;
          background: #ffffff;
          color: #0f172a;
          font-family: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif;
          font-size: 11.5px;
          font-weight: 700;
          letter-spacing: 0.25px;
          box-shadow: 0 8px 22px -4px rgba(15, 23, 42, 0.22);
          cursor: pointer;
          transition: transform 0.12s ease, border-color 0.12s ease, color 0.12s ease;
        }
        #ess-hud-launcher:hover { transform: translateY(-1px); border-color: #3b5bdb; color: #2b44b8; }
        #ess-hud-launcher svg { width: 14px; height: 14px; flex-shrink: 0; }
        .ess-snip-section {
          margin-top: 3px;
          padding-top: 4px;
          border-top: 1px solid rgba(148, 163, 184, 0.25);
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .ess-snip-hdr {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 1px 6px 2px;
          font-size: 10px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.4px;
          opacity: 0.72;
        }
        .ess-snip-list {
          display: flex;
          flex-direction: column;
          gap: 2px;
          max-height: 116px;
          overflow-y: auto;
        }
        .ess-snip-empty {
          font-size: 10.5px;
          text-align: left;
          padding: 4px 8px;
          border-radius: 6px;
          border: 1px dashed rgba(148, 163, 184, 0.5);
          background: transparent;
          color: inherit;
          opacity: 0.78;
          cursor: pointer;
          font-family: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif;
        }
        .ess-snip-empty:hover { border-color: #3b5bdb; color: #2b44b8; opacity: 1; }
        .ess-snip-trig { font-family: "JetBrains Mono", Consolas, monospace; font-size: 10px; opacity: 0.65; margin-left: 4px; }
        #ess-snip-modal {
          position: fixed;
          inset: 0;
          z-index: 2147483647;
          background: rgba(15, 23, 42, 0.58);
          backdrop-filter: blur(4px);
          display: none;
          align-items: center;
          justify-content: center;
          padding: 12px;
          font-family: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif;
        }
        #ess-snip-box {
          width: 520px;
          max-width: 96vw;
          max-height: 90vh;
          overflow-y: auto;
          border-radius: 10px;
          padding: 14px;
          background: #ffffff;
          color: #0f172a;
          border: 1px solid #cbd5e1;
          box-shadow: 0 20px 44px rgba(15, 23, 42, 0.28);
          font-size: 12px;
        }
        .ess-snip-mgr-list {
          display: flex;
          flex-direction: column;
          gap: 5px;
          max-height: 155px;
          overflow-y: auto;
          margin: 8px 0 10px;
        }
        .ess-snip-mgr-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 6px 8px;
          border-radius: 7px;
          border: 1px solid #cbd5e1;
          background: #f8fafc;
        }
        .ess-snip-mgr-meta { min-width: 0; flex: 1; }
        .ess-snip-mgr-title { font-weight: 700; font-size: 11.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .ess-snip-mgr-sub { font-family: "JetBrains Mono", Consolas, monospace; font-size: 10px; opacity: 0.72; }
        .ess-snip-mgr-btns { display: inline-flex; gap: 3px; flex-shrink: 0; }
        .ess-snip-form { border-top: 1px solid rgba(148, 163, 184, 0.35); padding-top: 9px; display: flex; flex-direction: column; gap: 6px; }
        .ess-snip-form-row { display: grid; grid-template-columns: 1.4fr 1fr; gap: 8px; }
        #ess-snip-box label { display: block; font-weight: 700; font-size: 10px; text-transform: uppercase; letter-spacing: 0.4px; opacity: 0.82; margin-bottom: 2px; }
        #ess-snip-box input[type="text"], #ess-snip-box textarea {
          width: 100%;
          padding: 6px 8px;
          border-radius: 6px;
          border: 1px solid #cbd5e1;
          background: #f8fafc;
          color: #0f172a;
          font-family: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif;
          font-size: 11.5px;
          box-sizing: border-box;
        }
        #ess-snip-box textarea {
          min-height: 92px;
          resize: vertical;
          font-family: "JetBrains Mono", Consolas, monospace;
          font-size: 11px;
          line-height: 1.4;
        }
        .ess-snip-hint { font-size: 10.5px; opacity: 0.75; line-height: 1.35; }
        .ess-snip-err { font-size: 11px; color: #b91c1c; font-weight: 600; min-height: 14px; }
        #ess-glass-hud {
          position: fixed;
          bottom: 16px;
          right: 16px;
          z-index: 2147483647;
          background: #ffffff;
          color: #0f172a;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          box-shadow: 0 18px 40px -8px rgba(15, 23, 42, 0.22);
          padding: 8px;
          width: 308px;
          max-width: calc(100vw - 32px);
          max-height: calc(100vh - 32px);
          overflow-y: auto;
          display: none;
          flex-direction: column;
          gap: 3px;
          font-family: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif;
          font-size: 11.5px;
          user-select: none;
          animation: essFadeIn 0.12s ease-out;
          box-sizing: border-box;
        }
        @keyframes essFadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
        .ess-hud-header {
          font-size: 11.5px;
          font-weight: 700;
          color: #0f172a;
          letter-spacing: 0.45px;
          text-transform: uppercase;
          padding: 3px 4px 5px 6px;
          border-bottom: 1px solid rgba(148, 163, 184, 0.28);
          margin-bottom: 3px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 6px;
        }
        .ess-hud-hdr-right { display: inline-flex; align-items: center; gap: 5px; }
        .ess-hud-close {
          width: 22px;
          height: 20px;
          padding: 0;
          border-radius: 5px;
          border: 1px solid #cbd5e1;
          background: #ffffff;
          color: #334155;
          font-size: 13px;
          line-height: 1;
          font-weight: 700;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .ess-hud-close:hover { border-color: #3b5bdb; color: #2b44b8; }
        .ess-svc-bar {
          display: flex;
          gap: 5px;
          align-items: center;
          margin-bottom: 4px;
        }
        #ess-svc-select {
          flex: 1;
          min-width: 0;
          height: 26px;
          padding: 2px 6px;
          border-radius: 6px;
          border: 1px solid #cbd5e1;
          background: #ffffff;
          color: #0f172a;
          font-family: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif;
          font-size: 11px;
          font-weight: 600;
          cursor: pointer;
          outline: none;
        }
        .ess-mode-seg {
          display: inline-flex;
          border-radius: 6px;
          overflow: hidden;
          border: 1px solid #cbd5e1;
          flex-shrink: 0;
        }
        .ess-mode-btn, .ess-tpl-mode-btn {
          height: 24px;
          border: none;
          background: #ffffff;
          color: #334155;
          font-family: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif;
          font-size: 10.5px;
          font-weight: 600;
          cursor: pointer;
          padding: 0 7px;
        }
        .ess-mode-btn + .ess-mode-btn, .ess-tpl-mode-btn + .ess-tpl-mode-btn { border-left: 1px solid #cbd5e1; }
        .ess-mode-btn.is-active, .ess-tpl-mode-btn.is-active { background: linear-gradient(180deg, #3b5bdb, #2b44b8); color: #fff; }
        .ess-svc-btn {
          border-radius: 6px;
          padding: 4px 10px;
          font-size: 11px;
          font-weight: 600;
          cursor: pointer;
          border: 1px solid #cbd5e1;
          background: #ffffff;
          color: #334155;
          transition: all 0.12s ease;
        }
        .ess-svc-btn:hover { border-color: #3b5bdb; color: #2b44b8; }
        .ess-svc-btn.is-active { background: linear-gradient(180deg, #3b5bdb, #2b44b8); color: #fff; border-color: #1e3a8a; }
        .ess-counter-badge {
          font-family: "JetBrains Mono", Consolas, monospace;
          font-variant-numeric: tabular-nums;
          font-size: 10px;
          font-weight: 600;
          padding: 1px 5px;
          border-radius: 4px;
          background: #f1f5f9;
          border: 1px solid #cbd5e1;
          color: #334155;
        }
        .ess-counter-badge.warn { background: #fef3c7; color: #b45309; border-color: #fcd34d; }
        .ess-counter-badge.danger { background: #fee2e2; color: #b91c1c; border-color: #fca5a5; }
        .ess-hud-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: transparent;
          color: #1e293b;
          border: 1px solid transparent;
          padding: 5px 8px;
          border-radius: 7px;
          cursor: pointer;
          font-family: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif;
          font-size: 11.5px;
          font-weight: 500;
          text-align: left;
          transition: all 0.12s ease;
        }
        .ess-hud-item:hover { background: #eef2ff; border-color: #3b5bdb; color: #2b44b8; }
        .ess-hud-item.is-active { background: rgba(224, 231, 255, 0.72); border-color: rgba(99, 102, 241, 0.55); color: #2b44b8; }
        .ess-hud-label { display: flex; align-items: center; gap: 7px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .ess-hud-icon { display: inline-flex; align-items: center; justify-content: center; width: 18px; font-weight: 700; color: #475569; font-size: 11px; flex-shrink: 0; }
        .ess-hud-item:hover .ess-hud-icon { color: #3b5bdb; }
        .ess-hud-badge {
          background: #f8fafc;
          color: #475569;
          border: 1px solid #cbd5e1;
          font-size: 10px;
          font-family: "JetBrains Mono", Consolas, monospace;
          padding: 1px 6px;
          border-radius: 5px;
          font-weight: 600;
          flex-shrink: 0;
        }
        .ess-hud-footer {
          margin-top: 3px;
          padding-top: 4px;
          border-top: 1px solid rgba(148, 163, 184, 0.25);
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 6px;
        }
        .ess-hud-mini-btn {
          border-radius: 6px;
          padding: 3px 8px;
          font-family: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif;
          font-size: 10.5px;
          font-weight: 600;
          cursor: pointer;
          border: 1px solid #cbd5e1;
          background: #ffffff;
          color: #334155;
        }
        .ess-hud-mini-btn:hover { border-color: #3b5bdb; color: #2b44b8; }

        /* Modal Editor de Plantillas */
        #ess-tpl-modal {
          position: fixed;
          inset: 0;
          z-index: 2147483647;
          background: rgba(15, 23, 42, 0.58);
          backdrop-filter: blur(4px);
          display: none;
          align-items: center;
          justify-content: center;
          padding: 12px;
          font-family: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif;
        }
        #ess-tpl-box {
          width: 490px;
          max-width: 96vw;
          max-height: 90vh;
          overflow-y: auto;
          border-radius: 10px;
          padding: 14px;
          background: #ffffff;
          color: #0f172a;
          border: 1px solid #cbd5e1;
          box-shadow: 0 20px 44px rgba(15, 23, 42, 0.28);
          font-size: 12px;
        }
        .ess-tpl-toolbar {
          display: flex;
          gap: 6px;
          align-items: center;
          margin: 6px 0 8px 0;
        }
        #ess-tpl-svc-switch {
          flex: 1;
          height: 28px;
          padding: 2px 8px;
          border-radius: 6px;
          border: 1px solid #cbd5e1;
          background: #f8fafc;
          color: #0f172a;
          font-family: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif;
          font-size: 11.5px;
          font-weight: 600;
          cursor: pointer;
        }
        #ess-tpl-box label { display: block; font-weight: 700; font-size: 10.5px; margin: 6px 0 4px 0; text-transform: uppercase; letter-spacing: 0.4px; opacity: 0.85; }
        #ess-tpl-box textarea {
          width: 100%;
          min-height: 190px;
          padding: 8px 9px;
          border-radius: 7px;
          border: 1px solid #cbd5e1;
          background: #f8fafc;
          color: #0f172a;
          font-family: "JetBrains Mono", Consolas, monospace;
          font-size: 11px;
          line-height: 1.45;
          resize: vertical;
          box-sizing: border-box;
        }
        .ess-tpl-actions { display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-top: 10px; }

        .ess-textarea-live-mode { font-family: "JetBrains Mono", Consolas, monospace !important; outline: 1.5px dashed rgba(59, 91, 219, 0.55) !important; }
        #ess-ghost-overlay {
          position: absolute; pointer-events: none; z-index: 2147483640;
          background: transparent !important; color: transparent !important;
          font-family: "JetBrains Mono", Consolas, monospace !important;
          box-sizing: border-box; white-space: pre-wrap; word-wrap: break-word; overflow: hidden;
        }
        #ess-ghost-overlay .ess-sym-space { color: rgba(59, 91, 219, 0.65); font-weight: bold; }
        #ess-ghost-overlay .ess-sym-pilcrow { display: inline-block; width: 0; overflow: visible; color: rgba(59, 91, 219, 0.75); font-weight: normal; user-select: none; }

        /* Skins unificados ESSI Tools */
        html[data-ar-skin="studio"] #ess-hud-launcher { background: #101827; border-color: rgba(129, 140, 248, 0.45); color: #f1f5f9; }
        html[data-ar-skin="studio"] #ess-hud-launcher:hover { border-color: #818cf8; color: #ffffff; }
        html[data-ar-skin="studio"] #ess-glass-hud, html[data-ar-skin="studio"] #ess-tpl-box, html[data-ar-skin="studio"] #ess-snip-box, html[data-ar-skin="studio"] #ess-help-box { background: #101827; border: 1px solid rgba(129, 140, 248, 0.38); color: #f1f5f9; box-shadow: 0 16px 36px rgba(0, 0, 0, 0.72); }
        html[data-ar-skin="studio"] .ess-snip-mgr-row { background: #182336; border-color: rgba(148, 163, 184, 0.22); }
        html[data-ar-skin="studio"] #ess-snip-box input[type="text"], html[data-ar-skin="studio"] #ess-snip-box textarea { background: #0c1320; color: #f1f5f9; border-color: rgba(129, 140, 248, 0.32); }
        html[data-ar-skin="studio"] #ess-svc-select, html[data-ar-skin="studio"] .ess-mode-btn, html[data-ar-skin="studio"] .ess-tpl-mode-btn { background: #182336; color: #e2e8f0; border-color: rgba(148, 163, 184, 0.22); }
        html[data-ar-skin="studio"] .ess-mode-seg { border-color: rgba(148, 163, 184, 0.22); }
        html[data-ar-skin="studio"] .ess-mode-btn.is-active, html[data-ar-skin="studio"] .ess-tpl-mode-btn.is-active { background: linear-gradient(180deg, #3b5bdb, #2b44b8); color: #fff; }
        html[data-ar-skin="studio"] .ess-hud-header { color: #e2e8f0; border-bottom-color: rgba(255, 255, 255, 0.1); }
        html[data-ar-skin="studio"] .ess-counter-badge { background: #182336; border-color: rgba(255, 255, 255, 0.15); color: #cbd5e1; }
        html[data-ar-skin="studio"] .ess-svc-btn, html[data-ar-skin="studio"] .ess-hud-mini-btn, html[data-ar-skin="studio"] .ess-hud-close { background: #182336; border-color: rgba(148, 163, 184, 0.22); color: #e2e8f0; }
        html[data-ar-skin="studio"] .ess-svc-btn.is-active { background: linear-gradient(180deg, #3b5bdb, #2b44b8); color: #fff; border-color: #818cf8; }
        html[data-ar-skin="studio"] .ess-hud-item { color: #e2e8f0; }
        html[data-ar-skin="studio"] .ess-hud-icon { color: #94a3b8; }
        html[data-ar-skin="studio"] .ess-hud-item:hover { background: #1e2a45; border-color: rgba(129, 140, 248, 0.55); color: #fff; }
        html[data-ar-skin="studio"] .ess-hud-item:hover .ess-hud-icon { color: #818cf8; }
        html[data-ar-skin="studio"] .ess-hud-badge { background: #182336; color: #c7d2fe; border-color: rgba(129, 140, 248, 0.34); }
        html[data-ar-skin="studio"] #ess-tpl-box textarea { background: #0c1320; color: #f1f5f9; border-color: rgba(129, 140, 248, 0.32); }

        html[data-ar-skin="teal"] #ess-hud-launcher { background: #092a38; border-color: rgba(0, 229, 255, 0.52); color: #e0f7fa; border-radius: 8px; }
        html[data-ar-skin="teal"] #ess-glass-hud, html[data-ar-skin="teal"] #ess-tpl-box, html[data-ar-skin="teal"] #ess-snip-box, html[data-ar-skin="teal"] #ess-help-box { background: linear-gradient(180deg, rgba(8, 30, 40, 0.96), rgba(4, 15, 20, 0.98)); border: 1px solid rgba(77, 208, 225, 0.48); color: #e0f7fa; border-radius: 8px; box-shadow: 0 12px 32px rgba(0, 0, 0, 0.72); }
        html[data-ar-skin="teal"] .ess-snip-mgr-row { background: #092a38; border-color: rgba(77, 208, 225, 0.32); }
        html[data-ar-skin="teal"] #ess-snip-box input[type="text"], html[data-ar-skin="teal"] #ess-snip-box textarea { background: #051720; color: #e0f7fa; border-color: rgba(0, 229, 255, 0.35); }
        html[data-ar-skin="teal"] #ess-svc-select, html[data-ar-skin="teal"] .ess-mode-btn, html[data-ar-skin="teal"] .ess-tpl-mode-btn { background: #092a38; color: #e0f7fa; border-color: rgba(77, 208, 225, 0.35); }
        html[data-ar-skin="teal"] .ess-mode-seg { border-color: rgba(77, 208, 225, 0.35); }
        html[data-ar-skin="teal"] .ess-mode-btn.is-active, html[data-ar-skin="teal"] .ess-tpl-mode-btn.is-active { background: linear-gradient(180deg, #00acc1, #00838f); color: #fff; }
        html[data-ar-skin="teal"] .ess-hud-header { color: #00e5ff; border-bottom-color: rgba(77, 208, 225, 0.25); }
        html[data-ar-skin="teal"] .ess-counter-badge { background: rgba(13, 59, 76, 0.75); border-color: rgba(77, 208, 225, 0.35); color: #b2ebf2; }
        html[data-ar-skin="teal"] .ess-svc-btn, html[data-ar-skin="teal"] .ess-hud-mini-btn, html[data-ar-skin="teal"] .ess-hud-close { background: #092a38; border-color: rgba(77, 208, 225, 0.35); color: #e0f7fa; }
        html[data-ar-skin="teal"] .ess-svc-btn.is-active { background: linear-gradient(180deg, #00acc1, #00838f); color: #fff; border-color: #00e5ff; }
        html[data-ar-skin="teal"] .ess-hud-item { color: #e0f7fa; }
        html[data-ar-skin="teal"] .ess-hud-icon { color: #4dd0e1; }
        html[data-ar-skin="teal"] .ess-hud-item:hover { background: rgba(0, 184, 212, 0.22); border-color: rgba(0, 229, 255, 0.55); color: #fff; }
        html[data-ar-skin="teal"] .ess-hud-badge { background: rgba(9, 42, 56, 0.9); color: #00e5ff; border-color: rgba(77, 208, 225, 0.35); }
        html[data-ar-skin="teal"] #ess-tpl-box textarea { background: #051720; color: #e0f7fa; border-color: rgba(0, 229, 255, 0.35); }

        html[data-ar-skin="win95"] #ess-hud-launcher { background: #c0c0c0; color: #000; border-radius: 0; border: 2px outset #fff; font-family: Tahoma, "MS Sans Serif", sans-serif; box-shadow: 1px 1px 0 0 #000; }
        html[data-ar-skin="win95"] #ess-glass-hud, html[data-ar-skin="win95"] #ess-tpl-box, html[data-ar-skin="win95"] #ess-snip-box, html[data-ar-skin="win95"] #ess-help-box { background: #c0c0c0; color: #000; border-radius: 0; border-top: 2px solid #fff; border-left: 2px solid #fff; border-right: 2px solid #808080; border-bottom: 2px solid #808080; box-shadow: 1px 1px 0 1px #000; font-family: Tahoma, "MS Sans Serif", sans-serif; }
        html[data-ar-skin="win95"] .ess-snip-mgr-row { background: #dfdfdf; border-radius: 0; border: 1px solid #808080; }
        html[data-ar-skin="win95"] #ess-snip-box input[type="text"], html[data-ar-skin="win95"] #ess-snip-box textarea { background: #fff; color: #000; border-radius: 0; border: 2px inset #808080; }
        html[data-ar-skin="win95"] #ess-svc-select, html[data-ar-skin="win95"] .ess-mode-btn, html[data-ar-skin="win95"] .ess-tpl-mode-btn { background: #fff; color: #000; border-radius: 0; border-color: #808080; }
        html[data-ar-skin="win95"] .ess-mode-seg { border-radius: 0; border-color: #808080; }
        html[data-ar-skin="win95"] .ess-mode-btn.is-active, html[data-ar-skin="win95"] .ess-tpl-mode-btn.is-active { background: #000080; color: #fff; }
        #ess-help-modal { position: fixed; inset: 0; z-index: 2147483647; background: rgba(15, 23, 42, 0.58); backdrop-filter: blur(4px); display: none; align-items: center; justify-content: center; padding: 12px; font-family: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif; }
        #ess-help-box { width: 396px; max-width: 96vw; border-radius: 10px; padding: 14px; background: #ffffff; color: #0f172a; border: 1px solid #cbd5e1; box-shadow: 0 20px 44px rgba(15, 23, 42, 0.28); font-family: "IBM Plex Sans", "Segoe UI", system-ui, sans-serif; font-size: 11.5px; line-height: 1.45; animation: essFadeIn 0.14s ease-out; }
        #ess-help-box code { font-family: "JetBrains Mono", Consolas, monospace; font-size: 10.5px; }
        html[data-ar-skin="studio"] #ess-tpl-svc-switch { background: #0c1320; color: #f1f5f9; border-color: rgba(129, 140, 248, 0.32); }
        html[data-ar-skin="teal"] #ess-tpl-svc-switch { background: #051720; color: #e0f7fa; border-color: rgba(0, 229, 255, 0.35); }
        html[data-ar-skin="win95"] #ess-tpl-svc-switch { background: #fff; color: #000; border-radius: 0; border-color: #808080; }
        html[data-ar-skin="win95"] .ess-hud-header { background: linear-gradient(90deg, #000080, #1084d0); color: #fff; padding: 3px 6px; border-bottom: none; }
        html[data-ar-skin="win95"] .ess-counter-badge { background: #c0c0c0; color: #000080; border-radius: 0; border: 1px solid #fff; }
        html[data-ar-skin="win95"] .ess-svc-btn, html[data-ar-skin="win95"] .ess-hud-mini-btn, html[data-ar-skin="win95"] .ess-hud-close { background: #c0c0c0; color: #000; border-radius: 0; border: 2px outset #fff; }
        html[data-ar-skin="win95"] .ess-svc-btn.is-active { background: #000080; color: #fff; border: 2px inset #808080; }
        html[data-ar-skin="win95"] .ess-hud-item { color: #000; border-radius: 0; }
        html[data-ar-skin="win95"] .ess-hud-item:hover { background: #000080; color: #fff; border-color: #000080; }
        html[data-ar-skin="win95"] .ess-hud-item:hover .ess-hud-icon { color: #ffff00; }
        html[data-ar-skin="win95"] .ess-hud-badge { background: #dfdfdf; color: #000; border-radius: 0; border: 1px solid #808080; }
        html[data-ar-skin="win95"] #ess-tpl-box textarea { background: #fff; color: #000; border-radius: 0; border: 2px inset #808080; }
        @media (prefers-reduced-motion: reduce) { #ess-glass-hud, #ess-glass-hud *, #ess-tpl-modal * { animation: none !important; transition: none !important; } }
      `;
      (document.head || document.documentElement).appendChild(style);
    }

    function ensureDomMounted() {
      if (domMounted || !document.body) return;
      domMounted = true;
      injectStyles();

      launcher = document.createElement('button');
      launcher.type = 'button';
      launcher.id = 'ess-hud-launcher';
      launcher.setAttribute('aria-label', 'Abrir Editor de Texto');
      launcher.title = 'Editor de Texto (Ctrl + Espacio)';
      launcher.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg><span>Editor</span>`;
      document.body.appendChild(launcher);

      hud = document.createElement('div');
      hud.id = 'ess-glass-hud';
      hud.setAttribute('role', 'dialog');
      hud.setAttribute('aria-label', 'Editor de Texto');
      hud.innerHTML = `
        <div class="ess-hud-header">
          <span>EDITOR DE TEXTO</span>
          <span class="ess-hud-hdr-right">
            <span id="ess-char-counter" class="ess-counter-badge">0 / 2500</span>
            <button type="button" class="ess-hud-close" id="ess-btn-close-hud" aria-label="Cerrar Editor de Texto" title="Cerrar">×</button>
          </span>
        </div>
        <div class="ess-svc-bar">
          <select id="ess-svc-select" aria-label="Especialidad">
            ${SERVICE_IDS.map(id => `<option value="${id}">${DEFAULT_TEMPLATES[id].label}</option>`).join('')}
          </select>
          <div class="ess-mode-seg" role="group" aria-label="Extensión del examen físico">
            <button type="button" class="ess-mode-btn" data-mode="resumido" title="Examen físico resumido para Emergencia">Emerg.</button>
            <button type="button" class="ess-mode-btn" data-mode="completo" title="Examen físico completo para Hospitalización">Hosp.</button>
          </div>
        </div>
        <button type="button" class="ess-hud-item" data-action="num">
          <span class="ess-hud-label"><span class="ess-hud-icon">1.</span> Numerar lista</span>
          <span class="ess-hud-badge">Alt+1</span>
        </button>
        <button type="button" class="ess-hud-item" data-action="dash">
          <span class="ess-hud-label"><span class="ess-hud-icon">—</span> Viñetas con guion</span>
          <span class="ess-hud-badge">Alt+-</span>
        </button>
        <button type="button" class="ess-hud-item" data-action="cycle">
          <span class="ess-hud-label"><span class="ess-hud-icon">Aa</span> Rotar mayúsculas</span>
          <span class="ess-hud-badge">Alt+U</span>
        </button>
        <button type="button" class="ess-hud-item" data-action="clean">
          <span class="ess-hud-label"><span class="ess-hud-icon">⌫</span> Limpiar saltos</span>
          <span class="ess-hud-badge">Alt+L</span>
        </button>
        <button type="button" class="ess-hud-item" data-action="soap">
          <span class="ess-hud-label"><span class="ess-hud-icon">§</span> Plantilla SOAP</span>
          <span class="ess-hud-badge">Alt+S</span>
        </button>
        <button type="button" class="ess-hud-item" data-action="exfis">
          <span class="ess-hud-label"><span class="ess-hud-icon">+</span> Examen físico</span>
          <span class="ess-hud-badge">Alt+X</span>
        </button>
        <button type="button" class="ess-hud-item" id="ess-btn-view" data-action="view">
          <span class="ess-hud-label"><span class="ess-hud-icon">¶</span> Mostrar saltos</span>
          <span class="ess-hud-badge">Alt+P</span>
        </button>
        <div class="ess-snip-section" id="ess-snip-section">
          <div class="ess-snip-hdr">
            <span>Textos rápidos</span>
            <span style="font-family:'JetBrains Mono',Consolas,monospace;font-size:9.5px;">Alt+Shift+1..9</span>
          </div>
          <div class="ess-snip-list" id="ess-snip-list"></div>
        </div>
        <div class="ess-hud-footer">
          <div style="display:flex;gap:4px;">
            <button type="button" class="ess-hud-mini-btn" id="ess-btn-edit-tpl">Plantillas</button>
            <button type="button" class="ess-hud-mini-btn" id="ess-btn-manage-snip">Textos</button>
            <button type="button" class="ess-hud-mini-btn" id="ess-btn-help-hud" title="Abrir manual" aria-label="Abrir manual">?</button>
          </div>
          <span style="font-size:10px;opacity:0.72;font-family:'JetBrains Mono',Consolas,monospace;">Ctrl+Espacio</span>
        </div>
      `;
      document.body.appendChild(hud);

      snipOverlay = document.createElement('div');
      snipOverlay.id = 'ess-snip-modal';
      snipOverlay.setAttribute('role', 'dialog');
      snipOverlay.setAttribute('aria-label', 'Textos programados');
      snipOverlay.innerHTML = `
        <div id="ess-snip-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
            <b style="font-size:12.5px;text-transform:uppercase;letter-spacing:0.4px;">Textos rápidos</b>
            <button type="button" class="ess-hud-mini-btn" id="ess-snip-close" aria-label="Cerrar">×</button>
          </div>
          <div class="ess-snip-hint">
            Se insertan con <b>1 clic</b> en el panel, con <b>Alt + Shift + 1..9</b> según el orden de la lista, o escribiendo <code>;abreviatura</code> y pulsando <b>Tab</b> en la nota.
          </div>
          <div class="ess-snip-mgr-list" id="ess-snip-mgr-list"></div>
          <div class="ess-snip-form">
            <div class="ess-snip-form-row">
              <div>
                <label for="ess-snip-title-inp">Nombre corto</label>
                <input type="text" id="ess-snip-title-inp" maxlength="48" placeholder="Ej: Indicaciones de alta">
              </div>
              <div>
                <label for="ess-snip-trig-inp">Abreviatura opcional</label>
                <input type="text" id="ess-snip-trig-inp" maxlength="24" placeholder="Ej: alta">
              </div>
            </div>
            <div>
              <label for="ess-snip-text-inp">Contenido a insertar</label>
              <textarea id="ess-snip-text-inp" placeholder="Escribe el texto que se insertará en la nota..."></textarea>
            </div>
            <div class="ess-snip-err" id="ess-snip-err"></div>
            <div class="ess-tpl-actions" style="margin-top:2px;">
              <button type="button" class="ess-hud-mini-btn" id="ess-snip-new">Limpiar</button>
              <div style="display:flex;gap:6px;">
                <button type="button" class="ess-hud-mini-btn" id="ess-snip-cancel">Cerrar</button>
                <button type="button" class="ess-svc-btn is-active" id="ess-snip-save">Guardar texto</button>
              </div>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(snipOverlay);

      helpOverlay = document.createElement('div');
      helpOverlay.id = 'ess-help-modal';
      helpOverlay.setAttribute('role', 'dialog');
      helpOverlay.setAttribute('aria-label', 'Guía rápida del Editor de Texto');
      helpOverlay.innerHTML = `
        <div id="ess-help-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <b style="text-transform:uppercase;letter-spacing:0.4px;font-size:12px;">Guía rápida · Editor de Texto</b>
            <button type="button" class="ess-hud-mini-btn" id="ess-help-close" aria-label="Cerrar">×</button>
          </div>
          <ul style="margin:0;padding-left:16px;display:flex;flex-direction:column;gap:4px;">
            <li><b>Ctrl + Espacio:</b> abre o cierra el panel desde cualquier nota.</li>
            <li><b>Especialidad y modo:</b> elige el área clínica y alterna entre <b>Emerg.</b> para examen resumido o <b>Hosp.</b> para examen completo.</li>
            <li><b>Plantillas:</b> edita cualquier examen físico y cambia de área sin cerrar la ventana.</li>
            <li><b>Textos rápidos:</b> programa frases propias con <b>Alt+Shift+1..9</b> o escribiendo <code>;abreviatura</code> seguido de <b>Tab</b>.</li>
            <li><b>Atajos:</b> <code>Alt+1</code> numerar · <code>Alt+-</code> guion · <code>Alt+U</code> mayúsculas · <code>Alt+L</code> limpiar saltos · <code>Alt+S</code> SOAP · <code>Alt+X</code> examen físico · <code>Alt+P</code> ver saltos.</li>
          </ul>
          <div style="margin-top:10px;padding-top:6px;border-top:1px solid rgba(148,163,184,0.28);text-align:center;font-size:10.5px;opacity:0.75;">
            ESSI Tools · by <a href="#" id="ess-author-link" style="color:inherit;font-weight:700;text-decoration:underline;">Stanyyer Garcia</a>
          </div>
        </div>
      `;
      document.body.appendChild(helpOverlay);

      editorOverlay = document.createElement('div');
      editorOverlay.id = 'ess-tpl-modal';
      editorOverlay.setAttribute('role', 'dialog');
      editorOverlay.setAttribute('aria-label', 'Editor de examen físico');
      editorOverlay.innerHTML = `
        <div id="ess-tpl-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
            <b id="ess-tpl-title" style="font-size:12.5px;text-transform:uppercase;letter-spacing:0.4px;">Examen físico</b>
            <button type="button" class="ess-hud-mini-btn" id="ess-tpl-close" aria-label="Cerrar">×</button>
          </div>
          <div class="ess-tpl-toolbar">
            <select id="ess-tpl-svc-switch" aria-label="Especialidad">
              ${SERVICE_IDS.map(id => `<option value="${id}">${DEFAULT_TEMPLATES[id].label}</option>`).join('')}
            </select>
            <div class="ess-mode-seg" role="group" aria-label="Versión">
              <button type="button" class="ess-tpl-mode-btn" data-tpl-mode="resumido">Emergencia</button>
              <button type="button" class="ess-tpl-mode-btn" data-tpl-mode="completo">Hospitalización</button>
            </div>
          </div>
          <label for="ess-tpl-exfis">Texto de la plantilla</label>
          <textarea id="ess-tpl-exfis"></textarea>
          <div class="ess-tpl-actions">
            <button type="button" class="ess-hud-mini-btn" id="ess-tpl-reset">Restaurar original</button>
            <div style="display:flex;gap:6px;">
              <button type="button" class="ess-hud-mini-btn" id="ess-tpl-cancel">Cancelar</button>
              <button type="button" class="ess-svc-btn is-active" id="ess-tpl-save">Guardar</button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(editorOverlay);

      launcher.addEventListener('mousedown', e => e.preventDefault());
      launcher.addEventListener('click', () => {
        if (!activeTextarea || !document.contains(activeTextarea)) {
          activeTextarea = [...document.querySelectorAll('textarea')].find(ta => !isExtensionTextarea(ta) && ta.offsetParent !== null) || null;
        }
        if (activeTextarea) activeTextarea.focus();
        openHUD(true);
      });

      document.getElementById('ess-btn-close-hud').addEventListener('mousedown', e => e.preventDefault());
      document.getElementById('ess-btn-close-hud').addEventListener('click', closeHUD);

      const svcSelect = hud.querySelector('#ess-svc-select');
      if (svcSelect) {
        svcSelect.addEventListener('change', () => {
          const svc = svcSelect.value;
          if (!SERVICE_IDS.includes(svc)) return;
          currentService = svc;
          saveStateToStorage();
          refreshServiceUI();
        });
      }

      hud.querySelectorAll('.ess-mode-btn').forEach(btn => {
        btn.addEventListener('mousedown', e => e.preventDefault());
        btn.addEventListener('click', () => {
          currentExamMode = btn.dataset.mode === 'completo' ? 'completo' : 'resumido';
          saveStateToStorage();
          refreshServiceUI();
        });
      });

      const essAuthorLink = document.getElementById('ess-author-link');
      if (essAuthorLink) {
        essAuthorLink.addEventListener('click', e => {
          e.preventDefault();
          helpOverlay.style.display = 'none';
          if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
            chrome.runtime.sendMessage({ type: 'SGSS_OPEN_MANUAL', section: 'about-me' });
          } else {
            window.open('https://stanyyer.github.io/essi-tools/manual.html#about-me', '_blank', 'noopener,noreferrer');
          }
        });
      }

      document.getElementById('ess-btn-help-hud').addEventListener('mousedown', e => e.preventDefault());
      document.getElementById('ess-btn-help-hud').addEventListener('click', () => {
        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
          chrome.runtime.sendMessage({ type: 'SGSS_OPEN_MANUAL', section: 'editor-texto' }, (res) => {
            if (chrome.runtime.lastError || !res || !res.ok) {
              closeHUD();
              helpOverlay.style.display = 'flex';
            } else {
              closeHUD();
            }
          });
          return;
        }
        closeHUD();
        helpOverlay.style.display = 'flex';
      });
      document.getElementById('ess-btn-manage-snip').addEventListener('mousedown', e => e.preventDefault());
      document.getElementById('ess-btn-manage-snip').addEventListener('click', () => openSnippetManager());
      document.getElementById('ess-snip-close').addEventListener('click', closeSnippetManager);
      document.getElementById('ess-snip-cancel').addEventListener('click', closeSnippetManager);
      document.getElementById('ess-snip-new').addEventListener('click', resetSnippetForm);
      document.getElementById('ess-snip-save').addEventListener('click', saveSnippetFromForm);
      snipOverlay.addEventListener('click', e => {
        if (e.target === snipOverlay) closeSnippetManager();
      });
      document.getElementById('ess-help-close').addEventListener('click', () => {
        helpOverlay.style.display = 'none';
        if (activeTextarea) activeTextarea.focus();
      });
      helpOverlay.addEventListener('click', e => {
        if (e.target === helpOverlay) {
          helpOverlay.style.display = 'none';
          if (activeTextarea) activeTextarea.focus();
        }
      });

      hud.querySelectorAll('.ess-hud-item').forEach(btn => {
        btn.addEventListener('mousedown', e => e.preventDefault());
        btn.addEventListener('click', () => executeAction(btn.dataset.action));
      });

      document.getElementById('ess-btn-edit-tpl').addEventListener('mousedown', e => e.preventDefault());
      document.getElementById('ess-btn-edit-tpl').addEventListener('click', openTemplateEditor);

      document.getElementById('ess-tpl-close').addEventListener('click', closeTemplateEditor);
      document.getElementById('ess-tpl-cancel').addEventListener('click', closeTemplateEditor);
      editorOverlay.addEventListener('click', e => {
        if (e.target === editorOverlay) closeTemplateEditor();
      });

      let draftTemplates = null;

      function getDraftExamText(serviceId, mode) {
        const def = DEFAULT_TEMPLATES[serviceId] || DEFAULT_TEMPLATES.emergencia;
        const src = draftTemplates || customTemplates;
        const ov = (src && src[serviceId]) || {};
        const safeMode = mode === 'completo' ? 'completo' : 'resumido';
        if (typeof ov[safeMode] === 'string' && ov[safeMode].trim()) return ov[safeMode];
        if (safeMode === 'resumido' && typeof ov.exfis === 'string' && ov.exfis.trim()) return ov.exfis;
        return def[safeMode] || def.resumido;
      }

      function flushCurrentEditorDraft() {
        if (!draftTemplates) draftTemplates = JSON.parse(JSON.stringify(customTemplates || {}));
        const prevDef = DEFAULT_TEMPLATES[editingService] || DEFAULT_TEMPLATES.emergencia;
        const draft = document.getElementById('ess-tpl-exfis').value.replace(/\r\n/g, '\n').trim();
        const orig = (prevDef[editingMode] || '').trim();
        const existing = (draftTemplates[editingService] && typeof draftTemplates[editingService] === 'object')
          ? { ...draftTemplates[editingService] }
          : {};
        if (draft && draft !== orig) {
          existing[editingMode] = draft;
          draftTemplates[editingService] = existing;
        } else if (existing[editingMode] && draft === orig) {
          delete existing[editingMode];
          if (Object.keys(existing).length) draftTemplates[editingService] = existing;
          else delete draftTemplates[editingService];
        }
      }

      function renderEditorFields() {
        const def = DEFAULT_TEMPLATES[editingService] || DEFAULT_TEMPLATES.emergencia;
        document.getElementById('ess-tpl-title').textContent = `EXAMEN FÍSICO · ${def.label}`;
        const sw = document.getElementById('ess-tpl-svc-switch');
        if (sw && sw.value !== editingService) sw.value = editingService;
        editorOverlay.querySelectorAll('.ess-tpl-mode-btn').forEach(b => {
          b.classList.toggle('is-active', b.dataset.tplMode === editingMode);
        });
        document.getElementById('ess-tpl-exfis').value = getDraftExamText(editingService, editingMode);
      }

      const tplSwitcher = document.getElementById('ess-tpl-svc-switch');
      if (tplSwitcher) {
        tplSwitcher.addEventListener('change', () => {
          flushCurrentEditorDraft();
          editingService = SERVICE_IDS.includes(tplSwitcher.value) ? tplSwitcher.value : editingService;
          renderEditorFields();
        });
      }

      editorOverlay.querySelectorAll('.ess-tpl-mode-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          flushCurrentEditorDraft();
          editingMode = btn.dataset.tplMode === 'completo' ? 'completo' : 'resumido';
          renderEditorFields();
        });
      });

      document.getElementById('ess-tpl-reset').addEventListener('click', () => {
        if (!draftTemplates) draftTemplates = JSON.parse(JSON.stringify(customTemplates || {}));
        if (draftTemplates[editingService] && typeof draftTemplates[editingService] === 'object') {
          delete draftTemplates[editingService][editingMode];
          if (editingMode === 'resumido') delete draftTemplates[editingService].exfis;
          if (!Object.keys(draftTemplates[editingService]).length) delete draftTemplates[editingService];
        }
        renderEditorFields();
      });

      document.getElementById('ess-tpl-save').addEventListener('click', () => {
        flushCurrentEditorDraft();
        if (draftTemplates) {
          customTemplates = draftTemplates;
          draftTemplates = null;
        }
        currentService = editingService;
        currentExamMode = editingMode;
        saveStateToStorage();
        refreshServiceUI();
        closeTemplateEditor();
      });

      editorOverlay._resetDraft = () => {
        draftTemplates = JSON.parse(JSON.stringify(customTemplates || {}));
        renderEditorFields();
      };
      editorOverlay._discardDraft = () => { draftTemplates = null; };

      refreshServiceUI();
      renderSnippetsUI();
    }

    function insertSnippet(snip) {
      if (!snip || !snip.text) return;
      if (!activeTextarea || !document.contains(activeTextarea)) {
        activeTextarea = [...document.querySelectorAll('textarea')].find(ta => !isExtensionTextarea(ta) && ta.offsetParent !== null) || null;
      }
      const ta = getTargetTextarea();
      if (!ta) return;
      safeInsertText(ta, snip.text, ta.selectionStart, ta.selectionEnd);
    }

    function renderSnippetsUI() {
      if (!hud) return;
      const listEl = hud.querySelector('#ess-snip-list');
      if (!listEl) return;
      if (!customSnippets.length) {
        listEl.innerHTML = '<button type="button" class="ess-snip-empty" id="ess-snip-add-first">+ Programar texto rápido</button>';
        const btn = listEl.querySelector('#ess-snip-add-first');
        if (btn) {
          btn.addEventListener('mousedown', e => e.preventDefault());
          btn.addEventListener('click', () => openSnippetManager());
        }
        return;
      }
      listEl.innerHTML = customSnippets.map((s, idx) => {
        const badge = idx < 9 ? `Alt+Shift+${idx + 1}` : (s.trigger ? `;${s.trigger}` : '—');
        const trig = s.trigger ? `<span class="ess-snip-trig">;${escapeHtmlHud(s.trigger)}</span>` : '';
        return `
          <button type="button" class="ess-hud-item ess-snip-item" data-snip-idx="${idx}" title="${escapeHtmlHud(s.text.slice(0, 120))}">
            <span class="ess-hud-label"><span class="ess-hud-icon">${idx + 1}</span> ${escapeHtmlHud(s.title)}${trig}</span>
            <span class="ess-hud-badge">${escapeHtmlHud(badge)}</span>
          </button>
        `;
      }).join('');
      listEl.querySelectorAll('.ess-snip-item').forEach(btn => {
        btn.addEventListener('mousedown', e => e.preventDefault());
        btn.addEventListener('click', () => {
          const snip = customSnippets[Number(btn.dataset.snipIdx)];
          if (snip) insertSnippet(snip);
          closeHUD();
        });
      });
    }

    function resetSnippetForm() {
      editingSnippetId = null;
      const t = document.getElementById('ess-snip-title-inp');
      const tr = document.getElementById('ess-snip-trig-inp');
      const tx = document.getElementById('ess-snip-text-inp');
      const er = document.getElementById('ess-snip-err');
      const sv = document.getElementById('ess-snip-save');
      if (t) t.value = '';
      if (tr) tr.value = '';
      if (tx) tx.value = '';
      if (er) er.textContent = '';
      if (sv) sv.textContent = 'Guardar texto';
    }

    function renderSnippetManagerList() {
      const box = document.getElementById('ess-snip-mgr-list');
      if (!box) return;
      if (!customSnippets.length) {
        box.innerHTML = '<div class="ess-snip-hint" style="padding:8px;text-align:center;border:1px dashed rgba(148,163,184,0.45);border-radius:7px;">Aún no tienes textos programados. Crea el primero abajo.</div>';
        return;
      }
      box.innerHTML = customSnippets.map((s, idx) => {
        const slot = idx < 9 ? `Alt+Shift+${idx + 1}` : 'Sin atajo numérico';
        const trig = s.trigger ? ` · ;${escapeHtmlHud(s.trigger)} + Tab` : '';
        return `
          <div class="ess-snip-mgr-row">
            <div class="ess-snip-mgr-meta">
              <div class="ess-snip-mgr-title">${escapeHtmlHud(s.title)}</div>
              <div class="ess-snip-mgr-sub">${escapeHtmlHud(slot)}${trig}</div>
            </div>
            <div class="ess-snip-mgr-btns">
              <button type="button" class="ess-hud-mini-btn" data-sn-act="up" data-sn-idx="${idx}" ${idx === 0 ? 'disabled' : ''} title="Subir">↑</button>
              <button type="button" class="ess-hud-mini-btn" data-sn-act="dn" data-sn-idx="${idx}" ${idx === customSnippets.length - 1 ? 'disabled' : ''} title="Bajar">↓</button>
              <button type="button" class="ess-hud-mini-btn" data-sn-act="edit" data-sn-idx="${idx}" title="Editar">Editar</button>
              <button type="button" class="ess-hud-mini-btn" data-sn-act="del" data-sn-idx="${idx}" title="Eliminar" style="color:#b91c1c;">×</button>
            </div>
          </div>
        `;
      }).join('');
      box.querySelectorAll('[data-sn-act]').forEach(btn => {
        btn.addEventListener('click', () => {
          const act = btn.dataset.snAct;
          const idx = Number(btn.dataset.snIdx);
          const item = customSnippets[idx];
          if (!item) return;
          if (act === 'up' && idx > 0) {
            [customSnippets[idx - 1], customSnippets[idx]] = [customSnippets[idx], customSnippets[idx - 1]];
            saveStateToStorage();
            renderSnippetManagerList();
            renderSnippetsUI();
          } else if (act === 'dn' && idx < customSnippets.length - 1) {
            [customSnippets[idx + 1], customSnippets[idx]] = [customSnippets[idx], customSnippets[idx + 1]];
            saveStateToStorage();
            renderSnippetManagerList();
            renderSnippetsUI();
          } else if (act === 'edit') {
            editingSnippetId = item.id;
            document.getElementById('ess-snip-title-inp').value = item.title;
            document.getElementById('ess-snip-trig-inp').value = item.trigger;
            document.getElementById('ess-snip-text-inp').value = item.text;
            document.getElementById('ess-snip-err').textContent = '';
            document.getElementById('ess-snip-save').textContent = 'Actualizar texto';
            document.getElementById('ess-snip-title-inp').focus();
          } else if (act === 'del') {
            customSnippets = customSnippets.filter(x => x.id !== item.id);
            if (editingSnippetId === item.id) resetSnippetForm();
            saveStateToStorage();
            renderSnippetManagerList();
            renderSnippetsUI();
          }
        });
      });
    }

    function saveSnippetFromForm() {
      const titleEl = document.getElementById('ess-snip-title-inp');
      const trigEl = document.getElementById('ess-snip-trig-inp');
      const textEl = document.getElementById('ess-snip-text-inp');
      const errEl = document.getElementById('ess-snip-err');
      const title = String(titleEl.value || '').trim().slice(0, 48);
      const trigger = normalizeSnippetTrigger(trigEl.value || '');
      const text = String(textEl.value || '').replace(/\r\n/g, '\n');

      if (!title) { errEl.textContent = 'Escribe un nombre corto para el texto.'; titleEl.focus(); return; }
      if (!text.trim()) { errEl.textContent = 'Escribe el contenido que deseas insertar.'; textEl.focus(); return; }
      if (trigger && customSnippets.some(s => s.trigger === trigger && s.id !== editingSnippetId)) {
        errEl.textContent = `La abreviatura ;${trigger} ya está en uso.`;
        trigEl.focus();
        return;
      }

      if (editingSnippetId) {
        const idx = customSnippets.findIndex(s => s.id === editingSnippetId);
        if (idx >= 0) customSnippets[idx] = { id: editingSnippetId, title, trigger, text };
      } else {
        if (customSnippets.length >= 40) { errEl.textContent = 'Límite de 40 textos rápidos alcanzado.'; return; }
        customSnippets.push({ id: 'sn_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), title, trigger, text });
      }
      saveStateToStorage();
      resetSnippetForm();
      renderSnippetManagerList();
      renderSnippetsUI();
    }

    function openSnippetManager() {
      ensureDomMounted();
      resetSnippetForm();
      renderSnippetManagerList();
      if (hud) hud.style.display = 'none';
      if (launcher) launcher.style.display = 'none';
      snipOverlay.style.display = 'flex';
    }

    function closeSnippetManager() {
      if (snipOverlay) snipOverlay.style.display = 'none';
      if (launcher && hudEnabled && isClinicalNotesPage()) launcher.style.display = 'inline-flex';
      if (activeTextarea && document.contains(activeTextarea)) activeTextarea.focus();
    }

    function openTemplateEditor() {
      ensureDomMounted();
      editingService = currentService;
      editingMode = currentExamMode;
      if (editorOverlay && typeof editorOverlay._resetDraft === 'function') {
        editorOverlay._resetDraft();
      }
      if (launcher) launcher.style.display = 'none';
      hud.style.display = 'none';
      editorOverlay.style.display = 'flex';
    }

    function closeTemplateEditor() {
      if (editorOverlay && typeof editorOverlay._discardDraft === 'function') {
        editorOverlay._discardDraft();
      }
      if (editorOverlay) editorOverlay.style.display = 'none';
      if (launcher && hudEnabled && isClinicalNotesPage() && hasAnyClinicalTextarea()) {
        launcher.style.display = 'inline-flex';
      }
      if (activeTextarea && document.contains(activeTextarea)) activeTextarea.focus();
    }

    // --- Sincronización y Undo Stack ---
    function triggerGX(ta) {
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      ta.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function getTargetTextarea() {
      const el = document.activeElement;
      if (el && el.tagName === 'TEXTAREA' && !isExtensionTextarea(el)) activeTextarea = el;
      if (activeTextarea && !document.contains(activeTextarea)) activeTextarea = null;
      return activeTextarea;
    }

    function updateCharCounter() {
      const ta = getTargetTextarea();
      const badge = document.getElementById('ess-char-counter');
      if (!ta || !badge) return;
      const max = parseInt(ta.getAttribute('maxlength'), 10) || DEFAULT_MAX_CHARS;
      const current = (ta.value || '').length;
      badge.textContent = `${current} / ${max}`;
      badge.classList.remove('warn', 'danger');
      if (current / max >= 0.95) badge.classList.add('danger');
      else if (current / max >= 0.85) badge.classList.add('warn');
    }

    function safeInsertText(ta, newText, start, end) {
      if (!ta || ta.readOnly || ta.disabled || !document.contains(ta)) return;
      const v = ta.value || '';
      const s = Math.max(0, Math.min(start, v.length));
      const e = Math.max(s, Math.min(end, v.length));
      let textToInsert = String(newText ?? '');
      const maxAttr = parseInt(ta.getAttribute('maxlength'), 10);
      if (Number.isFinite(maxAttr) && maxAttr > 0) {
        const remaining = Math.max(0, maxAttr - (v.length - (e - s)));
        if (textToInsert.length > remaining) {
          textToInsert = textToInsert.slice(0, remaining);
        }
      }
      ta.focus();
      ta.setSelectionRange(s, e);
      const ok = document.execCommand('insertText', false, textToInsert);
      if (!ok) {
        ta.value = v.slice(0, s) + textToInsert + v.slice(e);
        ta.setSelectionRange(s, s + textToInsert.length);
      }
      triggerGX(ta);
      updateCharCounter();
      if (ghostOverlay && inspectedTextarea === ta) renderGhostContent();
    }

    function applyFormatting(formatterFn) {
      const ta = getTargetTextarea();
      if (!ta) return;
      let start = ta.selectionStart;
      let end = ta.selectionEnd;
      const text = (ta.value || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
      let isFull = false;
      if (start === end) {
        start = 0; end = text.length; isFull = true;
      }
      const sel = text.substring(start, end);
      const transformed = formatterFn(sel);
      safeInsertText(ta, transformed, start, end);
      if (!isFull) ta.setSelectionRange(start, start + transformed.length);
    }

    // --- Inteligencia 1: Toggles de Viñetas ---
    const toggleNumbered = txt => {
      const lines = txt.split('\n');
      const nonEmpty = lines.filter(l => l.trim().length > 0);
      const isAllNumbered = nonEmpty.length > 0 && nonEmpty.every(l => /^\s*\d+[\.\-\)]\s+/.test(l));
      if (isAllNumbered) {
        return lines.map(l => l.replace(/^\s*(?:\d+[\.\-\)]|-|\*)\s*/, '')).join('\n');
      }
      let count = 1;
      return lines.map(l => {
        const c = l.replace(/^\s*(?:\d+[\.\-\)]|-|\*)\s*/, '');
        return c.trim().length > 0 ? `${count++}. ${c}` : l;
      }).join('\n');
    };

    const toggleDash = txt => {
      const lines = txt.split('\n');
      const nonEmpty = lines.filter(l => l.trim().length > 0);
      const isAllDashed = nonEmpty.length > 0 && nonEmpty.every(l => /^\s*-\s+/.test(l));
      if (isAllDashed) {
        return lines.map(l => l.replace(/^\s*(?:\d+[\.\-\)]|-|\*)\s*/, '')).join('\n');
      }
      return lines.map(l => {
        const c = l.replace(/^\s*(?:\d+[\.\-\)]|-|\*)\s*/, '');
        return c.trim().length > 0 ? `- ${c}` : l;
      }).join('\n');
    };

    // --- Inteligencia 2: Rotador Cíclico de Mayúsculas ---
    const toSentenceCase = txt => {
      return txt.toLowerCase().replace(/(^\s*|[.!?]\s+|\n\s*)([a-záéíóúñ])/g, (m, p1, p2) => p1 + p2.toUpperCase());
    };
    const cycleCase = txt => {
      if (txt === txt.toUpperCase()) return toSentenceCase(txt);
      if (txt === toSentenceCase(txt)) return txt.toLowerCase();
      return txt.toUpperCase();
    };

    const cleanLines = txt => txt.split('\n')
      .map(l => l.trimEnd())
      .filter((l, idx, arr) => !(l.trim() === '' && arr[idx - 1]?.trim() === ''))
      .join('\n');

    const insertSOAP = () => {
      const ta = getTargetTextarea();
      if (!ta) return;
      const pfx = (ta.selectionStart > 0 && (ta.value || '')[ta.selectionStart - 1] !== '\n') ? '\n' : '';
      safeInsertText(ta, pfx + FIXED_SOAP, ta.selectionStart, ta.selectionEnd);
    };

    const insertExFisico = () => {
      const ta = getTargetTextarea();
      if (!ta) return;
      const body = getActiveExamText(currentService, currentExamMode);
      const pfx = (ta.selectionStart > 0 && (ta.value || '')[ta.selectionStart - 1] !== '\n') ? '\n' : '';
      safeInsertText(ta, pfx + body, ta.selectionStart, ta.selectionEnd);
    };

    // --- Inteligencia 3: Limpieza Automática al Pegar (Ctrl + V) ---
    document.addEventListener('paste', e => {
      if (!hudEnabled || !isClinicalNotesPage()) return;
      const ta = document.activeElement;
      if (ta && ta.tagName === 'TEXTAREA' && !ta.readOnly && !ta.disabled && !isExtensionTextarea(ta)) {
        const pasteData = (e.clipboardData || window.clipboardData).getData('text');
        if (pasteData) {
          const normalized = pasteData.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
          const cleaned = normalized
            .split('\n').map(l => l.trimEnd())
            .filter((l, idx, arr) => !(l.trim() === '' && arr[idx - 1]?.trim() === ''))
            .join('\n');
          if (cleaned !== normalized) {
            e.preventDefault();
            safeInsertText(ta, cleaned, ta.selectionStart, ta.selectionEnd);
          }
        }
      }
    });

    // --- Visor Live (Mostrar Todo ¶) ---
    function syncGhostPosition() {
      if (!ghostOverlay || !inspectedTextarea) return;
      const ta = inspectedTextarea;
      const rect = ta.getBoundingClientRect();
      const comp = window.getComputedStyle(ta);
      ghostOverlay.style.top = `${rect.top + window.scrollY}px`;
      ghostOverlay.style.left = `${rect.left + window.scrollX}px`;
      ghostOverlay.style.width = `${rect.width}px`;
      ghostOverlay.style.height = `${rect.height}px`;
      ghostOverlay.style.paddingTop = comp.paddingTop;
      ghostOverlay.style.paddingRight = comp.paddingRight;
      ghostOverlay.style.paddingBottom = comp.paddingBottom;
      ghostOverlay.style.paddingLeft = comp.paddingLeft;
      ghostOverlay.style.borderStyle = 'solid';
      ghostOverlay.style.borderColor = 'transparent';
      ghostOverlay.style.borderTopWidth = comp.borderTopWidth;
      ghostOverlay.style.borderRightWidth = comp.borderRightWidth;
      ghostOverlay.style.borderBottomWidth = comp.borderBottomWidth;
      ghostOverlay.style.borderLeftWidth = comp.borderLeftWidth;
      ghostOverlay.style.fontSize = comp.fontSize;
      ghostOverlay.style.lineHeight = comp.lineHeight;
      ghostOverlay.style.letterSpacing = comp.letterSpacing;
      ghostOverlay.scrollTop = ta.scrollTop;
      ghostOverlay.scrollLeft = ta.scrollLeft;
    }

    function renderGhostContent() {
      if (!ghostOverlay || !inspectedTextarea) return;
      const raw = (inspectedTextarea.value || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      ghostOverlay.innerHTML = raw
        .replace(/ /g, '<span class="ess-sym-space">·</span>')
        .replace(/\n/g, '<span class="ess-sym-pilcrow">¶</span>\n') + '<span class="ess-sym-pilcrow">¶</span>';
      ghostOverlay.scrollTop = inspectedTextarea.scrollTop;
    }

    function toggleGhostOverlay() {
      const ta = getTargetTextarea();
      if (!ta) return;
      if (ghostOverlay && inspectedTextarea === ta) { removeGhostOverlay(); return; }
      removeGhostOverlay();
      inspectedTextarea = ta;
      ta.classList.add('ess-textarea-live-mode');
      ghostOverlay = document.createElement('div');
      ghostOverlay.id = 'ess-ghost-overlay';
      document.body.appendChild(ghostOverlay);
      syncGhostPosition();
      renderGhostContent();
      if (window.ResizeObserver) {
        resizeObserver = new ResizeObserver(() => syncGhostPosition());
        resizeObserver.observe(ta);
      }
      document.getElementById('ess-btn-view')?.classList.add('is-active');
      ta.focus();
    }

    function removeGhostOverlay() {
      if (resizeObserver) { resizeObserver.disconnect(); resizeObserver = null; }
      if (inspectedTextarea) { inspectedTextarea.classList.remove('ess-textarea-live-mode'); inspectedTextarea = null; }
      if (ghostOverlay) { ghostOverlay.remove(); ghostOverlay = null; }
      document.getElementById('ess-btn-view')?.classList.remove('is-active');
    }

    document.addEventListener('input', e => {
      if (!hudEnabled) return;
      if (e.target && e.target.tagName === 'TEXTAREA' && !isExtensionTextarea(e.target)) {
        updateCharCounter();
        if (ghostOverlay && e.target === inspectedTextarea) renderGhostContent();
      }
    }, true);
    document.addEventListener('scroll', e => {
      if (!ghostOverlay || !inspectedTextarea) return;
      if (e.target === inspectedTextarea || e.target === document || (e.target && e.target.contains && e.target.contains(inspectedTextarea))) {
        syncGhostPosition();
      }
    }, true);
    window.addEventListener('resize', () => { if (ghostOverlay) syncGhostPosition(); });

    function openHUD(forceFromClick = false) {
      if (!hudEnabled) return;
      if (!forceFromClick && !document.hasFocus()) return;
      ensureDomMounted();
      updateCharCounter();
      refreshServiceUI();
      renderSnippetsUI();
      if (launcher) launcher.style.display = 'none';
      hud.style.display = 'flex';
    }

    function closeHUD() {
      if (hud) hud.style.display = 'none';
      if (launcher && hudEnabled && isClinicalNotesPage() && hasAnyClinicalTextarea()) {
        launcher.style.display = 'inline-flex';
      }
      if (activeTextarea && document.contains(activeTextarea)) activeTextarea.focus();
    }

    function executeAction(act) {
      switch (act) {
        case 'num': applyFormatting(toggleNumbered); break;
        case 'dash': applyFormatting(toggleDash); break;
        case 'cycle': applyFormatting(cycleCase); break;
        case 'clean': applyFormatting(cleanLines); break;
        case 'soap': insertSOAP(); break;
        case 'exfis': insertExFisico(); break;
        case 'view': toggleGhostOverlay(); break;
      }
      closeHUD();
    }

    document.addEventListener('focusin', e => {
      if (!hudEnabled || !isClinicalNotesPage()) return;
      if (e.target && e.target.tagName === 'TEXTAREA' && !isExtensionTextarea(e.target)) {
        activeTextarea = e.target;
        ensureDomMounted();
        updateCharCounter();
        if (inspectedTextarea && inspectedTextarea !== e.target) removeGhostOverlay();
      }
    });

    // --- Gestión Central de Teclado ---
    document.addEventListener('keydown', e => {
      if (!hudEnabled || !document.hasFocus()) return;
      if (helpOverlay && helpOverlay.style.display === 'flex') {
        if (e.key === 'Escape') { e.preventDefault(); helpOverlay.style.display = 'none'; if (launcher && hudEnabled) launcher.style.display = 'inline-flex'; if (activeTextarea && document.contains(activeTextarea)) activeTextarea.focus(); }
        return;
      }
      if (snipOverlay && snipOverlay.style.display === 'flex') {
        if (e.key === 'Escape') { e.preventDefault(); closeSnippetManager(); }
        return;
      }
      if (editorOverlay && editorOverlay.style.display === 'flex') {
        if (e.key === 'Escape') { e.preventDefault(); closeTemplateEditor(); }
        return;
      }
      if (!isClinicalNotesPage()) return;

      const isHudOpen = Boolean(hud && hud.style.display === 'flex');
      const ae = document.activeElement;
      const inTextarea = Boolean(ae && ae.tagName === 'TEXTAREA' && !isExtensionTextarea(ae));
      const inFormControl = Boolean(ae && (ae.tagName === 'TEXTAREA' || ae.tagName === 'INPUT' || ae.tagName === 'SELECT' || ae.isContentEditable));

      // Abrir/Cerrar HUD (Ctrl + Espacio)
      if (e.ctrlKey && e.code === 'Space') {
        if (inTextarea) activeTextarea = ae;
        if (!activeTextarea || !document.contains(activeTextarea)) {
          activeTextarea = [...document.querySelectorAll('textarea')].find(ta => !isExtensionTextarea(ta) && ta.offsetParent !== null) || null;
        }
        if (activeTextarea) {
          e.preventDefault();
          e.stopPropagation();
          if (isHudOpen) closeHUD();
          else openHUD(false);
        }
        return;
      }

      // Atajos de Snippets (Alt + Shift + 1..9)
      if (e.altKey && e.shiftKey && !e.ctrlKey && (inTextarea || isHudOpen)) {
        const m = /^Digit([1-9])$/.exec(e.code || '');
        if (m) {
          const snip = customSnippets[parseInt(m[1], 10) - 1];
          if (snip) {
            e.preventDefault();
            e.stopPropagation();
            if (inTextarea) activeTextarea = ae;
            ensureDomMounted();
            insertSnippet(snip);
            if (isHudOpen) closeHUD();
            return;
          }
        }
      }

      // Expansor de Snippets (;abreviatura + Tab)
      if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey && inTextarea && customSnippets.length) {
        const ta = ae;
        if (!ta.readOnly && !ta.disabled && ta.selectionStart === ta.selectionEnd) {
          const cur = ta.selectionStart;
          const before = (ta.value || '').slice(0, cur);
          const match = /(?:^|[\s\n])(;([a-z0-9_-]{1,24}))$/i.exec(before);
          if (match) {
            const token = match[1];
            const trig = match[2].toLowerCase();
            const snip = customSnippets.find(s => s.trigger === trig);
            if (snip) {
              e.preventDefault();
              e.stopPropagation();
              activeTextarea = ta;
              safeInsertText(ta, snip.text, cur - token.length, cur);
              return;
            }
          }
        }
      }

      const altMap = { '1': 'num', '-': 'dash', '_': 'dash', 'u': 'cycle', 'l': 'clean', 's': 'soap', 'x': 'exfis', 'p': 'view' };

      // Atajos Directos (Alt + Tecla, sin Shift para no chocar con Alt+Shift+1..9)
      if (e.altKey && !e.shiftKey && !e.ctrlKey && (inTextarea || isHudOpen)) {
        const k = e.key.toLowerCase();
        if (altMap[k] || e.code === 'Minus' || e.code === 'NumpadSubtract') {
          e.preventDefault();
          e.stopPropagation();
          ensureDomMounted();
          const action = (e.code === 'Minus' || e.code === 'NumpadSubtract') ? 'dash' : altMap[k];
          executeAction(action);
          return;
        }
      }

      if (e.key === 'Escape' && isHudOpen) {
        e.preventDefault();
        closeHUD();
        return;
      }

      // Atajos de tecla simple en HUD solo si el foco NO está en un campo editable o <select>
      if (isHudOpen && !e.ctrlKey && !e.altKey && !inFormControl) {
        const k = e.key.toLowerCase();
        const hudMap = { ...altMap, 'e': 'exfis' };
        if (hudMap[k] || e.code === 'Minus' || e.code === 'NumpadSubtract') {
          e.preventDefault();
          e.stopPropagation();
          const action = (e.code === 'Minus' || e.code === 'NumpadSubtract') ? 'dash' : hudMap[k];
          executeAction(action);
          return;
        }
      }

      // --- Inteligencia 4: Lógica Avanzada del Enter ---
      if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.altKey && inTextarea) {
        const ta = ae;
        if (ta.readOnly || ta.disabled) return;
        const cur = ta.selectionStart;
        const selEnd = ta.selectionEnd;
        const val = ta.value || '';
        const lineStart = val.lastIndexOf('\n', cur - 1) + 1;
        const line = val.substring(lineStart, cur);

        if (/^(\s*)(?:(\d+)\.|-|\*)\s+$/.test(line)) {
          e.preventDefault();
          safeInsertText(ta, '', lineStart, selEnd);
          return;
        }

        // Requiere espacio tras '-' o '*' para no interceptar números negativos (-5) ni separadores (---)
        const listMatch = line.match(/^(\s*)(?:(\d+)\.|-|\*)\s+(.+)$/);
        if (listMatch) {
          e.preventDefault();
          const indent = listMatch[1];
          const num = listMatch[2];
          const nextPrefix = num ? `${parseInt(num, 10) + 1}. ` : '- ';
          safeInsertText(ta, `\n${indent}${nextPrefix}`, cur, selEnd);
        }
      }
    }, true);

    document.addEventListener('mousedown', e => {
      if (hud && hud.style.display === 'flex' && !hud.contains(e.target)) {
        closeHUD();
      }
    });

    loadLocalState();
    syncFromChromeStorage();

    // Montar DOM solo en pantallas clínicas con textareas reales
    if (isClinicalNotesPage() && hasAnyClinicalTextarea()) {
      ensureDomMounted();
    }
  }

  let hudBooted = false;
  const bootHudOnce = () => {
    if (hudBooted) return;
    hudBooted = true;
    __initHud();
  };

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(['mod_hud'], (res) => {
      if (res && res.mod_hud === false) return;
      bootHudOnce();
    });
    if (chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes.mod_hud && changes.mod_hud.newValue !== false) {
          bootHudOnce();
        }
      });
    }
  } else {
    bootHudOnce();
  }
})();
