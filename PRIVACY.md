# Política de Privacidad — ESSI Tools

**Última actualización:** Diciembre de 2026  
**Autor:** Stanyyer Isai Garcia Aguilar  
**Aplicación:** Extensión ESSI Tools para navegadores Chromium y Mozilla Firefox (Manifest V3)

---

## 1. Cero recolección de datos de pacientes

**ESSI Tools no recopila, almacena en servidores propios, vende ni comparte datos personales ni información clínica de pacientes.**

La extensión se ejecuta de manera local dentro del navegador del usuario, únicamente sobre las pantallas del sistema ESSI de EsSalud (`sgss.essalud`).

## 2. Qué datos se guardan y dónde

La configuración personalizada se guarda en el navegador local (`chrome.storage.local` y `localStorage`):

- Paquetes personalizados de medicamentos y exámenes auxiliares.
- Plantillas de examen físico, preferencia de servicio por estación y textos rápidos programados.
- Preferencias de apariencia (tema visual, estilo de iconos, sonido y módulos activos).

De forma opcional (activa por defecto y desactivable desde el popup), estos mismos elementos de configuración se sincronizan mediante **`chrome.storage.sync`**, el servicio integrado de la cuenta de Google Chrome o Microsoft Edge del propio usuario. La extensión nunca sube datos de pacientes ni canales temporales de guardia de `ntfy.sh` a `chrome.storage.sync`.

El usuario puede exportar o borrar su respaldo local en cualquier momento desde el panel de la extensión.

## 3. Alertas opcionales al celular (`ntfy.sh`)

El módulo **Monitor de Tópico** ofrece alertas opcionales hacia un canal temporal en `ntfy.sh` para avisar cuando ingresa un nuevo paciente a la lista de espera:

- **Contenido anónimo:** antes de enviar cualquier notificación, `background.js` filtra nombres, DNI, carnet de extranjería, historia clínica y cualquier número largo identificable. Solo se envía un aviso operativo genérico.
- **Rotación automática por guardia:** el identificador del canal cambia automáticamente a las **08:00** y a las **20:00** (y puede renovarse manualmente en cualquier relevo), evitando que un profesional fuera de turno siga recibiendo avisos.
- El usuario puede desactivar el envío externo en cualquier momento y usar únicamente notificaciones locales del navegador.

## 4. Permisos utilizados

- **`storage`:** guarda paquetes personalizados, plantillas, textos rápidos y apariencia de forma local y, si está habilitado, mediante `chrome.storage.sync`.
- **`notifications`:** muestra avisos locales del sistema operativo cuando ingresa un paciente a tópico.
- **`http://sgss.essalud/*` y `https://sgss.essalud/*`:** permite mostrar los paneles de ayuda exclusivamente en las vistas de ESSI.
- **`https://ntfy.sh/*`:** usado únicamente cuando el usuario habilita los avisos anónimos al celular en **Monitor de Tópico**.

## 5. Contacto

Para dudas, sugerencias o reporte de incidencias relacionadas con privacidad o seguridad, escribir a [sgarciaa20_1@unc.edu.pe](mailto:sgarciaa20_1@unc.edu.pe) o abrir una incidencia en el repositorio oficial en [GitHub](https://github.com/Stanyyer/essi-tools).
