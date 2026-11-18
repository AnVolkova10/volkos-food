# Volkos Food — La mesa

Dirección vigente desde el 17/11/2026. Reemplaza a la mesa de pilas irregulares de octubre. Parte de las mismas indicaciones (objetos antes que texto, ilustraciones propias, naranja cálido, altas en paneles) y de las referencias de inventario de The Forest y Sons of the Forest: todo a la vista, ordenado por tipo, sobre una tela.

## Idea

Abrir la app es mirar la mesa de la cocina desde arriba y un poco de costado. Lo que hay está ahí, agrupado en bandejas; lo que se terminó queda aparte, en silueta.

## Decisiones

- **Orden antes que azar.** Una bandeja por grupo, bandejas en estantes justificados, cada objeto en su celda. La misma cocina cae siempre en el mismo lugar.
- **Grupos por lo que la cosa es.** Frutas y verduras, proteínas, lácteos, almacén, condimentos, aderezos y conservas, dulces e infusiones, preparaciones, utensilios, insumos. La ilustración decide el grupo antes que la categoría nutricional (la palta va con las verduras). Se puede reagrupar por lugar de guardado.
- **Profundidad real, sin 3D pesado.** La tela está inclinada con perspectiva; los objetos se mantienen de frente y apoyan su sombra en la tela. Con mouse, la mesa acompaña al puntero. En teléfono es plana y se desplaza.
- **Cantidades dibujadas.** Hasta tres copias por objeto y un número al lado. Lo que no se cuenta por unidades muestra su peso o volumen. Una fracción conserva la silueta completa: en color hasta donde queda, en gris lo usado, de abajo hacia arriba. Un objeto empezado nunca se recorta. Lo que se terminó es otra cosa: una silueta tenue en su propia bandeja.
- **Sin nombres permanentes.** El nombre aparece al pasar el mouse o al tocar. Un punto ámbar marca lo que llegó a su mínimo; un reloj, lo que vence en la semana.
- **Entra sin scroll cuando puede.** El tamaño de celda se ajusta al espacio disponible; por debajo de un mínimo legible la mesa se desplaza en vez de achicarse.
- **La ficha en vez del formulario.** Tocar un objeto abre nombre, cantidad con − / +, Ver recetas y Editar. La cantidad se guarda sola.

## Lenguaje visual

- **Color:** piso naranja cálido, tela marfil con costura, bandejas hundidas, tinta marrón, terracota para la acción principal, salvia para «disponible».
- **Tipografía:** Fraunces para títulos y cifras grandes; DM Sans para todo lo demás. Números tabulares.
- **Ilustraciones:** atlas propio (origen y cómo sumar más en «Ilustraciones», abajo). Lo que no tiene ilustración usa un símbolo propio por tipo; nunca un emoji del sistema. En el alta se puede elegir otra ilustración o pegar el enlace de una imagen.
- **Recetas:** no tienen foto; se dibujan como un plato con sus ingredientes.
- **Movimiento:** la tela se asienta al abrir y los objetos aparecen en orden; al reagrupar, cada objeto viaja a su nuevo lugar; los paneles se deslizan. Todo se apaga con «reducir movimiento».

## Flujos

- **Alimento:** nombre → la ilustración y la categoría se proponen solas → cantidad y unidad → Guardar (Enter). «Guardar y cargar otro» deja el panel abierto. Si el nombre ya existe, ofrece abrirlo. El resto vive en «Más detalles».
- **Receta:** nombre, minutos y porciones; ingredientes tocando ilustraciones; cantidad y «Opcional» en la misma fila; alternativas y notas en las opciones de cada fila.
- **Cocinar:** panel con lo que se descuenta, editable, y confirmación.

No se cambia el backend ni el significado de disponibilidad, consumo o precios.

## Ilustraciones

No vienen de una librería: son recortes fotográficos generados con IA. Codex los creó el 11/10/2026 con su herramienta de imágenes (modelo `gpt-image` de OpenAI), en dos planchas de 6 × 6 con fondo transparente. Las planchas originales siguen en el historial de git (`public/images/food-atlas.png` y `food-atlas-pantry.png`, commit `68ee154`). En noviembre se recortaron objeto por objeto y se juntaron en `src/assets/food-atlas.webp`: 72 objetos y 2 variantes de color (cebolla morada y lima). `src/utils/foodArtwork.ts` asigna cada dibujo a un nombre y a una bandeja. Antes, la app mostraba los emojis de la columna `img` de la planilla.

Para que un dibujo nuevo combine con los demás, se genera igual, con esta indicación (se ajustan la grilla y la lista):

> Create one square production sprite atlas for Volkos Food inventory. EXACTLY 4 columns and 4 rows, each equal square cell, on transparent alpha background. 16 photorealistic cutout objects. NO typography, NO borders, NO background, NO labels, NO extra objects. IMPORTANT: object including shadow fits within central 65% of each cell leaving 17.5% EMPTY TRANSPARENT padding on every side. Objects never overlap cell boundaries. Consistent top-down to slight overhead food product photography, natural light. Exact objects in row-major order: Row1: …; Row2: …; Row3: …; Row4: …. High-quality realistic textures, coherent lighting, objects cleanly isolated on transparent background. One object per cell. Strict alignment and empty gutters are more important than object size.

Después, cada objeto se recorta por su silueta (canal alfa, con su sombra) y se suma al atlas, que es una grilla de 9 columnas con celdas de 224 px en WebP.
