#!/usr/bin/env python3
"""
Pruebas automáticas end-to-end (E2E) de ESSI Tools usando Playwright Chromium.

Usa páginas HTML simuladas 100% ficticias (sin datos de pacientes) en una carpeta temporal
que se elimina automáticamente al terminar.
"""

from __future__ import annotations

import functools
import http.server
import json
import os
import shutil
import tempfile
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

EXT_DIR = Path(__file__).resolve().parent.parent
MANIFEST_VER = json.loads((EXT_DIR / "manifest.json").read_text(encoding="utf-8"))["version"]
EXPECTED_VER_TAG = f"v{MANIFEST_VER}"


def create_mock_site(mock_dir: Path) -> None:
    servlet_dir = mock_dir / "sgss" / "servlet"
    servlet_dir.mkdir(parents=True, exist_ok=True)

    # 1. Receta histórica de solo lectura (estructura tipo hrecetaregmed / hwcmedrecetadosmod, sin PII)
    (servlet_dir / "hrecetaregmed").write_text(
        """<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><title>hrecetaregmed</title></head>
<body>
  <input type="hidden" name="W0174_CMPPGM" value="hwcmedrecetadosmod">
  <div>Datos del Paciente: PACIENTE EJEMPLO RN</div>
  <table id="W0174TABLE1" class="TableMarco">
    <tbody>
      <tr><th>REGISTRO DE RECETA</th></tr>
      <tr>
        <td>
          <table>
            <tr>
              <th>Código</th>
              <th>Descripción</th>
              <th>Unidad</th>
              <th>Vía Admin. Medicamento</th>
              <th>Cantidad</th>
              <th>Dosificación</th>
              <th>Indicaciones</th>
              <th>Duración</th>
              <th>Diagnóstico</th>
            </tr>
            <tr>
              <td>010400009</td>
              <td><span id="span_W0174MATDES_0001">CAPTOPRIL 25 MG</span></td>
              <td>TB</td>
              <td>ORAL</td>
              <td>3,00</td>
              <td>Ninguno</td>
              <td>INDICACION DE EJEMPLO 1</td>
              <td>7</td>
              <td>Z00.0</td>
            </tr>
            <tr>
              <td>010400023</td>
              <td><span id="span_W0174MATDES_0002">ESPIRONOLACTONA 25 MG</span></td>
              <td>TB</td>
              <td>ORAL</td>
              <td>3,00</td>
              <td>Ninguno</td>
              <td>INDICACION DE EJEMPLO 2</td>
              <td>7</td>
              <td>Z00.0</td>
            </tr>
            <tr>
              <td>010400029</td>
              <td><span id="span_W0174MATDES_0003">FUROSEMIDA 40 MG</span></td>
              <td>TB</td>
              <td>ORAL</td>
              <td>2,00</td>
              <td>Ninguno</td>
              <td>INDICACION DE EJEMPLO 3</td>
              <td>7</td>
              <td>Z00.0</td>
            </tr>
          </table>
        </td>
      </tr>
    </tbody>
  </table>
</body>
</html>""",
        encoding="utf-8",
    )

    # 2. Receta nueva editable (hregrecetaemer)
    (servlet_dir / "hregrecetaemer").write_text(
        """<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><title>hregrecetaemer</title></head>
<body>
  <span id="MPW0009TXBAPENOM">PACIENTE EJEMPLO</span>
  <input id="_MATCOD" name="_MATCOD" value="">
  <input id="_MATDES" name="_MATDES" value="">
  <input id="_CANTSOL" name="_CANTSOL" value="">
  <input id="_DIASCAN" name="_DIASCAN" value="">
  <input id="_INDICACIONES" name="_INDICACIONES" value="">
  <input type="button" name="BTNCONFMAT" value="Graba Medicina">
</body>
</html>""",
        encoding="utf-8",
    )

    # 3. Solicitud de Patología Clínica (Auto-Laboratorio) con advertencia #TXB_MSG de resultado previo
    (servlet_dir / "hsolexaauxformhosemev2").write_text(
        """<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><title>Patología Clínica</title></head>
<body>
  <div>SOLICITUD DE EXAMENES AUXILIARES HOSPITALIZACION - PATOLOGIA CLINICA</div>
  <input type="hidden" id="_SOLEXATIPEXACOD" value="2">
  <input id="_CPSCOD" name="_CPSCOD" value="">
  <img id="BUSDESCODIGO" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width="18" height="18" alt="Validar" style="cursor:pointer;" onclick="if(document.getElementById('_CPSCOD').value==='82251'){ document.getElementById('span__CPSDES').textContent='BILIRRUBINA; TOTAL Y DIRECTA'; }">
  <span id="span__CPSDES"></span>
  <span id="TXB_MSG" class="TextBlock" style="display:none;color:#FF0000;font-weight:bold;"></span>
  <input type="button" name="BTN_GRABAR" id="BTN_GRABAR" value="Grabar" onclick="window.__grabarClicks=(window.__grabarClicks||0)+1; var cod=document.getElementById('_CPSCOD'); var msg=document.getElementById('TXB_MSG'); if(window.__grabarClicks===1 && cod.value==='82251'){ document.getElementById('span__CPSDES').textContent='BILIRRUBINA; TOTAL Y DIRECTA'; msg.textContent='Se encontró este código de examen: (82251) con resultado de fecha 01/01/2026 10:00:00 en la solicitud 000123,debe confirmar si desea volver a solicitar el mismo examen presionando nuevamente el botón &quot;Grabar&quot;'; msg.style.display='inline'; } else if(window.__grabarClicks>=2){ msg.style.display='none'; cod.value=''; }">
</body>
</html>""",
        encoding="utf-8",
    )

    # 3b. Visualiza Atenciones del Acto Médico (NO debe montar Auto-Receta aunque haya tabla similar)
    (servlet_dir / "hviewatenactmed").write_text(
        """<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><title>Visualiza Atenciones del Acto medico</title></head>
<body>
  <input type="hidden" name="W0010_CMPPGM" value="hwcmedrecetadosmod">
  <table>
    <tr><th>Código</th><th>Descripción</th><th>Cantidad</th></tr>
    <tr><td>010400009</td><td>CAPTOPRIL 25 MG</td><td>3,00</td></tr>
  </table>
</body>
</html>""",
        encoding="utf-8",
    )

    # 3c. Epicrisis y vista clínica genérica con _MATCOD oculto + EENTER (NO deben montar Auto-Receta)
    (servlet_dir / "hepicrisis").write_text(
        """<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><title>Epicrisis</title></head>
<body>
  <input type="hidden" id="_MATCOD" name="_MATCOD" value="">
  <a href="#" onclick="gx.evt.execEvt('EENTER',this);">Buscar</a>
  <table>
    <tr><th>Código</th><th>Descripción</th><th>Cantidad</th></tr>
    <tr><td>010050035</td><td>PARACETAMOL 500 MG</td><td>6,00</td></tr>
  </table>
</body>
</html>""",
        encoding="utf-8",
    )

    (servlet_dir / "hresumen_clinico").write_text(
        """<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><title>Resumen Clínico</title></head>
<body>
  <input type="hidden" id="_MATCOD" name="_MATCOD" value="">
  <a href="#" onclick="gx.evt.execEvt('EENTER',this);">Buscar</a>
</body>
</html>""",
        encoding="utf-8",
    )

    # 4. Monitor de Tópico con radios Pendientes/Atendidos en el mismo <td>
    (servlet_dir / "hbusatentopico").write_text(
        """<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><title>hbusatentopico</title></head>
<body>
  <table>
    <tr>
      <td>Tópico</td>
      <td>
        <select name="_TOPEMECOD" id="_TOPEMECOD">
          <option value="1">PEDIATRIA 1</option>
          <option value="2">MEDICINA 1</option>
        </select>
      </td>
      <td id="radio-shared-td">
        <input type="radio" name="_TIPO" value="P" id="r_pend" checked> Pendientes
        <input type="radio" name="_TIPO" value="A" id="r_aten"> Atendidos
      </td>
      <td><button id="IMAGE3" type="button" onclick="window.__refreshes=(window.__refreshes||0)+1">Refrescar</button></td>
    </tr>
  </table>
  <table id="W0062MIGRID">
    <thead>
      <tr>
        <th>Ingreso</th><th>Tipo</th><th>Doc</th><th>Apellidos y Nombre Paciente</th>
        <th>Edad</th><th>Acto</th><th>Topico</th><th>Prioridad</th><th>Estado</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>26/12/2026 08:15:00</td><td>DNI</td><td>00000001</td><td>PACIENTE UNO</td>
        <td>5 A</td><td>ACT1001</td><td>PEDIATRIA 1</td><td>II</td><td>EN TOPICO NO ATENDIDO</td>
      </tr>
    </tbody>
  </table>
</body>
</html>""",
        encoding="utf-8",
    )

    shutil.copyfile(EXT_DIR / "ntfy.html", mock_dir / "ntfy.html")
    shutil.copyfile(EXT_DIR / "index.html", mock_dir / "index.html")
    (mock_dir / "icons").mkdir(parents=True, exist_ok=True)
    shutil.copyfile(EXT_DIR / "icons" / "yape-qr.png", mock_dir / "icons" / "yape-qr.png")
    shutil.copyfile(EXT_DIR / "icons" / "logo-512.png", mock_dir / "icons" / "logo-512.png")


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def guess_type(self, path: str) -> str:
        # Los servlets de SGSS no tienen extensión .html
        if "/sgss/servlet/" in path and not os.path.splitext(path)[1]:
            return "text/html; charset=utf-8"
        return super().guess_type(path)

    def log_message(self, format: str, *args) -> None:
        pass


def main() -> int:
    mock_dir = Path(tempfile.mkdtemp(prefix="essi_mock_"))
    user_data = Path(tempfile.mkdtemp(prefix="essi_profile_"))
    create_mock_site(mock_dir)

    handler = functools.partial(QuietHandler, directory=str(mock_dir))
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()

    base_url = f"http://127.0.0.1:{port}"
    errors: list[str] = []

    try:
        with sync_playwright() as p:
            ctx = p.chromium.launch_persistent_context(
                str(user_data),
                channel="chromium",
                headless=True,
                args=[
                    f"--disable-extensions-except={EXT_DIR}",
                    f"--load-extension={EXT_DIR}",
                ],
            )
            sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event("serviceworker", timeout=10000)
            ext_id = sw.url.split("/")[2]
            print(f"[INFO] Extensión cargada ({ext_id}) · versión esperada {EXPECTED_VER_TAG}")

            # 1. Popup: versión y enlace a GitHub
            popup = ctx.new_page()
            popup.goto(f"chrome-extension://{ext_id}/popup.html", wait_until="domcontentloaded")
            popup.wait_for_timeout(300)
            ver_txt = popup.locator(".ver").inner_text().strip()
            gh_href = popup.locator('a[href="https://github.com/Stanyyer/essi-tools"]').get_attribute("href")
            icon_toggle_count = popup.locator("[data-icon]").count()
            support_txt = popup.locator("#btn_open_support").inner_text().strip()
            assert ver_txt == EXPECTED_VER_TAG, f"Versión esperada {EXPECTED_VER_TAG}, encontrada {ver_txt}"
            assert gh_href == "https://github.com/Stanyyer/essi-tools", f"Enlace a GitHub inválido: {gh_href}"
            assert icon_toggle_count == 0, f"No debería existir selector Noto/3D en popup, encontrados: {icon_toggle_count}"
            assert support_txt == "Apoyar", f"Etiqueta inesperada en pie del popup: {support_txt}"
            print(f"[PASS] Popup: versión {ver_txt}, sin selector Noto/3D y enlace a GitHub")

            # 2 y 3a. Auto-Receta en vista histórica + redimensionado inferior izquierdo
            hist = ctx.new_page()
            hist.set_viewport_size({"width": 1280, "height": 800})
            hist.on("pageerror", lambda e: errors.append(f"hrecetaregmed: {e}"))
            hist.goto(f"{base_url}/sgss/servlet/hrecetaregmed", wait_until="networkidle")
            hist.wait_for_selector("#ar-panel", timeout=10000)
            if hist.locator("#ar-panel.ar-minimized").count() > 0:
                hist.locator("#ar-mini-bolt").click()
                hist.wait_for_timeout(250)

            ar_resize = hist.evaluate("""() => {
                const p = document.getElementById('ar-panel');
                const h = document.getElementById('ar-resize-handle');
                const pr = p.getBoundingClientRect();
                const hr = h.getBoundingClientRect();
                return {
                    cssResize: getComputedStyle(p).resize,
                    panelW: pr.width,
                    handleLeftOffset: hr.left - pr.left,
                    handleBottomOffset: pr.bottom - hr.bottom,
                    cx: hr.left + hr.width / 2,
                    cy: hr.top + hr.height / 2,
                };
            }""")
            assert ar_resize["cssResize"] == "none", f"Auto-Receta aún tiene resize nativo: {ar_resize}"
            assert ar_resize["handleLeftOffset"] <= 16 and ar_resize["handleBottomOffset"] <= 16, f"Asa mal ubicada: {ar_resize}"
            hist.mouse.move(ar_resize["cx"], ar_resize["cy"])
            hist.mouse.down()
            hist.mouse.move(ar_resize["cx"] - 80, ar_resize["cy"], steps=5)
            hist.mouse.up()
            hist.wait_for_timeout(200)
            new_ar_w = hist.evaluate("() => Math.round(document.getElementById('ar-panel').getBoundingClientRect().width)")
            saved_ar_w = hist.evaluate("() => localStorage.getItem('ar_panel_width_v3')")
            assert new_ar_w >= ar_resize["panelW"] + 60, f"Fallo al ensanchar Auto-Receta: {ar_resize['panelW']} -> {new_ar_w}"
            assert saved_ar_w == f"{new_ar_w}px", f"Ancho no guardado en localStorage: {saved_ar_w}"
            print(f"[PASS] Auto-Receta: asa inferior izquierda ({round(ar_resize['panelW'])} -> {new_ar_w}px)")

            # Clonar receta histórica con Re-recetar desde ESSI
            hist.locator("#ar-btn-menu").click()
            hist.wait_for_timeout(200)
            hist.locator("#ar-menu-represcribe").click()
            hist.wait_for_timeout(400)
            cloned = hist.evaluate("""() => {
                const raw = localStorage.getItem('ar_rerecetar_handoff_v1');
                return raw ? JSON.parse(raw) : null;
            }""")
            assert cloned and len(cloned["items"]) == 3, f"Se esperaban 3 medicamentos clonados: {cloned}"
            assert [x["codigo"] for x in cloned["items"]] == ["010400009", "010400023", "010400029"]
            assert [x["cantidad"] for x in cloned["items"]] == ["3", "3", "2"]
            assert [x["dias"] for x in cloned["items"]] == ["7", "7", "7"]
            assert cloned["items"][0]["indicacion"] == "INDICACION DE EJEMPLO 1"
            assert cloned["items"][2]["indicacion"] == "INDICACION DE EJEMPLO 3"

            hist.locator("#ar-btn-smart").click()
            hist.wait_for_timeout(200)
            st_txt = hist.locator("#ar-status-text").inner_text()
            assert "Solo lectura" in st_txt or "clonados" in st_txt, f"Faltó aviso de solo lectura: {st_txt}"
            print("[PASS] Auto-Receta: Re-recetar histórico clonó 3 medicamentos con guardia de solo lectura")

            # 4a. Icono 3D en menú de Auto-Receta
            hist.locator("#ar-btn-menu").click()
            hist.wait_for_timeout(200)
            ar_menu_info = hist.evaluate("""() => {
                const el = document.getElementById('ar-menu-pack-name');
                return { text: el.textContent, hasImg: Boolean(el.querySelector('img')) };
            }""")
            assert ar_menu_info["hasImg"] and "⚡" not in ar_menu_info["text"], f"Menú sin icono 3D: {ar_menu_info}"
            print("[PASS] Auto-Receta: rayo 3D/oficial en menú BORRADOR")

            # 2b. Entrega automática entre pestañas hacia hregrecetaemer
            rx_new = ctx.new_page()
            rx_new.set_viewport_size({"width": 1280, "height": 800})
            rx_new.on("pageerror", lambda e: errors.append(f"hregrecetaemer: {e}"))
            rx_new.goto(f"{base_url}/sgss/servlet/hregrecetaemer", wait_until="networkidle")
            rx_new.wait_for_selector("#ar-panel", timeout=10000)
            rx_new.wait_for_timeout(400)
            handoff_items = rx_new.evaluate("""() => {
                const key = Object.keys(sessionStorage).find(k => k.startsWith('ar_temp_items_'));
                return key ? JSON.parse(sessionStorage.getItem(key)) : null;
            }""")
            assert handoff_items and len(handoff_items) == 3, f"Falló entrega entre pestañas: {handoff_items}"
            assert [x["codigo"] for x in handoff_items] == ["010400009", "010400023", "010400029"]
            print("[PASS] Auto-Receta: entrega entre pestañas cargó 3 medicamentos en BORRADOR")

            # 2c. Auto-Receta: clic derecho en pestaña renombra preservando orden y protege BORRADOR
            rx_new.evaluate("""() => {
                localStorage.setItem('ar_custom_packs_v3', JSON.stringify({
                    'PACK_UNO': [{ codigo: '010050035', cantidad: '6', dias: '3', indicacion: 'RP', omitido: false }],
                    'PACK_DOS': [{ codigo: '010400009', cantidad: '3', dias: '3', indicacion: 'RP', omitido: false }]
                }));
            }""")
            rx_new.reload(wait_until="networkidle")
            rx_new.wait_for_selector("#ar-panel", timeout=10000)
            if rx_new.locator("#ar-panel.ar-minimized").count() > 0:
                rx_new.locator("#ar-mini-bolt").click()
                rx_new.wait_for_timeout(200)
            rx_new.locator("#ar-tabs-container button", has_text="PACK_UNO").click(button="right")
            rx_new.wait_for_selector("#ar-dialog-modal", state="visible", timeout=5000)
            rx_new.locator("#ar-dialog-input").fill("PACK_EDITADO")
            rx_new.locator("#ar-dialog-ok").click()
            rx_new.wait_for_timeout(200)
            ar_tabs_after = rx_new.evaluate("""() => {
                const btns = Array.from(document.querySelectorAll('#ar-tabs-container > button.ar-tab-btn'));
                return btns.map(b => b.textContent.trim()).filter(t => t && t !== '+' && t.length > 0);
            }""")
            ar_keys_after = rx_new.evaluate("() => Object.keys(JSON.parse(localStorage.getItem('ar_custom_packs_v3') || '{}'))")
            assert ar_keys_after == ["PACK_EDITADO", "PACK_DOS"], f"Orden/keys inesperados en AR: {ar_keys_after}"
            assert ar_tabs_after[:2] == ["PACK_EDITADO", "PACK_DOS"], f"Pestañas AR inesperadas: {ar_tabs_after}"
            rx_new.locator("#ar-tabs-container button", has_text="BORRADOR").click(button="right")
            rx_new.wait_for_timeout(150)
            ar_dlg_open = rx_new.evaluate("() => getComputedStyle(document.getElementById('ar-dialog-modal')).display !== 'none'")
            assert not ar_dlg_open, "BORRADOR no debe abrir diálogo de renombrar en Auto-Receta"
            print("[PASS] Auto-Receta: clic derecho renombra preservando orden y protege BORRADOR")

            # 3b y 4b. Auto-Laboratorio: asa inferior izquierda + rayo 3D en menú
            lab = ctx.new_page()
            lab.set_viewport_size({"width": 1280, "height": 800})
            lab.on("pageerror", lambda e: errors.append(f"hsolexaauxformhosemev2: {e}"))
            lab.goto(f"{base_url}/sgss/servlet/hsolexaauxformhosemev2", wait_until="networkidle")
            lab.wait_for_selector("#al-panel", timeout=10000)
            if lab.locator("#al-panel.al-minimized").count() > 0:
                lab.locator("#al-mini-bolt").click()
                lab.wait_for_timeout(250)
            al_resize = lab.evaluate("""() => {
                const p = document.getElementById('al-panel');
                const h = document.getElementById('al-resize-handle');
                const pr = p.getBoundingClientRect();
                const hr = h.getBoundingClientRect();
                return {
                    cssResize: getComputedStyle(p).resize,
                    panelW: pr.width,
                    handleLeftOffset: hr.left - pr.left,
                    handleBottomOffset: pr.bottom - hr.bottom,
                    cx: hr.left + hr.width / 2,
                    cy: hr.top + hr.height / 2,
                };
            }""")
            assert al_resize["cssResize"] == "none", f"Auto-Lab aún tiene resize nativo: {al_resize}"
            assert al_resize["handleLeftOffset"] <= 16 and al_resize["handleBottomOffset"] <= 16, f"Asa Lab mal ubicada: {al_resize}"
            lab.mouse.move(al_resize["cx"], al_resize["cy"])
            lab.mouse.down()
            lab.mouse.move(al_resize["cx"] - 70, al_resize["cy"], steps=5)
            lab.mouse.up()
            lab.wait_for_timeout(200)
            new_al_w = lab.evaluate("() => Math.round(document.getElementById('al-panel').getBoundingClientRect().width)")
            assert new_al_w >= al_resize["panelW"] + 50, f"Fallo al ensanchar Auto-Lab: {al_resize['panelW']} -> {new_al_w}"
            lab.locator("#al-btn-menu").click()
            lab.wait_for_timeout(200)
            al_menu_info = lab.evaluate("""() => {
                const el = document.getElementById('al-menu-pack-name');
                return { text: el.textContent, hasImg: Boolean(el.querySelector('img')) };
            }""")
            assert al_menu_info["hasImg"] and "⚡" not in al_menu_info["text"], f"Menú Lab sin icono 3D: {al_menu_info}"
            print(f"[PASS] Auto-Lab: asa inferior izquierda ({round(al_resize['panelW'])} -> {new_al_w}px) y rayo 3D")

            # 4b2. Auto-Lab: clic derecho en pestaña renombra preservando orden y protege BORRADOR
            lab.locator("#al-menu-close").click()
            lab.wait_for_timeout(150)
            lab.evaluate("""() => {
                localStorage.setItem('al_custom_packs', JSON.stringify({
                    'LAB_UNO': [{ codigo: '85025', nombre: 'HEMOGRAMA', indicacion: '', omitido: false }],
                    'LAB_DOS': [{ codigo: '82251', nombre: 'BILIRRUBINA', indicacion: '', omitido: false }]
                }));
            }""")
            lab.reload(wait_until="networkidle")
            lab.wait_for_selector("#al-panel", timeout=10000)
            if lab.locator("#al-panel.al-minimized").count() > 0:
                lab.locator("#al-mini-bolt").click()
                lab.wait_for_timeout(200)
            lab.locator("#al-tabs-container button", has_text="LAB_UNO").click(button="right")
            lab.wait_for_selector("#al-rename-modal", state="visible", timeout=5000)
            lab.locator("#al-rename-input").fill("LAB_EDITADO")
            lab.locator("#al-rename-ok").click()
            lab.wait_for_timeout(200)
            al_keys_after = lab.evaluate("() => Object.keys(JSON.parse(localStorage.getItem('al_custom_packs') || '{}'))")
            assert al_keys_after == ["LAB_EDITADO", "LAB_DOS"], f"Orden/keys inesperados en AL: {al_keys_after}"
            lab.locator("#al-tabs-container button", has_text="BORRADOR").click(button="right")
            lab.wait_for_timeout(150)
            al_ren_open = lab.evaluate("() => getComputedStyle(document.getElementById('al-rename-modal')).display !== 'none'")
            assert not al_ren_open, "BORRADOR no debe abrir diálogo de renombrar en Auto-Lab"
            print("[PASS] Auto-Lab: clic derecho renombra preservando orden y protege BORRADOR")

            # 4c. Auto-Lab: advertencia #TXB_MSG de resultado previo -> 2.º clic automático en Grabar
            lab.evaluate("""() => {
                const cod = document.getElementById('_CPSCOD');
                if (cod) cod.value = '';
                const inp = document.querySelector('#al-lista input[data-kind="codigo"], #al-lista .al-cod-input, #al-lista input[type="text"]');
                if (inp) {
                    inp.value = '82251';
                    inp.dispatchEvent(new Event('input', { bubbles: true }));
                    inp.dispatchEvent(new Event('change', { bubbles: true }));
                }
            }""")
            lab.wait_for_timeout(200)
            # Asegurar que el ítem 82251 esté en la lista actual si el selector del editor difiere
            lab_items = lab.evaluate("""() => {
                const k = Object.keys(localStorage).find(x => x === 'al_custom_packs');
                const sk = Object.keys(sessionStorage).find(x => x.startsWith('al_items_'));
                return sk ? JSON.parse(sessionStorage.getItem(sk)) : null;
            }""")
            if not lab_items or not any(str(x.get("codigo", "")) == "82251" for x in lab_items):
                lab.evaluate("""() => {
                    const sk = Object.keys(sessionStorage).find(x => x.startsWith('al_items_'));
                    const arr = [{ codigo: '82251', nombre: 'BILIRRUBINA; TOTAL Y DIRECTA', indicacion: '', omitido: false }];
                    if (sk) sessionStorage.setItem(sk, JSON.stringify(arr));
                    localStorage.setItem('al_custom_packs', JSON.stringify({ '⚡ TEMP': arr }));
                }""")
                lab.reload(wait_until="networkidle")
                lab.wait_for_selector("#al-panel", timeout=10000)
                if lab.locator("#al-panel.al-minimized").count() > 0:
                    lab.locator("#al-mini-bolt").click()
                    lab.wait_for_timeout(200)
            lab.locator("#al-btn-smart").click()
            lab.wait_for_timeout(2200)
            grabar_clicks = lab.evaluate("() => window.__grabarClicks || 0")
            cod_after = lab.evaluate("() => document.getElementById('_CPSCOD').value")
            btn_smart_txt = lab.locator("#al-btn-smart").inner_text()
            assert grabar_clicks == 2, f"Se esperaban 2 clics automáticos en Grabar por #TXB_MSG, hubo {grabar_clicks}"
            assert cod_after == "", f"El campo _CPSCOD no se limpió tras el 2.º clic: {cod_after}"
            assert "omitidos" not in btn_smart_txt.lower(), f"El examen no debió omitirse: {btn_smart_txt}"
            print(f"[PASS] Auto-Lab: advertencia #TXB_MSG confirmada automáticamente ({grabar_clicks} clics en Grabar)")

            # 4d. Auto-Receta NO debe montarse en hviewatenactmed, hepicrisis ni pantallas con _MATCOD oculto
            for non_rec_route in ("hviewatenactmed", "hepicrisis", "hresumen_clinico"):
                hv = ctx.new_page()
                hv.set_viewport_size({"width": 1280, "height": 800})
                hv.on("pageerror", lambda e, r=non_rec_route: errors.append(f"{r}: {e}"))
                hv.goto(f"{base_url}/sgss/servlet/{non_rec_route}", wait_until="networkidle")
                hv.wait_for_timeout(1200)
                assert hv.locator("#ar-panel").count() == 0, f"Auto-Receta no debe mostrarse en {non_rec_route}"
                hv.close()
            print("[PASS] Auto-Receta: oculta correctamente en hviewatenactmed, hepicrisis y vistas no editables")

            # 4e. Manual: sección FAQ y panel desplegable #support-drawer con QR 784x784
            man = ctx.new_page()
            man.on("pageerror", lambda e: errors.append(f"manual.html: {e}"))
            man.goto(f"chrome-extension://{ext_id}/manual.html#faq", wait_until="load")
            man.wait_for_timeout(300)
            faq_count = man.locator("#faq details.faq-item").count()
            assert faq_count >= 6, f"Se esperaban >= 6 preguntas frecuentes en #faq, encontradas: {faq_count}"
            assert man.evaluate("() => document.getElementById('support-drawer').hidden === true"), "El drawer de apoyo debe iniciar oculto en manual.html"
            man.locator("#btn-toggle-support").click()
            man.wait_for_timeout(200)
            assert man.evaluate("() => document.getElementById('support-drawer').hidden === false"), "El drawer de apoyo debe abrirse al hacer clic en manual.html"
            qr_ok = man.evaluate("""() => {
                const img = document.querySelector('#support-drawer img[src="icons/yape-qr.png"]');
                return Boolean(img && img.complete && img.naturalWidth === 784 && img.naturalHeight === 784);
            }""")
            assert qr_ok, "icons/yape-qr.png no cargó en resolución 784x784 en manual.html"
            print(f"[PASS] Manual: FAQ ({faq_count} ítems) y drawer desplegable con QR 784x784")

            # 4f. index.html: panel desplegable #support-drawer con QR 784x784
            idx = ctx.new_page()
            idx.on("pageerror", lambda e: errors.append(f"index.html: {e}"))
            idx.goto(f"{base_url}/index.html", wait_until="load")
            idx.wait_for_timeout(250)
            assert idx.evaluate("() => document.getElementById('support-drawer').hidden === true"), "El drawer de apoyo debe iniciar oculto en index.html"
            idx.locator("#btn-toggle-support").click()
            idx.wait_for_timeout(200)
            assert idx.evaluate("() => document.getElementById('support-drawer').hidden === false"), "El drawer de apoyo debe abrirse al hacer clic en index.html"
            idx_qr_ok = idx.evaluate("""() => {
                const img = document.querySelector('#support-drawer img[src="icons/yape-qr.png"]');
                return Boolean(img && img.complete && img.naturalWidth === 784 && img.naturalHeight === 784);
            }""")
            assert idx_qr_ok, "icons/yape-qr.png no cargó en resolución 784x784 en index.html"
            print("[PASS] index.html: rediseño cargado y drawer desplegable con QR 784x784")

            # 5. Monitor de Tópico: radios compartidos Pendientes -> Atendidos -> Pendientes
            mon = ctx.new_page()
            mon.set_viewport_size({"width": 1280, "height": 800})
            mon.on("pageerror", lambda e: errors.append(f"hbusatentopico: {e}"))
            mon.goto(f"{base_url}/sgss/servlet/hbusatentopico", wait_until="networkidle")
            mon.wait_for_selector("#sgss-open-v22", timeout=10000)
            mon.locator("#sgss-open-v22").click()
            mon.wait_for_timeout(1200)
            c_init = mon.locator("#sgss-panel-v22 .count").inner_text().strip()
            assert c_init != "--" and c_init.endswith("s"), f"Monitor bloqueado al iniciar en Pendientes: {c_init}"
            mon.locator("#r_aten").click()
            mon.wait_for_timeout(1100)
            c_aten = mon.locator("#sgss-panel-v22 .count").inner_text().strip()
            assert c_aten == "--", f"Se esperaba '--' en modo Atendidos: {c_aten}"
            mon.locator("#r_pend").click()
            mon.wait_for_timeout(2800)
            c_back = mon.locator("#sgss-panel-v22 .count").inner_text().strip()
            log_txt = mon.locator("#sgss-panel-v22 .sgss-log").inner_text()
            assert c_back.endswith("s") and int(c_back[:-1]) <= 29, f"Contador no se reanudó: {c_back}"
            assert "NUEVO" not in log_txt, f"Falsa alerta NUEVO tras cambiar radios: {log_txt}"
            print(f"[PASS] Monitor de Tópico: transición limpia ({c_init} -> {c_aten} -> {c_back}) sin falsas alertas")

            ctx.close()

            # 6. Puente ntfy.html en iPhone Safari vs Android
            browser = p.chromium.launch(channel="chromium", headless=True)
            ios_page = browser.new_page(
                user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1"
            )
            ios_page.goto(f"{base_url}/ntfy.html#t=essi-1226-am-pediatria1-abcd1234&n=PEDIATRIA%201", wait_until="load")
            assert ios_page.evaluate("() => getComputedStyle(document.getElementById('btn_open_app')).display") == "none"
            assert "btn-primary" in (ios_page.locator("#btn_copy").get_attribute("class") or "")
            assert ios_page.evaluate("() => getComputedStyle(document.getElementById('platform_note')).display") == "block"

            and_page = browser.new_page(
                user_agent="Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36"
            )
            and_page.goto(f"{base_url}/ntfy.html#t=essi-1226-am-pediatria1-abcd1234&n=PEDIATRIA%201", wait_until="load")
            and_href = and_page.locator("#btn_open_app").get_attribute("href") or ""
            assert and_page.evaluate("() => getComputedStyle(document.getElementById('btn_open_app')).display") != "none"
            assert and_href.startswith("ntfy://")
            assert "btn-primary" in (and_page.locator("#btn_open_app").get_attribute("class") or "")
            browser.close()
            print("[PASS] ntfy.html: iPhone Safari prioriza Copiar; Android mantiene ntfy://")

            assert not errors, f"Errores JS detectados en consola: {errors}"
            print("[PASS] Cero errores de página (pageerror) durante toda la prueba")
            return 0
    finally:
        httpd.shutdown()
        shutil.rmtree(mock_dir, ignore_errors=True)
        shutil.rmtree(user_data, ignore_errors=True)


if __name__ == "__main__":
    raise SystemExit(main())
