# Medidas

Acordado con Ángela el 18/11 y completado con sus respuestas el 19/11. Reemplaza la lista anterior (opciones B + C). Aplicado en la planilla el 19/11 (versión 17 del backend).

## La regla

Un alimento lleva número solo si la app lo puede mantener sola (se descuenta al cocinar) o si se cuenta de un vistazo. Si no, lleva estado.

| Cómo se lleva | Qué se carga | En la receta | Al cocinar | Va a Compras |
| --- | --- | --- | --- | --- |
| **Se cuenta** | cuántos hay: 22 huevos, 3 latas | cuántos lleva | se descuenta | al llegar a su mínimo |
| **Se mide** | cuánto queda, en envases: «2,4 paquetes», «¾ de frasco» | g, ml o porciones | se descuenta | al llegar a su mínimo |
| **Estado** | hay · queda poco · no hay | «lleva», sin cantidad | no se descuenta: al terminar, la app pregunta si quedó poco o se terminó | con «queda poco» o «no hay» |
| **Utensilio** | se tiene o no | «lleva» | — | — |

- Lo que va en frasco y no tiene gramos (arroz, cereales, maíz) se mide en **porciones**: cuántas veces alcanza un frasco lleno.
- Lo que se mide se ve en envases. La planilla lo guarda en su medida: 1200 g de fideos, 5,6 porciones de arroz. Así cocinar descuenta exacto, sin redondeos que se acumulen, y corregir cuánto trae un envase no cambia cuánto hay.
- Lo que se mide en gramos o mililitros se carga en envases, de a ¼, que da exacto: ¼ de 500 g son 125 g.
- Lo que se mide de a uno, en unidades, porciones o dientes, se carga de a uno donde se escribe una cantidad: en su ficha desde el Sprint 10 (25/11), y en el formulario y en «Lo comprado» desde el Sprint 13 (26/11). Por ejemplo, «4 unidades» de pan de pancho, con «0,67 paquetes» abajo, y el − y el + de a uno. Así el stock guarda piezas enteras: un paquete de 6 no se puede escribir exacto en cuartos, y 4 panes habían quedado en 0,666 × 6 = 3,996. Un número a menos de un milésimo de envase de uno entero se muestra como ese entero: 3,996 es 4. Una mitad o un tercio de verdad quedan como están. La mesa sigue en envases.
- Lo que se mide en gramos o mililitros puede decir cuánto es una porción, desde el Sprint 13 (26/11) y la versión 26 del backend. Se carga en el formulario («1 porción = 200 g») y la ficha la muestra junto al envase. Con eso:
  - el − y el + de la ficha mueven una porción, en gramos, y caen en porciones enteras: de 650 g de queso, − da 600 y después 400. Moverse en envases no sería exacto: 60 g son 0,115 de una caja de 520 g, y 0,115 × 520 da 59,8;
  - abajo dice cuántas porciones quedan: «600 g · 3 porciones»;
  - un ingrediente nuevo en una receta arranca en una porción.

  Sin porción cargada, todo sigue como antes. Claude no inventa porciones: las carga Ángela.
- `base` deja de usarse: lo que no se descuenta lo dice el estado. La columna se borró de la planilla el 19/11 (`docs/AUDITORIA_PLANILLA.md`).
- Van al backlog: convertir precios a la medida del alimento (M5) y migrar recetas y stock al cambiar la medida de un alimento (M7).

## Columnas

| Pestaña | Columna | Qué guarda |
| --- | --- | --- |
| `Items` | `track` | cómo se lleva: `count`, `measure` o `state`. Vacía: se cuenta, como hasta ahora |
| `Items` | `unit` (ya estaba) | en qué se cuenta, o la medida de lo que se mide (`g`, `ml`, `unit`, `portion`, `clove`) |
| `Items` | `container` | el envase: en qué viene lo que se mide, o en qué frasco va lo que va por estado |
| `Items` | `content` | cuánto trae un envase lleno, en la medida |
| `Items` | `portion` | desde la versión 26: cuánto es una porción de lo que se mide en gramos o mililitros, en la medida (200 para un kilo de queso en porciones de 200 g). Vacía si no tiene |
| `Inventory` | `state` | `ok`, `low` u `out` (hay, queda poco, no hay), para lo que va por estado |

## Envases

Por la foto del 18/11, confirmado el 19/11.

| Envase | Cómo es | Qué va ahí |
| --- | --- | --- |
| Frasco grande | vidrio alto, tapa negra (el de café) | arroz, cereales, cereales de chocolate, maíz para pochoclo, yerba, laurel, ají molido |
| Frasco mediano | los dos medianos: el cuadrado de tapa dorada y el ancho de tapa blanca | orégano, provenzal |
| Especiero | el chico del condimentero | curry |
| Pote de plástico | pote redondo de plástico | pimienta, pimentón ahumado, nueces |

Desde el Sprint 13 (Ángela, 26/11), cinco más:

| Envase | Qué va ahí |
| --- | --- |
| Frasco largo | el condimento de limón y pimienta y las alcaparras |
| Frasco chico | las pasas de uva |
| Tupper grande | la soja texturizada, la gruesa y la fina: una bolsa de 1 kg en cada uno (Ángela, 26/11) |
| Tupper chico | todavía nada: se elige en el formulario |
| Lata | para lo que va por estado: las harinas de lentejas y de arvejas |

Los cuatro primeros sirven para lo que se mide y para lo que va por estado. La lata ya estaba para lo que se mide. Los dibujos de esos alimentos en su envase nuevo van en la próxima tanda de Astra.

## Los 61 alimentos

### Se cuentan (22)

El stock sigue como hoy; el mínimo también.

| Alimento | Hoy | Se cuenta en | Nota |
| --- | --- | --- | --- |
| Huevo | 22 | unidades | |
| Cebolla | 0 | unidades | |
| Cebolla morada | 0 | unidades | Hoy «Cebolla Morada» |
| Papa | 0 | unidades | |
| Palta | 0 | unidades | Se puede usar media |
| Limón | 3 | unidades | |
| Morrón | 0 | unidades | |
| Zapallito verde | 0 | unidades | |
| Repollo colorado | 0 | unidades | 0,5 = medio repollo |
| Pechuga | 4 | unidades | |
| Milanesa de pollo | 6 | unidades | |
| Milanesa de pescado | 10 | unidades | Hoy «Milanesas de pescado» |
| Milanesa de soja | 7 | unidades | |
| Milanesa de carne | 5 | unidades | Hoy «Milanesas de carne» |
| Postre de vainilla | 2 | unidades | |
| Pan en rodajas | 12 | rodajas | Paquete de 20 |
| Tapas de empanada | 0 | tapas | Paquete de 12 |
| Tapa de tarta | 0 | tapas | Paquete de 2 |
| Lentejas | 3 | latas | Se junta con «Lata de lentejas» (1, cargada el 18/11), que se archiva |
| Lentejas cocidas | sin fila | porciones | Preparación |
| Pañuelitos | 6 | paquetes | |
| Papel de cocina | 380 paños | rollos | Pasa a 1,9 rollos (de 200 paños); el mínimo, de 50 paños a ¼ de rollo |

### Se miden (10)

Se ven y se cargan en envases; la planilla guarda la medida. El mínimo, igual.

| Alimento | Hoy | Envase y contenido | En la planilla |
| --- | --- | --- | --- |
| Fideos | 2,4 paquetes | paquete de 500 g | 1200 g, mínimo 500 g |
| Crema de leche | 1 cajita | cajita de 200 ml | 200 ml |
| Leche | 3 cartones | cartón de 1000 ml | 3000 ml, mínimo 1000 ml. Pasa a descontarse |
| Queso rallado | 1 bolsa | bolsa de 175 g | 175 g. Hoy «Queso Rayado». Pasa a descontarse |
| Salsa de tomate | 1,5 cajas | caja de 520 g | 780 g |
| Ajo | 0,7 cabezas | cabeza de 10 dientes | 7 dientes, mínimo 1 diente |
| Arroz | 1,4 frascos | frasco grande de 4 porciones | 5,6 porciones, mínimo 2 |
| Cereales | 1,8 frascos | frasco grande de 15 porciones | 27 porciones |
| Cereales de chocolate | 0,5 frascos | frasco grande de 3 porciones | 1,5 porciones |
| Maíz para pochoclo | 0,5 frascos | frasco grande de 20 porciones | 10 porciones |

Arroz y cereales, por Ángela (19/11). Cereales de chocolate y maíz salen de las recetas de hoy, que ella dio por buenas: el postrecito usaba 0,3 frasco y los pochoclos 0,05.

Desde la auditoría (19/11, `docs/AUDITORIA_PLANILLA.md`) también se miden la yerba y el café, que iban por estado: en porciones de frasco grande, 10 mates y 50 tazas por frasco, con mínimo ¼ de frasco. Arrancaron en 0.

Desde el Sprint 13 (26/11), lo que viene de a uno dentro de su envase se mide en **unidades**:
- el pan de pancho, en paquetes de 6;
- las salchichas, en paquetes de 6;
- las salchichas veganas, en paquetes de 6;
- los dos caldos, en cajitas de 12 cubos;
- la Sopa Quick, en cajas de 5 sobres.

Antes iban en porciones, con los mismos números: una porción era un pan, un cubo o un sobre (Ángela, 26/11).

### Estado (24 + curry)

Todos arrancan en «hay»: los números de hoy están por encima de su mínimo. Se corrige desde la mesa.

| Alimento | Envase | Nota |
| --- | --- | --- |
| Sal | — | Hoy «1300 g» |
| Azúcar | — | |
| Aceite | — | |
| Aceite de oliva | — | |
| Manteca | — | Hoy «210 g» |
| Queso crema | — | Hoy «300 g» y «Queso Crema» |
| Café | — | Hoy «70 g». Desde el 19/11 se mide: frasco grande de 50 tazas |
| Yerba | frasco grande | Desde el 19/11 se mide: frasco grande de 10 mates |
| Laurel | frasco grande | |
| Ají molido | frasco grande | Hoy en «frasco de plástico» |
| Orégano | frasco mediano | |
| Provenzal | frasco mediano | |
| Pimienta | pote de plástico | |
| Pimentón ahumado | pote de plástico | |
| Nueces | pote de plástico | |
| Curry | especiero | Nuevo |
| Mayonesa | — | |
| Mostaza | — | |
| Ketchup | — | |
| Salsa de soja | — | |
| Miel | — | |
| Esencia de vainilla | — | |
| Aceitunas | — | |
| Alcaparras | — | |
| Jengibre | — | |

### Utensilios (4)

Olla, Sartén, Sartén grill, Wok.

## Las recetas, reescritas

Las 34 filas de hoy, con la misma cantidad en la medida nueva. Lo que va por estado y los utensilios quedan sin cantidad.

| Receta | Lleva | Opcional | Uno de |
| --- | --- | --- | --- |
| Tostadas | pan 2 rodajas · sartén grill | palta ½ · orégano | queso crema · manteca |
| Tostadas con huevo | pan 2 rodajas · huevo 1 · sartén | queso crema · pimienta | |
| Avocado toast | pan 2 rodajas · palta ½ · huevo 1 · sal | limón 0,2 · pimienta | |
| Fideos con crema | fideos 150 g · crema de leche 150 ml · sal · sartén | ajo 1 diente · morrón ½ · queso rallado 17,5 g | cebolla 1 · cebolla morada 1 |
| Fideos con manteca | fideos 150 g · manteca · queso rallado 35 g | | |
| Postrecito con cereales | postre de vainilla 1 · cereales de chocolate 1 porción | | |
| Pochoclos | maíz 1 porción · azúcar · wok | | |

- La sal de la avocado toast era «básica» (no bloqueaba): pasa a obligatoria como las demás.
- Cocinar fideos con manteca antes no descontaba el queso rallado; ahora descuenta 35 g.
- El nombre « Tostadas con huevo» tenía un espacio adelante: se corrige.

## Al terminar de cocinar

En «¡Buen provecho!» aparece lo que va por estado y usa la receta (la manteca, la sal), con un toque para marcar «queda poco» o «no hay». Lo que se cuenta o se mide ya se descontó solo.

Desde el Sprint 11 (25/11), al cocinar también se puede:

- sumar algo que la receta no lleva («Agregar algo más»): se descuenta en su medida, como lo de la receta, y si va por estado aparece en «¿Quedó poco de algo?»;
- guardar lo que la receta deja, como el hummus: se marca como en la ficha, en potes de 250 g de a ¼, y la planilla lo suma en gramos. Lo que va por estado queda en «hay».

## Qué se puede cocinar (E16)

Acordado el 19/11. Se cuenta lo obligatorio que falta: un alimento, algo por estado, un utensilio o un grupo «uno de» sin ninguna opción.

| Estado | Cuándo |
| --- | --- |
| **Para hoy** | no falta nada obligatorio |
| **A la verdulería** | lo único que falta se vende en la verdulería: tiene la verdulería entre sus mercados, aunque tenga otros. Un grupo «uno de» cuenta si alguna de sus opciones se vende ahí |
| **Falta poco** | falta una sola cosa que no se vende en la verdulería (y quizá alguna que sí) |
| **No disponible** | faltan dos o más cosas que no se venden en la verdulería |

Lo opcional nunca cuenta, y «queda poco» no es faltar. «Cocinar» se habilita solo con «Para hoy».

Hasta el 25/11, «A la verdulería» miraba la bandeja «Frutas y verduras» de la mesa. Desde ahí miran los mercados de cada alimento (Ángela, 25/11, Sprint 9):
- el choclo en lata, el choclo cremoso y el tomate disecado están en esa bandeja pero no se venden en la verdulería;
- la provenzal o el pimentón ahumado se venden en la verdulería aunque son condimentos.
