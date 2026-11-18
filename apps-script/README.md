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
- `Availability.gs`: qué se puede cocinar, para versiones viejas de la app (ver TODO).
- `Values.gs`: leer y escribir valores de celdas, sin acceso a la planilla.

## Configuración (una vez por máquina)

- **Login:** `npx @google/clasp login` con la cuenta dueña de la planilla. Las credenciales quedan en `~/.clasprc.json`, fuera del repo.
- **Proyecto:** `apps-script/.clasp.json`, ignorado por git, guarda el id del script: `{ "scriptId": "<id>", "rootDir": ".", "scriptExtensions": [".gs"] }`.
- **Qué se sube:** `.claspignore` deja pasar solo los `.gs` y `appsscript.json`; `npx @google/clasp status` lista qué se subiría.
- **Planilla:** su id no está en el código. Vive en Apps Script → Configuración del proyecto → Propiedades del script, con el nombre `SPREADSHEET_ID`. Sin esa propiedad, cada pedido responde `missing_spreadsheet_id`.
- **Clave para guardar (opcional):** la propiedad del script `WRITE_KEY`. Sin valor, cualquiera con la URL puede guardar. Con valor, un guardado que no trae la misma clave responde `unauthorized` («Falta la clave para guardar: cargala en Ajustes.»); leer no la necesita. Para activarla sin dejar a nadie afuera: primero escribirla en la app, en Ajustes → Clave para guardar, en cada dispositivo; después crear `WRITE_KEY` con el mismo valor en Configuración del proyecto → Propiedades del script. Para desactivarla, borrar la propiedad. No va en el código, ni en `.env`, ni en Vercel.
- **Windows:** correr clasp desde una ruta con la unidad en mayúscula (`C:/Users/...`). Con `c:`, clasp confunde la carpeta con un enlace y se niega a subir.

Mantener `DEBUG_MODE = false` salvo una prueba manual puntual.

## Publicar

Con `npm run backend:release` (`scripts/release-backend.mjs`), desde la raíz del repo. No imprime ids ni URLs: el de la app sale de `VITE_APPS_SCRIPT_URL` en `.env`, y el de la implementación temporal queda en `apps-script/.test-deployment`, ignorado por git. Arreglos, reestructura y cambios de API van en versiones separadas.

0. `npm test`: los tests corren el backend en Node contra una planilla en memoria (`tests/backend/`). Prueban la lógica del script, no el runtime de Google.
1. `npm run backend:release -- backup`.
2. `npm run backend:release -- push`: reemplaza los archivos del proyecto remoto; la app todavía no cambia. Falla si clasp saltea la subida, que es lo que hace sin avisar cuando `appsscript.json` difiere del remoto (también por el fin de línea) y no puede preguntar. Si el del repo es el correcto: `push --force`.
3. `npm run backend:release -- version "descripción"`: crea una versión inmutable y dice su número.
4. `npm run backend:release -- test-deploy <n>`: una implementación temporal en esa versión, con otra URL y la misma planilla, y las lecturas: `getBootstrap` y las que todavía hacen las pestañas viejas. Para mover una temporal que ya existe: `test-redeploy <n>`.
5. `npm run backend:release -- write-check` y `date-check`: una llamada a cada acción de escritura sobre filas `zz_` (dos son rechazos a propósito), y volver a guardar una fila con vencimiento, que tiene que seguir siendo fecha. El candado solo corre en las escrituras: una prueba de solo lecturas no lo ejercita. Si el backend pide clave, cargarla antes en `BACKEND_WRITE_KEY` (PowerShell: `$env:BACKEND_WRITE_KEY = "…"`).
6. `npm run backend:release -- backup` y `diff`: solo pueden aparecer las filas `zz_` y el `updatedAt` de la fila con vencimiento.
7. `npm run backend:release -- cleanup`, otro `backup` y `diff <backup del paso 1> <el último>`: solo queda ese `updatedAt`.
8. `npm run backend:release -- promote <n> "descripción"`: la app pasa a esa versión, juzgado por la respuesta del comando y no por el listado, que tarda en actualizarse; después lee en vivo. La URL `/exec` no cambia, así que ni `.env` ni Vercel se tocan.
9. `npm run backend:release -- undeploy-test`.
10. Si la versión suma columnas o pestañas, abrir una vez `?action=migrateSchema` (con `&key=<clave>` si `WRITE_KEY` tiene valor): las lecturas y los guardados ya no las crean solos.

Volver atrás: `npm run backend:release -- promote <versión anterior> "volver a …"`. La app publicada necesita la 14 o una más nueva (`getBootstrap`, `consumeInventory`): volver más atrás obliga a volver atrás también el frontend en Vercel. `npx @google/clasp list-deployments` y `npx @google/clasp list-versions` listan lo que hay. Nunca `clasp deploy` para la app: crea otra URL.

La versión 12 quedó igual a la 11: clasp salteó la subida sin avisar (los archivos exportados tenían fin de línea de Windows) y la versión se creó igual. Nunca se publicó. Desde entonces `push` falla en ese caso y `.gitattributes` deja esta carpeta en LF. La 13 es la separación en archivos y la 14 suma `getBootstrap`, `consumeInventory` y la clave.

## Configuración del web app

`appsscript.json` la fija: el script corre como quien lo publica (`USER_DEPLOYING`) y acepta pedidos sin login (`ANYONE_ANONYMOUS`). Cualquiera con la URL `/exec` puede leer la planilla, y también guardar mientras `WRITE_KEY` no tenga valor. La URL está dentro del sitio publicado: lo que protege los guardados es la clave.

Si el frontend devuelve errores de permisos, revisar primero el acceso de la implementación y que se esté usando la URL `/exec`, no `/dev`.

## Pruebas manuales después del deploy

Reemplazar `WEB_APP_URL` por la URL `/exec`.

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

### Lecturas

Abrir:

```txt
WEB_APP_URL?action=getBootstrap
WEB_APP_URL?action=getItems
WEB_APP_URL?action=getInventory
WEB_APP_URL?action=getItemPrices
WEB_APP_URL?action=getRecipes
WEB_APP_URL?action=getRecipeItems
WEB_APP_URL?action=getAvailableRecipes
WEB_APP_URL?action=getShoppingListCandidates
```

Esperado:

- `getBootstrap` devuelve las cinco pestañas juntas: `items`, `inventory`, `itemPrices`, `recipes`, `recipeItems`. Es lo único que lee la app; las demás quedan para pestañas viejas.
- Todas responden JSON.
- Todas devuelven `{ ok, data, errors, meta }`.
- Si la planilla todavía está vacía, pueden devolver arrays vacíos.
- Si hay filas mal formadas, deben aparecer en `errors` sin romper todo cuando todavía hay datos útiles.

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
    "currency": "ARS",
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
    "img": "🥚",
    "market": ["mayorista"],
    "storage": "fridge",
    "diet": ["vegetarian"],
    "taste": ["salty"],
    "base": false,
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

- Valida todo antes de escribir y, con un error, no descuenta nada: lista vacía (`missing_required_field`), alimento inexistente o archivado (`broken_reference`), herramienta o insumo (`not_deductible`), cantidad que no es mayor a 0 (`invalid_number`), unidad distinta a la del alimento (`unit_mismatch`), sin fila de stock (`missing_stock`), stock que no alcanza (`not_enough_stock`).
- Un alimento que aparece dos veces se suma antes de validar. Redondea y toca solo la cantidad y `updatedAt`, una escritura por fila, con candado.
- Devuelve `data.inventory` con las filas que cambiaron. Lo que quedó en 0 o en su mínimo lo calcula la app.

### Cocinar receta (pestañas viejas): `cookRecipe`

Se quita cuando ninguna pestaña abierta lo use (ver TODO). Probar `cookRecipe` recién después de tener:

- Una receta activa en `Recipes`.
- Sus filas en `RecipeItems`.
- Stock suficiente en `Inventory`.

Body esperado:

```json
{
  "action": "cookRecipe",
  "payload": {
    "recipeId": "tortilla",
    "consumptionOverrides": [
      {
        "itemId": "bell_pepper",
        "quantity": 0.5
      }
    ]
  }
}
```

Esperado:

- Valida antes de escribir.
- Si falta stock requerido, no descuenta nada.
- Si hay unidades incompatibles, no descuenta nada.
- Si una receta tiene un grupo alternativo `one_of` con varias opciones disponibles, el payload debe elegir una con `consumptionOverrides`.
- Si un grupo alternativo `one_of` tiene una sola opción disponible, puede descontar esa opción automáticamente.
- Si todo está bien, descuenta ingredientes/preps correspondientes.
- Los opcionales consumibles se descuentan si están disponibles y se usan.
- No descuenta items con `Items.base=true`, filas con `RecipeItems.requirement=base`, tools ni supplies automáticamente en el MVP.
- En items con `Items.base=true`, `RecipeItems.quantity` se usa para disponibilidad visual, no como consumo a descontar.

## Actions disponibles

GET:

- `getBootstrap`: todo lo que lee la app, en un pedido.
- `migrateSchema`
- Para las pestañas abiertas antes del Sprint 3, hasta quitarlas (ver TODO): `getItems`, `getInventory`, `getItemPrices`, `getRecipes`, `getRecipeItems`, `getAvailableRecipes`, `getShoppingListCandidates`.

POST (con `key` en el cuerpo cuando `WRITE_KEY` tiene valor):

- `updateInventoryItem`
- `updateItem`
- `consumeInventory`
- `addItem`
- `upsertItemPrice`
- `addRecipe`
- `addRecipeItem`
- `cookRecipe`: solo para las pestañas viejas, hasta quitarlo.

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
- Un guardado sin la clave correcta responde `ok: false`, `data: null` y un error `unauthorized`; con la planilla ocupada por otro guardado, `busy`.

## Schema MVP

### Items

```txt
id, name, kind, cat, unit, img, market, storage, diet, taste, base, low, notes, active
```

### Inventory

```txt
itemId, quantity, dueDate, notes, updatedAt, active
```

`Inventory` ya no guarda `unit` ni `storage`: esos defaults se leen desde `Items.unit` y `Items.storage`. Si la planilla todavía tiene columnas viejas `unit`/`storage`, Apps Script las preserva como columnas extra, pero no las usa.

### ItemPrices

```txt
itemId, market, price, currency, quantity, unit, updatedAt, notes, active
```

### Recipes

```txt
id, name, description, servings, time, difficulty, meal, occasion, instructions, img, notes, active
```

`meal` acepta lista comma-separated, por ejemplo `breakfast, snack`. `occasion` queda como texto simple en el MVP.

### RecipeItems

```txt
recipeId, itemId, quantity, unit, requirement, groupId, groupRule, notes
```

`groupId` y `groupRule` son opcionales. Para alternativas locales dentro de una receta, usar el mismo `groupId` en varias filas y `groupRule=one_of`.

## Notas de seguridad y mantenimiento

- No versionar IDs reales, tokens ni URLs privadas.
- No pegar contenido real de `.env` en issues, docs o commits.
- Si alguna vez cambia la URL `/exec`, actualizar `VITE_APPS_SCRIPT_URL` en `.env` y en Vercel.
- La clave para guardar vive en las propiedades del script (`WRITE_KEY`) y en cada dispositivo (Ajustes). No va en el código, en `.env`, en Vercel ni en docs.
