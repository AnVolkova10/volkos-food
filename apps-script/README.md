# Apps Script

Fuente versionada del Google Apps Script web app de Volko's Food. Los `.gs` de esta carpeta y `appsscript.json` se suben y se publican con [clasp](https://github.com/google/clasp) desde esta carpeta; no se copia nada a mano en el editor.

## Archivos

Un archivo por responsabilidad. Apps Script los carga en un solo ámbito global, así que el orden no importa: `Config.gs` solo tiene literales y los demás los leen dentro de funciones.

- `Config.gs`: nombres de pestañas, columnas y límites.
- `Router.gs`: `doGet`/`doPost`, qué acción corre, bajo qué candado y la clave para guardar.
- `Responses.gs`: la respuesta de siempre (`ok`, `data`, `errors`, `meta`) y cómo se pesan los errores.
- `Sheet.gs`: abrir la planilla, encabezados, leer y escribir filas.
- `Model.gs`: leer cada pestaña, validar las referencias y `getBootstrap`.
- `Inventory.gs`, `Catalog.gs`, `Recipes.gs`: las acciones de escritura.
- `Values.gs`: leer y escribir valores de celdas, sin acceso a la planilla.

Estos mismos archivos corren en el navegador de quien entra a la app sin la clave: la prueba, sobre una copia de la cocina (`src/demo/backendCore.ts`, desde el 19/12). Ahí, como en los tests, solo existen `SpreadsheetApp`, `PropertiesService`, `LockService` y `ContentService`. Un servicio nuevo de Google se suma también en `src/demo/backendCore.ts` y en `tests/backend/harness.mjs`.

## Configuración (una vez por máquina)

- **Login:** `npx @google/clasp login` con la cuenta dueña de la planilla. Las credenciales quedan en `~/.clasprc.json`, fuera del repo.
- **Proyecto:** `apps-script/.clasp.json`, ignorado por git, guarda el id del script: `{ "scriptId": "<id>", "rootDir": ".", "scriptExtensions": [".gs"] }`.
- **Qué se sube:** `.claspignore` deja pasar solo los `.gs` y `appsscript.json`; `npx @google/clasp status` lista qué se subiría.
- **Planilla:** su id no está en el código. Vive en Apps Script → Configuración del proyecto → Propiedades del script, con el nombre `SPREADSHEET_ID`. Sin esa propiedad, cada pedido responde `missing_spreadsheet_id`.
- **Clave (opcional):** la propiedad del script `WRITE_KEY`. Sin valor, cualquiera con la URL puede leer y guardar. Con valor (desde la versión 16), un pedido que no trae la misma clave responde `unauthorized` antes de abrir la planilla: «Falta la clave para entrar.» al leer, «Falta la clave para guardar: cargala en Ajustes.» al guardar. La app la manda en la dirección al leer (`&key=`) y en el cuerpo al guardar. Un dispositivo sin la clave no le pide nada a este backend: entra a la prueba, que corre este mismo código en su navegador, y la clave se escribe desde «Entrar con la clave». Para activarla sin dejar a nadie afuera: primero escribirla en la app, en Ajustes → Planilla → Clave, en cada dispositivo; después crear `WRITE_KEY` con el mismo valor en Configuración del proyecto → Propiedades del script. Para desactivarla, borrar la propiedad. No va en el código, ni en `.env`, ni en Vercel; para publicar, va en `.env.release`.
- **Windows:** correr clasp desde una ruta con la unidad en mayúscula (`C:/Users/...`). Con `c:`, clasp confunde la carpeta con un enlace y se niega a subir.

Mantener `DEBUG_MODE = false` salvo una prueba manual puntual.

## Publicar

Con `npm run backend:release` (`scripts/release-backend.mjs`), desde la raíz del repo. No imprime ids ni URLs: el de la app sale de `VITE_APPS_SCRIPT_URL` en `.env`, y el de la implementación temporal queda en `apps-script/.test-deployment`, ignorado por git. Arreglos, reestructura y cambios de API van en versiones separadas.

0. `npm test`: los tests corren el backend en Node contra una planilla en memoria (`tests/backend/`). Prueban la lógica del script, no el runtime de Google.
1. `npm run backend:release -- backup`.
2. `npm run backend:release -- push`: reemplaza los archivos del proyecto remoto; la app todavía no cambia. Falla si clasp saltea la subida, que es lo que hace sin avisar cuando `appsscript.json` difiere del remoto (también por el fin de línea) y no puede preguntar. Si el del repo es el correcto: `push --force`.
3. `npm run backend:release -- version "descripción"`: crea una versión inmutable y dice su número.
4. `npm run backend:release -- test-deploy <n>`: una implementación temporal en esa versión, con otra URL y la misma planilla. Primero corre `migrateSchema`, que agrega al final las columnas o pestañas que la versión lee y todavía no están (una versión no encuentra filas si le falta una columna; la que usa la app lee las suyas por nombre, así que las nuevas no la molestan). Después, la lectura de la app (`getBootstrap`): con la clave tiene que leer, y sin ella, rechazarse. Para mover una temporal que ya existe: `test-redeploy <n>`; `migrate [test|live]` corre solo `migrateSchema`.
5. `npm run backend:release -- write-check` y `date-check`: las acciones de escritura sobre filas `zz_`, cada una con lo que tiene que responder (quince llamadas son rechazos a propósito), y volver a guardar una fila con vencimiento, que tiene que seguir siendo fecha. El candado solo corre en las escrituras: una prueba de solo lecturas no lo ejercita. La clave (la propiedad `WRITE_KEY`) sale de `BACKEND_WRITE_KEY`, en la terminal o en `.env.release`, ignorado por git: el script la manda y nunca la muestra.
6. `npm run backend:release -- backup` y `diff`: solo pueden aparecer las filas `zz_`, el `updatedAt` de la fila con vencimiento y, si la versión suma columnas, una línea `headers:` por pestaña.
7. `npm run backend:release -- cleanup`, otro `backup` y `diff <backup del paso 1> <el último>`: solo queda ese `updatedAt`, y las columnas que la versión sumó, vacías. Si Google contesta 429 (más de 60 lecturas por minuto, como el 25/11), se espera un minuto y se corre `cleanup` de nuevo: lo ya borrado dice «No row matches».
8. `npm run backend:release -- promote <n> "descripción"`: la app pasa a esa versión, juzgado por la respuesta del comando y no por el listado, que tarda en actualizarse; después lee en vivo. La URL `/exec` no cambia, así que ni `.env` ni Vercel se tocan.
9. `npm run backend:release -- undeploy-test`.

Volver atrás: `npm run backend:release -- promote <versión anterior> "volver a …"`. La app publicada necesita la 14 o una más nueva (`getBootstrap`, `consumeInventory`): volver más atrás obliga a volver atrás también el frontend en Vercel. Volver de la 16 a la 15 no rompe nada: la lectura vuelve a quedar abierta. Volver de la 17 a la 16, antes de migrar las medidas, tampoco: las columnas nuevas quedan y la 16 no las lee. Después de migrarlas, la 16 y la app de antes leerían 1200 g de fideos como 1200 paquetes: primero se aplica el rollback de la migración (`npm run sheets -- patch .sheets-backups/<fecha>-measures-rollback.json`, que devuelve cada celda que cambió, unidades y cantidades incluidas), después `promote 16` y el frontend anterior. Ese rollback tiene las cantidades del 19/11: es exacto hasta el primer cambio de stock; después pisaría lo nuevo, así que hay que revisar las cantidades a mano. Volver de la 18 a la 17 no toca la planilla: no suma columnas, y las recetas que guardó se leen igual. Pero la app que usa `saveRecipe` no podría guardar recetas («acción no soportada»): también hay que volver atrás el frontend. Volver de la 19 a la 18 no rompe nada: la app no usa lo que la 19 quita. Volver de la 20 a la 19 sirve mientras la planilla tenga sus columnas viejas; después de `npm run sheets -- layout`, que las borra, la 19 no encuentra filas: primero hay que restaurar las columnas desde el backup. La app de la 20 también lee la 19. Volver de la 21 a la 20 sirve mientras ninguna receta use las reglas nuevas: la 20 lee `two_of`, `three_of` y una fila opcional en un grupo como errores y deja esas filas afuera, así que primero hay que volver esos grupos a «uno de estos» obligatorio. Volver de la 22 a la 21 sirve mientras ninguna receta use `one_or_more`: la 21 lo lee como error y deja esas filas afuera, así que primero hay que pasar esos grupos a otra regla. Volver de la 23 a la 22 rechaza guardar una receta con sabor amargo, como el mate: primero hay que cambiarle ese sabor. Volver de la 24 a la 23 no toca la planilla: no suma columnas, y lo que guardó se lee igual. Pero la app que usa `saveItem` no podría guardar alimentos («acción no soportada»): también hay que volver atrás el frontend. Volver de la 25 a la 24 no rompe la planilla: las columnas `yieldItemId` y `yieldQuantity` quedan y la 24 no las lee. Pero cocinar una receta que deja algo para guardar falla: la 24 no conoce `produced` y sin nada que descontar rechaza el pedido; con algo que descontar, descuenta y no suma lo que salió. También hay que volver atrás el frontend. Volver de la 26 a la 25 no rompe nada: la columna `portion` queda y la 25 no la lee ni la escribe. La app de la 26 sigue andando con la 25, pero las porciones que se guarden no quedan, y la ficha vuelve a moverse de a ¼ de envase. `npx @google/clasp list-deployments` y `npx @google/clasp list-versions` listan lo que hay. Nunca `clasp deploy` para la app: crea otra URL.

La versión 12 quedó igual a la 11: clasp salteó la subida sin avisar (los archivos exportados tenían fin de línea de Windows) y la versión se creó igual. Nunca se publicó. Desde entonces `push` falla en ese caso y `.gitattributes` deja esta carpeta en LF. La 13 es la separación en archivos, la 14 suma `getBootstrap`, `consumeInventory` y la clave, la 15 quita lo que la app ya no usa (las lecturas por pestaña, `getAvailableRecipes`, `getShoppingListCandidates` y `cookRecipe`), la 16 pide la clave también para leer y la 17 suma cómo se lleva cada alimento (`track`, `container`, `content`) y el estado del stock (`state`), sin cambiar nada de lo anterior. La 18 suma `saveRecipe`: crear, editar y archivar una receta con todos sus ingredientes en un pedido. Las filas de una receta archivada dejan de generar avisos. La 19 quita `addRecipe` y `addRecipeItem`, que guardaban una fila por pedido: responden «acción no soportada». La 20 es la de la auditoría de la planilla (`docs/AUDITORIA_PLANILLA.md`): deja de pedir `img`, `taste` y `base` de `Items`, `notes` de `Inventory`, `currency` de `ItemPrices`, `img` de `Recipes` y `unit` de `RecipeItems`, y suma `flavor` en `Recipes`. Lee la planilla con y sin esas columnas, y las sigue mandando con valores neutros (`''`, `[]`, `false`, `ARS`) para las pestañas de la app abiertas antes. La 21 suma reglas de grupo: «dos de estos» (`two_of`), «tres de estos» (`three_of`) y grupos opcionales («uno de estos, o ninguno»). `saveRecipe` rechaza un grupo cuyas filas no coinciden o que tiene menos opciones de las que pide, y las lecturas avisan lo mismo sobre lo escrito a mano. La 22 suma «uno o más de estos» (`one_or_more`): el grupo lleva una de sus opciones o varias, hasta todas. La 23 suma el sabor amargo (`bitter`), para el mate. La 24 suma `saveItem`: un alimento con su stock y sus precios en un pedido, para que guardar un alimento editado no trabe la cocina. `addItem`, `updateItem` y `upsertItemPrice` siguen, para las pestañas de la app abiertas antes; la versión que las quite tiene que esperar a que ninguna las use. La 25 suma lo que una receta deja para guardar, como el hummus a su pote: dos columnas en `Recipes` (`yieldItemId` y `yieldQuantity`), que `saveRecipe` guarda y valida, y `produced` en `consumeInventory`, que suma lo que salió en el mismo pedido que el descuento. Las pestañas abiertas antes no mandan ninguna de las dos cosas, y una edición sin ellas las deja como estaban. La 26 suma cuánto es una porción de lo que se mide en gramos o mililitros, como el kilo de queso en porciones de 200 g: una columna en `Items` (`portion`), que `saveItem`, `addItem` y `updateItem` guardan, y que tiene que ser mayor a 0 o quedar vacía. Una edición que no la manda la deja como estaba.

## Configuración del web app

`appsscript.json` la fija: el script corre como quien lo publica (`USER_DEPLOYING`) y acepta pedidos sin login (`ANYONE_ANONYMOUS`). Mientras `WRITE_KEY` no tenga valor, cualquiera con la URL `/exec` puede leer y guardar; con la clave cargada, sin ella no se hace ninguna de las dos cosas. La URL está dentro del sitio publicado, así que lo que protege la planilla es la clave. Un bot igual puede mandar pedidos, porque cada uno hace correr el script, pero sin la clave no se lleva nada.

Si el frontend devuelve errores de permisos, revisar primero el acceso de la implementación y que se esté usando la URL `/exec`, no `/dev`.

## Pruebas manuales después del deploy

Reemplazar `WEB_APP_URL` por la URL `/exec`. Con `WRITE_KEY` cargada, cada GET lleva `&key=<clave>` y cada POST, `"key": "<clave>"` junto a `action` y `payload`.

### Schema

Abrir:

```txt
WEB_APP_URL?action=migrateSchema
```

Con `WRITE_KEY` cargada, `migrateSchema` también pide la clave: `WEB_APP_URL?action=migrateSchema&key=<clave>`.

Esperado:

- `ok: true`.
- `data.createdTabs` lista tabs creadas si faltaban.
- `data.addedHeaders` lista headers agregados si faltaban.
- No debe borrar, renombrar ni reordenar datos existentes.

### Lectura

Abrir:

```txt
WEB_APP_URL?action=getBootstrap
```

Esperado:

- Devuelve las cinco pestañas juntas: `items`, `inventory`, `itemPrices`, `recipes`, `recipeItems`. Es lo único que lee la app.
- Con `WRITE_KEY` cargada: `WEB_APP_URL?action=getBootstrap&key=<clave>`. Sin la clave responde `unauthorized` y `data: null`.
- Responde JSON con `{ ok, data, errors, meta }`.
- Si la planilla todavía está vacía, devuelve arrays vacíos.
- Si hay filas mal formadas, aparecen en `errors` sin romper todo cuando todavía hay datos útiles.

### Escritura de inventario

Probar `updateInventoryItem` con `POST` después de tener al menos un item válido en `Items`.

Body esperado:

```json
{
  "action": "updateInventoryItem",
  "payload": {
    "itemId": "egg",
    "quantity": 6
  }
}
```

Esperado:

- Si `egg` existe en `Items`, crea o actualiza una fila activa en `Inventory`.
- Lo que va por estado manda `"state": "ok" | "low" | "out"` en lugar de `quantity` (o junto con ella). Un estado solo no toca la cantidad; una fila nueva sin cantidad arranca en 0.
- Devuelve `ok: true`.
- Devuelve `data.inventoryItem`.
- Completa `updatedAt`.

### Escritura de precios

Probar `upsertItemPrice` con `POST` después de tener al menos un item válido en `Items`.

Body esperado:

```json
{
  "action": "upsertItemPrice",
  "payload": {
    "itemId": "egg",
    "market": "mayorista",
    "price": 10000,
    "quantity": 12,
    "unit": "unit",
    "notes": "pack"
  }
}
```

Esperado:

- Si existe una fila activa para `itemId + market`, la actualiza.
- Si no existe, crea una fila en `ItemPrices`.
- Devuelve `ok: true`.
- Devuelve `data.itemPrice`.
- Completa `updatedAt`.

### Edición de item

Probar `updateItem` con `POST` para corregir un item existente desde la app.

Body esperado:

```json
{
  "action": "updateItem",
  "payload": {
    "originalId": "egg",
    "id": "egg",
    "name": "Huevo",
    "kind": "ingredient",
    "cat": "protein",
    "unit": "unit",
    "market": ["mayorista"],
    "storage": "fridge",
    "diet": ["vegetarian"],
    "low": 5,
    "notes": "",
    "active": true
  }
}
```

Esperado:

- Actualiza la fila existente en `Items`.
- Si cambia el `id`, reemplaza referencias en `Inventory`, `ItemPrices` y `RecipeItems`.
- Devuelve `ok: true`.
- Devuelve `data.item` y `data.previousItemId`.

### Alimentos: `saveItem`

Un alimento con su stock y sus precios en un pedido (versión 24). Sin `originalId`, lo crea; con `originalId`, edita ese alimento.

```json
{
  "action": "saveItem",
  "payload": {
    "item": { "id": "tomato", "name": "Tomate", "kind": "ingredient", "cat": "vegetable", "unit": "unit", "market": ["verdulería"], "low": 2 },
    "stock": { "quantity": 3, "dueDate": "2026-12-01" },
    "prices": [{ "market": "verdulería", "price": 900, "quantity": 1, "unit": "unit", "notes": "el kilo" }]
  },
  "key": "la clave, solo si WRITE_KEY tiene valor"
}
```

Para editar: `{ "originalId": "tomato", "item": { "name": "…" }, "stock": { "quantity": 2 } }`. De `item` cambian solo las columnas que llegan; con un `id` nuevo, el alimento cambia de identificador y lo siguen su stock, sus precios y las filas de las recetas. `stock` y `prices` son opcionales: lo que no llega queda como está. La app manda solo lo que cambió desde que abrió el formulario.

Esperado:

- Valida todo antes de la primera escritura y, con un error, no escribe nada:
  - un identificador que ya tiene otro alimento (`duplicate_id`);
  - un alimento que no existe al editar (`missing_item`);
  - sin identificador, nombre, tipo, categoría o unidad (`missing_required_field`);
  - un tipo que no es `ingredient`, `tool`, `supply` ni `prep`, o un estado que no es `ok`, `low` ni `out` (`invalid_enum`);
  - medirlo sin cuánto trae el envase, un aviso de reposición negativo, una cantidad de stock negativa, un precio negativo o una cantidad de precio que no es mayor a 0 (`invalid_number`);
  - un precio sin lugar (`missing_required_field`) o dos precios del mismo lugar (`duplicate_relation`);
  - más de una fila activa de stock, o de precio en un lugar (`duplicate_id`).
- `stock` puede llevar una cantidad, un estado, un vencimiento o varios: lo que no llega queda como estaba. Una fila nueva sin cantidad arranca en 0. El vencimiento se escribe solo si cambia, así una celda de fecha sigue siendo fecha.
- Un precio de un lugar que ya tiene precio lo reescribe, aunque cambien las mayúsculas del lugar; uno sin unidad toma la del alimento.
- Primero van el stock y los precios, con el identificador que tiene la planilla, y al final la fila del alimento, que si cambia de identificador renombra sus referencias. Si un pedido se corta en el medio, mandarlo de nuevo reescribe el stock y los precios en vez de duplicarlos.
- Devuelve `data.item` (el alimento entero, como lo dan las lecturas), `data.previousItemId`, `data.inventoryItem` (la fila de stock, o `null` si no se mandó) y `data.itemPrices` (los precios guardados), todos con el identificador nuevo.

### Cocinar: `consumeInventory`

La app manda la lista de lo que se descuenta, armada en el panel de cocinar con las alternativas, los opcionales y las cantidades que se eligieron. `recipeId` solo se devuelve en la respuesta.

```json
{
  "action": "consumeInventory",
  "payload": {
    "recipeId": "tortilla",
    "consumptions": [
      { "itemId": "egg", "quantity": 3, "unit": "unit" },
      { "itemId": "bell_pepper", "quantity": 0.5 }
    ]
  },
  "key": "la clave, solo si WRITE_KEY tiene valor"
}
```

Esperado:

- Valida todo antes de escribir y, con un error, no descuenta nada: lista vacía (`missing_required_field`), alimento inexistente o archivado (`broken_reference`), herramienta, insumo o algo que va por estado (`not_deductible`), cantidad que no es mayor a 0 (`invalid_number`), unidad distinta a la del alimento (`unit_mismatch`), sin fila de stock (`missing_stock`), stock que no alcanza (`not_enough_stock`).
- Un alimento que aparece dos veces se suma antes de validar. Redondea y toca solo la cantidad y `updatedAt`, una escritura por fila, con candado.
- Devuelve `data.inventory` con las filas que cambiaron. Lo que quedó en 0 o en su mínimo lo calcula la app.

Desde la 25, `produced` suma lo que la receta deja para guardar, en el mismo pedido y después del descuento: `"produced": [{ "itemId": "chickpea_hummus_prep", "quantity": 250, "unit": "g" }]`.

- Con `produced`, `consumptions` puede venir vacía; sin nada en ninguna de las dos, sigue el rechazo `missing_required_field`.
- Valida igual que el descuento, antes de escribir: alimento inexistente o archivado (`broken_reference`), herramienta o insumo (`not_producible`), cantidad que no es mayor a 0 (`invalid_number`), unidad distinta (`unit_mismatch`). Un rechazo de cualquiera de las dos partes no escribe nada.
- Lo que se cuenta o se mide suma su cantidad, con una fila nueva si no tenía; lo que va por estado queda en «hay» (`state: ok`) y no lleva cantidad. Toca solo la cantidad, o el estado, y `updatedAt`: el vencimiento queda como estaba.

### Recetas: `saveRecipe`

Una receta con todos sus ingredientes en un pedido (versión 18). Sin `originalId`, la crea; con `originalId`, edita esa receta. `recipeItems` es la lista entera: reemplaza las filas que la receta tiene en `RecipeItems`.

```json
{
  "action": "saveRecipe",
  "payload": {
    "recipe": { "id": "arroz_con_huevo", "name": "Arroz con huevo", "servings": 1, "time": 20, "meal": ["lunch"] },
    "recipeItems": [
      { "itemId": "rice", "quantity": 1 },
      { "itemId": "egg", "quantity": 2, "notes": "fritos" },
      { "itemId": "salt" },
      { "itemId": "onion", "quantity": 1, "groupId": "cebollas" },
      { "itemId": "red_onion", "quantity": 1, "groupId": "cebollas" },
      { "itemId": "frying_pan", "requirement": "optional" }
    ]
  },
  "key": "la clave, solo si WRITE_KEY tiene valor"
}
```

Para editar: `{ "originalId": "arroz_con_huevo", "recipe": { "name": "…" }, "recipeItems": [...] }`. De `recipe` cambian solo las columnas que llegan. Sin `recipeItems`, las filas no se tocan. Archivar es `{ "originalId": "…", "recipe": { "active": false } }`; recuperar, lo mismo con `true`.

Esperado:

- Valida todo antes de la primera escritura y, con un error, no escribe nada:
  - un id que ya existe al crear (`duplicate_id`);
  - una receta que no existe al editar (`missing_recipe`);
  - cambiar el id al editar (`id_change_unsupported`);
  - sin nombre, o sin ingredientes (`missing_required_field`);
  - un alimento repetido (`duplicate_relation`);
  - un alimento inexistente (`broken_reference`);
  - una unidad distinta a la del alimento, si la manda una pestaña de antes de la 20 (`unit_mismatch`);
  - un ingrediente o preparación sin cantidad (`missing_required_field`);
  - una cantidad que no es número, es negativa o es 0 (`invalid_number`);
  - `requirement` que no es `required` ni `optional` (`invalid_enum`: `base` ya no se escribe);
  - una regla de grupo que no es `one_of`, `one_or_more`, `two_of` ni `three_of` (`invalid_enum`);
  - un grupo con filas de reglas distintas (`invalid_group_rule`), o unas obligatorias y otras opcionales (`invalid_group_requirement`);
  - un grupo con menos opciones de las que pide: «dos de estos» con una sola (`group_too_few_options`). Con justo las que pide se guarda: no hay nada para elegir, pero se puede cocinar, y las lecturas avisan (`group_without_choice`).
- Cada fila queda como la devuelven las lecturas:
  - la cantidad queda en la unidad del alimento: la fila no guarda unidad;
  - lo que va por estado y los utensilios quedan sin cantidad ni unidad;
  - un `groupId` sin `groupRule` es `one_of`.
- Las filas de la receta se buscan por la celda `recipeId`, así que también se reemplaza una fila que las lecturas saltean, por ejemplo una con un número roto. Las que ya tiene se reescriben donde están, en una escritura por tramo seguido. Las nuevas van al final en una sola escritura, y las que sobran se borran de abajo hacia arriba. Las filas de otras recetas no se escriben.
- Primero van las filas y al final la fila de `Recipes`: si un alta se corta en el medio, mandarla de nuevo reemplaza las filas que dejó en vez de duplicarlas.
- Devuelve `data.recipe` y `data.recipeItems`: las filas guardadas, o `null` si no se mandaron.
- Las filas de una receta archivada no generan avisos: quedan para que recuperarla la traiga entera.

## Actions disponibles

GET (con `key` en la dirección cuando `WRITE_KEY` tiene valor):

- `getBootstrap`: todo lo que lee la app, en un pedido.
- `migrateSchema`

POST (con `key` en el cuerpo cuando `WRITE_KEY` tiene valor):

- `updateInventoryItem`
- `updateItem`
- `consumeInventory`
- `addItem`
- `upsertItemPrice`
- `saveItem`: crear o editar un alimento con su stock y sus precios.
- `saveRecipe`: crear, editar o archivar una receta con todos sus ingredientes.

## Shape de respuesta

Todas las acciones devuelven:

```js
{
  ok: true,
  data: {},
  errors: [],
  meta: {}
}
```

Reglas:

- `ok=false` significa que la acción no pudo cumplir su objetivo.
- `ok=true` puede venir con `errors` si son problemas localizados y todavía hay datos útiles.
- `meta.action` identifica la acción.
- `meta.timestamp` indica cuándo respondió Apps Script.
- `meta.hasWarnings` indica si hay warnings.
- Un pedido sin la clave correcta responde `ok: false`, `data: null` y un error `unauthorized`; un guardado con la planilla ocupada por otro, `busy`.

## Schema MVP

Las columnas se leen por nombre: el orden no importa, y una columna de más se ignora. `npm run sheets -- layout` las deja en este orden y ordena las filas.

### Items

```txt
id, name, kind, cat, track, unit, container, content, low, market, storage, diet, notes, active
```

`id` en inglés, escrito a mano. El dibujo de cada alimento sale de su `id` y su bandeja en la mesa, de `cat`. `diet` es la dieta más estricta que puede comerlo: `vegan`, `vegetarian` u `omnivorous`; la de una receta la calcula la app.

`track` dice cómo se lleva (`docs/MEDIDAS.md`): `count` (cuántos hay, en `unit`), `measure` (cuánto hay, guardado en su medida: `unit` es `g`, `ml`, `unit`, `portion` o `clove`, y la app lo muestra en envases de `content` cada uno) o `state` (solo si hay: lo dice `Inventory.state`). Vacío es `count`. `container` es el envase de lo que se mide, o el frasco de lo que va por estado. `addItem` y `updateItem` rechazan `measure` sin `content` mayor a 0; leyendo, un valor raro no esconde el alimento: se cuenta, con un aviso. `portion` (desde la 26) es cuánto es una porción, en la medida del alimento: 200 para un kilo de queso en porciones de 200 g. Vacía si no tiene; guardando, tiene que ser mayor a 0, y leyendo, una menor queda vacía con un aviso.

### Inventory

```txt
itemId, quantity, state, dueDate, updatedAt, active
```

`state` es `ok`, `low` u `out` (hay, queda poco, no hay) para lo que va por estado, y vacío para lo demás. Lo que se mide guarda `quantity` en su medida: 1200 g de fideos, no 2,4 paquetes.

Las notas de un alimento viven en `Items.notes`: el stock no guarda notas desde la versión 20.

### ItemPrices

```txt
itemId, market, price, quantity, unit, updatedAt, notes, active
```

Todos los precios son en pesos.

### Recipes

```txt
id, name, description, servings, time, difficulty, meal, occasion, flavor, instructions, notes, active, yieldItemId, yieldQuantity
```

- `difficulty`: un número del 1 (muy fácil) al 5 (desafiante), o vacío. Una palabra de antes (`easy`) se lee como su nivel.
- `meal`, `occasion` y `flavor`: listas separadas por coma.
  - `occasion`: `everyday`, `sharing`, `meal_prep`, `craving`, `to_go` o `special`.
  - `flavor`: `salty`, `sweet`, `sour`, `spicy`, `umami` o `bitter` (desde la 23).
- Las lecturas mandan `difficulty` y `occasion` como el texto de la celda (`"2"`, `"everyday, sharing"`), como antes de la 20; la app los convierte.
- `yieldItemId` y `yieldQuantity` (desde la 25): lo que la receta deja para guardar y cuánto, en la medida de ese alimento (250 para un pote de 250 g). Un ingrediente o una preparación activos; si va por estado, sin cantidad. Vacíos si no deja nada.

### RecipeItems

```txt
recipeId, itemId, quantity, requirement, groupId, groupRule, notes
```

`quantity` va en la unidad del alimento: la fila no guarda otra.

`groupId` y `groupRule` son opcionales. Las filas con el mismo `groupId` son un grupo, y `groupRule` dice cuántas de sus opciones lleva la receta: `one_of` («uno de estos», el valor si queda vacío), `two_of` o `three_of` (versión 21), o `one_or_more` («uno o más de estos», versión 22). Todas las filas de un grupo van con la misma regla y el mismo `requirement`: un grupo obligatorio lleva justo esa cantidad, y `one_or_more` una o más, hasta todas; uno opcional («uno de estos, o ninguno»), hasta esa cantidad o ninguna (`one_or_more`, las que quieras o ninguna), y nunca frena la receta. Si una planilla escrita a mano no coincide, vale la primera fila del grupo, y las lecturas avisan (`group_mismatch`), igual que con un grupo con menos opciones de las que pide (`group_too_few_options`) o con justo esas (`group_without_choice`).

## Notas de seguridad y mantenimiento

- No versionar IDs reales, tokens ni URLs privadas.
- No pegar contenido real de `.env` en issues, docs o commits.
- Si alguna vez cambia la URL `/exec`, actualizar `VITE_APPS_SCRIPT_URL` en `.env` y en Vercel.
- La clave vive en tres lugares: las propiedades del script (`WRITE_KEY`), cada dispositivo (Ajustes) y, para publicar, `.env.release`. Si cambia, se cambia en los tres. No va en el código, en `.env`, en Vercel ni en docs.
