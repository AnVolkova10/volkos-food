# Post-MVP - Volko's Food

Este documento concentra todo lo que queda explícitamente para después del MVP. La idea es evitar que el MVP se agrande por ansiedad o por ideas buenas pero prematuras.

Regla de uso:

- Si algo está acá, no se implementa en el MVP salvo decisión explícita de Ángela.
- Si aparece una idea nueva "para después", agregarla acá.
- Si algo pasa a MVP, moverlo primero a `TODO.md` (raíz) y recién después implementarlo.
- `docs/PROJECT_CONTEXT.md` solo se actualiza con estos cambios cuando Ángela lo pida explícitamente.

## Ya Decidido Para Después

### Producto Y UX

- React Router si hacen falta URLs compartibles, deep links o historial real del navegador.
- UI visual tipo inventario avanzado o game-like.
- App mobile nativa.
- Publicación en stores.
- Multi-user para amigues.
- Migración futura a una base de datos real.
- Aviso de vencimientos al entrar en la app.
- Buscador en inventario.

### Datos Y Sheets

- `ShoppingList` real como tab/flujo propio.
- `History` para historial de recetas cocinadas y consumos.
- `Rules` para reglas de repetición, límites, preferencias temporales o dietarias.
- `Settings` para configuración personal.
- No crear `ShoppingList`, `History`, `Rules` ni `Settings` en la primera planilla del MVP.
- `ensureSchema()` del MVP crea solo `Items`, `Inventory`, `ItemPrices`, `Recipes` y `RecipeItems`.
- Historial de cooking flow, si se decide que entra después del MVP.
- Guardar en `History` la receta original + los ajustes puntuales usados en una cocinada, por ejemplo si una vez se usó `0.5` morrón aunque la receta diga `1`.
- Diferenciar mejor estados de stock: si un item tiene `quantity=0`, no mostrarlo como "bajo stock"; mostrarlo como "sin stock" o "no hay stock".

### Apps Script Y Deploy

- Evaluar `clasp` si copiar/pegar `Code.gs` empieza a molestar o si el Apps Script crece a varios archivos.
- Evaluar `PropertiesService` para guardar `SPREADSHEET_ID` y otras configs fuera del código si el proyecto deja de ser tan manual.
- Mientras el MVP sea chico, seguir con flujo manual tipo Armaduki: `Code.gs` versionado en repo, copia manual a Apps Script, nueva versión de deploy y prueba por URL.
- Revisar performance de carga: entender si la lentitud viene de Apps Script, del tamaño de `Code.gs`, de hacer varias requests juntas o de cómo Google ejecuta el web app.
- Mantener preferencia por requests cortas y específicas por pantalla antes que una request gigante global, salvo que una medición muestre que conviene batch.
- Comparar contra Armaduki por qué la carga de alta/lectura se siente más rápida allá y detectar diferencias de requests, parsing, tamaño de respuesta o Apps Script.

## Backlog Concreto

- [ ] Aviso de vencimiento al entrar en la app.
- [ ] Si hay `0` de un item, mostrar "sin stock" o "no hay stock", no "bajo stock".
- [ ] Buscador en inventario.
- [ ] Auditar performance de carga y requests.
- [ ] Comparar carga de Volko's Food contra Armaduki para entender por qué Armaduki tarda menos.

### Recetas Y Disponibilidad

- Sustituciones automáticas de ingredientes.
- Sustituciones inteligentes fuera de grupos explícitos, por ejemplo proponer reemplazos aunque la receta no los haya cargado.
- Alias o sinónimos de items.
- Conversión avanzada de unidades, por ejemplo `kg` a `g`, `l` a `ml`, cucharadas a gramos.
- Reglas dietarias avanzadas.
- Nutrición avanzada, macros o calorías.
- Automatización compleja de vencimientos.

### AI

- AI chef/recomendador como experiencia principal.
- AI para cargar o normalizar recetas.
- AI OCR de tickets.
- AI para imagen/foto.
- AI para lenguaje natural sobre inventario, recetas o compras.

## Ideas A Revisar Más Adelante

Estas no están decididas como feature segura; solo quedaron identificadas como posibles mejoras si el uso real las pide.

- Definir si `healthy` vive como tag/regla de recetas.
- Definir si `diet_limit` vive en `Rules`.
- Revisar si algún día hace falta modelar origen de `prep` o sobras.
- Revisar si `container` merece algo propio; por ahora contenedores reutilizables son `tool` y descartables son `supply`.
- Descontar supplies automáticamente si Ángela empieza a llevar stock fino de `roll`, `pack`, `unit`, `sheet` o `g`.
- Mejorar random con preferencias más inteligentes después de validar el botón simple.

## No Confundir Con MVP

En el MVP:

- No hay sustituciones automáticas.
- Los grupos alternativos simples `one_of` ya pertenecen al MVP; lo post-MVP son sustituciones inteligentes no declaradas.
- No hay conversión avanzada de unidades.
- No hay AI como core.
- No hay DB real.
- No hay app nativa.
- No hay multi-user.
- No hay `ShoppingList`, `History`, `Rules` o `Settings` como tabs reales, salvo decisión futura.

## Próxima Revisión

Revisar este documento después de tener un MVP usable con:

- Sheets creadas.
- Apps Script funcionando.
- Inventario cargable.
- Recetas cargables.
- "Qué puedo cocinar" funcionando.
- "Me falta poco" funcionando.
- `cookRecipe` descontando lo mínimo acordado.
