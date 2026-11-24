# Revisión de la carga (24/11)

Ángela cargó la casa entera entre el 20 y el 23/11, lugar por lugar, y Codex (Astra) dibujó los alimentos el 22/11. Esta revisión miró cada alimento, cada receta y cada dibujo. La planilla del 24/11 se leyó con el mismo backend y la misma lógica de la app, para ver lo que muestra cada pantalla. Lo que estaba mal sin dudas se corrigió. Lo demás va como pregunta, cada una con un default.

## Cómo quedó

- **150 alimentos:** 144 activos (136 ingredientes, 2 preparaciones, 4 utensilios y 2 insumos) y 6 archivados.
- **15 recetas.** Con el stock de hoy:
  - 11 están para hoy;
  - 2 van a la verdulería: el arroz con berenjena y el avocado toast;
  - 1 está en «falta poco»: los fideos con crema, por la crema de leche;
  - 1 no está disponible: el postrecito con cereales.
- **Dibujos:** 143 de los 144 activos tienen el suyo. 105 vienen de las planchas del 22/11 y 38 del atlas original, y ninguno se repite. Cada dibujo nuevo se revisó contra su alimento y todos coinciden. Falta el del hummus, que muestra el plato.
- **El código del 22/11:** pasan lint, los 161 tests y el build, y Vercel lo publicó bien.

## Corregido (24/11)

Se corrigió por la API de la app, con backup antes y comparación después. Antes se probó en memoria con el backend real. Cambiaron solo estas celdas:

- **Nombres:** «Condimento para carne» (decía «Condimiento»), «Maíz blanco», «Coco rallado», «Caldo de verduras», «Caldo sabor carne» y «Zapallo anco».
- **Dietas:**
  - El café figuraba omnívoro y ahora es vegano, así que «Café con leche» dice «Vegetariana».
  - El choclo en lata no tenía dieta: ahora es vegano.
  - El tomate triturado y el cacao decían vegano y vegetariano a la vez: quedan veganos.
- **Mercado de los utensilios:** sartén, sartén grill y wok tenían «hypermercado», que no está en la lista y aparecía como opción en todos los formularios. Queda «bazar».
- **Avisos de Ajustes:** el stock del jamón cocido y del queso en fetas, que están archivados, seguía activo. Eso dejaba dos avisos en Ajustes › «Para revisar en la planilla», que ahora dice «Nada: los datos están en orden».

## Preguntas

Contestá por número. Si algo no te importa, vale el default.

1. **Caldo en polvo:** venció el 9/5/2026, y la app dice «Venció el 9 may». ¿Se tira, o la fecha es otra? *Default: queda como está.*
2. **Soja texturizada gruesa:** no tiene stock cargado, así que figura en «Se terminó» y en Compras. ¿Cuánto hay? *Default: 0.*
3. **Hummus:** 1440 g son 5,76 potes de 250 g. ¿Es así? *Default: queda.*
4. **Yerba:** 70 mates son 7 frascos grandes. ¿Tenés paquetes guardados? *Default: queda.*
5. **Harina de garbanzo:** le contaste a Astra que la tenés, en lata como las de lentejas y arvejas, y el dibujo ya está listo (`chickpea_flour`). En la planilla no está. *Default: la cargo como esas dos: alacena superior izquierda, por estado, «hay», vegana, de la dietética.*
6. **Arriba de la cocina:** quedó sin nada. *Default: está bien así.*
7. **Mercados:** 28 alimentos activos no tienen, y Compras los junta en «Sin mercado». Hoy aparecen ahí el azafrán, el cappuccino, el condimento para carne, las hamburguesas y los sorrentinos. *Default: quedan así hasta que me los pases.* Son estos:
   - Freezer: pan de pancho, salchichas, hamburguesas y sorrentinos.
   - Alacena superior derecha: condimento de limón y pimienta, sal gruesa, semillas, tomate disecado, yerba de menta, pasas de uva, pimienta blanca, condimento para ensalada, azafrán, caldo de verduras y caldo sabor carne.
   - Alacena superior izquierda: coco rallado, bicarbonato, maizena, cappuccino, canela, harina de lentejas y crema de avellanas.
   - Mesada: curry, romero, condimento para carne, condimento para verduras y comino.
   - Cajones: choclo cremoso.
8. **Dietas dudosas.** *Default: quedan como están.*
   - La miel figura vegana. Para muchos veganos no lo es.
   - El cappuccino figura vegano, pero el que viene en polvo suele llevar leche.
   - El caldo sabor carne figura vegetariano y el caldo en polvo (el de champiñón y el de carne), vegano. Los de carne suelen llevar grasa vacuna.
   - El hummus figura vegetariano, y todo lo que lleva es vegano.
   - Los sorrentinos quedaron con carne. ¿De qué son?
   - Las tapas de empanada figuran vegetarianas y la tapa de tarta, vegana.
9. **Categorías.** La categoría decide en qué bandeja aparece cada alimento, y también si algo que falta te manda a la verdulería.
   - **a.** Choclo en lata (hoy en verduras) y choclo cremoso (hoy en legumbres) pasan a conservas. Hoy el choclo en lata está en la bandeja de frutas y verduras.
   - **b.** Tomate disecado (hoy en verduras) pasa a conservas. Así, cuando se termine, ninguna receta te va a mandar a la verdulería por él.
   - **c.** Garbanzos (hoy en cereales y pastas) pasan a legumbres, como las otras latas. No cambia de bandeja.
   - **d.** Manzanilla, cappuccino y yerba de menta (hoy en dulces) pasan a infusiones y bebidas, como la yerba y el café. No cambian de bandeja.
   - **e.** Canela (hoy en dulces) pasa a condimentos, y con eso a la bandeja de condimentos.

   *Default: sí a la a, b, c y d; no a la e.*
10. **Latas:** el atún (al natural y en aceite) y la lata de lentejas se cuentan en «unidades»; las otras latas, en «latas». *Default: pasarlas a latas. Cambia solo la palabra.*
11. **Notas.** *Default: saco la frase de la menta, dejo «en Lara» y corrijo «Intentar».*
    - La de la yerba dice que la de menta no la agregás, pero está cargada.
    - El choclo en lata dice «en Lara»: ¿qué es?
    - La del arroz dice «Ontentar».
12. **Recetas.**
    - **a. Avocado toast:** lleva huevo, pero no tiene sartén ni el paso de cocinarlo. *Default: sumo la sartén y el paso «Cocinar el huevo».*
    - **b. Fideos:** los pasos de los fideos con crema usan la olla, pero la receta lleva sartén. Los fideos con manteca no llevan ningún utensilio. *Default: sumo la olla a las dos.*
    - **c. Milanesa con rúcula y/o puré:** no tiene momento del día, utensilios ni aceite. ¿La hacés en sartén o al horno? *Default: almuerzo y cena, sartén y aceite, y olla para el puré.*
    - **d. Arroz con verduras:** pide 2 cebollas, o un atado entero de verdeo, por porción. No lleva aceite ni utensilios. El verdeo tiene la nota «verduras». *Default: 1 cebolla o ½ atado, sumo aceite y wok, y saco la nota.*
    - **e. Coliflor con bocaditos:** tiene cinco condimentos obligatorios, y el de carne ya está en «queda poco». Si se termina uno, la receta pasa a «falta poco». Además lleva wok y sartén. *Default: los condimentos pasan a opcionales, salvo la sal.*
    - **f. Hummus:** no tiene con qué procesarlo, y no hay electrodomésticos cargados. ¿Usás procesadora o minipimer? *Default: cargo «Procesadora» como utensilio y la sumo.*
    - **g. Pizza casera:** no tiene pasos ni utensilios. ¿La harina para pizza ya trae levadura? *Default: queda.*
    - **h. Tostadas con huevo:** no llevan aceite. *Default: queda.*
    - **i. Pochoclos:** los pasos tienen errores de tipeo («Por el maiz», «mesclar», «azucar»). *Default: los corrijo.*
    - **j. Datos que faltan:** 10 de las 15 recetas no tienen pasos y 3 no tienen porciones. Varias no tienen sabor ni ocasión, que van a servir para filtrar. *Default: los completás cuando las edites.*

## Respuestas (24/11)

Ángela contestó el mismo día. Lo que no contestó quedó con su default. Se aplicó por la API de la app, con backup antes y comparación después, y antes se probó en memoria con el backend real.

- **1. Caldo en polvo:** queda. Lo vencido es un aviso para Ángela, y ella decide qué se tira.
- **2, 3, 4, 6 y 7:** la soja gruesa, el hummus, la yerba, arriba de la cocina y los mercados quedan como están.
- **5. Harina de garbanzo:** cargada como las de lentejas y arvejas. Ya tiene su dibujo.
- **8. Dietas, a criterio de Claude:**
   - Miel, cappuccino y sorrentinos: vegetarianos.
   - Caldo sabor carne y caldo en polvo: omnívoros. El caldo en polvo junta el de champiñón y el de carne; si se separan, el de champiñón puede tener su propia dieta.
   - El hummus queda vegetariano, porque Ángela le pone leche. La leche se sumó a su receta.
   - Las tapas de empanada y la de tarta quedan como estaban. Falta mirar en el paquete si llevan grasa vacuna.
- **9. Categorías:** van por lo que es cada alimento o por cómo se usa, y nunca por cómo se conserva. Por eso el atún es proteína y la canela queda en dulces, porque va en preparaciones dulces.
   - Garbanzos a legumbres.
   - Manzanilla, cappuccino y yerba de menta a infusiones y bebidas.
   - Choclo cremoso a verduras, como el choclo en lata.
   - Sacar «Conservas» de la lista pasa al Sprint 9.
- **10. Latas:** el atún y la lata de lentejas se cuentan en latas.
- **11. Notas:** la yerba sin la frase de la menta, el choclo «en lata» y el arroz con «Intentar».
- **12. Recetas:**
   - **a.** Avocado toast: sartén y un paso al final, «Cocinar el huevo y ponerlo arriba».
   - **b.** La olla, en los dos fideos.
   - **c.** Milanesa:
     - almuerzo y cena, cotidiana;
     - sartén u horno, como «uno de estos»;
     - aceite opcional, para la sartén, y olla opcional, para el puré.
   - **d.** Arroz con verduras: siguen 2 cebollas o 1 atado. Suma aceite, wok y olla, y el verdeo queda sin la nota.
   - **e.** Coliflor: el orégano y el condimento para carne, opcionales.
   - **f.** Hummus: minipimer y 50 ml de leche.
   - **g.** Pizza: horno y pasos. La harina ya trae levadura.
   - **h.** Tostadas con huevo: quedan.
   - **i.** Pochoclos: sin errores de tipeo.
   - **j.** Claude escribió los pasos de las 10 recetas que no tenían. Empiezan con «(claude)», que la app muestra al lado de «Preparación» y no cuenta como paso.

Al mate se le sumó una etiqueta: ahora dice «Vegana sin miel», porque la miel pasó a vegetariana.

## Esperan una función

Parecen errores, pero ya los anotaste en Notion y van en el Sprint 9:

- **La sal:** figura obligatoria en 8 recetas y falta en el arroz con berenjena. Tu nota pregunta «¿qué hacemos con la sal?».
- **El mate:** figura umami porque todavía no existe el sabor amargo.
- **Los envases:**
  - El condimento de limón y pimienta y las pasas figuran en «frasco mediano», y las alcaparras no tienen frasco: faltan el frasco largo y el chico.
  - Las harinas de lentejas y de arvejas están en latas, pero lo que va por estado no tiene «lata» entre sus envases.
- **Las unidades:** el pan de pancho y las salchichas se miden en porciones de un paquete de 6. Por eso el pan de pancho quedó en 3,996 (0,666 paquetes × 6) y se ve «0,67 paquetes». Es el caso de «que la cantidad sea exacta». Queda así para reproducirlo cuando se arregle.

## Para la app

Estos puntos pasaron al TODO, en los sprints 8 y 9:

- **Al guardar un alimento editado se traba la cocina.** La app guarda en fila el alimento, el stock y cada precio, y cada pedido tarda unos 3 a 4 segundos. Mientras tanto el formulario queda bloqueado y los demás cambios esperan su turno. El arreglo es un solo pedido para todo, como en las recetas.
- **«Se terminó»:** junta al final lo que falta de todos los lugares. Tu nota pide que quede al final de cada lugar.
- **Las planchas pesan de más:**
  - 22 de las 96 celdas del 22/11 quedaron reemplazadas, y del atlas original se usan 38 de sus 74 dibujos (entre ellos, los dos íconos del menú). En total son 2,2 MB.
  - Solo se precarga el atlas original, así que los dibujos nuevos pueden aparecer tarde la primera vez.
- **Los dibujos van por identificador.** Si se renombra uno en la planilla, el alimento se queda sin dibujo hasta actualizar `src/utils/foodArtwork.ts`. Pasó con `pumpkin`, que ahora es `butternut_squash`.
