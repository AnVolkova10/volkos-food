# Volkos Food — La mesa

Dirección vigente desde el 17/11/2026. Reemplaza a la mesa de pilas irregulares de octubre. Parte de las mismas indicaciones (objetos antes que texto, ilustraciones propias, naranja cálido, altas en paneles) y de las referencias de inventario de The Forest y Sons of the Forest: todo a la vista, ordenado por tipo, sobre una tela.

## Idea

Abrir la app es mirar la mesa de la cocina desde arriba y un poco de costado. Lo que hay está ahí, agrupado en bandejas; lo que se terminó queda aparte, en silueta.

## Decisiones

- **Orden antes que azar.** Una bandeja por grupo, bandejas en estantes justificados, cada objeto en su celda. La misma cocina cae siempre en el mismo lugar.
- **Grupos por lo que la cosa es.** Frutas y verduras, proteínas, lácteos, almacén, condimentos, aderezos y aceites, dulces e infusiones, preparaciones, utensilios, insumos. La ilustración decide el grupo antes que la categoría nutricional (la palta va con las verduras). Se puede reagrupar por lugar de guardado.
- **Profundidad real, sin 3D pesado.** La tela está inclinada con perspectiva; los objetos se paran de frente y apoyan su sombra en la tela. Con mouse, la mesa acompaña al puntero, y los objetos se inclinan con ella esos pocos grados, que no se notan: girarlos para que sigan de frente costaba la mitad de los cuadros por segundo (Sprint 10). Entre el título de cada bandeja y su primera fila queda aire, para que un objeto parado no lo tape. En teléfono es plana y se desplaza.
- **Cantidades dibujadas.** Hasta tres copias por objeto y un número al lado. Lo que no se cuenta por unidades muestra su peso o volumen. Una fracción conserva la silueta completa: en color hasta donde queda, en gris lo usado, de abajo hacia arriba. Un objeto empezado nunca se recorta. Lo que se terminó es otra cosa: una silueta tenue en su propia bandeja.
- **Sin nombres permanentes.** El nombre aparece al pasar el mouse o al tocar. Un punto ámbar marca lo que llegó a su mínimo; un reloj, lo que vence en la semana.
- **Entra sin scroll cuando puede.** El tamaño de celda se ajusta al espacio disponible; por debajo de un mínimo legible la mesa se desplaza en vez de achicarse.
- **La ficha en vez del formulario.** Tocar un objeto abre nombre, cantidad con − / +, Ver recetas y Editar. La cantidad se guarda sola. Lo que se mide en porciones va de a una, con sus envases abajo. Tocar afuera la cierra.

## Lenguaje visual

- **Color:** piso naranja cálido, tela marfil con costura, bandejas hundidas, tinta marrón, terracota para la acción principal, salvia para «disponible».
- **Tipografía:** Fraunces para títulos y cifras grandes; DM Sans para todo lo demás. Números tabulares.
- **Ilustraciones:** dibujos propios, uno por alimento (origen y cómo sumar más en «Ilustraciones», abajo). Lo que no tiene dibujo usa un símbolo propio por tipo; nunca un emoji del sistema.
- **Recetas:** no tienen foto; se dibujan como un plato con sus ingredientes.
- **Movimiento:** la tela se asienta al abrir y los objetos aparecen en orden; al reagrupar, cada objeto viaja a su nuevo lugar; los paneles se deslizan. Todo se apaga con «reducir movimiento».

## Flujos

- **Alimento:** nombre → la categoría se propone sola (el dibujo sale del identificador) → cantidad y unidad → Guardar (Enter). «Guardar y cargar otro» deja el panel abierto. Si el nombre ya existe, ofrece abrirlo. El resto vive en «Más detalles».
- **Receta:** nombre, minutos y porciones; ingredientes tocando ilustraciones; cantidad y «Opcional» en la misma fila; alternativas y notas en las opciones de cada fila.
- **Cocinar:** panel con lo que se descuenta, editable, y confirmación.

No se cambia el backend ni el significado de disponibilidad, consumo o precios.

## Ilustraciones

No vienen de una librería: son recortes fotográficos generados con IA. Codex creó los primeros el 11/10/2026 con su herramienta de imágenes (modelo `gpt-image` de OpenAI), en dos planchas de 6 × 6 con fondo transparente. Esas planchas siguen en el historial de git (`public/images/food-atlas.png` y `food-atlas-pantry.png`, commit `68ee154`). El 22/11, Astra dibujó los productos de la casa a partir de fotos, y Codex sumó 96 dibujos y 32 retocados en sus envases. Antes, la app mostraba los emojis de la columna `img` de la planilla.

Desde el 24/11, cada dibujo es un WebP sin pérdida de 224 × 224 px en `docs/ilustraciones/dibujos/`, con el identificador de su alimento como nombre: `egg.webp` es el del huevo. La app los carga todos juntos en un solo atlas, `src/assets/food-atlas.webp`, que arma `npm run atlas -- pack` junto con `src/utils/atlasCells.ts`, la lista de sus celdas. Un alimento sin archivo muestra el símbolo de su tipo, y `npm run sheets -- check` dice cuáles son. Los dibujos que ningún alimento usaba siguen en los tres atlas anteriores, en el historial de git (por ejemplo en el commit `5c7122c`); `npm run atlas -- unpack` los saca si vuelven a hacer falta.

Para que un dibujo nuevo combine con los demás, se genera igual, con esta indicación (se ajustan la grilla y la lista):

> Create one square production sprite atlas for Volkos Food inventory. EXACTLY 4 columns and 4 rows, each equal square cell, on transparent alpha background. 16 photorealistic cutout objects. NO typography, NO borders, NO background, NO labels, NO extra objects. IMPORTANT: object including shadow fits within central 65% of each cell leaving 17.5% EMPTY TRANSPARENT padding on every side. Objects never overlap cell boundaries. Consistent top-down to slight overhead food product photography, natural light. Exact objects in row-major order: Row1: …; Row2: …; Row3: …; Row4: …. High-quality realistic textures, coherent lighting, objects cleanly isolated on transparent background. One object per cell. Strict alignment and empty gutters are more important than object size.

Después, `npm run atlas -- cut <plancha.png> 4x4 <id,id,…>` recorta cada objeto por su silueta (canal alfa, con su sombra), lo centra en su celda y lo guarda con el id de su alimento; con «-» se saltea una celda. Para terminar, `npm run atlas -- pack` rearma el atlas. El recorte necesita el fondo transparente: si la plancha viene sobre gris liso, primero hay que quitarle el fondo.

### Con fotos de lo que hay en casa (19/11)

Para que un dibujo nuevo se parezca al producto de verdad (la leche, la mayonesa, el frasco de yerba), Ángela le pasa a Astra, en este orden:

1. `docs/ilustraciones/referencia-estilo.png`: 12 dibujos del atlas, como referencia de estilo.
2. Las fotos de un lugar de la casa.
3. Esta indicación:

> Image 1 is the style reference: drawings from my kitchen app. The other images are photos of my fridge.
>
> Make a sprite sheet of the products you see in my photos, in exactly the style of image 1: photorealistic cutout objects, soft natural light, the same camera angle (front, slightly from above), a soft contact shadow and no background. Do not include the objects of image 1.
>
> Each object must look like MY product in the photos: the same package shape, material, colors and label layout. But no readable text, no logos and no brands: simplify the label into plain areas of color, like in image 1. If a food is kept in a jar or container, draw that container with the food inside, as in the photo.
>
> What to draw:
> - Every packaged product: cartons, bottles, jars, tubs, packs, bags, cups.
> - Fresh food only if it is not one of these, which I already have: tomato, egg, onion, red onion, carrot, potato, zucchini, round zucchini, apple, orange, banana, avocado, lemon, lime, bell pepper, broccoli, lettuce, garlic, mushroom, corn, sweet potato, red cabbage, ginger.
> - One single unit per object (one carton, one jar, one stick of butter), whole and closed, never a group.
>
> First write the numbered list of what you will draw, in Spanish, 16 at most. Then generate the sheet with them in that order, row by row.
>
> The sheet:
> - One square image, EXACTLY 4 columns × 4 rows of equal square cells, as large as you can make it.
> - One object per cell, centered. The object with its shadow fits inside the central 65% of its cell, leaving the rest empty. Objects never touch or cross the cell edges.
> - Real transparent background (alpha channel), not a drawn checkerboard. If you can't make it transparent, use one flat light gray (#D9D9D9), with no gradient.
> - No text, numbers, labels, borders or extra objects anywhere in the image.
> - Fewer than 16 objects: leave the remaining cells empty. More than 16: make a second sheet with the rest.
> - Strict alignment and empty margins matter more than the size of the objects.

Para otro lugar se cambia «my fridge» por ese lugar. La plancha que vuelve se guarda en `docs/ilustraciones/`: el PNG original, no una captura, junto con la lista que escribió Astra. Después se recorta con `npm run atlas -- cut`, como arriba.
