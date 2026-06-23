# TODO - MVP

Plan maestro lineal del MVP de Volko's Food.

Estado: MVP funcional cerrado documentalmente el 2026-06-23. Las ideas y fases posteriores viven en `docs/POST_MVP.md`.

Este documento es el tablero principal del proyecto. Se ejecuta de arriba hacia abajo. Cuando una tarea se complete en una conversación futura, marcarla con `[x]`. Si Ángela pega un ítem de este TODO en el chat, primero se charla; no se implementa automáticamente salvo que diga explícitamente "implementalo", "avanzá" o similar.

Estado MVP: ya existe scaffold Vite + React + TypeScript, Apps Script MVP, lectura/escritura contra Sheets, inventario, faltantes, recetas, disponibilidad, cooking flow básico, alta/edición de items y alta de recetas.

## Reglas de ejecución

- [x] Mantener este TODO archivado dentro de `docs/TODO - MVP.md`; no crear `TODO.md` en la raíz durante el cierre del MVP.
- [x] Mantener `docs/PROJECT_CONTEXT.md` como handoff vivo del proyecto.
- [x] Usar copys en español con tilde.
- [x] Usar Tailwind para flujos UX o estructura funcional futura.
- [x] Usar CSS Modules para UI visual/final futura.
- [x] En Vite, usar `base: './'`.
- [x] No correr `npm run build` ni `npm run lint` salvo antes de commit + push.
- [x] No hacer QA visual automatizado, capturas ni navegador salvo pedido explícito.
- [x] No actualizar `docs/PROJECT_CONTEXT.md` automáticamente; actualizarlo solo cuando Ángela lo pida explícitamente.
- [x] Registrar en este TODO los cambios importantes que queden pendientes de volcar a `docs/PROJECT_CONTEXT.md`.
- [x] Antes de cada implementación futura, revisar este TODO y `docs/PROJECT_CONTEXT.md`.
- [x] Mantener soluciones simples, legibles y acordes al alcance personal del proyecto.

## Paso 0 - Preparación documental y referencias

- [x] Crear carpeta `docs/`.
- [x] Crear `docs/TODO.md`.
- [x] Crear `docs/PROJECT_CONTEXT.md`.
- [x] Buscar e inspeccionar `genosha/ypf/web-client`.
- [x] Buscar e inspeccionar `mastercard/msbc-web`.
- [x] Buscar e inspeccionar `personal/armaduki`.
- [x] Documentar qué se tomó como referencia de cada proyecto.
- [x] Documentar paths intentados y resolución si algún path literal no existe.

### Referencias inspeccionadas

YPF frontend:

- Path pedido literal no encontrado: `genosha/ypf/web-client`.
- Paths intentados:
  - `C:\Users\curzi\Volkova\Coding\Personal\volkos-food\genosha\ypf\web-client`
  - `C:\Users\curzi\Volkova\Coding\genosha\ypf\web-client`
  - `C:\Users\curzi\Volkova\Coding\Genosha\ypf\web-client`
- Resolución encontrada y usada como referencia: `C:\Users\curzi\Volkova\Coding\Genosha\YPF\ypf-con-web-client`.
- Se inspeccionó estructura frontend: `src/app`, `src/components`, `src/services`, `src/store`, `src/store/slices`, `src/types`, `src/consts`, `src/hooks`, `src/styles`, `src/assets`.
- Se tomó como referencia: Vite + React + TypeScript, `base: './'`, aliases simples, tipos separados, servicios por dominio, store Zustand con slices cuando el dominio lo justifica y CSS Modules para componentes visuales.
- No se toma como referencia su complejidad de cámara, detección, modelos, assets ni lógica de cliente.

Mastercard planning:

- Path encontrado: `C:\Users\curzi\Volkova\Coding\Genosha\Mastercard\msbc-web`.
- Paths intentados:
  - `C:\Users\curzi\Volkova\Coding\Personal\volkos-food\mastercard\msbc-web`
  - `C:\Users\curzi\Volkova\Coding\mastercard\msbc-web`
  - `C:\Users\curzi\Volkova\Coding\Genosha\Mastercard\msbc-web`
- Se inspeccionó `TODO.md`, `docs/`, `package.json`, `vite.config.ts` y estructura `src`.
- Se tomó como referencia: TODO lineal, decisiones activas al inicio, sprints/fases con checkboxes, contratos documentados, QA explícito, riesgos, preguntas abiertas y cierre documental.
- Adaptación para Volko's Food: menos pesado que un proyecto laboral, sin sprints diarios rígidos, pero con criterios claros para no construir caótico.
- No se copia lógica ni negocio Mastercard.

Armaduki:

- Path encontrado: `C:\Users\curzi\Volkova\Coding\Personal\armaduki\armaduki`.
- Paths intentados:
  - `C:\Users\curzi\Volkova\Coding\Personal\armaduki\armaduki`
  - `C:\Users\curzi\Volkova\Coding\Personal\armaduki`
  - `C:\Users\curzi\Volkova\Coding\personal\armaduki`
- Se inspeccionó `TODO.md`, `apps-script/README.md`, `apps-script/Code.gs`, `src/store/useAppStore.ts`, `src/types/index.ts`, `package.json` y `vite.config.ts`.
- Se tomó como referencia: proyecto personal con Vite + React + TypeScript, Zustand simple, Google Sheets + Apps Script, `Code.gs` versionado, `doGet`/`doPost`, acciones por `action`, headers declarados, `ensureSchema()`, lectura por headers normalizados, defaults seguros, preservación de columnas y notas de deploy.
- No se copia lógica de fútbol ni datos personales.

## Paso 1 - Decisiones base del proyecto

- [x] Confirmar que Volko's Food arranca como proyecto personal de Ángela.
- [x] Confirmar que el repo/carpeta actual está vacío o casi vacío.
- [x] Confirmar que primero se documenta y no se implementa.
- [x] Confirmar Google Sheets + Apps Script como dirección principal.
- [x] Confirmar que AI no es el core del MVP.
- [x] Confirmar stack tentativo: Vite + React + TypeScript, con Apps Script como API.
- [x] Confirmar que el frontend no debe manipular Google Sheets directamente.
- [x] Confirmar que el MVP prioriza utilidad personal por sobre escalabilidad temprana.
- [x] Confirmar antes de implementar si se usará React Router desde el inicio o navegación interna simple.
  - Decisión: usar navegación interna simple en el MVP.
  - React Router queda post-MVP si hacen falta URLs compartibles, deep links o historial del navegador.
- [x] Confirmar antes de implementar si el primer uso será mobile-first estricto o responsive desktop/mobile.
  - Decisión: diseñar e implementar mobile-first porque Ángela lo va a usar principalmente en el celular.
  - El MVP también debe funcionar bien en desktop; no es mobile-only.

### Fuera del MVP inicial

- [x] AI chef/recomendador como decisión principal.
- [x] OCR de tickets.
- [x] Detección por imagen/foto.
- [x] Nutrición avanzada, macros o calorías.
- [x] Automatización compleja de vencimientos.
- [x] Reglas dietarias avanzadas.
- [x] Multi-user.
- [x] Migración a DB real.
- [x] App mobile nativa o publicación en stores.
- [x] UI visual tipo inventario avanzado/game-like.

## Paso 2 - Modelo de datos maestro

- [x] Definir `Items` como catálogo maestro.
- [x] Definir que `Inventory` representa stock actual y queda separado.
- [x] Definir que `quantity`, `dueDate` y `few_left` no pertenecen a `Items`.
- [x] Definir `ItemKind`.
- [x] Definir campos de `Items`.
- [x] Definir reglas de `base`, `low`, `market`, `diet`, `taste` y `active`.
- [x] Definir ejemplos iniciales.
- [x] Definir validaciones finales del sheet `Items` antes de crearlo.
- [x] Decidir si `img` aceptará emoji, URL, nombre de asset local o cualquiera de esos valores.
  - Decisión: `img` acepta emoji, URL, nombre/ruta de asset local o vacío.
  - `img` es referencia visual opcional y nunca bloquea parsing, disponibilidad ni recetas.
  - La UI futura decide cómo renderizarlo según el valor.

### ItemKind

```ts
type ItemKind = "ingredient" | "tool" | "supply" | "prep";
```

- `ingredient`: comida o insumo comestible que puede aparecer en receta y/o inventario.
- `tool`: objeto, utensilio o electrodoméstico que se usa y queda.
- `supply`: material de cocina, guardado o servicio que se usa y se va gastando, pero no se come.
- `prep`: comida preparada o semi-preparada que puede reutilizarse como parte de otra comida.

`leftover` no es un kind separado por ahora. Las sobras entran en `prep`; si más adelante hace falta, se modela origen por otro campo.

### Items

Headers planificados:

| Campo | Uso |
| --- | --- |
| `id` | Identificador interno en `snake_case`, único, sin espacios. |
| `name` | Nombre visible para Ángela. |
| `kind` | `ingredient`, `tool`, `supply` o `prep`. |
| `cat` | Categoría para agrupar/filtrar. |
| `unit` | Unidad default. |
| `img` | Imagen, emoji, URL o referencia visual opcional. |
| `market` | Lugares habituales de compra comma-separated. |
| `storage` | Lugar habitual de guardado. |
| `diet` | Tags dietarios comma-separated. |
| `taste` | Tags de perfil/sabor comma-separated. |
| `base` | Boolean para items que no se descuentan al cocinar; `RecipeItems.requirement` define si bloquean o no. |
| `low` | Umbral de reposición, no cantidad actual. |
| `notes` | Notas libres. |
| `active` | Boolean para ocultar sin borrar. |

Categorías iniciales sugeridas:

- Ingredientes: `vegetable`, `fruit`, `meat`, `fish`, `dairy`, `egg`, `grain`, `pasta`, `legume`, `canned`, `frozen`, `bakery`, `dough`, `seasoning`, `oil`, `sauce`, `sweet`, `drink`, `other`.
- Tools: `appliance`, `cookware`, `utensil`, `bakeware`, `storage`, `other`.
- Supplies: `storage`, `baking`, `cleaning`, `serving`, `other`.
- Prep: `cooked`, `sauce`, `leftover`, `batch`, `dough`, `other`.

Unidades iniciales sugeridas:

- `unit`, `g`, `kg`, `ml`, `l`, `can`, `pack`, `slice`, `portion`, `tbsp`, `tsp`, `cup`.

Reglas:

- `base=true` no es un tipo; marca items que no se descuentan al cocinar, por ejemplo sal, pimienta, aceite, agua u orégano.
- `Items.base=true` no bloquea por sí solo; `RecipeItems.requirement` define si ese item es `required`, `optional` o `base` dentro de cada receta.
- Los items con `Items.base=true` pueden generar aviso de low stock; no se descuentan automáticamente, pero el aviso sirve para reposición manual.
- `low` se compara más adelante con `Inventory.quantity`.
- `active=false` oculta por defecto pero no borra referencias históricas o recetas viejas.
- `market`, `diet` y `taste` se leen como listas comma-separated.

### Validaciones finales de Items

Validaciones bloqueantes:

- `id` es requerido, único, en minúsculas, sin espacios y con formato `snake_case`.
- `name` es requerido.
- `kind` es requerido y solo puede ser `ingredient`, `tool`, `supply` o `prep`.
- `cat` es requerido para items activos y debe pertenecer a las categorías permitidas según `kind`; `other` es válido.
- `unit` es requerido; para `tool`, usar `unit`.
- `base` debe parsear como boolean; vacío equivale a `false`.
- `low` debe ser número mayor o igual a `0`; vacío equivale a `0`.
- `active` debe parsear como boolean; vacío equivale a `true`.

Warnings, no bloqueantes:

- `name` duplicado: advertir, pero permitir porque puede haber items parecidos.
- `storage` vacío: advertir, pero no bloquear el MVP.
- `market` con valor nuevo: permitir para que el sheet siga siendo cómodo de editar.

Campos opcionales sin bloqueo:

- `img`: acepta emoji, URL, nombre/ruta de asset local o vacío.
- `market`
- `storage`
- `diet`
- `taste`
- `notes`

Regla de `low`:

- `low` vacío se interpreta como `0`.
- Un item con `low=0` solo queda en low stock cuando `Inventory.quantity <= 0`.
- `low` no representa stock actual; solo umbral de reposición.

## Paso 3 - Modelo de inventario

- [x] Definir `Inventory` como stock actual en casa.
  - `Inventory` representa existencias actuales, no catálogo.
  - Cada fila referencia un `Items.id` mediante `itemId`.
  - Solo debe haber una fila activa por `itemId` en el MVP.
  - Si un item existe en `Items` pero no tiene fila activa en `Inventory`, se considera sin stock para disponibilidad de recetas; no entra automáticamente a low stock ni a compras.
  - `quantity` representa la cantidad disponible actual.
  - La unidad se lee siempre desde `Items.unit`.
  - El lugar habitual de guardado se lee siempre desde `Items.storage`.
  - `dueDate` es opcional y no obligatorio para el MVP.
  - `notes` guarda aclaraciones de stock, no notas generales del item.
  - `updatedAt` se actualiza cuando cambia la fila.
  - `active=false` oculta/desactiva una fila de inventario sin borrar el item del catálogo.
- [x] Definir relación `Inventory.itemId` -> `Items.id`.
  - `Inventory.itemId` debe coincidir exactamente con un `Items.id` existente.
  - `Inventory` nunca define items nuevos; solo guarda stock de items ya existentes en `Items`.
  - No se permite crear stock para items que no existen en `Items`.
  - Si una fila de `Inventory` referencia un `itemId` inexistente, se reporta como error de datos y no se usa para disponibilidad.
  - Si `Items.id` existe pero `Items.active=false`, la fila de inventario no debe romper la app; se ignora por defecto o se muestra como advertencia administrativa.
  - La UI puede buscar por `Items.name`, `cat`, `market`, `storage`, `diet`, `taste` o tags futuros.
  - El buscador no cambia la relación técnica: al seleccionar un item, se guarda su `id`.
  - Para el MVP no hay aliases ni resolución automática de nombres parecidos como relación de datos.
- [x] Definir headers exactos: `itemId`, `quantity`, `dueDate`, `notes`, `updatedAt`, `active`.
- [x] Definir que `quantity` representa cantidad disponible actual.
  - Es el stock actual de ese `itemId` en casa.
  - Debe ser número decimal mayor o igual a `0`.
  - Puede representar unidades enteras o fraccionadas, por ejemplo `1`, `0.5`, `1.5`.
  - Si una fila activa tiene `quantity=0`, se considera faltante/candidato de compra.
- [x] Definir que `Inventory` no duplica `Items.unit`.
  - Decisión actual: el MVP usa siempre `Items.unit`.
  - Si más adelante hace falta sobrescribir unidad por stock puntual, se reabre el contrato.
- [x] Definir que `Inventory` no duplica `Items.storage`.
  - Decisión actual: el MVP usa siempre `Items.storage`.
  - Si más adelante hace falta modelar ubicaciones múltiples, se reabre el contrato.
- [x] Definir que `dueDate` es opcional y no debe ser obligatorio para el MVP.
  - Puede quedar vacío.
  - Sirve solo para vencimiento o consumo preferente cuando Ángela quiera cargarlo.
- [x] Definir que `updatedAt` se actualiza cuando cambia el stock.
  - Apps Script debería completarlo al escribir.
  - Si se edita manualmente en Sheets, puede quedar vacío sin romper el MVP.
- [x] Definir cálculo de low stock: `Inventory.quantity <= Items.low`.
  - Solo aplica sobre filas activas de `Inventory`.
  - Si `Inventory.active=false`, no se considera low stock ni candidato de compra.
  - Si una fila activa tiene `quantity=0`, se considera faltante/candidato de compra.
  - `Items.low` funciona como umbral: si `quantity <= low`, está bajo.
  - Un item sin fila activa en `Inventory` puede contar como no disponible para recetas, pero no entra solo por eso en low stock ni en compras.
- [x] Definir comportamiento de cantidades vacías, negativas o mal formateadas.
  - En una fila activa de `Inventory`, `quantity` vacío es error de datos.
  - `quantity` negativo es error de datos.
  - `quantity` mal formateado o no numérico es error de datos.
  - Una fila activa con error en `quantity` no se usa para disponibilidad, low stock ni compras.
  - El error debe mostrarse como problema de datos para corregir en Sheets/UI.
  - En una fila inactiva (`active=false`), `quantity` inválido no bloquea el MVP porque la fila se ignora.
  - `quantity=0` es válido y significa faltante/candidato de compra si la fila está activa.

Defaults recomendados:

- Cantidad vacía: inválida para una fila activa y debe reportarse.
- Cantidad negativa: inválida para una fila activa y debe reportarse.
- Cantidad mal formateada o no numérica: inválida para una fila activa y debe reportarse.
- `quantity=0`: válido para una fila activa; significa faltante/candidato de compra.
- `dueDate` vacío: permitido.
- `active` vacío: activo por defecto.
- `unit` vacío: usar `Items.unit` si existe.

### Inventory

Headers exactos:

| Header | Uso |
| --- | --- |
| `itemId` | Requerido. Referencia exacta a `Items.id`. |
| `quantity` | Requerido para filas activas. Cantidad actual disponible. |
| `unit` | Opcional. Si está vacío, usar `Items.unit`. |
| `storage` | Opcional. Si está vacío, usar `Items.storage`. |
| `dueDate` | Opcional. Fecha de vencimiento o consumo preferente. |
| `notes` | Opcional. Nota específica del stock, no del item general. |
| `updatedAt` | Opcional al editar manualmente; Apps Script puede completarlo al escribir. |
| `active` | Opcional. Vacío equivale a `true`. |

Reglas:

- No agregar `name`, `kind`, `cat`, `market` ni `low` en `Inventory`; se leen desde `Items`.
- No agregar `few_left`; se calcula desde `Inventory.quantity <= Items.low`.
- No agregar `createdAt` para el MVP.
- No modelar ubicación múltiple todavía; si un mismo item está en dos lugares, usar `storage` como ubicación principal o `notes` como aclaración manual.
- Low stock y compras se calculan sobre filas activas de `Inventory`; `quantity=0` en una fila activa sí importa.

## Paso 4 - Modelo de recetas

- [x] Definir `Recipes`.
  - `Recipes` es el catálogo maestro de recetas/platos.
  - Cada fila representa una receta visible en la app.
  - No guarda ingredientes, herramientas ni supplies directamente; eso vive en `RecipeItems`.
  - La app reconstruye la receta completa combinando `Recipes`, `RecipeItems` e `Items`.
  - `Recipes` debe ser la ficha legible del plato; `RecipeItems` puede ser una tab más técnica para que la use la app.
  - Headers MVP: `id`, `name`, `description`, `servings`, `time`, `difficulty`, `meal`, `occasion`, `instructions`, `img`, `notes`, `active`.
  - No usar `tags` genérico en `Recipes` para el MVP.
  - Los items usados por una receta no se duplican en `Recipes`; se derivan desde `RecipeItems`.
  - `meal` define uno o más tipos de comida como lista comma-separated.
  - `occasion` define contexto de uso.
  - `img` representa imagen, emoji o asset del plato final.
  - `active=false` oculta la receta sin borrarla.
- [x] Definir `RecipeItems`.
  - `RecipeItems` es la tabla técnica de relación entre `Recipes` e `Items`.
  - Cada fila representa un item usado por una receta.
  - Una receta puede tener muchas filas en `RecipeItems`.
  - La app usa `RecipeItems` para calcular disponibilidad, faltantes, cantidades a descontar, tools necesarios y supplies.
  - No es la ficha legible principal para Ángela; la UI debe reconstruir una receta legible combinando `Recipes`, `RecipeItems` e `Items`.
  - Headers MVP: `recipeId`, `itemId`, `quantity`, `unit`, `requirement`, `groupId`, `groupRule`, `notes`.
- [x] Definir relación `RecipeItems.recipeId` -> `Recipes.id`.
  - `RecipeItems.recipeId` debe coincidir exactamente con un `Recipes.id` existente.
  - `RecipeItems` nunca define recetas nuevas; solo agrega items a recetas ya existentes.
  - Primero existe la receta en `Recipes`; después sus filas técnicas en `RecipeItems`.
  - Si una fila de `RecipeItems` referencia un `recipeId` inexistente, se reporta como error de datos.
  - Una fila con `recipeId` inválido no se usa para disponibilidad, detalle de receta ni cooking flow.
  - Si `Recipes.id` existe pero `Recipes.active=false`, sus `RecipeItems` no deben romper la app; la receta queda oculta por defecto.
  - Para el MVP no hay matching por `Recipes.name`.
  - La UI puede buscar/mostrar por nombre de receta, pero internamente siempre usa `Recipes.id`.
- [x] Definir relación `RecipeItems.itemId` -> `Items.id`.
  - `RecipeItems.itemId` debe coincidir exactamente con un `Items.id` existente.
  - `RecipeItems` nunca define items nuevos; solo usa items ya existentes en `Items`.
  - Primero existe el item en `Items`; después puede usarse en `RecipeItems`.
  - Si una fila de `RecipeItems` referencia un `itemId` inexistente, se reporta como error de datos.
  - Una fila con `itemId` inválido no se usa para disponibilidad, detalle de receta ni cooking flow.
  - Si `Items.id` existe pero `Items.active=false`, la fila no debe romper la app; debe mostrarse como advertencia administrativa o ignorarse según la pantalla.
  - Para el MVP no hay matching por `Items.name`.
  - La UI puede buscar/mostrar por nombre de item, pero internamente siempre usa `Items.id`.
- [x] Definir `requirement`: `required`, `optional`, `base`.
  - `required`: item necesario para cocinar la receta. Si falta o no alcanza, puede bloquear o mandar a "me falta poco" según cantidad de faltantes.
  - `optional`: item que mejora o completa la receta, pero no bloquea si falta. Si está disponible y se usa al cocinar, se descuenta salvo que `Items.base=true`.
  - `base`: básico requerido de la receta. Debe estar disponible para el pool estricto de "qué puedo cocinar" y no se descuenta automáticamente.
  - `requirement` vive en `RecipeItems` porque el mismo item puede ser requerido en una receta y opcional en otra.
  - Si `requirement` está vacío, default `required`.
  - Si `requirement` tiene un valor inválido, es error de datos.
  - `RecipeItems.requirement` decide disponibilidad; `Items.base=true` decide que ese item no se descuenta al cocinar.
- [x] Definir alternativas locales en `RecipeItems`.
  - Para el MVP, una receta puede tener grupos alternativos simples usando `groupId` y `groupRule`.
  - Si `groupId` está vacío, la fila funciona como un `RecipeItems` normal.
  - Si varias filas de la misma receta comparten `groupId`, representan opciones para una misma decisión.
  - `groupRule=one_of` significa que alcanza con 1 opción disponible dentro de ese grupo.
  - Si `groupId` tiene valor y `groupRule` está vacío, Apps Script lo interpreta como `one_of`.
  - Para el MVP, los grupos alternativos solo se usan con `requirement=required`.
  - Una receta puede tener varios grupos distintos, por ejemplo `spread`, `drink` o `protein`.
  - Un grupo puede tener 2, 3 o más opciones.
  - Esto no es sustitución automática global: solo aplica dentro de la receta y grupo explícitos.
  - Ejemplo: tostadas requiere `sliced_bread` y un grupo `spread` con `cream_cheese`, `butter` o `jam`.
- [x] Definir comportamiento para `ingredient`, `prep`, `tool` y `supply` dentro de una receta.
  - `ingredient`: se compara contra `Inventory`; si es `required` o `base` y falta/no alcanza, sale de "qué puedo cocinar" y puede entrar en "me falta poco" según cantidad de faltantes; si es `optional`, no bloquea; al cocinar se descuenta si se usa y si `Items.base=false`.
  - `prep`: se trata como ingredient preparado; se compara contra `Inventory`; si es `required` o `base` y falta/no alcanza, sale de "qué puedo cocinar" y puede entrar en "me falta poco" según cantidad de faltantes; al cocinar se descuenta si se usa y si `Items.base=false`.
  - `tool`: no se descuenta al cocinar; si es `required` y no está disponible en `Inventory`, bloquea la receta; si es `optional`, no bloquea y muestra advertencia; `quantity` normalmente es `1`.
  - `supply`: puede descontarse si se controla en inventario; en el MVP, si es `required` y falta/no alcanza, no bloquea cocinar, pero muestra advertencia y candidato de compra; si es `optional` o `base`, no bloquea.
  - Para items difíciles de contar o descontar, usar cantidad binaria numérica: `1` hay / `0` no hay.
  - No usar boolean en `quantity`.
  - Items difíciles de contar pueden no descontarse automáticamente al cocinar.
  - Si más adelante se quieren controlar mejor, cambiar unidad a `roll`, `pack`, `g`, etc.
  - `Items.low` define el umbral de reposición: `low=0` avisa cuando llega a `0`; `low=1` avisa cuando queda `1` o menos.
- [x] Confirmar si `base` en `RecipeItems.requirement` puede reforzar o sobrescribir `Items.base`.
  - Decisión actual: `RecipeItems.requirement` decide disponibilidad; `Items.base=true` decide no descontar.
  - `Items.base=true` marca que un item es no descontable al cocinar, aunque en una receta sea `required` u `optional`.
  - `RecipeItems.requirement=base` se mantiene para básicos requeridos y también implica no descontar.
  - Si un item debe descontarse de forma real, `Items.base` debe ser `false`.
  - Ejemplo: orégano puede ser `optional` en tostadas y `Items.base=true`; no bloquea si falta y no se descuenta si está.

### Recipes

Headers propuestos:

- `id`
- `name`
- `description`
- `servings`
- `time`
- `difficulty`
- `meal`
- `occasion`
- `instructions`
- `img`
- `notes`
- `active`

Reglas:

- `instructions` puede empezar como texto simple con saltos de línea o separadores; no definir editor complejo en MVP.
- No usar `tags` genérico en `Recipes` para el MVP.
- `meal` define tipo de comida como lista comma-separated, por ejemplo `breakfast`, `lunch`, `dinner`, `snack`, `side` o `dessert`.
- Una receta puede tener más de un `meal`, por ejemplo `breakfast, snack`.
- `occasion` define contexto de uso, por ejemplo `quick`, `lazy`, `meal_prep`, `leftovers`, `comfort`, `light`, `cheap` o `guests`.
- Si una receta no tiene `img`, la UI puede usar más adelante imágenes de sus `RecipeItems` principales como fallback.
- `active=false` oculta por defecto.

### RecipeItems

Headers propuestos:

- `recipeId`
- `itemId`
- `quantity`
- `unit`
- `requirement`
- `groupId`
- `groupRule`
- `notes`

Reglas iniciales:

- Cada fila representa un item usado por una receta.
- Una receta puede tener muchas filas en `RecipeItems`.
- Usar la misma tabla para ingredientes, preps, tools y supplies.
- La conducta depende de `Items.kind` + `RecipeItems.requirement`.
- Evitar duplicar nombre, categoría o datos del item dentro de `RecipeItems`.
- No agregar `recipeName`, `itemName`, `kind`, `cat` ni datos duplicados de `Recipes` o `Items`.
- En Sheets, para leer una receta puntual se puede filtrar por `recipeId`.
- 100 recetas con 7 items promedio serían aproximadamente 700 filas; eso está bien para Sheets y Apps Script.
- `RecipeItems` es técnico; la experiencia humana principal debe estar en la app.

| Header | Uso |
| --- | --- |
| `recipeId` | Requerido. Referencia exacta a `Recipes.id`. |
| `itemId` | Requerido. Referencia exacta a `Items.id`. |
| `quantity` | Cantidad default usada por la receta. Acepta decimales; requerida para ingredientes/prep consumibles; opcional/default `1` para tools. |
| `unit` | Unidad de la cantidad. Si está vacío, usar `Items.unit`. |
| `requirement` | `required`, `optional` o `base`. Define cómo impacta en disponibilidad. |
| `groupId` | Opcional. Agrupa alternativas dentro de una misma receta. |
| `groupRule` | Opcional. Por ahora solo `one_of`; si hay `groupId` y queda vacío, default `one_of`. |
| `notes` | Nota puntual de ese item en esa receta. |

Requirement:

- `required`: item necesario para cocinar la receta.
- `optional`: item que mejora o completa la receta, pero no bloquea si falta; si está disponible y se usa, se descuenta salvo que `Items.base=true`.
- `base`: básico requerido de la receta; debe estar disponible para "qué puedo cocinar" estricto y no se descuenta automáticamente.
- Default si está vacío: `required`.
- Valor inválido: error de datos.
- `RecipeItems.requirement` define disponibilidad; `Items.base=true` define que no se descuenta al cocinar.

Alternativas locales:

- `groupId` solo tiene sentido dentro de una receta; no crea sustituciones globales entre items.
- `groupRule` solo acepta `one_of` en el MVP.
- Para un grupo `one_of`, la disponibilidad alcanza si hay stock suficiente de al menos una opción del grupo.
- Si no hay ninguna opción disponible, el grupo cuenta como 1 faltante directo para "me falta poco".
- Si hay 2 o más opciones disponibles, `cookRecipe` debe recibir cuál se usa para no descontar alternativas incorrectas.
- Si hay exactamente 1 opción disponible, `cookRecipe` puede usar esa opción automáticamente.

Ejemplos de comportamiento a definir:

- Ingrediente required faltante: bloquea.
- Ingrediente base faltante: no entra en "qué puedo cocinar" estricto.
- Ingrediente optional faltante: no bloquea, muestra opcional faltante.
- Tool required faltante: bloquea en el MVP.
- Supply required faltante: no bloquea en el MVP; muestra advertencia y candidato de compra.
- Prep disponible: puede facilitar una receta; no modelar sustituciones complejas en MVP.

## Paso 5 - Lógica principal del MVP

- [x] Definir estados de disponibilidad de recetas.
  - `available`: se puede cocinar ahora. Ingredientes/preps `required` y `base` alcanzan, y tools required están disponibles.
  - `missing_base_only`: falta exactamente 1 item `base` y no falta ningún `required`; no entra en "qué puedo cocinar" estricto, pero puede entrar en "me falta poco".
  - `missing_optional_only`: solo faltan items `optional`; se puede cocinar igual con nota.
  - `missing_few`: falta 1 ingrediente/prep `required`; no se puede cocinar ahora, pero entra en "me falta poco".
  - `blocked`: faltan 2 o más items `required`/`base`, o falta un tool required.
  - `unavailable`: receta inactiva, sin items, con referencias rotas o datos inválidos.
  - `missing_few` también puede representar 1 grupo alternativo `one_of` sin ninguna opción disponible.
  - Supplies faltantes no bloquean en MVP; generan warning/candidato de compra.
  - Low stock no bloquea si la cantidad alcanza; genera warning.
  - `quantity=0` en inventario activo cuenta como faltante.
  - Items sin fila activa en inventario cuentan como no disponibles para receta, pero no entran solos a compras.
- [x] Definir lógica de "qué puedo cocinar".
  - Para el MVP, "qué puedo cocinar" es un pool estricto de recetas disponibles ahora.
  - Solo entran recetas activas con todos los ingredientes/preps `required` disponibles.
  - Los items `base` de la receta también deben estar disponibles para entrar en este pool.
  - Cada grupo alternativo `one_of` debe tener al menos 1 opción disponible para entrar en este pool.
  - Los items `optional` pueden faltar y no bloquean.
  - Los tools `required` deben estar disponibles; si falta un tool required, la receta no entra.
  - Los supplies faltantes no bloquean en el MVP, pero generan warning/candidato de compra.
  - Low stock no bloquea si la cantidad alcanza para la receta.
  - Una fila activa con `quantity=0` o un item sin fila activa en `Inventory` cuenta como faltante para cocinar.
  - La lista/vista inicial de "qué puedo cocinar" debe mostrar solo este pool estricto.
  - El botón random debe elegir desde este mismo pool estricto.
  - El random puede filtrar o priorizar por horario/`meal` y por "ganas" usando campos como `time`, `difficulty` y `occasion`; la UI exacta se define más adelante.
- [x] Definir lógica de "me falta poco".
  - Para el MVP, "me falta poco" muestra recetas activas que no entran en "qué puedo cocinar", pero se arreglan con 1 solo faltante directo.
  - El faltante puede ser un item `required` o `base` de tipo `ingredient`/`prep`.
  - El faltante también puede ser 1 grupo alternativo `one_of` sin ninguna opción disponible.
  - Si falta exactamente 1 `required`, el estado principal es `missing_few`.
  - Si falta exactamente 1 grupo alternativo, el estado principal es `missing_few`.
  - Si falta exactamente 1 `base` y no falta ningún `required`, el estado principal puede seguir siendo `missing_base_only`, pero la receta puede aparecer en la vista "me falta poco".
  - Los `optional` faltantes no cuentan para "me falta poco".
  - Los supplies faltantes no cuentan para "me falta poco"; generan warning/candidato de compra.
  - Si falta un tool `required`, no entra en "me falta poco"; queda bloqueada.
  - Si faltan 2 o más items/grupos `required`/`base`, queda `blocked` para el MVP.
  - No hay sustituciones globales: las alternativas solo existen si la receta las declara con `groupId` + `groupRule`.
- [x] Definir lógica de faltantes bloqueantes.
  - Para el MVP, una receta queda `blocked` cuando no entra en "qué puedo cocinar" ni en "me falta poco" por faltantes reales.
  - Si faltan 2 o más items `required`/`base` de tipo `ingredient` o `prep`, o 2 o más grupos alternativos, queda `blocked`.
  - Si falta un tool `required`, queda `blocked` aunque sea un solo faltante.
  - Los `optional` faltantes no bloquean.
  - Los supplies faltantes no bloquean en el MVP; generan warning/candidato de compra.
  - `quantity=0`, item sin fila activa o cantidad insuficiente cuentan como faltante.
  - Low stock no bloquea si la cantidad alcanza para cocinar.
  - Receta inactiva, referencias rotas, cantidad inválida o datos inválidos no son `blocked`; quedan como `unavailable`.
- [x] Definir lógica para `base` y `optional`.
  - `optional` se define en `RecipeItems.requirement` porque depende de cada receta.
  - `Items.base=true` define que el item no se descuenta al cocinar.
  - `RecipeItems.requirement` define si el item bloquea disponibilidad (`required`/`base`) o si puede faltar (`optional`).
  - Si `RecipeItems.requirement` está vacío, el default sigue siendo `required`, no `base`.
  - `base` cuenta como faltante real para el pool estricto de "qué puedo cocinar".
  - `RecipeItems.requirement=base` también significa que ese item no se descuenta automáticamente al confirmar `cookRecipe` en el MVP.
  - `Items.base=true` no se descuenta aunque la fila de `RecipeItems` sea `required` u `optional`.
  - Si falta exactamente 1 `base` y no falta ningún `required`, la receta queda `missing_base_only` y puede aparecer en "me falta poco".
  - Si falta `base` + falta `required`, o faltan 2 o más `base`, la receta queda `blocked`.
  - `optional` nunca bloquea disponibilidad en el MVP.
  - Si solo faltan opcionales, la receta sigue cocinable con estado/nota `missing_optional_only`.
  - Los opcionales consumibles sí se descuentan si están disponibles y se usan al cocinar; no se descuentan cuando `Items.base=true`.
  - Los opcionales faltantes no cuentan para "me falta poco" ni para `blocked`.
- [x] Definir lógica para tools y supplies.
  - `tool` representa utensilio, electrodoméstico u objeto reutilizable que se necesita tener, pero no se consume.
  - Si un `tool` es `required` y falta/no está disponible, la receta queda `blocked`.
  - Si un `tool` es `optional` y falta, no bloquea; solo genera nota/warning.
  - Para tools, usar `required` u `optional`; `base` no aporta en el MVP y debería evitarse en el seed.
  - `tool` no se descuenta al cocinar.
  - `Inventory.quantity` para tools puede ser binario numérico: `1` tengo / `0` no tengo.
  - Si un tool no tiene fila activa en `Inventory`, cuenta como tool faltante.
  - `supply` representa material que puede gastarse pero no es comida, como papel film, papel manteca, bolsas o descartables.
  - En el MVP, un `supply` faltante no bloquea aunque esté como `required`.
  - Si falta/no alcanza un `supply` `required` o `base`, genera `supplyWarnings` y candidato de compra.
  - Si falta un `supply` `optional`, genera nota/warning opcional.
  - Los supplies faltantes no cuentan para "qué puedo cocinar", "me falta poco" ni `blocked`.
  - Los supplies no se descuentan automáticamente al cocinar en el MVP.
  - Si más adelante se controlan mejor, usar unidades como `roll`, `pack`, `unit`, `sheet` o `g`.
- [x] Definir si low stock cuenta como disponible o como advertencia.
  - Para el MVP, low stock cuenta como disponible si la cantidad alcanza para cocinar la receta.
  - Si `Inventory.quantity <= Items.low`, agregar el item a `lowStockWarnings`.
  - Low stock no saca una receta de "qué puedo cocinar".
  - Low stock no manda una receta a "me falta poco" ni a `blocked`.
  - Un item solo cuenta como faltante si la cantidad no alcanza para la receta, si `quantity=0`, si no tiene fila activa en `Inventory` o si tiene error de datos.
  - Low stock puede alimentar candidatos de compra/reposición.
- [x] Definir si al cocinar se descuentan items `base`.
  - Para el MVP, `cookRecipe` no descuenta automáticamente items con `Items.base=true` ni con `RecipeItems.requirement=base`.
  - Esta regla ya está implementada en `apps-script/Code.gs`: `cookRecipe` saltea esos items al armar consumos.
  - Los items `base` sí se usan para disponibilidad: si faltan, la receta no entra en "qué puedo cocinar" estricto.
  - Los items con `Items.base=true` pueden generar low-stock en "qué puedo cocinar" si `Inventory.quantity <= Items.low`; el aviso no implica descuento automático.
  - Si un item tiene que descontarse de forma real en una receta, dejar `Items.base=false`.
  - Ejemplo: orégano puede ser `Items.base=true` y `RecipeItems.requirement=optional`; no bloquea si falta, no se descuenta si está y puede mostrar bajo stock si queda poco.
- [x] Definir ajuste manual de consumos antes de confirmar `cookRecipe`.
  - `RecipeItems.quantity` es la cantidad default de la receta original.
  - En items con `Items.base=true`, `RecipeItems.quantity` funciona como umbral de disponibilidad visual, no como cantidad a descontar.
  - Ejemplo: para orégano con unidad `flask`, se puede usar una cantidad mínima como `0.001` o `0.01` si alcanza con tener un poco del frasco.
  - Antes de confirmar una cocinada, la app debe mostrar la lista de consumos que va a descontar.
  - Ángela puede ajustar cantidades para esa cocinada puntual, por ejemplo cambiar `1` morrón a `0.5` morrón.
  - El ajuste puntual no modifica `RecipeItems` ni la receta original.
  - `cookRecipe` descuenta solo los consumos confirmados.
  - Los ajustes aceptan cantidades decimales mayores o iguales a `0`.
  - Si el ajuste queda en `0`, no se descuenta ese item en esa cocinada.
  - Los ajustes respetan la misma unidad efectiva de la receta/inventario; no hay conversión avanzada.
  - Items con `Items.base=true`, filas con `RecipeItems.requirement=base`, tools y supplies mantienen sus reglas: no se descuentan automáticamente en el MVP.
  - Si más adelante existe `History`, podría guardar receta original + ajustes usados, pero no es requisito del MVP.
- [x] Definir limitaciones iniciales: sin sustituciones complejas y sin conversión avanzada de unidades.
  - El MVP no hace sustituciones automáticas: no decide que leche reemplaza crema, zucchini reemplaza berenjena, arroz reemplaza pasta, etc.
  - El MVP sí modela alternativas locales explícitas con `RecipeItems.groupId` + `groupRule=one_of`.
  - Las alternativas locales no son alias ni reemplazos globales; solo valen dentro de la receta donde fueron cargadas.
  - La disponibilidad usa matching exacto por `itemId`.
  - El MVP no hace conversión avanzada de unidades: no convierte `kg` a `g`, `l` a `ml`, cucharadas a gramos, etc.
  - Para comparar cantidades, `RecipeItems.unit` debe coincidir con `Items.unit`.
  - Si `RecipeItems.unit` está vacío, se usa `Items.unit`.
  - Si las unidades efectivas no coinciden, no se intenta adivinar; se reporta warning/error de datos y la receta no entra en disponibilidad estricta.
  - El seed inicial debe usar unidades consistentes para evitar conversiones tempranas.

### Estados de disponibilidad

- `available`: todos los requeridos y base están disponibles; opcionales pueden faltar.
- `missing_base_only`: falta exactamente 1 básico y no falta ningún requerido; no entra en "qué puedo cocinar" estricto.
- `missing_optional_only`: faltan solo opcionales; se puede cocinar con nota.
- `missing_few`: falta exactamente 1 item `required`; mostrar "te falta X".
- `blocked`: faltan 2 o más items `required`/`base`, o falta una herramienta requerida.
- `unavailable`: receta inactiva, sin items, con referencias rotas o datos inválidos.

Cada resultado de disponibilidad debe tener un estado principal y detalles separados para explicar el motivo sin crear estados combinados:

- `availabilityState`
- `missingRequiredItems`
- `missingOptionalItems`
- `missingBaseItems`
- `missingTools`
- `supplyWarnings`
- `lowStockWarnings`
- `dataErrors`

Defaults recomendados para MVP:

- Matching exacto por `itemId`.
- Cantidades en la misma unidad.
- Sin aliases ni sustituciones automáticas globales.
- Alternativas locales permitidas solo con `RecipeItems.groupId` + `groupRule=one_of`.
- Sin conversión avanzada entre `g`, `kg`, `ml`, `l`, etc.
- Low stock no bloquea si la cantidad alcanza; solo advierte y alimenta candidatos de compra.

## Paso 6 - Plan de Google Sheets

- [x] Definir tabs MVP: `Items`, `Inventory`, `ItemPrices`, `Recipes`, `RecipeItems`.
  - Estas cinco tabs son suficientes para el core loop del MVP: catálogo, stock, precios por market, recetas y relación receta-item.
  - `ensureSchema()` del MVP debe crear solo estas cinco tabs.
- [x] Definir tabs post-MVP: `ShoppingList`, `History`, `Rules`, `Settings`.
  - Quedan definidas como tabs futuras, no se crean en la primera planilla del MVP.
  - Están documentadas en `docs/POST_MVP.md`.
- [x] Definir headers exactos de cada tab antes de crear la planilla.
  - Solo se definen headers para las 5 tabs MVP.
  - `Items`: `id`, `name`, `kind`, `cat`, `unit`, `img`, `market`, `storage`, `diet`, `taste`, `base`, `low`, `notes`, `active`.
  - `Inventory`: `itemId`, `quantity`, `dueDate`, `notes`, `updatedAt`, `active`.
  - `ItemPrices`: `itemId`, `market`, `price`, `currency`, `quantity`, `unit`, `updatedAt`, `notes`, `active`.
  - `Recipes`: `id`, `name`, `description`, `servings`, `time`, `difficulty`, `meal`, `occasion`, `instructions`, `img`, `notes`, `active`.
  - `RecipeItems`: `recipeId`, `itemId`, `quantity`, `unit`, `requirement`, `groupId`, `groupRule`, `notes`.
  - No agregar columnas derivadas como `itemName`, `recipeName`, `kind`, `cat`, `market`, `storage` o `low` en tabs que puedan leer esos datos desde `Items` o `Recipes`.
  - Cuando se implemente Apps Script, `ensureSchema()` debe agregar columnas faltantes sin borrar columnas manuales extra.
  - El parsing debe hacerse por headers normalizados, no por índices fijos.
- [x] Definir reglas de edición manual para Ángela.
  - Ángela puede editar datos manualmente en Google Sheets.
  - No cambiar nombres de tabs MVP.
  - No borrar ni renombrar headers existentes.
  - Se pueden agregar columnas extra manuales; Apps Script debe ignorarlas si no las conoce y no borrarlas en `ensureSchema()`.
  - No editar `id`, `itemId` o `recipeId` después de usarlos, salvo corrección consciente.
  - Para ocultar sin borrar, usar `active=false`.
  - En `Items`, mantener `id` estable, único y en `snake_case`.
  - En `Items`, se pueden editar `name`, `cat`, `market`, `storage`, `notes`, `img`, `diet`, `taste`, `base`, `low` y `active`.
  - No borrar items usados por recetas; desactivarlos con `active=false`.
  - En `Inventory`, se pueden editar `quantity`, `dueDate`, `notes` y `active`.
  - En `Inventory`, `quantity=0` significa faltante/candidato de compra.
  - En `Inventory`, no crear `itemId` que no exista en `Items`.
  - En `ItemPrices`, se pueden editar `market`, `price`, `currency`, `quantity`, `unit`, `updatedAt`, `notes` y `active`.
  - En `ItemPrices`, cada fila representa el último precio conocido de un item en un market.
  - El precio unitario se calcula como dato derivado y no se guarda como columna editable.
  - Para `g`/`kg`, el unitario se normaliza a precio por `kg`; para `ml`/`l`, a precio por `l`.
  - En `ItemPrices`, no crear `itemId` que no exista en `Items`.
  - En `Recipes`, se pueden editar `name`, `description`, `servings`, `time`, `difficulty`, `meal`, `occasion`, `instructions`, `img`, `notes` y `active`.
  - En `Recipes`, no cambiar `id` si ya tiene filas en `RecipeItems`.
  - En `RecipeItems`, editar con cuidado o desde la app futura cuando exista.
  - En `RecipeItems`, `recipeId` debe existir en `Recipes.id` y `itemId` debe existir en `Items.id`.
  - En `RecipeItems`, se pueden editar `quantity`, `unit`, `requirement`, `groupId`, `groupRule` y `notes`.
  - En `RecipeItems`, `requirement` solo puede ser `required`, `optional` o `base`.
  - En `RecipeItems`, `groupRule` solo puede ser `one_of` para filas con `groupId`.
- [x] Definir seed inicial.
  - No habrá seed file ni filas definitivas por ahora.
  - El seed real lo cargará Ángela manualmente cuando la Sheet/app base esté armada.
  - Mantener en este TODO solo criterios y recetas candidatas para probar la lógica.
  - El seed manual futuro debería cubrir: receta disponible, "me falta poco", `blocked`, optional faltante, supply faltante, low stock y tool required faltante.
- [x] Definir validación de referencias entre tabs.
  - `Inventory.itemId` debe existir exactamente en `Items.id`.
  - `RecipeItems.recipeId` debe existir exactamente en `Recipes.id`.
  - `RecipeItems.itemId` debe existir exactamente en `Items.id`.
  - Si una fila referencia un id inexistente, esa fila se marca como error de datos.
  - Una fila con referencia rota no se usa para disponibilidad, detalle de receta ni `cookRecipe`.
  - Una referencia rota no debe tirar abajo toda la app; el resto de filas válidas siguen funcionando.
  - Si `Inventory.itemId` apunta a un `Items.id` inactivo, la fila se ignora por defecto o se muestra como warning administrativo.
  - Si `RecipeItems.recipeId` apunta a una receta inactiva, la receta queda oculta por defecto y no rompe la app.
  - Si `RecipeItems.itemId` apunta a un item inactivo, la receta no debe romper la app; se reporta warning/error de datos para corregir.
  - `Items.id` duplicado es error bloqueante de datos para esos ids.
  - `Recipes.id` duplicado es error bloqueante de datos para esos ids.
  - Dos filas activas de `Inventory` para el mismo `itemId` son error de datos para ese item.
  - `RecipeItems` puede tener muchas filas para el mismo `recipeId`, pero repetir el mismo `recipeId + itemId` debe reportarse como warning/error de datos en el MVP.
  - En `RecipeItems`, si `groupId` tiene valor y `groupRule` está vacío, default `one_of`.
  - En `RecipeItems`, `groupRule` solo acepta `one_of` en el MVP.
  - En `RecipeItems`, si `groupRule` tiene valor pero `groupId` está vacío, es error de datos.
  - En `RecipeItems`, si `groupId` tiene valor, `requirement` debe ser `required` en el MVP.
- [x] Definir cómo se leerán listas comma-separated.
  - Una celda con lista se escribe como texto separado por comas, por ejemplo `sin gluten, vegetariano, rápido`.
  - Al leerla, Apps Script hace split por coma, trim de espacios y descarta valores vacíos.
  - `sin gluten, vegetariano` se normaliza como `["sin gluten", "vegetariano"]`.
  - `sin gluten, , vegetariano` se normaliza como `["sin gluten", "vegetariano"]`.
  - En el MVP esto aplica a `Items.market`, `Items.diet`, `Items.taste` y `Recipes.meal`.
  - `Recipes.occasion` queda como string simple por ahora.
  - No usar JSON, punto y coma ni formatos anidados para listas simples en el MVP.
  - Si un valor necesita una coma interna, evitarla y escribirlo con otra frase para el MVP.
- [x] Definir cómo se leerán booleans.
  - Se aceptan booleans reales de Sheets: `TRUE` y `FALSE`.
  - También se acepta texto normalizado, sin importar mayúsculas/minúsculas y con trim de espacios.
  - Valores true aceptados: `true`, `sí`, `si`, `yes`, `1`.
  - Valores false aceptados: `false`, `no`, `0`.
  - Defaults por campo cuando la celda está vacía:
    - `Items.base`: `false`.
    - `Items.active`: `true`.
    - `Inventory.active`: `true`.
    - `Recipes.active`: `true`.
  - Cualquier otro valor, por ejemplo `tal vez`, `activo`, `ok`, `x` o `-`, es error de datos.
  - Apps Script debe devolver booleans ya normalizados al frontend.
- [x] Definir cómo se leerán numbers.
  - Los campos numéricos del MVP deben leerse como números reales de Sheets o texto numérico normalizado.
  - Se aceptan enteros y decimales mayores o iguales a `0`, por ejemplo `0`, `0.5`, `1`, `1.5`.
  - Para texto numérico, usar punto decimal (`0.5`) como formato esperado.
  - No aceptar fracciones en texto como `1/2`, `½`, `media`, `un poco` o similares en el MVP.
  - No aceptar números negativos.
  - `Inventory.quantity` activo vacío, mal formateado o no numérico es error de datos.
  - `RecipeItems.quantity` es requerido para consumibles que se descuentan; para tools puede estar vacío y default `1`.
  - `Items.low` vacío equivale a `0`.
  - `Recipes.servings` y `Recipes.time` pueden quedar vacíos si no se cargan todavía.
  - En ajustes puntuales de `cookRecipe`, `0` es válido y significa no descontar ese item en esa cocinada.
- [x] Definir cómo se reportarán filas vacías o mal formadas.
  - Una fila totalmente vacía se ignora sin error.
  - Una fila parcialmente cargada se valida según las reglas de su tab.
  - Si falta un campo obligatorio, se reporta como error de datos.
  - Si un valor está mal formado, se reporta con tab, número de fila, campo y motivo.
  - Una fila mal formada no debe romper toda la app: se usa el resto de filas válidas y se deja afuera la fila inválida.
  - Headers faltantes, ids duplicados y errores de schema sí pueden bloquear esa parte del modelo.
  - En filas `active=false`, se ignoran errores menores de parsing salvo que rompan referencias o schema.
  - Shape sugerido de error de datos:
    ```ts
    {
      tab: "Items",
      row: 12,
      id: "milk",
      field: "active",
      severity: "error",
      code: "invalid_boolean",
      message: "El campo active debe ser true/false o equivalente válido."
    }
    ```

### Tabs MVP

- `Items`: catálogo de cosas posibles.
- `Inventory`: stock actual en casa.
- `Recipes`: recetas propias.
- `RecipeItems`: relación normalizada entre recetas e items.

### Tabs futuras

- `ShoppingList`: lista de compras manual/generada.
- `History`: historial de recetas cocinadas y consumos.
- `Rules`: reglas de repetición, límites, preferencias temporales o dietarias.
- `Settings`: configuración personal.

No crear estas tabs en el MVP salvo decisión explícita futura.

### Headers exactos MVP

Items:

`id`, `name`, `kind`, `cat`, `unit`, `img`, `market`, `storage`, `diet`, `taste`, `base`, `low`, `notes`, `active`

Inventory:

`itemId`, `quantity`, `dueDate`, `notes`, `updatedAt`, `active`

ItemPrices:

`itemId`, `market`, `price`, `currency`, `quantity`, `unit`, `updatedAt`, `notes`, `active`

Recipes:

`id`, `name`, `description`, `servings`, `time`, `difficulty`, `meal`, `occasion`, `instructions`, `img`, `notes`, `active`

RecipeItems:

`recipeId`, `itemId`, `quantity`, `unit`, `requirement`, `groupId`, `groupRule`, `notes`

### Reglas de edición manual

Generales:

- Se puede editar contenido manualmente en Sheets.
- No cambiar nombres de tabs MVP.
- No borrar ni renombrar headers existentes.
- Se pueden agregar columnas extra manuales.
- Apps Script debe ignorar columnas que no conoce y preservarlas.
- No editar ids usados por relaciones salvo corrección consciente.

Por tab:

- `Items`: mantener `id` estable, único y en `snake_case`; usar `active=false` para ocultar sin borrar.
- `Inventory`: tab de edición diaria; `quantity=0` significa faltante/candidato de compra; no usar `itemId` inexistente.
- `Recipes`: no cambiar `id` si ya tiene `RecipeItems`; usar `active=false` para ocultar.
- `RecipeItems`: tab técnica; `recipeId` y `itemId` deben existir; `requirement` solo acepta `required`, `optional` o `base`.

### Plan de seed

No crear seed files en esta etapa. El seed real lo cargará Ángela manualmente cuando la Sheet/app base esté armada.

Objetivo del seed manual futuro:

- Probar una receta que entre en "qué puedo cocinar".
- Probar una receta que entre en "me falta poco".
- Probar una receta `blocked`.
- Probar una receta con optional faltante.
- Probar una receta con supply faltante que no bloquea.
- Probar low stock sin bloquear disponibilidad.
- Probar tool required faltante que bloquea.

Items posibles de apoyo, no definitivos:

| id | name | kind | cat | unit | market | storage | diet | taste | base | low | notes | active |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `egg` | Huevo | ingredient | egg | unit | super | fridge | vegetarian,protein,animal | neutral | false | 3 |  | true |
| `onion` | Cebolla | ingredient | vegetable | unit | verdulería | basket | vegan | savory | false | 1 |  | true |
| `tuna_can` | Atún en lata | ingredient | canned | can | super | pantry | protein,animal | salty | false | 1 |  | true |
| `tart_dough` | Tapa de tarta | ingredient | dough | unit | super | fridge | vegetarian,gluten,carb | neutral | false | 1 |  | true |
| `salt` | Sal | ingredient | seasoning | g | super | spice_rack | vegan | salty | true | 0 | básico | true |
| `oregano` | Orégano | ingredient | seasoning | g | dietética | spice_rack | vegan | savory | true | 0 | básico | true |
| `oil` | Aceite | ingredient | oil | ml | super | pantry | vegan | neutral | true | 0 | básico | true |
| `oven` | Horno | tool | appliance | unit |  | kitchen |  |  | false |  |  | true |
| `minipimer` | Minipimer | tool | appliance | unit |  | cabinet |  |  | false |  |  | true |
| `pan` | Sartén | tool | cookware | unit |  | kitchen |  |  | false |  |  | true |
| `parchment_paper` | Papel manteca | supply | baking | unit | super | pantry |  |  | false | 1 |  | true |
| `freezer_bag` | Bolsa freezer | supply | storage | unit | super | pantry |  |  | false | 1 |  | true |
| `cooked_rice` | Arroz cocido | prep | cooked | portion |  | fridge | vegan,carb | neutral | false | 0 | sobra/prep | true |

Recetas candidatas para seed manual futuro:

- Empanadas de atún: buena para probar `tuna_can`, `tart_dough`, `onion`, `base` como sal/orégano/aceite, tool `oven` y supply `parchment_paper`.
- Tortilla: buena para probar huevos, sartén, básicos y un caso simple de receta disponible o low stock.
- Tarta de verduras: buena para probar horno required y varios required/base.
- Arroz salteado: buena para probar un `prep` como `cooked_rice`, sartén y optional faltante.
- Sopa crema: buena para probar tool required como `minipimer`.
- Guiso simple: buena para probar varios ingredientes, low stock y caso `blocked` si faltan 2 o más required/base.

La lista anterior es guía para cuando se cargue el seed; no obliga a usar esas recetas exactas.

## Paso 7 - Plan de Apps Script

- [x] Definir estructura esperada tomando Armaduki como referencia.
  - Tomar Armaduki como referencia operativa, no como copia literal.
  - Mantener `Code.gs` versionado en el repo y deploy manual por ahora: Ángela copia el contenido actualizado a Apps Script y despliega nueva versión.
  - No usar `clasp` en el MVP; queda como mejora post-MVP si copiar/pegar empieza a molestar o el script crece a varios archivos.
  - Estructura esperada inicial dentro de un solo `Code.gs`:
    - config/schema: constantes de tabs, headers y acciones.
    - helpers de output: respuestas JSON consistentes.
    - helpers de Sheets: abrir planilla, crear tabs, asegurar headers, leer por headers normalizados y escribir filas.
    - parsers: strings, listas comma-separated, booleans, números y fechas simples si hacen falta.
    - validadores: campos obligatorios, enums, referencias entre tabs, duplicados y filas mal formadas.
    - lectores/repositorios simples: `readItems`, `readInventory`, `readRecipes`, `readRecipeItems`.
    - lógica de disponibilidad: `getAvailableRecipes` y helpers de faltantes.
    - writes: `updateInventoryItem`, `cookRecipe`, `addItem`, `addRecipe`, `addRecipeItem`.
    - router: `doGet` y `doPost` con acciones por `action`.
  - Mejoras sobre Armaduki para este proyecto:
    - Usar siempre `jsonOutput`, también para acciones de escritura.
    - Devolver shape consistente `{ ok, data, errors, meta }`.
    - No borrar filas desde API en el MVP; ocultar/desactivar con `active=false`.
    - Centralizar parsing y validaciones en Apps Script para que el frontend reciba datos normalizados.
    - Mantener deploy notes claras al estilo Armaduki.
- [x] Definir `Code.gs` versionado dentro del repo cuando empiece implementación.
  - Cuando empiece la implementación de Apps Script, crear `apps-script/Code.gs`.
  - Crear también `apps-script/README.md` con pasos de deploy manual al estilo Armaduki.
  - `apps-script/Code.gs` será la fuente versionada del repo.
  - En Apps Script remoto, Ángela pegará manualmente el contenido actualizado de `apps-script/Code.gs`.
  - Para el MVP, manejar `SPREADSHEET_ID` como en Armaduki: placeholder en el repo y valor real solo en Apps Script remoto.
  - Placeholder sugerido: `const SPREADSHEET_ID = 'PASTE_SPREADSHEET_ID_HERE';`.
  - No crear todavía `apps-script/` hasta empezar implementación real.
  - `PropertiesService` queda post-MVP/opcional, no para el primer Apps Script.
- [x] Definir constantes de tabs y headers.
  - En el futuro `apps-script/Code.gs`, los nombres de tabs MVP deben declararse como constantes:
    ```js
    const ITEMS_SHEET_NAME = 'Items';
    const INVENTORY_SHEET_NAME = 'Inventory';
    const RECIPES_SHEET_NAME = 'Recipes';
    const RECIPE_ITEMS_SHEET_NAME = 'RecipeItems';
    ```
  - Los headers canónicos deben declararse como arrays:
    ```js
    const ITEMS_HEADERS = [
      'id',
      'name',
      'kind',
      'cat',
      'unit',
      'img',
      'market',
      'storage',
      'diet',
      'taste',
      'base',
      'low',
      'notes',
      'active',
    ];

    const INVENTORY_HEADERS = [
      'itemId',
      'quantity',
      'dueDate',
      'notes',
      'updatedAt',
      'active',
    ];

    const ITEM_PRICES_HEADERS = [
      'itemId',
      'market',
      'price',
      'currency',
      'quantity',
      'unit',
      'updatedAt',
      'notes',
      'active',
    ];

    const RECIPES_HEADERS = [
      'id',
      'name',
      'description',
      'servings',
      'time',
      'difficulty',
      'meal',
      'occasion',
      'instructions',
      'img',
      'notes',
      'active',
    ];

    const RECIPE_ITEMS_HEADERS = [
      'recipeId',
      'itemId',
      'quantity',
      'unit',
      'requirement',
      'groupId',
      'groupRule',
      'notes',
    ];
    ```
  - Esos nombres de tabs y headers son canónicos para el MVP.
  - Apps Script debe leer por headers normalizados, no por posición.
  - `ensureSchema()` puede agregar headers faltantes al final.
  - `ensureSchema()` no debe borrar, renombrar ni reordenar columnas existentes.
  - Columnas extra manuales se preservan e ignoran si la app no las conoce.
- [x] Definir `ensureSchema()` para crear tabs faltantes y agregar columnas faltantes sin borrar datos.
  - `ensureSchema()` se ejecuta al iniciar acciones importantes de Apps Script.
  - Crea solo las tabs MVP si faltan: `Items`, `Inventory`, `ItemPrices`, `Recipes` y `RecipeItems`.
  - No crea tabs post-MVP como `ShoppingList`, `History`, `Rules` o `Settings`.
  - Si una tab existe pero le faltan headers MVP, agrega esas columnas al final.
  - No borra datos.
  - No borra columnas extra manuales.
  - No reordena columnas existentes.
  - No renombra headers existentes.
  - Si encuentra headers duplicados, ambiguos o un schema imposible de corregir sin decidir por Ángela, reporta error de schema para revisión manual.
  - Shape sugerido de respuesta:
    ```js
    {
      ok: true,
      createdTabs: ['Items'],
      addedHeaders: {
        Inventory: ['updatedAt'],
      },
      errors: [],
    }
    ```
- [x] Definir lectura por headers normalizados, no por índices fijos.
  - Apps Script nunca debe leer por posición fija tipo "columna A = id".
  - Primero debe armar un `headerMap` desde la fila 1 de cada tab.
  - Cada header se normaliza antes de comparar:
    - `trim()`.
    - minúsculas.
    - quitar espacios.
  - Ejemplos equivalentes para el mismo header lógico: `itemId`, `ItemId`, `item id`, ` itemId `.
  - La app accede por nombre lógico normalizado, por ejemplo `headerMap.itemid`, `headerMap.quantity` o `headerMap.updatedat`.
  - Si las columnas se reordenan manualmente, la lectura no debe romperse.
  - Si hay columnas extra, se ignoran.
  - Si falta un header MVP requerido, se reporta error de schema.
  - Si hay dos headers que normalizan igual, por ejemplo `itemId` y `item id`, se reporta error de schema por ambigüedad.
  - No hacer traducciones ni aliases semánticos de headers en el MVP: `producto` no equivale a `itemId`.
- [x] Definir servicios/repositorios si el script crece; arrancar simple si entra en un `Code.gs`.
  - Para el MVP, arrancar con un solo `apps-script/Code.gs`.
  - No crear carpetas ni múltiples archivos de Apps Script todavía.
  - Dentro de `Code.gs`, ordenar por bloques:
    - config/schema.
    - output/errors.
    - sheet helpers.
    - parsers.
    - validators.
    - readers.
    - availability logic.
    - writes.
    - router `doGet` / `doPost`.
  - No crear clases ni repositorios formales de entrada.
  - Si el script crece, separar mentalmente en servicios/repositorios, pero pueden seguir siendo funciones dentro del mismo archivo.
  - Nombres simples esperados: `readItems()`, `readInventory()`, `readRecipes()`, `readRecipeItems()`, `validateReferences()`, `buildAvailability()`, `updateInventoryItem()` y `cookRecipe()`.
  - Criterios para extraer o reorganizar:
    - una función supera aproximadamente 80-100 líneas.
    - hay lógica duplicada.
    - disponibilidad o cooking se vuelve difícil de leer.
    - los tests manuales se vuelven confusos.
- [x] Definir endpoints/acciones.
  - Para el MVP, usar un solo endpoint web de Apps Script con acciones por `action`.
  - No usar URLs REST separadas tipo `/items` o `/recipes`; Apps Script se maneja mejor con `action`.
  - `doGet(e)` acepta acciones de lectura por query param, por ejemplo `?action=getItems` o `?action=getAvailableRecipes`.
  - `doPost(e)` acepta JSON con `action` y `payload`.
  - Ejemplo de body para escritura:
    ```json
    {
      "action": "updateInventoryItem",
      "payload": {
        "itemId": "egg",
        "quantity": 6
      }
    }
    ```
  - Acciones `GET` de lectura:
    - `migrateSchema`: corre `ensureSchema()` y devuelve qué creó/agregó; acción manual/de mantenimiento.
    - `getItems`.
    - `getInventory`.
    - `getRecipes`.
    - `getRecipeItems`.
    - `getAvailableRecipes`.
    - `getShoppingListCandidates`.
  - Acciones `POST` de escritura:
    - `updateInventoryItem`.
    - `cookRecipe`.
    - `addItem`.
    - `addRecipe`.
    - `addRecipeItem`.
  - Todas las acciones devuelven JSON con shape consistente `{ ok, data, errors, meta }`.
  - Acción desconocida devuelve `ok: false` con error `unknown_action`.
- [x] Definir parsing de Sheets.
  - El parsing convierte Sheets crudo en datos normalizados, sin mezclar disponibilidad ni UI.
  - Leer filas por `headerMap`, no por índices.
  - Ignorar filas totalmente vacías.
  - Para filas activas, parsear campos según tipo:
    - string: `trim()`.
    - lista comma-separated: split por coma, trim y descarte de vacíos.
    - boolean: reglas boolean ya definidas.
    - number: reglas numéricas ya definidas.
  - Defaults seguros:
    - `active` vacío equivale a `true`.
    - `Items.base` vacío equivale a `false`.
    - `Items.low` vacío equivale a `0`.
    - `RecipeItems.requirement` vacío equivale a `required`.
  - No adivinar valores raros; si algo no parsea, se reporta error de datos.
  - El parsing devuelve filas válidas normalizadas, filas salteadas y errores por fila.
  - La validación relacional viene después: ids duplicados, referencias rotas, quantity según `Items.kind`, unidades, etc.
  - Shape mental:
    ```js
    {
      rows: [],
      errors: [],
      meta: {
        tab: 'Items',
        parsedRows: 20,
        skippedEmptyRows: 3,
      },
    }
    ```
  - Por tab:
    - `Items`: catálogo base, listas `market`/`diet`/`taste`, booleans `base`/`active`, number `low`.
    - `Inventory`: stock actual, `quantity`, `dueDate` opcional, `updatedAt` opcional, `active`.
  - `Recipes`: ficha de receta, `servings`/`time` opcionales, lista `meal`, `occasion`, `active`.
    - `RecipeItems`: vínculos receta-item, `quantity`, `unit`, `requirement`; validación decide después si `quantity` es obligatoria según `Items.kind`.
- [x] Definir validaciones.
  - Las validaciones corren después del parsing.
  - Parsing entiende tipos; validación entiende reglas del modelo.
  - Validaciones de schema:
    - existen las tabs MVP esperadas.
    - existen los headers MVP requeridos.
    - no hay headers duplicados o ambiguos tras normalizar.
  - Validaciones de `Items`:
    - `id`, `name`, `kind`, `cat` y `unit` son requeridos.
    - `id` debe ser único.
    - `kind` solo acepta `ingredient`, `tool`, `supply` o `prep`.
    - `low` debe ser número `>= 0`.
    - `img` nunca bloquea parsing ni disponibilidad.
  - Validaciones de `Inventory`:
    - `itemId` es requerido y debe existir en `Items.id`.
    - solo puede haber una fila activa por `itemId`.
    - `quantity` debe ser número `>= 0`.
    - `quantity=0` es válido y significa faltante/candidato de compra.
  - Validaciones de `Recipes`:
    - `id` y `name` son requeridos.
    - `id` debe ser único.
    - una receta activa sin `RecipeItems` queda como `unavailable` o warning/error de datos.
  - Validaciones de `RecipeItems`:
    - `recipeId` debe existir en `Recipes.id`.
    - `itemId` debe existir en `Items.id`.
    - `requirement` solo acepta `required`, `optional` o `base`.
    - duplicado `recipeId + itemId` se reporta como warning/error de datos.
  - Validación de unidades:
    - si la unidad efectiva de receta e inventario no coincide, se reporta warning/error.
    - no hay conversión avanzada de unidades en el MVP.
  - Las validaciones no deben romper toda la app: reportan errores por fila/modelo y usan lo válido cuando sea posible.
  - Errores bloqueantes: headers faltantes, ids duplicados, referencias rotas importantes y datos necesarios inválidos.
  - Warnings: item inactivo referenciado, supply faltante, optional faltante y columnas extra ignoradas.
- [x] Definir shape de respuestas.
  - Todas las acciones Apps Script devuelven JSON con shape consistente:
    ```js
    {
      ok: true,
      data: {},
      errors: [],
      meta: {},
    }
    ```
  - `ok=false` solo cuando la acción no puede cumplir su objetivo.
  - Si hay datos válidos con warnings/errores localizados, devolver `ok=true` y reportar problemas en `errors`.
  - Ejemplo de éxito completo:
    ```js
    {
      ok: true,
      data: {
        items: [],
      },
      errors: [],
      meta: {
        action: 'getItems',
        timestamp: '2026-06-16T22:00:00.000Z',
      },
    }
    ```
  - Ejemplo de éxito parcial:
    ```js
    {
      ok: true,
      data: {
        items: [],
      },
      errors: [
        {
          tab: 'Items',
          row: 12,
          id: 'milk',
          field: 'active',
          severity: 'error',
          code: 'invalid_boolean',
          message: 'El campo active debe ser true/false o equivalente válido.',
        },
      ],
      meta: {
        action: 'getItems',
        hasWarnings: true,
      },
    }
    ```
  - Ejemplo de error bloqueante:
    ```js
    {
      ok: false,
      data: null,
      errors: [
        {
          severity: 'error',
          code: 'missing_required_header',
          message: 'Falta el header itemId en Inventory.',
        },
      ],
      meta: {
        action: 'getInventory',
      },
    }
    ```
- [x] Definir manejo de errores.
  - Apps Script siempre responde JSON, incluso en errores.
  - Cada acción va envuelta en `try/catch`.
  - Errores esperados se devuelven como errores controlados:
    - `unknown_action`.
    - `invalid_json`.
    - `missing_action`.
    - `missing_required_header`.
    - `invalid_boolean`.
    - `invalid_number`.
    - `missing_required_field`.
    - `duplicate_id`.
    - `broken_reference`.
    - `unit_mismatch`.
  - Errores inesperados devuelven:
    - `ok: false`.
    - `code: "internal_error"`.
    - mensaje genérico para UI.
    - detalle técnico mínimo en `meta.debug` solo si estamos en modo debug/manual, no por defecto.
  - Severidades:
    - `error`: rompe esa fila, acción o parte del modelo.
    - `warning`: se puede seguir, pero conviene mostrarlo.
  - La app no debe caerse por una fila mala; solo por problemas bloqueantes de schema/config o errores inesperados.
  - Para escrituras:
    - validar antes de escribir.
    - si falla validación, no escribir nada.
    - si escribe, devolver lo actualizado o al menos `updatedItem`.
  - Para `cookRecipe`:
    - si falta stock requerido o hay unidades incompatibles, no descontar nada.
    - evitar escrituras parciales.
  - Errores de datos se reportan para corregir la Sheet; errores técnicos bloquean la acción sin filtrar detalles sensibles.
- [x] Definir variables/config necesarias.
  - Link publicado de la Sheet actual, guardado como referencia de datos/config futura: `https://docs.google.com/spreadsheets/d/e/2PACX-1vTdagc5dO9GtjCzNxVwO_m0ONQUCUutknBO2eIWTA1y8PfQWq0U9Sue-67vZqipV5pENJitt9VyziMU/pubhtml`.
  - No usar este link publicado como reemplazo automático del `SPREADSHEET_ID` interno de Apps Script.
  - En el MVP, el `SPREADSHEET_ID` queda como placeholder en `Code.gs` para que Ángela lo complete manualmente en Apps Script remoto, igual que en Armaduki.
  - `PropertiesService` queda post-MVP/opcional.
  - Cuando se implemente frontend, definir `VITE_APPS_SCRIPT_URL` recién cuando exista un web app `/exec`.
  - Apps Script futuro:
    - `SPREADSHEET_ID`: placeholder en `Code.gs`, valor real solo en Apps Script remoto.
    - `DEBUG_MODE`: `false` por defecto; usar solo para pruebas manuales si hace falta.
  - Frontend futuro:
    - `.env` existe como archivo local de configuración.
    - `VITE_APPS_SCRIPT_URL`: URL `/exec` del web app cuando exista deploy.
    - Crear `.env.example` recién cuando exista frontend/scaffold.
  - No usar todavía:
    - `PropertiesService`.
    - `clasp`.
    - envs de Vercel/deploy.
    - secretos reales en el repo.
  - No leer ni exponer contenido real de `.env` en documentación o respuestas.
  - En `apps-script/Code.gs` futuro:
    ```js
    const SPREADSHEET_ID = 'PASTE_SPREADSHEET_ID_HERE';
    const DEBUG_MODE = false;
    ```
  - En `.env.example` futuro:
    ```env
    VITE_APPS_SCRIPT_URL=
    ```
- [x] Definir notas de deploy y prueba manual del web app.
  - Cuando exista `apps-script/Code.gs`, Ángela copia su contenido al Apps Script remoto.
  - Mantener el `SPREADSHEET_ID` real solo en Apps Script remoto.
  - Crear una nueva versión del deployment del web app.
  - Seguir usando la misma URL `/exec` si no cambia.
  - Probar manualmente acciones `GET`:
    - `?action=migrateSchema`.
    - `?action=getItems`.
    - `?action=getInventory`.
    - `?action=getRecipes`.
    - `?action=getRecipeItems`.
    - `?action=getAvailableRecipes`.
  - Probar acciones `POST` después:
    - `updateInventoryItem`.
    - `cookRecipe` recién cuando stock, unidades y descuentos estén listos.
  - Confirmar que todas las respuestas devuelvan `{ ok, data, errors, meta }`.
  - Si cambia la URL `/exec`, actualizar `VITE_APPS_SCRIPT_URL` en `.env`.
  - No hacer deploy automático ni usar `clasp` en el MVP.

### Acciones/API futuras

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

Responsabilidades de Apps Script:

- Leer tabs de Google Sheets.
- Normalizar filas.
- Parsear comma-separated de `market`, `diet`, `taste` y `Recipes.meal`.
- Parsear booleans.
- Parsear números.
- Validar referencias entre tabs.
- Calcular disponibilidad si se decide centralizar esa lógica en backend.
- Escribir cambios de inventario.
- Devolver JSON consistente.
- Evitar filtrar detalles internos de la planilla al frontend.

Responsabilidades del frontend:

- Consumir endpoints de Apps Script.
- Mostrar estados de app.
- No escribir directamente en Sheets.
- No duplicar parsing complejo si Apps Script ya normaliza.

## Paso 8 - Plan de frontend

- [x] Definir estructura esperada tomando YPF, Mastercard y Armaduki como referencias.
  - Usar Armaduki como base de scaffold/deploy porque ya funciona con Vercel y tiene `apps-script/`.
  - Usar Mastercard como referencia principal de simplicidad, control manual y store entendible.
  - Usar YPF solo como referencia menor para convenciones puntuales como `base: './'`, aliases simples o separación de carpetas.
  - No copiar la abstracción de YPF ni su estructura de slices por defecto.
  - No copiar el store de Armaduki tal cual: funciona, pero concentra parsing, API, sync optimista, estado y dominio en un archivo grande.
  - Para Volko's Food, el API debe vivir en `services/`, no mezclado en el store.
  - El parsing fuerte queda en Apps Script; el frontend consume datos ya normalizados.
  - Store Zustand simple, estilo Mastercard: chico, explícito, sin slices al inicio.
  - Slices solo si el dominio crece y el store deja de ser cómodo de leer.
- [x] Confirmar Vite + React + TypeScript antes de scaffold.
  - Stack confirmado para el MVP frontend:
    - Vite.
    - React.
    - TypeScript.
  - Mantener Zustand simple solo si hace falta para estado compartido.
  - CSS Modules para UI visual/final.
  - Tailwind solo si se trabaja flujo/estructura UX.
  - No usar Next.js ni backend propio en el MVP.
  - No usar React Router al inicio; navegación interna simple.
  - Vite + React + TypeScript es consistente con Armaduki, Mastercard y YPF, deploya bien en Vercel y ayuda a tipar `Items`, `Inventory`, `ItemPrices`, `Recipes`, `RecipeItems` y estados de disponibilidad.
- [x] Configurar `base: './'` cuando se cree Vite.
  - `base: './'` es obligatorio en el scaffold.
  - En `vite.config.ts` futuro:
    ```ts
    export default defineConfig({
      plugins: [react()],
      base: './',
    });
    ```
  - Motivo: el build debe usar rutas relativas para evitar problemas en Vercel, previews, subrutas o archivos estáticos sin asumir raíz absoluta.
  - Cuando se cree Vite, revisar `vite.config.ts` antes de avanzar.
- [x] Definir aliases simples: `@`, `@assets`, `@components` si aportan claridad.
  - Usar pocos aliases y evitar repetir el nivel de abstracción de YPF.
  - Alias iniciales:
    - `@` -> `src`.
    - `@components` -> `src/components`.
  - `@assets` solo si aparece `src/assets` con assets propios reales.
  - No crear aliases de entrada para todo: evitar `@screens`, `@store`, `@utils`, `@types`, etc. mientras `@/...` alcance.
  - Si un área empieza a tener muchos imports repetidos, recién ahí evaluar otro alias.
  - Config futura:
    ```ts
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
        '@components': path.resolve(__dirname, './src/components'),
        '@assets': path.resolve(__dirname, './src/assets'),
      },
    }
    ```
- [x] Definir rutas/pantallas MVP.
  - Como el MVP no usa React Router, hablar de vistas internas y no de rutas reales.
  - Esta definición sirve como base inicial y puede ajustarse cuando el flujo esté más claro.
  - Vistas internas MVP:
    - `home`: pantalla principal, "qué puedo comer hoy".
    - `available`: recetas disponibles ahora.
    - `almost`: "me falta poco".
    - `inventory`: inventario actual.
    - `recipeDetail`: detalle de receta seleccionada.
    - `cookRecipe`: revisión editable antes de cocinar/descontar.
    - `shoppingCandidates`: candidatos de compra/reposición.
  - Navegación:
    - usar `currentView` en el store.
    - usar `selectedRecipeId` para detalle/cocinar.
    - no usar URLs tipo `/recipes/:id` en MVP.
    - usar botones/tabs internos para moverse.
    - React Router queda post-MVP si hacen falta deep links o URLs compartibles.
  - Archivos sugeridos:
    ```txt
    screens/
      HomeScreen.tsx
      AvailableRecipesScreen.tsx
      AlmostRecipesScreen.tsx
      InventoryScreen.tsx
      RecipeDetailScreen.tsx
      CookRecipeScreen.tsx
      ShoppingCandidatesScreen.tsx
    ```
- [x] Definir tipos antes de componentes.
  - Antes de crear pantallas/componentes, crear `src/types/` y `src/consts/`.
  - Tipar primero el contrato de dominio/API, no props visuales de UI.
  - Los tipos del frontend deben reflejar lo que Apps Script ya normaliza.
  - Todos los tipos compartidos deben vivir en `src/types/`.
  - Todas las constantes compartidas deben vivir en `src/consts/`.
  - Evitar tipos definidos dentro de componentes, stores o services.
  - Solo permitir tipos locales fuera de `src/types/` si son ultra específicos de un archivo y hay una justificación muy clara.
  - En `src/types/` y `src/consts/`, usar comentarios breves donde ayuden a entender reglas de negocio o contratos con Sheets/Apps Script.
  - Agrupar y ordenar tipos/constantes por dominio: API, items, inventory, recipes, availability y navigation.
  - Regla de orden: tipos de dominio primero, API después, navegación/estado de app después, componentes al final.
  - No inventar props complejas antes de tener clara la pantalla real.
  - Archivos sugeridos:
    ```txt
    src/types/
      api.ts
      item.ts
      inventory.ts
      recipe.ts
      availability.ts
      navigation.ts
      index.ts

    src/consts/
      api.ts
      items.ts
      inventory.ts
      recipes.ts
      availability.ts
      navigation.ts
      index.ts
    ```
  - Tipos mínimos:
    ```ts
    export type ItemKind = 'ingredient' | 'tool' | 'supply' | 'prep';

    export type RecipeRequirement = 'required' | 'optional' | 'base';

    export type AvailabilityState =
      | 'available'
      | 'missing_base_only'
      | 'missing_optional_only'
      | 'missing_few'
      | 'blocked'
      | 'unavailable';

    export type AppView =
      | 'home'
      | 'available'
      | 'almost'
      | 'inventory'
      | 'recipeDetail'
      | 'cookRecipe'
      | 'shoppingCandidates';
    ```
  - También definir antes de componentes: `Item`, `InventoryItem`, `Recipe`, `RecipeItem`, `AvailableRecipe`, `DataIssue` y `ApiResponse<T>`.
- [x] Definir services/api.
  - Toda llamada a Apps Script vive en `src/services/`.
  - El store no hace `fetch` directo.
  - Los componentes no hacen `fetch` directo.
  - `services` recibe y retorna tipos desde `src/types/`.
  - `services` no maneja UI, pantallas ni navegación.
  - Archivos sugeridos:
    ```txt
    src/services/
      appsScriptClient.ts
      foodApi.ts
    ```
  - `appsScriptClient.ts`:
    - lee `VITE_APPS_SCRIPT_URL`.
    - arma URLs `GET` con `action`.
    - envía `POST` con `{ action, payload }`.
    - parsea JSON.
    - detecta errores de red o JSON inválido.
    - devuelve `ApiResponse<T>`.
  - `foodApi.ts`:
    - expone funciones de dominio: `getItems`, `getInventory`, `getItemPrices`, `getRecipes`, `getRecipeItems`, `getAvailableRecipes`, `updateInventoryItem` y `cookRecipe`.
    - no conoce detalles de UI.
    - no parsea Sheets crudo; Apps Script ya normaliza.
  - Regla clave: `services` es el límite entre frontend y Apps Script. Store y componentes consumen `foodApi`, nunca `fetch` directo.
- [x] Definir stores/slices si corresponde.
  - Usar un solo store Zustand en el MVP: `src/store/useStore.ts`.
  - No usar slices en el MVP.
  - No meter `fetch` directo en el store; el store llama a `foodApi`.
  - El store maneja estado de app, no parsing crudo de Sheets.
  - Mantenerlo estilo Mastercard: explícito, chico y fácil de seguir.
  - Estado mínimo:
    ```ts
    type StoreState = {
      currentView: AppView;
      selectedRecipeId: string | null;

      items: Item[];
      inventory: InventoryItem[];
      recipes: Recipe[];
      recipeItems: RecipeItem[];
      availableRecipes: AvailableRecipe[];

      isLoadingItems: boolean;
      isLoadingInventory: boolean;
      isLoadingRecipes: boolean;
      isLoadingRecipeItems: boolean;
      isLoadingAvailableRecipes: boolean;
      isSaving: boolean;
      error: DataIssue | null;
    };
    ```
  - Acciones mínimas:
    ```ts
    type StoreActions = {
      loadInitialData: () => Promise<void>;
      setView: (view: AppView) => void;
      selectRecipe: (recipeId: string | null) => void;
      updateInventoryItem: (payload: UpdateInventoryItemPayload) => Promise<void>;
      cookRecipe: (payload: CookRecipePayload) => Promise<void>;
      clearError: () => void;
    };
    ```
  - Pensar en slices recién si:
    - el store pasa aproximadamente 200 líneas.
    - hay mucha lógica mezclada de inventario/recetas/cooking.
    - las acciones se vuelven difíciles de ubicar.
    - aparecen estados independientes grandes.
- [x] Definir loading/error/empty states.
  - Separar claramente estado vacío de error:
    - estado vacío: la app cargó bien, pero no hay datos para mostrar.
    - error: la app no pudo cargar, guardar o interpretar algo obligatorio.
  - Estados mínimos del store:
    ```ts
    type AppStatusState = {
      isLoadingItems: boolean;
      isLoadingInventory: boolean;
      isLoadingRecipes: boolean;
      isLoadingRecipeItems: boolean;
      isLoadingAvailableRecipes: boolean;
      isSaving: boolean;
      error: string | null;
      dataIssues: DataIssue[];
      lastUpdatedAt: string | null;
    };
    ```
  - Los loading flags son por sección; no se guarda un `isLoading` global para evitar acoplar todas las acciones entre sí.
  - `isSaving`: actualización de stock, confirmación de cocinada u otra escritura.
  - `error`: error técnico o bloqueante, por ejemplo API caída, respuesta inválida, tab obligatoria faltante o header obligatorio faltante.
  - `dataIssues`: errores o warnings localizados de datos, por ejemplo filas mal formadas, referencias rotas o valores ambiguos.
  - `lastUpdatedAt`: timestamp opcional para mostrar cuándo se refrescaron los datos por última vez.
  - Empty states MVP:
    - sin `Items`: falta cargar el setup base.
    - sin `Inventory`: falta cargar stock actual.
    - sin `Recipes`: falta cargar recetas.
    - sin recetas disponibles: no hay recetas cocinables ahora.
    - sin recetas en "me falta poco": no hay recetas cercanas con un solo faltante.
    - sin candidatos de compra: no hay reposiciones sugeridas por ahora.
  - Reglas de UI:
    - no mostrar un estado vacío como error.
    - mostrar errores bloqueantes con acción de reintentar si aplica.
    - mostrar `dataIssues` como advertencias revisables sin romper toda la app cuando hay datos útiles.
    - durante `isSaving`, bloquear solo la acción en curso y no toda la navegación salvo que sea necesario.
    - si una escritura falla, conservar el estado visible anterior y permitir reintentar.
- [x] Definir criterio responsive: mobile-first y compatible con desktop desde el MVP.
- [x] Usar Tailwind para estructura/flujo si se trabaja UX.
  - Usar Tailwind para armar rápido estructura, flujo, layout base, pantallas funcionales y prototipos UX.
  - No usar Tailwind como sistema visual final por defecto.
  - Si una pantalla empieza como flujo UX, puede nacer en Tailwind y después pasar a CSS Modules cuando se trabaje la UI final.
- [x] Usar CSS Modules para UI visual/final.
  - Usar CSS Modules para componentes visuales definitivos, acabado de UI, estados interactivos y detalles de estilo.
  - Mantener estilos por componente o por pantalla según convenga, sin crear un sistema grande antes de necesitarlo.
  - Evitar mezclar lógica de negocio con estilos.

Estructura futura sugerida, a confirmar al scaffold:

```txt
src/
  app/
    App.tsx
  components/
    common/
    layout/
    inventory/
    recipes/
  screens/
    HomeScreen.tsx
    AvailableRecipesScreen.tsx
    AlmostRecipesScreen.tsx
    InventoryScreen.tsx
    RecipeDetailScreen.tsx
    CookRecipeScreen.tsx
    ShoppingCandidatesScreen.tsx
  consts/
    api.ts
    items.ts
    inventory.ts
    recipes.ts
    availability.ts
    navigation.ts
    index.ts
  services/
    appsScriptClient.ts
    foodApi.ts
  store/
    useStore.ts
  styles/
    global.css
    theme.css
  types/
    api.ts
    item.ts
    inventory.ts
    recipe.ts
    availability.ts
    navigation.ts
    index.ts
  utils/
    formatters.ts
```

Estructura raíz futura:

```txt
apps-script/
  Code.gs
  README.md

docs/
  TODO - MVP.md
  PROJECT_CONTEXT.md
  POST_MVP.md
```

Store MVP sugerido:

- `currentView`.
- `items`.
- `inventory`.
- `recipes`.
- `availableRecipes`.
- `selectedRecipeId`.
- Loading flags por sección, por ejemplo `isLoadingItems`, `isLoadingInventory` e `isLoadingAvailableRecipes`.
- `error`.
- Acciones simples: `loadInitialData`, `setView`, `selectRecipe`, `updateInventoryItem`, `cookRecipe`.

Pantallas MVP sugeridas:

- Inicio / "Qué puedo comer hoy".
- Recetas disponibles.
- Me falta poco.
- Detalle de receta.
- Inventario.
- Edición rápida de inventario.
- Candidatos de compra.
- Estados de carga, vacío y error.

Estados de app sugeridos:

- `booting`
- `loading_data`
- `ready`
- `empty_seed`
- `error`

## Paso 9 - Plan de implementación MVP

- [x] Crear scaffold mínimo cuando Ángela lo indique.
  - Se creó scaffold Vite + React + TypeScript.
  - Se configuró `base: './'`.
  - Se creó `.gitignore` con `.env` ignorado.
  - Se crearon `package.json`, lockfile, configs TypeScript/ESLint/Vite, `index.html` y `src/`.
  - Se creó una pantalla inicial mínima como estado vacío.
  - Se dejaron carpetas base: `app`, `assets`, `components`, `consts`, `screens`, `services`, `store`, `styles` y `types`.
  - No se creó Apps Script.
  - No se creó seed.
  - No se implementó lógica de datos.
- [x] Crear tipos de dominio.
  - Se creó `src/types/index.ts` con tipos compartidos del MVP.
  - Tipos base: `ItemKind`, `RecipeRequirement`, `AvailabilityState` y `AppView`.
  - Modelos: `Item`, `InventoryItem`, `Recipe`, `RecipeItem` y `AvailableRecipe`.
  - API/errores: `DataIssue`, `DataIssueSeverity`, `ApiResponseMeta` y `ApiResponse<TData>`.
  - Payloads: `UpdateInventoryItemPayload`, `CookRecipePayload` y `CookRecipeConsumptionOverride`.
  - No se agregaron tipos post-MVP de `ShoppingList`, `History`, `Rules`, sustituciones ni AI.
- [x] Crear cliente API hacia Apps Script.
  - Se creó `src/services/appsScriptClient.ts`.
  - Se creó `src/services/foodApi.ts`.
  - `appsScriptClient.ts` lee `VITE_APPS_SCRIPT_URL`.
  - `appsScriptClient.ts` arma requests `GET` con `action` por query param.
  - `appsScriptClient.ts` arma requests `POST` con `{ action, payload }` en body JSON.
  - `appsScriptClient.ts` usa `Content-Type: text/plain;charset=utf-8` para evitar preflight innecesario con Apps Script.
  - `appsScriptClient.ts` normaliza errores de URL faltante, URL inválida, HTTP, JSON inválido, response shape inválido, timeout y red.
  - `foodApi.ts` expone `getItems`, `getInventory`, `getItemPrices`, `getRecipes`, `getRecipeItems`, `getAvailableRecipes`, `updateInventoryItem` y `cookRecipe`.
  - El cliente no calcula disponibilidad, no parsea Sheets crudo y no toca UI.
  - Se agregó tipado explícito de `VITE_APPS_SCRIPT_URL` en `src/vite-env.d.ts`.
- [x] Crear `apps-script/Code.gs` MVP.
  - Se creó `apps-script/Code.gs`.
  - Mantiene `SPREADSHEET_ID = 'PASTE_SPREADSHEET_ID_HERE'`.
  - Define constantes de tabs y headers MVP.
  - Implementa `doGet(e)` y `doPost(e)` con acciones por `action`.
  - Implementa `migrateSchema`, `getItems`, `getInventory`, `getItemPrices`, `getRecipes`, `getRecipeItems`, `getAvailableRecipes`, `getShoppingListCandidates`, `updateInventoryItem`, `cookRecipe`, `addItem`, `addRecipe` y `addRecipeItem`.
  - Implementa `ensureSchema()` sin borrar, renombrar ni reordenar datos.
  - Lee Sheets por headers normalizados.
  - Parsea strings, listas comma-separated, booleans, números y fechas simples.
  - Valida ids, enums, duplicados, referencias y unidades.
  - Calcula disponibilidad MVP con estados `available`, `missing_base_only`, `missing_optional_only`, `missing_few`, `blocked` y `unavailable`.
  - `cookRecipe` valida antes de escribir y evita descuentos parciales.
  - Todas las acciones devuelven `{ ok, data, errors, meta }`.
  - Se verificó sintaxis local copiando temporalmente a `.js` y corriendo `node --check`.
- [x] Crear `apps-script/README.md` con deploy manual.
  - Se creó `apps-script/README.md`.
  - Documenta deploy manual copiando `apps-script/Code.gs` al Apps Script remoto.
  - Aclara que el `SPREADSHEET_ID` real se mantiene solo en Apps Script remoto.
  - Documenta configuración esperada del web app.
  - Documenta pruebas manuales para `migrateSchema`, lecturas, `updateInventoryItem` y `cookRecipe`.
  - Lista actions disponibles y shape `{ ok, data, errors, meta }`.
  - Documenta schema MVP de `Items`, `Inventory`, `ItemPrices`, `Recipes` y `RecipeItems`.
  - Deja `clasp` y `PropertiesService` como post-MVP.
- [x] Leer `Items` desde Apps Script en el frontend.
  - Se instaló Zustand para el store MVP.
  - Se creó `src/store/useStore.ts`.
  - Se creó `src/screens/DebugScreen.tsx` como pantalla temporal de validación de datos.
  - `DebugScreen` usa Tailwind porque es flujo/debug, no UI final.
  - `App.tsx` monta `DebugScreen`.
  - `useStore.loadItems()` llama a `foodApi.getItems()`.
  - El store guarda `items`, `isLoadingItems`, `error`, `dataIssues`, `lastUpdatedAt` y `hasLoadedItems`.
  - La pantalla muestra loading, error, empty state, issues de datos y tabla simple de items.
  - En este paso solo se conectó `Items`; el resto del modelo se conectó en pasos posteriores.
- [x] Cargar `Inventory`.
  - Se agregó `inventory` al store oficial.
  - Se agregó `hasLoadedInventory`.
  - Se agregó `isLoadingItems` e `isLoadingInventory` para que las lecturas no se pisen.
  - Se agregó `useStore.loadInventory()`, que llama a `foodApi.getInventory()`.
  - `DebugScreen` carga `Inventory` al montar.
  - `DebugScreen` muestra loading, empty state y tabla simple de `Inventory`.
  - No se agregó edición manual de inventario todavía.
  - No se resolvió visualmente `Inventory.itemId` contra `Items.name` todavía.
- [x] Evaluar/crear acción `getInitialData` para carga batch cuando convenga.
  - No usar `getInitialData` como regla para todas las pantallas.
  - En la app real, cada pantalla debe cargar lo que necesita.
  - Home debería traer solo lo necesario para su flujo, no todo el modelo por defecto.
  - `DebugScreen` puede seguir cargando endpoints por separado para aislar fallas.
  - `getInitialData` puede servir para reducir requests en debug, arranque controlado o pantallas que realmente necesiten `Items`, `Inventory`, `ItemPrices`, `Recipes`, `RecipeItems` y disponibilidad juntos.
  - El store puede mantener acciones separadas (`loadItems`, `loadInventory`, etc.) y sumar una acción batch (`loadInitialData`) sin ensuciar el diseño.
  - Decisión de cierre MVP: no crear batch global todavía; auditar performance post-MVP antes de cambiar el patrón por pantalla.
- [x] Cargar `Recipes`.
  - Se agregó `recipes` al store oficial.
  - Se agregó `hasLoadedRecipes`.
  - Se agregó `isLoadingRecipes` para mantener lectura separada.
  - Se agregó `useStore.loadRecipes()`, que llama a `foodApi.getRecipes()`.
  - `DebugScreen` carga `Recipes` al montar.
  - `DebugScreen` muestra loading, empty state y tabla simple de `Recipes`.
  - Se verificará con la receta manual inicial `toast` / `Tostadas` cargada en la Sheet real.
  - La disponibilidad se conecta después como dato derivado oficial en `availableRecipes`.
- [x] Cargar `RecipeItems`.
  - Se agregó `recipeItems` al store oficial.
  - Se agregó `hasLoadedRecipeItems`.
  - Se agregó `isLoadingRecipeItems` para mantener lectura separada.
  - Se agregó `useStore.loadRecipeItems()`, que llama a `foodApi.getRecipeItems()`.
  - `DebugScreen` carga `RecipeItems` al montar.
  - `DebugScreen` muestra loading, empty state y tabla técnica de `RecipeItems`.
  - La tabla muestra `recipeId`, `itemId`, `quantity`, `unit`, `requirement`, `groupId`, `groupRule` y `notes`.
  - La disponibilidad se conecta después como dato derivado oficial en `availableRecipes`.
- [x] Validar referencias básicas.
  - Apps Script ya valida referencias con `validateModel()`.
  - `DebugScreen` muestra errores de referencias rotas dentro de "Issues de datos".
  - Prueba real: se cargó temporalmente `RecipeItems.itemId=fake_item` y Debug mostró `broken_reference: RecipeItems.itemId no existe en Items: fake_item`.
  - Queda validado el circuito Sheets -> Apps Script -> frontend para errores básicos de referencia.
- [x] Calcular recetas disponibles.
  - Se agregó `availableRecipes` al store oficial.
  - Se agregó `hasLoadedAvailableRecipes`.
  - Se agregó `isLoadingAvailableRecipes`.
  - Se agregó `useStore.loadAvailableRecipes()`, que llama a `foodApi.getAvailableRecipes()`.
  - `DebugScreen` recalcula disponibilidad al montar y permite recalcular manualmente.
  - `DebugScreen` muestra una tabla técnica de disponibilidad con estado, faltantes, grupos alternativos, warnings y errores.
  - Esto no implementa todavía la UI final de "qué puedo cocinar"; deja listo el dato oficial para usarlo en esa pantalla.
- [x] Mostrar "qué puedo cocinar".
  - Se creó `src/screens/CookableRecipesScreen.tsx` como primera pantalla oficial.
  - La pantalla usa el dato oficial `availableRecipes` del store y llama a `useStore.loadAvailableRecipes()`.
  - Se consideran cocinables los estados `available` y `missing_optional_only`.
  - Se agregaron constantes `COOKABLE_AVAILABILITY_STATES` y `AVAILABILITY_STATE_LABELS` en `src/consts/index.ts`.
  - `App.tsx` abre "qué puedo cocinar" por defecto y mantiene `DebugScreen` accesible desde un selector temporal.
  - La pantalla muestra lista mobile-first de recetas listas, opcionales faltantes, warnings de supplies y bajo stock.
  - No se implementó todavía detalle de receta, faltantes completos, random ni cooking flow.
- [x] Mostrar "me falta poco".
  - Se implementó como sección inferior dentro de `CookableRecipesScreen`, no como pantalla separada.
  - Usa el mismo dato oficial `availableRecipes` y la misma carga `useStore.loadAvailableRecipes()`.
  - Filtra estados `missing_few` y `missing_base_only` con `ALMOST_COOKABLE_AVAILABILITY_STATES`.
  - Muestra el faltante principal: required, base o grupo alternativo `one_of`.
  - Mantiene warnings de supplies y bajo stock si aplican.
- [x] Mostrar detalle de receta.
  - Se creó `src/screens/RecipeDetailScreen.tsx` como vista interna sin React Router.
  - `CookableRecipesScreen` abre el detalle al tocar una receta.
  - `App.tsx` mantiene `selectedRecipeId` y permite volver a "Qué puedo cocinar".
  - El detalle carga `Items`, `Inventory`, `RecipeItems` y `availableRecipes` si todavía no están cargados.
  - Muestra metadata, estado de disponibilidad, requeridos, alternativas, opcionales, básicos/no descontables, tools, supplies, instrucciones, notas, faltantes y avisos.
  - No cocina ni descuenta inventario todavía; eso queda para el flujo de revisión editable y `cookRecipe`.
- [x] Mostrar faltantes.
  - Se creó `src/screens/ShoppingListScreen.tsx` como pantalla temporal de faltantes/reposición.
  - `App.tsx` agrega la vista `Faltantes` al selector temporal.
  - La pantalla carga `Items` e `Inventory` desde el store si todavía no están cargados.
  - La lógica vive en frontend por ahora y no requiere cambios en `apps-script/Code.gs`.
  - Filtra filas activas de `Inventory` cuyo `quantity <= Items.low`, cruzadas con `Items.active=true`.
  - Agrupa por `Items.market`; si un item tiene varios markets, aparece en cada grupo; si no tiene market, va a `Sin mercado`.
  - Muestra cantidad actual, low, unidad, lugar de guardado y notas.
  - Esta pantalla no resuelve faltantes por receta, alternativas ni lista de compras final; eso queda para `ShoppingList` post-MVP o `getShoppingListCandidates`.
- [x] Actualizar inventario manualmente.
  - Se agregó `useStore.updateInventoryItem()`, que usa `foodApi.updateInventoryItem()`.
  - La acción maneja `isSaving`, errores normalizados, actualiza `inventory` local y refresca `availableRecipes` si ya estaba cargado.
  - Se creó `src/components/InventoryQuantityEditor.tsx` para editar cantidad con soporte de coma o punto decimal.
  - `ShoppingListScreen` permite actualizar cantidad desde cada faltante.
  - Se creó `src/screens/InventoryScreen.tsx` para listar todos los items activos y actualizar stock aunque no estén en faltantes.
  - `App.tsx` agrega la vista temporal `Inventario`.
  - No se modificó `apps-script/Code.gs`; se reutiliza la acción existente `updateInventoryItem`.
- [x] Crear vista/formulario para agregar item.
  - Se creó `src/screens/AddItemScreen.tsx` como pantalla temporal `Agregar item`.
  - La pantalla usa Tailwind y permite cargar un item nuevo en `Items`.
  - El formulario pide primero `id` manual en `snake_case`, pensado para cargarlo en inglés; `name` no modifica el `id`.
  - `kind`, `cat`, `unit` y `storage` se cargan como selects simples.
  - `market`, `diet` y `taste` se cargan como multiselects por chips.
  - `img` queda como texto libre para permitir emoji, URL, asset local o varios iconos juntos.
  - Las opciones salen de `src/consts/index.ts` y se combinan con valores ya existentes en `Items`.
  - Al seleccionar markets, se muestran campos opcionales de precio por market y se guardan en `ItemPrices` si tienen precio.
  - Si `kind=prep`, `low` no se muestra en el alta rápida y se guarda como `0`.
  - Al entrar y al guardar correctamente, la pantalla scrollea arriba para mostrar el estado.
  - Después de validar localmente, se ocultan errores del formulario viejo mientras guarda para evitar flashes de duplicado.
  - Permite cargar stock inicial en `Inventory` en el mismo flujo mediante `updateInventoryItem`.
  - Stock inicial expone `quantity`, `dueDate` opcional y `notes`.
  - El stock inicial usa automáticamente `Items.unit` y `Items.storage`; no se exponen overrides en el alta rápida para evitar carga duplicada.
  - No se muestra `unit` ni `storage` como dato editable de `Inventory` en el alta rápida.
  - Después de guardar, queda en la misma pantalla y resetea el formulario para cargar otro item.
  - No se modificó `apps-script/Code.gs`; se reutiliza la acción existente `addItem`.
- [x] Mostrar revisión editable de consumos antes de confirmar una cocinada.
  - Se creó `src/screens/CookRecipeScreen.tsx` como paso previo a confirmar.
  - Se abre desde el detalle de receta con botón `Cocinar`.
  - Lista consumos reales descontables: `ingredient` y `prep` con `Items.base=false` y `RecipeItems.requirement` distinto de `base`.
  - Permite editar cantidades antes de confirmar.
  - Los opcionales disponibles tienen toggle para usarlos o no; si se desmarcan, se envían con cantidad `0` para evitar descuento automático.
  - Los grupos `one_of` obligan a elegir una opción cuando corresponde.
  - Items base, filas `requirement=base`, tools y supplies se muestran como contexto no descontable.
- [x] Cocinar receta y descontar inventario.
  - Se agregó `useStore.cookRecipe()`, que llama `foodApi.cookRecipe()`.
  - Al confirmar, el frontend envía `consumptionOverrides` con las cantidades revisadas.
  - Si Apps Script responde bien, el store actualiza `inventory` local con las filas devueltas.
  - El flujo queda bloqueado mientras guarda para evitar doble descuento accidental.
- [x] Calcular low stock.
  - El cálculo sigue siendo derivado de `Inventory.quantity <= Items.low`.
  - Después de cocinar, Apps Script devuelve `lowStockWarnings` para los items descontados que quedaron bajos.
  - El store refresca disponibilidad si ya estaba cargada, así `Qué puedo cocinar`, detalle, inventario y faltantes quedan basados en el stock actualizado.
- [x] Crear vista/formulario para agregar receta.
  - Se creó `src/screens/AddRecipeScreen.tsx` como pantalla temporal `Agregar receta`.
  - El formulario crea `Recipes` y varias filas de `RecipeItems` usando solo items existentes y activos.
  - `id` es manual, requerido, en `snake_case` y no se autogenera desde `name`.
  - `meal` se carga como multiselect; `difficulty` y `occasion` como selects simples.
  - Las opciones base viven en `src/consts/index.ts` y se combinan con valores ya existentes en `Recipes`.
  - Cada fila de item permite `itemId`, `quantity`, `unit`, `requirement`, `groupId` y `notes`.
  - Si `groupId` tiene valor, la UI fuerza `requirement=required` y envía `groupRule=one_of`.
  - Se agregó `useStore.addRecipeWithItems()`: guarda primero `Recipes`, luego `RecipeItems`, actualiza estado local y refresca disponibilidad si ya estaba cargada.
  - Al guardar correctamente, la app navega al detalle de la receta creada.
  - No se modificó `apps-script/Code.gs`; se reutilizan las acciones existentes `addRecipe` y `addRecipeItem`.
- [x] Preparar candidatos para lista de compras.
  - Para el MVP, la pantalla `Faltantes` cumple como candidatos básicos de reposición.
  - Se basa en `Inventory.quantity <= Items.low`, excluye lo que no aplica y agrupa por `Items.market`.
  - La `ShoppingList` real con flujo propio queda post-MVP en `docs/POST_MVP.md`.
- [x] Registrar decisiones/cambios importantes en "Pendiente de volcar a PROJECT_CONTEXT.md".
  - La cola quedó registrada en la sección "Pendiente de volcar a PROJECT_CONTEXT.md".
  - No se actualizó `docs/PROJECT_CONTEXT.md` porque solo se modifica cuando Ángela lo pide explícitamente.

## Paso 10 - QA del MVP

- [x] Testear `Items`.
- [x] Testear `Inventory`.
- [x] Testear `Recipes`.
- [x] Testear `RecipeItems`.
- [x] Testear disponibilidad.
  - Probado manualmente en la Sheet real y Debug: `available`, `missing_few`, `blocked`, blocked por tool y grupos alternativos con 1 opción, 2 opciones y 0 opciones disponibles.
  - Resultado reportado por Ángela: funcionó correctamente.
- [x] Testear cooking flow.
- [x] Testear low stock.
  - Probado manualmente por Ángela antes del cierre documental del MVP.
- [x] Testear errores de Apps Script.
- [x] Testear sheets vacíos/malformados.
- [x] Testear referencias rotas.
- [x] Definir pasos de prueba manual luego de cada cambio de código.
- [x] Correr `npm run build` y `npm run lint` solo antes de commit + push.

## Paso 11 - Cierre documental

- [x] Crear `docs/POST_MVP.md` como backlog separado para ideas y decisiones posteriores al MVP.
- [x] Completar decisiones técnicas ya tomadas.
- [x] Completar preguntas abiertas.
- [x] Completar riesgos.
- [x] Completar casos de prueba.
- [x] Completar Definition of Done.
- [x] Completar `docs/PROJECT_CONTEXT.md` con el estado inicial del proyecto.
- [x] Indicar próximo paso exacto para la próxima conversación.
- [x] Definir política de actualización de `docs/PROJECT_CONTEXT.md`.
- [x] Checkear tipos antes del cierre del MVP.
  - Revisar que los tipos compartidos vivan en `src/types/`.
  - Mover a `src/types/` cualquier tipo local que ya sea parte del modelo, navegación oficial, API, store o componentes reutilizables.
  - Permitir tipos locales solo si son privados de un archivo, temporales de UX/debug o extremadamente específicos.
  - Revisar especialmente `ActiveScreen` en `src/app/App.tsx`: puede quedar mientras sea navegación temporal, pero debe moverse o eliminarse si pasa a ser navegación oficial.
- [x] En futuras conversaciones, mantener este cierre actualizado en el TODO cuando cambien decisiones importantes.
  - Para la siguiente fase conviene crear un nuevo TODO separado y mantener este como cierre histórico del MVP.

## Decisiones técnicas ya tomadas

- `Items` es el catálogo maestro.
- `Inventory` es separado y representa stock actual.
- En el MVP, `Inventory` permite una sola fila activa por `itemId`; si un item no tiene fila activa, se considera sin stock para disponibilidad de recetas, pero no entra automáticamente a low stock ni a compras.
- `Inventory.itemId` debe referenciar exactamente un `Items.id`; el buscador puede usar `Items.name`, pero la relación interna siempre se guarda por `id`.
- Headers exactos de `Inventory`: `itemId`, `quantity`, `dueDate`, `notes`, `updatedAt`, `active`.
- Headers exactos de `ItemPrices`: `itemId`, `market`, `price`, `currency`, `quantity`, `unit`, `updatedAt`, `notes`, `active`.
- `Inventory.quantity` representa cantidad disponible actual; acepta decimales `>= 0`; `quantity=0` en una fila activa significa faltante/candidato de compra.
- En `Inventory`, `quantity` vacío, negativo, mal formateado o no numérico es error de datos en filas activas; las filas inactivas se ignoran.
- `Inventory` no guarda `unit` ni `storage`; la app usa siempre `Items.unit` y `Items.storage` como fuente única del MVP.
- `Inventory.dueDate` es opcional y `Inventory.updatedAt` puede completarlo Apps Script al escribir.
- `ItemPrices` guarda precios por `itemId` + `market`; permite un precio activo por item/market en el MVP.
- `ItemPrices.price` representa el precio total de una presentación; `quantity` y `unit` indican para cuánta cantidad aplica ese precio.
- El precio unitario es derivado: `ItemPrices.price / ItemPrices.quantity`.
- En UI, el precio unitario de `g`/`kg` se normaliza a `kg`; el de `ml`/`l` se normaliza a `l`.
- Low stock se calcula como `Inventory.quantity <= Items.low`, solo sobre filas activas de `Inventory`.
- Low stock cuenta como disponible si la cantidad alcanza para cocinar; solo genera `lowStockWarnings` y candidatos de compra/reposición.
- `Recipes` es la ficha legible del plato y no duplica ingredientes/items; la app reconstruye la receta completa con `Recipes` + `RecipeItems` + `Items`.
- Headers MVP de `Recipes`: `id`, `name`, `description`, `servings`, `time`, `difficulty`, `meal`, `occasion`, `instructions`, `img`, `notes`, `active`.
- No usar `tags` genérico en `Recipes` para el MVP; usar `meal` y `occasion` para metadata propia de la receta.
- `RecipeItems` es la tabla técnica que conecta recetas con items; la app la usa para disponibilidad, faltantes, cantidades a descontar, tools y supplies.
- `RecipeItems.recipeId` debe referenciar exactamente un `Recipes.id`; `RecipeItems` no crea recetas nuevas ni matchea por `Recipes.name`.
- `RecipeItems.itemId` debe referenciar exactamente un `Items.id`; `RecipeItems` no crea items nuevos ni matchea por `Items.name`.
- Referencias rotas entre tabs se reportan como errores de datos por fila; esas filas no se usan para disponibilidad, detalle ni `cookRecipe`, pero no deben tirar abajo toda la app.
- Duplicados de `Items.id`, `Recipes.id`, filas activas duplicadas de `Inventory.itemId` o duplicados `RecipeItems.recipeId + itemId` se reportan como error/warning de datos según el caso.
- Headers MVP de `RecipeItems`: `recipeId`, `itemId`, `quantity`, `unit`, `requirement`, `notes`.
- `RecipeItems.requirement` acepta `required`, `optional` o `base`; vacío equivale a `required` y un valor inválido es error de datos.
- `RecipeItems.requirement` define disponibilidad; `Items.base=true` define que no se descuenta al cocinar.
- En recetas, `RecipeItems.requirement=base` cuenta para disponibilidad estricta, puede mandar a `missing_base_only` y no se descuenta.
- `optional` nunca bloquea en el MVP; si está disponible y se usa, puede descontarse salvo que `Items.base=true`.
- En el MVP, `cookRecipe` no descuenta items con `Items.base=true` ni filas con `RecipeItems.requirement=base`.
- `RecipeItems.quantity` es la cantidad default de la receta; antes de confirmar `cookRecipe`, Ángela puede ajustar consumos puntuales sin modificar la receta original.
- Los ajustes puntuales de `cookRecipe` aceptan decimales `>= 0`; si un ajuste queda en `0`, ese item no se descuenta en esa cocinada.
- En recetas, `ingredient` y `prep` afectan disponibilidad real; `tool` required bloquea si falta; `supply` required advierte y suma candidato de compra, pero no bloquea en el MVP.
- Tools no se consumen ni descuentan al cocinar; pueden usar `Inventory.quantity` binario numérico (`1` tengo / `0` no tengo).
- Supplies no bloquean disponibilidad en el MVP; si faltan, generan warning/candidato de compra, y no se descuentan automáticamente al cocinar.
- Estados de disponibilidad MVP: `available`, `missing_base_only`, `missing_optional_only`, `missing_few`, `blocked`, `unavailable`.
- La disponibilidad debe devolver estado principal y arrays de detalle: faltantes required/optional/base, tools faltantes, warnings de supplies, low stock y errores de datos.
- Para el MVP, "qué puedo cocinar" usa un pool estricto: solo recetas activas con required/base disponibles y tools required disponibles; optional puede faltar.
- El botón random elige desde el pool estricto de "qué puedo cocinar" y puede priorizar por horario/`meal`, `time`, `difficulty` y `occasion`.
- Para el MVP, "me falta poco" incluye recetas que se arreglan con 1 solo faltante directo `required` o `base` de tipo `ingredient`/`prep`.
- Para el MVP, `blocked` aplica a recetas con 2 o más faltantes `required`/`base` de tipo `ingredient`/`prep`, o con un tool required faltante.
- `unavailable` queda reservado para receta inactiva, sin items, referencias rotas o datos inválidos.
- Las alternativas locales explícitas se modelan con `RecipeItems.groupId` + `groupRule=one_of`.
- El MVP no hace sustituciones automáticas globales; usa matching exacto por `itemId`.
- El MVP no hace conversión avanzada de unidades; compara cantidades solo con unidades efectivas iguales y reporta warning/error si no coinciden.
- Para items difíciles de contar, usar `Inventory.quantity` binario numérico: `1` hay / `0` no hay; no usar boolean en `quantity`.
- `RecipeItems` no duplica `recipeName`, `itemName`, `kind`, `cat` ni datos derivados de `Recipes` o `Items`.
- `quantity` no pertenece a `Items`.
- `dueDate` no pertenece a `Items`.
- `few_left` no pertenece a `Items`; se calcula con `Inventory.quantity <= Items.low`.
- `healthy` no pertenece a `Items` por ahora; puede ser tag/regla de recetas más adelante.
- `diet_limit` no pertenece a `Items`; si hace falta, va a `Rules`.
- `base` no es un `ItemKind`; es boolean/rol en items o requirement de receta.
- `ingredient` incluye condimentos y componentes comprados listos.
- `prep` incluye sobras y comida preparada.
- `container` no es kind por ahora.
- Contenedores reutilizables pueden ser `tool`.
- Materiales descartables pueden ser `supply`.
- Google Sheets será la base de datos inicial.
- Apps Script será la capa backend/API.
- El frontend no debe manipular Sheets directamente.
- El MVP debe funcionar sin AI.
- La documentación va en `docs/`, no en la raíz.
- El MVP usará navegación interna simple; React Router queda post-MVP si aparecen URLs compartibles, deep links o necesidad fuerte de historial del navegador.
- El MVP será mobile-first, pero responsive para desktop desde el inicio.
- Headers exactos MVP:
  - `Items`: `id`, `name`, `kind`, `cat`, `unit`, `img`, `market`, `storage`, `diet`, `taste`, `base`, `low`, `notes`, `active`.
  - `Inventory`: `itemId`, `quantity`, `dueDate`, `notes`, `updatedAt`, `active`.
  - `ItemPrices`: `itemId`, `market`, `price`, `currency`, `quantity`, `unit`, `updatedAt`, `notes`, `active`.
  - `Recipes`: `id`, `name`, `description`, `servings`, `time`, `difficulty`, `meal`, `occasion`, `instructions`, `img`, `notes`, `active`.
  - `RecipeItems`: `recipeId`, `itemId`, `quantity`, `unit`, `requirement`, `groupId`, `groupRule`, `notes`.
- Constantes futuras de Apps Script: `ITEMS_SHEET_NAME`, `INVENTORY_SHEET_NAME`, `ITEM_PRICES_SHEET_NAME`, `RECIPES_SHEET_NAME`, `RECIPE_ITEMS_SHEET_NAME`, `ITEMS_HEADERS`, `INVENTORY_HEADERS`, `ITEM_PRICES_HEADERS`, `RECIPES_HEADERS` y `RECIPE_ITEMS_HEADERS`.
- Apps Script debe leer por headers normalizados y `ensureSchema()` debe agregar columnas faltantes sin borrar columnas manuales extra.
- `ensureSchema()` crea solo tabs MVP faltantes, agrega headers MVP faltantes al final y nunca borra, renombra ni reordena datos/columnas existentes.
- Apps Script seguirá flujo manual tipo Armaduki para el MVP: `Code.gs` versionado, copia manual en Apps Script, nueva versión de deploy y pruebas por URL.
- La lectura de Sheets se hace con `headerMap` por headers normalizados (`trim`, minúsculas y sin espacios), nunca por índices fijos; no se aceptan traducciones ni aliases semánticos de headers.
- Apps Script expone un solo web app endpoint con acciones por `action`; `GET` queda para lecturas/mantenimiento y `POST` para escrituras.
- Para Apps Script MVP, arrancar con un solo `Code.gs` organizado por bloques y funciones simples; no crear repositorios/clases formales salvo que el script crezca y lo pida.
- El parsing de Sheets normaliza filas crudas por tab y junta errores por fila; validación relacional y disponibilidad son pasos separados.
- Las validaciones corren después del parsing y cubren schema, campos requeridos, enums, duplicados, referencias entre tabs, unidades efectivas y severidad error/warning.
- Todas las respuestas de Apps Script usan `{ ok, data, errors, meta }`; `ok=false` solo cuando la acción no puede cumplir su objetivo.
- El manejo de errores usa códigos controlados, `try/catch` por acción, JSON siempre, y evita escrituras parciales ante validaciones fallidas.
- La config MVP usa `SPREADSHEET_ID` como placeholder en `Code.gs`, `DEBUG_MODE=false` y `.env` local para el frontend futuro; no se documentan ni exponen valores reales.
- El deploy de Apps Script será manual tipo Armaduki: copiar `Code.gs`, mantener ID real solo en remoto, crear nueva versión y probar acciones por URL.
- Frontend MVP: scaffold/deploy base de Armaduki, criterio de simplicidad de Mastercard, YPF solo como referencia menor; store Zustand simple sin slices ni abstracciones excesivas al inicio.
- Las listas comma-separated se leen con split por coma, trim y descarte de valores vacíos; no se usan JSON, punto y coma ni listas anidadas en el MVP.
- `Recipes.meal` es lista comma-separated; `Recipes.occasion` sigue siendo string simple en el MVP.
- Los booleans se leen desde `TRUE`/`FALSE` reales de Sheets o texto normalizado (`true`, `sí`, `si`, `yes`, `1`, `false`, `no`, `0`); valores ambiguos son error de datos.
- Los campos numéricos aceptan enteros y decimales `>= 0`; como texto, el formato esperado usa punto decimal (`0.5`), no fracciones como `1/2`.
- Las filas totalmente vacías se ignoran; las filas parciales o mal formadas se reportan con tab, fila, campo, código y mensaje, sin romper toda la app.
- Ángela puede editar Sheets manualmente, pero no debe renombrar tabs MVP, borrar/renombrar headers ni cambiar ids ya usados salvo corrección consciente.
- Filas relacionadas se ocultan con `active=false`; no conviene borrar items o recetas que ya estén referenciados.
- `Inventory` es la tab principal de edición diaria; `RecipeItems` es técnica y conviene editarla con cuidado o desde la app futura.
- `Items` tendrá validaciones bloqueantes solo para lo que rompe la app: `id`, `name`, `kind`, `cat`, `unit`, `base`, `low` y `active`.
- En `Items`, `base` vacío equivale a `false`, `active` vacío equivale a `true` y `low` vacío equivale a `0`.
- En `Items`, `img` acepta emoji, URL, nombre/ruta de asset local o vacío, y nunca bloquea parsing ni disponibilidad.
- `docs/PROJECT_CONTEXT.md` no se actualiza automáticamente; solo se actualiza cuando Ángela lo pide explícitamente.
- Mientras `docs/PROJECT_CONTEXT.md` no se actualiza, las novedades relevantes se registran en "Pendiente de volcar a PROJECT_CONTEXT.md".

## Preguntas abiertas

- ¿La lógica de disponibilidad vive en Apps Script, frontend o una combinación con tipos compartidos?
- ¿La primera planilla se crea manualmente o con una acción `migrateSchema`?
- ¿Se guardará historial desde MVP o quedará post-MVP?

## Pendiente de volcar a PROJECT_CONTEXT.md

Usar esta sección como cola de cambios relevantes. No editar `docs/PROJECT_CONTEXT.md` desde esta cola salvo que Ángela pida explícitamente actualizar Project Context.

Qué sí va a Project Context cuando se pida:

- Decisiones técnicas tomadas.
- Cambios de alcance.
- Cambios de modelo de datos.
- Cambios de stack o arquitectura.
- Bloqueos importantes.
- Cambios del próximo paso recomendado.
- Cambios del estado general del proyecto.

Qué no hace falta volcar:

- Microtareas completadas.
- Ajustes chicos de copy.
- Cambios visuales puntuales.
- Refactors internos sin impacto de producto/arquitectura.
- Pruebas locales normales.
- Detalles temporales de una conversación.

Cola actual:

- [x] 2026-06-16: Se volcó a `docs/PROJECT_CONTEXT.md` la cola acumulada de decisiones sobre política de actualización, mobile-first, `Items`, `Inventory`, `Recipes`, `RecipeItems`, disponibilidad, "qué puedo cocinar", random, "me falta poco", `blocked`, `unavailable`, `base`, `optional`, tools, supplies, low stock, cooking flow y limitaciones del MVP.

Estado después de esa actualización: la cola anterior quedó volcada.

Nuevas decisiones pendientes:

- [x] Decisión: el MVP crea las tabs `Items`, `Inventory`, `ItemPrices`, `Recipes` y `RecipeItems`; `ShoppingList`, `History`, `Rules` y `Settings` quedan documentadas como tabs post-MVP en `docs/POST_MVP.md`.
- [x] Decisión: headers exactos de las tabs MVP quedan definidos para `Items`, `Inventory`, `ItemPrices`, `Recipes` y `RecipeItems`; Apps Script debe leer por headers normalizados y `ensureSchema()` debe preservar columnas manuales extra.
- [x] Decisión: Ángela puede editar Sheets manualmente, pero no debe renombrar tabs MVP, borrar/renombrar headers ni cambiar ids ya usados salvo corrección consciente; `Inventory` será la tab principal de edición diaria y `RecipeItems` queda como tab técnica.
- [x] Decisión: no habrá seed file ni filas definitivas por ahora; Ángela cargará el seed real manualmente cuando la Sheet/app base esté armada, usando la lista de recetas candidatas solo como guía de prueba.
- [x] Decisión: `Inventory.quantity`, `RecipeItems.quantity` y ajustes de `cookRecipe` aceptan decimales `>= 0`; antes de confirmar una cocinada, Ángela puede ajustar consumos puntuales sin modificar la receta original.
- [x] Decisión: referencias rotas entre tabs se reportan por fila y se ignoran para disponibilidad, detalle y `cookRecipe`, sin romper el resto de la app; duplicados de ids/relaciones se reportan como problemas de datos.
- [x] Decisión: las listas comma-separated se parsean con split por coma, trim y descarte de vacíos; para el MVP no se usan JSON, punto y coma, listas anidadas ni valores con coma interna.
- [x] Decisión: los booleans aceptan `TRUE`/`FALSE` reales de Sheets o texto normalizado; `Items.base` vacío es `false`, `active` vacío es `true` en `Items`, `Inventory` y `Recipes`, y valores ambiguos son error de datos.
- [x] Decisión: filas totalmente vacías se ignoran; filas parcialmente cargadas o mal formadas se reportan como errores de datos con tab, fila, campo, código y mensaje, usando el resto de filas válidas cuando sea posible.
- [x] Decisión: para Apps Script se toma Armaduki como referencia operativa, pero Volko's Food usará estructura más explícita de schema, parsing, validación, disponibilidad, writes, router y respuestas JSON `{ ok, data, errors, meta }`; `clasp` queda post-MVP/opcional.
- [x] Decisión: cuando empiece implementación, `apps-script/Code.gs` será la fuente versionada y Ángela copiará su contenido manualmente a Apps Script remoto; el `SPREADSHEET_ID` real no va en el repo, se reemplaza manualmente en remoto como en Armaduki; `PropertiesService` queda post-MVP/opcional.
- [x] Decisión: las constantes futuras de Apps Script para tabs y headers quedan definidas con nombres exactos `ITEMS_SHEET_NAME`, `INVENTORY_SHEET_NAME`, `ITEM_PRICES_SHEET_NAME`, `RECIPES_SHEET_NAME`, `RECIPE_ITEMS_SHEET_NAME`, `ITEMS_HEADERS`, `INVENTORY_HEADERS`, `ITEM_PRICES_HEADERS`, `RECIPES_HEADERS` y `RECIPE_ITEMS_HEADERS`.
- [x] Decisión: `ensureSchema()` crea solo tabs MVP faltantes y agrega headers MVP faltantes al final; no borra, renombra ni reordena columnas/datos, preserva columnas manuales extra y reporta headers duplicados/ambiguos como error de schema.
- [x] Decisión: la lectura de Sheets se hace por `headerMap` con headers normalizados (`trim`, minúsculas y sin espacios), no por índices fijos; headers duplicados tras normalizar son error de schema y no hay aliases/traducciones como `producto` -> `itemId`.
- [x] Decisión: Apps Script arranca en un solo `Code.gs` organizado por bloques y funciones simples; no se crean clases/repositorios formales en el MVP, y solo se reorganiza si hay funciones de 80-100 líneas, duplicación o lógica de disponibilidad/cooking difícil de seguir.
- [x] Decisión: Apps Script usa un solo endpoint con acciones por `action`; `GET` para lecturas y `migrateSchema`, `POST` para escrituras, respuesta JSON `{ ok, data, errors, meta }` y error `unknown_action` para acciones no soportadas.
- [x] Decisión: el parsing de Sheets convierte filas crudas en datos normalizados por tab, con defaults seguros y errores por fila; no mezcla disponibilidad ni UI, y deja validación relacional para un paso posterior.
- [x] Decisión: las validaciones corren después del parsing y cubren schema, campos requeridos, enums, duplicados, referencias entre tabs y unidades efectivas; reportan errores/warnings sin romper toda la app cuando todavía hay filas válidas.
- [x] Decisión: todas las acciones de Apps Script devuelven `{ ok, data, errors, meta }`; `ok=false` se reserva para errores bloqueantes de la acción, mientras que errores/warnings localizados viajan en `errors` con `ok=true` si hay datos útiles.
- [x] Decisión: el manejo de errores de Apps Script siempre devuelve JSON, usa `try/catch`, códigos controlados para errores esperados e `internal_error` genérico para errores inesperados; las escrituras validan antes de escribir y `cookRecipe` evita descuentos parciales.
- [x] Decisión: variables/config MVP quedan mínimas: `SPREADSHEET_ID` placeholder en `Code.gs`, `DEBUG_MODE=false`, `.env` local para frontend futuro y `VITE_APPS_SCRIPT_URL` solo cuando exista web app `/exec`; no se suben ni documentan valores reales.
- [x] Decisión: el deploy de Apps Script será manual tipo Armaduki; Ángela copiará `apps-script/Code.gs` al Apps Script remoto, mantendrá el `SPREADSHEET_ID` real solo en remoto, creará nueva versión y probará acciones `GET`/`POST` por URL.
- [x] Referencia/config: Sheet publicada actual para consulta de datos futura: `https://docs.google.com/spreadsheets/d/e/2PACX-1vTdagc5dO9GtjCzNxVwO_m0ONQUCUutknBO2eIWTA1y8PfQWq0U9Sue-67vZqipV5pENJitt9VyziMU/pubhtml`.

Estado después de esta actualización: la cola anterior quedó volcada a `docs/PROJECT_CONTEXT.md` el 2026-06-17.

- [x] Decisión: para frontend, usar Armaduki como base de scaffold/deploy, Mastercard como referencia principal de simplicidad/store controlable y YPF solo como referencia menor; API en `services/`, store Zustand simple en `useStore.ts`, sin slices ni abstracciones excesivas al inicio.
- [x] Decisión: stack frontend confirmado para el MVP: Vite + React + TypeScript, con Zustand simple si hace falta, CSS Modules para UI visual/final, Tailwind solo para flujo/estructura UX, sin Next.js y sin React Router al inicio.
- [x] Decisión: `base: './'` es obligatorio en `vite.config.ts` cuando se cree el scaffold Vite para asegurar rutas relativas en build, previews y deploy.
- [x] Decisión: aliases frontend iniciales simples: `@` para `src`, `@components` para `src/components` y `@assets` solo si hay assets propios; no crear aliases para todo al inicio.
- [x] Decisión: pantallas MVP definidas como vistas internas ajustables, sin React Router: `home`, `available`, `almost`, `inventory`, `recipeDetail`, `cookRecipe` y `shoppingCandidates`, navegadas con `currentView` y `selectedRecipeId`.
- [x] Decisión: tipos y constantes compartidos deben centralizarse en `src/types/` y `src/consts/`, agrupados por dominio, con comentarios breves donde aclaren reglas; evitar tipos sueltos en componentes/stores/services salvo justificación muy puntual.
- [x] Decisión: `src/services/` será la frontera con Apps Script; `appsScriptClient.ts` maneja transporte/JSON/errores de red, `foodApi.ts` expone funciones de dominio, y store/componentes no hacen `fetch` directo.
- [x] Decisión: usar un único store Zustand `src/store/useStore.ts` para el MVP, sin slices; el store llama a `foodApi`, no hace `fetch` directo, y solo se evalúan slices si crece demasiado o mezcla dominios.
- [x] Decisión: loading/error/empty states quedan separados; los loading flags viven por sección en el store junto con `isSaving`, `error`, `dataIssues` y `lastUpdatedAt`; no se usa `isLoading` global para evitar acoplamiento manual entre acciones.
- [x] Decisión: Tailwind queda para estructura, flujo, layout base y prototipos UX; CSS Modules queda para UI visual/final, componentes definitivos, estados interactivos y detalles de estilo.

Estado después de esta actualización: las decisiones de frontend del Paso 8 quedaron volcadas a `docs/PROJECT_CONTEXT.md` el 2026-06-17.

- [x] Implementación: se creó el scaffold mínimo Vite + React + TypeScript con `base: './'`, configs de TypeScript/ESLint/Vite, `package.json`, `package-lock.json`, `.gitignore` ignorando `.env`, pantalla inicial mínima y carpetas base `src/app`, `src/assets`, `src/components`, `src/consts`, `src/screens`, `src/services`, `src/store`, `src/styles` y `src/types`; no se creó seed ni lógica de datos.
- [x] Implementación: se agregó Tailwind CSS con `tailwindcss` y `@tailwindcss/vite`; `App` usa clases Tailwind para el placeholder de UX y se eliminó `src/app/App.module.css` para reservar CSS Modules a UI visual/final.
- [x] Implementación: se creó `src/types/index.ts` con tipos de dominio MVP centralizados para items, inventario, recetas, disponibilidad, navegación interna, issues de datos, responses de API y payloads de escritura; no se agregaron tipos post-MVP.
- [x] Plan: en Paso 9 se agregaron explícitamente `apps-script/Code.gs` MVP y `apps-script/README.md` con deploy manual, para que la implementación de Apps Script no quede implícita detrás del cliente API frontend.
- [x] Implementación: se creó el cliente API frontend hacia Apps Script con `src/services/appsScriptClient.ts`, `src/services/foodApi.ts`, tipado de `VITE_APPS_SCRIPT_URL`, actions `GET`/`POST`, responses `ApiResponse<TData>` y errores normalizados; todavía no se conectó a UI/store.
- [x] Implementación: se creó `apps-script/Code.gs` MVP con placeholder de `SPREADSHEET_ID`, schema MVP, `doGet`/`doPost`, `ensureSchema()`, lectura por headers normalizados, parsing, validaciones, disponibilidad, shopping candidates básicos, writes `updateInventoryItem`/`cookRecipe` y actions `addItem`/`addRecipe`/`addRecipeItem`; `migrateSchema` ya fue probado en Apps Script remoto.
- [x] Implementación: se creó `apps-script/README.md` con pasos de deploy manual, configuración del web app, pruebas de `migrateSchema`, lecturas, `updateInventoryItem` y `cookRecipe`, actions disponibles, shape de respuesta, schema MVP y notas de seguridad.
- [x] Validación real: Ángela ejecutó el deploy manual de Apps Script y `?action=migrateSchema`; se crearon correctamente las tabs `Items`, `Inventory`, `Recipes` y `RecipeItems` con sus headers MVP en la planilla real.

Estado después de esta actualización: la cola de implementación y validación de Apps Script/frontend quedó volcada a `docs/PROJECT_CONTEXT.md` el 2026-06-18.

- [x] Implementación: `src/store/useStore.ts`, `src/screens/DebugScreen.tsx` y `src/screens/CookableRecipesScreen.tsx` ya leen `Items`, `Inventory`, `Recipes`, `RecipeItems` y `availableRecipes` desde Apps Script con acciones separadas de `foodApi`; el store usa loading flags por sección, `DebugScreen` muestra tablas técnicas y `CookableRecipesScreen` muestra la primera pantalla oficial de "qué puedo cocinar".
  - Después se agregó lectura separada de `ItemPrices` en `foodApi`, store y `DebugScreen`.
- [x] Decisión: la app real debe cargar datos por pantalla según necesidad; Home no debe traer todo el modelo por defecto. `getInitialData` queda como posible acción batch para reducir requests cuando convenga, sin reemplazar las acciones separadas del store ni el debug por endpoints aislados.
- [x] Decisión/implementación: `Items.market` pasa a ser lista comma-separated igual que `diet` y `taste`; frontend lo tipa como `string[]`, Apps Script lo parsea con `parseList()`, `addItem` lo acepta como lista y `DebugScreen` lo muestra con `join(', ')`.
- [x] Decisión: `Items.base=true` significa que el item no se descuenta al cocinar; puede generar low-stock para reposición manual. `RecipeItems.requirement` define si bloquea (`required`/`base`) o si puede faltar (`optional`).
- [x] Decisión/implementación: las alternativas locales pasan al MVP con `RecipeItems.groupId` y `groupRule=one_of`; `apps-script/Code.gs` agrega esos headers, valida el grupo, calcula disponibilidad por grupo y evita descuentos ambiguos en `cookRecipe`.
- [x] Decisión/implementación: `Recipes.meal` pasa a ser lista comma-separated; frontend lo tipa como `string[]`, Apps Script lo parsea con `parseList()` y `addRecipe` lo acepta como lista. `Recipes.occasion` queda string simple por ahora.

Estado después de esta actualización: la cola actual quedó volcada a `docs/PROJECT_CONTEXT.md` el 2026-06-18.

- [x] Implementación registrada: se creó `src/screens/ShoppingListScreen.tsx` como pantalla temporal `Faltantes`, basada en `Items + Inventory`, sin tocar Apps Script. Muestra low stock por inventario (`Inventory.quantity <= Items.low`) agrupado por `Items.market`; la lista de compras final por recetas/alternativas queda fuera de este paso.
- [x] Implementación registrada: se agregó edición manual de inventario desde `ShoppingListScreen` y `InventoryScreen` usando `useStore.updateInventoryItem()` y `src/components/InventoryQuantityEditor.tsx`; `InventoryScreen` lista todos los items activos para actualizar stock aunque no estén en faltantes.
- [x] Implementación registrada: se creó `src/screens/AddItemScreen.tsx` como pantalla temporal `Agregar item`; usa `foodApi.addItem()` y `useStore.addItem()` para alta de catálogo, permite stock inicial opcional con `updateInventoryItem()`, carga `quantity`, `dueDate` opcional y `notes`, reutiliza `Items.unit`/`Items.storage` para no duplicar carga y resetea el formulario para cargar otro item sin tocar `apps-script/Code.gs`.
- [x] Implementación registrada: `AddItemScreen` ahora pide `id` manual primero, sin autocompletar desde `name`; usa selects/multiselects alimentados por `src/consts/index.ts` + valores existentes en Sheets; `img` queda libre para iconos combinados; al seleccionar markets muestra campos opcionales de precio por market y guarda filas en `ItemPrices` con `upsertItemPrice`; `prep` guarda `low=0`, no aparece en faltantes/warnings por low stock y en inventario muestra `Low: no aplica`; no cambian headers de Apps Script.
- [x] Implementación: `InventoryScreen` permite entrar a edición completa de un item desde cada card; reutiliza `AddItemScreen` en modo edición para corregir catálogo, stock y precios, y `apps-script/Code.gs` agrega `updateItem` para actualizar `Items` y reemplazar referencias si cambia el `id`.
- [x] Decisión/implementación registrada: `Inventory` queda simplificado como stock puro (`itemId`, `quantity`, `dueDate`, `notes`, `updatedAt`, `active`); `Items.unit` y `Items.storage` pasan a ser la única fuente de unidad y guardado en el MVP.
- [x] Decisión/implementación registrada: se agregó `ItemPrices` como tab MVP para precios por market con headers `itemId`, `market`, `price`, `currency`, `quantity`, `unit`, `updatedAt`, `notes`, `active`; frontend/store/debug ya tienen lectura `getItemPrices`, `DebugScreen` y `ShoppingListScreen` calculan precio unitario como dato derivado, normalizando `g`/`kg` a `kg` y `ml`/`l` a `l`, pero todavía no hay UI final para editar precios.
- [x] Nota de migración registrada: después de copiar `apps-script/Code.gs` remoto y correr `migrateSchema`, `ensureSchema()` preservará columnas viejas `unit`/`storage` de `Inventory` como extras; si la prueba sale bien, se pueden borrar manualmente de la Sheet.

## Riesgos

- Que el sheet crezca sin contrato y se vuelva difícil de parsear.
- Que la edición manual rompa referencias entre tabs.
- Que se sobrediseñe el MVP antes de validar el core loop.
- Que las unidades compliquen el matching demasiado temprano.
- Que Apps Script devuelva errores inconsistentes o difíciles de mapear.
- Que el frontend duplique parsing que debería vivir en Apps Script.
- Que los datos personales/quién cocina/qué compra queden mezclados con lógica reusable.
- Que AI entre demasiado pronto y tape problemas básicos de modelo de datos.
- Que el Apps Script se sobrearquitecture antes de validar el MVP.

## Casos de prueba

Sheets/schema:

- [x] `Items` tiene exactamente los headers MVP definidos.
- `Inventory` tiene exactamente los headers MVP definidos sin `unit` ni `storage`.
- `ItemPrices` tiene exactamente los headers MVP definidos.
- [x] `Recipes` tiene exactamente los headers MVP definidos.
- `RecipeItems` tiene exactamente los headers MVP definidos, incluyendo `groupId` y `groupRule`.
- Las constantes de tabs apuntan a `Items`, `Inventory`, `ItemPrices`, `Recipes` y `RecipeItems`.
- Las constantes de headers coinciden con los headers MVP definidos.
- [x] `ensureSchema()` crea tabs MVP faltantes.
- [x] `ensureSchema()` no crea tabs post-MVP.
- [x] `ensureSchema()` agrega headers faltantes sin borrar columnas manuales extra.
- [x] `ensureSchema()` agrega headers faltantes al final.
- `migrateSchema` agrega `groupId` y `groupRule` a `RecipeItems` en la planilla real.
- `migrateSchema` crea `ItemPrices` en la planilla real.
- `migrateSchema` deja de exigir `unit` y `storage` en `Inventory` sin borrar columnas extra si todavía existen.
- `ensureSchema()` no borra, renombra ni reordena columnas existentes.
- `ensureSchema()` reporta headers duplicados o ambiguos como error de schema.
- `ensureSchema()` devuelve shape consistente con `ok`, `createdTabs`, `addedHeaders` y `errors`.
- El parsing usa headers normalizados y no índices fijos.
- Reordenar columnas manualmente no rompe parsing.
- Columna manual extra no rompe parsing.
- Header ` itemId `, `ItemId` o `item id` se reconoce como `itemId`.
- Headers `itemId` y `item id` juntos se reportan como schema ambiguo.
- Header traducido como `producto` no reemplaza a `itemId` y se reporta header faltante si falta `itemId`.
- Header MVP renombrado se reporta como problema de schema.
- `Items.id` duplicado se reporta como error de datos.
- `Recipes.id` duplicado se reporta como error de datos.

Items:

- Item con `kind=ingredient` parsea correctamente.
- Item con `kind=tool` parsea correctamente.
- Item con `kind=supply` parsea correctamente.
- Item con `kind=prep` parsea correctamente.
- Campos opcionales vacíos no rompen parsing.
- Item inactivo no se muestra por defecto.
- Item referenciado por receta se puede ocultar con `active=false` sin romper la app.
- `kind` inválido se reporta.

Inventory:

- Inventory referencia un item existente.
- Referencia a item faltante se reporta.
- `Inventory.itemId` apuntando a item inactivo se ignora o muestra warning sin romper la app.
- Dos filas activas de `Inventory` para el mismo `itemId` se reportan como error de datos.
- `quantity` parsea como número.
- `quantity=0.5` parsea como decimal válido.
- `quantity=0` se interpreta como faltante/candidato de compra.
- Low stock se calcula desde `Items.low`.
- Low stock genera warning cuando `Inventory.quantity <= Items.low`.
- Low stock no convierte un item suficiente en faltante.
- Storage override funciona.
- `dueDate` vacío se permite.

Recipes:

- Receta parsea correctamente.
- `Recipes.meal` comma-separated parsea como lista.
- `Recipes.meal` descarta espacios y valores vacíos.
- `Recipes.occasion` parsea como string simple.
- Receta inactiva se oculta por defecto.
- Receta sin items se reporta.
- Receta referenciada por `RecipeItems` se oculta con `active=false` sin romper la app.
- Instrucciones se parsean/muestran.

RecipeItems:

- `recipeItem` referencia receta existente.
- `recipeItem` referencia item existente.
- `RecipeItems.recipeId` inexistente se reporta y la fila se ignora.
- `RecipeItems.itemId` inexistente se reporta y la fila se ignora.
- `RecipeItems.recipeId` apuntando a receta inactiva no rompe la app.
- `RecipeItems.itemId` apuntando a item inactivo se reporta como warning/error de datos.
- Duplicado `RecipeItems.recipeId + itemId` se reporta como warning/error de datos.
- `required`, `base` y `optional` funcionan.
- `RecipeItems.requirement` define disponibilidad y `Items.base` define si se descuenta.
- `RecipeItems.requirement` vacío se interpreta como `required`.
- `RecipeItems.quantity=0.5` parsea como decimal válido.
- `RecipeItems.groupId` agrupa alternativas dentro de una misma receta.
- `RecipeItems.groupRule` vacío con `groupId` se interpreta como `one_of`.
- `RecipeItems.groupRule` distinto de `one_of` se reporta como error de datos.
- `RecipeItems.groupRule` con `groupId` vacío se reporta como error de datos.
- Grupo alternativo con `requirement` distinto de `required` se reporta como error de datos en el MVP.
- Required faltante bloquea.
- Base faltante no aparece en "qué puedo cocinar" estricto.
- Optional faltante no bloquea.
- Comportamiento de tool faltante queda definido.
- Comportamiento de supply faltante queda definido.
- Tool required faltante deja la receta `blocked`.
- Tool optional faltante no bloquea y muestra warning.
- Supply required faltante no bloquea y genera candidato de compra.
- Supply optional faltante no bloquea y muestra warning opcional.
- Item parecido no sustituye automáticamente al `itemId` requerido.
- Unidad efectiva de `RecipeItems` coincide con unidad efectiva de `Inventory`.
- Unidades distintas se reportan y no se convierten automáticamente.

Availability:

- Receta completamente disponible aparece como `available`.
- Receta que dependería de una sustitución no aparece como disponible por esa sustitución.
- Receta con item suficiente pero en low stock sigue en "qué puedo cocinar".
- Receta con solo base faltante queda `missing_base_only` y no aparece en "qué puedo cocinar" estricto.
- Receta con solo opcional faltante aparece cocinable.
- Receta con un requerido faltante aparece en "me falta poco".
- Receta con un grupo `one_of` y una opción disponible aparece como disponible.
- Receta con un grupo `one_of` sin opciones disponibles queda `missing_few` si es el único faltante.
- Receta con dos grupos `one_of` sin opciones disponibles queda `blocked`.
- Receta con un base faltante aparece en "me falta poco" pero no en "qué puedo cocinar" estricto.
- Receta con dos o más required/base faltantes queda `blocked`.
- Receta con tool required no disponible queda `blocked`.
- Receta con supply faltante muestra warning o candidato de compra.
- Supply faltante no saca la receta de "qué puedo cocinar".
- Low stock no manda la receta a "me falta poco" ni a `blocked` si la cantidad alcanza.
- Receta con unidad no coincidente no entra en disponibilidad estricta hasta corregir datos.
- Receta inactiva, con referencias rotas o datos inválidos queda `unavailable`.
- Items/recetas inactivas no rompen UI.

Cooking flow:

- Cocinar una receta descuenta ingredientes requeridos.
- Antes de confirmar `cookRecipe`, la UI permite ajustar consumos puntuales.
- `cookRecipe` con grupo `one_of` y una sola opción disponible descuenta esa opción.
- `cookRecipe` con grupo `one_of` y varias opciones disponibles exige selección explícita.
- `cookRecipe` con selección de más de una opción del mismo grupo falla sin descontar.
- Ajustar una receta de `1` morrón a `0.5` morrón descuenta `0.5` y no modifica `RecipeItems`.
- Ajuste puntual `0` no descuenta ese item en esa cocinada.
- Base items no se descuentan automáticamente al cocinar en MVP.
- Item que debe descontarse en una receta tiene `Items.base=false`.
- Opcionales consumibles se descuentan si están disponibles y se usan; opcionales faltantes no se descuentan.
- Tools no se descuentan al cocinar.
- Supplies no se descuentan automáticamente al cocinar en MVP.
- Inventario no queda negativo salvo decisión explícita.
- Cocinar crea tarea de History si History entra en scope.
- Low stock se actualiza después de cocinar.

Apps Script/API:

- `Code.gs` está ordenado por bloques claros.
- No se crean clases/repositorios formales antes de necesitarlos.
- Funciones grandes o lógica duplicada quedan identificadas para reorganizar.
- `doGet` acepta acciones de lectura por query param `action`.
- `doPost` acepta JSON con `action` y `payload`.
- [x] `migrateSchema` corre `ensureSchema()` como acción manual/de mantenimiento.
- Acciones de lectura devuelven JSON con `{ ok, data, errors, meta }`.
- Acciones de escritura devuelven JSON con `{ ok, data, errors, meta }`.
- Respuesta exitosa completa devuelve `ok=true`, `data`, `errors=[]` y `meta`.
- Respuesta exitosa parcial devuelve `ok=true`, datos útiles y errores/warnings localizados en `errors`.
- Respuesta bloqueante devuelve `ok=false`, `data=null` y errores con `severity`, `code` y `message`.
- Acción desconocida devuelve `ok: false` y error `unknown_action`.
- JSON inválido devuelve `ok=false` y error `invalid_json`.
- Acción faltante devuelve `ok=false` y error `missing_action`.
- Error inesperado devuelve `ok=false` y error `internal_error`.
- Errores inesperados no exponen detalles sensibles por defecto.
- Escritura con validación fallida no modifica la Sheet.
- `cookRecipe` con stock faltante o unidad incompatible no descuenta nada.
- [x] `SPREADSHEET_ID` real no aparece en archivos versionados.
- [x] `DEBUG_MODE` default es `false`.
- [x] `.env` local no se usa como documentación pública ni se expone en respuestas.
- [x] `VITE_APPS_SCRIPT_URL` se completa recién cuando exista web app `/exec`.
- [x] Deploy manual usa nueva versión del web app.
- [x] `?action=migrateSchema` responde JSON con `{ ok, data, errors, meta }` o shape de schema acordado.
- `?action=getItems`, `getInventory`, `getItemPrices`, `getRecipes`, `getRecipeItems` y `getAvailableRecipes` responden JSON.
- `updateInventoryItem` se prueba por `POST` antes de probar `cookRecipe`.
- Si cambia la URL `/exec`, se actualiza `VITE_APPS_SCRIPT_URL` en `.env`.
- No se usa `clasp` ni deploy automático en el MVP.
- Parsing maneja filas vacías.
- Parsing devuelve filas normalizadas, errores y meta por tab.
- Parsing no calcula disponibilidad.
- Parsing no mezcla lógica de UI.
- Fila totalmente vacía se ignora sin error.
- Fila parcialmente cargada con campo obligatorio faltante reporta error de datos.
- Fila con valor mal formado reporta tab, fila, campo, código y mensaje.
- Fila mal formada queda fuera del cálculo correspondiente sin romper el resto de filas válidas.
- Headers faltantes o ids duplicados se reportan como errores bloqueantes para esa parte del modelo.
- Filas `active=false` ignoran errores menores de parsing salvo referencias o schema.
- Validaciones corren después del parsing.
- Validaciones detectan campos requeridos faltantes.
- Validaciones detectan enums inválidos.
- Validaciones detectan duplicados de ids y relaciones.
- Validaciones detectan referencias rotas entre tabs.
- Validaciones detectan unidades efectivas incompatibles sin convertirlas.
- Validaciones separan errores bloqueantes de warnings.
- Validaciones usan filas válidas cuando hay errores localizados en otras filas.
- Booleans parsean correctamente.
- Booleans reales `TRUE`/`FALSE` de Sheets parsean correctamente.
- Textos `true`, `sí`, `si`, `yes`, `1`, `false`, `no` y `0` parsean correctamente.
- `Items.base` vacío equivale a `false`.
- `Items.active`, `Inventory.active` y `Recipes.active` vacíos equivalen a `true`.
- Valores boolean ambiguos como `x`, `ok`, `activo` o `-` se reportan como error de datos.
- `market`, `diet`, `taste` y `Recipes.meal` comma-separated parsean correctamente.
- `market`, `diet`, `taste` y `Recipes.meal` comma-separated descartan espacios y valores vacíos.
- Numbers parsean correctamente.
- Fracciones en texto como `1/2` se reportan como error de datos en el MVP.
- `RecipeItems.requirement` vacío parsea como `required`.
- Errores devuelven shape consistente con `tab`, `row`, `id`, `field`, `severity`, `code` y `message`.
- Frontend soporta caída o timeout de Apps Script.

Documentación:

- [x] `docs/TODO - MVP.md` es lineal.
- [x] `docs/PROJECT_CONTEXT.md` se entiende sin historial de chat.
- [x] Una futura conversación de Codex puede continuar desde ambos docs.

## Definition of Done

- [x] El MVP tiene scaffold Vite + React + TypeScript con `base: './'`.
- [x] El MVP tiene Apps Script versionado en `apps-script/Code.gs`.
- [x] El MVP usa Google Sheets como fuente de datos con tabs `Items`, `Inventory`, `ItemPrices`, `Recipes` y `RecipeItems`.
- [x] El frontend lee datos desde Apps Script mediante `services/` y store Zustand.
- [x] Se pueden cargar y editar items desde la app.
- [x] Se puede cargar stock inicial y actualizar inventario manualmente.
- [x] Se pueden cargar precios por market desde el alta/edición de items.
- [x] Se pueden cargar recetas desde la app usando items existentes.
- [x] Se soportan alternativas locales `one_of` en recetas.
- [x] La app calcula y muestra "qué puedo cocinar".
- [x] La app muestra "me falta poco" en la misma pantalla.
- [x] La app muestra detalle de receta.
- [x] La app permite revisar consumos antes de cocinar.
- [x] La app puede cocinar una receta y descontar inventario.
- [x] La app muestra faltantes/candidatos básicos de compra agrupados por market.
- [x] La app permite editar inventario desde faltantes e inventario general.
- [x] El MVP fue probado manualmente por Ángela.
- [x] `tsc --noEmit --pretty false` pasó correctamente antes del cierre documental.
- [x] `docs/TODO - MVP.md` queda cerrado como `TODO - MVP`.
- [x] `docs/POST_MVP.md` queda como backlog de la siguiente fase.
- [x] `docs/PROJECT_CONTEXT.md` no se actualizó en este cierre porque solo se modifica cuando Ángela lo pide explícitamente.
