# Roadmap — ESSI Tools (Suite Clínica SGSS / ESSI)

## Fase 1 — Entorno Local de Pruebas (COMPLETADA)
- [x] Creado `simulador/simulador-sgss-v4.html` (6 vistas: Receta, Patología Clínica, Imagenología, Anatomía Patológica, Atención Médica y Lista de Tópico) y alineado al contrato real `docs/sgss_mapa_genexus.json` (`W0077MIGRILLA`, `W0184_SOLEXDCPSCOD`, `W0062MIGRID`, `#_ATENHOS*`).

## Fase 2 — Monitor de Tópico + Privacidad + Popup + QR Offline (COMPLETADA)
- [x] **Corregidos los 3 bugs raíz en `modules/monitor-topico.js`**:
  1. Recarga completa POST GeneXus en `#IMAGE3` ya no es absorbida por `seedSeenFromCurrent()`.
  2. Expiración diaria de `START_TS` + `seenMap` con TTL de 24h y protección de filas visibles (`MAX_SEEN: 2500`).
  3. Soporte para DNI, CE, Pasaporte, RN y documentos no estándar + calibración automática cuando la tabla arranca vacía.
- [x] **Contrato real SGSS (`hbusatentopico`)**: soporte prioritario de grilla dinámica `table[id$="MIGRID"]` (`W0062MIGRID`) y clave única por **Acto Médico** (`input[name*="ADMEMEACTMEDNUM_"]`), sin leer nunca atributos `onclick` con PII (`FUGAPACIENTE`).
- [x] Garantizado **cero PII** en `ntfy.sh` (`background.js`) + alertas locales (`chrome.notifications`) + audio offline.
- [x] `popup.html` / `popup.js` + `modules/qr-offline.js` + `modules/presets-bridge.js`: apariencia global en vivo (4 temas + Noto/3D + sonido), generación de tópico de turno con fecha/hora y **código QR SVG 100% offline**, botón de prueba y **Exportar / Importar JSON** completo.

## Fase 3 — Maduración de Módulos Clínicos (COMPLETADA)
- [x] **`modules/auto-laboratorio.js` (v2.2)**:
  - Soporte completo para **Estado 1** (`#_CPSCOD`, `#_SOLEXDIND`, `BTN_GRABAR`) y **Estado 2 Web Component dinámico** (`input[id$="_SOLEXDCPSCOD"]`, `textarea[id$="_SOLEXDIND"]`, `input[name$="INGRESAR"]`, `table[id$="MIGRILLA"]`).
  - Detección segura de área visible (**Patología Clínica** vs. **Imagenología** vs. **Anatomía Patológica**, ignorando nodos ocultos compartidos).
  - Catálogos enriquecidos `data/laboratorio.json` (1,443 ítems con `CORTO`, `ALIAS`, `MUESTRA`, `PESO`, incluyendo `B0070`, `86140`, `84132`, `84295`, `85610`, `85730`) y `data/imagenes.json` (1,062 ítems con `CORTO`, `ALIAS`, `MODALIDAD`, `CONTRASTE`, `PESO`) + aprendizaje por frecuencia local.
  - Paridad total con Auto-Receta: 4 temas, iconos Noto/3D, selección estilo Windows, `Ctrl+C/V`, fusión 1-clic, `Ctrl+Z/Y`, cola diferencial, indicaciones por examen y atajo `Alt+A`.
- [x] **`modules/hud-clinico.js` (v9.0)**:
  - Plantillas **SOAP** y **Examen Físico** personalizables por servicio (**Emergencia**, **Pediatría**, **Neonatología**) con selector rápido y editor inline.
  - Persistencia en `chrome.storage.local` e integración total con Exportar / Importar JSON del Popup.
  - Montaje inteligente: solo inyecta controles donde existen textareas clínicos (`hatencmedhospv2*`, `hatencemetopicov2*`), evitando nodos residuales en `hbusatentopico`.

## Fase 4 — Limpieza Quirúrgica y Fixes Hospitalarios de Auto-Receta (v2.1.0 — COMPLETADA)
- [x] Extraídos los paquetes clínicos por defecto de `modules/auto-receta.js` a `data/presets_receta.json` (cargado offline vía `chrome.runtime.getURL`).
- [x] Selectores GeneXus agrupados en `SELECTORS` al inicio y eliminadas cabeceras/URLs/APIs residuales de Tampermonkey/Gist.
- [x] **Fix hospitalario 1:** Bloqueada la inyección de `auto-receta.js` dentro del popup de farmacia `hbusmatselreccas` (tanto por `exclude_matches` en `manifest.json` como por validación DOM en `init()`).
- [x] **Fix hospitalario 2:** Corregido el bug *off-by-one* de errores de stock/almacén bloqueado (atribución exacta al SAP fallido, filtrado de mensajes de éxito `"Receta se grabó con éxito"` en `.ErrorViewer`, marcado visual rojo `.is-error` exacto y **toast flotante explícito** visible incluso durante Fast-Path Boot minimizado).
