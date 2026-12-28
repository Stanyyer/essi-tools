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

## Fase 9 — Estabilidad en Producción SGSS, Respaldo Fiable y Monitor por Tópico/Turno (v2.7.0 — Completada)
- [x] **Seguridad y aislamiento MV3 (`manifest.json`, `background.js`):** `web_accessible_resources` restringido a orígenes explícitos de SGSS/local, `presets-bridge.js` en `all_frames: true` con guarda `IS_TOP_FRAME`, mutex `ensureShiftTopicInFlight` contra carreras de rotación `08:00 / 20:00`, cabeceras ASCII saneadas y timeout `8 s` (`AbortController`) en `ntfy.sh`.
- [x] **Respaldo sin fallos en Chrome (`popup.html`, `popup.js`, `modules/presets-bridge.js`):** flujo de importación en pestaña dedicada (`popup.html?import=1`) para evitar el cierre del selector de archivos en popups de Chrome, soporte *drag-and-drop* en `#backup_card`, compatibilidad con respaldos v4 y planos de Auto-Receta, y refresco en vivo mediante `sgss-presets-imported`.
- [x] **Auto-Receta (`v42.2`):** encabezado fijo en lista (`sticky`), cancelación limpia por generación (`runGeneration` + `waitCancelable`), espera de carga GeneXus (`waitForDocumentComplete`), confirmación SAP en grilla hasta `8 s`, limpieza de indicaciones en modo Detalle, filtro de tablas `GRIDKIT`/ocultas, guarda de atajos dentro del panel, confirmación en `¿Deseas cargar paquetes base?` y detención segura al desactivar el módulo.
- [x] **Auto-Laboratorio / Auto-Imágenes (`v2.7`):** detección autoritativa de área por `_SOLEXATIPEXACOD`, filtrado de tablas ignorables, confirmación real de guardado (`6 s`), observación diferida de `_CPSCOD` (`lazyObserver`) y activación/desactivación en vivo de `mod_lab` / `mod_img`.
- [x] **Editor de Texto (`v9.4`):** copia borrador (`draftTemplates`) para que Cancelar descarte cambios, respeto estricto de `maxlength` en `safeInsertText`, alineación mejorada del contador fantasma, guarda de atajos en campos de formulario y arranque/apagado en vivo de `mod_hud`.
- [x] **Monitor de Tópico (`v2.7`):** estado aislado por tópico (`_TOPEMECOD`), expiración por turno (`08:00 / 20:00`), fusión multi-pestaña de `seenMap`, desbloqueo de audio al primer gesto, observador acotado a la tabla y corrección de visibilidad/reactivación en vivo al alternar `mod_monitor`.

## Fase 10 — Identidad Visual, Alineación Exacta y Lenguaje ESSI (v2.8.0 — Completada)
- [x] **Nuevo sistema de logos (`icons/icon16/48/128.png` + `icons/logo-popup.png`):** icono squircle índigo degradado + cruz blanca + rayo dorado en la barra de Chrome/Edge, y variante squircle blanco + cruz degradada + rayo negativo dentro del encabezado degradado del Popup.
- [x] **Cabecera con degradado en Popup (`popup.html`):** barra de título degradada adaptada a cada tema (Claro, Oscuro, Teal y Win95).
- [x] **Alineación exacta de columnas:** en Auto-Laboratorio/Imágenes se movió `.al-grid-header` dentro de `#al-lista-scroll` con `position: sticky` para compartir el ancho exacto haya o no scrollbar; en Auto-Receta se amplió `CANT`/`DÍAS` a `38px` y se igualaron `padding` y `border-left` entre cabecera y filas.
- [x] **Unificación de iconos (`34 / 34` oficiales):** fusionados `🪄`, `🩻`, `🐢`, `📦`, `📄` y `🔁` en `data/iconos_essalud.json` (Noto + Fluent 3D), retirados los SVG parcheados de la varita y radiografía, tamaños unificados y cabeceras en mayúsculas homogéneas.
- [x] **Terminología 100 % ESSI:** reemplazadas todas las menciones visibles de `SGSS` por `ESSI` en interfaz, notificaciones, manuales y documentación (preservando intactas las URLs técnicas `sgss.essalud/*` y las claves internas de almacenamiento).

## Fase 11 — Auditoría v2.9, Editor con Snippets, Manual Biblioteca y Nube (v3.0.0 — Completada)
- [x] **Fusión y correcciones de auditoría (`v2.9.0` → `v3.0.0`):** incorporadas las mejoras probadas en hospital (detección `Pendientes`/`Atendidos`, canales `ntfy` aislados por tópico, `ntfy.html`, salto de ítems con error GeneXus en Auto-Laboratorio, aviso no bloqueante de saldo 0 en Auto-Receta, `B0144`/`82706` y plantilla real de Pediatría). Corregido `ReferenceError` por variable mal escrita al marcar filas atendidas en `monitor-topico.js`, `EXT_UI_SELECTOR` e icono de diagnóstico en `auto-laboratorio.js`.
- [x] **Detección dinámica de tópicos:** `monitor-topico.js` lee automáticamente las opciones del `<select>` de Tópico de ESSI para funcionar en distintos hospitales de EsSalud.
- [x] **Editor de Texto (`v10.0`):** añadida pestaña flotante clicable (`Editor`) en esquina inferior derecha y **textos rápidos programables** (CRUD con ordenamiento, clic en el panel, `Alt + Shift + 1..9` y abreviaturas `;codigo` + `Tab`).
- [x] **Manual Biblioteca (`manual.html` / `manual.css` / `manual.js`):** documentación completa con índice jerárquico lateral, buscador en vivo, scroll-spy, tema claro/oscuro, sección **Sobre el autor** (`by Stanyyer Garcia`) y enlace a Ko-fi.
- [x] **Sincronización en la nube (`chrome.storage.sync`):** sincronización automática de paquetes, plantillas, textos rápidos y preferencias entre equipos con la cuenta de Chrome/Edge (límite 90 KB, sin datos de pacientes ni canales `ntfy`), más respaldo JSON v5.
- [x] **Publicación web:** añadida página inicial `index.html` para GitHub Pages, QR apuntando a `https://stanyyer.github.io/essi-tools/ntfy.html` y `README.md` / `PRIVACY.md` reescritos en estilo enciclopédico sobrio.

## Fase 12 — Favicon, Firefox AMO, Autoría UNC y Empaquetado de Tiendas (v3.0.1 — Completada)
- [x] **Favicon multi-navegador:** generado `favicon.ico` (`16×16` y `48×48`) y añadido `<link rel="icon">` / `<link rel="shortcut icon">` en `ntfy.html`, `manual.html`, `index.html` y `popup.html`.
- [x] **Empaquetador para tiendas (`tools/build_stores.py`):** genera paquetes separados `chrome-edge.zip` (Chrome Web Store y Edge Add-ons, sin orígenes `localhost`/`file://`), `firefox.zip` (Firefox 140+ / AMO con `browser_specific_settings.gecko` y `data_collection_permissions: { required: ["none"] }`) y `local.zip` (con simulador local).
- [x] **GitHub Sponsor y perfil de autor:** añadido `.github/FUNDING.yml` (`ko_fi: stanyyergarcia`), sección destacada *Apoyar el proyecto en Ko-fi* en `README.md`, y datos actualizados de autoría (UNC, Cajamarca, Perú y correo `sgarciaa20_1@unc.edu.pe`).

## Fase 13 — Limpieza de Redundancias y Brillo Holográfico (v3.0.2 — Completada)
- [x] **Editor de Texto:** unificado el acceso a *Textos rápidos* en el botón `+ Editar` de su propia cabecera (eliminado el botón duplicado `Textos` del pie).
- [x] **Auto-Receta:** retirado `Guardar respaldo` duplicado del menú interno; se conserva `Copiar paquetes` / `Pegar paquetes` bajo *Compartir paquetes*.
- [x] **Popup:** ocultada la opción `General` del desplegable de tópicos cuando existen tópicos reales, botón de sincronización compactado a `↻`, y efecto holográfico visible nuevamente sobre el logo blanco (`mix-blend-mode: multiply` + destello especular).

## Fase 14 — Re-recetar Histórico, Redimensionado Izquierdo, Monitor Blindado y Logo Limpio (v3.0.3 — Completada)
- [x] **Popup:** enlace directo a **GitHub** (`https://github.com/Stanyyer/essi-tools`) en el pie entre *Manual* y *Ko-fi*.
- [x] **Re-recetar desde recetas antiguas:** Auto-Receta ahora también se monta en vistas históricas de solo lectura (`hrecetaregmed` / `hwcmedrecetadosmod`), lee encabezados dinámicos (`Código`, `Descripción`, `Cantidad`, `Duración`, `Indicaciones`) y transfiere los medicamentos clonados a `BORRADOR` entre pestañas (`ar_rerecetar_handoff_v1`).
- [x] **Asa de redimensionado (3 líneas):** reemplazada el asa nativa inferior derecha por un control propio en la esquina inferior izquierda (espejado a la derecha si se ancla a la izquierda) con doble clic para restablecer el ancho.
- [x] **Icono 3D en menú interno:** la etiqueta `BORRADOR` dentro del menú de Auto-Receta y Auto-Lab/Imágenes ahora usa `ICO.rayo` (Noto/3D).
- [x] **Monitor de Tópico resiliente:** corregida la clasificación de radios con contenedor compartido, reloj basado en timestamp (`nextScanAt`), watchdog de 25 s para liberar escaneos bloqueados, recuperación de `isPageUnloading` y timeout de 4 s en consulta a `background.js`.
- [x] **Safari / iOS en `ntfy.html`:** en iPhone/iPad oculta `ntfy://` (no soportado por la app oficial iOS), promueve **Copiar canal** con respaldo `execCommand('copy')` y muestra guía específica.
- [x] **Logos limpios desde SVG:** regenerados `logo-512.png`, `icon128.png`, `icon48.png`, `icon16.png` y `favicon.ico` sin estrellas ni manchas de borrado en la trama holográfica.

## Fase 15 — Filtro de Vista Histórica y Auto-Confirmación en Laboratorio (v3.0.4 — Completada)
- [x] **Auto-Receta:** excluida explícitamente la vista `hviewatenactmed` y restringido el montaje histórico de solo lectura únicamente a `hrecetaregmed` (mantiene las pantallas editables habituales intactas).
- [x] **Auto-Laboratorio / Auto-Imágenes:** detección automática de la advertencia `#TXB_MSG` (*"Se encontró este código de examen... presionando nuevamente el botón 'Grabar'"*) con segundo clic automático (compatible con AJAX y recarga POST) sin detener ni marcar como error el examen.

## Fase 16 — Blindaje de Pantallas en Auto-Receta, Suite NLP y FAQ (v3.0.5 — Completada)
- [x] **Auto-Receta (exclusión de Epicrisis y vistas no editables):** se exige que `MATCOD` sea un campo visible y editable acompañado de controles reales de prescripción (`CANTSOL`/`SOLMADCAN`/`DIASCAN`/`BTNCONFMAT`), eliminando la coincidencia genérica con `a[onclick*="EENTER"]` y excluyendo explícitamente `hepicris*`, `hatencmed`, `hatenceme`, `hbusatentopico`, `hregalt`, `hintercon` y `hinform`.
- [x] **Suite NLP clínica en pruebas automáticas y CI (`tests/test_nlp.js`):** integradas 34 pruebas de regresión sobre `modules/auto-receta.js` y el petitorio local de 2,584 ítems (posología, fracciones, mezclas electrolíticas, protección LASA, órdenes de piso y seguridad ante cambio de paciente) dentro de `tests/run_all.py` y GitHub Actions.
- [x] **Manual de usuario (`manual.html`):** incorporada la sección **11. Preguntas frecuentes (FAQ)** con preguntas desplegables indexadas en el buscador lateral.

## Fase 17 — Iconos 3D Únicos y Renombrado con Clic Derecho (v3.0.6 — Completada)
- [x] **Iconos 3D únicos (reducción de peso):** eliminado el paquete `noto` de `data/iconos_essalud.json` (ahorro de ~541 KB) y retirado el selector Noto/3D del popup; todos los módulos usan `fluent` 3D por defecto y migran automáticamente configuraciones previas.
- [x] **Renombrado de paquetes con clic derecho:** sustituida la fusión en pestañas por el diálogo inline de **Renombrar paquete** (conservando el orden de pestañas y protegiendo `BORRADOR`) tanto en `Auto-Receta` (`abrirDialogoInline`) como en `Auto-Laboratorio` / `Auto-Imágenes` (`#al-rename-modal`); el intercambio de filas entre paquetes queda centralizado en `Ctrl+C` / `Ctrl+V`.
- [x] **Documentación y página pública (`index.html`, `manual.html`, `manual.css`, `README.md`):** conservado el diseño clásico original incorporando únicamente secciones desplegables bajo demanda.

## Fase 18 — Localización (ES/EN) y Publicación Automatizada en Edge (v3.0.7 — Completada)
- [x] **Internacionalización del manifiesto (`_locales/es`, `_locales/en`):** configurado `"default_locale": "es"` con referencias `__MSG_extName__` y `__MSG_extDescription__` en `manifest.json`, habilitando la detección bilingüe (español e inglés) en Microsoft Partner Center, Chrome Web Store y Mozilla Add-ons.
- [x] **Empaquetado y validaciones (`tools/build_stores.py`, `tests/run_all.py`):** incluido `_locales/` en los tres paquetes ZIP (manteniendo la limpieza de orígenes de desarrollo solo en los paquetes de tienda) y añadida la verificación de `messages.json` en el ejecutor de pruebas.
- [x] **Publicación opcional en Edge Add-ons (`tools/publish_edge.py`, `.github/workflows/ci.yml`):** incorporado el job opcional `publish-edge` usando la Publish API v1.1 de Microsoft al publicar tags `v*` (se omite sin fallar cuando no hay secrets configurados).

## Fase 19 — Parser Compartido de Exámenes Lab ↔ Imágenes (v3.0.8 — Completada)
- [x] **Clasificador compartido (`modules/auto-laboratorio.js`):** unificada la detección y resolución de texto libre entre `Auto-Laboratorio` y `Auto-Imágenes` con soporte para líneas mixtas, limpieza de prefijos apilados (`9.`, `SS:`, `PLAN:`), puntuación final, bloques `ANTEC: ... |`, pares compactos (`BT/BF`, `BT/BD/BI`, `CA/P`, `HB/HTO`, `NA/K/CL`), abreviaturas peruanas y neonatales (`HMG`, `PLQ`, `HEMOC.`, `PCT`, `GYF RH`, `HGT`/`HEMOGLUCOSTEST`, `CR`, `UREA N`, `FA`, `RXTX`, `ECOTRANSFONTANELAR`, `ETT`), filtro de códigos CPT de enfermería y extracción de modificadores (`PORTÁTIL`, `CONTROL`, `X2`, `PART.`).
- [x] **Cero filas `?` de texto libre y aviso de omisiones:** la varita mágica ya no inserta entradas sin resolver; informa en el toast cuántos ítems se cargaron y cuántos se omitieron por pertenecer a la otra área o no coincidir con el catálogo.
- [x] **Suite automática (`tests/test_lab_nlp.js`):** añadidas 11 pruebas de regresión sobre líneas mixtas reales (anonimizadas) en ambos modos (`LABORATORIO` e `IMÁGENES`), integradas en `tests/run_all.py` y CI.
- [x] **Limpieza de empaquetado Firefox (`tools/build_stores.py`):** actualizado `strict_min_version` a `142.0` y excluida la copia redundante de `ntfy.html` en los ZIPs (la extensión abre la versión publicada en GitHub Pages).

