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

## Distribución

Desde 1200 × 720 px, la pantalla principal calza completa en el alto de la ventana, sin desplazarse:
1. Cabecera con la entrada de llamadas, el modo manual y el botón **Modo TV**.
2. Estado del servicio en una línea.
3. Los 10 indicadores en una fila.
4. Tres columnas:
   - Tickets en espera.
   - Tickets asignados.
   - Especialistas y métricas de llamadas.

Cada columna se desplaza por dentro. Historial y llamadas por VNO quedan bajo el pliegue. Bajo 1200 px las columnas se apilan.

**Tono:** en estado normal casi todo es neutro. Los indicadores tienen un ícono de color propio para reconocerlos de un vistazo, pero el número queda neutro. El color aparece solo cuando algo pide acción:
- **Rojo:** un ticket fuera de SLA, o una falla.
- **Naranjo:** una llamada esperando, pendientes de cambio de estado, o el tiempo por vencer.
- **Tasas de llamadas:** se pintan en rojo solo si cruzan su umbral (`min` / `max` en `data.js`; umbrales provisorios).

La luz verde late lento. Solo la roja parpadea rápido.

**Métricas de llamadas:** el total del día con atendidas y abandonadas, y las cuatro tasas (nivel de servicio, resolución, atención, abandono).
- Una tasa se pinta en rojo solo si incumple su meta (`min` / `max` en `RATES` de `data.js`).
- Cada tasa abre su definición y su meta.
- Es solo números y texto, sin gráficos.

## Modo pantalla (TV de pared)

Para el TV de 50" del ServiceDesk se abre la misma página con `?tv=1` (http://localhost:8765/?tv=1, o el botón **Modo TV** de la cabecera o del menú lateral). Está pensado para 1920 × 1080 visto a 2–3 m. En un TV 4K, el navegador del TV va con zoom al 200%.

Es una pantalla que no se manipula: muestra solo el trabajo del momento.
- **Se quita:**
  - título, menú, entrada de llamadas, modo manual y botones;
  - modales;
  - estado de especialistas y métricas de llamadas;
  - historial y tabla VNO.
- **Arriba:** estado del servicio y cuatro indicadores del trabajo del especialista, en orden de urgencia: *Fuera de SLA*, *En espera de asignar*, *Pendientes cambio de estado* y *Tickets asignados*. En TV, *Tickets asignados* cuenta los abiertos ahora, lo mismo que la bandeja. No se muestran los indicadores de desempeño ni de la automatización (tiempo promedio, dentro de SLA, resueltos, ingresados, cerrados, escalados).
- **Bandejas a todo lo ancho, letra grande:** ID de 36 px, tiempo de 56 px, texto secundario de 20–22 px.
- **Cada ticket muestra su estado junto al ID:**
  - *En espera*: ámbar.
  - *En curso*: neutro.
  - *Asignado*: neutro.
  - *Fuera de SLA*: rojo; reemplaza a los demás.
  - Avisos adicionales: *Llamando* con su contador y *Pend. cambio de estado*.
  - Debajo: especialista · VNO · tipo. Al lado: tiempo grande y barra de SLA.
- **"+N tickets más":** cuando una bandeja no cabe, se muestran solo las filas completas y el resto se resume, indicando cuántos de esos están fuera de SLA. Como las bandejas van ordenadas por urgencia, lo oculto es lo menos urgente.

**Datos atrasados (escritorio y TV):** `state.lastUpdate` en `data.js` es la hora de la última respuesta de la API. Si pasan 30 s sin datos (`STALE_MS` en `app.js`):
- Aparece el aviso rojo "Sin datos desde las hh:mm:ss".
- Las luces de estado pasan a gris.

Así una pantalla congelada no se confunde con una que está todo bien.

## Reglas de negocio que muestra la interfaz

- **Estado del servicio:** checklist con luz verde/roja para *Automatización* (resume los 7 pasos del flujo: Correo → RPA → Gateway → API Onnet Consulta → API Disponibilidad → Motor de asignación → API Onnet Asignación; si uno cae, queda *Interrumpida*), *IVR* (caído = se opera por MicroSIP), *Enlaces* (Movistar principal + GTD respaldo: si cae uno queda en amarillo —por respaldo / sin respaldo—, si caen ambos en rojo) y *Aplicaciones*. Al lado, como contexto: entrada de llamadas (Smart routing / Cola general) y modo manual.
- **Detalle de cada ítem:** al hacer clic en un ítem del estado del servicio se abre su modal. La cabecera lleva el estado y un resumen, por ejemplo "1 de 2 operativos".
  - **Automatización:** muestra el flujo como cajas conectadas en orden, una por paso, con su responsable (Onnet / Inelcom) y su estado. La caja del paso caído se pone roja y la conexión que sale de ella queda cortada. Si el flujo es más ancho que el modal, se desplaza de lado.
  - **Enlaces:** tabla con Movistar y GTD siempre a la vista: estado, latencia, desde cuándo y última verificación (`latency` y `since` en `data.js`).
  - **Aplicaciones:** checklist con aplicación, estado y última verificación. Las aplicaciones son **de ejemplo** ("Aplicación #1"…"#5" en `state.apps.list`): se reemplazan por las reales cuando se definan.
- **Falla:** el modal agrega el **responsable de la falla (Onnet o Inelcom)** con lo que corresponde hacer y, en la automatización, el error reportado de cada paso caído. El responsable de cada paso, enlace y aplicación está en `resp` de `js/data.js`.
- **SLA de 10 min.** Tiempo restante en verde sobre 50%, naranjo entre 25 y 50%, rojo bajo 25% o vencido (`timeColor` en `app.js`). El tiempo sin asignar de los tickets en espera usa la misma escala.
- **Fuera de SLA:** no hay una bandeja aparte. El ticket que pasa su SLA (`isLate`) se queda en su bandeja, en espera o asignados. Su tarjeta se pone roja y lleva la etiqueta "Fuera de SLA". La cabecera de la bandeja muestra cuántos hay, y el indicador *Fuera de SLA* los suma.
- **Orden por urgencia:** en espera, primero el que tiene una llamada esperando y luego el que lleva más tiempo; asignados, el que vence antes arriba, así que los fuera de SLA quedan primero.
- **Reaperturado:** se usa una sola palabra, la del tipo que entrega Onnet. La etiqueta suma cuántas veces se reaperturó ("Reaperturado ×2"). El reloj visible vuelve a cero; la fecha de ingreso original se ve en el pie de la tarjeta ("Reaperturado 10:41 · Original 06/12 09:00") y en el detalle del ticket.
- **Asignar / reasignar** está disponible en cada ticket abierto y en los detalles de ticket e indicador (no en el historial). Los especialistas disponibles aparecen primero, con menos tickets arriba. La reasignación exige elegir un motivo, y el aviso de confirmación permite deshacer durante 8 s.
- **Fuera de alcance por ahora:** activar el modo manual y cambiar la vía de entrada de llamadas. El dashboard solo informa esos estados.

## Pendiente

- Detalle de cada paso (errores esperados, criterio de modo manual, contacto de escalamiento): se completa cuando Elvis comparta el flujo.
- Responsables por confirmar: API Disponibilidad (U Contact) e IVR quedaron como Onnet; Aplicaciones y ambos enlaces como Inelcom.
- Qué aplicaciones se monitorean y cómo (hoy son "Aplicación #1–#5" de ejemplo), y la fuente del monitoreo del IVR.
- Contactos de escalamiento de Onnet, Inelcom y proveedores de enlace.

## Solo prototipo

El botón **Simular estados** (abajo a la derecha) sirve para revisar los estados (pasos caídos, IVR, enlaces Movistar/GTD, caída de la Aplicación #3, modo manual, llamada esperando, sin fuera de SLA, día con mucha carga, corte de datos) y tiene un enlace para abrir o salir del modo pantalla. El prototipo parte sin tickets fuera de SLA: los que se acercan al límite pasan solos a rojo, y los fuera de SLA de ejemplo se traen desmarcando *Sin llamadas fuera de SLA*. No forma parte del diseño: en producción se quita del `index.html` junto con `renderDemo()` en `app.js`.
