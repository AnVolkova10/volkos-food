# Volkos Food — Historial de tandas

Registro de lo ya hecho. El plan vivo está en [TODO.md](../TODO.md), en la raíz.

## Sprint 8 · Ilustraciones (19/11 al 24/11/2026)

Cada alimento con su dibujo, en el mismo estilo, y todos en un solo atlas. Cómo se suman más: «Ilustraciones» en [DESIGN_DIRECTION.md](DESIGN_DIRECTION.md).

- [x] El prompt para Astra con las fotos de cada lugar de la casa (19/11). Con eso, el 22/11 Codex sumó 96 dibujos y 32 retocados en sus envases.
- [x] Revisados uno por uno en la revisión de la carga (24/11): cada dibujo cae en su alimento.
- [x] Un solo atlas de 1,5 MB (eran tres, de 2,2 MB), precargado entero, con los 147 dibujos que se usan. Cada dibujo, sin pérdida y con el id de su alimento, en `docs/ilustraciones/dibujos/`. Comparado alimento por alimento con el de antes: el alfa idéntico y el color a 36 dB en el peor caso.
- [x] `npm run atlas`: recorta una plancha nueva, saca dibujos de un atlas viejo y arma el atlas. Rehace los scripts del 17/11, que seguían en una carpeta temporal; los de Codex del 22/11 no aparecieron, y este los reemplaza.
- [x] `npm run sheets -- check` avisa qué alimentos activos no tienen dibujo (hoy 3: hummus de garbanzo, horno y minipimer) y qué dibujo se quedó sin alimento.
- [x] De la revisión: la minipimer va en bajo mesada.
- [x] 169 tests, lint y build.

## Sprint 7 · Cargar todo (19/11 al 24/11/2026)

La casa entera en la planilla, lugar por lugar, y una revisión de toda la carga. Detalle en [REVISION_CARGA.md](REVISION_CARGA.md).

- [x] Cada lugar de la cocina y las recetas, cargados: los primeros lugares desde las listas de Ángela (19/11), y el resto Ángela desde la app (20/11 al 23/11). Al cierre hay 153 alimentos (147 activos) y 15 recetas.
- [x] Revisión de la carga (24/11): cada alimento, cada receta y cada dibujo, leídos con el backend y la lógica de la app. Se corrigieron seis nombres, cuatro dietas, el mercado de los utensilios y los dos avisos de Ajustes.
- [x] Las respuestas de Ángela a la revisión (24/11):
  - dietas;
  - categorías por lo que es cada alimento, nunca por cómo se conserva;
  - latas y notas;
  - harina de garbanzo, horno y minipimer;
  - en las recetas, los utensilios que faltaban y la leche del hummus.
- [x] Las 10 recetas sin pasos los tienen, escritos por Claude. Empiezan con «(claude)», que la app muestra al lado de «Preparación» y no cuenta como paso.
- [x] Todo por la API de la app, con backup antes y comparación después; antes, cada cambio se probó en memoria con el backend real. Las lecturas en vivo, sin errores.
- [x] 162 tests, lint y build.

## Sprint 6 · Auditoría de la planilla (19/11/2026)

La planilla revisada con Ángela, pestaña por pestaña y columna por columna, antes de cargar lo real. Detalle en [AUDITORIA_PLANILLA.md](AUDITORIA_PLANILLA.md).

- [x] Datos limpios con `npm run sheets -- patch`, que ahora también renombra identificadores con todas sus referencias:
  - categorías por góndola;
  - identificadores en inglés (berenjena → eggplant, entre otros);
  - restos viejos de lo que va por estado y las notas del stock, pasadas al alimento;
  - yerba y café, medidos en frascos grandes (10 mates y 50 tazas);
  - en las recetas, dificultad, ocasión, pasos y nombres.
- [x] Backend en la versión 20: deja de pedir `img`, `taste`, `base`, las notas del stock, `currency` y la unidad de los ingredientes de una receta, y suma `flavor`.
- [x] En la app:
  - la bandeja sale de la categoría y el dibujo del identificador, que se escribe a mano y nunca se sugiere;
  - lugares en el orden de Ángela;
  - dificultad del 1 al 5, ocasiones y sabores;
  - la dieta de cada receta, calculada;
  - cocinar para N porciones;
  - aviso al cambiar la medida de un alimento que está en recetas.
- [x] Backend en la versión 21: «dos de estos», «tres de estos» y grupos opcionales («uno de estos, o ninguno»), en el formulario, la ficha, el panel de cocinar y lo que se puede cocinar.
- [x] Backend en la versión 22: «uno o más de estos», a pedido de Ángela, para una milanesa con rúcula, con puré o con las dos en una sola receta. Al cocinar se marca una o varias; una opción que va por estado no se marca, porque no se descuenta.
- [x] `npm run sheets -- layout`, el comando que borra las columnas retiradas y ordena columnas y filas. Antes de mover cada pestaña la vuelve a leer, y si alguien guardó la deja como está. Aplicado el 19/11, con Ángela sin guardar: las cinco pestañas tienen las mismas filas con el mismo contenido.
- [x] 160 tests, lint y build. Antes de cada versión, la app publicada contra el backend nuevo, sin errores; y la app nueva de punta a punta contra la cocina real en un backend local.
- [x] El stock no se pone en cero: Ángela ya carga el real y lo deja como está.

## Sprint 5 · Recetas (19/11/2026)

Cargar recetas sin miedo a equivocarse.

- [x] Backend en la versión 18: `saveRecipe` crea, edita o archiva una receta con todos sus ingredientes en un pedido. Valida todo antes de escribir. Las filas se reescriben donde están, las nuevas van al final y las que sobran se borran. Las filas de una receta archivada no generan avisos.
- [x] En la app: «Editar» en la ficha, archivar con confirmación, y recuperar desde la ficha o desde Ajustes.
- [x] Un alimento repetido en una receta se lee como una fila con el total (huevo 1 + 2 = 3), y al editarla se une.
- [x] Berenjena, lechuga y zapallo dados de alta; tomate y tajín los cargó Ángela. La receta de Notion cargada: cae en «A la verdulería».
- [x] Las notas V3 y V4 de Notion, al TODO: V3 como Sprint 8 y V4 al backlog.
- [x] 125 tests, lint, build, y un recorrido de punta a punta: crear, editar, archivar y recuperar, y cocinar una receta con una fila repetida.
- [x] Versión 19: se quitaron `addRecipe` y `addRecipeItem`, después de que Ángela recargara y probara las recetas.

## Sprint 4 · Medidas (19/11/2026)

Cada alimento se cuenta, se mide o va por estado. Acordado con Ángela el 18 y el 19/11; detalle en [MEDIDAS.md](MEDIDAS.md).

- [x] Backend en la versión 17: `track`, `container` y `content` en `Items`, `state` en `Inventory`; guardar un estado; no descontar lo que va por estado. `migrateSchema` corre antes de leer en cada prueba previa.
- [x] Lo que se mide se guarda en su medida (1200 g, 5,6 porciones) y se ve en envases de a ¼: cocinar descuenta exacto.
- [x] Lo que va por estado se marca hay, queda poco o no hay en la mesa, en Compras y al terminar de cocinar.
- [x] Recetas en cuatro grupos: «Para hoy», «A la verdulería» (solo faltan frutas o verduras), «Falta poco» y «No disponible».
- [x] Formularios de alimentos y recetas según cómo se lleva cada alimento.
- [x] La planilla migrada con `npm run sheets -- patch` (195 celdas, con rollback), el curry por la API y «Lata de lentejas» archivada.
- [x] 110 tests, lint, build y un recorrido de punta a punta contra la cocina migrada en un backend local.

## Tanda activa · La mesa (17/11/2026)

Rediseño completo de la interfaz y arreglos de estructura. Detalle en [REDESIGN_REVIEW.md](REDESIGN_REVIEW.md); dirección en [DESIGN_DIRECTION.md](DESIGN_DIRECTION.md).

- [x] Mesa en bandejas por tipo o por lugar, con perspectiva, sombras y cantidades dibujadas.
- [x] Ficha rápida con cantidad que se guarda sola, Ver recetas y Editar.
- [x] Recetas, detalle, cocinar, compras y ajustes rehechos.
- [x] Altas en panel lateral: ilustración y categoría propuestas por el nombre, aviso de duplicado.
- [x] Apertura instantánea con la última lectura guardada; estado por recurso; cola de escrituras.
- [x] Navegación en la URL: el botón atrás cierra paneles y vuelve de pantalla.
- [x] Atlas de ilustraciones recortado y unificado en WebP.
- [x] Del backlog: «se terminó» distinto de «queda poco», buscador, aviso de vencimiento en la mesa.
- [x] Pruebas, lint y build; recorrido en escritorio y teléfono contra una API local.
- [x] Revisión de Ángela: aprobada desde `main` el 17/11; las mejoras se anotan aparte.

### Herramientas (18/11/2026)

- [x] Backend publicado con `clasp` (ver [apps-script/README.md](../apps-script/README.md)). El ID de la planilla salió del código: lo lee de las propiedades del script. La app usa la versión 9.
- [x] Acceso directo a la planilla con una cuenta de servicio que solo ve esa planilla: `npm run sheets` lee, compara con `Code.gs`, respalda y corrige con vista previa.

### Lo que quedó pendiente al 18/11 (ahora vive en el TODO de la raíz)

- [ ] Una sola lectura al abrir (`getBootstrap`).
- [ ] `LockService` en las escrituras.
- [ ] `updateInventoryItem` sin pisar `dueDate` y `notes`.
- [ ] Redondeo al descontar en `cookRecipe`.
- [ ] Editar y archivar recetas.
- [ ] Receta + ingredientes en una sola llamada.
- [ ] Una clave para la URL `/exec`: hoy acepta lecturas y escrituras de cualquiera que la tenga.

---

Las secciones siguientes son el registro de la tanda de octubre, reemplazada visualmente por la actual.

## Tanda del 11/10/2026 · TODO de Notion y corrección visual

Fuente: Personal / Projects / Volko’s Food, bloque Visual. La captura posterior de Ángela agrega mesa compacta sin scroll, íconos propios, fracciones en gris y acceso a recetas por alimento.

**Resultado:** una mesa de objetos compacta, naranja, sin tarjetas ni rótulos permanentes; altas en modales completos.

- [x] Quitar resúmenes, slogans y texto repetido de inicio y formularios.
- [x] Navbar y superficies naranja; reemplazar verdes oscuros.
- [x] Componer pilas irregulares con cantidades reales, ajustadas al espacio disponible.
- [x] Reemplazar emojis del sistema por recursos propios; conservar URLs de imagen ingresadas.
- [x] Mostrar fracciones enteras en gris, sin recortes por cantidad.
- [x] Abrir edición y recetas relacionadas desde la selección de un objeto.
- [x] Altas y edición en modales, con todos los campos y borradores de alta conservados al cerrar.
- [x] TypeScript y 18 comprobaciones específicas de distribución, formularios y filtro de recetas.
- [x] Mesa revisada en desktop/mobile y altas probadas con API local aislada.
- [x] Documentar limitaciones y entregar el resultado en `docs/REDESIGN_REVIEW.md`.
- [ ] Reinspección tras los últimos ajustes y revisión completa de formularios en mobile: el navegador dejó de estar disponible al final de la sesión.

**Aceptación:** el inventario actual entra sin scroll; las pilas se pueden seleccionar; los guardados preservan los contratos; cerrar un alta conserva su borrador durante la sesión.

**Límites:** no incluye el Backlog de Notion (edición de recetas y revisión general de etiquetas de stock); sin cambios de backend, datos reales, commit, push ni publicación. No hay gate intermedio.

---

Las secciones siguientes registran la primera propuesta, sustituida visualmente por la tanda activa.

## [x] Una cocina clara desde el primer vistazo

**Resultado:** inicio visual, navegación mobile first y lenguaje visual coherente en desktop.

- [x] Leer la guía Premium Product Direction y mapear el producto actual.
- [x] Definir dirección: «tu cocina sobre la mesa», cálida, editorial y visual.
- [x] Inicio con alimentos agrupados, disponibilidad real de recetas y reposición.
- [x] Navbar superior, footer y acceso secundario al diagnóstico.
- [x] Inventario y recetas con búsqueda, filtros y acciones claras.

**Aceptación:** las tres tareas centrales son visibles; no hay disponibilidad inventada; estados de carga, vacío, error, teclado y mobile diseñados.

## [x] Cargar alimentos y recetas con menos esfuerzo

**Resultado:** formularios orientados a la tarea, con lo esencial primero y opciones accesibles por despliegue.

- [x] Alimentos: nombre, categoría, cantidad y unidad; ID sugerido y editable en detalles.
- [x] Recetas: selección visual con búsqueda, cantidades junto a cada ingrediente e instrucciones.
- [x] Preservar campos, edición, alternativas y reglas existentes.
- [x] Conservar borradores al navegar y explicar guardados parciales.

**Aceptación:** se puede cargar lo básico sin recorrer todos los campos; no se pierden los detalles ni se cambia el contrato API.

## [ ] Experiencia revisada y lista para revisión de Ángela

- [x] TypeScript, compilación local y revisión de componentes React.
- [x] Inicio desktop inspeccionado con datos reales; ajustes de legibilidad aplicados.
- [x] 12 comprobaciones deterministas de formularios, reglas y estados.
- [ ] Inspección visual mobile y recorrido de interacción en navegador; pendiente tras detención de la herramienta por verificación de URL.
- [ ] Reinspección visual tras ajustes finales.
- [x] Documentar alcance y limitaciones en `docs/REDESIGN_REVIEW.md`.

**Restricciones:** sin cambios de backend, datos de producción, seed real, commits, push ni publicación. No leer `.env` ni modificar `docs/PROJECT_CONTEXT.md`. El contexto del proyecto reserva build/lint para commit + push; usar TypeScript y ejecución local para esta entrega. La inspección visual está autorizada por el pedido actual.

**Revisión humana:** valoración subjetiva final; no es un bloqueo de implementación.
