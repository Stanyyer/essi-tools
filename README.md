<p align="center">
  <img src="icons/logo-512.png" alt="ESSI Tools" width="84" height="84">
</p>

<h1 align="center">ESSI Tools</h1>

<p align="center">
  Extensión para navegadores Chromium diseñada para agilizar el flujo de trabajo en el sistema ESSI de EsSalud.<br>
  <a href="https://stanyyer.github.io/essi-tools/">Sitio web</a> ·
  <a href="https://stanyyer.github.io/essi-tools/manual.html">Manual completo</a> ·
  <a href="https://github.com/Stanyyer/essi-tools/releases/latest">Descargar v3.0.0</a> ·
  <a href="https://ko-fi.com/stanyyergarcia">Ko-fi</a>
</p>

**ESSI Tools** es una extensión gratuita desarrollada en JavaScript nativo (Manifest V3) que se puede instalar en Google Chrome, Microsoft Edge, Brave y Opera. Su objetivo es reducir la repetición de pasos en la prescripción de recetas, la solicitud de exámenes auxiliares, la redacción de notas clínicas y el seguimiento de pacientes en tópico dentro de `sgss.essalud`.

El procesamiento ocurre de forma local en el navegador del usuario y no envía historias clínicas a servidores externos.

## Cómo instalarla

1. Descargar el archivo `essi-tools-v3.0.0.zip` desde la sección de [Releases](https://github.com/Stanyyer/essi-tools/releases/latest).
2. Descomprimir el contenido en una carpeta fija del equipo.
3. Abrir `chrome://extensions` en Chrome o `edge://extensions` en Edge y activar **Modo de desarrollador**.
4. Pulsar **Cargar descomprimida** y seleccionar la carpeta que contiene el archivo `manifest.json`.

Para probar la extensión fuera de la red del hospital, se puede habilitar *Permitir acceso a URL de archivos* y abrir `simulador/simulador-sgss-v4.html`.

## Cómo empezar a usarla

Al instalar la extensión, Auto-Receta, Auto-Laboratorio y Auto-Imágenes inician únicamente con la pestaña **BORRADOR**, que se abre con un solo clic. Esto permite armar órdenes temporales sin llenar la barra de pestañas con paquetes innecesarios. Si se desean ejemplos iniciales, el menú de ajustes de cada módulo incluye la opción **¿Deseas cargar paquetes base?**.

Los paquetes personalizados, plantillas de examen físico, textos rápidos programados y preferencias de tema se sincronizan opcionalmente con la cuenta de Chrome o Edge mediante `chrome.storage.sync`. También pueden respaldarse y restaurarse en un archivo `.json` arrastrándolo sobre el popup de la extensión.

## Qué hace cada herramienta

- **Auto-Receta (`Alt + Q`):** busca sobre un petitorio local de 2,584 ítems con códigos SAP, alias frecuentes y resaltado Tall Man en pares LASA. Agrupa presentaciones en chips navegables por teclado, omite códigos ya presentes en la grilla de ESSI, advierte sobre saldo cero o bloqueos de almacén y permite clonar una receta visible hacia **BORRADOR** mediante *Re-recetar desde ESSI*.
- **Auto-Laboratorio (`Alt + A`):** trabaja exclusivamente en solicitudes de Patología Clínica (1,445 análisis CPS) y excluye Anatomía Patológica. Prioriza exámenes frecuentes, etiqueta el tipo de muestra (`SANG`, `ORI`, `HEC`, `LCR`) editable con clic derecho, reinicia el borrador al cambiar de paciente y salta los códigos con error sin abortar el resto de la lista.
- **Auto-Imágenes (`Alt + A`):** solicita estudios de Imagenología (1,062 ítems) identificados por modalidad (`RX`, `ECO`, `TAC`, `RMN`) con un interruptor independiente en el popup.
- **Editor de Texto (botón `Editor` o `Ctrl + Espacio`):** se abre desde la pestaña flotante inferior derecha o con teclado dentro de cualquier nota clínica. Incluye listas numeradas y con guiones, rotación de mayúsculas, limpieza de saltos duplicados al pegar, contador de caracteres, visor de saltos ocultos, plantilla SOAP y 9 perfiles de examen físico (Emergencia y Hospitalización) editables y con memoria por estación. Además permite programar hasta 40 **textos rápidos** insertables mediante clic, `Alt + Shift + 1..9` o abreviaturas tipo `;alta` + `Tab`.
- **Monitor de Tópico:** detecta la llegada de pacientes pendientes en `hbusatentopico` utilizando el número de Acto Médico y distingue el modo *Pendientes* del modo *Atendidos* para evitar falsas alertas. Lee dinámicamente los tópicos del selector de ESSI para adaptarse a distintos hospitales.

El detalle completo de cada función se encuentra en el [Manual de ESSI Tools](https://stanyyer.github.io/essi-tools/manual.html).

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

## Estructura del proyecto

```text
.
├── manifest.json            # Configuración MV3 (v3.0.0)
├── background.js            # Service Worker: ntfy por tópico/turno, sync en la nube y apertura de manual
├── popup.html / popup.js    # Panel global, selector de tópico, QR, respaldo y sincronización
├── manual.html / .css / .js # Manual en formato biblioteca con índice lateral y sección del autor
├── index.html               # Página pública para GitHub Pages
├── ntfy.html                # Página puente móvil para abrir o copiar el canal ntfy
├── modules/                 # Módulos: auto-receta, auto-laboratorio, hud-clinico, monitor-topico, presets-bridge, qr-offline
├── data/                    # Catálogos locales, fuentes offline, iconos y estilos
├── icons/                   # Iconos de la extensión y logo de cabecera
├── docs/                    # Contrato DOM GeneXus, arquitectura y notas de publicación
├── simulador/               # Simulador local multi-pantalla
├── PRIVACY.md               # Política de privacidad
└── ROADMAP.md               # Registro de versiones
```

---

by [Stanyyer Garcia](https://stanyyer.github.io/essi-tools/manual.html#about-me) (*Stanyyer Isai Garcia Aguilar*) · [Apoyar en Ko-fi](https://ko-fi.com/stanyyergarcia)

*Cada prescripción, orden de examen o texto clínico debe ser revisado y confirmado por el profesional antes de guardarlo o imprimirlo en ESSI.*
