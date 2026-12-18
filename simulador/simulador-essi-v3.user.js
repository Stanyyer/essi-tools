// ==UserScript==
// @name         SIMULADOR ESSI (Entorno de Prueba SGSS v3.0)
// @namespace    http://tampermonkey.net/
// @version      3.0
// @description  Simulador fiel de SGSS EsSalud en example.com: habilita campos tras EENTER, actualiza MATDES, renderiza tabla de receta SGSS, simula errores de stock, cambio de paciente y recarga real GeneXus.
// @match        http://example.com/*
// @match        https://example.com/*
// @grant        none
// ==/UserScript==

(function () {
  'use strict';

  const SIM_KEY = 'sim_essi_state_v3';
  const PACIENTES = [
    { nombre: 'PACIENTE DE PRUEBA SIMULADOR', hc: '123456789' },
    { nombre: 'QUISPE MAMANI MARIA ELENA', hc: '45891203' },
    { nombre: 'HUAMAN ROJAS MATEO (RN)', hc: '90014522' }
  ];

  function loadSimState() {
    try {
      const raw = sessionStorage.getItem(SIM_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          pacIdx: Number.isInteger(parsed.pacIdx) ? parsed.pacIdx : 0,
          reloadMode: Boolean(parsed.reloadMode),
          failStock: Boolean(parsed.failStock),
          items: Array.isArray(parsed.items) ? parsed.items : []
        };
      }
    } catch (e) {}
    return { pacIdx: 0, reloadMode: false, failStock: false, items: [] };
  }

  function saveSimState(st) {
    try { sessionStorage.setItem(SIM_KEY, JSON.stringify(st)); } catch (e) {}
  }

  let state = loadSimState();
  const pac = PACIENTES[state.pacIdx] || PACIENTES[0];

  // 1. Lienzo limpio
  document.body.innerHTML = '';
  document.body.style.padding = '20px';
  document.body.style.fontFamily = 'Tahoma, Arial, sans-serif';
  document.body.style.background = '#e5e7eb';

  const falsoESSI = document.createElement('div');
  falsoESSI.style.cssText = 'background:#fff;padding:20px;border:1px solid #9ca3af;box-shadow:0 4px 14px rgba(0,0,0,0.08);max-width:860px;';

  falsoESSI.innerHTML = `
    <div style="background:#004b93;color:#fff;padding:7px 12px;font-weight:bold;font-size:14px;display:flex;justify-content:space-between;align-items:center;">
      <span>Módulo de Prescripción (SIMULADOR SGSS v3.0)</span>
      <span style="font-size:11px;font-weight:normal;opacity:0.9;">Compatible con Auto-Receta v41.9+</span>
    </div>

    <div style="padding:10px 12px;border:1px solid #cbd5e1;background:#f8fafc;margin-top:10px;font-size:13px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
      <div>
        <p style="margin:3px 0;"><strong>Apellidos y Nombres :</strong> <span id="MPW0009TXBAPENOM">${pac.nombre}</span></p>
        <p style="margin:3px 0;"><strong>Nro Historia Clínica :</strong> <span id="sim-hc">${pac.hc}</span></p>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
        <button type="button" id="sim-btn-pac" style="padding:5px 9px;cursor:pointer;border:1px solid #94a3b8;background:#fff;border-radius:4px;font-size:12px;">👤 Cambiar Paciente</button>
        <button type="button" id="sim-btn-clear" style="padding:5px 9px;cursor:pointer;border:1px solid #fca5a5;background:#fef2f2;color:#b91c1c;border-radius:4px;font-size:12px;">🗑️ Limpiar Receta</button>
      </div>
    </div>

    <div style="margin-top:10px;padding:7px 10px;background:#f1f5f9;border:1px solid #cbd5e1;font-size:12px;display:flex;gap:16px;flex-wrap:wrap;align-items:center;">
      <label style="cursor:pointer;"><input type="checkbox" id="sim-chk-reload" ${state.reloadMode ? 'checked' : ''}> Simular recarga completa GeneXus (<code>location.reload()</code>)</label>
      <label style="cursor:pointer;color:#b91c1c;"><input type="checkbox" id="sim-chk-fail" ${state.failStock ? 'checked' : ''}> Simular error SGSS (Sin Stock / Almacén)</label>
    </div>

    <!-- ErrorViewer real de GeneXus -->
    <div id="gxErrorViewer" class="ErrorViewer" style="display:none;margin-top:10px;padding:8px 10px;background:#fee2e2;border:1px solid #ef4444;color:#991b1b;font-size:12px;font-weight:bold;"></div>

    <h3 style="background:#e0f2f1;padding:6px 10px;border-left:5px solid #009688;margin-top:14px;font-size:14px;">
      Medicamento a Recetar
    </h3>

    <table style="width:100%;border-spacing:8px;font-size:13px;">
      <tr>
        <td style="width:155px;"><label><b>Código SAP:</b></label></td>
        <td>
          <input type="text" id="MATCOD" name="_MATCOD" placeholder="Ej: 010050035" style="padding:4px 6px;width:130px;">
          <a href="#" id="flechita" onclick="javascript:EENTER(); return false;" style="text-decoration:none;padding:3px 7px;background:#eee;border:1px solid #ccc;margin-left:4px;">➡️</a>
          <span id="span_MATDES" style="margin-left:10px;color:#0f172a;font-weight:bold;font-size:12px;"></span>
        </td>
      </tr>
      <tr>
        <td><label><b>CANT. SOLICITADA:</b></label></td>
        <td><input type="text" id="CANTSOL" name="_CANTSOL" disabled style="padding:4px 6px;width:90px;"></td>
      </tr>
      <tr>
        <td><label><b>Días Duración:</b></label></td>
        <td><input type="text" id="DIASCAN" name="_DIASCAN" disabled style="padding:4px 6px;width:90px;"></td>
      </tr>
      <tr>
        <td><label><b>Indicaciones:</b></label></td>
        <td><input type="text" id="INDICACIONES" name="_INDICACIONES" disabled style="width:94%;padding:4px 6px;"></td>
      </tr>
    </table>

    <div style="margin-top:6px;">
      <input type="button" value="Graba Medicina" id="BTNCONFMAT" disabled style="padding:8px 15px;background:#4CAF50;color:#fff;border:none;cursor:pointer;font-weight:bold;border-radius:3px;opacity:0.55;">
    </div>

    <h3 style="background:#eff6ff;padding:6px 10px;border-left:5px solid #2563eb;margin-top:18px;font-size:14px;">
      Receta Grabada en SGSS (<span id="sim-count">0</span> ítems)
    </h3>

    <table id="Grid1ContainerTbl" class="Grid" style="width:100%;border-collapse:collapse;font-size:12px;">
      <thead>
        <tr style="background:#1e3a8a;color:#fff;text-align:left;">
          <th style="padding:6px 8px;border:1px solid #cbd5e1;">#</th>
          <th style="padding:6px 8px;border:1px solid #cbd5e1;">Código SAP</th>
          <th style="padding:6px 8px;border:1px solid #cbd5e1;">Descripción</th>
          <th style="padding:6px 8px;border:1px solid #cbd5e1;">Cant.</th>
          <th style="padding:6px 8px;border:1px solid #cbd5e1;">Días</th>
          <th style="padding:6px 8px;border:1px solid #cbd5e1;">Indicaciones</th>
          <th style="padding:6px 8px;border:1px solid #cbd5e1;">Acción</th>
        </tr>
      </thead>
      <tbody id="sim-grid-body"></tbody>
    </table>

    <div style="margin-top:16px;padding:10px;background:#1e1e1e;color:#4af626;font-family:'Consolas',monospace;font-size:12px;height:145px;overflow-y:auto;border-radius:4px;" id="consola">
      <div>[SISTEMA] Simulador ESSI v3.0 listo (Paciente: ${pac.nombre}).</div>
    </div>
  `;

  document.body.appendChild(falsoESSI);

  const elCod = document.getElementById('MATCOD');
  const elDes = document.getElementById('span_MATDES');
  const elCant = document.getElementById('CANTSOL');
  const elDias = document.getElementById('DIASCAN');
  const elInd = document.getElementById('INDICACIONES');
  const elBtn = document.getElementById('BTNCONFMAT');
  const elErr = document.getElementById('gxErrorViewer');

  const log = msg => {
    const consola = document.getElementById('consola');
    const time = new Date().toISOString().substring(11, 23);
    consola.innerHTML += `<div><span style="color:#888;">[${time}]</span> &gt; ${msg}</div>`;
    consola.scrollTop = consola.scrollHeight;
  };

  function setErrorGX(msg) {
    if (!msg) {
      elErr.style.display = 'none';
      elErr.textContent = '';
    } else {
      elErr.textContent = msg;
      elErr.style.display = 'block';
    }
  }

  function setFormEnabled(enabled) {
    elCant.disabled = !enabled;
    elDias.disabled = !enabled;
    elInd.disabled = !enabled;
    elBtn.disabled = !enabled;
    elBtn.style.opacity = enabled ? '1' : '0.55';
  }

  function renderGrid() {
    const tbody = document.getElementById('sim-grid-body');
    const countEl = document.getElementById('sim-count');
    countEl.textContent = String(state.items.length);

    if (state.items.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="padding:10px;text-align:center;color:#64748b;border:1px solid #cbd5e1;">Sin medicamentos grabados aún.</td></tr>';
      return;
    }

    tbody.innerHTML = state.items.map((it, idx) => {
      const rowNum = String(idx + 1).padStart(4, '0');
      return `
        <tr id="Grid1ContainerRow_${rowNum}" style="background:${idx % 2 === 0 ? '#fff' : '#f8fafc'};">
          <td style="padding:5px 8px;border:1px solid #cbd5e1;">${idx + 1}</td>
          <td style="padding:5px 8px;border:1px solid #cbd5e1;font-family:monospace;">
            <span id="span_MATCOD_${rowNum}">${it.codigo}</span>
          </td>
          <td style="padding:5px 8px;border:1px solid #cbd5e1;">${it.desc}</td>
          <td style="padding:5px 8px;border:1px solid #cbd5e1;text-align:center;">${it.cant}</td>
          <td style="padding:5px 8px;border:1px solid #cbd5e1;text-align:center;">${it.dias}</td>
          <td style="padding:5px 8px;border:1px solid #cbd5e1;">${it.ind || '-'}</td>
          <td style="padding:5px 8px;border:1px solid #cbd5e1;text-align:center;">
            <button type="button" class="sim-del-row" data-idx="${idx}" style="cursor:pointer;border:1px solid #cbd5e1;background:#fff;border-radius:3px;padding:2px 6px;">✕</button>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('.sim-del-row').forEach(btn => {
      btn.addEventListener('click', () => {
        state.items.splice(Number(btn.dataset.idx), 1);
        saveSimState(state);
        renderGrid();
      });
    });
  }

  renderGrid();

  // 2. Postback EENTER (la flechita)
  window.EENTER = function () {
    const cod = (elCod.value || '').trim().padStart(9, '0');
    setErrorGX('');
    if (!elCod.value.trim()) {
      setErrorGX('Ingrese un código de material válido.');
      log('[ERROR] Flechita presionada sin código SAP.');
      return;
    }

    log(`[POSTBACK EENTER] Validando SAP <b style="color:yellow;">${cod}</b>...`);
    setTimeout(() => {
      if (state.failStock) {
        setFormEnabled(false);
        elDes.textContent = '';
        setErrorGX(`ITEM ${cod}: SIN STOCK EN ALMACÉN DE FARMACIA.`);
        log(`<span style="color:#f87171;">[ERROR GX]</span> Sin stock simulado para ${cod}.`);
        return;
      }

      if (state.items.some(x => x.codigo === cod)) {
        setFormEnabled(false);
        setErrorGX(`EL ITEM ${cod} YA EXISTE EN LA RECETA.`);
        log(`<span style="color:#f87171;">[ERROR GX]</span> Duplicado ${cod}.`);
        return;
      }

      elDes.textContent = `MEDICAMENTO SIMULADO [${cod}]`;
      setFormEnabled(true);
      log(`[SISTEMA] Campos habilitados para ${cod}.`);
    }, 60);
  };

  // 3. Postback Graba Medicina
  elBtn.addEventListener('click', () => {
    const cod = (elCod.value || '').trim().padStart(9, '0');
    const cant = (elCant.value || '').trim();
    const dias = (elDias.value || '').trim();
    const ind = (elInd.value || '').trim();

    if (!elCod.value.trim() || !cant || !dias) {
      setErrorGX('Faltan campos obligatorios (Código, Cantidad o Días).');
      log('<span style="color:red;">[ERROR GX]</span> Faltan campos obligatorios.');
      return;
    }

    setErrorGX('');
    state.items.push({
      codigo: cod,
      desc: elDes.textContent || `MEDICAMENTO [${cod}]`,
      cant,
      dias,
      ind
    });
    saveSimState(state);
    setFormEnabled(false);

    log(`<span style="color:cyan;">[GRABADO EN SGSS]</span> 📦 <b>${cod}</b> | Cant: ${cant} | Días: ${dias} | Ind: "${ind}"`);

    if (state.reloadMode) {
      log('[SGSS] Simulando recarga completa de página...');
      setTimeout(() => location.reload(), 180);
      return;
    }

    setTimeout(() => {
      elCod.value = '';
      elDes.textContent = '';
      elCant.value = '';
      elDias.value = '';
      elInd.value = '';
      renderGrid();
      elCod.dispatchEvent(new Event('input', { bubbles: true }));
      log('[DOM] Tabla actualizada y formulario reseteado (AJAX).');
    }, 90);
  });

  // 4. Controles de prueba del simulador
  document.getElementById('sim-chk-reload').addEventListener('change', e => {
    state.reloadMode = e.target.checked;
    saveSimState(state);
  });

  document.getElementById('sim-chk-fail').addEventListener('change', e => {
    state.failStock = e.target.checked;
    saveSimState(state);
  });

  document.getElementById('sim-btn-clear').addEventListener('click', () => {
    state.items = [];
    saveSimState(state);
    setErrorGX('');
    renderGrid();
    log('[SIMULADOR] Tabla de receta limpiada.');
  });

  document.getElementById('sim-btn-pac').addEventListener('click', () => {
    state.pacIdx = (state.pacIdx + 1) % PACIENTES.length;
    state.items = [];
    saveSimState(state);
    location.reload();
  });
})();