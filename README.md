# Volkos Food

Una app personal para ver qué hay en la cocina, mantener recetas y saber qué se puede cocinar con lo que ya hay en casa.

## Desarrollo local

```sh
npm install
npm run dev
```

Vite informa la dirección local. La app lee y escribe a través de `VITE_APPS_SCRIPT_URL`, configurada localmente en `.env`; no publicar su valor ni los datos de la planilla. Las instrucciones del backend están en [apps-script/README.md](apps-script/README.md).

Para probar sin tocar la planilla, `npm run backend:local` corre el backend real en memoria sobre el último backup (`-- --fixture` usa la cocina chica de los tests; con `LOCAL_WRITE_KEY` pide clave para leer y guardar). Lo que se guarda vive solo en esa memoria. La app apunta ahí desde otra terminal:

```sh
npm run backend:local
VITE_APPS_SCRIPT_URL=http://127.0.0.1:8787/exec npm run dev   # PowerShell: $env:VITE_APPS_SCRIPT_URL='http://127.0.0.1:8787/exec'; npm run dev
```

```sh
npm test        # reglas de la app, el backend en memoria y los scripts de la planilla y de publicación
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
- **Recetas:** el recetario ordenado por lo que se puede cocinar hoy, lo que casi y lo que queda para después. Cada receta se dibuja con sus ingredientes. Con una receta abierta, el celular no apaga la pantalla.
- **Compras:** lo que llegó a su mínimo o se terminó, por lugar de compra, con «Ya compré» para reponer.
- **Agregar:** alimento o receta en un panel lateral. Escribir un nombre conocido ya elige la ilustración y la categoría.
- **Ajustes:** primero lo que más se usa: la receta al azar, lo que va a mano en las recetas y dónde pone la mesa lo que se terminó. Al final, plegados, los archivados y la planilla, que guarda el estado de la lectura, los avisos de datos, la clave y la copia guardada en el dispositivo.
- **La prueba:** un dispositivo sin la clave entra directo a la prueba: la app entera sobre una copia de la cocina, con el mismo backend corriendo en su navegador. Puede agregar, cocinar y comprar; lo que cambia queda en ese navegador hasta «Empezar de nuevo», y a la planilla no le llega ningún pedido. Con la clave, la app es la de siempre.
- **La puerta:** «Entrar con la clave», desde la prueba, abre la puerta («Knock, knock»). La clave se controla contra la planilla y, si es la correcta, la página se recarga en la app. En Ajustes, borrar la clave lleva el dispositivo a la prueba.

La app lee toda la planilla en un pedido y guarda en el dispositivo la última lectura, así que abre al instante y se actualiza por detrás. Qué se puede cocinar y qué falta comprar lo calcula ella misma: cambia apenas cambia una cantidad. Los formularios de alta conservan lo escrito si se cierran, mientras la pestaña siga abierta.

## Cómo está armada

React + TypeScript + Vite, Zustand y CSS Modules. Google Apps Script + Sheets como backend. Sin dependencias de interfaz ni de 3D: la mesa usa transformaciones CSS.

- `src/app/` — armazón, navegación por hash (`#/recetas`, `#/receta/<id>`, paneles con `?panel=`) y la puerta de entrada (`Gate.tsx`).
- `src/demo/` — la prueba: el backend de `apps-script/` corriendo en el navegador (`backendCore.ts`, sobre la planilla en memoria de `fakeGoogle.ts`, la misma de los tests) y la copia de la cocina (`kitchen.json`). Es un pedazo aparte de la app: baja solo en un dispositivo sin la clave. La copia se actualiza con `npm run sheets -- backup && npm run demo:copy`, y es pública: viaja con la app.
- `src/store/useStore.ts` — datos, estado por recurso, copia local y cola de escrituras (una a la vez; las cantidades se muestran al instante y se confirman después).
- `src/domain/` — qué se puede cocinar, qué falta comprar y qué se descuenta al cocinar, sin interfaz. Los tests de Node los importan directo.
- `src/screens/*Model.ts` — reglas de formularios y del detalle de receta, sin interfaz.
- `src/utils/matLayout.ts` — reparto de bandejas y objetos en la mesa.
- `src/utils/foodArtwork.ts` — qué ilustración y qué bandeja le toca a cada nombre.
- `src/assets/food-atlas.webp` — atlas de ilustraciones (9 × 9 celdas).
- `apps-script/` — el backend, un archivo por responsabilidad. Se publica con `npm run backend:release`.

Las fuentes DM Sans y Fraunces se sirven localmente; sus licencias OFL están en `public/fonts/`.

## Documentación

- [Dirección de diseño](docs/DESIGN_DIRECTION.md)
- [Revisión del rediseño y pendientes](docs/REDESIGN_REVIEW.md)
- [Plan vivo: TODO](TODO.md)
- [Revisión del backend y de la planilla](docs/BACKEND_REVIEW.md)
- [Historial de tandas](docs/HISTORIAL.md)
- [Contexto del proyecto](docs/PROJECT_CONTEXT.md)
- [MVP histórico](docs/TODO%20-%20MVP.md)
