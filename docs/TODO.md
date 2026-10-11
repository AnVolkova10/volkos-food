# Volkos Food — Rediseño premium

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
