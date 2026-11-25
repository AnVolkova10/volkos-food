# Auditoría de la planilla

Hecha el 19/11/2026 sobre la planilla de ese día (backup de las 18:33). Decidida con Ángela el mismo día, columna por columna. Se aplica en el Sprint 6.

## Lo que cambia

- **No se borra todo.** `Items` se limpia en el lugar: las recetas y los precios apuntan a los alimentos por su identificador. El stock se vacía más adelante, cuando Ángela lo diga.
- **Se van columnas que la app no usa:** `img`, `taste` y `base` de `Items`, `notes` de `Inventory`, `currency` de `ItemPrices`, `img` de `Recipes` y `unit` de `RecipeItems`. Esto reemplaza la regla «la planilla solo suma columnas»: ahora, primero una versión del backend que no pide la columna, después se borra. Volver a una versión anterior pide restaurar el backup.
- **El dibujo de cada alimento sale de su identificador**, no del nombre ni de un emoji. Lo que todavía no tiene dibujo propio muestra el símbolo de su categoría.
- **La bandeja de la mesa sale de la categoría**, que ahora sigue un solo criterio: la góndola. «A la verdulería» cuenta lo que es verdura o fruta.

## Items

| Columna | Decisión |
| --- | --- |
| `id` | en inglés. El formulario no lo sugiere: hay que escribirlo, y si queda vacío lo pide. Se corrigen `berenjena` → `eggplant`, `lechuga` → `lettuce`, `zapallo` → `pumpkin`, `mayonaise` → `mayonnaise` y `milanesas_de_carne` → `breaded_beef` |
| `name` | en castellano, con mayúscula solo al principio (ya están así) |
| `kind` | queda |
| `cat` | un solo criterio, la góndola. Ver la lista abajo |
| `track` | queda: se cuenta, se mide o va por estado |
| `unit` | quedan las de hoy; se suman atados y botellas. Lo que va por estado vuelve a `unit` (tenía frascos o gramos viejos) |
| `container` | queda. Frascos de Ángela: frasco grande (vidrio alto, tapa negra), frasco mediano (el cuadrado de tapa dorada y el ancho de tapa blanca), especiero y pote de plástico. Envases de compra: paquete, cajita, cartón, caja, bolsa, cabeza y lata |
| `content` | queda: cuánto trae un envase. Lo que se mide se descuenta en su medida y el dibujo del envase se va poniendo gris |
| `low` | queda. Lo que va por estado vuelve a 0 (tenía mínimos viejos) |
| `market` | queda |
| `storage` | queda, con un lugar nuevo y este orden: sobre la heladera, freezer, heladera, alacena superior derecha, alacena superior izquierda, arriba de la cocina (nuevo), cocina, mesada, cajones, bajo mesada, baño |
| `diet` | queda: la dieta más estricta que puede comerlo (lechuga vegana, huevo vegetariano, carne omnívoro). La dieta de una receta se calcula con sus ingredientes |
| `notes` | queda, y recibe las 4 notas que estaban en el stock |
| `active` | queda |
| `img`, `taste`, `base` | se van. El sabor pasa a las recetas |

**Categorías de alimentos:**

| Categoría | Valor | Bandeja |
| --- | --- | --- |
| Verduras | `vegetable` | Frutas y verduras |
| Frutas | `fruit` | Frutas y verduras |
| Proteínas | `protein` | Proteínas |
| Lácteos | `dairy` | Lácteos |
| Cereales y pastas | `carbohydrates` | Almacén |
| Legumbres | `legume` | Almacén |
| Panes y masas | `bakery` (se le suma `dough`) | Almacén |
| Frutos secos | `nuts` (nueva) | Almacén |
| Otros | `other` | Almacén |
| Condimentos | `seasoning` | Condimentos |
| Aderezos y salsas | `dressing` | Aderezos y conservas |
| Conservas | `preserves` (nueva) | Aderezos y conservas |
| Aceites | `oil` (se le suma `fat`) | Aderezos y conservas |

El 25/11 (Sprint 9) se sacó «Conservas», porque una categoría dice qué es un alimento o para qué se usa, no cómo se conserva. Las aceitunas pasaron a «Aceites», que ahora se llama «Aceites y grasas», y las alcaparras a «Aderezos y salsas». La bandeja pasó a llamarse «Aderezos y aceites». En la mesa no se movió nada.
| Dulces | `sweet` | Dulces e infusiones |
| Infusiones y bebidas | `drink` | Dulces e infusiones |

Los cambios de categoría dejan cada alimento en la bandeja donde está hoy. Por ejemplo, la palta pasa de grasa a fruta, el limón de aderezo a fruta, la papa de cereales a verdura, la manteca a lácteos y la yerba a infusiones.

**Columnas, en este orden:** `id`, `name`, `kind`, `cat`, `track`, `unit`, `container`, `content`, `low`, `market`, `storage`, `diet`, `notes`, `active`. **Filas:** por tipo, categoría y nombre, con lo archivado al final. `npm run sheets -- layout` las vuelve a ordenar cuando haga falta.

## Inventory

- Queda igual, sin `notes`. Columnas: `itemId`, `quantity`, `state`, `dueDate`, `updatedAt`, `active`.
- Filas en el mismo orden que `Items`.
- Lo que va por estado vuelve a cantidad 0: el número viejo (sal 1300, manteca 210) no se usa.
- Empezar de cero (una fila por alimento, todo en 0) queda para cuando Ángela lo diga.
- Lo archivado sigue en `Items` con `active` en falso, y su fila de stock también: no aparece en la mesa y se ve en Ajustes › Archivados.

## ItemPrices

Se va `currency`: todos los precios son en pesos. Filas en el orden de `Items`.

## Recipes

| Columna | Decisión |
| --- | --- |
| `id` | en inglés, escrito a mano como en los alimentos. Se corrigen `arroz_con_berenjena_asada_y_milanesa_de_soja` → `rice_with_eggplant` y `pop_corn` → `popcorn` |
| `name`, `description` | nombre corto y el resto en la descripción: «Arroz con berenjena», «Asada, con milanesa de soja y verduras» |
| `servings` | queda. Al cocinar se elige para cuántas porciones y las cantidades se multiplican |
| `time` | en minutos |
| `difficulty` | del 1 al 5: muy fácil, fácil, media, difícil, desafiante. «easy» pasa a 2 |
| `meal` | queda |
| `occasion` | varias a la vez: cotidiana, para compartir, para la semana, antojo, para llevar, ocasión especial. «Rápida» se va (lo dice el tiempo) |
| `flavor` | nueva, varias a la vez: salado, dulce, ácido, picante, umami; amargo desde la versión 23 (25/11), para el mate |
| `instructions` | un paso por línea: las 4 que estaban en una sola línea se separan |
| `notes`, `active` | quedan |
| `img` | se va: el plato se arma con los ingredientes |

**Filas:** por nombre, con lo archivado al final.

## RecipeItems

- Se va `unit`: siempre es la del alimento. Si al alimento se le cambia la medida, su formulario avisa qué recetas lo usan.
- `groupId` y `groupRule` quedan. Además de «uno de estos», vienen «dos de estos» y los grupos opcionales, en una versión aparte (la 21).
- Columnas: `recipeId`, `itemId`, `quantity`, `requirement`, `groupId`, `groupRule`, `notes`. Filas en el orden de las recetas.

## Yerba y café

Pasan a medirse en frascos grandes, en porciones: 10 mates y 50 tazas por frasco. Arrancan en 0, con mínimo ¼ de frasco. Cambiar cuántas porciones trae un frasco no cambia cuántos frascos hay.

## Cómo se aplica

1. Limpieza de datos con `npm run sheets -- patch`, con la versión actual del backend: categorías, identificadores, restos viejos, notas, yerba y café, y los campos de las recetas. **Aplicado el 19/11** con el backend 19: 127 celdas en 86 filas y 7 identificadores.
2. Backend 20: deja de pedir las columnas que se van (lee la planilla con y sin ellas) y suma `flavor`. Después, la app. **Publicados el 19/11.**
3. `npm run sheets -- layout`: borra las columnas que se van, las ordena y ordena las filas. Con Ángela sin guardar durante ese minuto. **Aplicado el 19/11.** Las cuatro notas que quedaban en el stock ya estaban en sus alimentos. Después, las cinco pestañas tienen las mismas filas con el mismo contenido, comparadas una por una con el backup de antes (`.sheets-backups/2026-11-20T00-25-02-580Z-before-layout.json`, que todavía tiene las columnas borradas). Las lecturas del backend en vivo, sin errores.
4. Reglas de grupo nuevas, en el backend 21. **Publicadas el 19/11:** «dos de estos» y «tres de estos» (`two_of`, `three_of`) y grupos opcionales («uno de estos, o ninguno»).
5. «Uno o más de estos» (`one_or_more`), en el backend 22: una de las opciones o varias, hasta todas. Lo pidió Ángela después de la auditoría, para la milanesa con rúcula, con puré o con las dos. **Publicado el 19/11.**

## Los 67 alimentos, como estaban el 19/11

Para repasar uno por uno: cómo se lleva, cuánto dice la planilla, dónde se compra y dónde se guarda.

**Frutas y verduras (14)**

| Alimento | Se lleva | Hoy | Se compra en | Se guarda en | Para mirar |
| --- | --- | --- | --- | --- | --- |
| Ajo | se mide: cabezas de 10 dientes | 0,7 cabezas | verdulería | sobre la heladera |  |
| Berenjena | se cuenta en unidades | sin cargar | verdulería | heladera | sin dibujo |
| Cebolla | se cuenta en unidades | 0 | verdulería | sobre la heladera |  |
| Cebolla morada | se cuenta en unidades | 0 | verdulería | sobre la heladera |  |
| Jengibre | estado | hay | verdulería | sobre la heladera |  |
| Lechuga | se cuenta en unidades | sin cargar | verdulería | heladera |  |
| Limón | se cuenta en unidades | 2 | verdulería | heladera |  |
| Morrón | se cuenta en unidades | 0 | verdulería | heladera |  |
| Palta | se cuenta en unidades | 0 | transfeministas · verdulería | heladera |  |
| Papa | se cuenta en unidades | 0 | verdulería | sobre la heladera |  |
| Repollo colorado | se cuenta en unidades | 0 | verdulería | heladera |  |
| Tomate | se cuenta en unidades | sin cargar | verdulería | heladera | dibujo elegido: tomate |
| Zapallito verde | se cuenta en unidades | 0 | verdulería | heladera |  |
| Zapallo | se cuenta en unidades | sin cargar | verdulería | sobre la heladera | sin dibujo |

**Proteínas (6)**

| Alimento | Se lleva | Hoy | Se compra en | Se guarda en | Para mirar |
| --- | --- | --- | --- | --- | --- |
| Huevo | se cuenta en unidades | 22 | mayorista | sobre la heladera |  |
| Milanesa de carne | se cuenta en unidades | 5 | carnicería | freezer |  |
| Milanesa de pescado | se cuenta en unidades | 10 | coto | freezer |  |
| Milanesa de pollo | se cuenta en unidades | 6 | carnicería · pollajería | freezer |  |
| Milanesa de soja | se cuenta en unidades | 7 | mayorista · pollajería | freezer |  |
| Pechuga | se cuenta en unidades | 4 | carnicería · pollajería | freezer |  |

**Lácteos (5)**

| Alimento | Se lleva | Hoy | Se compra en | Se guarda en | Para mirar |
| --- | --- | --- | --- | --- | --- |
| Crema de leche | se mide: cajitas de 200 ml | 1 cajita | coto | heladera |  |
| Leche | se mide: cartones de 1000 ml | 3 cartones | coto | heladera |  |
| Manteca | estado | hay | coto | heladera |  |
| Queso crema | estado | hay | mayorista · coto | heladera |  |
| Queso rallado | se mide: bolsas de 175 g | 0,43 bolsas | coto | heladera |  |

**Almacén (11)**

| Alimento | Se lleva | Hoy | Se compra en | Se guarda en | Para mirar |
| --- | --- | --- | --- | --- | --- |
| Arroz | se mide: frascos grandes de 4 porciones | 1,4 frascos grandes | coto · mayorista | alacena superior derecha |  |
| Cereales | se mide: frascos grandes de 15 porciones | 1,8 frascos grandes | coto | alacena superior derecha |  |
| Cereales de chocolate | se mide: frascos grandes de 3 porciones | 0,5 frascos grandes | coto | alacena superior derecha |  |
| Fideos | se mide: paquetes de 500 g | 2,38 paquetes | coto · mayorista | bajo mesada |  |
| Lata de lentejas | se cuenta en unidades | archivado | mayorista · coto | cajones |  |
| Lentejas | se cuenta en latas | 3 | coto · mayorista · verdulería | cajones |  |
| Maíz para pochoclo | se mide: frascos grandes de 20 porciones | 0,5 frascos grandes | mayorista | alacena superior derecha |  |
| Nueces | estado, potes de plástico | queda poco | mayorista · coto · verdulería | alacena superior izquierda |  |
| Pan en rodajas | se cuenta en rodajas | 12 | mayorista | freezer |  |
| Tapa de tarta | se cuenta en tapas | 0 | coto | freezer |  |
| Tapas de empanada | se cuenta en tapas | 0 | coto | freezer |  |

**Condimentos (10)**

| Alimento | Se lleva | Hoy | Se compra en | Se guarda en | Para mirar |
| --- | --- | --- | --- | --- | --- |
| Ají molido | estado, frascos grandes | hay | coto · verdulería · dietética · mayorista | alacena superior derecha |  |
| Curry | estado, especieros | hay | — | mesada | sin mercado · sin dibujo |
| Esencia de vainilla | estado | hay | coto | heladera |  |
| Laurel | estado, frascos grandes | hay | verdulería · dietética | alacena superior derecha |  |
| Orégano | estado, frascos medianos | hay | coto · mayorista | alacena superior derecha |  |
| Pimentón ahumado | estado, potes de plástico | hay | verdulería · dietética · coto | alacena superior derecha |  |
| Pimienta | estado, potes de plástico | hay | coto · mayorista | alacena superior derecha |  |
| Provenzal | estado, frascos medianos | hay | coto · dietética · verdulería | alacena superior derecha |  |
| Sal | estado | hay | coto · mayorista | mesada |  |
| Tajín | estado, especieros | hay | mercadolibre | mesada | dibujo elegido: pimenton ahumado |

**Aderezos y conservas (9)**

| Alimento | Se lleva | Hoy | Se compra en | Se guarda en | Para mirar |
| --- | --- | --- | --- | --- | --- |
| Aceite | estado | hay | coto · mayorista | bajo mesada |  |
| Aceite de oliva | estado | hay | mercadolibre · dietética | bajo mesada |  |
| Aceitunas | estado | hay | coto | heladera |  |
| Alcaparras | estado | hay | coto | heladera |  |
| Ketchup | estado | hay | coto | heladera |  |
| Mayonesa | estado | hay | mayorista · coto | heladera |  |
| Mostaza | estado | hay | coto | heladera |  |
| Salsa de soja | estado | hay | coto | heladera |  |
| Salsa de tomate | se mide: cajas de 520 g | 1,5 cajas | mayorista · coto | cajones |  |

**Dulces e infusiones (5)**

| Alimento | Se lleva | Hoy | Se compra en | Se guarda en | Para mirar |
| --- | --- | --- | --- | --- | --- |
| Azúcar | estado | hay | mayorista · coto | mesada |  |
| Café | estado | hay | coto | mesada |  |
| Miel | estado | hay | coto · verdulería | alacena superior izquierda |  |
| Postre de vainilla | se cuenta en unidades | 1 | coto · mayorista | heladera |  |
| Yerba | estado, frascos grandes | hay | coto · mayorista | alacena superior derecha |  |

**Preparaciones (1)**

| Alimento | Se lleva | Hoy | Se compra en | Se guarda en | Para mirar |
| --- | --- | --- | --- | --- | --- |
| Lentejas cocidas | se cuenta en porciones | sin cargar | — | freezer |  |

**Utensilios (4)**

| Alimento | Se lleva | Hoy | Se compra en | Se guarda en | Para mirar |
| --- | --- | --- | --- | --- | --- |
| Olla | se tiene | 1 | bazar | bajo mesada |  |
| Sartén | se tiene | 1 | bazar · hypermercado | cocina |  |
| Sartén grill | se tiene | 1 | bazar · hypermercado | cocina |  |
| Wok | se tiene | 1 | bazar · hypermercado | cocina |  |

**Insumos (2)**

| Alimento | Se lleva | Hoy | Se compra en | Se guarda en | Para mirar |
| --- | --- | --- | --- | --- | --- |
| Pañuelitos | se cuenta en paquetes | 6 | tren | baño |  |
| Papel de cocina | se cuenta en rollos | 1,9 | mayorista | bajo mesada |  |
