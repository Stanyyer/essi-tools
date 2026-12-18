# ESSI Tools (MV3) — Guía de Arquitectura y Reglas del Proyecto

Este archivo define el contexto técnico, restricciones obligatorias y mapa real de módulos para mantener esta extensión sin romper producción hospitalaria.

## 1. Reglas Innegociables
- **100 % JavaScript puro (Manifest V3) sin paso de compilación:** NO instalar Node, Vite, Webpack, TypeScript ni bundlers. La carpeta raíz se carga directamente en `chrome://extensions` ("Cargar descomprimida").
- **100 % Offline-First:** Toda la lógica, diccionarios, presets, iconos, QR y estilos se cargan localmente vía `chrome.runtime.getURL(...)`. Nunca depender de CDNs externos.
- **Privacidad Médica (Cero PII en notificaciones externas y en el repositorio):** Jamás enviar nombres de pacientes, iniciales, DNI ni número de Historia Clínica por `ntfy.sh` ni guardar PII en archivos del repositorio. Nunca leer atributos `onclick` de enlaces `FUGAPACIENTE`.
- **Compatibilidad con Proxy Hospitalario:** Mantener `ntfy.sh` (tópico aleatorio por turno con QR offline + cero PII) y alertas locales (`chrome.notifications`) + audio como respaldo offline.
- **No reescribir `modules/auto-receta.js` desde cero:** Hacer solo modificaciones quirúrgicas y verificadas.
- **Nunca hardcodear prefijos de Web Component GeneXus:** Usar selectores por sufijo (`[id$="_SOLEXDCPSCOD"]`, `[name$="INGRESAR"]`, `table[id$="MIGRILLA"]`, `table[id$="MIGRID"]`).

## 2. Estructura del Proyecto (v2.1.0)
- `manifest.json` (v2.1.0): permisos, `web_accessible_resources` para `data/*`, content scripts con `exclude_matches` en `hbusmatselreccas*` para Auto-Receta y `all_frames: true` para HUD y Auto-Laboratorio.
- `background.js`: service worker para envíos `SGSS_SEND_NTFY` (cortafuegos cero PII) y alertas locales `SGSS_NOTIFY_LOCAL`.
- `popup.html` / `popup.js` + `modules/qr-offline.js`: panel de control global (módulos, 4 temas, iconos Noto/3D, sonido, tópico `ntfy.sh` con QR SVG offline y Exportar/Importar JSON).
- `modules/presets-bridge.js`: sincroniza apariencia global y respaldo JSON de paquetes en vivo (`document_start`).
- `modules/auto-receta.js` (v42.0): Prescripción automatizada (`hregrecetaemer*`). Toggle: `mod_receta`. Atajos: `Alt + Q` / `Alt + Z`.
- `modules/auto-laboratorio.js` (v2.2): Patología Clínica e Imagenología (`hsolexaauxformhosemev2*`, Estado 1 y Estado 2 WC). Toggle: `mod_lab`. Atajo: `Alt + A`.
- `modules/hud-clinico.js` (v9.0): Formato clínico y plantillas SOAP / Examen Físico por servicio (Emergencia, Pediatría, Neonatología). Toggle: `mod_hud`. Atajo: `Ctrl + Espacio`.
- `modules/monitor-topico.js` (v2.1): Vigilancia de tópico (`hbusatentopico*`, `W0062MIGRID`, Acto Médico). Toggle: `mod_monitor`. Esquina inferior izquierda.
- `data/`: `diccionario_maestro_essalud.json` (2,584 ítems), `presets_receta.json`, `laboratorio.json` (1,443 ítems), `imagenes.json` (1,062 ítems), `iconos_essalud.json`, `skins_essalud.css`.
- `docs/sgss_mapa_genexus.json`: contrato DOM real verificado en SGSS `V2.2026.048` (sin PII).
- `simulador/simulador-sgss-v4.html`: simulador multi-pantalla local alineado al contrato real.

## 3. Convenciones de Edición y Verificación
- Cada módulo consulta su flag (`mod_receta`, `mod_hud`, `mod_lab`, `mod_monitor`) en `chrome.storage.local` antes de montarse.
- Tema predeterminado unificado: `light` (Studio Light).
- Antes de cerrar cualquier cambio en JS o JSON, validar parseo sintáctico completo de todos los archivos JS y JSON.
