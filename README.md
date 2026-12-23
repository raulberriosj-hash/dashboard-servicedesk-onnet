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
2. Estado del servicio, en una card igual a las demás (título con ícono y los cuatro ítems debajo).
3. Los 9 indicadores en una fila, separados 16 px: promedio de asignación, ingresados hoy, asignados, resueltos, dentro de SLA, escalados, en espera de asignar, pendientes de cambio de estado y fuera de SLA.
4. Tres columnas:
   - Tickets en espera.
   - Tickets asignados.
   - Especialistas y métricas de llamadas.

Cada columna se desplaza por dentro. El historial queda bajo el pliegue.

**Ancho mínimo de las bandejas:** una tarjeta de ticket necesita unos 450 px para leerse. Las tres columnas se usan solo si el área del dashboard mide 1400 px o más, por ejemplo en 1920 × 1080. Si es más angosta, por ejemplo en un monitor de 1440 que usan los TL:
- Especialistas y métricas de llamadas suben a una fila arriba, una al lado de la otra.
- Las dos bandejas quedan debajo, más anchas (unos 590 px).
- Entre 1200 y 1559 px de ancho la pantalla mide al menos 980 px de alto, para que cada bandeja muestre unos 2 tickets completos. En una pantalla de 900 px de alto, la página se desplaza un poco.
- Bajo 900 px de ancho del área, todo queda en una columna.

Se calcula sobre el ancho real del área (container query en `.screen`), así que también responde al menú lateral abierto.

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

Es una pantalla de solo lectura y sigue la maqueta que envió jefatura: no lista tickets uno por uno, los **cuenta**. La arma `renderTV()` en `app.js` y se redibuja cada segundo.

De arriba hacia abajo, sin título, hora ni leyenda. Entre cards hay 24 px, las cards tienen esquinas de 24 px y por dentro se separan 16 px:
1. **Estado del servicio:** igual que en escritorio, con su alerta sonora (ver *Alertas por nivel de importancia*). Si se cortan los datos, las luces pasan a gris y aparece "Sin datos desde las hh:mm:ss" en su cabecera.
2. **Especialistas** y **Llamadas · hoy**, una al lado de la otra. Las cuatro cards de abajo se arman igual: título con su total como contador, un aviso de estado a la derecha cuando aplica y las cifras debajo.
   - *Especialistas* lleva junto al título cuántos están **logueados** (todos menos los desconectados; el total de la dotación no se muestra, también en escritorio) y cuántos hay disponibles, no disponibles y ocupados, cada uno con su ícono y color. Los desconectados no se muestran: están fuera de la operación.
   - *Llamadas · hoy* lleva el total del día junto al título y, a la derecha, el *Nivel de servicio*: verde si cumple la meta (≥ 90 % atendidas antes de 20 s) y rojo si no. La meta no se escribe en pantalla.
   - Cifras de llamadas: *Atendidas*, *En espera*, *En atención ahora* y *Abandonadas*. *En espera* se pinta ámbar si alguna llamada lleva más de 20 s (`CALL_WAIT_S` en `data.js`), sin texto extra. *Abandonadas* se pinta roja solo si la tasa de abandono supera su meta (hoy 5 %, en `RATES` de `data.js`), no por cada llamada abandonada.
3. **Tickets en espera de asignar** y **Tickets asignados**, una al lado de la otra:
   - Cada bandeja lleva su total y tres indicadores, uno por tipo: *Nuevo*, *Devuelto* y *Reaperturado*, cada uno con su ícono.
   - Cada indicador muestra la cantidad grande, su estado de SLA, lo que más lleva (*Mayor espera* en la bandeja de espera, *Mayor tiempo* en asignados) y un contador con cuántos de esos tickets tienen llamada (verde si hay alguno).
   - *Nuevo* es la prioridad y se distingue además del color:
     - Va arriba, a todo el ancho de la bandeja; *Devuelto* y *Reaperturado* van abajo, una al lado de la otra. Las tres tarjetas tienen el mismo alto.
     - Su caja usa el mismo color que las otras dos, pero más intenso: *Devuelto* y *Reaperturado* van con el tono 50 de su color (verde, amarillo o rojo) y *Nuevo* con el 200. El texto va siempre oscuro.
     - Todas las tarjetas usan la misma tipografía y muestran cantidad, estado y mayor tiempo.
   - El estado de cada tipo es el de su ticket más urgente:
     - *Sin tickets*: gris (la cantidad es 0).
     - *En plazo*: verde.
     - *Pronto a vencer*: amarillo, queda menos del 25 % del SLA (`TV_SOON` en `app.js`; con SLA de 10 min, los últimos 2:30; en un Devuelto, los últimos 5:00).
     - *Fuera de SLA*: rojo, al menos un ticket con el SLA vencido.
   - Avisos en la cabecera de cada bandeja, solo si hay algo: "N llamadas esperando" y "N fuera de SLA". En cero no se muestra nada.
   - **Detalle (si se necesita):** al hacer clic en un indicador se abre la lista de los tickets que cuenta, del más urgente al menos urgente, con su VNO, especialista (en asignados), llamada y tiempo (vence en / fuera de SLA hace / transcurrido si no tiene SLA). Cada fila abre el detalle del ticket, con *Volver a la lista*. En TV no se puede asignar ni reasignar, y el resto de los modales (estado del servicio, especialistas) sigue desactivado.

Por confirmar:
- El tipo *Consulta* no está en la maqueta, así que no aparece en TV.

**Pestaña Especialistas** (menú lateral, o `#especialistas` en la dirección): una tabla con el detalle del día de cada especialista, incluidos los desconectados. La arma `renderSpecTable()` en `app.js`.
- Cada especialista lleva un avatar con sus iniciales, teñido según su estado (verde, azul, ámbar o gris).
- Columnas: *Usuario* (con su anexo SIP debajo), *Estado* (la misma etiqueta que en el dashboard), *T. Disponible*, *T. Colación*, *T. en Datos*, *T. en Tickets*, *T. Break*, *T. Baño*, *T. Llamadas*, *T. Total* (suma de los anteriores), *Llamadas*, *Tickets* y *Vencidos*. Abajo va el total del equipo.
- Los tiempos son acumulados de hoy. El tramo en curso se suma en vivo a la columna del estado actual, que va destacada (en llamada → T. Llamadas, ticket activo → T. en Tickets, almuerzo → T. Colación, pausa → T. Break). Capacitación no tiene columna propia.
- Se ordena por cualquier columna; por defecto, por estado. Hay búsqueda por nombre o anexo y filtro por estado (*Logueados* deja fuera a los desconectados).
- *Vencidos* va en rojo solo cuando es mayor que 0; el resto de las cifras va neutro. Los desconectados van en gris.
- A 1440 px entra completa; en pantallas más angostas se desplaza a lo ancho con el nombre fijo a la izquierda.
- Los datos son de ejemplo (`dia`, `anexo`, `llamadas`, `ticketsDia`, `vencidos` en `data.js`): vendrán de U Contact. Por confirmar qué mide *T. en Datos*.

**Alertas por nivel de importancia (escritorio y TV):** cada indicador llama la atención según lo que pide, para que no todos tengan la misma intensidad.
1. *Crítico* (rojo que parpadea y suena): un componente caído en *Estado del servicio*. El recuadro alterna entre rojo lleno y rojo claro, toda la pantalla parpadea con un marco rojo y suena una alarma sin pausas mientras siga caído. El parpadeo es de 1,25 por segundo, bajo el límite recomendado de 3 destellos por segundo. Un componente en amarillo (degradado) no parpadea ni suena.
   - **Silenciar alerta** apaga el sonido y el parpadeo; el componente queda en rojo fijo. *Alerta silenciada · Reactivar* lo vuelve a encender. Si cae otro componente, la alerta vuelve sola.
   - **El sonido está activo por defecto:** el dashboard lo enciende al cargar. No hay botón para activarlo. Ojo: por defecto los navegadores no dejan sonar nada hasta que alguien toca la página; en ese caso el sonido se enciende solo con el primer clic o tecla. Para que el TV suene desde que se abre, se configura su navegador una vez: en Chrome, abrirlo con `--autoplay-policy=no-user-gesture-required` (o la política `AutoplayAllowlist` con la dirección del dashboard); en Firefox, en los permisos del sitio, *Reproducción automática → Permitir audio y video*.
   - **Sonido:** una alarma de dos tonos (Re y La alternados, sin pausas), elegida entre varias opciones (`beep` y `ALARM_EVERY` en `app.js`).
2. *Alto* (rojo moderado, fijo): fuera de SLA, nivel de servicio bajo 90 % y abandono sobre la meta.
3. *Atención* (ámbar suave): pronto a vencer y llamadas esperando más de 20 s.
4. *Normal* (verde suave): en plazo.
5. *Inactivo* (gris tenue): contadores en 0.

**Datos atrasados (escritorio y TV):** `state.lastUpdate` en `data.js` es la hora de la última respuesta de la API. Si pasan 30 s sin datos (`STALE_MS` en `app.js`):
- Aparece el aviso rojo "Sin datos desde las hh:mm:ss".
- Las luces de estado pasan a gris.

Así una pantalla congelada no se confunde con una que está todo bien.

## Reglas de negocio que muestra la interfaz

- **Estado del servicio:** checklist con luz verde/roja para *Automatización* (resume los 7 pasos del flujo: Correo → RPA → Gateway → API Onnet Consulta → API Disponibilidad → Motor de asignación → API Onnet Asignación; si uno cae, queda *Interrumpida*), *IVR* con dos alcances: la línea 800 (si cae, rojo: no entran llamadas) y el ingreso de llamadas (si el IVR cae, amarillo *Por línea directa*: las llamadas no pasan por el automatismo y se atienden en MicroSIP), *Enlaces* (Movistar principal + GTD respaldo: si cae uno queda en amarillo —por respaldo / sin respaldo—, si caen ambos en rojo) y *Aplicaciones*. Al lado: modo manual, que se cambia desde su modal.
- **Detalle de cada ítem:** al hacer clic en un ítem del estado del servicio se abre su modal. La cabecera lleva el estado y un resumen, por ejemplo "1 de 2 operativos".
  - **Automatización:** muestra el flujo como cajas conectadas en orden, una por paso, con su responsable (Onnet / Inelcom) y su estado. La caja del paso caído se pone roja y la conexión que sale de ella queda cortada. Si el flujo es más ancho que el modal, se desplaza de lado.
  - **Enlaces:** tabla con Movistar y GTD siempre a la vista: estado, latencia, desde cuándo y última verificación (`latency` y `since` en `data.js`).
  - **Aplicaciones:** checklist con aplicación, estado y última verificación. Las aplicaciones son **de ejemplo** ("Aplicación #1"…"#5" en `state.apps.list`): se reemplazan por las reales cuando se definan.
- **Falla:** el modal agrega el **responsable de la falla (Onnet o Inelcom)** con lo que corresponde hacer y, en la automatización, el error reportado de cada paso caído. El responsable de cada paso, enlace y aplicación está en `resp` de `js/data.js`.
- **SLA de 10 min; 20 min para los Devueltos.** Un ticket devuelto vuelve con el SLA reiniciado: los 20 min corren desde que se devuelve (`SLA_TIPO` en `data.js`; el detalle muestra la hora en que se devolvió). Tiempo restante en verde sobre 50%, naranjo entre 25 y 50%, rojo bajo 25% o vencido (`timeColor` en `app.js`). El tiempo sin asignar de los tickets en espera usa la misma escala.
- **Fuera de SLA:** no hay una bandeja aparte. El ticket que pasa su SLA (`isLate`) se queda en su bandeja, en espera o asignados. Su tarjeta se pone roja y lleva la etiqueta "Fuera de SLA". La cabecera de la bandeja muestra cuántos hay, y el indicador *Fuera de SLA* los suma.
- **Orden por urgencia:** en espera, primero el que tiene una llamada esperando y luego el que lleva más tiempo; asignados, el que vence antes arriba, así que los fuera de SLA quedan primero.
- **Reaperturado:** se usa una sola palabra, la del tipo que entrega Onnet. La etiqueta suma cuántas veces se reaperturó ("Reaperturado ×2"). El reloj visible vuelve a cero; la fecha de ingreso original se ve en el pie de la tarjeta ("Reaperturado 10:41 · Original 06/12 09:00") y en el detalle del ticket.
- **Reaperturas reiteradas:** desde 3 reaperturas (`REOPEN_ALERT` en `app.js`) la tarjeta lleva el aviso "Reaperturado N veces · revisar el caso"; en TV, la etiqueta *Reaperturado ×N*.
- **Reaperturas:** el detalle lista *Reapertura 1*, *Reapertura 2*… con la hora y quién tomó el ticket en cada una (la última marcada *Actual*; `occasions` en `data.js`). No es una línea de tiempo. La misma lista aparece al pasar el mouse por "Reaperturado hh:mm · Original…" en la tarjeta. Es independiente del historial de llamadas, porque un ticket puede tener varias llamadas sin reaperturarse.
- **Historial:** tabla clásica a todo el ancho, pensada para más de 100 tickets al día (el prototipo genera 138 en `data.js`).
  - Columnas: Ticket, Especialista, Ingreso (cierre menos duración), VNO, Tipo, Asignación, Duración, SLA y Cierre. Ingreso y Cierre llevan la fecha completa (dd/mm/aaaa hh:mm), porque el historial abarca más de un día. El tiempo de cambio de estado sigue en el detalle del ticket.
  - Se ordena por Ticket, Especialista, Duración o Cierre (por defecto, el cierre más reciente primero). Un segundo clic invierte el orden.
  - Se pagina de a 20 tickets (`HIST_PAGE` en `app.js`): anterior / siguiente, primera, última y las vecinas de la actual. El pie dice "Mostrando 1–20 de 138".
  - Cada fila abre el detalle del ticket.
  - Se busca por n° de ticket, especialista o VNO.
  - Se filtra por SLA (dentro / fuera), asignación (por API / manual) y VNO. Cambiar un filtro vuelve a la página 1.
  - Mientras hay filtros, el contador muestra "28 de 138" y aparece *Limpiar*.
- **Detalle de ticket** (clic en el n° de ticket o en una fila del historial):
  - Cabecera: n° de ticket, VNO, estado (En espera / En curso / Asignado / Fuera de SLA / Cerrado) y tipo.
  - Avisos, solo si aplican: llamada esperando (con número y tiempo), fuera de SLA desde hh:mm, reaperturado 3+ veces, pendiente de cambio de estado.
  - Tiempo contra el SLA, en vivo: el mismo reloj de la tarjeta (restante, sin asignar, en curso o transcurrido), barra de SLA, hora de ingreso o reapertura y hora en que vence o venció. En el historial: duración total y, en una sola fila, ingreso, cierre, cambio de estado y SLA (sin barra). El detalle de ticket mide 780 px para que todo quepa; en pantallas angostas los datos bajan en varias líneas.
  - Especialista asignado y asignación (por API / manual).
  - Dos secciones que aparecen siempre, con su contador: *Reaperturas* ("Sin reaperturas" si no tiene) y *Llamadas* ("Sin llamadas" si no tiene). En llamadas, el teléfono verde marca quién la atiende ahora; las anteriores van en gris. En el prototipo las anteriores son de ejemplo y coinciden con el tooltip del teléfono.
- **Teléfono de la tarjeta:** verde con una llamada en curso, gris si ya terminó y rojo solo cuando el ticket está fuera de SLA (`phoneCls` en `app.js`).
- **Detalle de una tasa de llamadas:** valor, si está dentro o fuera de la meta y qué mide, en una línea.
- **Estado de especialistas:** arriba, cuántos están *Logueados* (todos menos los desconectados). Los desconectados no se muestran (ni en los estados ni en los puntos), y la disponibilidad se calcula sobre los logueados. Cada estado (disponibles, no disponibles, ocupados) abre la lista de sus especialistas con el tiempo que llevan en ese estado ("12 min", "1 h 05 min"), del que lleva más al que lleva menos. En una llamada es lo que dura la llamada. El dato vendrá de U Contact; en el prototipo es `since` en `data.js`.
- **Asignar / reasignar** está disponible en cada ticket abierto y en los detalles de ticket e indicador (no en el historial). Los especialistas disponibles aparecen primero, con menos tickets arriba. La reasignación permite dejar un comentario opcional (texto libre, hasta 200 caracteres), y el aviso de confirmación permite deshacer durante 8 s.
- **Modo manual** (selector *Asignación automática / Asignación manual* de la cabecera, separado de *Modo TV* por una línea vertical,, o desde los avisos). El selector muestra las dos opciones y marca la activa: blanca en automática, ámbar en manual. Pulsar cualquiera abre el modal; el cambio siempre se confirma ahí:
  - Muestra si la asignación es automática o manual, quién la activó y por qué, y cuántos tickets hay en espera.
  - **Activar:** explica que se detiene la asignación automática y permite dejar un comentario opcional. El botón es ámbar, igual que el aviso de modo manual.
  - **Desactivar:** explica que la automatización vuelve a asignar los nuevos y que los asignados a mano se mantienen. No pide comentario.
  - Si la automatización está interrumpida, lo recomienda al activar y advierte al desactivar.
  - El aviso rojo de *Automatización interrumpida* trae el botón *Activar modo manual*, y el aviso de modo manual trae *Ver o desactivar*.
- **Cambios de hoy:** los dos modales listan cada cambio con hora, quién lo hizo y el comentario, si lo hay (`state.opLog` en `data.js`; los de esta sesión aparecen como "Tú").
- **Pendiente con Onnet / Elvis:** que la API permita hacer estos cambios y quién tiene permiso para hacerlos. En el prototipo solo cambian el estado en pantalla.

## Pendiente

- Detalle de cada paso (errores esperados, criterio de modo manual, contacto de escalamiento): se completa cuando Elvis comparta el flujo.
- Responsables por confirmar: API Disponibilidad (U Contact) e IVR quedaron como Onnet; Aplicaciones y ambos enlaces como Inelcom.
- Qué aplicaciones se monitorean y cómo (hoy son "Aplicación #1–#5" de ejemplo), y la fuente del monitoreo del IVR.
- Contactos de escalamiento de Onnet, Inelcom y proveedores de enlace.

## Solo prototipo

El botón **Simular estados** (abajo a la derecha) sirve para revisar los estados (pasos caídos, línea 800, IVR caído, enlaces Movistar/GTD, caída de la Aplicación #3, modo manual, llamada esperando, sin fuera de SLA, día con mucha carga, corte de datos) y tiene un enlace para abrir o salir del modo pantalla. El prototipo parte sin tickets fuera de SLA: los que se acercan al límite pasan solos a rojo, y los fuera de SLA de ejemplo se traen desmarcando *Sin llamadas fuera de SLA*. No forma parte del diseño: en producción se quita del `index.html` junto con `renderDemo()` en `app.js`.
