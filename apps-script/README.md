# Apps Script

Fuente versionada del Google Apps Script web app de Volko's Food. Los `.gs` de esta carpeta y `appsscript.json` se suben y se publican con [clasp](https://github.com/google/clasp) desde esta carpeta; no se copia nada a mano en el editor.

## Archivos

Un archivo por responsabilidad. Apps Script los carga en un solo ámbito global, así que el orden no importa: `Config.gs` solo tiene literales y los demás los leen dentro de funciones.

- `Config.gs`: nombres de pestañas, columnas y límites.
- `Router.gs`: `doGet`/`doPost`, qué acción corre y bajo qué candado.
- `Responses.gs`: la respuesta de siempre (`ok`, `data`, `errors`, `meta`) y cómo se pesan los errores.
- `Sheet.gs`: abrir la planilla, encabezados, leer y escribir filas.
- `Model.gs`: leer cada pestaña y validar las referencias.
- `Inventory.gs`, `Catalog.gs`, `Recipes.gs`: las acciones de escritura.
- `Availability.gs`: qué se puede cocinar, para versiones viejas de la app (ver TODO).
- `Values.gs`: leer y escribir valores de celdas, sin acceso a la planilla.

## Configuración (una vez por máquina)

- **Login:** `npx @google/clasp login` con la cuenta dueña de la planilla. Las credenciales quedan en `~/.clasprc.json`, fuera del repo.
- **Proyecto:** `apps-script/.clasp.json`, ignorado por git, guarda el id del script: `{ "scriptId": "<id>", "rootDir": ".", "scriptExtensions": [".gs"] }`.
- **Qué se sube:** `.claspignore` deja pasar solo los `.gs` y `appsscript.json`; `npx @google/clasp status` lista qué se subiría.
- **Planilla:** su id no está en el código. Vive en Apps Script → Configuración del proyecto → Propiedades del script, con el nombre `SPREADSHEET_ID`. Sin esa propiedad, cada pedido responde `missing_spreadsheet_id`.
- **Windows:** correr clasp desde una ruta con la unidad en mayúscula (`C:/Users/...`). Con `c:`, clasp confunde la carpeta con un enlace y se niega a subir.

Mantener `DEBUG_MODE = false` salvo una prueba manual puntual.

## Publicar

Desde `apps-script/`. El id de la implementación que usa la app es lo que va entre `/s/` y `/exec` en `VITE_APPS_SCRIPT_URL`: no escribirlo en docs ni commits.

0. `npm test`: los tests corren el backend en Node contra una planilla en memoria (`tests/backend/`). Prueban la lógica del script, no el runtime de Google.
1. `npx @google/clasp push`: reemplaza los archivos del proyecto remoto. La app todavía no cambia.
2. `npx @google/clasp version "descripción"`: crea una versión inmutable e imprime su número.
3. Probar antes de tocar la app: `npx @google/clasp deploy -V <versión> -d "temporal"` crea una implementación con otra URL que usa la misma planilla.
   - Backup con `npm run sheets -- backup`.
   - Las seis lecturas, y una llamada a cada acción de escritura sobre filas con id `zz_` (el candado solo corre en las escrituras: una prueba de solo lecturas no lo ejercita).
   - Otro backup y comparar: solo pueden cambiar las filas `zz_`; una fecha de vencimiento tiene que seguir siendo fecha.
   - Borrar las filas `zz_` con `npm run sheets -- delete … --force` y la implementación con `npx @google/clasp undeploy <id>`.
4. `npx @google/clasp redeploy <id de la app> -V <versión> -d "descripción" --json`: la app pasa a esa versión. Juzgar por la respuesta del comando, no por el listado, que tarda en actualizarse. La URL `/exec` no cambia, así que ni `.env` ni Vercel se tocan.
5. Verificar con `?action=getItems` y `?action=getRecipes` en la URL de la app.
6. Si la versión suma columnas o pestañas, abrir una vez `?action=migrateSchema`: las lecturas y los guardados ya no las crean solos.

Volver atrás: `npx @google/clasp redeploy <id de la app> -V <versión anterior>`. `npx @google/clasp deployments` y `npx @google/clasp versions` listan lo que hay; el listado puede tardar unos segundos en mostrar un cambio. No usar `deploy` para la app: crea otra URL.

## Configuración del web app

`appsscript.json` la fija: el script corre como quien lo publica (`USER_DEPLOYING`) y acepta pedidos sin login (`ANYONE_ANONYMOUS`). Cualquiera con la URL `/exec` puede leer y escribir la planilla, así que no hay que compartirla.

Si el frontend devuelve errores de permisos, revisar primero el acceso de la implementación y que se esté usando la URL `/exec`, no `/dev`.

## Pruebas manuales después del deploy

Reemplazar `WEB_APP_URL` por la URL `/exec`.

### Schema

Abrir:

```txt
WEB_APP_URL?action=migrateSchema
```

Esperado:

- `ok: true`.
- `data.createdTabs` lista tabs creadas si faltaban.
- `data.addedHeaders` lista headers agregados si faltaban.
- No debe borrar, renombrar ni reordenar datos existentes.

### Lecturas

Abrir:

```txt
WEB_APP_URL?action=getItems
WEB_APP_URL?action=getInventory
WEB_APP_URL?action=getItemPrices
WEB_APP_URL?action=getRecipes
WEB_APP_URL?action=getRecipeItems
WEB_APP_URL?action=getAvailableRecipes
WEB_APP_URL?action=getShoppingListCandidates
```

Esperado:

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

### Cocinar receta

Probar `cookRecipe` recién después de tener:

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

- `migrateSchema`
- `getItems`
- `getInventory`
- `getItemPrices`
- `getRecipes`
- `getRecipeItems`
- `getAvailableRecipes`
- `getShoppingListCandidates`

POST:

- `updateInventoryItem`
- `updateItem`
- `cookRecipe`
- `addItem`
- `upsertItemPrice`
- `addRecipe`
- `addRecipeItem`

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
- Si el script crece mucho, evaluar separarlo en varios archivos (`.claspignore` tiene que dejarlos pasar).
