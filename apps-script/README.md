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

## Configuración (una vez por máquina)

- **Login:** `npx @google/clasp login` con la cuenta dueña de la planilla. Las credenciales quedan en `~/.clasprc.json`, fuera del repo.
- **Proyecto:** `apps-script/.clasp.json`, ignorado por git, guarda el id del script: `{ "scriptId": "<id>", "rootDir": ".", "scriptExtensions": [".gs"] }`.
- **Qué se sube:** `.claspignore` deja pasar solo los `.gs` y `appsscript.json`; `npx @google/clasp status` lista qué se subiría.
- **Planilla:** su id no está en el código. Vive en Apps Script → Configuración del proyecto → Propiedades del script, con el nombre `SPREADSHEET_ID`. Sin esa propiedad, cada pedido responde `missing_spreadsheet_id`.
- **Clave (opcional):** la propiedad del script `WRITE_KEY`. Sin valor, cualquiera con la URL puede leer y guardar. Con valor (desde la versión 16), un pedido que no trae la misma clave responde `unauthorized` antes de abrir la planilla: «Falta la clave para entrar.» al leer, «Falta la clave para guardar: cargala en Ajustes.» al guardar. La app la manda en la dirección al leer (`&key=`) y en el cuerpo al guardar; un dispositivo sin la clave ve una puerta hasta escribirla. Para activarla sin dejar a nadie afuera: primero escribirla en la app, en Ajustes → Clave, en cada dispositivo; después crear `WRITE_KEY` con el mismo valor en Configuración del proyecto → Propiedades del script. Para desactivarla, borrar la propiedad. No va en el código, ni en `.env`, ni en Vercel; para publicar, va en `.env.release`.
- **Windows:** correr clasp desde una ruta con la unidad en mayúscula (`C:/Users/...`). Con `c:`, clasp confunde la carpeta con un enlace y se niega a subir.

Mantener `DEBUG_MODE = false` salvo una prueba manual puntual.

## Publicar

Con `npm run backend:release` (`scripts/release-backend.mjs`), desde la raíz del repo. No imprime ids ni URLs: el de la app sale de `VITE_APPS_SCRIPT_URL` en `.env`, y el de la implementación temporal queda en `apps-script/.test-deployment`, ignorado por git. Arreglos, reestructura y cambios de API van en versiones separadas.

0. `npm test`: los tests corren el backend en Node contra una planilla en memoria (`tests/backend/`). Prueban la lógica del script, no el runtime de Google.
1. `npm run backend:release -- backup`.
2. `npm run backend:release -- push`: reemplaza los archivos del proyecto remoto; la app todavía no cambia. Falla si clasp saltea la subida, que es lo que hace sin avisar cuando `appsscript.json` difiere del remoto (también por el fin de línea) y no puede preguntar. Si el del repo es el correcto: `push --force`.
3. `npm run backend:release -- version "descripción"`: crea una versión inmutable y dice su número.
4. `npm run backend:release -- test-deploy <n>`: una implementación temporal en esa versión, con otra URL y la misma planilla. Primero corre `migrateSchema`, que agrega al final las columnas o pestañas que la versión lee y todavía no están (una versión no encuentra filas si le falta una columna; la que usa la app lee las suyas por nombre, así que las nuevas no la molestan). Después, la lectura de la app (`getBootstrap`): con la clave tiene que leer, y sin ella, rechazarse. Para mover una temporal que ya existe: `test-redeploy <n>`; `migrate [test|live]` corre solo `migrateSchema`.
5. `npm run backend:release -- write-check` y `date-check`: una llamada a cada acción de escritura sobre filas `zz_` (dos son rechazos a propósito), y volver a guardar una fila con vencimiento, que tiene que seguir siendo fecha. El candado solo corre en las escrituras: una prueba de solo lecturas no lo ejercita. La clave (la propiedad `WRITE_KEY`) sale de `BACKEND_WRITE_KEY`, en la terminal o en `.env.release`, ignorado por git: el script la manda y nunca la muestra.
6. `npm run backend:release -- backup` y `diff`: solo pueden aparecer las filas `zz_`, el `updatedAt` de la fila con vencimiento y, si la versión suma columnas, una línea `headers:` por pestaña.
7. `npm run backend:release -- cleanup`, otro `backup` y `diff <backup del paso 1> <el último>`: solo queda ese `updatedAt`.
8. `npm run backend:release -- promote <n> "descripción"`: la app pasa a esa versión, juzgado por la respuesta del comando y no por el listado, que tarda en actualizarse; después lee en vivo. La URL `/exec` no cambia, así que ni `.env` ni Vercel se tocan.
9. `npm run backend:release -- undeploy-test`.

Volver atrás: `npm run backend:release -- promote <versión anterior> "volver a …"`. La app publicada necesita la 14 o una más nueva (`getBootstrap`, `consumeInventory`): volver más atrás obliga a volver atrás también el frontend en Vercel. Volver de la 16 a la 15 no rompe nada: la lectura vuelve a quedar abierta. Volver de la 17 a la 16, antes de migrar las medidas, tampoco: las columnas nuevas quedan y la 16 no las lee. Después de migrarlas, la 16 y la app de antes leerían 1200 g de fideos como 1200 paquetes: primero se aplica el rollback de la migración (`npm run sheets -- patch .sheets-backups/<fecha>-measures-rollback.json`, que devuelve cada celda que cambió, unidades y cantidades incluidas), después `promote 16` y el frontend anterior. Ese rollback tiene las cantidades del 19/11: es exacto hasta el primer cambio de stock; después pisaría lo nuevo, así que hay que revisar las cantidades a mano. `npx @google/clasp list-deployments` y `npx @google/clasp list-versions` listan lo que hay. Nunca `clasp deploy` para la app: crea otra URL.

La versión 12 quedó igual a la 11: clasp salteó la subida sin avisar (los archivos exportados tenían fin de línea de Windows) y la versión se creó igual. Nunca se publicó. Desde entonces `push` falla en ese caso y `.gitattributes` deja esta carpeta en LF. La 13 es la separación en archivos, la 14 suma `getBootstrap`, `consumeInventory` y la clave, la 15 quita lo que la app ya no usa (las lecturas por pestaña, `getAvailableRecipes`, `getShoppingListCandidates` y `cookRecipe`), la 16 pide la clave también para leer y la 17 suma cómo se lleva cada alimento (`track`, `container`, `content`) y el estado del stock (`state`), sin cambiar nada de lo anterior.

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

- Valida todo antes de escribir y, con un error, no descuenta nada: lista vacía (`missing_required_field`), alimento inexistente o archivado (`broken_reference`), herramienta, insumo o algo que va por estado (`not_deductible`), cantidad que no es mayor a 0 (`invalid_number`), unidad distinta a la del alimento (`unit_mismatch`), sin fila de stock (`missing_stock`), stock que no alcanza (`not_enough_stock`).
- Un alimento que aparece dos veces se suma antes de validar. Redondea y toca solo la cantidad y `updatedAt`, una escritura por fila, con candado.
- Devuelve `data.inventory` con las filas que cambiaron. Lo que quedó en 0 o en su mínimo lo calcula la app.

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
- Un pedido sin la clave correcta responde `ok: false`, `data: null` y un error `unauthorized`; un guardado con la planilla ocupada por otro, `busy`.

## Schema MVP

### Items

```txt
id, name, kind, cat, unit, img, market, storage, diet, taste, base, low, notes, active, track, container, content
```

`track` dice cómo se lleva (`docs/MEDIDAS.md`): `count` (cuántos hay, en `unit`), `measure` (cuánto hay, guardado en su medida: `unit` es `g`, `ml`, `portion` o `clove`, y la app lo muestra en envases de `content` cada uno) o `state` (solo si hay: lo dice `Inventory.state`). Vacío es `count`. `container` es el envase de lo que se mide, o el frasco de lo que va por estado. `addItem` y `updateItem` rechazan `measure` sin `content` mayor a 0; leyendo, un valor raro no esconde el alimento: se cuenta, con un aviso. `base` ya no se usa.

### Inventory

```txt
itemId, quantity, dueDate, notes, updatedAt, active, state
```

`state` es `ok`, `low` u `out` (hay, queda poco, no hay) para lo que va por estado, y vacío para lo demás. Lo que se mide guarda `quantity` en su medida: 1200 g de fideos, no 2,4 paquetes.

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
- La clave vive en tres lugares: las propiedades del script (`WRITE_KEY`), cada dispositivo (Ajustes) y, para publicar, `.env.release`. Si cambia, se cambia en los tres. No va en el código, en `.env`, en Vercel ni en docs.
