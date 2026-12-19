# Kit de Publicación y Difusión — ESSI Tools

Textos listos para copiar y pegar al publicar en **Chrome Web Store**, **Microsoft Edge Add-ons** y al compartir con colegas en el hospital.

---

## 1. Ficha para Chrome Web Store y Microsoft Edge Add-ons

### Título (SEO + Marca)
```text
ESSI Tools — Recetas, Exámenes y Notas para SGSS
```

### Descripción corta (122 / 132 caracteres)
```text
Ahorra tiempo en EsSalud SGSS: paquetes de recetas y exámenes, editor de texto con plantillas y monitor de tópico.
```

### Descripción detallada
```text
Menos clics en SGSS, más tiempo con el paciente.

ESSI Tools es una extensión gratuita y 100 % offline diseñada por médicos de guardia para agilizar el trabajo diario en el sistema SGSS / ESSI de EsSalud, sin servidores externos y sin tocar ni enviar datos de pacientes.

¿QUÉ INCLUYE?

1. Auto-Receta (Alt + Q)
• Carga tus paquetes de medicamentos e insumos en segundos y omite automáticamente lo que ya figura en la receta.
• Buscador instantáneo con el petitorio local (2,584 ítems) y resaltado visual Tall Man en pares LASA para reducir errores de selección.
• Borrador rápido en 1 clic, opción "Re-recetar desde SGSS" y avisos claros cuando un medicamento no tiene stock o está bloqueado en almacén.

2. Auto-Lab y Auto-Imágenes (Alt + A)
• Solicitud ágil de análisis de Patología Clínica (1,443 ítems) y estudios de Imagenología (1,062 ítems) desde paquetes prearmados o buscador directo.
• Etiquetas visuales por muestra (Sangre, Orina, Heces, LCR) y modalidad (RX, ECO, TAC, RMN).

3. Editor de Texto (Ctrl + Espacio)
• Permanece oculto para no estorbar hasta que pulsas Ctrl + Espacio dentro de cualquier nota clínica.
• Plantilla SOAP fija (S)(O)(A)(P) y Examen Físico editable en modo Emergencia (resumido) o Hospitalización (completo) para 9 perfiles clínicos (Emergencia Adulto, Medicina Interna, Cirugía General, Posoperado, Ginecología, Obstetricia, Pediatría, Neonatología y Adulto Hospitalizado).
• Listas numeradas, viñetas, rotación de mayúsculas/minúsculas (Alt + U), limpieza de saltos y contador de caracteres.

4. Monitor de Tópico
• Detecta nuevos ingresos en la lista de tópico y te avisa en pantalla o en tu celular mediante código QR offline.
• Privacidad por guardia: el canal de alertas cambia automáticamente a las 08:00 y 20:00, y nunca envía nombres, DNI ni historia clínica.

PRIVACIDAD Y RESPALDO
• 100 % local: tus paquetes y plantillas se guardan solo en tu navegador y puedes respaldarlos en un archivo en 1 clic.
• Cero seguimiento, cero publicidad y cero datos de pacientes fuera del navegador.
• 4 temas visuales (Claro, Oscuro para guardia nocturna, Teal y Clásico).

Desarrollado por Stanyyer Isai Garcia Aguilar.
```

---

## 2. Justificación de permisos (Formulario Chrome Web Store)

- **Propósito único (*Single Purpose*):**
  > Asistente de productividad clínica offline para agilizar el registro de recetas, solicitudes de laboratorio/imágenes, formato de notas médicas y avisos anónimos de lista de espera dentro del sistema SGSS/ESSI de EsSalud.
- **`storage`:** Guarda localmente las preferencias de tema, paquetes personalizados de recetas/exámenes y plantillas de notas clínicas del usuario.
- **`notifications`:** Emite notificaciones locales del navegador cuando aparece un nuevo paciente en la lista de tópico.
- **`http://sgss.essalud/*` y `https://sgss.essalud/*`:** Restringe la ejecución de los paneles clínicos únicamente a las pantallas del sistema SGSS/ESSI de EsSalud.
- **`https://ntfy.sh/*`:** Envía avisos operativos genéricos y sin datos de pacientes cuando el usuario activa alertas al celular en el módulo Monitor de Tópico.
- **Prácticas de privacidad (*Privacy Practices*):** Marcar que la extensión **NO recopila ni transmite** información personal identificable, historial de navegación ni datos de salud a servidores del desarrollador.

---

## 3. Guion para las 4 capturas de tienda (`1280×800`)

Tomar siempre sobre `simulador/simulador-sgss-v4.html` (cero datos reales de pacientes):

1. **Lámina 1 — Recetas en segundos:** Auto-Receta abierta mostrando buscador con resaltado Tall Man LASA y botón `▶ Cargar receta`.
   - *Titular sugerido:* **"Recetas en SGSS en segundos"**
2. **Lámina 2 — Laboratorio e Imágenes:** Auto-Lab e Imagenología mostrando paquetes, buscador y etiquetas `SANG / ORI / RX / TAC`.
   - *Titular sugerido:* **"Exámenes auxiliares sin buscar código por código"**
3. **Lámina 3 — Editor de Texto (`Ctrl + Espacio`):** Vista de Atención Médica con el panel de Editor de Texto abierto sobre Anamnesis + selector de 9 perfiles y modo `Emerg. / Hosp.`.
   - *Titular sugerido:* **"Plantillas SOAP y Examen Físico con Ctrl + Espacio"**
4. **Lámina 4 — Monitor de Tópico por guardia:** Lista de Tópico + Popup con código QR visible y badge `Guardia 08:00–20:00 · Sin datos del paciente`.
   - *Titular sugerido:* **"Avisos al celular por guardia · 100 % sin datos del paciente"**

---

## 4. Mensaje corto para compartir en WhatsApp con colegas

```text
Colegas, les comparto *ESSI Tools*, una extensión gratuita que hice para ahorrarnos tiempo en el SGSS:

• *Auto-Receta (Alt+Q):* carga paquetes de medicamentos en segundos y avisa si farmacia no tiene stock.
• *Auto-Lab / Auto-Imágenes (Alt+A):* solicita análisis y estudios por paquetes o buscador rápido.
• *Editor de Texto (Ctrl+Espacio):* SOAP rápido y Examen Físico en versión Emergencia o Hospitalización para 9 perfiles clínicos + formato rápido.
• *Monitor de Tópico:* te avisa al celular con QR cuando entra un paciente nuevo (el canal cambia solo a las 8 am y 8 pm, y nunca envía datos del paciente).

Funciona 100 % local en Chrome/Edge, sin servidores externos y sin tocar historias clínicas.
Enlace de instalación: [PEGAR ENLACE DE CHROME WEB STORE / EDGE ADD-ONS]
```
