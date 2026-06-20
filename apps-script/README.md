# Apps Script

Fuente versionada del Google Apps Script web app de Volko's Food.

Este proyecto usa deploy manual por ahora: el repo guarda `apps-script/Code.gs`, pero Ángela copia su contenido al editor remoto de Apps Script y despliega una nueva versión.

## Antes de desplegar

- No pegar el `SPREADSHEET_ID` real en el repo.
- Mantener en el repo el placeholder:

```js
const SPREADSHEET_ID = 'PASTE_SPREADSHEET_ID_HERE';
```

- En Apps Script remoto, reemplazar ese placeholder por el ID real de la planilla.
- Mantener `DEBUG_MODE = false` salvo prueba manual puntual.
- Confirmar que la planilla tenga o pueda crear estas tabs MVP:
  - `Items`
  - `Inventory`
  - `ItemPrices`
  - `Recipes`
  - `RecipeItems`

## Deploy manual

1. Abrir el proyecto remoto de Google Apps Script vinculado a Volko's Food.
2. Abrir el archivo remoto `Code.gs`.
3. Copiar el contenido local de `apps-script/Code.gs`.
4. Pegar ese contenido en el `Code.gs` remoto.
5. En el remoto, reemplazar solo:

```js
const SPREADSHEET_ID = 'PASTE_SPREADSHEET_ID_HERE';
```

por el valor real de la planilla.

6. Guardar el script remoto.
7. Ir a `Deploy` > `Manage deployments`.
8. Editar el deployment web app existente o crear uno nuevo si todavía no existe.
9. Elegir `Version` > `New version`.
10. Deployar.
11. Copiar la URL `/exec` del web app.
12. Si la URL `/exec` cambió, actualizar `VITE_APPS_SCRIPT_URL` en `.env` local.

## Configuración esperada del web app

Usar la configuración habitual para una API personal:

- Execute as: `Me`.
- Who has access: según el nivel de acceso que funcione con el frontend personal.

Si el frontend devuelve errores de permisos, revisar primero el acceso del deployment y que se esté usando la URL `/exec`, no `/dev`.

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
- `clasp` queda post-MVP.
- `PropertiesService` queda post-MVP.
- Si se crea un deployment nuevo y cambia la URL `/exec`, actualizar `VITE_APPS_SCRIPT_URL`.
- Si el script crece mucho, recién ahí evaluar separar archivos o adoptar `clasp`.
