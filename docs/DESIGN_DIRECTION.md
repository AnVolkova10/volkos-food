# Volkos Food — La mesa

Dirección vigente desde el 17/11/2026. Reemplaza a la mesa de pilas irregulares de octubre. Parte de las mismas indicaciones (objetos antes que texto, ilustraciones propias, naranja cálido, altas en paneles) y de las referencias de inventario de The Forest y Sons of the Forest: todo a la vista, ordenado por tipo, sobre una tela.

## Idea

Abrir la app es mirar la mesa de la cocina desde arriba y un poco de costado. Lo que hay está ahí, agrupado en bandejas; lo que se terminó queda aparte, en silueta.

## Decisiones

- **Orden antes que azar.** Una bandeja por grupo, bandejas en estantes justificados, cada objeto en su celda. La misma cocina cae siempre en el mismo lugar.
- **Grupos por lo que la cosa es.** Frutas y verduras, proteínas, lácteos, almacén, condimentos, aderezos y conservas, dulces e infusiones, preparaciones, utensilios, insumos. La ilustración decide el grupo antes que la categoría nutricional (la palta va con las verduras). Se puede reagrupar por lugar de guardado.
- **Profundidad real, sin 3D pesado.** La tela está inclinada con perspectiva; los objetos se mantienen de frente y apoyan su sombra en la tela. Con mouse, la mesa acompaña al puntero. En teléfono es plana y se desplaza.
- **Cantidades dibujadas.** Hasta tres copias por objeto y un número al lado. Lo que no se cuenta por unidades muestra su peso o volumen. Una fracción conserva la silueta completa, en gris: un objeto empezado nunca se recorta. Lo que se terminó es otra cosa: una silueta tenue en su propia bandeja.
- **Sin nombres permanentes.** El nombre aparece al pasar el mouse o al tocar. Un punto ámbar marca lo que llegó a su mínimo; un reloj, lo que vence en la semana.
- **Entra sin scroll cuando puede.** El tamaño de celda se ajusta al espacio disponible; por debajo de un mínimo legible la mesa se desplaza en vez de achicarse.
- **La ficha en vez del formulario.** Tocar un objeto abre nombre, cantidad con − / +, Ver recetas y Editar. La cantidad se guarda sola.

## Lenguaje visual

- **Color:** piso naranja cálido, tela marfil con costura, bandejas hundidas, tinta marrón, terracota para la acción principal, salvia para «disponible».
- **Tipografía:** Fraunces para títulos y cifras grandes; DM Sans para todo lo demás. Números tabulares.
- **Ilustraciones:** atlas propio. Lo que no tiene ilustración usa un símbolo propio por tipo; nunca un emoji del sistema. En el alta se puede elegir otra ilustración o pegar el enlace de una imagen.
- **Recetas:** no tienen foto; se dibujan como un plato con sus ingredientes.
- **Movimiento:** la tela se asienta al abrir y los objetos aparecen en orden; al reagrupar, cada objeto viaja a su nuevo lugar; los paneles se deslizan. Todo se apaga con «reducir movimiento».

## Flujos

- **Alimento:** nombre → la ilustración y la categoría se proponen solas → cantidad y unidad → Guardar (Enter). «Guardar y cargar otro» deja el panel abierto. Si el nombre ya existe, ofrece abrirlo. El resto vive en «Más detalles».
- **Receta:** nombre, minutos y porciones; ingredientes tocando ilustraciones; cantidad y «Opcional» en la misma fila; alternativas y notas en las opciones de cada fila.
- **Cocinar:** panel con lo que se descuenta, editable, y confirmación.

No se cambia el backend ni el significado de disponibilidad, consumo o precios.
