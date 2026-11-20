# Revisión del backend y de la planilla — 18/11/2026

Exploración sin cambios: no se tocó código, planilla ni lo publicado. Se leyó `apps-script/Code.gs` completo (versión 9, la publicada), las cinco pestañas reales con `npm run sheets -- read`, las reglas del frontend que tocan cantidades, el código de la v1 de 2023 que está en la PC y, en Notion, la página de Volko's Food con su «Old» completa.

**Estado al 18/11:** el Sprint 2 arregló E1–E11, E15, E17, M9 y S2 (versiones 10 y 11 del script). Probados en el runtime de Google: E1, E4 (incluidos dos guardados a la vez), E5, E8, E9, E11 y S2. Probados solo con los tests locales: E2, E3, M9, E6, E7, E10, E15 y E17, más la respuesta «ocupado», los rechazos por unidad y por texto no numérico, actualizar un precio existente y `migrateSchema` con candado. E13 se arregló en el frontend (Sprint 1); E14 fue un dato; E12 y E16 siguen en el TODO.

**Estado al 18/11, Sprint 3:** la app abre con `getBootstrap` y calcula en el frontend qué se puede cocinar, qué falta y qué se descuenta (`src/domain/`); cocinar manda la lista de lo que se descuenta (`consumeInventory`) y el backend la aplica con candado. Arreglados E12 y E14 en Compras. S1, a medias: la clave para guardar existe y se activa cuando Ángela carga `WRITE_KEY`; leer sigue abierto. El script quedó en 10 archivos (versión 13, sin cambios de comportamiento) y lo nuevo salió aparte (versión 14). Probado en el runtime de Google: `getBootstrap`, `consumeInventory` (descuenta; si no alcanza, rechaza sin tocar nada), un guardado con clave mientras la clave no está cargada, las lecturas y `cookRecipe` que todavía usan las pestañas viejas. El rechazo sin clave o con otra clave se probó primero con los tests locales y se confirmó en Google al activar la clave. E16 sigue igual: la regla pasó al frontend sin cambios, para poder compararla con el backend. Comparar cocinar por los dos caminos con la planilla encontró un bug más de `cookRecipe`: pedía elegir entre opciones de un grupo aunque fueran básicos, que no se descuentan, así que con manteca y queso crema en stock las tostadas no se podían cocinar. Con `consumeInventory` descuenta solo el pan; las otras 4 recetas listas descuentan lo mismo. **Cierre del Sprint 3 (versión 15):** se quitaron las lecturas por pestaña, `getAvailableRecipes`, `getShoppingListCandidates` y `cookRecipe`, con `Availability.gs` entero; la clave está activa. **Versión 16:** la clave también para leer, así que S1 queda cerrado: sin ella no se lee ni se guarda, y un dispositivo sin la clave ve una puerta en lugar de la cocina. Un bot todavía puede mandar pedidos, pero no se lleva datos.

**Estado al 19/11, Sprint 6 (versiones 20, 21 y 22):** la auditoría de la planilla (`docs/AUDITORIA_PLANILLA.md`). La 20 deja de pedir las columnas que se van (`img`, `taste`, `base`, las notas del stock, `currency`, la unidad de los ingredientes) y suma `flavor`. Lee la planilla con y sin ellas. La 21 suma «dos de estos», «tres de estos» y grupos opcionales; `saveRecipe` rechaza un grupo cuyas filas no coinciden o que tiene menos opciones de las que pide. La 22 suma «uno o más de estos» (`one_or_more`). Probado en el runtime de Google, con 25 escrituras sobre filas `zz_` (26 en la 22): los campos nuevos de las recetas, los grupos nuevos y sus rechazos. Antes de publicar cada versión, la app publicada leyó la versión nueva sin errores. Las columnas retiradas siguen en la planilla hasta que se aplique `npm run sheets -- layout`.

**Estado al 19/11, Sprint 5 (versión 18):** `saveRecipe` guarda una receta con todos sus ingredientes en un pedido, para crearla, editarla o archivarla. Valida todo antes de escribir y busca las filas por la celda `recipeId`, así que también reemplaza las que las lecturas saltean. Probado en el runtime de Google: rechazar un alimento repetido sin escribir nada, crear, agrandar, achicar (borrar filas) y archivar. Un alimento repetido en una receta se lee como una fila con el total, también al cocinar: cierra lo que quedaba de E8. La versión 19 quitó `addRecipe` y `addRecipeItem`: responden «acción no soportada».

**Estado al 19/11, Sprint 4 (versión 17):** cada alimento se cuenta, se mide o va por estado (`docs/MEDIDAS.md`). Cerrados M6 (la receta pide el alimento en su unidad: gramos para lo que se mide en gramos), M8 (− / + de a ¼ en envases), M11 (el formulario pide la cantidad de lo que se cuenta o se mide), M14 (`base` sin uso) y E16 (cuatro estados: para hoy, a la verdulería, falta poco, no disponible). Lo que se mide se guarda en su medida: cocinar descuenta exacto. Probado en el runtime de Google: las columnas nuevas con `migrateSchema`, guardar un estado sin tocar la cantidad, rechazar `measure` sin contenido y no descontar lo que va por estado. Siguen en el backlog M5 (precios en la medida del alimento) y M7 (migrar recetas y stock al cambiar la medida).

Cada hallazgo dice qué es y de dónde sale:

- **Tipo:** bug · consecuencia de diseño · sobra · falta.
- **Evidencia:** *código* (se lee en la función nombrada) · *datos* (está en la planilla hoy) · *medido* · *latente* (el código lo permite, hoy no pasa).

Lo que esta revisión no cubre: las escrituras bajo la versión 9 (todavía no hubo ninguna; las últimas son del 17/11 a la noche, antes de publicarla).

## 1. Medidas

Es el problema de fondo. La planilla guarda un número y una unidad por alimento, pero no dice qué es una unidad.

### Lo que muestran los datos

| # | Hallazgo | Tipo | Evidencia |
|---|---|---|---|
| M1 | 43 de 60 alimentos están en `unit`, y `unit` significa cuatro cosas: una pieza (huevo 22), un paquete (fideos 2,4), una botella o pote (mayonesa 1,5; aceite 0,95) y cuánto queda a ojo (aceitunas 0,4; mostaza 0,6). | consecuencia de diseño | datos |
| M2 | Los frascos (`big glass flask`, `medium glass flask`, `plastic flask`) miden cuán lleno está tu frasco, no cuánto hay. Por eso las recetas piden «0,05 frasco grande de maíz» o «0,07 frasco mediano de orégano», y los mínimos son «0,05 frasco de plástico». | consecuencia de diseño | datos |
| M3 | El contenido del envase vive en notas sueltas: «175g», «Las livianas son de 200ml», «El grande tiene 200 paños». El sistema no lo puede usar. | falta | datos |
| M4 | Hay números de relleno: de sal hay 1300 g, pero las recetas piden 0,01 g y 0,1 g. De azúcar, «0,05 unidad». | consecuencia de diseño | datos |
| M5 | Un precio está por kilo (milanesa de pollo, 2 kg) y el alimento se cuenta en unidades. No hay forma de saber cuánto cuesta una receta. | falta | datos |
| M6 | `RecipeItems.unit` repite la unidad del alimento. Si difiere, la receta entera pasa a «no disponible» (`unit_mismatch`). No convierte nada: ni g ↔ kg. Hoy las 34 filas coinciden, así que la columna solo puede romper. | sobra | código (`evaluateRecipeItemAvailability`) |
| M7 | Cambiar la unidad de un alimento (`updateItem`) no revisa recetas, stock ni precios: deja recetas rotas por M6 y cantidades que ya no significan lo mismo. | bug | código, latente |
| M8 | Los botones − / + van de a 1 en todo lo que no es g o ml. De 0,6 no se puede bajar a 0,5: salta a 0. Para un frasco o una botella hay que escribir el número. | bug de uso | código (`quantityStep`, `Stepper`) |
| M9 | En la planilla quedó `2.4000000000000004` paquetes de fideos: `cookRecipe` resta sin redondear. La app lo disimula al mostrar. | bug | datos + código |
| M10 | 26 de 53 ingredientes están marcados `base`, que significa «no se descuenta al cocinar». De las 34 filas de recetas, solo 18 descuentan. El stock de manteca, queso crema, aceite o condimentos solo cambia a mano. | consecuencia de diseño | datos + código (`shouldDeductRecipeItem`) |
| M11 | Una cantidad vacía en una receta vale 1 (`defaultQuantityForItem`). Para un utensilio está bien; para un ingrediente descuenta 1 entero sin avisar. | consecuencia de diseño | código, latente |
| M12 | Las recetas no escalan por porciones. `servings` es un dato suelto (3 de 7 recetas lo tienen vacío). | falta | datos + código |
| M13 | El diseño original de `Items` (Notion, «Item», junio) pedía medidas reales: arroz en g, aceite en ml, tapas de empanada en paquetes, arroz cocido en porciones, mínimo del arroz 200 g. Los datos se fueron a «unidad» y a frascos después. | consecuencia de diseño | Notion + datos |
| M14 | `base` cambió de significado. En el diseño original es «no bloquea la receta si falta» («si falta orégano, hago el guiso igual»). En el código, `Items.base` es «no se descuenta al cocinar»; lo que bloquea o no lo decide otra columna (`RecipeItems.requirement`). Un alimento `base` marcado como obligatorio (la manteca de los fideos) sí bloquea. | consecuencia de diseño | Notion + código |

### Opciones para el modelo de medidas

La decisión es tuya; va en «Cosas por cerrar» del TODO. No son excluyentes.

**A · Emparchar lo que hay.** Paso de 0,25 para envases, redondeo al descontar, sacar `RecipeItems.unit` del camino.
- A favor: una tarde, sin migrar datos.
- En contra: las recetas siguen en «0,05 frasco», los precios siguen sin poder compararse y cargar una receta de un libro sigue siendo traducir a tus envases.

**B · Envase con contenido.** Cada alimento dice en qué se mide de verdad (g, ml o unidades) y cuánto trae su envase («paquete de 500 g», «frasco de 800 g»). El stock se sigue cargando como hoy («1,5 paquetes» o «¾ del frasco») y la app lo convierte.
- A favor: las recetas se escriben en gramos o unidades reales; los precios por kilo sirven; M1–M6 desaparecen.
- En contra: dos o tres columnas nuevas en `Items`, una pasada por los 60 alimentos para cargar contenidos (muchos hay que pesarlos o mirarlos en el envase) y reescribir las 34 filas de recetas.

**C · Dos formas de llevar el stock.** Lo que contás o pesás (huevos, milanesas, fideos) lleva número y se descuenta. Lo que se usa de a poco (sal, aceite, condimentos, aderezos) lleva solo un estado: hay, queda poco, no hay. Las recetas dicen «lleva sal», sin cantidad.
- A favor: formaliza lo que `base` ya hace a medias (M10) y borra los números de relleno (M4).
- En contra: esos alimentos no entran en costos ni se descuentan nunca; hay que decidir uno por uno a qué grupo va.

Mi recomendación: **B para lo que se cuenta o pesa y C para lo demás**, migrando de a grupos. Es una opinión, no algo ya decidido.

## 2. Errores del backend

| # | Hallazgo | Tipo | Evidencia |
|---|---|---|---|
| E1 | `updateInventoryItem` reescribe `dueDate` y `notes` con lo que recibe. Si un cliente no los manda, se borran. La app actual los reenvía; cualquier otro uso los pierde. | bug | código |
| E2 | `cookRecipe` descuenta cada ingrediente contra una foto vieja del stock. Si un alimento aparece dos veces en la receta, se valida por separado y solo queda el último descuento. | bug | código, latente |
| E3 | `cookRecipe` reescribe la fila entera, incluida la fecha de vencimiento tal como la leyó. Si la celda era una fecha, la deja como texto con hora (`2028-04-01T03:00:00.000Z`). | bug | código, latente (hoy hay una sola fecha cargada) |
| E4 | Ninguna escritura usa `LockService`. Dos guardados simultáneos (dos pestañas, o la app y un script) pueden pisarse o duplicar filas. | bug | código, latente |
| E5 | Las escrituras van celda por celda (`writeObjectToRow`, `replaceSheetFieldValue`). Si se corta a mitad de camino, la fila queda a medias; cocinar una receta de 8 ingredientes son ~50 escrituras. | bug | código |
| E6 | `updateItem` pisa todos los campos: lo que no llega vuelve a su valor por defecto (`base` falso, `low` 0, activo). | bug | código, latente |
| E7 | Renombrar el id de un alimento actualiza tres pestañas celda por celda, sin candado. Un corte deja referencias rotas. | bug | código, latente |
| E8 | `addRecipeItem` no rechaza un ingrediente repetido ni una unidad distinta a la del alimento: guarda la fila y la receta queda «no disponible» después. | bug | código |
| E9 | `addRecipe` y `addRecipeItem` ignoran en silencio un número que llega como texto: porciones, minutos o cantidad quedan vacíos (y la cantidad vacía vale 1, M11). | bug | código |
| E10 | Una fila con un error se descarta del modelo entero (`readRows`). Un `low` mal escrito hace desaparecer el alimento de la app y rompe las recetas que lo usan. | consecuencia de diseño | código, latente |
| E11 | `ensureSchema` corre en cada pedido, también en las lecturas: una lectura puede crear pestañas o columnas. `migrateSchema` es un GET que escribe. | consecuencia de diseño | código |
| E12 | Un alimento sin fila en `Inventory` aparece en la mesa como «Se terminó» pero nunca en Compras, porque Compras recorre el stock. Hoy pasa con dos (lata de lentejas, lentejas cocidas; la segunda es una preparación y no se compra). | bug | datos + código (`shoppingModel`) |
| E13 | «Queda poco» se calcula distinto en tres lugares: el backend avisa también con 0 y con alimentos `base`; la mesa excluye el 0; Compras incluye el 0. Es lo que anotaste en Notion («dice bajo stock pero tiene que decir sin»): después de cocinar, el panel dice «Queda poco de: …» aunque el alimento haya llegado a 0, y lo mismo pasa en la lista de recetas y en el detalle. | bug | código + Notion |
| E14 | Un precio cargado en un mercado que el alimento no tiene en su lista no se ve nunca en Compras (pañuelitos: precio en «tren», mercado «transfeministas»). | bug | datos + código |
| E15 | `parseNumber` cambia solo la primera coma: «1.234,5» se lee mal. | bug menor | código, latente |
| E16 | El estado de una receta depende de contar faltantes de a uno: falta 1 obligatorio → «falta poco»; faltan 1 obligatorio y 1 básico → «bloqueada». | consecuencia de diseño | código (`resolveAvailabilityState`) |
| E17 | `updateInventoryItem` y `cookRecipe` arrancan con todos los errores de la planilla: un dato roto en cualquier fila (una receta con un ingrediente borrado, un número mal escrito en otro alimento) bloquea todos los guardados de stock y todas las cocinadas. Se agrava con E10. Encontrado al escribir los tests del Sprint 2. | bug | código, latente |

## 3. Velocidad

- **Medido hoy:** cada lectura tarda entre 4 y 6,7 segundos. La app hace seis al abrir.
- **Por qué:** cada pedido abre la planilla, revisa el esquema (cinco lecturas de encabezados) y lee cuatro pestañas completas, aunque le pidan una sola. `getItems` lee también todas las recetas.
- **Qué lo baja:** una sola lectura al abrir (`getBootstrap`), no revisar el esquema en cada pedido y leer solo lo que se pide.
- **Después del Sprint 3 (versión 14, medido en vivo, 5 veces cada uno):** `getBootstrap` tarda 2,9–4,9 s (mediana 4,2 s); las seis lecturas viejas en paralelo, 3,8–6,6 s (mediana 4,9 s). La apertura casi no se acorta: el piso de Apps Script (~1,2 s) más leer las cinco pestañas se lleva casi todo. Lo que sí cambió: un pedido en vez de seis, y «qué se puede cocinar» ya no espera ~5 s al backend después de cada cambio de stock.

## 4. Seguridad

| # | Hallazgo | Tipo | Evidencia |
|---|---|---|---|
| S1 | La URL del backend está dentro del sitio publicado y acepta lecturas y escrituras de cualquiera, sin clave. | falta | código (`appsscript.json`) + sitio publicado |
| S2 | Siguen activas dos implementaciones viejas («v0» y «v0.1», versiones 1 y 2): código de junio, con el ID de la planilla pegado, abiertas a cualquiera que tenga esas URL, con acciones de escritura. No las usa nada. | sobra | medido (versiones bajadas y leídas, sin llamarlas) |
| S3 | Las versiones 1 a 8 guardan el ID de la planilla en el código. Solo las ve la cuenta dueña; no se pueden editar. | sobra menor | medido |

## 5. Lo que sobra

- **`getShoppingListCandidates`:** el backend la calcula y la app no la llama; Compras se arma en el frontend.
- **`RecipeItems.unit`:** ver M6.
- **`taste` y `diet` en alimentos:** cargados en 54 de 60 y la app no los usa para nada. No sobran del todo: en la v1 eran para filtrar la mesa por dieta (ver sección 7). Falta el filtro, no el dato.
- **`occasion`, `difficulty` en recetas:** las 7 recetas dicen «easy» y «quick». Hoy no distinguen nada. En la v1, la dificultad era de 1 a 5 estrellas.
- **`Items.market` como lista y `ItemPrices.market` aparte:** dos fuentes para el mismo dato (E14).
- **Disponibilidad calculada dos veces:** el backend arma `getAvailableRecipes`; el panel de cocinar y Compras recalculan sus propias reglas en el frontend. Después de cambiar una cantidad, la app espera otros ~5 s para saber qué se puede cocinar.
- **Ids mezclados:** los alimentos viejos tienen id en inglés (`mayonaise`, con error de tipeo); los que crea la app salen del nombre en castellano.

## 6. Lo que falta

- **Editar y archivar recetas y sus ingredientes.** Hoy solo se corrigen a mano en la planilla (o con `npm run sheets`).
- **Guardar una receta con sus ingredientes en un solo pedido.** Hoy es uno por ingrediente y puede quedar a medias.
- **Historial de lo cocinado.** No queda registro: no hay «deshacer», ni «qué comí esta semana», ni base para sugerir.
- **Cocinar para N porciones.**
- **Preparaciones que se producen.** Existe el tipo `prep` (lentejas cocidas), pero cocinar una receta no suma nada al stock.
- **Compras reales:** una lista propia, cantidades a comprar y «compré esto» de varios alimentos a la vez.
- **Un vencimiento por compra.** Hay una sola fecha por alimento.
- **Historial de precios.** Cada precio nuevo pisa el anterior.

## 7. Lo que tenía la v1

Dos fuentes: la página «Old» de Notion (la especificación de la v1, hecha antes de la IA, más el diseño de `Items` de junio) y el código de 2023 que está en la PC (API propia con base MySQL en Docker).

### Funciones

| En la v1 | Hoy |
|---|---|
| Receta al azar, con filtros opcionales (estaba hecha) | No existe |
| Borrar una receta, con confirmación (estaba hecho) | No existe |
| Pedir una receta según el inventario | Existe: «qué se puede cocinar» |
| Pedir una receta según la hora del día | No existe; el dato está (`meal`: desayuno, almuerzo…) |
| Recetas para todo el día | No existe |
| Limitador de comidas: «un helado por mes», y que deje de aparecer en las recetas | No existe; necesita el historial |
| Historial con fecha y hora: qué se compró y qué se usó o comió | No existe |
| Mesa en modo visual y en modo lista con detalles | Solo el modo visual |
| Filtros de la mesa: tipo, dieta, lugar, nombre | Tipo y lugar (como agrupación) y nombre (buscador). Falta dieta |
| Lista de compras: agregar a mano algo que no está en el inventario, y darlo de alta en el momento | Solo aparece lo que llegó a su mínimo |
| «Queda poco» manual para lo que se usa de a poco (manteca) | Reemplazado por el mínimo (`low`); es la opción C de medidas |
| Puntaje de receta (1 a 5 o 1 a 10) | No existe |
| Saludable (sí/no) en alimentos y recetas | No existe |
| Límites por dieta y por compra (`diet_limit`, `market_limit`) | `market_limit` es el mínimo (`low`); `diet_limit` no existe |
| Español e inglés, con el código en inglés | Solo español |
| Cuentas, usuarios y perfiles | No existe; no hace falta para una app personal |

### Diseño

- **Medidas:** el diseño de `Items` pedía unidades reales (M13). Es un argumento a favor de la opción B.
- **`base`:** cambió de significado (M14).
- **Visual:** la v1 imaginaba la mesa «como en The Forest, con dibujitos de colores brillantes». La de hoy usa recortes fotográficos; seguir con ese estilo ya está decidido.

### Lo que anotaste hoy en la página principal de Volko's Food

- **Fracciones:** «ver lo de poner gris a la mitad si hay poco, no solo gris». La alternativa ya está en el código sin activar (`FRACTION_STYLE = 'level'` en `FoodVisual.tsx`): pinta en color lo que queda y en gris lo usado.
- **«Dice bajo stock pero tiene que decir sin»:** es E13.
- **Modificar receta:** es «Editar y archivar recetas», en la sección 6.
- **Una receta para cargar:** arroz con cebolla morada, berenjena asada, ajo, tomate, mayonesa, tajín, picante rojo, pimentón ahumado, aceite, aceite de oliva, lechuga, milanesa de soja y zapallo. Faltan dar de alta berenjena, tomate, tajín, lechuga y zapallo; «picante rojo» puede ser el ají molido o una salsa.

## 8. Lo que está bien y conviene no tocar

- Los ids como clave y las referencias entre pestañas: hoy no hay ninguna rota ni duplicada.
- Las alternativas dentro de una receta (`one_of`): simples y funcionan.
- La respuesta uniforme (`ok`, `data`, `errors`) y los avisos de datos que la app muestra en Ajustes.
- Los tipos de las celdas: números, verdadero/falso y listas están parejos en las cinco pestañas.
