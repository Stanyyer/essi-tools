# Historial y Fases — ESSI Tools

## Fase 1 — Simulador Local Multi-Pantalla (Completada)
- [x] `simulador/simulador-sgss-v4.html` con 6 vistas alineadas al contrato real `docs/sgss_mapa_genexus.json` (`W0077MIGRILLA`, `W0184_SOLEXDCPSCOD`, `W0062MIGRID`, `#_ATENHOS*`).

## Fase 2 — Monitor de Tópico, Privacidad y Popup (Completada)
- [x] Corrección de bugs en `modules/monitor-topico.js`: recarga POST en `#IMAGE3`, expiración diaria de `START_TS`/`seenMap` y soporte de documentos no estándar mediante **Acto Médico** (`ADMEMEACTMEDNUM_`).
- [x] Filtro estricto cero PII en `background.js` y **rotación automática de canal `ntfy.sh` por guardia (08:00 y 20:00)** con código QR SVG 100 % offline (`modules/qr-offline.js`) en Popup y Monitor.
- [x] Apariencia global centralizada en el Popup (4 temas, iconos Noto/3D, sonido) y respaldo JSON unificado.

## Fase 3 — Auto-Laboratorio/Imágenes y HUD Clínico (Completada)
- [x] `modules/auto-laboratorio.js` (`v2.3`): soporte Estado 1 y Estado 2 Web Component dinámico, catálogos enriquecidos (`laboratorio.json` 1,443 ítems, `imagenes.json` 1,062 ítems), alineación exacta de grilla, re-anclaje en esquina y eliminación directa con `×` en la pestaña activa.
- [x] `modules/hud-clinico.js` (`v9.1`): oculto hasta `Ctrl + Espacio`, cierre con `×` arriba, detección automática de servicio/estación (Emergencia, Pediatría, Neonatología) y editor inline de plantillas SOAP / Examen Físico.

## Fase 4 — Mejoras Quirúrgicas de Auto-Receta y Uniformidad (v2.2.0 — Completada)
- [x] Presets extraídos a `data/presets_receta.json`, selectores GeneXus centralizados y exclusión de `hbusmatselreccas`.
- [x] Fix doble clic en pestañas, blindaje de confirmación en `table[id$="MIGRILLA"]`, lectura de `#_SALACT` + fix off-by-one con toast explícito.
- [x] Modo Continuidad / Re-recetar desde SGSS, etiqueta de origen en `⚡ Borrador`, memoria de correcciones + borde ámbar en Varita, resaltado Tall Man LASA en el buscador, re-anclaje en esquina, accesibilidad y limpieza de microcopy.

## Fase 5 — Accesibilidad Clínica, Nombres Claros y Kit de Tienda (v2.3.0 — Completada)
- [x] Renombrado amigable: **Editor Clínico** (antes HUD), **Avisos de Tópico** (antes Monitor), **`⚡ BORRADOR`** (1 clic abre la lista directo), `Cargar` (en vez de inyectar), `Sin datos del paciente` y `Guardar/Restaurar respaldo`.
- [x] Mini-guía inicial de 3 pasos en el Popup (descartable), mensajes accionables de stock/bloqueo y soporte para `prefers-reduced-motion`.
- [x] Nuevo icono vectorial de marca (`icons/icon16/48/128.png`), política de privacidad (`PRIVACY.md`) y kit de publicación Chrome Web Store / Edge Add-ons (`docs/TIENDA_Y_DIFUSION.md`).

## Fase 6 — Pulido Visual, Paquetes Opcionales y Editor Clínico Multi-Servicio (v2.4.0 — Completada)
- [x] Uniformidad entre Auto-Receta y Auto-Lab/Imágenes: agarre `⋮⋮` centrado, botones `⚙️`/`—` alineados, sombras en `.al-ico-img`, botón `↺` unificado y `BORRADOR` en mayúsculas sin truncado con `.`.
- [x] Exactamente **6 filas visibles** (`min(196px, 34vh)`), techo de pestañas (`92px`), `tabular-nums`, animaciones funcionales (`fade-in`, `done-flash`, `err-shake`, `busy-pulse`), `shimmer` solo en fila cargando y debounce `350 ms` en el botón principal.
- [x] Inicio limpio por defecto (solo `⚡ BORRADOR` abierto) + botón opcional **`📦 Cargar paquetes sugeridos`** en `⚙️`, nombres de paquetes completos y cero `.json` visible.
- [x] **Editor Clínico** ampliado a **7 especialidades** con selector desplegable compacto e interruptor **`[ V | M ]`** (Varón / Mujer) + detección de sexo de solo lectura y botón `?`.
- [x] Emojis amigables recuperados en menús, guías, Popup y `README.md` (con sección técnica colapsable).

## Fase 7 — Fix Layout, Fuentes Offline y Renombrado Final (v2.5.0 — Completada)
- [x] Corregido recorte de botones (`max-width: 145px` limitado únicamente a `#ar-tabs-container .ar-tab-btn` y `#al-tabs-container .al-tab-btn`).
- [x] Fuentes offline integradas en `data/fonts/` y tema Claro luminoso (`#ffffff`).
- [x] Renombrado final: **Auto-Imágenes**, **EDITOR DE TEXTO** y **MONITOR DE TÓPICO** (sin emojis, `Mutear`/`Quitar mute`, `Actualizar`, `Generar QR`, `Probar`, `Reset`).

## Fase 8 — Tipografía Clínica, Popup Sobrio y 9 Perfiles Emerg./Hosp. (v2.6.0 — Completada)
- [x] Fuentes offline actualizadas a **IBM Plex Sans** (UI, listas, menús y guías rápidas compactas) + **JetBrains Mono** (códigos SAP/CPS, contadores, atajos y registro del monitor).
- [x] Popup rediseñado con estética sobria y profesional (sin emojis ni cabecera ECG), con interruptores independientes para **Auto-Laboratorio** (`mod_lab`) y **Auto-Imágenes** (`mod_img`).
- [x] **Editor de Texto (`v9.4`):** SOAP simplificado y fijo `(S)(O)(A)(P)` (no editable), y **9 perfiles reales de Examen Físico** (*Emergencia Adulto, Medicina Interna, Cirugía General, Posoperado, Ginecología, Obstetricia, Pediatría, Neonatología y Adulto Hospitalizado*) organizados con modo **Emerg.** (resumido) vs **Hosp.** (completo).
- [x] Limpieza de paréntesis innecesarios y exceso de emojis en menús, etiquetas y manuales; títulos en mayúsculas negrita (`AUTO-RECETA`, `AUTO-LABORATORIO`, `AUTO-IMÁGENES`, `EDITOR DE TEXTO`, `MONITOR DE TÓPICO`) y paleta índigo unificada.
