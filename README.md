# 🩺 ESSI Tools

**Menos clics en ESSI, más tiempo con el paciente.**

Extensión gratuita para **Google Chrome** y **Microsoft Edge** que agiliza el trabajo diario en el sistema **ESSI de EsSalud**. Funciona **100 % en tu computadora**, sin servidores externos y sin enviar datos de pacientes.

**Por:** Dr. Stanyyer Garcia (*Stanyyer Isai Garcia Aguilar*) · **Versión:** `2.8.0`

---

## ✨ Qué incluye

| Herramienta | Atajo | Para qué te sirve |
| :--- | :--- | :--- |
| 💊 **Auto-Receta** | `Alt + Q` | Carga tus paquetes de medicamentos e insumos en segundos, avisa si farmacia no tiene stock o está bloqueada, permite **Re-recetar desde ESSI** y resalta pares LASA con Tall Man. |
| 🧪 **Auto-Laboratorio** | `Alt + A` | Solicita análisis de Patología Clínica (1,443 ítems) desde tus paquetes o el buscador rápido, con etiquetas por muestra y activación independiente. Omite Anatomía Patológica. |
| 🩻 **Auto-Imágenes** | `Alt + A` | Solicita estudios de Imagenología (1,062 ítems) con etiquetas por modalidad (RX, ECO, TAC, RMN) y activación independiente desde el menú de ESSI Tools. |
| 📝 **Editor de Texto** | `Ctrl + Espacio` | Permanece oculto hasta que lo llamas dentro de una nota. Inserta SOAP fijo `(S)(O)(A)(P)` y Examen Físico editable para **9 perfiles** (*Emergencia Adulto, Medicina Interna, Cirugía General, Posoperado, Ginecología, Obstetricia, Pediatría, Neonatología y Adulto Hospitalizado*) con modo **Emerg. / Hosp.** |
| 🔔 **Monitor de Tópico** | Botón inf. izq. | Detecta nuevos ingresos en la lista de espera de tópico y te avisa en pantalla o en tu celular mediante código QR. |

> 💡 **Empiezas limpio:** Auto-Receta y Auto-Lab arrancan solo con **`⚡ BORRADOR`** (se abre con 1 clic) para que armes tus propios paquetes. Si quieres una base rápida, puedes cargar ejemplos opcionales desde **`⚙️ → ¿Deseas cargar paquetes base?`**.

---

## 🔒 Privacidad pensada para hospital

- **Sin datos del paciente:** las alertas opcionales al celular (`ntfy`) filtran automáticamente cualquier DNI, CE, nombre o historia clínica. Solo envían un aviso genérico (*"Nuevo paciente en Tópico · Hora: 14:22"*).
- **Cambio automático por guardia (08:00 y 20:00):** el canal de alertas rota solo al terminar cada turno, para que quien sale de guardia no siga recibiendo avisos del turno siguiente.
- **Respaldo bajo tu control:** puedes guardar y restaurar tus paquetes y plantillas en un archivo desde el icono de ESSI Tools (incluye arrastrar y soltar el archivo en la tarjeta de respaldo y aplicación en vivo sin recargar ESSI; el canal de alertas no se exporta).
- **Funciona aunque no haya internet:** si la red del hospital bloquea `ntfy.sh`, se mantienen los avisos y el sonido local en tu PC.

---

## 🚀 Cómo instalarla

1. Descarga el proyecto (o descomprime el archivo `.zip` de la extensión).
2. Abre `chrome://extensions` o `edge://extensions` y activa el **Modo de desarrollador**.
3. Pulsa **Cargar descomprimida** y selecciona la carpeta donde está `manifest.json`.
4. *(Opcional, para pruebas sin hospital)* Habilita **Permitir acceso a URL de archivos** y abre `simulador/simulador-sgss-v4.html`.

---

## ⌨️ Atajos principales

| Herramienta | Atajo | Acción |
| :--- | :--- | :--- |
| Auto-Receta | `Alt + Q` | Mostrar / minimizar panel |
| Auto-Lab / Imágenes | `Alt + A` | Mostrar / minimizar panel |
| Receta y Lab | `1 clic` en `⚡ BORRADOR` | Abre la lista directo |
| Receta y Lab | `Doble clic` en paquete | Muestra u oculta la lista |
| Receta y Lab | `Clic derecho` en otra pestaña | Suma ese paquete al que tienes abierto |
| Receta y Lab | `Escape` | Detiene la carga / cierra la ventana abierta |
| Receta y Lab | `Ctrl + Z` / `Ctrl + Y` | Deshace / rehace |
| Receta y Lab | `Ctrl + C` / `Ctrl + V` / `Supr` | Copia, pega o elimina filas marcadas |
| Editor de Texto | `Ctrl + Espacio` | Abre o cierra el panel |
| Editor de Texto | `Alt + S` / `Alt + X` | Inserta SOAP / Examen Físico |
| Editor de Texto | `Alt + 1` / `Alt + -` | Numerar / viñetas con guion |
| Editor de Texto | `Alt + U` / `Alt + L` / `Alt + P` | Rotar mayúsculas / limpiar saltos / ver saltos ocultos |

---

## 🎨 Personalización

Desde el icono de **ESSI Tools** en la barra del navegador puedes cambiar **tema** (Claro, Oscuro para guardia nocturna, Teal, Win95), **estilo de iconos** (Noto / 3D), **sonido**, ver el **QR de guardia** y **guardar o restaurar tu respaldo**.

---

<details>
<summary>🛠️ Estructura técnica (para desarrolladores)</summary>

Extensión Chrome/Edge basada en **Manifest V3**, JavaScript puro (sin build step ni dependencias externas) y recursos 100 % locales.

```text
.
├── manifest.json                         # Configuración MV3 (v2.8.0)
├── background.js                         # Service Worker (rotación 08:00/20:00 con bloqueo anti-carrera, cero PII, timeout 8s)
├── popup.html / popup.js                 # Panel global con cabecera degradada, interruptores en vivo, QR de guardia y respaldo drag-and-drop
├── modules/
│   ├── presets-bridge.js                 # Sincronización en todos los frames, fuentes offline y actualización en vivo de respaldos
│   ├── auto-receta.js                    # Prescripción automatizada con verificación SAP en grilla y encabezado fijo (v42.2)
│   ├── auto-laboratorio.js               # Auto-Laboratorio y Auto-Imágenes con detección por área y confirmación real (v2.8)
│   ├── hud-clinico.js                    # Editor de Texto: SOAP fijo, 9 perfiles Emerg./Hosp. y edición con borrador seguro (v9.4)
│   ├── monitor-topico.js                 # Monitor de Tópico aislado por tópico y turno con sincronización entre pestañas (v2.8)
│   └── qr-offline.js                     # Generador QR SVG ISO/IEC 18004 offline
├── data/
│   ├── fonts/                            # Fuentes offline IBM Plex Sans + JetBrains Mono (.woff2)
│   ├── diccionario_maestro_essalud.json  # Petitorio (2,584 ítems)
│   ├── presets_receta.json               # Paquetes sugeridos opcionales de Auto-Receta
│   ├── laboratorio.json                  # Catálogo Patología Clínica (1,443 ítems)
│   ├── imagenes.json                     # Catálogo Imagenología (1,062 ítems)
│   ├── iconos_essalud.json               # Iconos Noto y Fluent 3D offline
│   └── skins_essalud.css                 # Hojas de estilo y animaciones
├── icons/                                # Iconos de marca (16, 48, 128 px)
├── docs/
│   ├── sgss_mapa_genexus.json            # Contrato DOM de SGSS/GeneXus (sin PII)
│   ├── ARQUITECTURA.md                   # Reglas técnicas de mantenimiento
│   └── TIENDA_Y_DIFUSION.md              # Textos listos para tiendas y colegas
├── simulador/
│   └── simulador-sgss-v4.html            # Simulador local multi-pantalla
├── PRIVACY.md                            # Política de privacidad (cero recolección / sin PII)
└── ROADMAP.md                            # Historial de versiones
```

</details>

---

*Uso bajo responsabilidad profesional del médico prescriptor. Revisa siempre cada indicación antes de confirmar o imprimir en ESSI.*
