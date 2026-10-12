# Volkos Food — Rediseño premium

## Tanda activa · TODO de Notion y corrección visual del 11/10/2026

Fuente: Personal / Projects / Volko’s Food, bloque Visual. La captura posterior de Ángela agrega mesa compacta sin scroll, íconos propios, fracciones en gris y acceso a recetas por alimento.

**Resultado:** una mesa de objetos compacta, naranja, sin tarjetas ni rótulos permanentes; altas en modales completos.

- [x] Quitar resúmenes, slogans y texto repetido de inicio y formularios.
- [x] Navbar y superficies naranja; reemplazar verdes oscuros.
- [x] Componer pilas irregulares con cantidades reales, ajustadas al espacio disponible.
- [x] Reemplazar emojis del sistema por recursos propios; conservar URLs de imagen ingresadas.
- [x] Mostrar fracciones enteras en gris, sin recortes por cantidad.
- [x] Abrir edición y recetas relacionadas desde la selección de un objeto.
- [x] Altas y edición en modales, con todos los campos y borradores de alta conservados al cerrar.
- [x] TypeScript y 18 comprobaciones específicas de distribución, formularios y filtro de recetas.
- [x] Mesa revisada en desktop/mobile y altas probadas con API local aislada.
- [x] Documentar limitaciones y entregar el resultado en `docs/REDESIGN_REVIEW.md`.
- [ ] Reinspección tras los últimos ajustes y revisión completa de formularios en mobile: el navegador dejó de estar disponible al final de la sesión.

**Aceptación:** el inventario actual entra sin scroll; las pilas se pueden seleccionar; los guardados preservan los contratos; cerrar un alta conserva su borrador durante la sesión.

**Límites:** no incluye el Backlog de Notion (edición de recetas y revisión general de etiquetas de stock); sin cambios de backend, datos reales, commit, push ni publicación. No hay gate intermedio.

---

Las secciones siguientes registran la primera propuesta, sustituida visualmente por la tanda activa.

## [x] Una cocina clara desde el primer vistazo

**Resultado:** inicio visual, navegación mobile first y lenguaje visual coherente en desktop.

- [x] Leer la guía Premium Product Direction y mapear el producto actual.
- [x] Definir dirección: «tu cocina sobre la mesa», cálida, editorial y visual.
- [x] Inicio con alimentos agrupados, disponibilidad real de recetas y reposición.
- [x] Navbar superior, footer y acceso secundario al diagnóstico.
- [x] Inventario y recetas con búsqueda, filtros y acciones claras.

**Aceptación:** las tres tareas centrales son visibles; no hay disponibilidad inventada; estados de carga, vacío, error, teclado y mobile diseñados.

## [x] Cargar alimentos y recetas con menos esfuerzo

**Resultado:** formularios orientados a la tarea, con lo esencial primero y opciones accesibles por despliegue.

- [x] Alimentos: nombre, categoría, cantidad y unidad; ID sugerido y editable en detalles.
- [x] Recetas: selección visual con búsqueda, cantidades junto a cada ingrediente e instrucciones.
- [x] Preservar campos, edición, alternativas y reglas existentes.
- [x] Conservar borradores al navegar y explicar guardados parciales.

**Aceptación:** se puede cargar lo básico sin recorrer todos los campos; no se pierden los detalles ni se cambia el contrato API.

## [ ] Experiencia revisada y lista para revisión de Ángela

- [x] TypeScript, compilación local y revisión de componentes React.
- [x] Inicio desktop inspeccionado con datos reales; ajustes de legibilidad aplicados.
- [x] 12 comprobaciones deterministas de formularios, reglas y estados.
- [ ] Inspección visual mobile y recorrido de interacción en navegador; pendiente tras detención de la herramienta por verificación de URL.
- [ ] Reinspección visual tras ajustes finales.
- [x] Documentar alcance y limitaciones en `docs/REDESIGN_REVIEW.md`.

**Restricciones:** sin cambios de backend, datos de producción, seed real, commits, push ni publicación. No leer `.env` ni modificar `docs/PROJECT_CONTEXT.md`. El contexto del proyecto reserva build/lint para commit + push; usar TypeScript y ejecución local para esta entrega. La inspección visual está autorizada por el pedido actual.

**Revisión humana:** valoración subjetiva final; no es un bloqueo de implementación.
