# 🏥 ESSI Tools — Suite Clínica Offline para EsSalud SGSS / ESSI (MV3)

Extensión de navegador **Manifest V3**, **100 % JavaScript puro** y **100 % Offline-First** (cero compilación, cero dependencias externas, cero CDNs), diseñada para agilizar el flujo clínico diario en el sistema **SGSS / ESSI (GeneXus)** de EsSalud sin comprometer la privacidad del paciente.

**Autor:** Stanyyer Isai Garcia Aguilar  
**Versión actual:** `2.1.0`

---

## ✨ Módulos Incluidos

| Módulo | Archivo | Pantalla SGSS (Servlet) | Atajo | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| **💊 Auto-Receta** | `modules/auto-receta.js` | `hregrecetaemer*` (excluye popup `hbusmatselreccas*`) | `Alt + Q` / `Alt + Z` | Prescripción automatizada con petitorio offline (2,584 ítems), NLP clínico (Varita Mágica), cola diferencial anti-duplicados, Fast-Path Boot, detección exacta de stock/almacén bloqueado con toast flotante y auditoría post-inyección. |
| **🧪 Auto-Laboratorio & 🩻 Imagenología** | `modules/auto-laboratorio.js` | `hsolexaauxformhosemev2*` | `Alt + A` | Solicitud de exámenes auxiliares con detección automática de área (**Patología Clínica** vs. **Imagenología**, omitiendo Anatomía Patológica), soporte completo para **Estado 1** (`_CPSCOD` + `BTN_GRABAR`) y **Estado 2 Web Component** (`*_SOLEXDCPSCOD` + `*INGRESAR`), catálogos enriquecidos con pesos clínicos, badges de muestra/modalidad y aprendizaje por frecuencia local. |
| **📝 HUD Formato Clínico** | `modules/hud-clinico.js` | `hatencmedhospv2*`, `hatencemetopicov2*` y cualquier `<textarea>` clínico | `Ctrl + Espacio` | Formateador rápido de notas médicas (listas numeradas/guion, rotación de mayúsculas, limpieza al pegar, contador VARCHAR 2500, visor de caracteres ocultos `¶`) y **plantillas SOAP / Examen Físico personalizables por servicio** (*Emergencia*, *Pediatría*, *Neonatología*). |
| **🔔 Monitor de Tópico** | `modules/monitor-topico.js` | `hbusatentopico*` | Botón circular inf. izq. | Vigilancia automática de ingresos nuevos en la lista de tópico (`W0062MIGRID` / `#IMAGE3`), clave única por **Acto Médico** (`ADMEMEACTMEDNUM`), soporte para recarga completa POST GeneXus, expiración diaria por turno, **cero PII en `ntfy.sh`**, alerta local del SO + audio y **código QR 100 % offline** para emparejar el celular al iniciar turno. |

---

## 🎨 Experiencia Unificada y Respaldo

- **4 Temas sincronizados en vivo** desde el Popup o el menú `⚙️` de cualquier módulo: **Studio Light** (predeterminado), **Studio Dark**, **Teal SGSS** y **Win95 Classic**.
- **Iconos 100 % Offline:** Alterna en vivo entre **Noto SVG** y **Fluent 3D** desde `data/iconos_essalud.json`.
- **📱 Código QR de Turno Offline (`modules/qr-offline.js`):** Genera un tópico único etiquetado con fecha y hora (`essi-YYYYMMDD-HHMM-<hex>`) y dibuja el código QR en SVG sin salir de la intranet para suscribirse desde el celular en `ntfy.sh`.
- **📤 / 📥 Exportar e Importar JSON:** Respalda en un solo archivo la configuración de módulos, apariencia, tópico `ntfy.sh`, paquetes personalizados (Auto-Receta, Patología Clínica, Imagenología) y plantillas personalizadas del HUD Clínico.

---

## 🔒 Privacidad Médica y Compatibilidad Hospitalaria

- **Cero PII en notificaciones externas:** `background.js` aplica un cortafuegos estricto sobre título y cuerpo antes de publicar en `ntfy.sh` (redacta secuencias numéricas largas y bloquea encabezados de paciente/DNI/HCL). Jamás envía nombres, iniciales, DNI ni historias clínicas.
- **Sin lectura de `onclick` sensibles:** `monitor-topico.js` lee únicamente los `input[type="hidden"]` estructurados y celdas visibles, evitando atributos `onclick` de GeneXus (como `FUGAPACIENTE`) que exponen PII en `confirm()`.
- **Respaldo 100 % offline:** Si el proxy del hospital bloquea `ntfy.sh`, el monitor mantiene alertas nativas del sistema operativo (`chrome.notifications`) y alerta sonora local.

---

## 🚀 Instalación (Chrome / Edge)

1. Descarga o clona este repositorio en tu computadora (sin necesidad de Node.js ni compilación).
2. Abre `chrome://extensions` (o `edge://extensions`).
3. Activa el **Modo de desarrollador** (esquina superior derecha).
4. Haz clic en **Cargar descomprimida** (*Load unpacked*) y selecciona la carpeta raíz del proyecto (donde está `manifest.json`).
5. *(Opcional, para pruebas locales)* En los detalles de la extensión, activa **"Permitir acceso a URL de archivos"** si abrirás `simulador/simulador-sgss-v4.html` directamente por `file://`.

---

## 🧪 Simulador Local Multi-Pantalla (v4)

Abre [`simulador/simulador-sgss-v4.html`](simulador/simulador-sgss-v4.html) en Chrome/Edge para probar todas las pantallas sin conectarte al hospital:

1. **💊 Receta (`hregrecetaemer`)**: Grilla post-grabación WC `W0077MIGRILLA`, simulación de `"Material en Almacén Bloqueado"` / Sin Stock, mensaje `"Receta se grabó con éxito"` en `.ErrorViewer` y modo recarga completa.
2. **🧪 Patología Clínica (`hsolexaauxformhosemev2`)**: Transición real Estado 1 (`_CPSCOD` + `_SOLEXDIND` + `BTN_GRABAR`) → Estado 2 Web Component (`W0184_SOLEXDCPSCOD` + `textarea W0184_SOLEXDIND` + `W0184INGRESAR` + `W0184MIGRILLA`).
3. **🩻 Imagenología (`hsolexaauxformhosemev2`)**: Catálogo exclusivo de imágenes (1,062 ítems), modalidades (`RX`, `ECO`, `DOP`, `TAC`, `RMN`, etc.) y búsqueda sensible a contraste (`con contraste` vs. `sin contraste`).
4. **🔬 Anatomía Patológica**: Incluye nodos ocultos (`_CPSCOD`, `#TBL_SEDA_CONT`) igual que SGSS real para verificar que `auto-laboratorio.js` **no** interfiere.
5. **📝 Atención Médica (`hatencmedhospv2`)**: 5 textareas clínicos (`#_ATENHOSANAM`, `#_ATENHOSEXAMCLIN`, `#_ATENHOSEVOL`, `#_ATENHOSPLANTRA`, `#_ATENHOSINDI`, `maxlength=2500`) para probar plantillas SOAP / Examen Físico por servicio.
6. **🔔 Lista de Tópico (`hbusatentopico`)**: Grilla `#W0062MIGRID` de 13 columnas con `W0062ADMEMEACTMEDNUM_XXXX`, recarga completa en `#IMAGE3` y simulación de desfase horario del servidor.

---

## ⌨️ Atajos de Teclado

| Contexto | Atajo | Acción |
| :--- | :--- | :--- |
| **Auto-Receta** | `Alt + Q` / `Alt + Z` | Mostrar / Minimizar panel |
| **Auto-Laboratorio / Imágenes** | `Alt + A` | Mostrar / Minimizar panel |
| **Auto-Receta & Auto-Lab** | `Escape` | Detener inyección inmediatamente / cerrar modal |
| **Auto-Receta & Auto-Lab** | `Ctrl + Z` / `Ctrl + Y` | Deshacer / Rehacer cambios en la lista |
| **Auto-Receta & Auto-Lab** | `Ctrl + C` / `Ctrl + V` / `Supr` | Copiar, pegar o eliminar filas seleccionadas |
| **Auto-Receta & Auto-Lab** | `Clic derecho` en otra pestaña | Fusión 1-clic de paquetes (sin duplicados) |
| **Auto-Receta & Auto-Lab** | `Ctrl + Clic derecho` en ítem | Renombrar etiqueta local (vacío restaura oficial) |
| **HUD Clínico** | `Ctrl + Espacio` | Abrir / Cerrar HUD de Formato Clínico |
| **HUD Clínico** | `Alt + 1` / `Alt + -` | (Des)Numerar lista / (Des)Viñetas guion |
| **HUD Clínico** | `Alt + U` / `Alt + L` | Rotar Mayús/Minús / Limpiar saltos vacíos |
| **HUD Clínico** | `Alt + S` / `Alt + X` / `Alt + P` | Insertar SOAP / Examen Físico / Visor `¶` |

---

## 📁 Estructura del Repositorio

```text
.
├── manifest.json                         # Configuración Manifest V3 (v2.1.0)
├── background.js                         # Service Worker: ntfy.sh (cortafuegos cero PII) + alertas locales
├── popup.html / popup.js                 # Panel de control: módulos, 4 skins, QR ntfy offline, Export/Import JSON
├── modules/
│   ├── presets-bridge.js                 # Sincronización global de apariencia y puente Export/Import JSON
│   ├── auto-receta.js                    # Prescripción automatizada (v42.0 MV3)
│   ├── auto-laboratorio.js               # Patología Clínica e Imagenología (v2.2)
│   ├── hud-clinico.js                    # HUD Formato Clínico + plantillas por servicio (v9.0)
│   ├── monitor-topico.js                 # Vigilancia de Tópico con Acto Médico y cero PII (v2.1)
│   └── qr-offline.js                     # Generador QR SVG ISO/IEC 18004 100% offline
├── data/
│   ├── diccionario_maestro_essalud.json  # Petitorio farmacológico/insumos (2,584 ítems)
│   ├── presets_receta.json               # Paquetes clínicos por defecto de Auto-Receta
│   ├── laboratorio.json                  # Catálogo enriquecido Patología Clínica (1,443 ítems + perfiles B0xxx)
│   ├── imagenes.json                     # Catálogo enriquecido Imagenología (1,062 ítems + modalidades/contraste)
│   ├── iconos_essalud.json               # Iconos Noto SVG y Fluent 3D offline
│   └── skins_essalud.css                 # Hojas de estilo de los 4 temas visuales
├── icons/                                # Iconos oficiales de la extensión (16, 48, 128 px)
├── docs/
│   └── sgss_mapa_genexus.json            # Contrato técnico real del DOM SGSS/GeneXus (cero PII)
├── simulador/
│   ├── simulador-sgss-v4.html            # Simulador local multi-pantalla alineado al SGSS real
│   └── simulador-essi-v3.user.js         # Simulador histórico v3 (referencia)
├── GEMINI.md                             # Reglas arquitectónicas y guía para agentes IA
└── ROADMAP.md                            # Seguimiento de fases completadas
```

---

## 📄 Licencia y Créditos

Desarrollado por **Stanyyer Isai Garcia Aguilar** para apoyo clínico asistencial en el entorno **SGSS / ESSI (EsSalud)**.  
Uso bajo responsabilidad profesional del médico prescriptor; revise siempre toda orden antes de firmar o imprimir en SGSS.
