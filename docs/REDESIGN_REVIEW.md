# Revisión del rediseño

Fecha: 2026-10-12.

## Resultado implementado

Se ejecutó el bloque Visual del [TODO de Notion](https://app.notion.com/p/e038bf850ec94a079bbb0206e2772477) y la corrección posterior de Ángela. La home es una mesa compacta de objetos: sin tarjetas, filas ni etiquetas permanentes. La distribución irregular se ajusta al espacio disponible; el inventario actual se revisó sin scroll en desktop y mobile. Navbar y superficies usan naranja cálido, tinta marrón y acentos salvia claros. Se quitaron slogans y resúmenes redundantes.

Las unidades contables repiten objetos; peso y volumen muestran una imagen representativa. Las fracciones conservan la silueta completa en gris. Seleccionar una pila revela nombre, cantidad exacta, Editar y Ver recetas; este último filtra las recetas relacionadas conservando la disponibilidad calculada por el backend.

Alimentos y recetas se cargan en modales, con los campos existentes y detalles avanzados desplegables. Cerrar y reabrir conserva los borradores durante la sesión. Se mantiene el manejo de guardados parciales y el reintento de stock/precio sin duplicar alimentos. Los errores del inicio corresponden a las cargas de inventario y catálogo, sin reutilizar errores de otros formularios.

## Validación realizada

- TypeScript: `npx tsc --noEmit --project tsconfig.app.json`.
- `git diff --check`.
- 7 pruebas permanentes en `tests/tableInventory.test.mjs`: cantidades, fracciones, límites, exclusión de stock inválido, distribución sin solapamientos en tres tamaños y correspondencia de imágenes.
- 8 comprobaciones temporales de contratos de formularios: IDs, duplicados, decimales con coma, unidades, precios, preparaciones y alternativas de ingredientes.
- 3 comprobaciones temporales del recetario: relación con el alimento, filtro de disponibilidad y resultado vacío.
- Inspección visual de la mesa con datos reales en desktop y mobile. Se corrigió la escala excesiva de las pilas de papel. La medición mobile no mostró desbordamiento vertical ni horizontal.
- Pruebas de navegador contra una API local aislada: borrador de alimento, cierre y retorno de foco, fallo parcial de stock, reintento sin duplicado y aparición del alimento en la mesa. Receta: selección de ingrediente, cantidad con coma, conservación del borrador al cerrar y creación confirmada en el registro de la API local.
- Inspección visual del modal de alimento en desktop y de los dos atlas generados.

No se ejecutaron build/lint: el contexto del proyecto los reserva para commit + push. No se cambió el backend ni se escribieron datos de producción. No se hizo commit, push ni publicación.

## Límites y revisión pendiente

El navegador dejó de estar disponible al final. Quedan pendientes la reinspección visual posterior a los últimos ajustes y un recorrido completo de formularios en mobile. La creación de la receta se verificó en la API local; no se verificó visualmente su pantalla posterior al guardado. La aprobación estética final corresponde a Ángela.

Los alimentos conocidos usan ilustraciones propias de los atlas; nombres futuros sin correspondencia usan símbolos propios por categoría. No se muestra un emoji del sistema como fallback. Las URLs de imágenes ingresadas se conservan. Algunos recortes del atlas pueden requerir retoque artístico adicional.

Las pilas tienen un límite de 200 copias y un indicador de excedente; la cantidad exacta siempre está disponible al seleccionar. El ajuste al espacio permite mostrar el inventario actual completo, pero inventarios mucho mayores pueden reducir la facilidad de selección.

Los borradores viven en memoria: recargar o cerrar la pestaña los descarta. Un guardado parcial de receta mantiene las limitaciones de recuperación del backend existente. El Backlog separado de Notion (edición de recetas y revisión general de etiquetas de stock) no formó parte de esta tanda.

## Recursos visuales

Modo: generación de imágenes nuevas con `image_gen`, fondo transparente. Recursos integrados:

- `public/images/food-atlas.png`: atlas de 6 × 6 alimentos y utensilios comunes.
- `public/images/food-atlas-pantry.png`: atlas de 6 × 6 alimentos de despensa y productos del catálogo.
- `public/images/food-symbols.svg`: símbolos propios para categorías, papel y casos sin ilustración específica.

Dirección de los prompts de generación: cuadrícula estricta de 6 × 6 celdas iguales, objetos individuales realistas y aislados, iluminación consistente, fondo transparente, sin textos, bordes ni fondos de celda. El segundo atlas pide margen amplio alrededor de cada objeto. El mapeo y los alias del catálogo se mantienen en `src/utils/foodArtwork.ts`; la composición no requiere Three.js ni dependencias nuevas.
