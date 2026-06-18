# Project Context - Volko's Food

Este archivo es el handoff vivo de Volko's Food. Una conversación futura de Codex debería poder leer este documento junto con `docs/TODO.md` y entender el estado del proyecto sin depender del chat original.

## Qué es Volko's Food

Volko's Food es una app personal para Ángela Curzi. El problema principal es decidir "qué puedo comer hoy" con menos fricción, usando lo que Ángela ya tiene en casa y sus propias recetas.

El core loop esperado:

1. Ángela mantiene un inventario de items que tiene en casa.
2. Ángela mantiene sus recetas.
3. La app compara recetas contra inventario.
4. La app muestra qué puede cocinar ahora.
5. La app muestra recetas donde falta poco.
6. Al cocinar, la app facilita descontar cantidades usadas.
7. Los items bajos pasan a ser candidatos para lista de compras.

La prioridad no es hacer una app genérica de recetas ni un startup MVP. La prioridad es una herramienta personal, práctica, de bajo esfuerzo y divertida para una persona.

## Dirección técnica actual

- Base de datos inicial: Google Sheets.
- Backend/API: Google Apps Script.
- Frontend MVP confirmado: Vite + React + TypeScript.
- Configuración Vite futura: `base: './'`.
- Navegación MVP: interna simple, sin React Router al inicio.
- Diseño MVP: mobile-first con soporte desktop desde el inicio.
- Estado frontend futuro: un único store Zustand `src/store/useStore.ts` si aporta simplicidad; sin slices al inicio.
- UI/UX: Tailwind para flujos/estructura; CSS Modules para UI visual/final.
- AI: fuera del core MVP. Puede entrar después para cargar recetas, normalizar texto, parsear tickets, lenguaje natural o imágenes.

El frontend no debe escribir directamente en Google Sheets. Apps Script debe encargarse de lectura, escritura, parsing, validación, normalización y shape de respuesta.

## Estado del repo

La carpeta del proyecto está en:

`C:\Users\curzi\Volkova\Coding\Personal\volkos-food`

Estado al inicio documental:

- El proyecto está vacío o casi vacío.
- No era un repo git inicializado en esta carpeta al momento de la inspección inicial.
- `docs/` no existía antes de esta tarea.
- No hay app scaffolded.
- No hay dependencias instaladas.
- No hay UI.
- No hay Apps Script.
- No hay Google Sheet creada desde este repo.
- No hay seed real.

Archivos documentales creados:

- `docs/TODO.md`
- `docs/PROJECT_CONTEXT.md`
- `docs/POST_MVP.md`

Estado actual del workspace:

- Ya se hizo `git init` y hay remoto de GitHub configurado.
- Existe `.env` local con configuración del frontend, pero su contenido no debe leerse, exponerse ni documentarse.
- `.env` está ignorado por Git.
- Ya existe scaffold frontend Vite + React + TypeScript.
- Ya hay dependencias instaladas y `package-lock.json`.
- Tailwind CSS está configurado para estructura/flujo UX.
- `App` usa Tailwind para el placeholder inicial; CSS Modules queda reservado para UI visual/final.
- Ya existe cliente API frontend hacia Apps Script en `src/services/`.
- Ya existe `apps-script/Code.gs` MVP versionado en el repo.
- Ya existe `apps-script/README.md` con deploy manual.
- El deploy manual de Apps Script fue probado por Ángela.
- `?action=migrateSchema` fue ejecutado contra la planilla real y creó correctamente las tabs MVP con headers.
- No hay seed real cargado todavía.
- El frontend todavía no carga datos reales ni muestra inventario/recetas.

## Referencias inspeccionadas

### YPF frontend

Path pedido original: `genosha/ypf/web-client`.

El path literal no existía en los lugares intentados:

- `C:\Users\curzi\Volkova\Coding\Personal\volkos-food\genosha\ypf\web-client`
- `C:\Users\curzi\Volkova\Coding\genosha\ypf\web-client`
- `C:\Users\curzi\Volkova\Coding\Genosha\ypf\web-client`

Referencia encontrada y usada:

`C:\Users\curzi\Volkova\Coding\Genosha\YPF\ypf-con-web-client`

Hallazgos útiles:

- Vite + React + TypeScript.
- `base: './'`.
- Aliases simples: `@`, `@assets`, `@components`.
- Estructura con `app`, `components`, `services`, `store`, `store/slices`, `types`, `consts`, `hooks`, `styles`, `assets`.
- Zustand con slices cuando el dominio lo justifica.
- CSS Modules para componentes visuales.

Uso para Volko's Food:

- Tomar estructura frontend y separación por dominio como referencia.
- No copiar complejidad de cámara, detección, modelos, assets ni lógica de negocio.

### Mastercard planning

Referencia encontrada:

`C:\Users\curzi\Volkova\Coding\Genosha\Mastercard\msbc-web`

Hallazgos útiles:

- `TODO.md` largo, lineal y operativo.
- Decisiones activas al inicio.
- Fases/sprints con checkboxes.
- Contratos y documentación en `docs/`.
- Criterios de QA, riesgos, preguntas abiertas y cierre.
- Stack Vite + React + TypeScript, Zustand disponible, Tailwind disponible y CSS Modules en UI.

Uso para Volko's Food:

- Adoptar la disciplina del TODO sin hacerlo tan pesado como un proyecto laboral.
- Mantener planificación accionable, no una lista genérica de deseos.
- No copiar negocio ni reglas Mastercard.

### Armaduki

Referencia encontrada:

`C:\Users\curzi\Volkova\Coding\Personal\armaduki\armaduki`

Hallazgos útiles:

- Proyecto personal con Vite + React + TypeScript.
- Google Sheets + Apps Script como backend.
- `apps-script/Code.gs` versionado.
- `apps-script/README.md` con pasos de deploy.
- Acciones por query/body `action`.
- `doGet` y `doPost`.
- Constantes para sheet names y headers.
- `ensureSchema()` para crear tabs faltantes y agregar columnas sin borrar datos.
- Lectura por headers normalizados.
- Defaults seguros y backward compatibility.
- Store Zustand simple con fetch a Apps Script, parsing y sync optimista.

Uso para Volko's Food:

- Tomar como referencia principal para Google Sheets + Apps Script.
- Diseñar tabs y headers antes de implementar.
- Versionar el script localmente cuando empiece implementación.
- Mantener deploy notes claras.
- No copiar dominio fútbol ni datos.

## Modelo de datos decidido

La primera decisión fuerte es que el catálogo maestro se llama `Items`, no `Ingredients`.

Motivo: `Items` permite modelar ingredientes, herramientas, supplies y comida preparada/sobras. `Inventory` representa qué hay actualmente en casa.

```ts
type ItemKind = "ingredient" | "tool" | "supply" | "prep";
```

Definiciones:

- `ingredient`: comida o insumo comestible, incluyendo condimentos y componentes comprados listos.
- `tool`: objeto reutilizable que se usa y queda, como horno, sartén o minipimer.
- `supply`: material que se gasta pero no se come, como papel manteca, papel film o bolsas freezer.
- `prep`: comida preparada o semi-preparada, incluyendo sobras.

`base` no es un `ItemKind`. Es un boolean/rol de catálogo y también un `requirement` posible en una receta puntual. La regla final de disponibilidad de una receta se decide con `RecipeItems.requirement`.

## Sheets planificadas

MVP:

- `Items`
- `Inventory`
- `Recipes`
- `RecipeItems`

Post-MVP:

- `ShoppingList`
- `History`
- `Rules`
- `Settings`

### Items

Headers MVP:

`id`, `name`, `kind`, `cat`, `unit`, `img`, `market`, `storage`, `diet`, `taste`, `base`, `low`, `notes`, `active`

Decisiones:

- `Items` es el catálogo maestro.
- `id` es único y se usa para relaciones técnicas.
- `quantity` no pertenece a `Items`.
- `dueDate` no pertenece a `Items`.
- `few_left` no pertenece a `Items`; se calcula con `Inventory.quantity <= Items.low`.
- `low` es umbral de reposición, no cantidad actual.
- `base` vacío equivale a `false`.
- `active` vacío equivale a `true`.
- `low` vacío equivale a `0`.
- `img` acepta emoji, URL, nombre/ruta de asset local o vacío. Es visual y no bloquea parsing ni disponibilidad.
- Las validaciones bloqueantes son solo las que rompen la app: `id`, `name`, `kind`, `cat`, `unit`, `base`, `low` y `active`.

### Inventory

Headers MVP:

`itemId`, `quantity`, `unit`, `storage`, `dueDate`, `notes`, `updatedAt`, `active`

Decisiones:

- `Inventory` representa stock actual en casa.
- `Inventory.itemId` referencia exactamente `Items.id`.
- La UI puede buscar por nombre, pero la relación interna siempre se guarda por `id`.
- El MVP permite una sola fila activa por `itemId`.
- Si un item no tiene fila activa en `Inventory`, se considera sin stock para disponibilidad de recetas, pero no entra automáticamente a low stock ni compras.
- `quantity` representa cantidad disponible actual.
- `quantity=0` en una fila activa significa faltante/candidato de compra.
- `quantity` vacío, negativo, mal formateado o no numérico es error de datos en filas activas.
- Filas inactivas se ignoran.
- `unit` y `storage` pueden sobrescribir `Items.unit` y `Items.storage`; si están vacíos, se usan los defaults de `Items`.
- `dueDate` es opcional para el MVP.
- `updatedAt` puede completarlo Apps Script al escribir.
- Low stock se calcula como `Inventory.quantity <= Items.low`, solo sobre filas activas.
- Low stock cuenta como disponible si la cantidad alcanza para cocinar; solo genera `lowStockWarnings` y candidatos de compra/reposición.

### Recipes

Headers MVP:

`id`, `name`, `description`, `servings`, `time`, `difficulty`, `meal`, `occasion`, `instructions`, `img`, `notes`, `active`

Decisiones:

- `Recipes` es la ficha legible del plato.
- `Recipes` no guarda items ni cantidades directamente.
- La app reconstruye la receta completa con `Recipes` + `RecipeItems` + `Items`.
- No usar `tags` genérico en `Recipes` para el MVP.
- Usar `meal` y `occasion` para metadata propia de la receta.

### RecipeItems

Headers MVP:

`recipeId`, `itemId`, `quantity`, `unit`, `requirement`, `notes`

Decisiones:

- `RecipeItems` es la tabla técnica que conecta recetas con items.
- `RecipeItems.recipeId` referencia exactamente `Recipes.id`.
- `RecipeItems.itemId` referencia exactamente `Items.id`.
- No hay matching por nombre para relaciones técnicas.
- No duplicar `recipeName`, `itemName`, `kind`, `cat` ni datos derivados.
- `requirement` acepta `required`, `optional` o `base`.
- `requirement` vacío equivale a `required`.
- Un `requirement` inválido es error de datos.
- `RecipeItems.requirement` tiene prioridad sobre `Items.base` para una receta puntual.
- `Items.base=true` es marca/default de catálogo; la disponibilidad de una receta se decide por `RecipeItems.requirement`.

## Lógica MVP decidida

### Estados de disponibilidad

- `available`: todos los requeridos y base están disponibles; opcionales pueden faltar.
- `missing_base_only`: falta exactamente 1 item `base` y no falta ningún `required`; no entra en "qué puedo cocinar" estricto, pero puede aparecer en "me falta poco".
- `missing_optional_only`: faltan solo opcionales; se puede cocinar con nota.
- `missing_few`: falta exactamente 1 item `required`; mostrar "te falta X".
- `blocked`: faltan 2 o más items `required`/`base`, o falta una herramienta requerida.
- `unavailable`: receta inactiva, sin items, con referencias rotas o datos inválidos.

Cada resultado de disponibilidad debe tener estado principal y detalles separados:

- `availabilityState`
- `missingRequiredItems`
- `missingOptionalItems`
- `missingBaseItems`
- `missingTools`
- `supplyWarnings`
- `lowStockWarnings`
- `dataErrors`

### Qué Puedo Cocinar

"Qué puedo cocinar" es un pool estricto de recetas disponibles ahora:

- Solo entran recetas activas.
- Deben estar disponibles todos los ingredientes/preps `required`.
- Deben estar disponibles los items `base`.
- Deben estar disponibles los tools `required`.
- Los `optional` pueden faltar.
- Supplies faltantes no bloquean en MVP, pero generan warning/candidato de compra.
- Low stock no bloquea si la cantidad alcanza.
- `quantity=0`, item sin fila activa o cantidad insuficiente cuentan como faltante.

El botón random debe elegir desde este mismo pool estricto. Puede filtrar o priorizar por horario/`meal` y por "ganas" usando campos como `time`, `difficulty` y `occasion`. La UI exacta queda para más adelante.

### Me Falta Poco

"Me falta poco" muestra recetas activas que no entran en "qué puedo cocinar", pero se arreglan con 1 solo faltante directo:

- El faltante puede ser 1 item `required` o `base` de tipo `ingredient`/`prep`.
- Si falta exactamente 1 `required`, el estado principal es `missing_few`.
- Si falta exactamente 1 `base` y no falta ningún `required`, el estado puede seguir siendo `missing_base_only`.
- Los `optional` faltantes no cuentan.
- Los supplies faltantes no cuentan.
- Si falta un tool `required`, no entra; queda `blocked`.
- Si faltan 2 o más items `required`/`base`, queda `blocked`.

### Faltantes Bloqueantes

Una receta queda `blocked` cuando no entra en "qué puedo cocinar" ni en "me falta poco" por faltantes reales:

- 2 o más faltantes `required`/`base` de tipo `ingredient` o `prep`.
- Cualquier tool `required` faltante.

No son `blocked`, sino `unavailable`:

- Receta inactiva.
- Receta sin items.
- Referencias rotas.
- Cantidades inválidas.
- Datos inválidos.

### Base Y Optional

- `base` y `optional` se definen principalmente en `RecipeItems.requirement`.
- `base` cuenta para disponibilidad estricta.
- Si falta 1 solo `base`, puede ir a `missing_base_only` y aparecer en "me falta poco".
- Si falta `base` + falta `required`, o faltan 2 o más `base`, queda `blocked`.
- `optional` nunca bloquea disponibilidad en el MVP.
- Si solo faltan opcionales, la receta sigue cocinable con estado/nota `missing_optional_only`.
- Opcionales faltantes no cuentan para "me falta poco" ni para `blocked`.

### Tools Y Supplies

Tools:

- `tool` representa utensilio, electrodoméstico u objeto reutilizable.
- Si un `tool` es `required` y falta/no está disponible, la receta queda `blocked`.
- Si un `tool` es `optional` y falta, no bloquea; solo genera nota/warning.
- Para tools, usar `required` u `optional`; `base` no aporta en el MVP.
- Tools no se consumen ni descuentan al cocinar.
- `Inventory.quantity` para tools puede ser binario numérico: `1` tengo / `0` no tengo.
- Si un tool no tiene fila activa en `Inventory`, cuenta como tool faltante.

Supplies:

- `supply` representa material que puede gastarse pero no es comida.
- En el MVP, un `supply` faltante no bloquea aunque esté como `required`.
- Si falta/no alcanza un `supply` `required` o `base`, genera `supplyWarnings` y candidato de compra.
- Si falta un `supply` `optional`, genera nota/warning opcional.
- Supplies faltantes no cuentan para "qué puedo cocinar", "me falta poco" ni `blocked`.
- Supplies no se descuentan automáticamente al cocinar en MVP.

### Low Stock

- Low stock cuenta como disponible si la cantidad alcanza para cocinar.
- Si `Inventory.quantity <= Items.low`, agregar el item a `lowStockWarnings`.
- Low stock no saca una receta de "qué puedo cocinar".
- Low stock no manda una receta a "me falta poco" ni a `blocked`.
- Low stock puede alimentar candidatos de compra/reposición.

### Cooking Flow

- `cookRecipe` descuenta ingredientes/preps requeridos cuando corresponda.
- `cookRecipe` no descuenta automáticamente items con `RecipeItems.requirement=base`.
- Si un item debe descontarse de forma real en una receta, marcarlo como `required`, no como `base`.
- Tools no se descuentan.
- Supplies no se descuentan automáticamente en MVP.
- Opcionales faltantes no se descuentan.

### Limitaciones Del MVP

- Matching exacto por `itemId`.
- Sin aliases ni sustituciones automáticas.
- Sin grupos alternativos tipo "crema o leche, alcanza con una".
- Sin conversión avanzada de unidades.
- Para comparar cantidades, `RecipeItems.unit` debe coincidir con la unidad efectiva de inventario.
- Si `RecipeItems.unit` está vacío, se usa `Items.unit`.
- Si `Inventory.unit` está vacío, se usa `Items.unit`.
- Si las unidades efectivas no coinciden, no se intenta adivinar; se reporta warning/error y la receta no entra en disponibilidad estricta.
- El seed inicial debe usar unidades consistentes.

## API Apps Script futura

Solo planificada, sin implementar todavía:

- `migrateSchema` como acción manual/de mantenimiento.
- `getItems`
- `getInventory`
- `getRecipes`
- `getRecipeItems`
- `getAvailableRecipes`
- `updateInventoryItem`
- `cookRecipe`
- `addItem`
- `addRecipe`
- `addRecipeItem`
- `getShoppingListCandidates`

Patrón técnico decidido para el MVP:

- Tomar Armaduki como referencia operativa, no como copia literal.
- Crear `apps-script/Code.gs` recién cuando empiece la implementación real.
- Crear `apps-script/README.md` con pasos de deploy manual cuando exista el script.
- Mantener un solo `Code.gs` en el MVP.
- Ordenar `Code.gs` por bloques: config/schema, output/errors, sheet helpers, parsers, validators, readers, availability logic, writes y router.
- No crear clases ni repositorios formales al inicio; reorganizar solo si hay duplicación, funciones de 80-100 líneas o lógica difícil de seguir.
- No usar `clasp` en el MVP; queda post-MVP.
- No usar `PropertiesService` en el MVP; queda post-MVP.

Constantes futuras de tabs:

```js
const ITEMS_SHEET_NAME = 'Items';
const INVENTORY_SHEET_NAME = 'Inventory';
const RECIPES_SHEET_NAME = 'Recipes';
const RECIPE_ITEMS_SHEET_NAME = 'RecipeItems';
```

Constantes futuras de headers:

- `ITEMS_HEADERS`: `id`, `name`, `kind`, `cat`, `unit`, `img`, `market`, `storage`, `diet`, `taste`, `base`, `low`, `notes`, `active`.
- `INVENTORY_HEADERS`: `itemId`, `quantity`, `unit`, `storage`, `dueDate`, `notes`, `updatedAt`, `active`.
- `RECIPES_HEADERS`: `id`, `name`, `description`, `servings`, `time`, `difficulty`, `meal`, `occasion`, `instructions`, `img`, `notes`, `active`.
- `RECIPE_ITEMS_HEADERS`: `recipeId`, `itemId`, `quantity`, `unit`, `requirement`, `notes`.

`ensureSchema()`:

- Crea solo tabs MVP faltantes: `Items`, `Inventory`, `Recipes`, `RecipeItems`.
- No crea `ShoppingList`, `History`, `Rules` ni `Settings`.
- Agrega headers MVP faltantes al final.
- No borra datos.
- No borra columnas manuales extra.
- No reordena columnas.
- No renombra headers existentes.
- Reporta headers duplicados/ambiguos como error de schema.

Lectura por headers:

- Apps Script debe leer por `headerMap`, no por índices fijos.
- Normalización de headers: `trim`, minúsculas y sin espacios.
- `itemId`, `ItemId`, `item id` y ` itemId ` se consideran el mismo header lógico.
- Si dos headers normalizan igual, es error de schema.
- No hay aliases/traducciones semánticas de headers; `producto` no equivale a `itemId`.

Parsing:

- Convierte filas crudas en datos normalizados por tab.
- Ignora filas totalmente vacías.
- Aplica defaults seguros: `active=true`, `Items.base=false`, `Items.low=0`, `RecipeItems.requirement=required`.
- No calcula disponibilidad ni mezcla UI.
- Devuelve filas normalizadas, errores y metadata por tab.

Validaciones:

- Corren después del parsing.
- Cubren schema, campos requeridos, enums, duplicados, referencias entre tabs y unidades efectivas.
- Separan errores bloqueantes de warnings.
- Usan filas válidas cuando hay errores localizados en otras filas.
- No hacen conversión avanzada de unidades.

Endpoints:

- Un solo web app endpoint de Apps Script.
- `doGet(e)` usa `action` por query param para lecturas y `migrateSchema`.
- `doPost(e)` usa JSON con `action` y `payload` para escrituras.
- Acción desconocida devuelve `unknown_action`.
- No usar URLs REST separadas tipo `/items`.

Shape de respuesta:

```js
{
  ok: true,
  data: {},
  errors: [],
  meta: {},
}
```

Regla de `ok`:

- `ok=false` solo cuando la acción no puede cumplir su objetivo.
- Si hay datos útiles con errores/warnings localizados, devolver `ok=true` y reportarlos en `errors`.

Errores:

- Apps Script siempre debe responder JSON.
- Cada acción va envuelta en `try/catch`.
- Códigos controlados esperados: `unknown_action`, `invalid_json`, `missing_action`, `missing_required_header`, `invalid_boolean`, `invalid_number`, `missing_required_field`, `duplicate_id`, `broken_reference`, `unit_mismatch`.
- Errores inesperados devuelven `internal_error` con mensaje genérico.
- No exponer detalles sensibles por defecto.
- Escrituras validan antes de escribir; si falla validación, no escriben.
- `cookRecipe` no debe hacer descuentos parciales si falta stock requerido o hay unidades incompatibles.

Config:

- `SPREADSHEET_ID` queda como placeholder en `Code.gs`; el valor real se reemplaza solo en Apps Script remoto, igual que en Armaduki.
- Placeholder sugerido: `const SPREADSHEET_ID = 'PASTE_SPREADSHEET_ID_HERE';`.
- `DEBUG_MODE=false` por defecto.
- `.env` existe localmente para frontend futuro, pero no se lee ni se documenta su contenido real.
- `VITE_APPS_SCRIPT_URL` se completa recién cuando exista web app `/exec`.
- Link publicado de la Sheet como referencia de datos/config futura: `https://docs.google.com/spreadsheets/d/e/2PACX-1vTdagc5dO9GtjCzNxVwO_m0ONQUCUutknBO2eIWTA1y8PfQWq0U9Sue-67vZqipV5pENJitt9VyziMU/pubhtml`.
- Ese link publicado no reemplaza el `SPREADSHEET_ID` interno de Apps Script.

Deploy manual:

- Ángela copia `apps-script/Code.gs` al Apps Script remoto.
- Mantener el `SPREADSHEET_ID` real solo en Apps Script remoto.
- Crear una nueva versión del deployment.
- Seguir usando la misma URL `/exec` si no cambia.
- Probar manualmente `migrateSchema`, `getItems`, `getInventory`, `getRecipes`, `getRecipeItems` y `getAvailableRecipes`.
- Probar `updateInventoryItem` por `POST` antes de probar `cookRecipe`.
- Confirmar que todas las respuestas devuelvan `{ ok, data, errors, meta }`.
- Si cambia la URL `/exec`, actualizar `VITE_APPS_SCRIPT_URL` en `.env`.
- No hacer deploy automático ni usar `clasp` en el MVP.

## Frontend MVP decidido

El frontend sigue sin implementarse. Estas son decisiones para cuando Ángela pida scaffold o implementación.

Referencias:

- Armaduki se usa como base de scaffold/deploy porque es un proyecto personal Vite que ya funciona en Vercel y convive con Apps Script.
- Mastercard se usa como referencia principal de simplicidad y control: estructura clara, store entendible y pocas capas innecesarias.
- YPF se usa solo como referencia menor para convenciones útiles, como `base: './'`, aliases simples y separación de carpetas.
- No copiar la abstracción fuerte de YPF ni el store agent-driven de Armaduki.

Stack:

- Vite + React + TypeScript.
- `base: './'` obligatorio en `vite.config.ts`.
- Sin Next.js.
- Sin React Router al inicio.
- Mobile-first, pero compatible con desktop desde el MVP.

Aliases iniciales:

- `@` para `src`.
- `@components` para `src/components`.
- `@assets` solo si hay assets propios.
- No crear aliases para todo al inicio.

Navegación/pantallas MVP:

- Navegación interna con `currentView` y `selectedRecipeId`.
- Vistas: `home`, `available`, `almost`, `inventory`, `recipeDetail`, `cookRecipe`, `shoppingCandidates`.
- Pantallas sugeridas: `HomeScreen`, `AvailableRecipesScreen`, `AlmostRecipesScreen`, `InventoryScreen`, `RecipeDetailScreen`, `CookRecipeScreen`, `ShoppingCandidatesScreen`.
- React Router queda post-MVP.

Tipos y constantes:

- Crear `src/types/` y `src/consts/` antes de componentes/pantallas.
- Centralizar tipos compartidos en `src/types/`.
- Centralizar constantes compartidas en `src/consts/`.
- Agrupar por dominio: API, items, inventory, recipes, availability y navigation.
- Usar comentarios breves cuando aclaren reglas reales.
- Evitar tipos sueltos en componentes, stores o services salvo justificación muy puntual.

Services/API:

- `src/services/` es la frontera con Apps Script.
- `appsScriptClient.ts` maneja transporte, URL, JSON, errores de red y shape `ApiResponse<T>`.
- `foodApi.ts` expone funciones de dominio como `getItems`, `getInventory`, `getRecipes`, `getRecipeItems`, `getAvailableRecipes`, `updateInventoryItem` y `cookRecipe`.
- Store y componentes no hacen `fetch` directo.
- El frontend no debe parsear Sheets crudo; consume datos normalizados por Apps Script.

Store:

- Usar un solo store Zustand: `src/store/useStore.ts`.
- No usar slices en el MVP.
- El store llama a `foodApi`.
- El store maneja estado de app, navegación simple, datos normalizados y acciones de carga/escritura.
- Evaluar slices solo si el store crece demasiado, mezcla dominios de forma difícil de seguir o supera aproximadamente 200 líneas.

Loading/error/empty states:

- Separar estado vacío de error.
- Estados mínimos: `isLoading`, `isSaving`, `error`, `dataIssues` y `lastUpdatedAt`.
- Empty state no es error: sin items, sin inventario, sin recetas, sin recetas disponibles o sin "me falta poco" son estados válidos.
- Error bloqueante: API caída, respuesta inválida, tab obligatoria faltante o header obligatorio faltante.
- `dataIssues` muestra problemas localizados de datos como advertencias cuando todavía hay datos útiles.
- Si una escritura falla, conservar el estado visible anterior y permitir reintentar.

Estilos:

- Tailwind se usa para estructura, flujo, layout base, pantallas funcionales y prototipos UX.
- CSS Modules se usa para UI visual/final, componentes definitivos, estados interactivos y detalles de estilo.
- Si una pantalla nace como flujo UX con Tailwind, puede pasar a CSS Modules cuando se trabaje el acabado visual.
- Evitar un sistema visual grande antes de necesitarlo.

## Plan de seed

No hay seed real creado. El seed futuro debe ser chico, consistente en unidades y útil para probar el MVP.

Items iniciales sugeridos:

- Huevo.
- Cebolla.
- Atún en lata.
- Tapa de tarta.
- Sal.
- Orégano.
- Aceite.
- Horno.
- Minipimer.
- Sartén.
- Papel manteca.
- Bolsa freezer.
- Arroz cocido.

Recetas de prueba sugeridas:

- Empanadas de atún.
- Tortilla.
- Tarta de verduras.
- Arroz salteado.
- Sopa crema.
- Guiso simple.

## Preguntas abiertas

- Cómo modelar alternativas tipo "crema o leche", donde hay varios items posibles pero alcanza con uno.
- Si la lógica de disponibilidad vivirá en Apps Script, frontend o una combinación con tipos compartidos.
- Si se guardará historial desde MVP o quedará post-MVP.

## Restricciones importantes

- No crear seed files todavía.
- No crear `TODO.md` en la raíz.
- No correr build/lint salvo antes de commit + push.
- No hacer QA visual automatizado ni navegador salvo pedido explícito.
- No exponer contenido real de `.env`.
- No versionar `SPREADSHEET_ID` real.
- No usar `clasp` ni deploy automático en el MVP.
- No avanzar con seed real ni carga masiva de datos sin pedido explícito de Ángela.
- `docs/PROJECT_CONTEXT.md` no se actualiza automáticamente; solo se actualiza cuando Ángela lo pide explícitamente.
- Mientras no se actualice Project Context, las decisiones nuevas se acumulan en `docs/TODO.md`, sección "Pendiente de volcar a PROJECT_CONTEXT.md".

## Estado actual

Documentación inicial creada y complementada con las decisiones conversadas hasta el 18 de junio de 2026. El proyecto ya tiene scaffold frontend y Apps Script MVP, pero todavía no tiene seed real ni UI conectada a datos.

Estado activo:

- Paso 0 completo.
- Paso 1 con decisiones base cerradas.
- Paso 2, Paso 3, Paso 4, Paso 5 y Paso 6 documentados con decisiones principales.
- Paso 7, plan de Apps Script, cerrado a nivel documental.
- Paso 8, plan de frontend, cerrado a nivel documental.
- Paso 9 en progreso.
- Scaffold frontend mínimo completo.
- Tipos de dominio completos para el MVP.
- Cliente API frontend creado.
- `apps-script/Code.gs` MVP creado.
- `apps-script/README.md` creado.
- `migrateSchema` probado contra la planilla real.

La planilla real ya tiene las tabs `Items`, `Inventory`, `Recipes` y `RecipeItems` con headers MVP. Todavía no hay seed real ni conexión visible del frontend a datos.

## Últimas acciones realizadas

- Se confirmó navegación interna simple para el MVP; React Router queda post-MVP.
- Se confirmó mobile-first con soporte desktop.
- Se definieron validaciones de `Items`.
- Se definió que `img` acepta emoji, URL, asset local o vacío.
- Se definió `Inventory` como stock actual en casa.
- Se definieron relaciones estrictas por `id`.
- Se definieron `Recipes` y `RecipeItems`.
- Se cerró la lógica de disponibilidad MVP.
- Se cerraron reglas de "qué puedo cocinar", "me falta poco", `blocked`, `unavailable`, `base`, `optional`, tools, supplies, low stock y cooking flow.
- Se dejó explícito que no hay sustituciones ni conversión avanzada de unidades en el MVP.
- Se creó `docs/POST_MVP.md` para separar ideas posteriores al MVP.
- Se cerró el contrato documental de Google Sheets: tabs MVP, headers, edición manual, seed manual futuro, referencias, parsing de listas/booleans/numbers y filas mal formadas.
- Se cerró el contrato documental de Apps Script: `Code.gs` versionado futuro, estructura de un solo archivo, constantes, `ensureSchema()`, lectura por headers, endpoints por `action`, parsing, validaciones, shape de respuestas, manejo de errores, config mínima y deploy manual.
- Se dejó `clasp` y `PropertiesService` como post-MVP/opcionales.
- Se registró que existe `.env` local para frontend futuro, sin leer ni documentar su contenido.
- Se cerró el plan frontend MVP: Vite + React + TypeScript, `base: './'`, aliases simples, navegación interna sin React Router, tipos/constantes centralizados, services como frontera con Apps Script, un único store Zustand `useStore.ts`, estados loading/error/empty separados, Tailwind para estructura/flujo y CSS Modules para UI visual/final.
- Se creó el scaffold frontend Vite + React + TypeScript.
- Se agregó `.gitignore` para ignorar `.env`, `node_modules` y `dist`.
- Se configuró Tailwind CSS con `tailwindcss` y `@tailwindcss/vite`.
- Se eliminó `App.module.css` del placeholder inicial para respetar la regla de Tailwind en flujo/UX.
- Se agregó favicon usando el `.ico` original en `public/images/favicon.ico`.
- Se crearon tipos de dominio MVP centralizados en `src/types/index.ts`.
- Se creó cliente API frontend en `src/services/appsScriptClient.ts` y `src/services/foodApi.ts`.
- Se tipó `VITE_APPS_SCRIPT_URL` en `src/vite-env.d.ts`.
- Se creó `apps-script/Code.gs` MVP.
- Se creó `apps-script/README.md` con deploy manual.
- Ángela autorizó y desplegó Apps Script manualmente.
- Ángela ejecutó `?action=migrateSchema` y confirmó que se crearon correctamente las tabs `Items`, `Inventory`, `Recipes` y `RecipeItems` con sus headers MVP.
- Se actualizó este Project Context a pedido explícito de Ángela.

## Próximo paso recomendado

Avanzar con el próximo ítem abierto del Paso 9 de `docs/TODO.md`: cargar datos desde Apps Script en el frontend.

Orden sugerido:

1. Probar lecturas `getItems`, `getInventory`, `getRecipes`, `getRecipeItems` y `getAvailableRecipes` contra el web app real.
2. Crear el store `src/store/useStore.ts`.
3. Cargar `Items` desde `foodApi.getItems()`.
4. Mostrar un primer estado de carga/vacío/error en el frontend.
5. Después cargar `Inventory`, `Recipes` y `RecipeItems`.

Después de eso, avanzar con disponibilidad, "qué puedo cocinar", "me falta poco" y detalle de receta.

## Cómo continuar en una nueva conversación

Abrir primero:

1. `docs/PROJECT_CONTEXT.md`
2. `docs/TODO.md`

Luego preguntarle a Ángela qué ítem quiere charlar o implementar. Si pega un ítem del TODO, discutirlo primero. No implementarlo salvo que diga explícitamente "implementalo", "avanzá" o similar.

Al completar tareas futuras:

- Marcar el checkbox correspondiente con `[x]`.
- Actualizar `docs/PROJECT_CONTEXT.md` solo si Ángela lo pide explícitamente.
- Si no se actualiza Project Context, registrar novedades relevantes en `docs/TODO.md`, sección "Pendiente de volcar a PROJECT_CONTEXT.md".
- Mantener el scope simple.
- No avanzar a UI o código sin cerrar el contrato de datos que corresponda.
