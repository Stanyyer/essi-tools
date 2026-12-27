<p align="center">
  <img src="icons/logo-512.png" alt="ESSI Tools" width="80" height="80">
</p>

<h1 align="center">ESSI Tools</h1>

<p align="center">
  Extensión para Chrome, Edge, Firefox, Brave y Opera orientada al sistema ESSI de EsSalud.<br>
  <a href="https://stanyyer.github.io/essi-tools/">Sitio web</a> ·
  <a href="https://stanyyer.github.io/essi-tools/manual.html">Manual completo</a> ·
  <a href="https://stanyyer.github.io/essi-tools/manual.html#faq">FAQ</a> ·
  <a href="https://github.com/Stanyyer/essi-tools/releases/latest">Descargar v3.0.6</a>
</p>

**ESSI Tools** es una extensión gratuita desarrollada en JavaScript nativo (Manifest V3) para navegadores Chromium (Google Chrome, Microsoft Edge, Brave y Opera) y **Mozilla Firefox**. Reduce pasos repetitivos en la prescripción de recetas, solicitud de exámenes auxiliares, notas clínicas y seguimiento de tópico dentro de `sgss.essalud`.

Todo se procesa de forma local en el navegador del usuario y no se envían historias clínicas a servidores externos.

## Cómo instalarla

1. Descarga el paquete correspondiente desde [Releases](https://github.com/Stanyyer/essi-tools/releases/latest):
   - `essi-tools-v3.0.6-local.zip` para instalación manual en Chrome, Edge, Brave u Opera (incluye soporte para el simulador local).
   - `essi-tools-v3.0.6-firefox.zip` para Mozilla Firefox 140+.
   - `essi-tools-v3.0.6-chrome-edge.zip` para Chrome Web Store y Microsoft Edge Add-ons.
2. Descomprime el archivo en una carpeta fija del equipo.
3. **Chrome, Edge, Brave u Opera:** abre `chrome://extensions` o `edge://extensions`, activa **Modo de desarrollador**, pulsa **Cargar descomprimida** y elige la carpeta con `manifest.json`.
4. **Firefox:** abre `about:debugging#/runtime/this-firefox`, pulsa **Cargar complemento temporal** y selecciona `manifest.json`.

Para probar fuera de la red del hospital, activa *Permitir acceso a URL de archivos* y abre `simulador/simulador-sgss-v4.html`.

## Primer uso

Auto-Receta, Auto-Laboratorio y Auto-Imágenes inician únicamente con la pestaña **BORRADOR** para evitar barras recargadas. Si deseas cargar ejemplos iniciales, usa **¿Deseas cargar paquetes base?** en el menú de ajustes de cada módulo. Para renombrar un paquete guardado, haz **clic derecho** sobre su pestaña.

Los paquetes personalizados, plantillas de examen físico, textos rápidos y temas se sincronizan opcionalmente mediante `chrome.storage.sync`. También puedes respaldar y restaurar todo en un archivo `.json` arrastrándolo sobre el popup.

## Módulos

- **Auto-Receta (`Alt + Q`):** petitorio local de 2,584 ítems con códigos SAP, alias frecuentes y resaltado Tall Man en pares LASA. Agrupa presentaciones en chips navegables por teclado, omite duplicados presentes en ESSI, excluye vistas no editables (`hepicrisis`, `hviewatenactmed`, etc.) y clona recetas previas desde `hrecetaregmed` hacia **BORRADOR**.
- **Auto-Laboratorio (`Alt + A`):** solicitudes de Patología Clínica (1,445 códigos CPS, excluye Anatomía Patológica) con etiquetas por muestra (`SANG`, `ORI`, `HEC`, `LCR`), reinicio por paciente y confirmación automática de la advertencia `#TXB_MSG` de resultado previo.
- **Auto-Imágenes (`Alt + A`):** estudios de Imagenología (1,062 códigos) identificados por modalidad (`RX`, `ECO`, `TAC`, `RMN`) con interruptor propio en el popup.
- **Editor de Texto (`Editor` o `Ctrl + Espacio`):** listas numeradas y con guiones, rotación de mayúsculas, limpieza de saltos duplicados, contador de caracteres, visor de saltos ocultos, SOAP, 9 perfiles de examen físico editables y hasta 40 textos rápidos (`Alt + Shift + 1..9` o `;abreviatura + Tab`).
- **Monitor de Tópico:** detecta pacientes pendientes en `hbusatentopico` por Acto Médico y distingue *Pendientes* de *Atendidos*. Lee dinámicamente los tópicos del selector de ESSI.

Más detalles y [preguntas frecuentes (FAQ)](https://stanyyer.github.io/essi-tools/manual.html#faq) en el [Manual de ESSI Tools](https://stanyyer.github.io/essi-tools/manual.html).

## Atajos de teclado

| Módulo | Atajo | Acción |
| :--- | :--- | :--- |
| Auto-Receta | `Alt + Q` | Mostrar o minimizar panel |
| Auto-Laboratorio / Auto-Imágenes | `Alt + A` | Mostrar o minimizar panel |
| Receta y Laboratorio | `Shift + Enter` | Añadir nueva fila vacía |
| Receta y Laboratorio | `Ctrl + Z` / `Ctrl + Y` | Deshacer o rehacer |
| Receta y Laboratorio | `Ctrl + C` / `Ctrl + V` / `Supr` | Copiar, pegar o eliminar filas seleccionadas |
| Receta y Laboratorio | `Esc` | Detener carga o cerrar ventana abierta |
| Editor de Texto | `Ctrl + Espacio` | Abrir o cerrar panel |
| Editor de Texto | `Alt + 1` / `Alt + -` | Numerar o poner guiones |
| Editor de Texto | `Alt + U` / `Alt + L` / `Alt + P` | Rotar mayúsculas / limpiar saltos / ver saltos ocultos |
| Editor de Texto | `Alt + S` / `Alt + X` | Insertar SOAP / examen físico |
| Editor de Texto | `Alt + Shift + 1..9` | Insertar texto rápido por orden |
| Editor de Texto | `;abreviatura` + `Tab` | Expandir texto rápido |

## Alertas móviles del Monitor de Tópico

Opcionalmente puedes recibir avisos en Android o iPhone con `ntfy.sh`. Cada tópico tiene su propio canal y rota automáticamente a las **08:00** y **20:00** (o manualmente en cualquier relevo).

Al pulsar **QR** se abre [ntfy.html](https://stanyyer.github.io/essi-tools/ntfy.html), que prioriza `ntfy://` en Android y **Copiar canal** en iPhone/Safari. Antes de enviar cualquier aviso se filtran nombres, DNI y número de historia clínica. Si la red del hospital bloquea `ntfy.sh`, se mantienen las alertas locales en la computadora.

## Privacidad

ESSI Tools no tiene servidores propios ni recopila datos de pacientes. La sincronización en la nube se limita a paquetes, plantillas, textos rápidos y preferencias en `chrome.storage.sync`. Ver [PRIVACY.md](PRIVACY.md).

## Apoyar el proyecto

ESSI Tools es gratuito y de código abierto. Si deseas apoyar el desarrollo y mantenimiento independiente del proyecto, puedes hacer una donación 100 % voluntaria (no desbloquea funciones ni limita el uso gratuito).

<details>
  <summary><strong>Apoyar el proyecto</strong></summary>
  <br>
  <p align="center">
    <img src="icons/yape-qr.png" alt="Código QR de Yape para apoyar ESSI Tools" width="196" height="196">
  </p>
  <p align="center">
    <strong>Yape / Plin (Perú)</strong> · Donación internacional en <a href="https://ko-fi.com/stanyyergarcia"><strong>ko-fi.com/stanyyergarcia</strong></a>
  </p>
</details>

## Estructura del proyecto

```text
.
├── manifest.json            # Configuración MV3 base (v3.0.6)
├── background.js            # Service Worker: ntfy por tópico/turno, sync en la nube y apertura de manual
├── popup.html / popup.js    # Panel global, selector de tópico, QR, respaldo y sincronización
├── manual.html / .css / .js # Manual en formato biblioteca con índice lateral, FAQ y sección del autor
├── index.html               # Página pública para GitHub Pages
├── ntfy.html                # Página puente móvil para abrir o copiar el canal ntfy
├── favicon.ico              # Icono multi-resolución (16×16 y 48×48)
├── .github/FUNDING.yml      # Botón Sponsor de GitHub vinculado a Ko-fi
├── tools/build_stores.py    # Empaquetador para Chrome Web Store, Edge Add-ons, Firefox AMO y local
├── modules/                 # Módulos: auto-receta, auto-laboratorio, hud-clinico, monitor-topico, presets-bridge, qr-offline
├── data/                    # Catálogos locales, fuentes offline, iconos 3D y estilos
├── icons/                   # Iconos de la extensión y logo de cabecera
├── docs/                    # Contrato DOM GeneXus, arquitectura y guía de publicación en tiendas
├── tests/                   # Suite automática: JSON, sintaxis JS, 34 pruebas NLP y Playwright E2E
├── simulador/               # Simulador local multi-pantalla
├── PRIVACY.md               # Política de privacidad
└── ROADMAP.md               # Registro técnico de versiones
```

---

by [Stanyyer Garcia](https://stanyyer.github.io/essi-tools/manual.html#about-me) (*Stanyyer Isai Garcia Aguilar*) · Estudiante de Medicina, Universidad Nacional de Cajamarca (UNC), Cajamarca, Perú · [sgarciaa20_1@unc.edu.pe](mailto:sgarciaa20_1@unc.edu.pe)

*Cada prescripción, orden de examen o texto clínico debe ser revisado y confirmado por el profesional antes de guardarlo o imprimirlo en ESSI.*
