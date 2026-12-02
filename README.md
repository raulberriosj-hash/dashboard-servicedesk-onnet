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

- **Estado del servicio:** checklist con luz verde/roja para *Automatización* (resume los 7 pasos del flujo: Correo → RPA → Gateway → API Onnet Consulta → API Disponibilidad → Motor de asignación → API Onnet Asignación; si uno cae, queda *Interrumpida*), *IVR* (caído = se opera por MicroSIP), *Enlaces* (Movistar principal + GTD respaldo: si cae uno queda en amarillo —por respaldo / sin respaldo—, si caen ambos en rojo) y *Aplicaciones*. Al lado, como contexto: entrada de llamadas (Smart routing / Cola general) y modo manual.
- **Falla:** al hacer clic en un ítem caído se abre un modal con el **responsable de la falla (Onnet o Inelcom)**, qué falló (pasos caídos, error reportado) y qué hacer. El responsable de cada paso está en `resp` de `js/data.js`.
- **SLA de 10 min.** Tiempo restante en verde sobre 50%, naranjo entre 25 y 50%, rojo bajo 25% o vencido (`timeColor` en `app.js`).
- **Reapertura:** el reloj visible vuelve a cero; la fecha de ingreso original y el n° de reaperturas se guardan y se ven en el detalle del ticket.
- **Asignar / reasignar** está disponible en cada ticket y en los detalles de ticket e indicador. La reasignación pide motivo.
- **Fuera de alcance por ahora:** activar el modo manual y cambiar la vía de entrada de llamadas. El dashboard solo informa esos estados.

## Pendiente

- Detalle de cada paso (errores esperados, criterio de modo manual, contacto de escalamiento): se completa cuando Elvis comparta el flujo.
- Responsables por confirmar: API Disponibilidad (U Contact) e IVR quedaron como Onnet; Aplicaciones y ambos enlaces como Inelcom.
- Qué aplicaciones se monitorean y cómo; fuente del monitoreo del IVR.
- Pasos de "Qué hacer" para cada falla (hoy son texto de ejemplo).

## Solo prototipo

El botón **Simular estados** (abajo a la derecha) sirve para revisar los estados (pasos caídos, IVR, enlaces Movistar/GTD, aplicaciones, modo manual, llamada esperando, sin fuera de SLA). No forma parte del diseño: en producción se quita del `index.html` junto con `renderDemo()` en `app.js`.
