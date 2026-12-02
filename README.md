# Dashboard ServiceDesk · Onnet

Diseño funcional (HTML + CSS + JS, sin dependencias ni build) del dashboard que monitorea la automatización de asignación de tickets del ServiceDesk de Onnet. Estilos según el **Inelcom Design System**.

## Cómo abrirlo

Los archivos se cargan por ruta relativa, así que conviene servir la carpeta en vez de abrir el HTML con doble clic:

```bash
python3 -m http.server 8765
```

Luego abrir http://localhost:8765. La tipografía Inter se carga desde Google Fonts.

## Estructura

| Archivo | Qué contiene |
|---|---|
| `index.html` | Estructura de la página y sprite de íconos SVG (`<symbol id="i-…">`). |
| `css/inelcom-tokens.css` | Tokens del design system como variables CSS, con los mismos nombres de Figma (`--text-primary`, `--border-error`, `--space-4`, `--radius-md`…). |
| `css/dashboard.css` | Estilos de componentes. Solo usa variables de tokens. |
| `js/data.js` | **Datos de ejemplo.** Es lo que se reemplaza por las respuestas reales de las APIs. |
| `js/app.js` | Render, modales, asignar/reasignar, reloj y temporizadores. |

## Reglas de negocio que muestra la interfaz

- **Integridad de la automatización:** el flujo es secuencial (Correo → RPA → Gateway → API Onnet Consulta → API Disponibilidad → Motor de asignación → API Onnet Asignación). Si un paso cae, la automatización queda *Interrumpida* aunque el resto esté al 100%.
- **Enlace e IVR** se monitorean aparte del flujo. IVR caído = se opera por MicroSIP.
- **SLA de 10 min.** Tiempo restante en verde sobre 50%, naranjo entre 25 y 50%, rojo bajo 25% o vencido (`timeColor` en `app.js`).
- **Reapertura:** el reloj visible vuelve a cero; la fecha de ingreso original y el n° de reaperturas se guardan y se ven en el detalle del ticket.
- **Asignar / reasignar** está disponible en cada ticket y en los detalles de ticket e indicador. La reasignación pide motivo.
- **Fuera de alcance por ahora:** activar el modo manual y cambiar la vía de entrada de llamadas. El dashboard solo informa esos estados.

## Pendiente

- Detalle de cada paso (errores esperados, criterio de modo manual, contacto de escalamiento): se completa cuando Elvis comparta el flujo.
- Fuente del monitoreo de Enlace e IVR.

## Solo prototipo

El botón **Simular estados** (abajo a la derecha) sirve para revisar los estados (pasos caídos, IVR, enlace, modo manual, llamada esperando). No forma parte del diseño: en producción se quita del `index.html` junto con `renderDemo()` en `app.js`.
