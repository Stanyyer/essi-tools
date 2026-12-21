<p align="center">
  <img src="icons/logo-512.png" alt="ESSI Tools" width="96" height="96">
</p>

<h1 align="center">ESSI Tools</h1>

<p align="center">
  <strong>Menos clics en ESSI, más tiempo con el paciente.</strong><br>
  Extensión gratuita y 100 % offline para <b>Google Chrome</b> y <b>Microsoft Edge</b> diseñada para agilizar la prescripción, solicitud de exámenes, notas clínicas y seguimiento de tópico en <b>EsSalud ESSI</b>.
</p>

<p align="center">
  <code>v2.9.0</code> · <code>Chrome &amp; Edge</code> · <code>100 % Offline</code> · <code>Sin datos de pacientes</code>
</p>

---

## Qué resuelve en guardia y consulta

| Herramienta | Atajo | Qué hace por ti |
| :--- | :--- | :--- |
| 💊 **Auto-Receta** | `Alt + Q` | Carga paquetes de medicamentos e insumos en segundos, omite lo que ya está en la receta, avisa si falta stock o el almacén está bloqueado, permite **Re-recetar desde ESSI** en 1 clic y resalta pares LASA con Tall Man sobre el petitorio local (2,584 ítems). |
| 🧪 **Auto-Laboratorio** | `Alt + A` | Solicita análisis de Patología Clínica (1,443 ítems) desde tus paquetes o el buscador rápido, con etiquetas por muestra (`SANG`, `ORI`, `HEC`, `LCR`), confirmación real de guardado y exclusión automática de Anatomía Patológica. |
| 🩻 **Auto-Imágenes** | `Alt + A` | Solicita estudios de Imagenología (1,062 ítems) con etiquetas por modalidad (`RX`, `ECO`, `TAC`, `RMN`) e interruptor independiente desde el menú de la extensión. |
| 📝 **Editor de Texto** | `Ctrl + Espacio` | Permanece oculto hasta que lo llamas dentro de cualquier nota. Inserta SOAP fijo `(S)(O)(A)(P)` y Examen Físico editable en modo **Emergencia** (resumido) u **Hospitalización** (completo) para **9 perfiles** (*Emergencia Adulto, Medicina Interna, Cirugía General, Posoperado, Ginecología, Obstetricia, Pediatría, Neonatología y Adulto Hospitalizado*). |
| 🔔 **Monitor de Tópico** | Botón inf. izq. | Vigila la lista de espera de tópico, genera un canal y QR **único por cada tópico y guardia** (`PEDIATRIA 1`, `MEDICINA 1`, `SHOCK TRAUMA`, etc.) y avisa en pantalla o en tu celular. |

> 💡 **Empiezas limpio:** Auto-Receta, Auto-Laboratorio y Auto-Imágenes arrancan solo con **`⚡ BORRADOR`** (se abre con 1 clic) para que armes tus propios paquetes. Si prefieres partir de ejemplos, puedes cargarlos desde **`⚙️ → ¿Deseas cargar paquetes base?`**.

---

## Diseñada para no estorbar

- **Acoplamiento a las 4 esquinas:** arrastra cualquier panel a la esquina que prefieras y quedará acoplado a `16 px` del borde sin salirse de la pantalla, aunque cambies de tamaño la ventana o despliegues la lista.
- **Sin carteles intrusivos:** todos los avisos se muestran en la barra de estado del propio panel, sin ventanas apiladas sobre ESSI.
- **4 temas y 34 iconos oficiales:** elige desde el icono de ESSI Tools entre **Claro**, **Oscuro** (ideal para guardia nocturna), **Teal** y **Win95**, con iconos **Noto** o **Fluent 3D** y control de sonido.
- **Respaldo y diagnóstico `.log` en 1 clic:** guarda/restaura tus paquetes arrastrando el archivo `.json`, y descarga o copia un diagnóstico técnico `.log` (100 % sin datos de pacientes) si necesitas reportar un fallo en el hospital.

---

## Privacidad pensada para hospital

- **Cero datos de pacientes fuera del navegador:** la extensión corre localmente en tu PC, sin servidores propios ni seguimiento. Lee la [Política de Privacidad](PRIVACY.md).
- **Alertas anónimas al celular:** si activas avisos por `ntfy`, se filtra automáticamente cualquier nombre, DNI, CE o historia clínica; solo llega un aviso operativo genérico (*"Nuevo paciente en Tópico · Hora: 14:22"*).
- **Rotación automática por guardia (08:00 y 20:00):** el canal de alertas cambia solo en cada cambio de turno para que quien sale de guardia deje de recibir notificaciones.
- **Tolerante a cortes de internet:** si la red del hospital bloquea `ntfy.sh`, se mantienen las alertas locales y el sonido en tu computadora.

---

## Cómo instalarla

1. Descarga el proyecto (o descomprime el archivo `.zip` de la extensión).
2. Abre `chrome://extensions` o `edge://extensions` y activa el **Modo de desarrollador**.
3. Pulsa **Cargar descomprimida** y selecciona la carpeta que contiene `manifest.json`.
4. *(Opcional, para probar sin acceso al hospital)* Activa **Permitir acceso a URL de archivos** y abre `simulador/simulador-sgss-v4.html`.

---

## Atajos principales

| Módulo | Atajo | Acción |
| :--- | :--- | :--- |
| Auto-Receta | `Alt + Q` | Mostrar o minimizar panel |
| Auto-Lab / Imágenes | `Alt + A` | Mostrar o minimizar panel |
| Receta y Lab | `1 clic` en `⚡ BORRADOR` | Abre la lista directo |
| Receta y Lab | `Doble clic` en paquete | Muestra u oculta la lista |
| Receta y Lab | `Clic derecho` en otra pestaña | Suma ese paquete al paquete abierto |
| Receta y Lab | `Shift + Enter` | Añadir nueva fila vacía y enfocarla |
| Receta y Lab | `Esc` | Detiene la carga o cierra la ventana abierta |
| Receta y Lab | `Ctrl + Z` / `Ctrl + Y` | Deshacer / rehacer |
| Receta y Lab | `Ctrl + C` / `Ctrl + V` / `Supr` | Copiar, pegar o eliminar filas marcadas |
| Editor de Texto | `Ctrl + Espacio` | Abrir o cerrar el editor |
| Editor de Texto | `Alt + S` / `Alt + X` | Insertar SOAP / Examen Físico |
| Editor de Texto | `Alt + 1` / `Alt + -` | Numerar / viñetas con guion |
| Editor de Texto | `Alt + U` / `Alt + L` / `Alt + P` | Rotar mayúsculas / limpiar saltos / ver saltos ocultos |

---

<details>
<summary>🛠️ Estructura técnica (para desarrolladores)</summary>

Extensión Chrome/Edge basada en **Manifest V3**, JavaScript puro (sin build step ni dependencias externas) y recursos 100 % locales. Revisa el historial completo de versiones en [ROADMAP.md](ROADMAP.md).

```text
.
├── manifest.json                         # Configuración MV3 (v2.9.0)
├── background.js                         # Service Worker (canales ntfy únicos por tópico y turno 08:00/20:00, cero PII, log diagnóstico)
├── popup.html / popup.js                 # Panel global con cabecera degradada, selector de tópico, QR, respaldo drag-and-drop y .log
├── modules/
│   ├── presets-bridge.js                 # Sincronización multi-frame, fuentes offline, respaldos en vivo y captura .log sin PII
│   ├── auto-receta.js                    # Prescripción automatizada con verificación SAP en grilla y anclaje a 4 esquinas (v42.3)
│   ├── auto-laboratorio.js               # Auto-Laboratorio y Auto-Imágenes con modo Turbo directo y filtro de avisos válidos (v2.9.0)
│   ├── hud-clinico.js                    # Editor de Texto: SOAP fijo, 9 perfiles Emerg./Hosp. y borrador seguro (v9.4)
│   ├── monitor-topico.js                 # Monitor de Tópico con canal ntfy/QR único por tópico y turno (v2.9.0)
│   └── qr-offline.js                     # Generador QR SVG ISO/IEC 18004 offline
├── data/
│   ├── fonts/                            # Fuentes offline IBM Plex Sans + JetBrains Mono (.woff2)
│   ├── diccionario_maestro_essalud.json  # Petitorio local (2,584 ítems)
│   ├── presets_receta.json               # Paquetes base opcionales de Auto-Receta
│   ├── laboratorio.json                  # Catálogo Patología Clínica (1,443 ítems)
│   ├── imagenes.json                     # Catálogo Imagenología (1,062 ítems)
│   ├── iconos_essalud.json               # 34 iconos oficiales Noto y Fluent 3D offline
│   └── skins_essalud.css                 # Hojas de estilo y animaciones
├── icons/                                # Logos de marca con bisel, sombra y brillo holográfico (16, 48, 128, 512 px + logo-popup.png)
├── docs/
│   ├── sgss_mapa_genexus.json            # Contrato DOM de ESSI/GeneXus (sin PII)
│   ├── ARQUITECTURA.md                   # Reglas técnicas de mantenimiento
│   └── TIENDA_Y_DIFUSION.md              # Textos listos para tiendas y colegas
├── simulador/
│   └── simulador-sgss-v4.html            # Simulador local multi-pantalla
├── PRIVACY.md                            # Política de privacidad (cero recolección / sin PII)
└── ROADMAP.md                            # Historial de versiones
```

</details>

---

**Autor:** Dr. Stanyyer Garcia (*Stanyyer Isai Garcia Aguilar*)  
*Uso bajo responsabilidad profesional del médico prescriptor. Revisa siempre cada indicación antes de confirmar o imprimir en ESSI.*
