// ESSI Tools — HUD de Formato Clínico (v9.1)
// - Listas numeradas/guion, rotación de mayúsculas (Alt+U), escape doble Enter, limpieza al pegar, contador VARCHAR y visor ¶
// - Plantillas SOAP y Examen Físico editables por servicio (Emergencia, Pediatría, Neonatología) con memoria por estación
// - Persistencia en chrome.storage.local (respaldo JSON en Popup) y temas compartidos (Claro, Oscuro, Teal, Win95)
// - Montaje bajo demanda: no agrega nodos en pantallas sin campos de texto clínicos (ej. hbusatentopico)

(function () {
  'use strict';

  function __initHud() {
    if (window.__essiHudInstalled) return;
    window.__essiHudInstalled = true;

    const DEFAULT_MAX_CHARS = 2500;
    const LS_SERVICE = 'ess_hud_service_v9';
    const LS_SEX = 'ess_hud_sex_v9';
    const LS_STATION_MAP = 'ess_hud_station_map_v9';
    const LS_TEMPLATES = 'ess_hud_custom_templates_v9';
    const SERVICE_IDS = ['emergencia', 'medicina', 'cirugia', 'gineco', 'pediatria', 'neonatologia', 'hospitalizacion'];

    const DEFAULT_TEMPLATES = {
      emergencia: {
        label: 'Emergencia Adulto',
        shortLabel: 'Emerg.',
        soap: '(S) \n(O) \n(A) \n(P) ',
        exfis: [
          '- AREG, AFEBRIL, VENTILANDO ESPONTÁNEAMENTE.',
          '- PIEL: NORMOCRÓMICA, NORMOTÉRMICA, HIDRATADA, LLC < 2 SEG, NO CIANOSIS.',
          '- CUELLO: NO ADENOPATÍAS.',
          '- OROFARINGE: NORMAL.',
          '- AP. CARDIOVASCULAR: RCRR DE BUENA INTENSIDAD, NO SOPLOS.',
          '- AP. RESPIRATORIO: NO TIRAJES, MV PASA BIEN EN ACP, NO RUIDOS AGREGADOS.',
          '- ABD: RHA +, B/D, NO MASAS, NO SIGNOS PERITONEALES.',
          '- G-U: NORMAL.',
          '- SNC: DESPIERTO, ORIENTADO, NO SIGNOS DE FOCALIZACIÓN.'
        ].join('\n')
      },
      medicina: {
        label: 'Medicina Interna',
        shortLabel: 'Med.',
        soap: '(S) \n(O) \n(A) \n(P) ',
        exfis: [
          '- AREG, AREN, AREH, AFEBRIL, VENTILANDO ESPONTÁNEAMENTE.',
          '- PIEL Y MUCOSAS: NORMOCRÓMICAS, HIDRATADAS, LLC < 2 SEG, NO EDEMAS.',
          '- CUELLO: MÓVIL, NO INGURGITACIÓN YUGULAR, NO ADENOPATÍAS.',
          '- AP. CARDIOVASCULAR: RCRR, NO SOPLOS, NO FROTIS, PULSOS PERIFÉRICOS PRESENTES.',
          '- AP. RESPIRATORIO: MV PASA BIEN EN ACP, NO ESTERTORES NI SIBILANTES.',
          '- ABD: RHA +, BLANDO, DEPRESIBLE, NO DOLOROSO, NO VISCEROMEGALIAS.',
          '- G-U: NORMAL.',
          '- SNC: LOTEP, GLASGOW 15, SIN DÉFICIT MOTOR NI SENSITIVO.'
        ].join('\n')
      },
      cirugia: {
        label: 'Cirugía General',
        shortLabel: 'Cirug.',
        soap: '(S) \n(O) \n(A) \n(P) ',
        exfis: [
          '- AREG, AFEBRIL, VENTILANDO ESPONTÁNEAMENTE.',
          '- PIEL: TIBIA, HIDRATADA, LLC < 2 SEG, NO PALIDEZ MARCADA.',
          '- AP. CARDIOVASCULAR: RCRR, NO SOPLOS, BUENA PERFUSIÓN DISTAL.',
          '- AP. RESPIRATORIO: MV PASA BIEN EN ACP, NO RUIDOS AGREGADOS.',
          '- ABD: RHA +, B/D, HERIDA OPERATORIA LIMPIA SIN SIGNOS DE FLOGOSIS, NO SIGNOS PERITONEALES.',
          '- G-U: NORMAL.',
          '- SNC: DESPIERTO, ORIENTADO, NO FOCALIZACIÓN.'
        ].join('\n')
      },
      gineco: {
        label: 'Gineco-Obstetricia',
        shortLabel: 'Gineco',
        soap: '(S) \n(O) \n(A) \n(P) ',
        exfis: [
          '- AREG, AFEBRIL, VENTILANDO ESPONTÁNEAMENTE.',
          '- PIEL Y MUCOSAS: NORMOCRÓMICAS, HIDRATADAS, LLC < 2 SEG.',
          '- MAMAS: SIMÉTRICAS, BLANDAS, NO MASAS NI SECRECIÓN.',
          '- AP. CARDIOVASCULAR: RCRR, NO SOPLOS. AP. RESPIRATORIO: MV PASA BIEN EN ACP.',
          '- ABD: BLANDO, DEPRESIBLE, NO DOLOROSO, NO SIGNOS PERITONEALES.',
          '- G-U / GINECO: PPL (-), PRU (-), GENITALES EXTERNOS NORMALES, NO SANGRADO VAGINAL.',
          '- SNC: DESPIERTA, ORIENTADA, NO FOCALIZACIÓN.'
        ].join('\n')
      },
      pediatria: {
        label: 'Pediatría',
        shortLabel: 'Pediat.',
        soap: '(S) \n(O) \n(A) \n(P) ',
        exfis: [
          '- AREG, AREN, AREH, ACTIVO Y REACTIVO AL EXAMEN, AFEBRIL.',
          '- PIEL Y MUCOSAS: NORMOCRÓMICAS, MUCOSA ORAL HÚMEDA, LLC < 2 SEG, NO EXANTEMAS.',
          '- CABEZA Y ORL: FONTANELA NORMOTENSA (SI APLICA), OROFARINGE NO CONGESTIVA, OTOSCOPIA BILATERAL SIN ALTERACIONES.',
          '- AP. RESPIRATORIO: NO TIRAJES, NO ALETEO NASAL, MV PASA BIEN EN ACP, NO SIBILANTES NI CREPITANTES.',
          '- AP. CARDIOVASCULAR: RCRR, BUEN TONO, NO SOPLOS, PULSOS PERIFÉRICOS SIMÉTRICOS.',
          '- ABD: BLANDO, DEPRESIBLE, NO DOLOROSO, RHA +, NO VISCEROMEGALIAS.',
          '- G-U: GENITALES ACORDE A SEXO Y EDAD, SIN ALTERACIONES.',
          '- SNC: DESPIERTO, CONECTADO CON EL ENTORNO, SIN SIGNOS MENÍNGEOS.'
        ].join('\n')
      },
      neonatologia: {
        label: 'Neonatología',
        shortLabel: 'Neonat.',
        soap: '(S) \n(O) \n(A) \n(P) ',
        exfis: [
          '- RN ACTIVO, REACTIVO, BUEN TONO Y LLANTO VIGOROSO, AFEBRIL.',
          '- PIEL: ROSADA, TIBIA, HIDRATADA, LLC < 2 SEG, ICTERICIA: NO (KRAMER 0).',
          '- CABEZA: FONTANELA ANTERIOR NORMOTENSA, SUTURAS AFRONTADAS, NO CEFALOHEMATOMA.',
          '- AP. RESPIRATORIO: SILVERMAN-ANDERSON 0, MV PASA BIEN EN ACP, NO RUIDOS AGREGADOS.',
          '- AP. CARDIOVASCULAR: RCRR, NO SOPLOS, PULSOS FEMORALES PRESENTES Y SIMÉTRICOS.',
          '- ABD: BLANDO, DEPRESIBLE, RHA +, MUÑÓN UMBILICAL LIMPIO SIN SIGNOS DE ONFALITIS.',
          '- CADERAS: BARLOW Y ORTOLANI NEGATIVOS. GENITALES: ACORDE A SEXO Y EDAD.',
          '- SNC: REFLEJOS PRIMITIVOS PRESENTES (MORO, SUCCIÓN, PRENSIÓN).'
        ].join('\n')
      },
      hospitalizacion: {
        label: 'Hospitalización',
        shortLabel: 'Hosp.',
        soap: '(S) \n(O) \n(A) \n(P) ',
        exfis: [
          '- AREG, AREN, AREH, AFEBRIL, VENTILANDO ESPONTÁNEAMENTE.',
          '- PIEL Y MUCOSAS: NORMOCRÓMICAS, HIDRATADAS, LLC < 2 SEG, NO EDEMAS.',
          '- AP. CARDIOVASCULAR: RCRR, NO SOPLOS.',
          '- AP. RESPIRATORIO: MV PASA BIEN EN ACP, NO RUIDOS AGREGADOS.',
          '- ABD: RHA +, B/D, NO DOLOROSO, NO MASAS.',
          '- G-U: NORMAL.',
          '- EXTREMIDADES: MÓVILES, NO SIGNOS DE TVP.',
          '- SNC: LOTEP, SIN FOCALIZACIÓN.'
        ].join('\n')
      }
    };

    let currentService = 'emergencia';
    let editingService = 'emergencia';
    let currentSex = (localStorage.getItem(LS_SEX) === 'F') ? 'F' : 'M';
    let detectedStationKey = '';
    let customTemplates = {};
    let activeTextarea = null;
    let ghostOverlay = null;
    let inspectedTextarea = null;
    let resizeObserver = null;
    let domMounted = false;
    let hud = null;
    let editorOverlay = null;
    let helpOverlay = null;

    function detectSexFromDOM() {
      const scopes = [
        document.getElementById('MPW0009TABLE3'),
        document.getElementById('TABLE3_MPAGE'),
        document.querySelector('.sim-pac-bar')
      ].filter(Boolean);
      const raw = scopes.map(el => (el.innerText || el.textContent || '')).join(' ')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
      if (/\bFEMENIN[OA]\b|\bSEXO\s*[:\-]?\s*F\b/.test(raw)) return 'F';
      if (/\bMASCULIN[OA]\b|\bSEXO\s*[:\-]?\s*M\b/.test(raw)) return 'M';
      return '';
    }

    function adaptExFisBySex(txt, serviceId, sex) {
      if (!txt || serviceId === 'gineco' || serviceId === 'pediatria' || serviceId === 'neonatologia') return txt;
      if (sex === 'F') {
        const replacement = '- MAMAS: SIMÉTRICAS, NO NODULACIONES.\n- G-U: PPL (-), PRU (-), NO SANGRADO VAGINAL.';
        return /- G-U:.*$/m.test(txt) ? txt.replace(/^- G-U:.*$/m, replacement) : `${txt}\n${replacement}`;
      }
      const replacement = '- G-U: PPL (-), PRU (-), GENITALES EXTERNOS SIN ALTERACIONES.';
      return /- G-U:.*$/m.test(txt) ? txt.replace(/^- G-U:.*$/m, replacement) : `${txt}\n${replacement}`;
    }

    function detectStationFromDOM() {
      // Detectar estación/servicio visible en cabecera SGSS (MPW0009TABLE3, TABLE3_MPAGE o simulador)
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
      if (/\b(GINEC|OBSTET)/.test(raw)) return { stationKey: 'GINECO', defaultService: 'gineco' };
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
      if (el.closest('#ar-panel, #al-panel, #ess-glass-hud, #ess-tpl-modal')) return true;
      return false;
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
    }

    function saveStateToStorage() {
      try {
        localStorage.setItem(LS_SERVICE, currentService);
        if (detectedStationKey) {
          const map = getStationMap();
          map[detectedStationKey] = currentService;
          localStorage.setItem(LS_STATION_MAP, JSON.stringify(map));
        }
        localStorage.setItem(LS_TEMPLATES, JSON.stringify(customTemplates));
      } catch {}
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        try {
          chrome.storage.local.set({
            hud_service: currentService,
            hud_custom_templates: customTemplates
          });
        } catch {}
      }
    }

    function syncFromChromeStorage() {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get(['hud_service', 'hud_custom_templates'], (res) => {
          const data = res || {};
          // Solo usar hud_service global si no se detectó una estación específica en pantalla
          if (!detectedStationKey && data.hud_service && SERVICE_IDS.includes(data.hud_service)) {
            currentService = data.hud_service;
            try { localStorage.setItem(LS_SERVICE, currentService); } catch {}
          }
          if (data.hud_custom_templates && typeof data.hud_custom_templates === 'object' && !Array.isArray(data.hud_custom_templates)) {
            customTemplates = data.hud_custom_templates;
            try { localStorage.setItem(LS_TEMPLATES, JSON.stringify(customTemplates)); } catch {}
          }
          refreshServiceUI();
        });

        if (chrome.storage.onChanged) {
          chrome.storage.onChanged.addListener((changes, area) => {
            if (area !== 'local') return;
            let dirty = false;
            if (changes.hud_service && SERVICE_IDS.includes(changes.hud_service.newValue)) {
              currentService = changes.hud_service.newValue;
              try { localStorage.setItem(LS_SERVICE, currentService); } catch {}
              dirty = true;
            }
            if (changes.hud_custom_templates && changes.hud_custom_templates.newValue && typeof changes.hud_custom_templates.newValue === 'object') {
              customTemplates = changes.hud_custom_templates.newValue;
              try { localStorage.setItem(LS_TEMPLATES, JSON.stringify(customTemplates)); } catch {}
              dirty = true;
            }
            if (dirty) refreshServiceUI();
          });
        }
      }
    }

    function getActiveTemplates(serviceId = currentService) {
      const def = DEFAULT_TEMPLATES[serviceId] || DEFAULT_TEMPLATES.emergencia;
      const ov = (customTemplates && customTemplates[serviceId]) || {};
      return {
        label: def.label,
        shortLabel: def.shortLabel,
        soap: (typeof ov.soap === 'string' && ov.soap.trim()) ? ov.soap : def.soap,
        exfis: (typeof ov.exfis === 'string' && ov.exfis.trim()) ? ov.exfis : def.exfis
      };
    }

    function refreshServiceUI() {
      if (!hud) return;
      const tpl = getActiveTemplates();
      const sel = hud.querySelector('#ess-svc-select');
      if (sel && sel.value !== currentService) sel.value = currentService;
      hud.querySelectorAll('.ess-sex-btn').forEach(b => {
        b.classList.toggle('is-active', b.dataset.sex === currentSex);
      });
      const exfisLbl = hud.querySelector('#ess-lbl-exfis');
      if (exfisLbl) exfisLbl.textContent = `Ex. Físico (${tpl.shortLabel})`;
      const soapLbl = hud.querySelector('#ess-lbl-soap');
      if (soapLbl) soapLbl.textContent = `Plantilla SOAP (${tpl.shortLabel})`;
    }

    function injectStyles() {
      if (document.getElementById('ess-hud-style-v9')) return;
      if (document.documentElement && !document.documentElement.getAttribute('data-ar-skin')) {
        document.documentElement.setAttribute('data-ar-skin', localStorage.getItem('ar_skin_v3') || 'light');
      }
      const style = document.createElement('style');
      style.id = 'ess-hud-style-v9';
      style.textContent = `
        #ess-glass-hud button:focus-visible, #ess-tpl-modal button:focus-visible, #ess-tpl-modal textarea:focus-visible {
          outline: 2px solid #2563eb;
          outline-offset: 2px;
        }
        #ess-glass-hud {
          position: fixed;
          bottom: 20px;
          right: 20px;
          z-index: 2147483647;
          background: #ffffff;
          color: #0f172a;
          border: 1px solid #cbd5e1;
          border-radius: 12px;
          box-shadow: 0 18px 40px -8px rgba(15, 23, 42, 0.22);
          padding: 8px;
          width: 304px;
          display: none;
          flex-direction: column;
          gap: 3px;
          font-family: "Inter", "Segoe UI", system-ui, sans-serif;
          font-size: 11.5px;
          user-select: none;
          animation: essFadeIn 0.12s ease-out;
          box-sizing: border-box;
        }
        @keyframes essFadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
        .ess-hud-header {
          font-size: 11.5px;
          font-weight: 800;
          color: #0f172a;
          letter-spacing: 0.35px;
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
        .ess-hud-close:hover { border-color: #3b5bdb; color: #1d4ed8; }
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
          font-size: 11px;
          font-weight: 600;
          cursor: pointer;
          outline: none;
        }
        .ess-sex-seg {
          display: inline-flex;
          border-radius: 6px;
          overflow: hidden;
          border: 1px solid #cbd5e1;
          flex-shrink: 0;
        }
        .ess-sex-btn {
          width: 26px;
          height: 24px;
          border: none;
          background: #ffffff;
          color: #334155;
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
          padding: 0;
        }
        .ess-sex-btn + .ess-sex-btn { border-left: 1px solid #cbd5e1; }
        .ess-sex-btn.is-active { background: linear-gradient(180deg, #3b5bdb, #2b44b8); color: #fff; }
        .ess-svc-btn {
          border-radius: 6px;
          padding: 3px 4px;
          font-size: 10.5px;
          font-weight: 700;
          cursor: pointer;
          border: 1px solid #cbd5e1;
          background: #ffffff;
          color: #334155;
          transition: all 0.12s ease;
        }
        .ess-svc-btn:hover { border-color: #3b5bdb; color: #2b44b8; }
        .ess-svc-btn.is-active { background: linear-gradient(180deg, #3b5bdb, #2b44b8); color: #fff; border-color: #1e3a8a; }
        .ess-counter-badge {
          font-family: "IBM Plex Mono", Consolas, monospace;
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
          border-radius: 8px;
          cursor: pointer;
          font-size: 11.5px;
          font-weight: 500;
          text-align: left;
          transition: all 0.12s ease;
        }
        .ess-hud-item:hover { background: #ffffff; border-color: #3b5bdb; color: #2b44b8; }
        .ess-hud-item.is-active { background: rgba(224, 242, 254, 0.72); border-color: rgba(56, 189, 248, 0.55); color: #0369a1; }
        .ess-hud-label { display: flex; align-items: center; gap: 7px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .ess-hud-icon { display: inline-flex; align-items: center; justify-content: center; width: 18px; font-weight: 700; color: #475569; font-size: 11px; flex-shrink: 0; }
        .ess-hud-item:hover .ess-hud-icon { color: #2b44b8; }
        .ess-hud-badge {
          background: #f8fafc;
          color: #475569;
          border: 1px solid #cbd5e1;
          font-size: 10px;
          font-family: "IBM Plex Mono", Consolas, monospace;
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
          padding: 3px 7px;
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
          font-family: "Inter", "Segoe UI", system-ui, sans-serif;
        }
        #ess-tpl-box {
          width: 480px;
          max-width: 96vw;
          max-height: 90vh;
          overflow-y: auto;
          border-radius: 12px;
          padding: 14px;
          background: #ffffff;
          color: #0f172a;
          border: 1px solid #cbd5e1;
          box-shadow: 0 20px 44px rgba(15, 23, 42, 0.28);
          font-size: 12px;
        }
        #ess-tpl-svc-switch {
          width: 100%;
          height: 28px;
          padding: 2px 8px;
          border-radius: 6px;
          border: 1px solid #cbd5e1;
          background: #f8fafc;
          color: #0f172a;
          font-family: "Inter", "Segoe UI", system-ui, sans-serif;
          font-size: 11.5px;
          font-weight: 600;
          margin-bottom: 4px;
          cursor: pointer;
        }
        #ess-tpl-box label { display: block; font-weight: 700; font-size: 11px; margin: 8px 0 4px 0; text-transform: uppercase; opacity: 0.85; }
        #ess-tpl-box textarea {
          width: 100%;
          min-height: 115px;
          padding: 7px 8px;
          border-radius: 7px;
          border: 1px solid #cbd5e1;
          background: #f8fafc;
          color: #0f172a;
          font-family: "IBM Plex Mono", Consolas, monospace;
          font-size: 11.5px;
          resize: vertical;
          box-sizing: border-box;
        }
        .ess-tpl-actions { display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-top: 10px; }

        .ess-textarea-live-mode { font-family: Consolas, "Courier New", monospace !important; outline: 1.5px dashed rgba(2, 132, 199, 0.55) !important; }
        #ess-ghost-overlay {
          position: absolute; pointer-events: none; z-index: 2147483640;
          background: transparent !important; color: transparent !important;
          font-family: Consolas, "Courier New", monospace !important;
          box-sizing: border-box; white-space: pre-wrap; word-wrap: break-word; overflow: hidden;
        }
        #ess-ghost-overlay .ess-sym-space { color: rgba(2, 132, 199, 0.65); font-weight: bold; }
        #ess-ghost-overlay .ess-sym-pilcrow { display: inline-block; width: 0; overflow: visible; color: rgba(2, 132, 199, 0.75); font-weight: normal; user-select: none; }

        /* Skins unificados ESSI Tools (Light predeterminado, Studio Dark, Teal, Win95) */
        html[data-ar-skin="studio"] #ess-glass-hud, html[data-ar-skin="studio"] #ess-tpl-box, html[data-ar-skin="studio"] #ess-help-box { background: #121824; border: 1px solid rgba(129, 140, 248, 0.45); color: #f1f5f9; box-shadow: 0 16px 36px rgba(0, 0, 0, 0.72); }
        html[data-ar-skin="studio"] #ess-svc-select, html[data-ar-skin="studio"] .ess-sex-btn { background: #182234; color: #e2e8f0; border-color: rgba(255, 255, 255, 0.16); }
        html[data-ar-skin="studio"] .ess-sex-seg { border-color: rgba(255, 255, 255, 0.16); }
        html[data-ar-skin="studio"] .ess-sex-btn.is-active { background: linear-gradient(180deg, #3b5bdb, #2b44b8); color: #fff; }
        html[data-ar-skin="studio"] .ess-hud-header { color: #cbd5e1; border-bottom-color: rgba(255, 255, 255, 0.1); }
        html[data-ar-skin="studio"] .ess-counter-badge { background: #182234; border-color: rgba(255, 255, 255, 0.15); color: #cbd5e1; }
        html[data-ar-skin="studio"] .ess-svc-btn, html[data-ar-skin="studio"] .ess-hud-mini-btn, html[data-ar-skin="studio"] .ess-hud-close { background: #182234; border-color: rgba(255, 255, 255, 0.16); color: #e2e8f0; }
        html[data-ar-skin="studio"] .ess-svc-btn.is-active { background: linear-gradient(180deg, #3b5bdb, #2b44b8); color: #fff; border-color: #818cf8; }
        html[data-ar-skin="studio"] .ess-hud-item { color: #e2e8f0; }
        html[data-ar-skin="studio"] .ess-hud-icon { color: #94a3b8; }
        html[data-ar-skin="studio"] .ess-hud-item:hover { background: #1e2942; border-color: rgba(129, 140, 248, 0.55); color: #fff; }
        html[data-ar-skin="studio"] .ess-hud-item:hover .ess-hud-icon { color: #818cf8; }
        html[data-ar-skin="studio"] .ess-hud-badge { background: #182234; color: #a5b4fc; border-color: rgba(129, 140, 248, 0.35); }
        html[data-ar-skin="studio"] #ess-tpl-box textarea { background: #0f1624; color: #f1f5f9; border-color: rgba(129, 140, 248, 0.35); }

        html[data-ar-skin="teal"] #ess-glass-hud, html[data-ar-skin="teal"] #ess-tpl-box, html[data-ar-skin="teal"] #ess-help-box { background: linear-gradient(180deg, rgba(8, 30, 40, 0.96), rgba(4, 15, 20, 0.98)); border: 1px solid rgba(77, 208, 225, 0.48); color: #e0f7fa; border-radius: 8px; box-shadow: 0 12px 32px rgba(0, 0, 0, 0.72); }
        html[data-ar-skin="teal"] #ess-svc-select, html[data-ar-skin="teal"] .ess-sex-btn { background: #092a38; color: #e0f7fa; border-color: rgba(77, 208, 225, 0.35); }
        html[data-ar-skin="teal"] .ess-sex-seg { border-color: rgba(77, 208, 225, 0.35); }
        html[data-ar-skin="teal"] .ess-sex-btn.is-active { background: linear-gradient(180deg, #00acc1, #00838f); color: #fff; }
        html[data-ar-skin="teal"] .ess-hud-header { color: #00e5ff; border-bottom-color: rgba(77, 208, 225, 0.25); }
        html[data-ar-skin="teal"] .ess-counter-badge { background: rgba(13, 59, 76, 0.75); border-color: rgba(77, 208, 225, 0.35); color: #b2ebf2; }
        html[data-ar-skin="teal"] .ess-svc-btn, html[data-ar-skin="teal"] .ess-hud-mini-btn, html[data-ar-skin="teal"] .ess-hud-close { background: #092a38; border-color: rgba(77, 208, 225, 0.35); color: #e0f7fa; }
        html[data-ar-skin="teal"] .ess-svc-btn.is-active { background: linear-gradient(180deg, #00acc1, #00838f); color: #fff; border-color: #00e5ff; }
        html[data-ar-skin="teal"] .ess-hud-item { color: #e0f7fa; }
        html[data-ar-skin="teal"] .ess-hud-icon { color: #4dd0e1; }
        html[data-ar-skin="teal"] .ess-hud-item:hover { background: rgba(0, 184, 212, 0.22); border-color: rgba(0, 229, 255, 0.55); color: #fff; }
        html[data-ar-skin="teal"] .ess-hud-badge { background: rgba(9, 42, 56, 0.9); color: #00e5ff; border-color: rgba(77, 208, 225, 0.35); }
        html[data-ar-skin="teal"] #ess-tpl-box textarea { background: #051720; color: #e0f7fa; border-color: rgba(0, 229, 255, 0.35); }

        html[data-ar-skin="win95"] #ess-glass-hud, html[data-ar-skin="win95"] #ess-tpl-box, html[data-ar-skin="win95"] #ess-help-box { background: #c0c0c0; color: #000; border-radius: 0; border-top: 2px solid #fff; border-left: 2px solid #fff; border-right: 2px solid #808080; border-bottom: 2px solid #808080; box-shadow: 1px 1px 0 1px #000; font-family: Tahoma, "MS Sans Serif", sans-serif; }
        html[data-ar-skin="win95"] #ess-svc-select, html[data-ar-skin="win95"] .ess-sex-btn { background: #fff; color: #000; border-radius: 0; border-color: #808080; }
        html[data-ar-skin="win95"] .ess-sex-seg { border-radius: 0; border-color: #808080; }
        html[data-ar-skin="win95"] .ess-sex-btn.is-active { background: #000080; color: #fff; }
        #ess-help-modal { position: fixed; inset: 0; z-index: 2147483647; background: rgba(15, 23, 42, 0.58); backdrop-filter: blur(4px); display: none; align-items: center; justify-content: center; padding: 12px; font-family: "Segoe UI Variable Text", "Segoe UI", sans-serif; }
        #ess-help-box { width: 410px; max-width: 96vw; border-radius: 12px; padding: 13px; background: #ffffff; color: #0f172a; border: 1px solid #cbd5e1; box-shadow: 0 20px 44px rgba(15, 23, 42, 0.28); font-family: "IBM Plex Mono", Consolas, monospace; font-size: 11px; line-height: 1.5; animation: essFadeIn 0.14s ease-out; }
        html[data-ar-skin="studio"] #ess-tpl-svc-switch { background: #0f1624; color: #f1f5f9; border-color: rgba(129, 140, 248, 0.35); }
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

      hud = document.createElement('div');
      hud.id = 'ess-glass-hud';
      hud.setAttribute('role', 'dialog');
      hud.setAttribute('aria-label', 'Editor de Texto');
      hud.innerHTML = `
        <div class="ess-hud-header">
          <span>EDITOR DE TEXTO</span>
          <span class="ess-hud-hdr-right">
            <span id="ess-char-counter" class="ess-counter-badge">0 / 2500</span>
            <button type="button" class="ess-hud-close" id="ess-btn-close-hud" aria-label="Cerrar Editor de Texto" title="Cerrar (Esc)">×</button>
          </span>
        </div>
        <div class="ess-svc-bar" title="Especialidad y sexo del paciente para adaptar el Examen Físico">
          <select id="ess-svc-select" aria-label="Especialidad clínica">
            ${SERVICE_IDS.map(id => `<option value="${id}">${DEFAULT_TEMPLATES[id].label}</option>`).join('')}
          </select>
          <div class="ess-sex-seg" role="group" aria-label="Sexo del paciente">
            <button type="button" class="ess-sex-btn" data-sex="M" title="Adaptar Examen Físico a Varón">V</button>
            <button type="button" class="ess-sex-btn" data-sex="F" title="Adaptar Examen Físico a Mujer">M</button>
          </div>
        </div>
        <button type="button" class="ess-hud-item" data-action="num">
          <span class="ess-hud-label"><span class="ess-hud-icon">1.</span> (Des)Numerar lista</span>
          <span class="ess-hud-badge">Alt+1</span>
        </button>
        <button type="button" class="ess-hud-item" data-action="dash">
          <span class="ess-hud-label"><span class="ess-hud-icon">—</span> (Des)Viñetas guion</span>
          <span class="ess-hud-badge">Alt+-</span>
        </button>
        <button type="button" class="ess-hud-item" data-action="cycle">
          <span class="ess-hud-label"><span class="ess-hud-icon">Aa</span> Rotar Mayús/Minús</span>
          <span class="ess-hud-badge">Alt+U</span>
        </button>
        <button type="button" class="ess-hud-item" data-action="clean">
          <span class="ess-hud-label"><span class="ess-hud-icon">⌫</span> Limpiar saltos</span>
          <span class="ess-hud-badge">Alt+L</span>
        </button>
        <button type="button" class="ess-hud-item" data-action="soap">
          <span class="ess-hud-label"><span class="ess-hud-icon">§</span> <span id="ess-lbl-soap">Plantilla SOAP</span></span>
          <span class="ess-hud-badge">Alt+S</span>
        </button>
        <button type="button" class="ess-hud-item" data-action="exfis">
          <span class="ess-hud-label"><span class="ess-hud-icon">+</span> <span id="ess-lbl-exfis">Ex. Físico</span></span>
          <span class="ess-hud-badge">Alt+X</span>
        </button>
        <button type="button" class="ess-hud-item" id="ess-btn-view" data-action="view">
          <span class="ess-hud-label"><span class="ess-hud-icon">¶</span> Mostrar todo</span>
          <span class="ess-hud-badge">Alt+P</span>
        </button>
        <div class="ess-hud-footer">
          <div style="display:flex;gap:4px;">
            <button type="button" class="ess-hud-mini-btn" id="ess-btn-edit-tpl">✏️ Plantillas</button>
            <button type="button" class="ess-hud-mini-btn" id="ess-btn-help-hud" title="Guía rápida y créditos" aria-label="Guía rápida">?</button>
          </div>
          <span style="font-size:10.5px;opacity:0.75;">Ctrl+Espacio</span>
        </div>
      `;
      document.body.appendChild(hud);

      helpOverlay = document.createElement('div');
      helpOverlay.id = 'ess-help-modal';
      helpOverlay.setAttribute('role', 'dialog');
      helpOverlay.setAttribute('aria-label', 'Guía rápida del Editor de Texto');
      helpOverlay.innerHTML = `
        <div id="ess-help-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <b>📖 Editor de Texto — Guía rápida</b>
            <button type="button" class="ess-hud-mini-btn" id="ess-help-close" aria-label="Cerrar">×</button>
          </div>
          <ul style="margin:0;padding-left:16px;">
            <li><b>Ctrl + Espacio:</b> abre o cierra el panel desde cualquier nota.</li>
            <li><b>7 especialidades:</b> elige tu servicio en el desplegable; recuerda automáticamente la estación donde estás.</li>
            <li><b>Interruptor V / M:</b> adapta el Examen Físico (mamas / G-U) a Varón o Mujer.</li>
            <li><b>Plantillas editables:</b> pulsa <code>✏️ Plantillas</code> y cambia entre especialidades sin salir del editor.</li>
            <li><b>Atajos directos:</b> <code>Alt+1</code> numerar · <code>Alt+-</code> guion · <code>Alt+U</code> mayúsculas · <code>Alt+L</code> limpiar saltos · <code>Alt+S</code> SOAP · <code>Alt+X</code> Ex. Físico · <code>Alt+P</code> ver saltos ocultos.</li>
          </ul>
          <div style="margin-top:8px;padding-top:6px;border-top:1px solid rgba(148,163,184,0.28);text-align:center;font-size:10.5px;opacity:0.8;">
            ESSI Tools — Editor de Texto · Por <b>Dr. Stanyyer Garcia</b> (Stanyyer Isai Garcia Aguilar)
          </div>
        </div>
      `;
      document.body.appendChild(helpOverlay);

      editorOverlay = document.createElement('div');
      editorOverlay.id = 'ess-tpl-modal';
      editorOverlay.setAttribute('role', 'dialog');
      editorOverlay.setAttribute('aria-label', 'Editor de plantillas');
      editorOverlay.innerHTML = `
        <div id="ess-tpl-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <b id="ess-tpl-title" style="font-size:13px;">Plantillas</b>
            <button type="button" class="ess-hud-mini-btn" id="ess-tpl-close" aria-label="Cerrar">×</button>
          </div>
          <label for="ess-tpl-svc-switch">Especialidad a editar</label>
          <select id="ess-tpl-svc-switch" aria-label="Elegir plantilla a editar">
            ${SERVICE_IDS.map(id => `<option value="${id}">${DEFAULT_TEMPLATES[id].label}</option>`).join('')}
          </select>
          <label for="ess-tpl-soap">Plantilla SOAP (Alt+S)</label>
          <textarea id="ess-tpl-soap"></textarea>
          <label for="ess-tpl-exfis">Examen Físico (Alt+X)</label>
          <textarea id="ess-tpl-exfis"></textarea>
          <div class="ess-tpl-actions">
            <button type="button" class="ess-hud-mini-btn" id="ess-tpl-reset">Restaurar</button>
            <div style="display:flex;gap:6px;">
              <button type="button" class="ess-hud-mini-btn" id="ess-tpl-cancel">Cancelar</button>
              <button type="button" class="ess-svc-btn is-active" id="ess-tpl-save" style="padding:4px 12px;">Guardar</button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(editorOverlay);

      document.getElementById('ess-btn-close-hud').addEventListener('mousedown', e => e.preventDefault());
      document.getElementById('ess-btn-close-hud').addEventListener('click', closeHUD);

      const svcSelect = hud.querySelector('#ess-svc-select');
      if (svcSelect) {
        svcSelect.addEventListener('change', () => {
          const svc = svcSelect.value;
          if (!SERVICE_IDS.includes(svc)) return;
          currentService = svc;
          if (svc === 'gineco') {
            currentSex = 'F';
            try { localStorage.setItem(LS_SEX, currentSex); } catch {}
          }
          saveStateToStorage();
          refreshServiceUI();
        });
      }

      hud.querySelectorAll('.ess-sex-btn').forEach(btn => {
        btn.addEventListener('mousedown', e => e.preventDefault());
        btn.addEventListener('click', () => {
          currentSex = btn.dataset.sex === 'F' ? 'F' : 'M';
          try { localStorage.setItem(LS_SEX, currentSex); } catch {}
          refreshServiceUI();
        });
      });

      document.getElementById('ess-btn-help-hud').addEventListener('mousedown', e => e.preventDefault());
      document.getElementById('ess-btn-help-hud').addEventListener('click', () => {
        hud.style.display = 'none';
        helpOverlay.style.display = 'flex';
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
      const tplSwitcher = document.getElementById('ess-tpl-svc-switch');
      if (tplSwitcher) {
        tplSwitcher.addEventListener('change', () => {
          const prevDef = DEFAULT_TEMPLATES[editingService] || DEFAULT_TEMPLATES.emergencia;
          const soapDraft = document.getElementById('ess-tpl-soap').value.replace(/\r\n/g, '\n');
          const exfisDraft = document.getElementById('ess-tpl-exfis').value.replace(/\r\n/g, '\n');
          if (soapDraft.trim() !== prevDef.soap.trim() || exfisDraft.trim() !== prevDef.exfis.trim() || customTemplates[editingService]) {
            customTemplates[editingService] = { soap: soapDraft.trim(), exfis: exfisDraft.trim() };
            saveStateToStorage();
          }
          editingService = SERVICE_IDS.includes(tplSwitcher.value) ? tplSwitcher.value : editingService;
          const nextTpl = getActiveTemplates(editingService);
          document.getElementById('ess-tpl-title').textContent = `Plantillas — ${nextTpl.label}`;
          document.getElementById('ess-tpl-soap').value = nextTpl.soap;
          document.getElementById('ess-tpl-exfis').value = nextTpl.exfis;
        });
      }
      document.getElementById('ess-tpl-reset').addEventListener('click', () => {
        delete customTemplates[editingService];
        saveStateToStorage();
        const def = DEFAULT_TEMPLATES[editingService] || DEFAULT_TEMPLATES.emergencia;
        document.getElementById('ess-tpl-soap').value = def.soap;
        document.getElementById('ess-tpl-exfis').value = def.exfis;
      });
      document.getElementById('ess-tpl-save').addEventListener('click', () => {
        const soapVal = document.getElementById('ess-tpl-soap').value.replace(/\r\n/g, '\n').trim();
        const exfisVal = document.getElementById('ess-tpl-exfis').value.replace(/\r\n/g, '\n').trim();
        customTemplates[editingService] = { soap: soapVal, exfis: exfisVal };
        currentService = editingService;
        saveStateToStorage();
        refreshServiceUI();
        closeTemplateEditor();
      });

      refreshServiceUI();
    }

    function openTemplateEditor() {
      ensureDomMounted();
      editingService = currentService;
      const tpl = getActiveTemplates(editingService);
      const sw = document.getElementById('ess-tpl-svc-switch');
      if (sw) sw.value = editingService;
      document.getElementById('ess-tpl-title').textContent = `Plantillas — ${tpl.label}`;
      document.getElementById('ess-tpl-soap').value = tpl.soap;
      document.getElementById('ess-tpl-exfis').value = tpl.exfis;
      hud.style.display = 'none';
      editorOverlay.style.display = 'flex';
    }

    function closeTemplateEditor() {
      if (editorOverlay) editorOverlay.style.display = 'none';
      if (activeTextarea) activeTextarea.focus();
    }

    // --- Sincronización y Undo Stack ---
    function triggerGX(ta) {
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      ta.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function getTargetTextarea() {
      const el = document.activeElement;
      if (el && el.tagName === 'TEXTAREA' && !isExtensionTextarea(el)) activeTextarea = el;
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
      ta.focus();
      ta.setSelectionRange(start, end);
      const ok = document.execCommand('insertText', false, newText);
      if (!ok) {
        const v = ta.value || '';
        ta.value = v.slice(0, start) + newText + v.slice(end);
        ta.setSelectionRange(start, start + newText.length);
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
      const tpl = getActiveTemplates();
      const pfx = (ta.selectionStart > 0 && (ta.value || '')[ta.selectionStart - 1] !== '\n') ? '\n' : '';
      safeInsertText(ta, pfx + tpl.soap, ta.selectionStart, ta.selectionEnd);
    };

    const insertExFisico = () => {
      const ta = getTargetTextarea();
      if (!ta) return;
      const tpl = getActiveTemplates();
      const body = adaptExFisBySex(tpl.exfis, currentService, currentSex);
      const pfx = (ta.selectionStart > 0 && (ta.value || '')[ta.selectionStart - 1] !== '\n') ? '\n' : '';
      safeInsertText(ta, pfx + body, ta.selectionStart, ta.selectionEnd);
    };

    // --- Inteligencia 3: Limpieza Automática al Pegar (Ctrl + V) ---
    document.addEventListener('paste', e => {
      const ta = document.activeElement;
      if (ta && ta.tagName === 'TEXTAREA' && !isExtensionTextarea(ta)) {
        const pasteData = (e.clipboardData || window.clipboardData).getData('text');
        if (pasteData) {
          const cleaned = pasteData.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
            .split('\n').map(l => l.trimEnd())
            .filter((l, idx, arr) => !(l.trim() === '' && arr[idx - 1]?.trim() === ''))
            .join('\n');
          if (cleaned !== pasteData) {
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
      ghostOverlay.style.width = `${ta.clientWidth}px`;
      ghostOverlay.style.height = `${ta.clientHeight}px`;
      ghostOverlay.style.paddingTop = comp.paddingTop;
      ghostOverlay.style.paddingRight = comp.paddingRight;
      ghostOverlay.style.paddingBottom = comp.paddingBottom;
      ghostOverlay.style.paddingLeft = comp.paddingLeft;
      ghostOverlay.style.borderTopWidth = comp.borderTopWidth;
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
      if (e.target && e.target.tagName === 'TEXTAREA' && !isExtensionTextarea(e.target)) {
        updateCharCounter();
        if (ghostOverlay && e.target === inspectedTextarea) renderGhostContent();
      }
    }, true);
    document.addEventListener('scroll', e => {
      if (ghostOverlay && (e.target === inspectedTextarea || e.target === document)) syncGhostPosition();
    }, true);
    window.addEventListener('resize', () => { if (ghostOverlay) syncGhostPosition(); });

    function openHUD(forceFromClick = false) {
      if (!forceFromClick && !document.hasFocus()) return;
      ensureDomMounted();
      const detSex = detectSexFromDOM();
      if (detSex === 'F' || detSex === 'M') currentSex = detSex;
      else if (currentService === 'gineco') currentSex = 'F';
      updateCharCounter();
      refreshServiceUI();
      hud.style.display = 'flex';
    }

    function closeHUD() {
      if (hud) hud.style.display = 'none';
      if (activeTextarea) activeTextarea.focus();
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
      if (e.target && e.target.tagName === 'TEXTAREA' && !isExtensionTextarea(e.target)) {
        activeTextarea = e.target;
        ensureDomMounted();
        updateCharCounter();
        if (inspectedTextarea && inspectedTextarea !== e.target) removeGhostOverlay();
      }
    });

    // --- Gestión Central de Teclado ---
    document.addEventListener('keydown', e => {
      if (!document.hasFocus()) return;
      if (helpOverlay && helpOverlay.style.display === 'flex') {
        if (e.key === 'Escape') { e.preventDefault(); helpOverlay.style.display = 'none'; if (activeTextarea) activeTextarea.focus(); }
        return;
      }
      if (editorOverlay && editorOverlay.style.display === 'flex') {
        if (e.key === 'Escape') { e.preventDefault(); closeTemplateEditor(); }
        return;
      }

      const isHudOpen = Boolean(hud && hud.style.display === 'flex');
      const inTextarea = Boolean(document.activeElement && document.activeElement.tagName === 'TEXTAREA' && !isExtensionTextarea(document.activeElement));

      // Abrir/Cerrar HUD (Ctrl + Espacio)
      if (e.ctrlKey && e.code === 'Space') {
        if (inTextarea) activeTextarea = document.activeElement;
        if (!activeTextarea && isClinicalNotesPage()) {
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

      const altMap = { '1': 'num', '-': 'dash', '_': 'dash', 'u': 'cycle', 'l': 'clean', 's': 'soap', 'x': 'exfis', 'p': 'view' };

      // Atajos Directos (Alt + Tecla)
      if (e.altKey && !e.ctrlKey && (inTextarea || isHudOpen)) {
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

      if (isHudOpen && !e.ctrlKey && !e.altKey) {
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
        const ta = document.activeElement;
        const cur = ta.selectionStart;
        const val = ta.value || '';
        const lineStart = val.lastIndexOf('\n', cur - 1) + 1;
        const line = val.substring(lineStart, cur);

        if (/^(\s*)(?:(\d+)\.|-|\*)\s*$/.test(line)) {
          e.preventDefault();
          safeInsertText(ta, '', lineStart, cur);
          return;
        }

        const listMatch = line.match(/^(\s*)(?:(\d+)\.|-|\*)\s*(.*)$/);
        if (listMatch) {
          e.preventDefault();
          const indent = listMatch[1];
          const num = listMatch[2];
          const nextPrefix = num ? `${parseInt(num, 10) + 1}. ` : '- ';
          safeInsertText(ta, `\n${indent}${nextPrefix}`, cur, cur);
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

    // Montar DOM solo si existen textareas clínicos en la pantalla (evita nodos en hbusatentopico)
    if (hasAnyClinicalTextarea()) {
      ensureDomMounted();
    }
  }

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(['mod_hud'], (res) => {
      if (res && res.mod_hud === false) return;
      __initHud();
    });
  } else {
    __initHud();
  }
})();
