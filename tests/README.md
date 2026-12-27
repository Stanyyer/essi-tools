# Pruebas automáticas — ESSI Tools

Esta carpeta funciona como un **control de calidad automático** antes de empaquetar o llevar una nueva versión al hospital. Todo usa páginas simuladas ficticias: **jamás contiene ni envía datos de pacientes**.

## Qué hay aquí

- **`run_all.py`** — El botón de encendido. Corre las 4 revisiones en orden y al final te dice si todo pasó (`[PASS]`) o si algo falló (`[FAIL]`).
- **`test_nlp.js`** — Suite de **34 pruebas de regresión clínica y posológica** en Node.js sobre `modules/auto-receta.js` y el petitorio local real (`data/diccionario_maestro_essalud.json`): valida fracciones (`1/2`, `1 y 1/2`), mezclas electrolíticas, protección de pares LASA (`ClNa 0.9%` vs `Hipersodio 20%`, `Warfarina 5 mg` vs `1 mg`, `Furosemida VO` vs ampolla, `Fenoterol` fuera de petitorio), filtrado de órdenes de piso y cancelación de corrida si cambia el paciente.
- **`e2e_essi_tools.py`** — Un navegador robot (Playwright) que carga tu extensión real en Chromium y prueba los flujos más importantes:
  1. **Popup:** versión igual a `manifest.json`, sin selector Noto/3D (`[data-icon]` ausente) y enlace a GitHub.
  2. **Auto-Receta (histórica + Re-recetar + renombrado + exclusiones):** lee una receta antigua (`hrecetaregmed`), clona 3 medicamentos ficticios, bloquea el envío en modo solo lectura, verifica la transferencia a `BORRADOR` en `hregrecetaemer`, comprueba el **renombrado con clic derecho** (preservando orden y protegiendo `BORRADOR`) y confirma que **no se monta** en `hviewatenactmed`, `hepicrisis` ni pantallas sin formulario editable.
  3. **Auto-Laboratorio (`#TXB_MSG` + renombrado):** verifica el **renombrado con clic derecho** (`#al-rename-modal`, preservando orden y protegiendo `BORRADOR`) y la auto-confirmación con 2.º clic en *Grabar* cuando ESSI advierte que el paciente ya tuvo un resultado previo del examen.
  4. **Asa de redimensionado (3 líneas):** comprueba que esté en la esquina inferior izquierda, se pueda arrastrar para ensanchar y guarde el ancho en Auto-Receta y Auto-Lab.
  5. **Iconos 3D por defecto en menú:** confirma que el rayo de `BORRADOR` dentro del menú sea un icono 3D (`<img>`) por defecto sin configuración previa.
  6. **Monitor de Tópico:** cambia de *Pendientes → Atendidos → Pendientes* y verifica que el contador no se bloquee ni dispare falsas alertas.
  7. **Manual, `index.html` y puente `ntfy.html`:** verifica la sección de Preguntas Frecuentes (`#faq`), el panel desplegable `#support-drawer` (oculto al inicio, visible al pulsar el botón con QR `784×784`), y simula un iPhone (oculta `ntfy://` y prioriza *Copiar*) y un Android (mantiene `ntfy://`).

## Instalación (solo una vez en tu PC)

Necesitas **Python 3** y **Node.js**. Para la parte del navegador robot, ejecuta una sola vez en tu terminal:

```bash
pip install playwright
playwright install chromium
```

## Cómo ejecutarlas

Desde la carpeta principal del proyecto (`essi-tools`):

```bash
# Todas las pruebas (JSON, sintaxis JS y navegador Playwright)
python tests/run_all.py

# Solo revisión rápida (sin abrir navegador, tarda 1 segundo)
python tests/run_all.py --quick
```

> En Linux/macOS puedes usar `python3` en lugar de `python`.

## Cómo leer el resultado

- **`[PASS]`** → Esa función pasó la prueba tal como se esperaba.
- **`[FAIL]`** → Algo se rompió o no se comporta como debería. Copia el mensaje que sale debajo y pégaselo a la IA para corregirlo antes de publicar.

## Cómo agregar pruebas nuevas (sin saber programar)

1. Describe el caso en español normal, por ejemplo:
   > *"Agrega una prueba en `tests/e2e_essi_tools.py` para verificar que si borro un paquete en Auto-Lab, no se borren los demás."*
2. Pídele a la IA que actualice la prueba y ejecute `python3 tests/run_all.py`.
3. **Regla de oro de privacidad:** si usas un fragmento de HTML sacado de ESSI con `F12` para imitar una pantalla nueva, **borra siempre nombres, DNI, teléfonos, códigos de historia clínica y cualquier dato real de paciente** antes de guardarlo aquí.

> Nota: `tools/build_stores.py` no incluye la carpeta `tests/` en los `.zip` de Chrome, Edge, Firefox ni uso local, así que los paquetes finales siguen limpios y livianos.

## Ejecución automática en GitHub (GitHub Actions)

El archivo [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) corre estas mismas pruebas cada vez que subes cambios a `main`, abres un Pull Request, creas una etiqueta `v*` o pulsas **Run workflow** en la pestaña **Actions** de GitHub:

1. Valida `manifest.json`, los JSON de `data/` y la sintaxis JS (`node --check`).
2. Ejecuta las pruebas E2E en Chromium real con Playwright (`python tests/run_all.py`).
3. Si todo sale en verde, ejecuta `tools/build_stores.py` y deja los 3 `.zip` (`chrome-edge`, `firefox` y `local`) listos para descargar durante 30 días en la sección **Artifacts** de esa ejecución.

