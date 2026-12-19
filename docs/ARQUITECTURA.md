# Notas Técnicas y Arquitectura — ESSI Tools

## Principios técnicos
- **JavaScript puro (Manifest V3) sin compilación:** la carpeta raíz se carga directamente como extensión descomprimida en Chrome/Edge.
- **Offline-first:** diccionarios, presets, iconos, QR y estilos se cargan desde `data/` y `modules/` vía `chrome.runtime.getURL(...)`.
- **Cero PII fuera del navegador:** nunca enviar datos identificables del paciente a `ntfy.sh` ni almacenarlos en el repositorio.
- **Selectores resilientes a GeneXus:** nunca fijar prefijos numéricos de Web Components (`W0062`, `W0077`, `W0184`). Usar selectores por sufijo (`[id$="_SOLEXDCPSCOD"]`, `[name$="INGRESAR"]`, `table[id$="MIGRILLA"]`, `table[id$="MIGRID"]`).
- **Mantenimiento de `modules/auto-receta.js`:** realizar únicamente cambios incrementales y verificados.

## Convenciones de interfaz
- Apariencia global (tema `light` por defecto, iconos Noto/3D y sonido) centralizada en el Popup (`popup.html` / `popup.js`) y propagada en vivo mediante `modules/presets-bridge.js`.
- Al minimizar, restaurar o redimensionar paneles flotantes, re-anclar a la esquina inferior correspondiente (`bottom: 20px; right: 20px` o `bottom: 16px; left: 16px`).
- El HUD Clínico permanece oculto hasta `Ctrl + Espacio` y selecciona plantilla según la estación visible en SGSS.
- El canal `ntfy.sh` rota automáticamente en bloques de guardia (`08:00–19:59` y `20:00–07:59`).
