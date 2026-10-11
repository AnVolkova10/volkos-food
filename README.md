# Volkos Food

Tu cocina, a mano: una app personal para organizar alimentos, mantener recetas y saber qué cocinar con lo que ya hay en casa.

## Desarrollo local

```sh
npm install
npm run dev
```

Vite informa la dirección local disponible. La integración existente usa `VITE_APPS_SCRIPT_URL`, configurada localmente; no publicar su valor ni los datos de la planilla. Las instrucciones del backend están en [apps-script/README.md](apps-script/README.md).

## Experiencia

- **Mi cocina:** inventario visual por categoría, recetas disponibles y alimentos para reponer.
- **Alimentos:** búsqueda, filtros por categoría y ubicación, edición de stock y catálogo.
- **Recetas:** recetario completo filtrado por disponibilidad y detalle para cocinar.
- **Compras:** candidatos de reposición calculados con las reglas de stock existentes.
- **Altas:** lo esencial primero; detalles opcionales desplegables e IDs sugeridos editables.

Los borradores de alta se conservan al navegar mientras la aplicación siga abierta. Recargar o cerrar la pestaña los descarta. Un guardado completo limpia el formulario. Los guardados parciales se informan; el backend actual no permite reanudar automáticamente una receta parcialmente creada.

## Tecnología y documentación

React + TypeScript + Vite, Zustand, CSS Modules para la UI final y Google Apps Script + Sheets como integración existente. No se añadieron dependencias de runtime ni renderizado 3D. Las fuentes DM Sans y Fraunces se sirven localmente y sus licencias OFL están en `public/fonts/`.

- [Dirección del rediseño](docs/DESIGN_DIRECTION.md)
- [Plan operativo](docs/TODO.md)
- [Revisión y límites de validación](docs/REDESIGN_REVIEW.md)
- [Contexto del proyecto](docs/PROJECT_CONTEXT.md)
- [MVP histórico](docs/TODO%20-%20MVP.md)

La validación de código de este rediseño usa `npx tsc --noEmit --project tsconfig.app.json` y ejecución local. El contexto del proyecto reserva `build` y `lint` para una entrega autorizada con commit + push.
