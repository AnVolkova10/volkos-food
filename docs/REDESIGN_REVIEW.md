# Revisión del rediseño

Fecha: 2026-11-17. Reemplaza la revisión del 12/10/2026.

## Qué cambió

La interfaz se rehízo completa sobre la dirección de [DESIGN_DIRECTION.md](DESIGN_DIRECTION.md). Las reglas de negocio (validaciones, armado de pedidos al backend, disponibilidad, descuento al cocinar, compras) se conservaron tal cual y se separaron de la interfaz en `src/screens/*Model.ts`.

- **Mesa:** bandejas por tipo o por lugar, tela inclinada con perspectiva, objetos con sombra, cantidades dibujadas, bandeja «Se terminó», búsqueda que atenúa lo que no coincide y ofrece dar de alta lo que no existe.
- **Ficha rápida:** cantidad con − / + que se guarda sola, avisos de mínimo y vencimiento, Ver recetas, Editar.
- **Recetas, detalle y cocinar:** platos armados con los ingredientes, estados por disponibilidad, pasos numerados, panel para descontar.
- **Compras:** por lugar de compra; distingue «Se terminó» de «Queda poco»; «Ya compré» repone sin salir.
- **Altas:** paneles laterales (hoja inferior en teléfono), categoría por chips, ilustración y categoría propuestas por el nombre, selector de ilustración, aviso de duplicado.
- **Ajustes:** reemplaza a Diagnóstico.
- **Instalable:** manifiesto e íconos para agregarla a la pantalla de inicio.

## Arreglos de estructura

- **Abrir tardaba ~6 s con la pantalla vacía.** La app guarda la última lectura en el dispositivo y la muestra al instante mientras actualiza (355 ms en la segunda visita contra el backend real).
- **Un error o aviso pisaba a otro.** Había un solo `error` y un solo `dataIssues` para seis lecturas en paralelo. Ahora cada recurso tiene su estado.
- **Se perdían guardados en silencio.** Con un guardado en curso, el siguiente se descartaba. Ahora hay una cola: las escrituras van de a una (el backend no bloquea la planilla) y las cantidades se agrupan por alimento.
- **Los formularios leían el error global para saber si algo falló.** Cada acción devuelve su resultado.
- **Fecha de vencimiento invisible al editar.** La planilla la devuelve como instante ISO y el campo de fecha no la mostraba. Se convierte solo para mostrarla; si no se toca, vuelve tal cual.
- **Ruido de coma flotante** (`2.4000000000000004`): se redondea al mostrar y al guardar.
- **El botón atrás salía de la app.** Las pantallas y los paneles viven en la URL (`#/…`), así que atrás cierra el panel o vuelve a la pantalla anterior.
- **Ilustraciones que se pisaban.** Los objetos del atlas cruzaban sus celdas y aparecían pedazos del vecino. Se recortó cada objeto y se rearmó un atlas único en WebP (3,6 MB → 0,77 MB).
- **Peso y restos:** se quitó Tailwind (solo lo usaba Diagnóstico), dos dependencias sin uso, tipos y pantallas muertas.

## Validación

- `npm test`: 15 pruebas (reparto de la mesa sin solapamientos en cuatro tamaños, ilustración para los 59 alimentos y objetos reales, reglas de cantidades, fechas y bandejas).
- `npm run lint` y `npm run build` sin errores.
- Recorrido completo con navegador a 1366 × 768 y 390 × 780, sobre el build de producción, contra una API local con una copia de los datos reales: mesa, ficha, reagrupado, búsqueda, recetas, detalle, cocinar, compras, alta y edición de alimento, alta de receta, ajustes. La mesa sola se revisó además a 1920 × 1080, 1024 × 600 y 820 × 1100.
- Escrituras verificadas en el registro de esa API local: tres toques seguidos en + generan un solo guardado; cerrar la ficha no pierde el cambio; `dueDate` vuelve intacto; alta de alimento, edición, receta con ingredientes, cocinar y reponer envían lo mismo que la versión anterior.
- Lectura (solo lectura) contra el backend real: 60 objetos, sin errores, ninguna escritura.

No se escribió nada en la planilla real durante el desarrollo: las escrituras se verificaron solo contra esa API local. Falta la primera prueba real de Ángela (cambiar una cantidad y confirmar en la planilla que la fecha de vencimiento sigue ahí).

## Límites conocidos

- La primera apertura en un dispositivo sigue dependiendo de Apps Script (~6 s). Lo demás es inmediato.
- En teléfono la cocina actual no entra sin scroll a un tamaño legible; la mesa se desplaza.
- Un alimento nuevo sin ilustración muestra un símbolo por tipo hasta que se le elija una.
- La fracción se dibuja con la silueta completa: en color lo que queda y en gris lo usado (`FRACTION_STYLE = 'level'` en `FoodVisual.tsx`, desde el 18/11, a pedido de Ángela). La variante toda en gris sigue disponible como `'grey'`.
- Los borradores de alta viven en memoria: recargar la pestaña los descarta.
- No hay edición de recetas: el backend no tiene esa acción.

## Pendiente del lado del backend

No se tocó `apps-script/Code.gs`. Para cuando se automatice el despliegue:

Al 18/11, del 1 al 4 están hechos (Sprints 2 y 3, versiones 11 y 14 del script); el 5 y el 6 están en el Sprint 5 del [TODO](../TODO.md).

1. **Una sola lectura al abrir** (`getBootstrap`) en vez de seis pedidos que releen la planilla cada uno.
2. **`LockService` en las escrituras**, para no depender de que el cliente las ordene.
3. **`updateInventoryItem` parcial**: hoy pisa `dueDate` y `notes` con lo que recibe.
4. **Redondeo al descontar** en `cookRecipe`.
5. **Editar y archivar recetas.**
6. **Guardar una receta con sus ingredientes en una sola llamada**, para que no pueda quedar a medias.
