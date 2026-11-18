# Volkos Food

Una app personal para ver qué hay en la cocina, mantener recetas y saber qué se puede cocinar con lo que ya hay en casa.

## Desarrollo local

```sh
npm install
npm run dev
```

Vite informa la dirección local. La app lee y escribe a través de `VITE_APPS_SCRIPT_URL`, configurada localmente en `.env`; no publicar su valor ni los datos de la planilla. Las instrucciones del backend están en [apps-script/README.md](apps-script/README.md).

```sh
npm test        # reglas de la mesa, cantidades, fechas, ilustraciones y el acceso directo a la planilla
npm run lint
npm run build
```

## Acceso directo a la planilla

`npm run sheets -- check` lee la planilla sin pasar por Apps Script, con una cuenta de servicio de Google que solo tiene acceso a esa planilla. La configuración va en `.env.sheets`, ignorado por git: `SHEETS_SPREADSHEET_ID` y `SHEETS_KEY_FILE`, la ruta a la llave, guardada fuera del repo.

- **Leer:** `check` compara pestañas y columnas con el backend (`apps-script/`); `read <Pestaña> [columna=valor]` devuelve filas; `backup` copia todo en `.sheets-backups/`, también ignorado.
- **Cambiar:** `set`, `append` y `delete` encuentran las filas por su clave (`id`, `itemId`, `recipeId` + `itemId`) y primero solo muestran lo que harían. Se aplican con `--yes --expect <código>` usando el código de esa vista previa: si la fila cambió desde entonces, no escriben. Antes de escribir guardan un backup de la pestaña.
- **Altas:** van por la app, porque el backend las valida. Esto es para leer, respaldar y corregir.

## Qué hay

- **Mesa:** todo lo que hay en la cocina sobre un mantel, en bandejas por tipo (o por lugar de guardado). Tocar un objeto abre su ficha: se cambia la cantidad ahí mismo y se guarda sola.
- **Recetas:** el recetario ordenado por lo que se puede cocinar hoy, lo que casi y lo que queda para después. Cada receta se dibuja con sus ingredientes.
- **Compras:** lo que llegó a su mínimo o se terminó, por lugar de compra, con «Ya compré» para reponer.
- **Agregar:** alimento o receta en un panel lateral. Escribir un nombre conocido ya elige la ilustración y la categoría.
- **Ajustes:** estado de la lectura de la planilla, avisos de datos, archivados y la copia guardada en el dispositivo.

La app guarda en el dispositivo la última lectura de la planilla, así que abre al instante y se actualiza por detrás. Los formularios de alta conservan lo escrito si se cierran, mientras la pestaña siga abierta.

## Cómo está armada

React + TypeScript + Vite, Zustand y CSS Modules. Google Apps Script + Sheets como backend. Sin dependencias de interfaz ni de 3D: la mesa usa transformaciones CSS.

- `src/app/` — armazón, navegación por hash (`#/recetas`, `#/receta/<id>`, paneles con `?panel=`).
- `src/store/useStore.ts` — datos, estado por recurso, copia local y cola de escrituras (una a la vez; las cantidades se muestran al instante y se confirman después).
- `src/screens/*Model.ts` — reglas de formularios, cocina, compras y disponibilidad, sin interfaz.
- `src/utils/matLayout.ts` — reparto de bandejas y objetos en la mesa.
- `src/utils/foodArtwork.ts` — qué ilustración y qué bandeja le toca a cada nombre.
- `src/assets/food-atlas.webp` — atlas de ilustraciones (9 × 9 celdas).

Las fuentes DM Sans y Fraunces se sirven localmente; sus licencias OFL están en `public/fonts/`.

## Documentación

- [Dirección de diseño](docs/DESIGN_DIRECTION.md)
- [Revisión del rediseño y pendientes](docs/REDESIGN_REVIEW.md)
- [Plan vivo: TODO](TODO.md)
- [Revisión del backend y de la planilla](docs/BACKEND_REVIEW.md)
- [Historial de tandas](docs/HISTORIAL.md)
- [Contexto del proyecto](docs/PROJECT_CONTEXT.md)
- [MVP histórico](docs/TODO%20-%20MVP.md)
