<p align="center">
  <img src="icons/logo-512.png" alt="ESSI Tools" width="84" height="84">
</p>

<h1 align="center">ESSI Tools</h1>

<p align="center">
  Extensión para Chrome, Edge, Firefox, Brave y Opera diseñada para agilizar el flujo de trabajo en el sistema ESSI de EsSalud.<br>
  <a href="https://stanyyer.github.io/essi-tools/">Sitio web</a> ·
  <a href="https://stanyyer.github.io/essi-tools/manual.html">Manual completo</a> ·
  <a href="https://stanyyer.github.io/essi-tools/manual.html#faq">FAQ</a> ·
  <a href="https://github.com/Stanyyer/essi-tools/releases/latest">Descargar v3.0.7</a> ·
  <a href="https://ko-fi.com/stanyyergarcia">Apoyar en Ko-fi</a>
</p>

<p align="center">
  <a href="https://ko-fi.com/stanyyergarcia"><img src="https://ko-fi.com/img/githubbutton_sm.svg" alt="Cómprame un café en Ko-fi" height="36"></a>
</p>

**ESSI Tools** es una extensión gratuita desarrollada en JavaScript nativo (Manifest V3) compatible con navegadores Chromium (Google Chrome, Microsoft Edge, Brave y Opera) y con **Mozilla Firefox**. Su objetivo es reducir la repetición de pasos en la prescripción de recetas, la solicitud de exámenes auxiliares, la redacción de notas clínicas y el seguimiento de pacientes en tópico dentro de `sgss.essalud`.

El procesamiento ocurre de forma local en el navegador del usuario y no envía historias clínicas a servidores externos.

## Cómo instalarla

1. Descargar el paquete correspondiente desde la sección de [Releases](https://github.com/Stanyyer/essi-tools/releases/latest):
   - `essi-tools-v3.0.7-local.zip` para instalación manual en Chrome, Edge, Brave u Opera (incluye soporte para el simulador local).
   - `essi-tools-v3.0.7-firefox.zip` para Mozilla Firefox.
   - `essi-tools-v3.0.7-chrome-edge.zip` es el paquete de tienda listo para Chrome Web Store y Microsoft Edge Add-ons.
2. Descomprimir el contenido en una carpeta fija del equipo.
3. **En Chrome, Edge, Brave u Opera:** abrir `chrome://extensions` o `edge://extensions`, activar **Modo de desarrollador**, pulsar **Cargar descomprimida** y seleccionar la carpeta que contiene `manifest.json`.
4. **En Firefox:** abrir `about:debugging#/runtime/this-firefox`, pulsar **Cargar complemento temporal** y seleccionar el archivo `manifest.json` dentro del paquete de Firefox.

Para probar la extensión fuera de la red del hospital, se puede habilitar *Permitir acceso a URL de archivos* y abrir `simulador/simulador-sgss-v4.html`.

## Cómo empezar a usarla

Al instalar la extensión, Auto-Receta, Auto-Laboratorio y Auto-Imágenes inician únicamente con la pestaña **BORRADOR**, que se abre con un solo clic. Esto permite armar órdenes temporales sin llenar la barra de pestañas con paquetes innecesarios. Si se desean ejemplos iniciales, el menú de ajustes de cada módulo incluye la opción **¿Deseas cargar paquetes base?**. Para renombrar un paquete guardado, haz **clic derecho** sobre su pestaña.

Los paquetes personalizados, plantillas de examen físico, textos rápidos programados y preferencias de tema se sincronizan opcionalmente con la cuenta del navegador mediante `chrome.storage.sync`. También pueden respaldarse y restaurarse en un archivo `.json` arrastrándolo sobre el popup de la extensión.

## Qué hace cada herramienta

- **Auto-Receta (`Alt + Q`):** busca sobre un petitorio local de 2,584 ítems con códigos SAP, alias frecuentes y resaltado Tall Man en pares LASA. Agrupa presentaciones en chips navegables por teclado, omite códigos ya presentes en la grilla de ESSI, advierte sobre saldo cero o bloqueos de almacén y permite clonar una receta visible hacia **BORRADOR** mediante *Re-recetar desde ESSI*.
- **Auto-Laboratorio (`Alt + A`):** trabaja exclusivamente en solicitudes de Patología Clínica (1,445 análisis CPS) y excluye Anatomía Patológica. Prioriza exámenes frecuentes, etiqueta el tipo de muestra (`SANG`, `ORI`, `HEC`, `LCR`) editable con clic derecho, reinicia el borrador al cambiar de paciente y salta los códigos con error sin abortar el resto de la lista.
- **Auto-Imágenes (`Alt + A`):** solicita estudios de Imagenología (1,062 ítems) identificados por modalidad (`RX`, `ECO`, `TAC`, `RMN`) con un interruptor independiente en el popup.
- **Editor de Texto (botón `Editor` o `Ctrl + Espacio`):** se abre desde la pestaña flotante inferior derecha o con teclado dentro de cualquier nota clínica. Incluye listas numeradas y con guiones, rotación de mayúsculas, limpieza de saltos duplicados al pegar, contador de caracteres, visor de saltos ocultos, plantilla SOAP y 9 perfiles de examen físico (Emergencia y Hospitalización) editables y con memoria por estación. Además permite programar hasta 40 **textos rápidos** insertables mediante clic, `Alt + Shift + 1..9` o abreviaturas tipo `;alta` + `Tab`.
- **Monitor de Tópico:** detecta la llegada de pacientes pendientes en `hbusatentopico` utilizando el número de Acto Médico y distingue el modo *Pendientes* del modo *Atendidos* para evitar falsas alertas. Lee dinámicamente los tópicos del selector de ESSI para adaptarse a distintos hospitales.

El detalle completo de cada función y las [preguntas frecuentes (FAQ)](https://stanyyer.github.io/essi-tools/manual.html#faq) se encuentran en el [Manual de ESSI Tools](https://stanyyer.github.io/essi-tools/manual.html).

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
| Editor de Texto | `Alt + Shift + 1..9` | Insertar texto rápido programado según orden |
| Editor de Texto | `;abreviatura` + `Tab` | Expandir texto rápido programado |

## Monitor de Tópico y alertas móviles

El Monitor de Tópico ofrece notificaciones opcionales en teléfonos Android e iPhone mediante `ntfy.sh`. Cada tópico recibe un canal propio que rota automáticamente en cada cambio de guardia (**08:00** y **20:00**) y puede renovarse manualmente en cualquier relevo.

Al pulsar **QR**, se genera un código que abre [ntfy.html](https://stanyyer.github.io/essi-tools/ntfy.html) con acceso directo a la app `ntfy`, botón para copiar el canal y vista en navegador. Antes de enviar cualquier aviso se filtran nombres, DNI, carnet de extranjería e historia clínica; solo se emite un aviso operativo genérico. Si la red del hospital bloquea `ntfy.sh`, se conservan las alertas locales y el sonido en la computadora.

## Privacidad

ESSI Tools no tiene servidores propios ni recopila datos personales de pacientes. La sincronización en la nube se limita a paquetes, plantillas, textos rápidos y preferencias de interfaz mediante `chrome.storage.sync`. Los detalles completos se encuentran en [PRIVACY.md](PRIVACY.md).

## Apoyar el proyecto

ESSI Tools es gratuito y de código abierto. Si deseas apoyar el desarrollo y mantenimiento independiente del proyecto, puedes realizar una donación **100 % voluntaria** (no desbloquea funciones ni limita el uso gratuito). Los aportes ayudan a cubrir el registro en **Chrome Web Store**, el mantenimiento de los catálogos locales y la compatibilidad continua con Chrome, Edge y Firefox.

<details>
  <summary><strong>Apoyar el proyecto</strong></summary>
  <br>
  <p align="center">
    <img src="icons/yape-qr.png" alt="Código QR de Yape para apoyar ESSI Tools" width="196" height="196">
  </p>
  <p align="center">
    <strong>Yape / Plin (Perú)</strong> · Donación internacional en <a href="https://ko-fi.com/stanyyergarcia"><strong>ko-fi.com/stanyyergarcia</strong></a>
  </p>
  <p align="center">
    <a href="https://ko-fi.com/stanyyergarcia">
      <img src="https://ko-fi.com/img/githubbutton_sm.svg" alt="Cómprame un café en Ko-fi" height="40">
    </a>
  </p>
</details>

## Estructura del proyecto

```text
.
├── manifest.json            # Configuración MV3 base (v3.0.7)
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
└── ROADMAP.md               # Registro de versiones
```

---

by [Stanyyer Garcia](https://stanyyer.github.io/essi-tools/manual.html#about-me) (*Stanyyer Isai Garcia Aguilar*) · Estudiante de Medicina, Universidad Nacional de Cajamarca (UNC), Cajamarca, Perú · [sgarciaa20_1@unc.edu.pe](mailto:sgarciaa20_1@unc.edu.pe)

*Cada prescripción, orden de examen o texto clínico debe ser revisado y confirmado por el profesional antes de guardarlo o imprimirlo en ESSI.*
