# ESSI Tools

Extensión Chrome/Edge (Manifest V3) para el sistema **SGSS / ESSI** de EsSalud. Funciona completamente offline, sin dependencias externas ni compilación.

**Autor:** Stanyyer Isai Garcia Aguilar  
**Versión:** `2.3.0`

## Herramientas

| Herramienta | Pantalla SGSS | Atajo | Función principal |
| :--- | :--- | :--- | :--- |
| **Auto-Receta** (`modules/auto-receta.js`) | `hregrecetaemer*` (excluye `hbusmatselreccas*`) | `Alt + Q` | Carga paquetes de medicamentos e insumos, buscador con petitorio local (2,584 ítems) y resaltado Tall Man en pares LASA, borrador en 1 clic (`⚡ Borrador`), opción Re-recetar desde SGSS y avisos claros de stock/bloqueo en almacén. |
| **Auto-Lab / Imágenes** (`modules/auto-laboratorio.js`) | `hsolexaauxformhosemev2*` | `Alt + A` | Solicita análisis de Patología Clínica (1,443 ítems) y estudios de Imagenología (1,062 ítems), compatible con Estado 1 y Estado 2 (Web Component dinámico). Omite Anatomía Patológica. |
| **Editor Clínico** (`modules/hud-clinico.js`) | `hatencmedhospv2*`, `hatencemetopicov2*` | `Ctrl + Espacio` | Permanece oculto hasta invocarlo en un cuadro de texto. Formatea listas, rotación de mayúsculas, contador de caracteres, visor de saltos y plantillas SOAP / Examen Físico por servicio (Emergencia, Pediatría, Neonatología) con recuerdo automático por estación. |
| **Avisos de Tópico** (`modules/monitor-topico.js`) | `hbusatentopico*` | Botón inf. izq. | Detecta nuevos ingresos en la tabla de tópico usando Acto Médico como clave única, con soporte para recarga POST de GeneXus, aviso local y alertas al celular por guardia (08:00 y 20:00) con código QR offline. |

## Privacidad y operación hospitalaria

- **Sin datos de pacientes en alertas externas:** el service worker (`background.js`) filtra cualquier número de documento o dato identificable antes de enviar a `ntfy.sh`. Solo se envía aviso operativo genérico.
- **Rotación automática de canal por guardia (08:00 y 20:00):** al cambiar de turno el canal de `ntfy.sh` rota automáticamente a uno aleatorio, evitando que el médico saliente siga recibiendo alertas de la guardia siguiente. El médico entrante escanea el QR offline en el Monitor o en el Popup de la extensión.
- **Sin lectura de `onclick` sensibles:** `monitor-topico.js` lee inputs ocultos estructurados y celdas visibles, sin tocar enlaces como `FUGAPACIENTE`.
- **Respaldo local:** si la intranet bloquea `ntfy.sh`, se mantienen las alertas del sistema operativo y el aviso sonoro local.

## Instalación

1. Descarga o clona el repositorio.
2. Abre `chrome://extensions` o `edge://extensions` y activa el **Modo de desarrollador**.
3. Pulsa **Cargar descomprimida** y selecciona la carpeta raíz del proyecto (donde está `manifest.json`).
4. Para usar el simulador local por archivo (`file://`), habilita **Permitir acceso a URL de archivos** en los detalles de la extensión.

## Apariencia y respaldo

- Los temas (**Claro**, **Oscuro**, **Teal**, **Win95**), el estilo de iconos (**Noto** / **3D**) y el sonido se controlan desde un solo lugar: el panel de la extensión.
- Desde ahí mismo puedes **Guardar respaldo / Restaurar respaldo** con tus paquetes personalizados y plantillas del Editor Clínico (el canal de alertas de guardia no se exporta para mantener el aislamiento entre turnos).

## Atajos

| Módulo | Atajo | Acción |
| :--- | :--- | :--- |
| Auto-Receta | `Alt + Q` | Mostrar / minimizar |
| Auto-Lab / Imágenes | `Alt + A` | Mostrar / minimizar |
| Auto-Receta y Auto-Lab | `Escape` | Detener carga / cerrar ventana modal |
| Auto-Receta y Auto-Lab | `Ctrl + Z` / `Ctrl + Y` | Deshacer / rehacer |
| Auto-Receta y Auto-Lab | `Ctrl + C` / `Ctrl + V` / `Supr` | Copiar, pegar o eliminar filas seleccionadas |
| Auto-Receta y Auto-Lab | Clic derecho en otra pestaña | Fusionar paquete sin duplicados |
| Auto-Receta y Auto-Lab | `Ctrl + Clic derecho` en ítem | Renombrar etiqueta local |
| Editor Clínico | `Ctrl + Espacio` | Abrir / cerrar |
| Editor Clínico | `Alt + 1` / `Alt + -` | Numerar / viñetas guion |
| Editor Clínico | `Alt + U` / `Alt + L` | Rotar mayúsculas / limpiar saltos |
| Editor Clínico | `Alt + S` / `Alt + X` / `Alt + P` | SOAP / Examen Físico / Mostrar caracteres ocultos |

## Simulador local

Abre `simulador/simulador-sgss-v4.html` para probar las 6 pantallas sin acceso al hospital: Receta (`W0077MIGRILLA` y bloqueo de almacén), Patología Clínica e Imagenología (Estado 1 y Estado 2 `W0184`), Anatomía Patológica (con nodos ocultos), Atención Médica (`#_ATENHOS*`) y Lista de Tópico (`#W0062MIGRID`).

## Estructura

```text
.
├── manifest.json                         # Manifest V3 (v2.3.0)
├── background.js                         # Service Worker (rotación 08:00/20:00, sin datos de pacientes, alertas locales)
├── popup.html / popup.js                 # Panel de control global, guía inicial, QR de guardia y respaldo
├── modules/
│   ├── presets-bridge.js                 # Sincronización de apariencia y respaldo de paquetes
│   ├── auto-receta.js                    # Prescripción automatizada (v42.1)
│   ├── auto-laboratorio.js               # Patología Clínica e Imagenología (v2.3)
│   ├── hud-clinico.js                    # Editor Clínico y plantillas por servicio (v9.1)
│   ├── monitor-topico.js                 # Avisos de Tópico con Acto Médico y QR (v2.2)
│   └── qr-offline.js                     # Generador QR SVG ISO/IEC 18004 offline
├── data/
│   ├── diccionario_maestro_essalud.json  # Petitorio (2,584 ítems)
│   ├── presets_receta.json               # Paquetes base de Auto-Receta
│   ├── laboratorio.json                  # Catálogo Patología Clínica (1,443 ítems)
│   ├── imagenes.json                     # Catálogo Imagenología (1,062 ítems)
│   ├── iconos_essalud.json               # Iconos Noto y Fluent 3D offline
│   └── skins_essalud.css                 # Temas visuales
├── icons/                                # Iconos de marca ESSI Tools (16, 48, 128 px)
├── docs/
│   ├── sgss_mapa_genexus.json            # Contrato DOM de SGSS/GeneXus (sin PII)
│   ├── ARQUITECTURA.md                   # Notas técnicas y convenciones de mantenimiento
│   └── TIENDA_Y_DIFUSION.md              # Ficha para Chrome Web Store, Edge Add-ons y difusión
├── simulador/
│   ├── simulador-sgss-v4.html            # Simulador local multi-pantalla
│   └── simulador-essi-v3.user.js         # Simulador histórico v3
├── PRIVACY.md                            # Política de privacidad (cero recolección / sin PII)
└── ROADMAP.md                            # Historial de versiones y mejoras
```

---

Uso bajo responsabilidad profesional del médico prescriptor. Revise siempre toda indicación antes de confirmar o imprimir en SGSS.
