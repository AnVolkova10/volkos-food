# Volkos Food — Tu cocina sobre la mesa

Dirección basada en [Premium Product Direction](https://app.notion.com/p/3f2dc363b712813e8eb7fc05440aab1c) y las referencias conceptuales de inventario de The Forest.

## Problema y decisiones

La interfaz anterior comienza en disponibilidad de recetas y separa el inventario. Obliga a reconstruir mentalmente qué hay en casa. La navegación mezcla destinos, altas y diagnóstico. Las altas colocan identificadores y muchos metadatos por delante de la tarea.

El inicio se convierte en una mesa visual: familias de alimentos, cantidades actuales, recetas cocinables y faltantes de reposición. Las familias abren el inventario filtrado; las recetas abren el flujo existente. La disponibilidad sigue viniendo de Apps Script. El inventario sin fila activa no se transforma en un faltante y las preparaciones quedan fuera de compras por stock bajo.

## Lenguaje visual

- **Concepto:** una cocina cotidiana ordenada sobre una mesa; reconocer antes de leer.
- **Carácter:** cálido, fresco, tranquilo, personal y práctico.
- **Momento principal:** inventario agrupado y visual junto al menú posible de hoy.
- **Composición:** secciones abiertas con jerarquía; una superficie común para la cocina, una zona salvia para cocinar y listas compactas para acciones. Mobile reordena estas zonas sin esconder las tareas.
- **Tipografía:** Fraunces para títulos y voz editorial; DM Sans para controles, datos y textos. Números tabulares para stock.
- **Color:** durazno cálido como fondo, marfil como superficie, verde salvia suave como disponibilidad y terracota como acción. Texto verde oscuro con contraste legible.
- **Firma:** grupos de alimentos e iconografía de cocina; cantidades y etiquetas junto al contenido real. No se añade 3D.
- **Movimiento:** respuestas breves al foco/selección y aparición discreta; sin bloquear tareas y con reduced-motion.

## Flujos

Alimentos: nombre primero, categoría y unidad, cantidad actual y guardado. Los campos opcionales, precios e ID editable permanecen disponibles. El ID nuevo se sugiere de forma determinista; editar no renombra automáticamente referencias.

Recetas: nombre, tiempo/porciones, búsqueda y elección visual de ingredientes, cantidades e instrucciones. Requisitos y alternativas quedan accesibles sin ocupar toda la primera vista. Cambiar de sección conserva el borrador durante la sesión abierta de la app.

No se modifica el backend, no se añade generación por IA y no se altera el significado de disponibilidad, consumo o precios.
