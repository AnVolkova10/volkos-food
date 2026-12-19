# TODO - Volko's Food

Tablero vivo de la app: qué se hizo, qué sigue y en qué orden.

## Cómo usar este TODO

- [x] Se lee y se ejecuta de arriba hacia abajo.
- [x] Los sprints son por objetivo, no por fecha. Al cerrar cada uno, Ángela lo revisa antes de seguir.
- [x] Primero la base: corregir, limpiar y cargar todos los alimentos y recetas. Las funciones nuevas esperan en el backlog hasta cerrar el Sprint 7.
- [x] En cada sprint va solo lo que se puede hacer ya. Lo que espera una decisión va en «Cosas por cerrar», con quién decide y un default para seguir.
- [x] Un ítem nuevo se conversa antes de construirlo.
- [x] Lo que Ángela anota en Notion (Personal / Projects / Volko's Food) se pasa acá antes de hacerlo. Una vez anotado acá, se borra de Notion, así V3 y V4 quedan limpias (Ángela, 26/11).
- [x] Cada sprint cierra con lint, tests, build y commit.
- [x] Backend: primero tests locales que fijen lo que hace hoy; después un arreglo por test; se publica de a poco, con prueba previa. Arreglos, reestructura y cambios de API nunca van en la misma versión.
- [x] Para cambiar cómo hablan la app y el backend: primero se agrega lo nuevo, después se pasa la app, y lo viejo se quita cuando ninguna pestaña abierta lo usa.
- [x] Para sacar una columna de la planilla: primero una versión del backend que ya no la pide (y lee la planilla con y sin ella), después se borra. Desde ahí, volver a una versión anterior pide restaurar el backup (cambió el 19/11; antes la planilla solo sumaba columnas). Desde la 14, volver más atrás obliga a volver atrás también el frontend: la app publicada usa `getBootstrap` y `consumeInventory`.
- [x] Antes de cambiar la planilla a mano: backup con `npm run sheets -- backup`, vista previa y recién ahí aplicar.
- [x] Las altas van por la app o su API; `npm run sheets` es para leer, respaldar y corregir.
- [x] Hallazgos con evidencia: `docs/BACKEND_REVIEW.md` (códigos M, E y S). Lo ya hecho: `docs/HISTORIAL.md`.

## Decisiones cerradas

- [x] Backend: Google Sheets + Apps Script, publicado con `npm run backend:release` (clasp). La app usa la versión 26 (26/11).
- [x] El ID de la planilla vive en las propiedades del script, no en el código.
- [x] Acceso directo a la planilla con una cuenta de servicio que solo ve esa planilla.
- [x] `main` publica en Vercel.
- [x] Nada de Claude web: ni artifacts, ni Claude Docs, ni conectores de claude.ai. Notion entra como servidor local.
- [x] Diseño: la mesa en bandejas (aprobado el 17/11).
- [x] Ilustraciones nuevas: mismo estilo, generadas con Codex con el prompt de `docs/DESIGN_DIRECTION.md`.
- [x] App personal: sin cuentas ni usuarios.
- [x] Medidas: un alimento lleva número solo si la app lo mantiene sola o se cuenta de un vistazo; si no, lleva estado (hay, queda poco, no hay). Lo que va en frasco sin gramos se mide en porciones. Lo que se mide se ve en envases y se guarda en su medida. El detalle, en `docs/MEDIDAS.md` (18/11 y 19/11).
- [x] Recetas: «Para hoy», «A la verdulería» (solo falta lo que se vende en la verdulería, según el mercado de cada alimento, desde el 25/11), «Falta poco» (falta una cosa) y «No disponible» (faltan dos o más) (19/11).
- [x] Primero la base, después las funciones nuevas. Lo de la v1 va al backlog (18/11).
- [x] Una sola implementación del backend, la de la app; las viejas se borran. Las versiones no se pueden borrar: quedan en el historial del script (18/11).
- [x] «Picante rojo» de la receta de Notion = ají molido (18/11). «Dise mayo» = mayonesa y «coso ahumado» = pimentón ahumado; las verduras van obligatorias (19/11).
- [x] La planilla: auditada columna por columna con Ángela (19/11). Identificadores en inglés y escritos a mano, la bandeja sale de la categoría, el dibujo del identificador, sin emojis ni columnas sin uso. Detalle en `docs/AUDITORIA_PLANILLA.md`.
- [x] Las notas V3 y V4 de Notion (18/11 a la noche) van después de la base: V3 es el Sprint 9, arreglos incluidos, y V4 va al backlog (19/11). El 24/11, la V3 se ordenó en los sprints 9 a 14. El 26/11 se vaciaron las dos en Notion: lo de V4 ya estaba en el backlog, y lo nuevo de V3 pasó a «Cosas por cerrar».
- [x] La planilla de hoy es de prueba: se puede modificar o romper. Los datos reales se cargan al terminar la base (18/11).

## Sprint 0 - Base (hecho)

- [x] Rediseño completo y arreglos de estructura del frontend.
- [x] `clasp` configurado; backend publicado sin el ID en el código.
- [x] Acceso directo a la planilla (`npm run sheets`) con vista previa y backup.
- [x] Revisión profunda del backend, de la planilla y de la v1 en Notion.

## Sprint 1 - Lo que anotaste en Notion

Objetivo: los dos arreglos que ya pediste. Solo frontend.

- [x] Pintar las fracciones con color para lo que queda y gris para lo usado (`FRACTION_STYLE = 'level'`).
- [x] Usar una sola regla para el estado del stock (hay, queda poco, se terminó) en la mesa, Compras, Recetas, el detalle y el panel de cocinar (`src/utils/stockStatus.ts`).
- [x] Decir «Se terminó» y no «Queda poco» cuando algo llega a 0 (E13). El detalle de una receta usa el stock de la app, que llega antes que la respuesta del backend.
- [x] Actualizar `docs/DESIGN_DIRECTION.md`, que todavía describe la silueta completa en gris.

## Sprint 2 - Backend: tests y arreglos

Objetivo: corregir los errores sin cambiar cómo hablan la app y el backend.

- [x] Correr `Code.gs` en Node contra una planilla en memoria (`tests/backend/harness.mjs`), con tests que fijan las respuestas que lee la app (`tests/backendContract.test.mjs`).
- [x] Escribir un test por cada error de la revisión antes de arreglarlo (`tests/backendFixes.test.mjs`).
- [x] Medir el piso de Apps Script, un pedido que no abre la planilla: ~1 s en caliente, ~4 s en frío. Cada lectura tarda 4–5 s y las seis del arranque, 5–7,4 s: hay 3–4 s de trabajo del script por pedido para recortar (18/11).
- [x] Confirmar escrituras reales: las 7 acciones de escritura en una implementación temporal (8 llamadas, una es un rechazo esperado; filas `zz_`, backup antes y después, solo cambiaron esas filas), un guardado en la de la app y dos guardados a la vez, que dejaron una sola fila: el candado funciona en Google.
- [x] Borrar las implementaciones viejas «v0» y «v0.1» (S2). Las versiones quedan en el historial del script.
- [x] Poner `LockService` en todas las escrituras (E4).
- [x] Escribir filas enteras de una vez, no celda por celda (E5, E7).
- [x] Hacer que `updateInventoryItem` y `updateItem` cambien solo lo que reciben (E1, E6). La fecha de vencimiento sigue siendo fecha después de guardar.
- [x] Hacer que `cookRecipe` acumule por alimento, redondee y toque solo cantidad y fecha (E2, E3, M9).
- [x] Rechazar ingredientes repetidos y números que llegan como texto en las recetas (E8, E9); leer bien «1.234,5» (E15).
- [x] Que un dato mal escrito no haga desaparecer el alimento: se muestra con su error (E10).
- [x] Que un dato roto en otra fila no bloquee los guardados: cada guardado mira solo lo que toca (E17).
- [x] Revisar el esquema solo en `migrateSchema`, no en cada pedido (E11). Medido igual que antes, `getItems` en caliente bajó de 4,3–5,1 s a 3,1–4 s (mediana 3,3 s); el piso de Apps Script es ~1,2 s.
- [x] Corregir los datos sueltos con backup y vista previa: fideos `2.4000000000000004`, precio de pañuelitos en un mercado que no tiene (E14).

## Sprint 3 - Backend: orden y velocidad

Objetivo: abrir la app con un pedido y que cada regla viva en un solo lugar. La arquitectura es una propuesta.

- [x] Pasar al repo el script de publicación del backend: `npm run backend:release` (`scripts/release-backend.mjs`). Push, versión, implementación temporal con lecturas y escrituras sobre filas `zz_`, backup y diff, limpieza y pase a la app, sin imprimir ids.
- [x] Separar `Code.gs` por responsabilidad en 10 archivos sin cambiar lo que hace; `npm run sheets -- check`, su test y `.claspignore` leen todos los `.gs`. Publicado solo, en la versión 13.
- [x] Agregar `getBootstrap`: todo lo que necesita la app en un pedido, leyendo cada pestaña una vez (versión 14).
- [x] Pasar la app a `getBootstrap`: abre con un pedido, no seis. Medido en vivo: 2,9–4,9 s (mediana 4,2 s), contra 3,8–6,6 s (mediana 4,9 s) de las seis lecturas en paralelo.
- [x] Calcular en el frontend, con tests, qué se puede cocinar, qué falta y qué se descuenta (`src/domain/`: `availability.ts`, `shopping.ts`, `cooking.ts`). Dio lo mismo que el backend en todas las ramas; su respuesta quedó grabada en `tests/fixtures/availability.json`. Se actualiza al instante con cada cambio de stock.
- [x] Cocinar: la app manda lo que se descuenta y el backend lo aplica con candado, controlando el stock (`consumeInventory`, versión 14). Probado en Google: descuenta, y si no alcanza rechaza sin tocar nada.
- [x] Compras: mostrar los alimentos sin fila de stock (E12) y los precios aunque el mercado no esté en la lista (E14).
- [x] Pedir una clave para escribir (S1): la app la manda desde Ajustes («Clave para guardar») y el backend la exige solo si la propiedad `WRITE_KEY` tiene valor (versión 14).
- [x] **Ángela:** activar la clave (18/11). Probado en Google: sin clave o con otra, el guardado se rechaza con «Falta la clave para guardar»; con la clave, guarda. Para publicar el backend, el script la toma de `.env.release`, ignorado por git, sin mostrarla.
- [x] Pedir la clave también para leer (versión 16): sin ella no se lee ni se guarda, y el rechazo llega antes de abrir la planilla. Un dispositivo sin la clave ve una puerta («Knock, knock») en lugar de la cocina hasta escribirla; con una equivocada, la puerta se sacude y no la guarda. Probado en el sitio publicado, en un navegador nuevo: la puerta, ningún dato de la cocina, y una clave equivocada rechazada.
- [x] Arreglo que salió de esa comparación: con manteca y queso crema en stock, cocinar tostadas fallaba siempre. `cookRecipe` pedía elegir el untable aunque las dos opciones son básicos, que no se descuentan, y el panel no ofrece el grupo. Con `consumeInventory` descuenta solo el pan.
- [x] Pasar a `src/domain/cooking.ts`, con tests, la lista de lo que se descuenta. Comparada con `cookRecipe` antes de quitarlo: el mismo stock en seis combinaciones; la única diferencia son las tostadas.
- [x] Quitar lo que la app ya no usa: las lecturas por pestaña, `getAvailableRecipes`, `getShoppingListCandidates`, `cookRecipe` y `Availability.gs` entero (versión 15). Probado en Google: responden «acción desconocida», y las 10 escrituras de prueba pasan con la clave.

## Sprint 4 - Medidas

Objetivo: que cada alimento se lleve de la forma más simple que sirva, y que cocinar descuente bien. Acordado el 18/11; el detalle está en `docs/MEDIDAS.md`.

- [x] Acordar la regla: se cuenta, se mide o va por estado. Precios y migraciones al backlog (18/11).
- [x] **Ángela:** revisar `docs/MEDIDAS.md` (19/11). Los dos frascos medianos son «frasco mediano»; el de plástico es «pote de plástico». Arroz, 4 porciones por frasco; cereales, 15. Sumó el estado «A la verdulería» y cambió «Para después» por «No disponible».
- [x] Sumar columnas sin tocar las de hoy: en `Items`, cómo se lleva (`track`), envase (`container`) y contenido (`content`); la medida va en `unit`. En `Inventory`, el estado (`state`). Las agrega `migrateSchema`, que ahora corre en cada `test-deploy` antes de leer.
- [x] Cargarlas con la lista revisada, con backup y vista previa, y corregir los nombres: la migración es una función probada (`scripts/migrations/measures.mjs`) y se aplicó con `npm run sheets -- patch`, el comando nuevo para muchos cambios de una vez: 195 celdas en 119 filas, releídas iguales (19/11). Comparada con el backup de antes: 22 se cuentan, 10 se miden, 25 por estado y 4 utensilios; lo que se cuenta o se mide se lee igual que antes; nada fuera del plan cambió. Su rollback quedó en `.sheets-backups/`.
- [x] Juntar «Lata de lentejas» con «Lentejas» (archivada, en latas) y sumar el curry, por la API.
- [x] Lo que va por estado: en la mesa, hay · queda poco · no hay en lugar del − / +; no se descuenta; «queda poco» y «no hay» van a Compras, donde «Ya compré» lo vuelve a «hay» con un toque.
- [x] Lo que se mide: se ve y se carga en envases, de a ¼ (M8); la planilla lo guarda en su medida, así cocinar descuenta exacto (un frasco de N porciones se cocina N veces y queda en 0). Cambiar cuánto trae un envase mantiene cuántos envases hay.
- [x] Reescribir las 34 filas de recetas en la medida nueva; sin cantidad para lo que va por estado y para utensilios (M6). El formulario de recetas pide la cantidad de lo que se cuenta o se mide (M11).
- [x] Al terminar de cocinar, marcar con un toque si quedó poco o no hay de lo que va por estado y usa la receta.
- [x] Qué se puede cocinar con las medidas nuevas y los cuatro estados acordados (E16). `base` deja de usarse (M14).
- [x] El formulario de alimentos: cómo se lleva, en qué viene y cuánto trae, en qué frasco va; sin «No descontarlo al cocinar».
- [x] Publicar el backend con su prueba previa: versión 17 (19/11). Las 14 escrituras de prueba pasaron, y el diff mostró solo las columnas nuevas.
- [x] La copia guardada en cada dispositivo pasa a v2: la de antes tenía las cantidades en la unidad vieja.
- [x] **Ángela:** recargar la app en cada dispositivo y revisar la mesa, Compras y una receta (lista en el cierre del 19/11).

## Sprint 5 - Recetas

Objetivo: cargar recetas sin miedo a equivocarse.

- [x] Guardar una receta con todos sus ingredientes en un solo pedido: `saveRecipe` (versión 18). Valida todo antes de escribir, así que se guarda la receta entera o nada. Las filas van primero y la receta al final: si un alta se corta, mandarla de nuevo no duplica nada.
- [x] Editar una receta y sus ingredientes desde la app: «Editar» en la ficha. El editor arranca de la lectura de esta visita y el identificador no cambia. Guardar reemplaza los ingredientes: las filas se reescriben donde están, las nuevas van al final y las que sobran se borran.
- [x] Archivar una receta, con confirmación: «Archivar» en el editor. Sale de Recetas con sus ingredientes intactos; se recupera desde su ficha o desde Ajustes › Archivados, y no deja avisos en la planilla.
- [x] Una receta con el mismo alimento en dos filas se lee como una con el total: huevo 1 + 2 descuenta 3, no 4. Vale para qué se puede cocinar, el panel de cocinar, la ficha y el editor; al guardarla, las filas quedan unidas (E8).
- [x] Dar de alta berenjena, tomate, tajín, lechuga y zapallo. Tomate y tajín los cargó Ángela desde la app; berenjena, lechuga y zapallo, por la API, como su tomate.
- [x] Cargar la receta de Notion: «Arroz con berenjena asada y milanesa de soja», como la aprobó Ángela. Hoy cae en «A la verdulería»: faltan berenjena, tomate, cebolla morada, lechuga y zapallo.
- [x] Publicar el backend con su prueba previa: versión 18 (19/11). Pasaron las 20 escrituras de prueba, entre ellas crear, agrandar, achicar y archivar una receta. El diff mostró solo las filas `zz_`.
- [x] **Ángela:** recargó la app y probó editar y archivar una receta: todo bien (19/11).
- [x] Quitar `addRecipe` y `addRecipeItem`: versión 19 (19/11). Probado en Google: responden «acción no soportada» sin escribir nada, y las demás escrituras de prueba pasan.

## Sprint 6 - Auditoría de la planilla

Objetivo: la planilla perfecta antes de cargar lo real. Decidido con Ángela el 19/11; el detalle está en `docs/AUDITORIA_PLANILLA.md`.

- [x] Auditar cada pestaña y cada columna con Ángela (19/11).
- [x] Limpiar los datos con `patch`: categorías por góndola, identificadores en inglés, unidades, mínimos y cantidades viejas de lo que va por estado, notas del stock al alimento, y en las recetas dificultad, ocasión, pasos, nombres y descripciones.
- [x] Yerba y café se miden en frascos grandes: 10 mates y 50 tazas por frasco.
- [x] Backend 20: deja de pedir `img`, `taste`, `base`, las notas del stock, `currency` y la unidad de los ingredientes de una receta; suma `flavor` en las recetas.
- [x] La app: la bandeja sale de la categoría y el dibujo del identificador; el identificador se escribe a mano; lugares en el orden de Ángela, con «arriba de la cocina»; atados y botellas; dificultad del 1 al 5, ocasiones y sabores en las recetas; la dieta de cada receta, calculada; aviso al cambiar la medida de un alimento que está en recetas.
- [x] Cocinar para N porciones: se elige al cocinar y las cantidades se multiplican (M12, sale del backlog).
- [x] `npm run sheets -- layout`: borra las columnas que se van, ordena las columnas y las filas. Aplicado el 19/11, con Ángela sin guardar: las cinco pestañas tienen las mismas filas con el mismo contenido.
- [x] Reglas de grupo en las recetas: «dos de estos», «tres de estos» y grupos opcionales (backend 21).
- [x] «Uno o más de estos»: el grupo lleva una de sus opciones o varias, hasta todas (backend 22). Pedido de Ángela para una milanesa con rúcula, con puré o con las dos, en una sola receta.
- [x] El stock no se pone en cero: Ángela ya carga el real y lo deja como está (19/11).

## Sprint 7 - Cargar todo

Objetivo: la planilla con todo lo que hay en casa y las recetas que querés.

Cómo, acordado el 19/11:

1. Ángela va lugar por lugar y trae la lista de cada lugar, con lo que hay y cuánto.
2. La charlamos. De lo nuevo, Claude propone el resto: identificador en inglés, tipo, categoría, cómo se lleva, mínimo y mercados. Ángela lo aprueba o lo corrige.
3. Claude lo carga directo en la planilla por la API de la app, con un backup antes y una comparación después. Usa el mismo candado que la app, así que se puede seguir usando mientras tanto.

De lo que ya está, se corrige el stock y el lugar.

- [x] Sobre la heladera
- [x] Freezer. Cargado el 19/11. Stock: milanesas de carne 9, de soja 5, pechugas 3, tapas de empanada 12, pan en rodajas 17; lo demás ya estaba. Nuevos: bocaditos de calabaza (12) y de verdura (20), del Mayorista; milanesa de soja rellena (2, de la dietética, en general vegetariana); pan de pancho (4); salchichas (3); queso cremoso (200 g, suelto, en kilos); albahaca y ajo y perejil congelados (este, en pote de plástico). En 0: tapa de tarta, lentejas cocidas, y los nuevos hamburguesas, matambre de cerdo y carne para la parrilla (en kilos). El 20/11, sorrentinos en 0.
- [x] Heladera. Cargado el 19/11. Nuevos: naranjas y rapiditas (de Coto y Mayorista). Stock: leche 2500 ml, queso rallado 35 g, crema de leche en 0, alcaparras en poco; lo demás ya estaba como lo contó Ángela. En 0, como faltantes: berenjena, lechuga, tomate y los nuevos zanahoria, brócoli, champiñones, manzana verde, cebolla de verdeo, hinojo, apio, jamón cocido, queso en fetas y dulce de leche. Archivados: lima, choclo, manzana roja y uvas. La manteca pasó a gramos (paquete de 200 g, poco desde 50 g): 30 g en los fideos con manteca y 10 g en las tostadas. Los morrones (2) y la palta (1) pasaron del freezer a la heladera. El 20/11: las naranjas eran mandarinas (2, la naranja en 0); nuevas en 0 sandía, frutillas y ciruelas.
- [x] Alacena superior derecha
- [x] Alacena superior izquierda
- [x] Arriba de la cocina
- [x] Cocina
- [x] Mesada
- [x] Cajones
- [x] Bajo mesada
- [x] Baño
- [x] Lo que estaba en la planilla y no apareció en ningún lugar: ¿se archiva o queda en 0?
- [x] Cargar las recetas, una por una, con aprobación antes de guardar.
- [x] Revisión de la carga (24/11): cada alimento, cada receta y cada dibujo, con la planilla leída por el backend y la lógica de la app. Corregido por la API, con backup y comparación: seis nombres, la dieta del café (ahora «Café con leche» dice «Vegetariana») y la del choclo en lata, dos dietas repetidas, «hypermercado» en los utensilios y los dos avisos de Ajustes. Detalle en `docs/REVISION_CARGA.md`.
- [x] **Ángela:** contestar las 12 preguntas de `docs/REVISION_CARGA.md`. Contestadas y aplicadas el 24/11: dietas, categorías por lo que es cada alimento, latas, notas, harina de garbanzo, horno y minipimer, y en las recetas los utensilios que faltaban, la leche del hummus y los pasos de las 10 que no tenían, escritos por Claude y marcados «(claude)». Detalle en `docs/REVISION_CARGA.md`, sección «Respuestas».

## Sprint 8 - Ilustraciones

Objetivo: que cada alimento tenga su dibujo en el mismo estilo.

- [x] Pasar al repo los scripts de recorte y armado del atlas. Hecho el 24/11: `npm run atlas` (`scripts/atlas.mjs`) recorta una plancha nueva por la silueta de cada objeto, saca dibujos de un atlas viejo y arma el atlas. Rehace los del 17/11, que seguían en una carpeta temporal. Los de Codex del 22/11 no aparecieron en las carpetas temporales (en el historial de Codex no busqué), y este los reemplaza.
- [x] Listar los alimentos sin ilustración propia: `docs/ilustraciones/PENDIENTES.md`, que se completó lugar por lugar en el Sprint 7.
- [x] Dibujar los envases de `docs/MEDIDAS.md` (frasco grande, frasco mediano, especiero, pote de plástico) para lo que va en frasco. Lo hizo Codex el 22/11, con la foto de los frascos.
- [x] Armar el prompt para Astra (pedido de Ángela, 19/11). Cada alimento con su dibujo, realista, sin repetir ninguno; lo que va en frasco, dibujado en su frasco. Hecho el 19/11: Ángela pasa las fotos de un lugar, Astra dibuja los productos como son en la foto, en el estilo de los dibujos que ya están. La indicación y la referencia de estilo están en `docs/DESIGN_DIRECTION.md`. Empieza por la heladera.
- [x] Recortar la plancha, sumarla al atlas y asignar cada dibujo. Lo hizo Codex el 22/11: `household-atlas.webp` (96 dibujos) y `packaging-atlas.webp` (32 retocados), asignados por identificador en `src/utils/foodArtwork.ts`. Revisados uno por uno el 24/11: cada dibujo cae en su alimento, y 143 de los 144 activos tienen el suyo.
- [x] Rearmar las planchas con lo que se usa. Antes eran tres atlas (2,2 MB): 22 de las 96 celdas del 22/11 habían quedado reemplazadas por las retocadas o sin alimento (`pumpkin`), y del atlas original se usaban 38 de sus 74 dibujos. Además, solo se precargaba el original, así que los dibujos nuevos podían aparecer tarde. Hecho el 24/11:
  - un solo atlas de 1,5 MB con los 147 dibujos que se usan, precargado entero;
  - cada dibujo, guardado sin pérdida en `docs/ilustraciones/dibujos/` con el id de su alimento como nombre;
  - comparado alimento por alimento con su dibujo de antes: cada uno tiene el mismo, sin diferencias a la vista.
- [x] Avisar cuando un alimento activo no tiene dibujo. Hecho el 24/11: `npm run sheets -- check` los lista (hoy 3), y así se sabe cuándo hay 10 para la próxima tanda. También avisa de un dibujo cuyo id ya no está en la planilla, como pasó con `pumpkin` → `butternut_squash`. La próxima tanda pasó a «Cosas por cerrar».

## V3: propuesta del 24/11, para que Ángela la revise

Lo que Ángela anotó en Notion para la V3, del 18/11 al 24/11, más lo que salió de la revisión de la carga, ordenado por importancia y por tipo de trabajo. Ángela pidió empezar por las recetas. Antes de arrancar, lo revisa.

- Los identificadores quedan en inglés (decidido el 19/11 y confirmado por Ángela el 24/11), y las fotos de los frascos ya se usaron en el Sprint 8.
- Cada pantalla que se toca se prueba en el ancho de un celular antes de cerrar su sprint, porque desde el celular se va a descontar y cocinar.
- El tamaño de cada sprint es relativo a los otros: chico, mediano o grande.
- Lo que espera dibujos de Astra o una decisión de Ángela está en «Cosas por cerrar», no dentro de un sprint.

## Sprint 9 - Recetario

Objetivo: encontrar rápido qué cocinar.

Trabajo: casi todo solo en la app; «amargo» pide una versión chica del backend. Tamaño: mediano. Puede ir antes o después del Sprint 10, porque ninguno depende del otro.

- [x] Filtrar y ordenar las recetas por tiempo, dificultad, momento del día, ocasión, sabor y dieta (pedido de Ángela, 19/11; estaba en el backlog). La auditoría dejó las columnas listas. Hasta acá solo se buscaba por nombre y se filtraba por si se puede cocinar. Hecho el 25/11 (`src/domain/recipeFinder.ts`), como se acordó con Ángela. La búsqueda, los filtros y el orden siguen puestos al abrir una receta y volver. Cómo funciona:
  - los filtros son momento del día, ocasión, sabor, dieta, tiempo (hasta 10 o hasta 30 minutos) y dificultad. Primero fueron chips simples, detrás de un botón «Filtros». Desde el 25/11 son una fila de pastillas: ver «Filtros más modernos» en «Cosas por cerrar»;
  - en un mismo filtro las opciones se suman; entre filtros, la receta cumple todos;
  - la dieta es un solo chip, «Veg», que trae las vegetarianas y las veganas;
  - se ordena según la hora, por las más rápidas y por las más fáciles, siempre dentro de los cuatro grupos. Los tres órdenes se combinan (Ángela, 25/11), siempre en ese orden: primero la hora, adentro las más rápidas y, a igual tiempo, las más fáciles;
  - faltan datos: 7 recetas sin sabor, 6 sin ocasión y 2 sin dificultad, que con esos filtros no aparecerían. Claude le pasó a Ángela una propuesta el 25/11, y Ángela la aprobó con dos cambios: el Arroz con berenjena va solo «Para llevar», y la Milanesa con rúcula y/o puré suma «Para compartir». Cargado por la API el 25/11, con backup antes y comparación después: cambiaron esas 16 celdas y nada más;
  - de paso, un chip marcado se volvía ilegible bajo el puntero, y en el celular el último que se toca queda así: arreglado para todos los chips de la app.
- [x] Recetas según la hora del día (estaba en el backlog, desde la v1). Hecho el 25/11, como el orden «Según la hora», que es el de entrada: dentro de cada grupo, primero las de la comida de esa hora, sin esconder ninguna. Desayuno hasta las 12, almuerzo de 12 a 16, merienda de 16 a 20 y cena desde las 20 (Ángela, 25/11); de madrugada sigue la cena. La colación y los postres no tienen hora propia.
- [x] Una receta al azar (estaba en el backlog, desde la v1), para no tener que decidir qué comer (Ángela, 25/11). Hecho el 25/11: un botón con un dado que rueda (`src/components/RandomButton.tsx`, con su pinta aparte en `RandomButton.module.css`). Cada vez que se toca trae una receta que no mostró todavía, hasta pasar por todas. Con un panel abierto se corre, para no dejar un formulario a medias, y «volver» lleva a donde se estaba. Probado con el reloj fijo en las cuatro franjas y de madrugada. Las casillas valen para cada dispositivo, como la clave. Cómo funciona:
  - un botón sin palabras, lindo, moderno, llamativo y animado, que flota en todas las pantallas (la mesa, Recetas y Compras) y se ve siempre, aunque se baje;
  - al tocarlo abre una receta lista («Para hoy») de la comida de esa hora; tocarlo de nuevo trae otra. Si a esa hora no hay nada listo, lo avisa;
  - no usa los filtros del recetario;
  - en Ajustes, casillas escondidas que arrancan sin marcar:
    - sumar las de «A la verdulería», por si hay ganas de cruzar;
    - «Almuerzo o cena», para un azar del mediodía o de la noche a cualquier hora;
    - «Rápidas», solo las de 20 minutos o menos (sumada por Ángela el 25/11);
  - desde el 25/11 es un dado de 20, de rol, naranja brillante y perlado (Ángela). Al tirarlo pasan sus números y cae en uno;
  - si Ángela quiere, en el Sprint 14 Fable le mejora la pinta.
- [x] Duplicar una receta para usarla de base: «Duplicar», al lado de «Editar», abre el formulario de receta nueva con todo copiado, el nombre con «(copia)» y el identificador con `_2`, por si solo hay que cambiar el nombre (Ángela, 25/11). Es la excepción a escribir el identificador a mano (19/11). Hecho el 25/11. Si `_2` ya existe, aunque sea una receta archivada, va `_3`, y así. La copia se abre en un formulario propio, así que una receta nueva a medio cargar en «Nueva receta» no se pierde. En el celular, «Cocinar» va a lo ancho y «Editar» y «Duplicar» van abajo.
- [x] Sabor «amargo», para el mate (figuraba umami). El backend solo acepta salado, dulce, ácido, picante y umami, así que pide una versión nueva, la 23, que solo suma ese sabor. Después, Claude le cambia al mate umami por amargo, por la API (Ángela, 25/11: «todo vos»).
  - Versión 23 publicada el 25/11 con el procedimiento de siempre: implementación temporal, las escrituras de prueba, limpieza y comparación (solo cambió la fecha de la salsa de soja). El chequeo de publicación y un test usaban «bitter» como ejemplo de sabor inválido: ahora usan otro.
  - La app ofrece «Amargo» en el formulario y en los filtros.
  - El mate se cambió después del push, cuando Vercel ya había publicado la app que conoce «Amargo»: si no, la app publicada habría mostrado «bitter» tal cual. Se cambió por la API el 25/11, con backup antes y comparación después: cambió esa celda y nada más. Antes se probó en la app, con el backend en memoria: el mate muestra «Amargo», el filtro lo encuentra y el formulario lo conserva.
- [x] «A la verdulería» con su color: un violeta berenjena con su fondo suave, como los otros estados, en la tarjeta y en la receta (Ángela, 25/11: sin captura; si hace falta, se ajusta después). Hecho el 25/11: `--greengrocer` en `src/styles/global.css`. Hasta acá usaba el mismo verde que «Para hoy».
- [x] «A la verdulería» según el mercado de cada alimento, y no según la bandeja de frutas y verduras. Hasta acá, si se terminaban el choclo en lata, el choclo cremoso o el tomate disecado, la receta mandaba a la verdulería. Manda a la verdulería lo que la tiene entre sus mercados, aunque tenga otros. Así también mandan las lentejas, las nueces, la miel, el ají molido, el laurel, el pimentón ahumado, la provenzal, la albahaca, el ajo y perejil y la manzanilla, que se venden en la verdulería (Ángela, 25/11). Hecho el 25/11 (`isFromGreengrocer`, en `src/domain/availability.ts`), y `docs/MEDIDAS.md` lo dice así. Con la cocina de ese día, ninguna receta cambió de grupo. La mesa no cambia.
- [x] Sacar «Conservas» de las categorías (24/11), después del anterior: cada alimento va por lo que es, no por cómo se conserva. Solo tenía las aceitunas y las alcaparras. Ángela no las veía en Verduras ni en Condimentos. Claude buscó qué son: la aceituna es el fruto del olivo y aporta sobre todo grasa; la alcaparra es el capullo de una flor y se usa como condimento. Decidido el 25/11:
  - las aceitunas van a «Aceites», que pasa a llamarse «Aceites y grasas»;
  - las alcaparras van a «Aderezos y salsas», con la mostaza y el vinagre;
  - la bandeja «Aderezos y conservas» pasa a llamarse «Aderezos y aceites». En la mesa no se mueve nada, porque las dos ya estaban en esa bandeja;
  - hecho el 25/11. Las dos se pasaron por la API, con backup antes y comparación después: cambiaron esas dos celdas y nada más. `preserves` ya no se ofrece, pero una fila vieja que lo tenga sigue cayendo en su bandeja. `docs/AUDITORIA_PLANILLA.md` y `docs/DESIGN_DIRECTION.md` lo dicen así.

## Sprint 10 - Arreglos

Objetivo: que lo de todos los días ande sin trabas.

Trabajo: solo en la app, salvo el guardado de un alimento, que pide una versión nueva del backend. Tamaño: chico (siete arreglos chicos y uno mediano). Va antes del Sprint 11, porque crear un alimento desde la receta usa ese mismo guardado.

Ángela contestó las dudas el 25/11: lo que no contestó va como lo propuso Claude.

- [x] Al guardar un alimento editado, que no se trabe la cocina. La causa (revisión del 24/11): se guardan en fila el alimento, el stock y cada precio, unos 3 a 4 segundos por pedido, con el formulario bloqueado, y los demás cambios esperan su turno. Propuesta: un solo pedido, como `saveRecipe`. Decidido el 25/11:
  - un solo pedido, `saveItem`, en una versión nueva del backend, la 24, que manda solo lo que cambió;
  - el panel se cierra apenas se toca «Guardar» y se guarda por detrás (Ángela: hoy queda trabado hasta que se guarda);
  - si falla, avisa y vuelve a abrir el panel con lo que se escribió.

  Hecho el 25/11. Versión 24 publicada con el procedimiento de siempre: implementación temporal, las escrituras de prueba, limpieza y comparación (solo cambió la fecha de la salsa de soja). En Google, el alimento con su stock y su precio tarda unos 3 segundos en un pedido; antes eran tres pedidos, unos 10 segundos. Cómo queda:
  - al editar, la mesa muestra el cambio en el acto, y al llegar la respuesta avisa «cambios guardados»;
  - se manda solo lo que se tocó en el formulario desde que se abrió. Así no se pisa una cantidad cambiada en la mesa, o una receta cocinada, mientras tanto;
  - si la planilla lo rechaza, la mesa vuelve a como estaba y avisa por qué. Si no hay otro panel abierto, el panel se vuelve a abrir con lo escrito; si hay otro, lo escrito espera a la próxima vez que se edite ese alimento;
  - de paso, el panel de editar abre siempre al día: antes, al reabrir el mismo alimento, mostraba lo que había quedado de la vez anterior, aunque la cantidad hubiera cambiado en la mesa;
  - un alimento nuevo también va en un solo pedido, pero espera la respuesta: «Guardar y cargar otro» vacía el formulario recién cuando se guardó. Si Ángela quiere que también se cierre en el acto, es un cambio chico;
  - `addItem`, `updateItem` y `upsertItemPrice` siguen en el backend para las pestañas abiertas antes; la app ya no los usa;
  - de paso, la ficha abierta se pone al día si la cantidad cambia en otro lado: el editor, cocinar o una lectura nueva. Antes seguía mostrando la vieja, y un toque en el + partía de ella;
  - probado en la app publicable, con cada guardado demorado 2,5 segundos como en la planilla. Salió bien en todos estos casos:
    - un guardado que sale bien y uno rechazado;
    - un rechazo con Ajustes abierto, y otro con el mismo alimento abierto de nuevo en el editor: el editor recupera lo del intento rechazado, y lo retocado mientras tanto se pierde;
    - «Actualizar» en medio de un guardado que sale bien y de uno rechazado.
- [x] Al tocar afuera del panel de un alimento, a veces no se cierra. Hoy se cierra solo con el fondo de la mesa o una bandeja: que se cierre con cualquier toque afuera, y que tocar otro alimento abra el suyo. Hecho el 25/11: se cierra con un toque en cualquier lado, también el buscador, la barra de arriba o los márgenes. Otro alimento abre su ficha, el mismo la cierra, y un panel o un aviso encima la dejan como está. Cuenta el toque y no el apoyo del dedo, así que empezar a deslizar no la cierra. Probado en compu y en celular.
- [x] El panel de agregar o editar, de un alimento o de una receta, entra desde la izquierda aunque está a la derecha, y el rebote es tosco: que entre de su lado y suave. La causa (25/11): al abrirse, el navegador enfoca el primer campo cuando el panel todavía está afuera y corre todo para mostrarlo, 520 px de costado en la compu y para abajo en el celular. Hecho el 25/11:
  - la caja del panel ya no se puede correr (`overflow: clip` en `src/components/Sheet.module.css`). Medido cuadro a cuadro en los paneles de alimento nuevo, receta nueva y editar: en la compu entran desde la derecha y en el celular suben parejo, sin rebote;
  - de paso, el panel de editar ya entra con el formulario armado. Antes mostraba un instante «Trayendo los datos al día…» y dibujaba el formulario en medio de la entrada, y en el celular perdía cuadros al empezar;
  - el foco no se demora hasta que el panel entra, como se había propuesto: con la caja fija ya no hace falta, y en el celular demorarlo puede impedir que salga el teclado;
  - con el teclado de un celular de verdad no se pudo probar: si al escribir un campo queda tapado por el teclado, avisar.
- [x] La animación de la mesa da un salto al final, entre el movimiento y cómo queda. Pasa en la compu; en el celular es fluido (Ángela, 25/11). Ángela cree que es por los datos que llegan después de la copia guardada, y se ve como un corrimiento de pocos píxeles. No es grave si no se arregla. Hecho el 25/11. La causa era otra:
  - la entrada fundía la mesa desde transparente, y una mesa que no es del todo opaca el navegador la dibuja plana. Durante toda la entrada la capa oscura de abajo quedaba encima del mantel y los dibujos acostados. Al terminar el fundido la mesa pasaba de golpe a 3D: el mantel se aclaraba y cada dibujo se paraba, unos píxeles más arriba. En el celular la mesa es plana, por eso ahí no pasaba;
  - medido en cámara lenta, con capturas cuadro a cuadro en una pantalla de 1920 × 1080: la diferencia entre dos cuadros seguidos saltaba a 31 justo al terminar, contra 1 a 3 en el resto del movimiento;
  - ahora la mesa inclinada se funde desde el escenario que la rodea, fuera de su 3D, con la misma curva y la misma duración (`.stage[data-tilted]`, en `src/screens/MatScreen.module.css`). Medido igual: ya no hay salto, y durante la entrada se ve el mantel claro y los dibujos parados;
  - primero el fundido iba en una caja nueva alrededor de la mesa, y así se publicó el 25/11. Esa caja mide lo que la mesa antes de inclinarse, hasta un décimo más que su lugar. Se salía por arriba y por abajo: la página tenía scroll y la caja tapaba «Tipo» y «Lugar», que no tomaban el clic (Ángela, el mismo día). Arreglado el mismo 25/11, ya sin la caja. Probado en 1366 × 768, 1536 × 740, 1536 × 864, 1920 × 950, 1920 × 1080 y 2560 × 1440, con la barra de scroll de Windows visible y clics reales: la página no se desborda y «Tipo» y «Lugar» responden;
  - las otras dos sospechas no eran: la barra de scroll de Windows nunca aparece, porque la página no se desborda, y con los mismos datos, que lleguen tarde no mueve nada. Si llegan datos distintos de la copia, los alimentos van a su lugar nuevo con su movimiento, a propósito.
- [x] Pocos cuadros por segundo al mover la bandeja con el mouse o al elegir un alimento (Ángela, 25/11, junto con el anterior): ver qué se puede hacer. Hecho el 25/11, medido con la app publicable, en una pantalla de 1920 × 1080 con los 164 alimentos de la planilla y el puntero moviéndose parejo sobre la mesa. Se midió en un navegador de prueba, sin placa de video, más lento que una compu de verdad: las cifras sirven para comparar antes y después, y cómo se siente lo juzga Ángela en su pantalla.
  - **mover la bandeja:** en ese navegador, pasó de 13 a 15 cuadros por segundo a 32 a 35, y el trabajo de estilos por cuadro de unos 43 ms a unos 4,5. La inclinación pasaba por variables que hereda toda la mesa, así que el navegador recalculaba sus ~1.500 elementos en cada cuadro. Ahora cada cuadro cambia solo la inclinación de la mesa. Los dibujos ya no giran en cada cuadro para seguir mirando de frente: se inclinan con la bandeja los pocos grados del mouse, y eso no se ve. Comparado con capturas en la inclinación máxima, la diferencia promedio fue de 0,38 sobre 255. Girarlos costaba la mitad de los cuadros. Si Ángela nota la diferencia y prefiere que sigan girando, se vuelve atrás a ese costo;
  - **elegir un alimento:** el código por toque bajó de unos 15 ms a unos 10, porque ya no se vuelven a dibujar los 164 alimentos, solo los dos que cambian. El resto del costo es el navegador dibujando la mesa 3D, y eso no se puede medir bien sin una placa de video: lo juzga Ángela en su pantalla;
  - de paso, al cerrar una ficha la bandeja sigue desde donde estaba, en vez de volver de golpe al centro.
- [x] La bandeja que se inclina con el mouse tapa cosas: los dibujos tapan el título «Frutas y verduras» y la esquina de arriba (captura en Notion). El movimiento queda igual. Hecho el 25/11:
  - en la mesa inclinada, un alimento se para y sobresale por encima de su celda, más cuanto más grande es. La captura de Ángela era de cuando había menos alimentos y las celdas eran más grandes. Con los 164 de hoy, con el mouse en la esquina de arriba a la izquierda, sobresalía sobre el título unos 5 px con celdas de 60, unos 9 con celdas de 77 y unos 15 con celdas de 103;
  - ahora, entre el título de cada bandeja y su primera fila queda un aire de un quinto de la celda (`rise`, en `src/utils/matLayout.ts`), que crece con los dibujos. Si con ese aire la mesa no entra en la pantalla, se arma sin él, como antes, en vez de quedar plana: el aire nunca le saca la inclinación. Medido en 1536 × 864, 1920 × 1080 y 2560 × 1440, por tipo y por lugar, con el mouse en siete lugares: ningún dibujo tapa un título ni se sale de la mesa. Las celdas casi no cambian: a 1920, de 77 a 76 px;
  - en el celular no cambia nada: ahí la mesa es plana y los dibujos no se paran.
- [x] Buscar también por identificador: «soy» encuentra la soja. En el buscador de la mesa y en el de ingredientes de la receta. Hecho el 25/11 (`foodSearchText`, en `src/utils/text.ts`). Cómo funciona:
  - el guion bajo se lee como espacio: «soy» encuentra las cinco cosas de soja, y «soy sauce» o «soy_sauce», solo la salsa;
  - lo que tiene la palabra en el nombre va primero: con «pan», el Enter de la mesa abre un pan y no la sartén (`frying_pan`), que también se marca.
- [x] En el identificador, un espacio se vuelve guion bajo. En el del alimento, el de la receta y el del grupo; de paso, las mayúsculas pasan a minúsculas y se van las tildes, que la regla tampoco permite. Hecho el 25/11 (`src/components/IdInput.tsx`): mientras se escribe, «Red Onión» queda `red_onion`, y dos espacios seguidos dan un solo guion bajo. El cursor queda donde estaba, también si el espacio va en el medio de una palabra. Un identificador que ya estaba guardado no se toca hasta que se lo edita.
- [x] En la ficha, que el − y el + vayan de a una porción en lo que se mide en porciones: pan de pancho, salchichas, arroz, cereales, yerba, café… (Ángela, 24/11). Hoy van de a ¼ de envase y caen en múltiplos de ¼: el pan de pancho pasa de 0,67 a 0,5 paquetes. Con el paso de una porción, el stock guarda porciones enteras y queda exacto. Compras, el formulario y Cocinar tienen su propio paso, y no cambian. Lo que se mide en gramos va en el Sprint 13. Decidido el 25/11 (Ángela: «sí a la propuesta»):
  - la ficha muestra porciones, «4 porciones», con el − y el + de a una, y abajo en chico los envases, «0,67 paquetes»;
  - un número roto se redondea en el primer toque: el pan de pancho (3,996) pasa a 3 o a 5, y el café (62,5) a 62 o a 63;
  - el ajo, que se mide en dientes, va igual: de a un diente.

  Hecho el 25/11 (`cardView`, `cardShown` y `cardNote`, en `src/domain/measures.ts`), para los 13 que se miden así: los 12 en porciones y el ajo. Probado en compu y en celular:
  - el pan de pancho muestra «4 porciones», con «0,67 paquetes» abajo; el + guarda 5 porciones justas. El café, de 62,5, pasa a 62 con el −. El ajo dice «20 dientes» y abajo «2 cabezas»;
  - abrir y cerrar la ficha no guarda nada, aunque la planilla tenga 3,996 y la ficha diga 4;
  - un número a menos de un milésimo de envase de una porción entera se muestra como esa porción. Así una mitad de verdad, como la del café, sigue siendo mitad;
  - la mesa sigue en envases: el dibujo del pan de pancho, la cifra al lado y el cartelito al pasar el mouse, «0,83 paquetes».

## Sprint 11 - Recetas: el formulario y cocinar

Objetivo: cargar una receta sin salir de ella, y que cocinar deje la cocina al día.

Trabajo: app, y una versión del backend para las preparaciones que se producen. Tamaño: grande.

Ángela contestó las dudas el 25/11: lo que no contestó va como lo propuso Claude.

- [x] Crear un alimento sin salir del formulario de la receta. Usa el guardado del Sprint 10. Decidido el 25/11:
  - al final de los dibujos, «+ Nuevo», con lo que se escribió en el buscador;
  - abre el formulario completo de alimento, el mismo de «Agregar › Alimento», encima de la receta y sin «Guardar y cargar otro» (Ángela: «completo»). La receta queda como estaba, también al editarla o duplicarla;
  - espera la respuesta de la planilla, porque una receta no puede llevar un alimento que la planilla no tiene, y vuelve a la receta con el alimento puesto en «Qué lleva»;
  - en el celular, «atrás» cierra solo el formulario de arriba.

  Hecho el 25/11: el formulario de arriba tiene su lugar en la dirección (`openSubPanel`, en `src/app/router.ts`) y sabe a qué receta va el alimento (`src/screens/newFood.ts`). Probado en compu y en celular, con la receta nueva y editando una:
  - abre con el nombre buscado, y «atrás» o Escape cierran solo ese formulario: la receta sigue con lo que tenía escrito;
  - al guardar vuelve a la receta con el alimento ya puesto;
  - desde «Utensilios» o «Insumos», lo que se crea es eso;
  - si el nombre ya está en la cocina, el aviso de siempre ofrece «Sumarlo a la receta» en lugar de abrirlo.
- [x] Al buscar un alimento para la receta, poder dividirlos por tipo o por lugar. Decidido el 25/11, con Ángela eligiendo entre dos dibujos:
  - «Tipo | Lugar», con las bandejas y los lugares de la mesa, en su orden;
  - una fila de pastillas: se toca «Lácteos» o «Heladera» y se ve solo eso; con «Todo», todo, con un título por bandeja o lugar;
  - lo que se terminó queda en su bandeja, no en «Se terminó», y la búsqueda busca en todo;
  - «Alimentos | Utensilios | Insumos» queda.

  Hecho el 25/11: el buscador pasó a ser un componente propio (`src/screens/FoodFinder.tsx`, con sus reglas en `foodFinderModel.ts`), que usa también el punto 5. Probado en 1920 × 950, 1536 × 740 y en el celular, con clics reales y la página sin desbordarse:
  - al escribir vuelve a «Todo» y busca en todo, también en «Utensilios» e «Insumos»: «sartén» escrito entre los alimentos encuentra la sartén, en vez de ofrecer crearla. Tocar una pastilla borra la búsqueda;
  - con «Todo», el título de cada bandeja queda fijo arriba mientras se baja;
  - «Utensilios» e «Insumos» van sin pastillas, porque son pocos;
  - cada dispositivo recuerda si se divide por tipo o por lugar;
  - la lista de dibujos creció un poco, de 236 a 300 px, o menos en pantallas bajas;
  - en el celular las pastillas van en su propio renglón y se deslizan de costado.
- [x] Que la cantidad de un ingrediente nuevo arranque en una porción, y no vacía como hoy (Ángela, 24/11). Si el alimento ya está en otras recetas, arranca en la cantidad que más se usa ahí, como media palta; si no, en 1. Cuando exista la porción de cada alimento (Sprint 13), arranca en esa. Decidido el 25/11:
  - si dos cantidades se usan lo mismo, va la más chica: la manteca, con 10 g y 30 g, arranca en 10;
  - lo que se mide en gramos o mililitros y no está en ninguna receta queda vacío hasta el Sprint 13, porque 1 sería 1 gramo.

  Hecho el 25/11 (`suggestedQuantity`, en `src/screens/recipeFormModel.ts`). Cuentan solo las recetas activas, y una receta con el alimento en dos filas cuenta el total, como en todo lo demás. Los insumos tampoco llevan cantidad de entrada, porque al cocinar no se descuentan. Probado con la cocina de hoy: limón 0,5; manteca 10 g; leche 50 ml; crema 150 ml; tomate, arroz y ajo, 1; la sal y la sartén, sin cantidad. Un alimento creado desde la receta (punto 1) arranca igual.
- [x] Básicos a mano en el formulario de la receta: la sal y los que se elijan, en chico, para sumarlos con un clic sin buscarlos (Ángela, 24/11, por la sal que va en casi todas las recetas). Decidido el 25/11: sal, aceite y ajo (Ángela). Los utensilios no, porque son pocos y se eligen fácil en «Utensilios». Se cambian en Ajustes, en cada dispositivo.

  Hecho el 25/11: «A mano», arriba del buscador, con un chip chico por alimento y su dibujo. Un toque lo suma con su cantidad (punto 3) y otro lo saca; el chip se marca mientras está en la receta. En Ajustes, «A mano en las recetas» los lista con una cruz para sacarlos y un desplegable para sumar otro (`src/store/useRecipeStaples.ts`). Probado en compu y en celular, también después de recargar.
- [x] Al cocinar, «agregar algo más»: sumar un alimento que la receta no lleva, para descontarlo (pedido de Ángela, 19/11; estaba en el backlog). Decidido el 25/11:
  - el mismo buscador de la receta, sin lo que la receta ya lleva;
  - lo elegido va en «Algo más», con su cantidad, y se descuenta con el resto en el mismo pedido;
  - lo que va por estado también se puede sumar: no se descuenta y aparece en «¿Quedó poco de algo?»;
  - vale solo para esa vez: la receta no cambia.

  Hecho el 25/11 (`buildCookExtra`, en `src/domain/cooking.ts`), sin tocar el backend: `consumeInventory` ya descuenta cualquier alimento. Probado en compu y en celular, cocinando el mate con un huevo y la sal:
  - la cantidad arranca como un ingrediente nuevo de receta (punto 3), multiplicada por las porciones que se cocinan, y se saca con una cruz;
  - si no alcanza el stock, avisa como con lo de la receta y no descuenta nada;
  - lo que va por estado aparece después en «¿Quedó poco de algo?», aunque dijera «no hay», porque se acaba de usar;
  - en el buscador, Enter suma el primero que encontró y deja la búsqueda vacía para el siguiente. Antes, en la receta, Enter mandaba el formulario; al cocinar habría descontado. Va primero lo que empieza con lo escrito: «limon» trae el limón y no el condimento de limón y pimienta;
  - de paso, las cantidades al cocinar dicen «1 porción» y no «1 porciones».
- [x] Preparaciones que se producen al cocinar y suman al stock (Notion, 24/11; estaba en el backlog). Por ejemplo, al terminar el hummus se marca cuántas porciones salieron y se suman al «Hummus de garbanzo», que hoy se carga a mano. La línea «y + que reste porciones» de esa nota es el − y el + de la ficha, que pasó al Sprint 10. Decidido el 25/11:
  - en la receta, en «Más detalles», qué deja para guardar y cuánto rinde;
  - al cocinarla, el panel la suma con lo que rinde (el doble si se cocina para 2), y se corrige con − y +. El descuento y lo que se suma van en un solo pedido: versión 25 del backend;
  - el hummus se guarda en gramos, en potes de 250 g: se marca en potes, de a ¼, como en la ficha, hasta que el Sprint 13 dé porciones a lo que se mide en gramos;
  - una tanda de hummus rinde 1 pote, y se cambia en la receta. Claude lo carga por la API.

  Hecho el 25/11 (`src/domain/yield.ts`). Versión 25 publicada con el procedimiento de siempre: la implementación temporal sumó a Recetas las columnas `yieldItemId` y `yieldQuantity`; pasaron las escrituras de prueba, ahora también con lo que se suma al cocinar; después, limpieza y comparación con el backup del principio: cambiaron la fecha de la salsa de soja y las dos columnas nuevas, vacías. Cómo queda:
  - en «Más detalles», «Deja para guardar»: el alimento, con las preparaciones primero, y cuánto rinde como lo muestra su ficha. La página de la receta lo muestra abajo de los ingredientes;
  - al cocinarla, «Se suma a tu cocina» arranca en lo que rinde por las porciones elegidas y se corrige con − y +. «Cociné esto» descuenta y suma en un solo pedido: si algo falla, no escribe nada;
  - lo que va por estado queda en «hay». Un alimento sin fila de stock recibe una nueva. El vencimiento no se toca;
  - si cambia el identificador del alimento, la receta lo sigue, como el stock, los precios y los ingredientes. Lo encontró la revisión antes de publicar y va en la misma versión, con su test y su prueba en Google;
  - la receta del hummus deja 1 pote de 250 g. Se cargó por la API el 25/11, después de publicar la versión, con backup antes y comparación después: cambiaron esas dos celdas y nada más;
  - probado en la app publicable, en compu y en celular, con la cocina del backup de hoy: cada vez que se cocinó, el hummus sumó lo marcado (1 pote, 250 g; 1,5 potes, 375 g), y los ingredientes se descontaron en el mismo pedido.

Pedidos de Ángela después del cierre (25/11):

- [x] En Ajustes, «Archivados» se abre con un toque y empieza cerrado cada vez que se abre Ajustes: la lista ya es larga (16). El título dice cuántos hay. Probado en compu y en celular.
- [x] La pestaña se llama «volkosfood» y su ícono es la naranja de la mesa; la app instalada, también. Venía del Sprint 14: ver ahí.

## Sprint 12 - Diseño de Recetas y Compras

Objetivo: Recetas y Compras con diseño propio, como la mesa.

Trabajo: diseño a conversar con Ángela antes de construir, y después solo app. Tamaño: grande.

Ángela eligió el 25/11 entre dibujos, en cuatro preguntas; lo que no contestó va como lo propuso Claude. El papel, la bolsa y el movimiento se ajustan en pantalla. Cada pantalla se publica apenas está: primero Recetas, después Compras.

- [x] El recetario como la hoja de un libro. Decidido el 25/11: todo el recetario es un libro.
  - la lista es el índice: en la compu, dos hojas, y la lista sigue de una a la otra; en el celu, una hoja;
  - cada receta abierta es una doble hoja: el plato, los datos y los ingredientes a la izquierda, y la preparación a la derecha. En el celu, una hoja;
  - quedan el platito con sus ingredientes, los colores de cada grupo y la línea de lo que falta. El dado sigue abajo a la derecha.

  Hecho el 25/11 (`src/screens/book.module.css`, compartido por la lista y la receta). Probado en 1920 × 950, 1366 × 768 y en el celular, sin desbordes y con clics reales:
  - el libro tiene papel claro, el lomo con su sombra en el medio, las hojas de abajo asomando en el borde y la tapa rojiza debajo. En el celular es una hoja, con el borde a la derecha;
  - en el índice, cada receta es una línea: el platito, el nombre, puntos hasta los minutos y, abajo, lo que falta o queda poco en el color de su grupo, y para cuántos y cuándo. Cada grupo es un capítulo con su color, y sigue de una hoja a la otra como en un libro. La pastilla «Lista para cocinar» de cada tarjeta se fue: lo dice el capítulo;
  - la receta abierta: a la izquierda el plato, el nombre, los datos, «Cocinar», «Editar», «Duplicar» y los ingredientes; a la derecha, la preparación y las notas. Si no tiene pasos, la hoja derecha lo dice.
- [x] Revisar la barra de filtros del recetario: Ángela la aprobó el 25/11 y dejó una revisión para más adelante. Decidido el 25/11: que ocupe menos, porque en el celu la primera receta empezaba a mitad de pantalla.
  - los grupos (Para hoy, A la verdulería, Falta poco, No disponible) pasan a señaladores de colores en el borde del libro;
  - «Nueva receta» va al lado del título;
  - los filtros quedan en una fila.

  Hecho el 25/11, junto con el anterior:
  - los filtros quedan sobre el piso, arriba del libro, como la búsqueda de la mesa: en una fila en la compu, y deslizándose de costado en el celular. «Con huevo», cuando se llega desde la ficha de un alimento, va al final de esa fila;
  - los grupos son señaladores en el borde de arriba del libro, cada uno en su color, y el abierto se apoya en la hoja. En el celular se deslizan de costado y no dicen cuántas hay: lo dice cada capítulo;
  - el título pasó a «Recetario», con «Nueva receta» al lado (en el celular, un + redondo) y la búsqueda en la hoja derecha;
  - en el celular, la primera receta empieza a unos 330 px de arriba, contra unos 435 antes.
- [x] Compras: cada lugar de compra como una lista hacia abajo, con casillas, como la página «Compras» de Notion, que tiene una columna por lugar (Ángela lo confirmó el 24/11). También, filtrar por lugar. En el celular, donde las columnas no entran lado a lado, pesa más el filtro: se conversa cómo. Decidido el 25/11:
  - al tildar, se tacha y nada más. Al terminar, «Guardar lo comprado» muestra lo tildado con cuánto hay ahora, ya propuesto (lo que había, o el mínimo, más uno), y guarda todo junto;
  - los tildes quedan en el dispositivo aunque se cierre la app;
  - lo que se compra en dos lugares aparece en las dos listas y se tilda en las dos;
  - las listas van en un orden fijo: primero los lugares donde se compran más cosas en general, y «Sin lugar de compra» al final. Solo aparecen las que tienen algo para comprar;
  - en la compu, una al lado de la otra; en el celu, pastillas para ver una o todas;
  - la página «Compras» de Notion no se mira: va lo que dice este TODO.

  Hecho el 25/11 (`src/domain/shoppingBags.ts` y `src/store/useShoppingTicks.ts`), sin tocar el backend. Probado en 1920 × 950, 1366 × 768 y en el celular, con clics reales y el backend en memoria:
  - cada bolsa tiene su lista: tilde, dibujo en color, nombre y qué queda, con el precio si lo hay. El título de la bolsa dice cuántas cosas hay, o «2 de 12» cuando hay tildadas;
  - el orden de hoy: Coto, Mayorista, Verdulería, Dietética, Carnicería, Transfeministas y «Sin lugar de compra». En 1920 px entran las 7 en una fila; en 1366, 5 y 2. En el celular entran 9 cosas por pantalla, contra 4 de antes;
  - tildar tacha y no guarda nada; el mismo alimento se tilda en todas sus bolsas, y los tildes siguen después de recargar;
  - mientras haya algo tildado, «Guardar lo comprado» queda a mano abajo. Abre «Lo comprado»: lo que va por estado queda en «hay», y lo demás, con cuánto hay ahora ya propuesto. «Guardar» cierra el panel, avisa «Guardando lo comprado…» y guarda cada cosa por detrás: unos 3 segundos por cosa en Google. Lo guardado sale de las bolsas en el acto, así que no se puede guardar dos veces; si algo falla, vuelve a su bolsa tildado y avisa. Probado con cada guardado demorado 2,5 segundos y uno rechazado, en la app publicable;
  - un tilde se borra solo si esa cosa ya no hay que comprarla, por ejemplo si se compró desde otro dispositivo;
  - lo que antes hacía «Ya compré» en cada fila ahora lo hace «Guardar lo comprado». Tocar el dibujo ya no abre el editor del alimento: tilda.
- [x] Compras como una bolsa que se levanta, quizás con manija, con animación fluida. Decidido el 25/11: una bolsa de papel por lugar, con su lista. Al entrar, las bolsas suben colgando de la manija y se acomodan; lo que se tilda cae adentro. La animación no tapa ni corre nada, y se apaga con «reducir movimiento».

  Hecho el 25/11, junto con el anterior:
  - papel madera, con el doblez de arriba, los costados más oscuros y una manija de papel retorcido;
  - al entrar, las bolsas suben una tras otra y se balancean colgando de la manija hasta quedar quietas. En el celular, donde van a lo ancho, solo suben;
  - al tildar, el dibujo da un saltito y cae en la bolsa, y el nombre queda tachado;
  - medido cuadro a cuadro en los tres tamaños, con la barra de scroll de Windows: la página no se ensancha ni se alarga en ningún momento de la subida.

Lo que dijo Ángela el 26/11, al verlo publicado: «me re gustó». Compras queda como está («es perfecto, no le cambiaría nada»).

- [x] Que Recetas entre con animación, como un libro abriéndose (Ángela, 26/11). Hecho el 26/11:
  - en la compu, el libro aparece cerrado, con la tapa rojiza y «Recetario» sobre la hoja derecha y los señaladores asomando. La tapa gira sobre el lomo, se apoya como hoja izquierda y deja ver el índice; dura poco más de un segundo;
  - en el celular, donde el libro es una hoja, la tapa se abre hacia la izquierda y se va. El título va en la parte de arriba de la tapa, para que se vea aunque el libro sea más largo que la pantalla;
  - se abre al entrar a Recetas desde otra pantalla; al volver de una receta ya está abierto. Lo decide la pantalla de la que se viene, que la dirección ya sabe antes de dibujar el índice. La primera versión lo hacía al cerrarse la receta, y en la app publicable ese aviso llegaba tarde: la prueba lo agarró antes de publicar;
  - la tapa tiene dos caras, cuero y papel, y cambia justo al pasar el lomo;
  - medido cuadro a cuadro en compu y celular, también en la app publicable: la página no se ensancha ni se alarga mientras se abre. Con «reducir movimiento», el libro aparece abierto.
- [x] Que el libro entre de abajo hacia arriba y después se abra (Ángela, 26/11). Hecho el 26/11:
  - el libro cerrado, con los señaladores, sube desde abajo de la pantalla y se apoya en su lugar; recién ahí se abre la tapa. Todo dura menos de dos segundos;
  - la subida es de una pantalla de alto, así que arranca fuera de la vista en cualquier tamaño. Mientras sube, la app corta lo que queda debajo del borde de la pantalla: la página no se alarga ni aparece una barra de scroll;
  - en el celular pasa por detrás de la barra de abajo, y el dado queda encima;
  - medido cuadro a cuadro en la app publicable, en 1920×950, 1366×768 y el celular, con la barra de scroll de Windows y también con un libro corto de una sola receta, que no tiene barra: el tamaño de la página es el mismo en todos los cuadros y el libro termina justo en su lugar, sin saltar. Al volver de una receta no sube ni se abre; con «reducir movimiento» aparece abierto.

## Sprint 13 - La mesa y las medidas

Objetivo: que las cantidades sean exactas, y que la mesa muestre lo que falta en su lugar.

Trabajo: el modelo de medidas, en la app, en los datos y quizás en el backend. Cada cambio se prueba antes en memoria con el backend real. Tamaño: grande.

Charlado el 26/11: lo que Ángela no contestó va como lo propuso Claude.

- [x] Que la cantidad sea exacta y no termine en 3. Sigue pasando (24/11): lo que se mide se carga en envases de a ¼, y 4 panes de un paquete de 6 no se pueden escribir exactos. El pan de pancho quedó en 3,996 (0,666 × 6) y se ve «0,67 paquetes». Hecho el 26/11:
  - lo que se mide de a uno (unidades, porciones, dientes) se escribe de a uno en la ficha, el formulario y «Lo comprado», con los envases al lado: «4 porciones · 0,67 paquetes». La bolsa de Compras sigue diciendo cuánto queda en envases, como antes, porque Ángela pidió no tocar Compras;
  - «Lo comprado» propone piezas enteras: 4 panes y un paquete son 10, y no 1,667 paquetes que se guardaban como 10,002;
  - una sola regla para leer piezas: un número a menos de un milésimo de envase de uno entero es ese entero. Una mitad o un tercio de verdad quedan como están;
  - si en el formulario se cambia la medida entre piezas y gramos, las cantidades se pasan solas: 4 panes son 0,667 paquetes de 6;
  - el pan de pancho pasó de 3,996 a 4 en la planilla, con backup antes. La comparación después mostró que solo cambió esa celda. Era el único caso: se revisó todo el stock el 26/11;
  - lo que queda: cocinar para menos porciones de las que hace una receta puede dejar tercios de verdad, como ⅓ de salchicha de una receta de 3 cocinada para 1. Se corrige en Cocinar antes de confirmar. Hoy ninguna receta lleva algo que se mida de a uno y sea para más de una porción.
- [x] Lo que se mide, también en unidades y no solo en porciones: el pan de pancho y las salchichas, de a uno dentro de su paquete de 6. Va junto con el anterior. Hecho el 26/11:
  - la medida nueva «unidades», que va de a uno como las porciones y los dientes;
  - pasaron a unidades el pan de pancho, las salchichas, las salchichas veganas, los dos caldos y la Sopa Quick (Ángela, 26/11). Los números quedaron iguales: una porción era un pan, un cubo o un sobre, y ninguna receta los usa todavía;
  - la ficha dice «4 unidades» con «0,67 paquetes» abajo, y los caldos «12 unidades» con «1 cajita»;
  - un alimento nuevo que pasa a «Se mide» arranca en gramos, como antes; «unidades» se elige en «Medida». La revisión del cierre encontró que arrancaba en unidades, y se arregló el mismo día;
  - se cambió en la planilla después de publicar la app que las entiende, con backup antes. La comparación después mostró solo esas seis celdas.
- [x] Cuánto es una porción de lo que se mide en gramos o mililitros, para que el − y el + de la ficha vayan de a una porción también ahí: por ejemplo, 1 kg en 5 porciones de 200 g, que de 0,6 baja a 0,4 (Ángela, 24/11). Es un dato nuevo de cada alimento. También sirve para que un ingrediente nuevo arranque en una porción (Sprint 11). Hecho el 26/11:
  - el formulario la pide para lo que se mide en gramos o mililitros, debajo de «Viene en»: «1 porción = 200 g». Es opcional, y la ficha la muestra junto al envase («kg de 1 kg · porción de 200 g»);
  - el − y el + de la ficha mueven una porción en gramos y caen en porciones enteras: de 650 g, − da 600 y después 400. Se guarda exacto aunque el envase no se divida justo: de 690 g de salsa, en cajas de 520 g y porciones de 60 g, − da 660 g, no 659,8;
  - abajo dice cuántas porciones quedan: «600 g · 3 porciones»;
  - un ingrediente nuevo en una receta arranca en una porción;
  - si la medida deja de ser gramos o mililitros, la porción se borra al guardar;
  - versión 26 del backend: una columna nueva en `Items` (`portion`), que tiene que ser mayor a 0 o quedar vacía. Se publicó el 26/11 con el proceso de siempre: chequeos de escritura, comparación de backups (solo cambió la columna nueva, vacía, y la fecha que se vuelve a guardar a propósito) y lectura en vivo;
  - probado en la app contra el backend: guardar la porción manda solo eso, y abrir y cerrar la ficha no guarda nada;
  - Claude no inventó porciones: están todas vacías. Las carga Ángela desde el formulario, o pasa una lista y las carga Claude.
- [x] Envases nuevos, en `docs/MEDIDAS.md`, en la app y en los alimentos que los usan (sus dibujos van en la próxima tanda de Astra):
  - frasco largo: el del condimento de limón y pimienta y las alcaparras; ninguna especia más (Ángela, 26/11);
  - frasco chico: las pasas de uva;
  - tupper grande y tupper chico: quedan para elegir, sin alimentos hasta que Ángela diga;
  - lata, para lo que va por estado: las harinas de lentejas y de arvejas.

  Hecho el 26/11:
  - los cuatro envases nuevos están en «Viene en», para lo que se mide, y en «Va en», para lo que va por estado, que también suma la lata. Cada uno tiene su nombre en castellano, en singular y en plural;
  - en la planilla, el condimento de limón y pimienta y las alcaparras pasaron al frasco largo, las pasas al frasco chico y las dos harinas a la lata. Se cambió después de publicar la app que los nombra, con backup antes. La comparación después mostró solo esas cinco celdas;
  - sus dibujos en el envase nuevo esperan la próxima tanda de Astra, en «Cosas por cerrar». Lo que va en los tuppers también está ahí.
- [x] La mesa por lugar: lo que falta de cada lugar va al final de ese lugar, más chico y resaltado, y no todo junto en «Se terminó». Ángela, 26/11:
  - cada uno sobre un aro punteado, el hueco de lo que falta, con los mismos colores de hoy y sin rojo;
  - más chico, pero sin que deje de reconocerse el dibujo;
  - también en «Tipo»;
  - si no es mucho trabajo, en Ajustes un interruptor para volver a la bandeja «Se terminó» de hoy.

  Hecho el 26/11:
  - en «Lugar» y en «Tipo», lo que se terminó va al final de su bandeja: el mismo gris de antes, a tres cuartos del tamaño, sobre un aro punteado en el marrón de los bordes de «Se terminó». El aro se sacó el mismo día, a pedido de Ángela (ítem siguiente);
  - primero ocupa los lugares vacíos de la última fila de la bandeja, y lo que sobra va en filas propias debajo;
  - así la mesa entra igual que antes: inclinada en 1920 × 950 y en 1536 × 740 (el navegador maximizado en una pantalla de 1536 × 864), y plana en 1366 × 768 y en el celular, como ya pasaba. La primera versión, con lo que falta del mismo tamaño que lo demás, dejaba plana la mesa en 1536 × 740: la medición lo agarró antes de publicar;
  - en Ajustes, en «La mesa», la casilla «Todo junto en la bandeja «Se terminó», como antes» vuelve a la bandeja de siempre, al instante y para este dispositivo;
  - probado en la app publicable, con la barra de scroll de Windows: la página no hace scroll en ningún tamaño, y un clic real sobre lo que se terminó abre su ficha.
- [x] Sin el aro punteado: lo que se terminó queda solo en gris, al final de su bandeja (Ángela, 26/11: «con que esté gris y blanco alcanza»). Hecho el 26/11:
  - el dibujo queda del tamaño que tenía con el aro, y la mesa ubica todo igual que antes;
  - probado en la app publicable, en 1536 × 740 y en el celular, en «Tipo» y en «Lugar»: no queda ningún aro, la mesa sigue inclinada en la compu y la página no hace scroll.
- [x] Ajustes ordenado por lo que más se usa, con «Planilla» al final y plegada como «Archivados» (Ángela, 26/11). Hecho el 26/11:
  - arriba van «Receta al azar», «A mano en las recetas» y «La mesa». Al final, plegados, «Archivados» y «Planilla», que empiezan cerrados cada vez que se abre Ajustes;
  - «Planilla» tiene el estado de cada pestaña con «Actualizar todo», «Para revisar», la clave y la copia guardada (antes «Este dispositivo»). La clave y la copia entraron ahí por decisión de Claude, porque se tocan muy poco;
  - cerrada, «Planilla» dice cómo está con un punto: verde si está todo al día; ámbar con «1 para revisar», o si muestra la copia de la última vez; rojo con «no se pudo leer»;
  - al abrir «Archivados» o «Planilla» al final del panel, el panel sube su título para que se vea lo que tienen adentro. La página de abajo no se mueve;
  - probado en la app publicable en 1536 × 740, 1920 × 950 y el celular, con clics reales: los tres colores del punto (el ámbar con una porción en 0 en una copia de la planilla, y el rojo sin conexión), «Actualizar todo», la clave y la copia guardada.

## Sprint 14 - Celular y terminación

Objetivo: que la app quede lista para usar todos los días desde el celular.

Trabajo: solo app. Después, Ángela la pasa por Fable 5.2. Tamaño: mediano.

Charlado el 26/11, después de que Claude recorrió la app en Chrome en tamaño de celular (390 y 360 px). Lo que Ángela no contestó va como lo propuso Claude: lo nuevo no se hace y Compras queda como está, salvo el encabezado, que Ángela reportó para toda la app. En Compras también se ven el dado más chico, que es uno solo para toda la app, y sus rueditas, que ahora giran (ítem 2).

- [x] Una pasada completa por el celular, donde se va a descontar y cocinar, para que la interfaz móvil quede muy linda. Lo que encontró el recorrido y se arregla:
  - el encabezado («volkosfood» y actualizar) queda sobre el texto al bajar, sin fondo: en Recetas, en una receta y en Compras, y en la compu también (Ángela lo reportó el 26/11: «queda raro»);
  - el dado tapa «Receta» en el menú «Agregar», y el final de algunos renglones. Ángela eligió que en el celular sea más chico (26/11);
  - buscar en la mesa no lleva a lo que encuentra, y la ficha tapa lo que se tocó si está abajo;
  - al cambiar entre Tipo y Lugar, la mesa queda a mitad de camino;
  - en un celular de 360 px, «Lugar» queda cortado;
  - en una receta, el − y el + de las porciones son chicos para el dedo, y un «Hay» largo parte el nombre en tres renglones;
  - el buscador de la mesa hace zoom en iPhone al tocarlo.

  La pantalla prendida mientras hay una receta abierta quedó sin contestar en la charla, así que no entró. Ángela la pidió el 26/11, después del cierre, y se hizo (abajo). Tampoco se sabe qué celular usa Ángela: se prueba en Chrome.

  Hecho el 26/11:
  - el encabezado: al bajar, una franja del naranja del piso, un poco transparente, queda detrás de «volkosfood» y de los botones. Pasa en el celular y en la compu, también en Compras. Arriba de todo se ve igual que antes. La primera versión difuminaba el encabezado mismo, y eso subía la barra de abajo del celular al borde de arriba; la prueba lo agarró antes de publicar;
  - el dado mide 56 px en el celular (medía 66) y se aparta mientras está abierto «Agregar»;
  - la mesa del celular baja sola hasta lo primero que encuentra la búsqueda;
  - la mesa sube lo que se tocó por encima de la ficha, también en la última fila. Al cerrar la ficha, la mesa se desliza hasta su lugar; la primera versión saltaba 166 px en la última fila, y la prueba del cierre lo agarró;
  - la mesa vuelve arriba al cambiar entre Tipo y Lugar, y deja lugar al final para el dado;
  - en 360 px, «Lugar» entra entero;
  - en una receta, el − y el + de las porciones se pueden tocar desde 6 px alrededor, y un «Hay» largo va abajo del nombre, a la derecha;
  - el buscador de la mesa tiene letra de 16 px en el celular;
  - probado en la app publicable con toques de verdad, en 390 × 844, 360 × 740 y la compu en 1536 × 740;
  - pedido por Ángela después del cierre (26/11): con una receta abierta, el celular no apaga la pantalla. La receta le pide al navegador que la deje prendida y la suelta al salir (`src/utils/screenOn.ts`). Cuando la app queda atrás, el navegador la suelta solo, y al volver se pide otra vez. Si el celular dice que no, por ejemplo con ahorro de batería, la pantalla se apaga como siempre, sin aviso. En la compu no se pide, así que una receta abierta no le impide apagarse. La receta y la inclinación de la mesa usan la misma regla para saber qué es una compu: mouse o trackpad (`src/utils/device.ts`);
  - probado en la app publicable, en Chrome a tamaño de celu y con toques de verdad. La lista de Recetas no pide nada. Al abrir una receta, el navegador da el permiso, y al volver con «Recetas» o al ir a la Mesa se suelta. En la compu, abrir una receta no pide nada, y la mesa se sigue inclinando con el mouse. Lo que pasa cuando la app queda atrás, cuando el navegador tarda en contestar y cuando dice que no está en `tests/screenOn.test.mjs`. No se probó en un celular de verdad. En iPhone hace falta iOS 16.4 o más nuevo, y en la app instalada en el inicio, probablemente iOS 18.4.
- [x] Un loader animado, lindo y profesional. Decidido el 26/11 (Ángela): la naranja del ícono, que salta. Uno solo para todo lo que espera la planilla, con su dibujo en un archivo propio para que Fable lo pueda rehacer; los botones siguen con su ruedita. No hay pantalla de carga al abrir. Compras sigue con su ruedita, porque no se toca; desde este sprint, la ruedita gira (ver abajo). Hecho el 26/11 (`src/components/Loader.tsx` y su `.module.css`):
  - la naranja salta, se aplasta al caer y su sombra se achica mientras está arriba. Aparece recién a los 0,15 s, así una lectura rápida no la llega a mostrar;
  - está en la mesa sin copia guardada («Poniendo la mesa…», en lugar de los tres puntitos), en Recetas, en una receta y sus ingredientes, en Cocinar mientras trae el stock y en «Editar» un alimento. En el formulario de la receta va en chico, al lado de su texto;
  - la naranja es una copia chica del dibujo de la mesa, de menos de 4 KB, que viaja dentro de la app: se ve al instante aunque los dibujos de la mesa todavía no hayan llegado;
  - con «reducir movimiento», queda quieta sobre su sombra;
  - probado en la app publicable con la planilla tardando 4 s, en el celular y en la compu;
  - de paso apareció que las rueditas de los botones («Guardando…», «Entrar», «Actualizar todo») y el ícono de actualizar nunca giraron. La animación estaba en `global.css`, y un CSS module renombra las que nombra, así que apuntaban a una que no existía. Ahora cada uno tiene la suya y gira (medido en el navegador: antes 0 animaciones, ahora 1). Con «reducir movimiento» quedan quietos.
- [x] Ícono de la app (una naranja), título «volkosfood» y los meta del HTML. Claude propone los textos y Ángela los aprueba. Aprobados el 26/11: «Mi cocina sobre la mesa: qué hay, qué falta y qué cocinar con eso.», la vista previa del link con la naranja sobre el crema y «volkosfood.», y que Google no la muestre en las búsquedas. El ícono y el título se hicieron el 25/11, a pedido de Ángela; quedan los textos de los meta. Cómo quedó:
  - la pestaña se llama «volkosfood», y la app instalada también;
  - el ícono es la naranja de la mesa (`docs/ilustraciones/dibujos/orange.webp`): sola en la pestaña, y sobre el crema de la app, con aire alrededor, en el celular (`public/icons/naranja-*`);
  - ese dibujo mide 224 px: en la pestaña y en el ícono del celular se ve nítido, pero en el de 512 px, que Android usa en la pantalla de apertura, se ve un poco blando. Una naranja grande de Astra para eso quedó en el backlog (Ángela, 26/11);
  - los íconos tienen nombres nuevos para que Chrome note el cambio en la app instalada.

  Los textos, hechos el 26/11:
  - la descripción nueva está en la página y en la app instalada (`public/manifest.webmanifest`). Una app ya instalada la toma cuando Chrome vuelve a leer el manifest;
  - la vista previa del link lleva el título «volkosfood», la descripción y `public/og.jpg`: 1200 × 630 y 22 KB, con la naranja de la mesa en su tamaño, sin agrandar, sobre el crema y «volkosfood.» en la letra de la app;
  - la imagen va con la dirección completa, `https://volkos-food.vercel.app`. Claude confirmó que ahí responde la app;
  - `noindex`: Google no la muestra en las búsquedas;
  - WhatsApp guarda un tiempo la vista previa de cada link: un link que ya se mandó antes puede seguir mostrando la vieja.
- [x] Íconos propios para el menú «Agregar»: una naranja para «Alimento» y un libro de recetas para «Receta». No tienen prioridad y quedaron afuera de la tanda de Astra del 25/11 (Ángela, 25/11); quién los hace se decide en este sprint. Mientras tanto, desde el 25/11 va la naranja de la mesa en lugar de la palta, y la sartén sigue en «Receta». Junto con estos van los dibujos mejorados de los filtros del recetario: hoy usan alimentos de la mesa, y algunos no tienen mucho que ver, como el de «Para compartir» (Ángela, 25/11). Decidido el 26/11 (Ángela): los hace Astra en la próxima tanda; un recetario para «Receta», una pizza para «Para compartir», un tupper con comida para «Para la semana» y una vianda para «Para llevar». La naranja grande para el ícono no va. Hecho el 26/11:
  - el pedido para Astra quedó escrito en «Cosas por cerrar», junto con lo que ya esperaba: diez dibujos, una tanda;
  - los cuatro están conectados con el dibujo que reemplazan (`drawnOr`, en `src/utils/foodArtwork.ts`): aparecen solos cuando Astra los pone en el atlas, y hasta entonces se ven la sartén, la harina para pizza, el hummus y el papel aluminio;
  - lo que falta, que Astra los dibuje, sigue en «Cosas por cerrar». `npm run sheets -- check` no toma esos cuatro dibujos por alimentos borrados.

## Sprint 15 - Lo que quedaba por cerrar

Objetivo: hacer lo que Ángela decidió el 26/11 en la charla de «Cosas por cerrar».

Trabajo: app y datos. Tamaño: chico.

Charlado el 26/11: Ángela contestó las ocho preguntas. Siguen en «Cosas por cerrar» las porciones (Claude las propone y Ángela las revisa), los tuppers (Ángela dice cuáles) y las animaciones que no se le contaron.

- [x] El patio: «Patio», un lugar nuevo al final de la lista, después de «Baño», y el carbón ahí (Ángela, 26/11). En la app, hecho el 26/11 (`src/consts/index.ts`). Medido en la app publicable con los datos del 26/11 a la noche, y con el carbón en el patio solo en memoria:
  - la mesa queda igual que antes: la bandeja «Sin lugar», que tenía solo el carbón, pasa a ser «Patio», al final;
  - en 1536 × 740, «Lugar» ya se veía plana antes del patio. Con la copia de la tarde (165 alimentos, 11 bandejas) estaba inclinada; con la de la noche (167 alimentos y 12 bandejas, por los tres que cargó Ángela), plana. «Tipo» sigue inclinada, y en 1920 × 950 las dos;
  - el carbón pasó al patio en la planilla el 26/11, después de publicar la app, para que la app vieja no mostrara «patio» en minúscula. Fue por la API, con backup antes y comparación después: un solo cambio. Con los datos reales, la mesa da lo mismo que en memoria.
- [x] La tapa de tarta, vegetariana: los paquetes de las tapas dicen «vegetarianas» (Ángela, 26/11). Las de empanada ya lo eran. Hecho el 26/11 por la API, con backup antes y comparación después: un solo cambio en la planilla. Ninguna receta usa las tapas, así que no cambia la etiqueta de ninguna.
- [x] En `docs/PROJECT_CONTEXT.md`, la línea «no crear `TODO.md` en la raíz» pasa a decir que el TODO vive en la raíz. Solo esa línea (Ángela, 26/11). Hecho el 26/11. Otras tres líneas del mismo documento (712, 754 y 769) todavía dicen que hay que crear `docs/TODO.md`; no se tocaron.
- [x] El pedido para Astra, con los tres alimentos nuevos sin dibujo: 13 dibujos. Ángela todavía no se lo pasó (26/11). Hecho el 26/11: el pedido de «Cosas por cerrar» suma la avena en frasco grande, el pastel de papa de soja y el carbón, y sigue siendo una plancha.
- [x] Las animaciones de entrada que nunca corrieron, las cuatro que se le contaron a Ángela: las páginas y los avisos suben un poco al aparecer, y las bandejas de la mesa y el fondo oscuro de los paneles aparecen de a poco, Compras también (Ángela, 26/11: «que funcionen»). Van en su propio commit: si no le gustan, se sacan. Hecho el 26/11 (`003942e`):
  - cada una tiene su animación en su CSS module. Las bandejas usan una propia, `tray-in`, para que la mesa vacía siga como estaba;
  - medido en la app publicable, en el navegador: antes no arrancaba ninguna de las cuatro. Ahora arrancan las páginas al entrar a Recetas, a una receta y a Compras, los avisos, como el de un formulario sin completar, el fondo de los paneles y las bandejas al abrir la mesa. Con «Actualizar» no se repiten, ni en la mesa, ni en Recetas, ni en Compras;
  - al cambiar entre Tipo y Lugar, las bandejas nuevas también aparecen de a poco, mientras los alimentos se acomodan;
  - el panel de filtros no vive dentro de la página, así que no se mueve con ella. Pero en la compu se ubica midiendo su botón, y si lo medía mientras la página subía, quedaba 12 px más abajo: al recargar Recetas con un panel abierto, o al abrirlo apenas se entra. Desde el 26/11, mientras la página sube, el panel acompaña a su botón: recargado o abierto enseguida, queda donde lo deja un clic tranquilo. En el celular, recargado así, el panel hace el mismo recorrido que antes;
  - en 1536 × 740, en 1920 × 950 y en el celular, mientras la página sube no aparece ninguna barra de desplazamiento nueva: Recetas, una receta y Compras ya tienen la suya, con animación y sin ella;
  - con «reducir movimiento», la de las páginas dura 0,01 ms en lugar de 0,45 s;
  - las otras que tampoco corrían siguen igual, en «Cosas por cerrar».

## Sprint 16 - Lo que quedaba, segunda vuelta

Objetivo: hacer lo que Ángela decidió el 26/11 en la segunda vuelta de «Cosas por cerrar».

Trabajo: app y datos. Tamaño: mediano.

Charlado el 26/11, después de cerrar el Sprint 15.

- [x] Las nueve porciones que aprobó Ángela, por la API, con backup antes y comparación después. Salen de lo que usan sus recetas por porción:
  - leche, 200 ml (una taza; sus recetas usan 50 y 175);
  - manteca, 10 g (las tostadas; los fideos usan 30);
  - queso rallado, 17,5 g (los fideos con crema; los de manteca usan 35);
  - fideos, 150 g (con crema; con manteca, 175);
  - salsa de tomate, 50 g (la pizza usa 100 para 2);
  - queso cremoso, 100 g (el omelette; la pizza usa 75 por porción);
  - soja texturizada fina, 75 g (el pastel de papa usa 300 para 4);
  - harina para pizza, 100 g (la pizza usa 200 para 2);
  - hummus de garbanzo, 30 g (las tostadas, las tostadas con huevo y el omelette).

  Quedan sin porción la crema de leche (¼ de envase ya es 50 ml) y los nueve que ninguna receta usa.

  Hecho el 26/11 con `npm run sheets -- patch`, junto con los tuppers del ítem siguiente. Antes, backup y prueba en memoria: la ficha de los fideos dice «875 g · 5,83 porciones · porción de 150 g», y la de la leche, «2,45 l · 12,25 porciones». Después, la comparación con el backup dio 11 celdas cambiadas, las nueve porciones y los dos envases, y nada más.
- [x] La soja texturizada gruesa y la fina, cada una en un tupper grande, donde entra la bolsa entera de 1 kg (Ángela, 26/11). Sus dibujos en el tupper van al pedido de Astra. Hecho el 26/11, en el mismo parche: las dos pasaron de bolsa a tupper grande. Ya decían 1000 g, así que el stock no cambia. La ficha dice «tupper grande de 1 kg», `docs/MEDIDAS.md` lo anota y el pedido de Astra pide 15 dibujos.
- [x] Las animaciones que faltaban, todas (Ángela, 26/11): las recetas de la lista una tras otra, los renglones, el «más» y la confirmación de los formularios, la tarjeta de la puerta, el botón «Guardar» de Compras y la mesa vacía. Hecho el 26/11 (`1217a3a`), en su propio commit, con cada una en su CSS module. Medido en la app publicable:
  - la tarjeta de la puerta sube;
  - en Recetas, las 19 recetas entran una tras otra, y la última termina 1,3 s después del clic. Al prender y apagar «Veg», solo vuelve a entrar la receta que reaparece;
  - al abrir el formulario de una receta suben sus renglones (19 en la que se probó), y también suben «más» y la confirmación de archivar;
  - en Compras, «Guardar» sube al marcar el primero (se marcó uno y no se guardó);
  - la mesa vacía no se pudo ver con la cocina cargada; el CSS publicado tiene su animación;
  - con «reducir movimiento», las recetas están todas a los 0,17 s;
  - después, en el celular con toques de verdad: la cascada, los renglones del formulario y «Guardar» también. La cascada se repite cada vez que se vuelve a Recetas desde una receta, no solo al entrar. La tarjeta de la puerta sube una sola vez, y no vuelve a subir ni con una clave equivocada ni con la correcta.
- [x] En `docs/PROJECT_CONTEXT.md`, las otras tres líneas que piden crear `docs/TODO.md` pasan a decir que el TODO vive en la raíz (Ángela, 26/11). Hecho el 26/11: el documento ya no pide crear `docs/TODO.md` en ningún lado.
- [x] La mesa por «Lugar» vuelve a inclinarse en 1536 × 740 (Ángela, 26/11). Claude le muestra cómo queda antes de publicarlo. Pasó al Sprint 17, para cerrar este con lo que ya está verificado.

## Sprint 17 - La mesa por «Lugar», inclinada en 1536 × 740

Objetivo: que la mesa por «Lugar» vuelva a inclinarse en 1536 × 740, como pidió Ángela el 26/11.

Trabajo: solo app, en una rama. Ángela lo ve antes de publicarlo. Tamaño: chico.

- [x] Bajar el ancho mínimo de una bandeja de 118 a 90 px, que solo cambia las de un alimento, como Baño y Patio. Probado en Node con la cocina real: por «Lugar», en 1536 × 740 entra inclinada con celdas de 60, como «Tipo». 1366 × 768 sigue plana. Con la bandeja «Se terminó», que Ángela no usa, por «Tipo» pasa a inclinarse en 1366 × 768. Hecho el 26/11 (`src/utils/matLayout.ts`):
  - medido en la app publicable, con la cocina real: por «Lugar», en 1536 × 740 queda inclinada, con celdas de 65 (antes, plana). En 1920 × 950 las celdas pasan de 84 a 86, y por «Tipo», en 1536 × 740, de 57 a 58. 1366 × 768 y el celular quedan igual, y en ningún tamaño la página tiene scroll;
  - los títulos largos se cortan más: «SOBRE LA HELADE…» y «ARRIBA D…»;
  - la prueba del Sprint 13 compara con la mesa de antes medida como era, con 118 px, y una prueba nueva fija la cocina de la noche del 26/11 por «Lugar»;
  - Ángela vio las capturas de antes y después en 1536 × 740 y en 1920 × 950, y dijo «publicalo» (26/11).

## Sprint 18 - Lo casero

Objetivo: que Compras diga también qué hay que hacer en casa, no solo qué comprar (Ángela, 01/12: «esto lo hago yo, no lo compro»).

Trabajo: app y datos. Tamaño: chico.

Charlado el 01/12. Hasta hoy, las preparaciones no aparecían nunca en Compras: la app daba por hecho que no se compran.

- [x] «Casero», un lugar de compra más, al final de la lista del formulario. No lleva precio. Hecho el 01/12: con «Casero» elegido, el formulario no pide precio; si se suma un negocio, aparece su precio, como «Precio en Coto».
- [x] En Compras, la bolsa «Para hacer», al final, verde y de tela, en lugar de papel madera (Ángela, 01/12):
  - lo casero entra solo cuando se terminó, no cuando queda poco;
  - una preparación entra solo si tiene lugar: «Casero», o el negocio donde se compra;
  - si una receta lo hace, como el hummus o el pastel de papa, el renglón trae «Ver receta»;
  - lo demás de Compras queda igual.

  Hecho el 01/12. Medido en la app publicable con la cocina del 01/12 y «Casero» puesto solo en memoria:
  - «Para hacer» sale última, después de «Sin lugar de compra», con lentejas cocidas, panqueque, pastel de papa de soja y pizza casera. El hummus (750 g) y las empanadas (9) no entran, porque hay. El hielo tampoco: va por estado y dice «hay»;
  - «Ver receta» aparece en las tres que hace una receta, y lleva a ella. En la compu va debajo del nombre: al costado, en una bolsa de 236 px, cortaba los nombres («Panqu eque»). En el celular va al costado;
  - con solo lo casero tildado, el botón dice «Guardar lo hecho» y el panel, «Lo hecho». No se guardó nada.
- [x] «Casero» para las seis preparaciones (lentejas cocidas, hummus, pastel de papa de soja, panqueque, pizza casera y empanadas de verdura) y para el hielo (Ángela, 01/12). Por la API, con backup antes y comparación después, una vez publicada la app. Hecho el 01/12, con la app ya publicada: la comparación con el backup dio esas 7 celdas y nada más.

## Sprint 19 - La prueba sin clave

Objetivo: que cualquiera con el link pueda probar volkosfood sin la clave, con una copia de la cocina de Ángela y sin tocar su planilla; y que con la clave la app ande exactamente igual que hoy (Ángela, 19/12).

Trabajo: solo app; el backend no cambia. En una rama, y se publica recién con todo probado: el primer push saca la puerta para todo el mundo. Tamaño: mediano.

Charlado el 19/12, mirando Volkoteca (cualquiera mira; la clave, solo para editar) y Armaduki (una demo con datos inventados, que corre en el navegador). Ángela eligió:
- quien entra sin clave prueba la app entera con una copia de su cocina: agrega, cocina y compra, y nada llega a la planilla;
- lo que cambia la visita queda en su navegador hasta que toque «Empezar de nuevo»;
- la copia lleva todo, notas y los 5 precios incluidos. Queda pública: viaja con la app;
- se entra directo a la prueba, con un aviso arriba y «Entrar con la clave», que abre la puerta «Knock, knock».

- [x] La prueba corre en el navegador de la visita el mismo backend que la planilla real, el código de Apps Script, sobre la copia. Va en un pedazo aparte, que baja solo quien está en la prueba. Hecho el 19/12 (`src/demo/`):
  - la planilla en memoria de los tests pasó a `src/demo/fakeGoogle.ts`, y los tests del backend la usan desde ahí. Pasan los 298 de antes, así que es la misma;
  - una prueba corre lo mismo por el banco de los tests y por el de la prueba: leer, sumar huevos, crear un alimento, crear una receta, cocinar y rechazar un alimento sin nombre. Dan las mismas respuestas y dejan la misma planilla;
  - el pedazo de la prueba pesa 167 KB (36 KB comprimido), con el backend y la copia.
- [x] La copia de la cocina: un comando la arma desde la última copia de la planilla, y una prueba controla que sus columnas sean las del backend. Se actualiza cuando Ángela lo pide. Los vencimientos se corren según la edad de la copia, para que no se vaya venciendo todo. Hecho el 19/12: `npm run sheets -- backup && npm run demo:copy` escribe `src/demo/kitchen.json`, con la fecha y las cinco pestañas, sin el título de la planilla: 192 alimentos (15 archivados), 26 recetas y 6 vencimientos. Pesa 64 KB (14 KB comprimido).
- [x] Sin clave, directo a la prueba, con el aviso y «Entrar con la clave». La clave se controla siempre contra la planilla real; si es la correcta, la página se recarga en la app de siempre. La copia guardada de Ángela no se toca nunca. Hecho el 19/12. Probado en la app publicable con clicks y toques de verdad:
  - una visita entra sin puerta, con el chip «Prueba» junto a la marca y el aviso. Suma un huevo, agrega «Tomate cherry», compra el arroz, recarga y lo encuentra todo. «Empezar de nuevo» vuelve a la copia;
  - en toda la prueba no sale ningún pedido a la planilla;
  - el aviso flota sin quitarle lugar a la mesa, que mide lo mismo que en el modo de Ángela en los cinco tamaños. Centrado bajo el encabezado tapaba el buscador y «Tipo / Lugar»: ahora va arriba a la derecha en pantallas anchas, y abajo, sobre el dado, en el celular y en pantallas angostas;
  - una clave equivocada deja la puerta cerrada y no se guarda. La correcta recarga la página en la app, que lee la planilla, y borra lo de la prueba;
  - en Ajustes, la prueba reemplaza «Planilla», y borrar la clave lleva el dispositivo a la prueba, sin la copia guardada;
  - si el pedazo de la prueba tarda, se ve «Poniendo la mesa…»; si no baja, «No pudimos abrir la prueba» y «Reintentar», que anda;
  - en un dispositivo de Ángela con una clave que la planilla rechaza, la puerta de siempre.
- [x] Con la clave, nada cambia: los mismos pedidos que hoy y la app pesa lo mismo, medido antes y después. Hecho el 19/12, medido antes y después:
  - el mismo recorrido da los mismos pedidos: uno al abrir, uno al sumar un huevo y uno al tocar «Actualizar»;
  - la mesa mide lo mismo en 1920 × 950, 1536 × 740, 1366 × 768 y el celular;
  - la app pasó de 391,6 a 397,4 KB (de 124,4 a 126,3 KB comprimida): el chip, el aviso, el panel y la puerta nueva. Nada del backend ni de la copia.
- [x] La regla general de Ángela: nada queda marcado al tocar, ni el recuadro ni el anillo, y el anillo para el teclado se queda. Hecho el 19/12 (`src/styles/global.css`): el recuadro está apagado en toda la página, y lo clickeado no queda con anillo. El teclado conserva el suyo, con el naranja de la marca, y los campos de texto muestran su borde.

Antes de publicar, Ángela vio las notas que nombran a alguien (Aye en la palta, Maru en el tomate triturado, Angi en las pechuguitas con crema) y dijo que quedan como están (19/12).

Publicado el 19/12. En vivo, en un navegador nuevo y sin clave: se abre la prueba, sin puerta, con el chip y el aviso. Un huevo sumado y el arroz comprado siguen ahí al recargar, y en toda la visita no salió ningún pedido a Google.

## Cosas por cerrar

- [x] **Alcance de la base.** Entra lo que hace falta para cargar y corregir datos: editar y archivar recetas, guardar una receta en un solo pedido, y desde el 19/11 la auditoría y cocinar para N porciones. Va al backlog lo demás: historial, preparaciones que se producen, lista de compras propia, vencimiento por compra, historial de precios. De las columnas sin uso, `taste` y `base` se van (el sabor pasa a las recetas); `diet`, `occasion` y `difficulty` se quedan (19/11).
- [x] **Push a `main` al cerrar cada sprint verificado** (publica en Vercel): es regla desde el 18/11.
- [x] **Cuándo una receta «falta poco» y cuándo no está disponible (E16):** acordado el 19/11, con «A la verdulería» para cuando solo faltan frutas o verduras; desde el 25/11, lo que se vende en la verdulería. Detalle en `docs/MEDIDAS.md`.
- [x] **Lecturas con clave:** sí (18/11), hecho en la versión 16. Cierra que cualquiera vea la cocina; un bot igual puede mandar pedidos, porque cada uno hace correr el script, pero sin la clave no se lleva datos.
- [x] **Planilla de pruebas:** no hace falta. La planilla de hoy es de prueba y se puede romper; los datos reales se cargan al terminar la base. Igual se hace backup antes de cada cambio (18/11).
- [x] **Contenido de cada envase y qué se lleva por estado:** completo en `docs/MEDIDAS.md` (18/11). Porciones por frasco confirmadas el 19/11: arroz 4, cereales 15; cereales de chocolate 3 y maíz 20 salen de las recetas.
- [x] **Lentejas:** se resolvió en la carga del Sprint 7, donde Ángela cargó lo real: 2 bolsas de lentejas secas y 1 lata (cerrado el 24/11).
- [x] **Proyecto viejo de Firebase:** Ángela lo borró en Google Cloud (18/11).
- [x] **Papelera de OneDrive:** no hace falta. OneDrive no corre ni tiene cuenta en esta PC, así que la llave nunca salió de acá (18/11).
- [x] **`docs/PROJECT_CONTEXT.md`** todavía dice «no crear `TODO.md` en la raíz». Decide: Ángela. Default: no tocarlo. Ángela (26/11): corregir esa línea. Pasó al Sprint 15.
- [x] **Tapas de empanada y tapa de tarta (24/11):** el paquete dice con qué grasa están hechas. Con grasa vacuna son omnívoras; con manteca, vegetarianas; con margarina o aceite, veganas. Hoy figuran vegetarianas las de empanada y vegana la de tarta. Decide: Ángela. Ángela (26/11): los paquetes dicen «vegetarianas». Pasó al Sprint 15: la tapa de tarta pasa a vegetariana.
- [x] **Minipimer (24/11):** va en bajo mesada, dijo Ángela. Cargado por la API el 24/11.
- [x] **Tanda de Astra del 25/11:** Ángela la pidió el 25/11, sin los íconos del menú, que pasaron al Sprint 14. Astra la hizo en el repo: las dos planchas, los dibujos cortados y el atlas rearmado, con 166 dibujos. Se revisó y se commiteó el 25/11. `npm run atlas -- pack` da el mismo atlas byte a byte, cada dibujo corresponde a su alimento y no tiene halos, `check` dice que todos los activos tienen dibujo, y la mesa se ve bien en compu y en celular. Fueron 30 dibujos en dos planchas de 4 × 4:
  - los 19 alimentos sin dibujo: los 15 activos de la lista de Notion (24/11), el hummus de garbanzo, el horno, la minipimer y el durazno, que sumó Ángela;
  - los 11 especieros, rehechos con el mismo frasco, porque habían quedado distintos entre sí al salir de dos tandas (Ángela, 24/11).
- [x] **La mesa en pantallas más bajas (25/11):** con los 164 alimentos de hoy, en una pantalla de 1366 × 768 o de 1366 × 900 la mesa ya no entra: se ve plana, sin inclinación, y con scroll. Ya pasaba antes del Sprint 10. En 1536 × 864 o más grande entra inclinada, aun con el navegador maximizado. Decide: Ángela, si hace falta otra cosa para esas pantallas. Default: queda así. Ángela (26/11): queda así. Se le preguntó con un dato viejo: el 26/11 a la noche, por «Lugar», la mesa ya era plana también en 1536 × 740. Eso va aparte, en el ítem siguiente.
- [x] **«Lugar» plana en 1536 × 740 (26/11):** con los tres alimentos que Ángela cargó el 26/11 (167 en la mesa), la mesa por «Lugar» ya no entra inclinada en 1536 × 740, el navegador maximizado en una pantalla de 1536 × 864. Se ve plana, con scroll adentro del mantel. Con 165 alimentos y 11 bandejas entraba; con 167 y 12 bandejas, no. El patio no lo cambió: la bandeja «Sin lugar» del carbón pasó a ser «Patio». «Tipo» sigue inclinada, y en 1920 × 950 se inclinan las dos. Decide: Ángela. Default: queda así. Ángela (26/11): que vuelva a inclinarse. Claude le muestra cómo queda antes de publicarlo. Pasó al Sprint 16.
- [x] **Tanda de ilustraciones del 26/11 (Sprints 13–16):** siete envases actualizados y ocho dibujos nuevos integrados en el atlas. El menú Agregar y los filtros ya tienen sus cuatro dibujos propios. [Plancha y orden de los recortes](docs/ilustraciones/PENDIENTES.md). Astra la hizo en el repo y la subió el 27/11 a las 00:00 (`3d4c4d0`, con un mensaje genérico). Claude la revisó el 27/11, sin tocar sus archivos:
  - `npm run atlas -- pack` da el mismo atlas byte a byte: 174 dibujos;
  - cada uno de los 15 es lo que se pidió, en su envase, sin texto y sin halos, sobre fondo oscuro y claro. La vianda se distingue del tupper;
  - `npm run sheets -- check`: todos los alimentos activos tienen dibujo, y pasan las 297 pruebas;
  - en la app, «Receta» del menú «Agregar» tiene el recetario, y en «Ocasión» están la pizza, el tupper con comida y la vianda. La mesa por «Lugar» se inclina en 1920 × 950, con el carbón en el patio.
- [x] **Pasos de las recetas que faltaban (01/12):** Ángela pidió que Claude escriba los de las seis que no tenían: arroz con pollo, café helado, pastel de papa de soja, omelette, panqueques y empanadas de verdura. Cargados el 01/12 por la API, con «(claude)» arriba, como pidió Ángela el 24/11. Hubo backup antes y la comparación dio esas 6 celdas y nada más. La app los lee bien: «(claude)» va junto a «Preparación» y los pasos salen numerados (probado en el celular con las empanadas). Ya no queda ninguna receta sin pasos.
- [ ] **Alimentos sin lugar de compra (01/12):** 34 activos que se compran no tienen dónde. Cuando se terminan, en Compras van a «Sin lugar de compra»:
  - condimentos: curry, romero, condimento para carne, para verduras, para ensalada y de limón y pimienta, comino, sal gruesa, semillas, pimienta blanca y azafrán;
  - almacén: pan de pancho, sorrentinos, maizena, bicarbonato, harina de lentejas y avena;
  - dulces: pasas de uva, coco rallado, canela y crema de avellanas;
  - bebidas: yerba de menta, cappuccino y vino rosado dulce (el hielo pasa a «Casero» en el Sprint 18);
  - proteínas: salchichas, salchichas veganas y hamburguesas;
  - aderezos: caldo de verduras y caldo sabor carne;
  - verduras: tomate disecado y choclo cremoso;
  - insumos: papel aluminio y papel film.

  Los utensilios (horno, minipimer, rallador, colador y pelapapa) no lo necesitan. Decide: Ángela, desde el formulario de cada uno o pasándole la lista a Claude. Default: quedan así.
- [x] **Próxima tanda para Astra:** Ángela la pide cuando haya unos 10 alimentos sin dibujo, o cuando haga falta cambiar algo. Decide: Ángela. Default: hasta entonces, cada alimento muestra el símbolo de su tipo. El 27/11 no espera ninguno: todos los activos tienen dibujo.
- [x] **Porciones (Sprint 13, 26/11):** cuánto es una porción de cada alimento que se mide en gramos o mililitros, como el kilo de queso en porciones de 200 g. Decide: Ángela, desde el formulario de cada alimento, o pasando una lista para que la cargue Claude. Default: vacías, y la ficha se mueve de a ¼ de envase, como antes. Ángela (26/11): que Claude proponga una porción para cada uno; ella las revisa, y se carga solo lo que apruebe. Claude propuso nueve, sacadas de lo que usan sus recetas por porción, y Ángela dijo «cargalas así» (26/11). Pasó al Sprint 16.
- [x] **Tuppers (Sprint 13, 26/11):** qué va en el tupper grande y en el chico. Decide: Ángela. Default: ningún alimento; se eligen en el formulario. Ángela (26/11): la soja texturizada, la gruesa y la fina, cada una en un tupper grande, donde entra una bolsa entera de 1 kg. Pasó al Sprint 16.
- [x] **Animaciones de entrada que nunca corrieron (Sprint 14, 26/11):** las rueditas no eran las únicas. Por el mismo detalle (la animación en `global.css`, nombrada desde un CSS module), el código pide que:
  - las páginas y los avisos suban un poco al aparecer;
  - las bandejas de la mesa y el fondo oscuro de los paneles aparezcan de a poco.

  Nunca se vio. Arreglarlo cambia cómo entra casi cada pantalla, Compras también. Decide: Ángela. Default: quedan como están.

  Ángela (26/11): «que funcionen». Esas cuatro pasaron al Sprint 15. El código pide más que tampoco corrieron nunca y que no se le contaron: que las recetas de la lista aparezcan una tras otra, que los renglones, el «más» y la confirmación de los formularios suban al aparecer, que suban también la tarjeta de la puerta y el botón «Guardar» de Compras, y que la mesa vacía aparezca de a poco. Decide: Ángela. Default: siguen sin correr. Ángela (26/11): «que funcionen todas», con la cascada de recetas incluida. Pasó al Sprint 16. Y que las bandejas aparezcan de a poco también al cambiar entre Tipo y Lugar: «queda así».
- [x] **El patio y el carbón (Notion, V3, 26/11):** Ángela anotó «agregar:: lugar patio y poner el carbon ahi». El carbón ya está cargado: Ángela lo sumó el 26/11 como insumo, «Carbón» (`charcoal`), que se compra en la verdulería, y quedó sin lugar porque «Patio» no existe. Lo que falta:
  - «Patio», un lugar de guardado nuevo, al final de la lista, después de «Baño». En la mesa, por «Lugar», es una bandeja más;
  - pasar el carbón al patio, por la API, con backup antes y comparación después;
  - el dibujo del carbón, de Astra (ver la tanda de abajo).

  Decide: Ángela. Default: así. Ángela (26/11): al final de la lista. Pasó al Sprint 15.
- [x] **Filtros más modernos (25/11):** Ángela preguntó por una forma más amigable de mostrar los filtros del recetario. Claude propuso:
  - una fila de pastillas debajo del buscador («Ordenar», «Momento», «Ocasión», «Sabor», «Veg», «Tiempo», «Dificultad»);
  - cada una abre un panelcito, que en el celular sube desde abajo, con opciones que llevan un dibujo de la mesa (el limón para «Ácido», el ají para «Picante», la yerba para «Amargo»);
  - la que tiene algo elegido se pinta y dice qué;
  - en el celular la fila se desliza de costado.

  Ángela: «me va, hacelo» (25/11). Hecho el 25/11 (`src/screens/RecipeFilterBar.tsx`, con los dibujos en `recipeFilterModel.ts`):
  - el panel abierto vive en la dirección, como los otros paneles, así que el «atrás» del celular lo cierra sin salir de Recetas;
  - tocar afuera lo cierra sin abrir lo que había abajo, y su botón dice cuántas recetas quedan («Ver 7 recetas»);
  - «Sacar filtros» va primero en la fila cuando hay algo puesto, para que en el celular se vea;
  - en la compu la fila pasa a dos renglones en vez de cortarse;
  - de los dibujos, Ángela eligió el limón, el ají y la yerba; los demás los eligió Claude y se cambian fácil. Si el Sprint 12 rediseña el recetario, la barra se adapta;
  - ajustes de Ángela del mismo 25/11:
    - «Sacar filtros» va al final y guarda su lugar aunque no se vea, así su aparición no corre ni baja nada;
    - solo lo elegido lleva dibujo o seña: «Veg» lleva el brócoli recién al marcarlo, y «Tiempo» el reloj. «Ordenar» conserva la suya, porque siempre tiene un orden puesto;
    - «Para compartir» pasó a la bolsa de harina de pizza;
    - lo marcado va en un rojizo, `--rust`, entre el marrón de los grupos de abajo y el naranja de «Nueva receta»;
    - «Amargo» sigue con la yerba de la mesa, el frasco de tapa negra, porque es el único dibujo de yerba (el otro es la de menta);
  - quedaron para más adelante una revisión de la barra (Sprint 12) y dibujos mejorados para los filtros, junto con los del menú «Agregar» (Sprint 14).
- [x] **«y + que reste porciones» (Notion, 24/11):** es el − y el + de la ficha, que tienen que ir de a una porción (Ángela, 24/11). Pasó al Sprint 10; lo que se mide en gramos, al Sprint 13.
- [x] **La cantidad de un ingrediente nuevo en una receta (18/11):** arranca en una porción, o en 1 si no se sabe (Ángela, 24/11). Pasó al Sprint 11.
- [x] **Emojis como imágenes (18/11):** ya está, porque la app usa dibujos (Ángela, 24/11).
- [x] **La sal (18/11):** básicos a mano en el formulario de la receta, para sumarlos con un clic (Ángela, 24/11). Pasó al Sprint 11.
- [x] **Compras como la lista de Notion (24/11):** es la página «Compras» de Personal / Listas, con una columna por lugar, y en el celular con filtro por lugar (Ángela, 24/11). Pasó al Sprint 12.
- [x] **La comida de esa lista que falta en la app (24/11):** cargada el 24/11 con lo que eligió Ángela, por la API, con backup antes y comparación después. Son 25 en total, 15 activos y 10 archivados.
  - Activos: vinagre, arroz saborizado, muzzarella, pan rallado, vino rosado dulce, té, espinaca, batata, milanesa de cerdo, salchichas veganas, rallador, colador, pelapapa, papel aluminio y papel film.
  - Archivados: chocolate para derretir, margarina, sal parrillera, stevia, puerro, kiwi, pomelo, carne picada, mayoliva y prepizza. Se cargaron sin fila de stock, como los que ya estaban archivados.
  - Quedaron afuera: el perejil (va el congelado), el queso crema y la mayonesa veganos, y lo que ya estaba con otro nombre.
- [x] **El atlas nuevo en un celular de verdad (24/11):** desde el Sprint 8, los dibujos son una sola imagen de 2912 × 2688 px. Ángela miró la mesa en el celular el 24/11: listo.
- [x] **Página «Old» de Notion:** leída el 18/11. Lo que sirve está en la sección 7 de la revisión y en el backlog.
- [x] **Modelo de medidas:** B + C (18/11).

## Backlog · Nice to have (después de la base)

- [ ] Historial de lo comprado y lo cocinado, con fecha y «deshacer» (estaba en la v1).
- [ ] Limitador de comidas, por ejemplo «un helado por mes», sobre el historial (estaba en la v1).
- [ ] Armar el día completo de comidas (estaba en la v1). Las recetas según la hora y la receta al azar pasaron al Sprint 9.
- [ ] Puntaje de recetas y dificultad en estrellas (estaban en la v1).
- [ ] Marca de saludable (estaba en la v1).
- [ ] Mesa en modo lista con detalles (estaba en la v1).
- [ ] Filtro por dieta en la mesa, con el `diet` que ya está cargado (estaba en la v1).
- [ ] Lista de compras propia: agregar a mano, aunque nunca haya estado en el inventario; cantidades y «compré todo esto» (estaba en la v1).
- [ ] Un vencimiento por compra.
- [ ] Historial de precios y costo por receta.
- [ ] Precios en la medida del alimento: un precio por kilo para algo que se cuenta en unidades (M5).
- [ ] Al cambiar la medida de un alimento, ofrecer pasar sus recetas y su stock a la nueva (M7).
- [ ] Borradores de alta que sobrevivan a recargar la pestaña.
- [ ] Español e inglés (estaba en la v1).
- [ ] Más personas: Ángela, Aldi y su hermana (V4). Pregunta de Ángela: ¿cuánto cuesta? Compartir esta cocina no cuesta nada: alcanza con darles la clave. Cocinas separadas, o saber quién hizo qué, es trabajo nuevo, siempre dentro de lo gratis de Google.
- [ ] Cosas de la casa (jabón, jabón líquido para la ropa, dentífrico) en otra parte de la app o más abajo (V4).
- [x] La app instalable como APK (V4). Ya se instala: tiene manifest e íconos desde la v1, y Chrome lo ofrece solo. En iPhone debería instalarse desde Safari › Compartir › «Agregar a inicio»; falta probarlo (24/11).
- [ ] Que la puerta sea una heladera (V4).
- [ ] Un anotador de peso (V4).
- [ ] Recetas tipo infusión (mate, café, té) que se suman al final de otra, como el café con leche después de las tostadas (V4).
- [ ] Una naranja grande, de Astra, para la pantalla de apertura de la app instalada en Android. La de hoy sale del dibujo de 224 px y en el ícono de 512 px se ve un poco borrosa (Sprint 14; Ángela, 26/11).
- [ ] Ideas de más adelante: `docs/POST_MVP.md`.
