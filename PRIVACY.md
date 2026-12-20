# Política de Privacidad — ESSI Tools

**Última actualización:** Diciembre de 2026  
**Autor:** Stanyyer Isai Garcia Aguilar  
**Aplicación:** Extensión ESSI Tools para Google Chrome y Microsoft Edge (Manifest V3)

---

## 1. Principio fundamental: cero recolección de datos de pacientes

**ESSI Tools no recopila, almacena en servidores externos, vende ni comparte datos personales ni información clínica de pacientes.**

La extensión funciona completamente de forma **local y offline** dentro del navegador del médico, exclusivamente sobre las pantallas del sistema ESSI de EsSalud (`sgss.essalud`).

## 2. Qué datos se guardan y dónde

Toda la configuración que personaliza el usuario se almacena únicamente en el navegador local (`chrome.storage.local` y `localStorage`):

- Paquetes personalizados de medicamentos y exámenes auxiliares.
- Plantillas de notas clínicas (SOAP y Examen Físico) y preferencia de servicio por estación.
- Preferencias de apariencia (tema visual, estilo de iconos, sonido y módulos activos).

Ninguno de estos datos contiene información de pacientes ni se envía a servidores propios del desarrollador. El usuario puede exportar o borrar su respaldo local en cualquier momento desde el panel de la extensión.

## 3. Alertas opcionales al celular (`ntfy.sh`)

El módulo **Monitor de Tópico** ofrece alertas opcionales hacia un canal temporal en `ntfy.sh` para avisar cuando ingresa un nuevo paciente a la lista de espera:

- **Contenido estrictamente anónimo:** antes de enviar cualquier notificación, el `background.js` aplica un filtro que impide incluir nombres, DNI, carnet de extranjería, historia clínica, diagnósticos o cualquier dato identificable. Solo se envía un aviso operativo genérico (por ejemplo: *"Nuevo paciente en Tópico · Hora: 14:22"*).
- **Rotación automática por guardia:** el identificador del canal cambia automáticamente a las **08:00** y a las **20:00** (y puede renovarse manualmente en cualquier relevo), evitando que un profesional fuera de turno siga recibiendo avisos.
- El usuario puede desactivar el envío externo en cualquier momento y usar únicamente notificaciones locales del navegador.

## 4. Permisos utilizados

- **`storage`:** guarda paquetes personalizados, plantillas y apariencia en el equipo local.
- **`notifications`:** muestra avisos locales del sistema operativo cuando ingresa un paciente a tópico.
- **`http://sgss.essalud/*` y `https://sgss.essalud/*`:** permite mostrar los paneles de ayuda exclusivamente en las vistas clínicas de ESSI (EsSalud).
- **`https://ntfy.sh/*`:** usado únicamente cuando el usuario habilita los avisos anónimos al celular en **Monitor de Tópico**.

## 5. Contacto

Para dudas, sugerencias o reporte de incidencias relacionadas con privacidad o seguridad, contactar al autor a través del repositorio oficial del proyecto.
