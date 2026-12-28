# Guía de publicación en tiendas — ESSI Tools

Los paquetes compilados se generan automáticamente en `dist-v3.0.8/` ejecutando:

```powershell
"C:\Program Files\Inkscape\bin\python.exe" tools/build_stores.py
```

Esto crea tres archivos separados sin modificar el `manifest.json` de desarrollo:

| Archivo | Destino | Notas |
| :--- | :--- | :--- |
| `essi-tools-v3.0.8-chrome-edge.zip` | Chrome Web Store y Microsoft Edge Add-ons | `manifest.json` en la raíz, sin orígenes `localhost` ni `file://` |
| `essi-tools-v3.0.8-firefox.zip` | Mozilla Add-ons (AMO) | `manifest.json` en la raíz, `background.scripts` y `browser_specific_settings.gecko` con `data_collection_permissions: { required: ["none"] }` |
| `essi-tools-v3.0.8-local.zip` | Instalación manual descomprimida | Incluye soporte para `simulador/simulador-sgss-v4.html` |

---

## Datos comunes para las tres tiendas

- **Nombre:** ESSI Tools
- **Resumen corto:** Extensión para agilizar recetas, exámenes auxiliares, notas clínicas y seguimiento de tópico en ESSI de EsSalud.
- **Categoría:** Productividad (o Herramientas / Flujo de trabajo)
- **Sitio web:** `https://stanyyer.github.io/essi-tools/`
- **Política de privacidad:** `https://github.com/Stanyyer/essi-tools/blob/main/PRIVACY.md`
- **Manual:** `https://stanyyer.github.io/essi-tools/manual.html`
- **Soporte / contacto:** `sgarciaa20_1@unc.edu.pe`
- **Iconos:** `icons/icon128.png` (128×128) y `icons/logo-512.png` (512×512)
- **Capturas recomendadas:** usar exclusivamente `simulador/simulador-sgss-v4.html` con datos ficticios (nunca mostrar pacientes reales).

---

## 1. Microsoft Edge Add-ons (prioridad 1 — gratis)

1. Crear cuenta de desarrollador en [Microsoft Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/overview) (sin costo).
2. Pulsar **Create new extension** y subir **`essi-tools-v3.0.8-chrome-edge.zip`**.
3. Completar descripción, categoría, iconos, capturas y URL de privacidad (`PRIVACY.md`).
4. En notas para el revisor, explicar brevemente que la extensión opera solo sobre la intranet `sgss.essalud` y que puede probarse en el simulador público del repositorio.
5. Enviar a revisión (suele aprobarse en pocos días).

### Publicación automática en Edge (opcional)
Al publicar un tag `v*`, GitHub Actions ejecuta `tools/publish_edge.py` si existen estos 3 secrets en **Settings → Secrets and variables → Actions**:
- `EDGE_PRODUCT_ID`: GUID del producto en *Extension overview*.
- `EDGE_CLIENT_ID`: Client ID de *Microsoft Edge → Publish API*.
- `EDGE_API_KEY`: API Key de *Publish API* (recordatorio: vence cada **72 días** y debe renovarse).

Si alguno falta, el job se omite sin fallar el flujo de CI.

---

## 2. Mozilla Firefox Add-ons / AMO (prioridad 2 — gratis)

1. Iniciar sesión en [Mozilla Add-ons Developer Hub](https://addons.mozilla.org/developers/) (sin costo).
2. Pulsar **Submit a New Add-on** → elegir distribución **On this site** (pública).
3. Subir **`essi-tools-v3.0.8-firefox.zip`**.
4. Cuando pregunte si el código está minificado u ofuscado, elegir **No** (es JavaScript puro legible, sin build step).
5. Completar descripción, capturas, correo de soporte y política de privacidad.
6. Confirmar la declaración de datos: la extensión no recopila ni transmite datos personales (`required: ["none"]`).
7. Enviar a revisión. Una vez firmado, Firefox instalará y actualizará automáticamente la extensión desde AMO.

---

## 3. Chrome Web Store (prioridad 3 — pago único de \$5 USD)

1. Entrar al [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) y abonar el registro único de **\$5 USD**.
2. Pulsar **New item** y subir **`essi-tools-v3.0.8-chrome-edge.zip`**.
3. En la pestaña **Privacy practices**, justificar cada permiso de forma concisa:
   - `storage`: guarda paquetes personalizados, plantillas, textos rápidos y preferencias (con sincronización opcional vía `chrome.storage.sync`).
   - `notifications`: muestra avisos locales del navegador cuando ingresa un paciente a tópico.
   - `sgss.essalud`: inyecta los paneles de asistencia únicamente en el sistema ESSI de EsSalud.
   - `ntfy.sh`: se utiliza solo si el usuario activa alertas operativas anónimas hacia su celular en Monitor de Tópico.
4. Marcar la casilla certificando que no se recopilan datos personales ni se venden a terceros, y enlazar `PRIVACY.md`.
5. Añadir capturas del simulador (1280×800), icono 128×128 y enviar a revisión.
