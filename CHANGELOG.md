# Changelog

## [1.12.1] — 2027-01-01

### Fixed

- **Menú de carpetas y archivos tapado en la barra lateral**
  En Documentos, el menú `…` de la barra lateral quedaba detrás del contenido de la página y no se podían usar todas sus opciones. Ahora se muestra completo, por encima de todo.

## [1.12.0] — 2027-01-01

### Added

- **Bases de datos**
  Tablas para cualquier cosa dentro de Documentos: proveedores, comparaciones, datos importantes… Son independientes de las tareas.
  - **Columnas:** texto, número (también dinero o porcentaje), selección, selección múltiple, fecha, casilla, persona, enlace, tarea (con su estado siempre al día) y archivo. Se renombran, cambian de tipo, ordenan, ocultan y ensanchan desde su cabecera. Si un cambio de tipo fuera a perder datos, Kora avisa antes.
  - **Editar como en una hoja de cálculo:** flechas, Tab, Enter, escribir directamente sobre la celda, seleccionar rangos, copiar y pegar desde y hacia Excel o Google Sheets, y deshacer o rehacer.
  - **Vistas:** cada una guarda sus filtros, orden, agrupación y columnas visibles. Debajo de cada columna se puede mostrar una suma, un promedio u otro cálculo.
  - **CSV:** importar (adivina el tipo de cada columna), agregar filas a una base de datos existente y exportar la vista.
  - Se guardan en archivos JSON legibles (`.tabla.json`), con una fila por línea.
- **Pizarras**
  Dibujos, diagramas, notas e imágenes con [Excalidraw](https://github.com/excalidraw/excalidraw) (MIT), en archivos `.excalidraw` que también se abren en excalidraw.com. Funcionan sin conexión.
- **Enlazar tareas y archivos en cualquier parte**
  Al escribir `[[` en una tarea, una nota, un comentario, un documento o una celda de texto se puede enlazar una tarea, un documento, una pizarra o una base de datos. En las pizarras, el botón "Enlazar tarea o archivo" enlaza la forma seleccionada o agrega una tarjeta. "Mencionado en" dice desde dónde se enlaza cada tarea y cada archivo.
- **Carpetas dentro de carpetas**
  Las carpetas de Documentos pueden contener otras. Se navegan desde la barra lateral, que ahora es un árbol con carpetas y archivos, o desde la vista de Documentos, y se mueven arrastrándolas.

### Changed

- El proyecto de ejemplo incluye bases de datos, una pizarra, carpetas anidadas y enlaces entre tareas y archivos.

### Fixed

- **Documentos en carpetas ausentes de la copia de seguridad**
  El ZIP de la copia de seguridad omitía, sin avisar, los documentos guardados dentro de carpetas. Conviene descargar una copia nueva.
- Renombrar o eliminar una carpeta ya no borra los archivos que hubiera en ella sin estar en el catálogo de Kora.

Las bases de datos y las pizarras las edita una persona a la vez; las demás ven los cambios al guardarse. En los proyectos compartidos, todo el equipo debería actualizar: las versiones anteriores no reconocen estos archivos. No hay que actualizar el backend de Cloudflare.

## [1.11.0] — 2026-12-30

### Added

- **Responsables y revisores**
  Una tarea puede tener, además de sus responsables, personas que la revisan. El estado decide a quién le toca: al ponerla en revisión pasa a sus revisores; si la devuelven a otro estado, vuelve a sus responsables, y al terminarla cuenta como hecha por los responsables. Nadie se reasigna: los dos grupos se conservan en la tarea.
  - **Elegir revisores:** en el panel de la tarea, junto al equipo responsable, o con el botón (+) de las vistas de lista, Kanban y tabla. Los revisores aparecen junto a un ojo, y el grupo al que no le toca se ve atenuado.
  - **Estados de revisión:** en los ajustes de la lista, cualquier estado que no sea de terminación se puede marcar como "Revisión". El estado "Revisión" que Kora crea en cada lista ya lo es, también en las listas que ya existían.
  - **Carga del equipo:** una tarea en revisión aparece en la torre de sus revisores, con su propio color y un ojo.
  - **Actividad:** indica cuándo se envió una tarea a revisión, cuándo se devolvió y cuándo terminó la revisión.

  Las tareas sin revisores funcionan igual que antes. Cualquier miembro puede cambiar el estado, y basta con que lo haga uno de los revisores. No hay que actualizar el backend de Cloudflare.

## [1.10.0] — 2026-12-29

### Added

- **Carga del equipo**
  Nueva vista (en la barra lateral, bajo "Inicio", y en `#/equipo`) que muestra de un vistazo quién tiene qué. Cada persona aparece con su avatar y, encima, una torre de cajas: cada caja es una tarea. Las hechas son sólidas y forman la base; las pendientes van encima, vacías, y se van rellenando a medida que se completan sus subtareas.
  - **Navegar:** al hacer clic en una caja se abre la tarea en la columna derecha, sin salir de la gráfica. Al hacer clic en una persona se ve debajo su lista de tareas con nombre, de cinco en cinco, con la "Siguiente" destacada: primero lo que vence pronto o ya venció, luego lo que está en curso y después por prioridad; lo que espera a otra tarea va al final. Desde esa lista se puede marcar una tarea como hecha, y su caja cae en la torre con una pequeña animación (que respeta la opción de reducir movimiento del sistema).
  - **Tareas compartidas:** aparecen en la torre de cada responsable, con una franja del color de las otras personas. Al pasar el mouse, la tarea se ilumina en todas las torres y una línea las une. "Comparte con" resalta lo que dos personas tienen en común. En los totales del equipo, cada tarea compartida cuenta una sola vez.
  - **Cifras:** avance, hechas, pendientes y compartidas del equipo, y el porcentaje de cada persona. Se pueden ocultar.
  - **Filtros:** periodo de las tareas hechas (hoy, 7, 30 o 90 días, o desde el inicio), hechas o pendientes, persona, lista, prioridad y compartidas o individuales.
  - **Ajustar gráfica:** ver solo las 3 o las 10 siguientes tareas de cada persona, color de las cajas por estado, prioridad o lista, tamaño según el esfuerzo, orden de las personas y tareas sin asignar. Se recuerda en cada navegador.

  Funciona en carpetas locales, Firebase y Cloudflare sin actualizar nada: no guarda datos nuevos. La fecha en que se completó una tarea se toma de su último cambio de estado en la actividad.

## [1.9.0] — 2026-12-22

### Added

- **Blobatares como avatar**
  Cada usuario puede elegir entre su inicial (como hasta ahora) o un blobatar: un personaje generado en el propio navegador con la librería [blobatar](https://blobatar.dev) (MIT), sin pedir nada a ningún servidor, así que funciona igual en carpetas locales, sin conexión y en la nube. En **Proyecto → Usuarios del proyecto → Editar** se elige la forma (10), la expresión (14) y el tono (6); "Otra variante" cambia ojos y proporciones y "Sorpréndeme" lo elige todo al azar. El color del blobatar sigue al color del usuario. Cada usuario edita el suyo y un superadministrador puede editar el de cualquiera. El avatar se ve en la barra lateral, los responsables, los comentarios, las notas, la actividad, las menciones y quién está editando un documento. El blobatar ocupa todo el hueco del avatar, sin fondo ni borde, y no se solapa con los avatares vecinos.

### Changed

- **Menos registros en el backend de Cloudflare**
  El backend guarda solo el 10 % de sus registros de actividad (logs), suficiente para diagnosticar problemas sin llenar la cuota de Cloudflare.

### Security

- **El backend de Cloudflare comprueba quién cambia los usuarios**
  Hasta ahora, en los proyectos de Cloudflare cualquier persona con acceso podía reescribir la lista de usuarios (el perfil de otro, o hacerse superadministrador), y todos recibían los hashes de las contraseñas. Con el backend actualizado, iniciar sesión crea una sesión en el backend y este solo deja que cada usuario cambie su propio perfil; dar o quitar el rol de superadministrador, borrar usuarios y editar perfiles ajenos queda para los superadministradores. La contraseña la comprueba ahora el backend, y los hashes de las contraseñas solo se entregan a los superadministradores.

  Requiere actualizar `cloudflare-backend` (por ejemplo con "Sync fork"). Tras actualizarlo, cada persona tendrá que iniciar sesión una vez más en los proyectos de Cloudflare. Con un backend anterior, Kora sigue funcionando como antes. En carpetas locales y en Firebase estas reglas solo se aplican en la interfaz, como hasta ahora.

## [1.8.0] — 2026-11-24

### Changed

- **Muchas menos peticiones en los proyectos de Cloudflare**
  Un proyecto abierto ya no gasta la cuota gratuita de peticiones del Worker (100 000 al día). Antes, cada sincronización leía los archivos uno por uno (unas 70 peticiones en un proyecto mediano) y ocurría cada 30 segundos en cada pestaña abierta, y además en todos los demás cada vez que alguien renovaba el bloqueo de la tarea o del documento que tenía abierto. Ahora:
  - Al abrir el proyecto y al sincronizar, todo se lee con una sola petición.
  - Cada aviso de cambio dice qué archivos cambiaron, y cada persona relee solo esa parte (por ejemplo, si alguien renueva un bloqueo, solo se releen los bloqueos). Los cambios que llegan seguidos se agrupan en una sola sincronización.
  - Mientras la conexión en tiempo real está abierta no hay sincronizaciones periódicas. Si se corta, se sincroniza cada 5 minutos y solo con la pestaña visible; al reconectar se relee todo.
  - Los bloqueos se renuevan con menos frecuencia: el de una tarea cada 20 segundos (dura 45 si no se renueva) y el de un documento cada 30 segundos.

  El ahorro principal requiere actualizar el backend: actualiza tu copia de `cloudflare-backend` (por ejemplo con "Sync fork") para que se despliegue de nuevo. Con un backend anterior, Kora sigue funcionando como antes, solo que sin agrupar las lecturas.

- **Crear tareas más claro**
  El campo del título y el botón "Crear" forman ahora una sola barra. Si se pulsa "Crear" sin escribir nada, se abre el formulario de creación en lugar de no hacer nada. Con un título escrito, la tarea se sigue creando al instante (también con Enter). El formulario explica que sirve para una tarea o para varias, una por línea.

### Fixed

- **Copiar el texto de las notas de una tarea**
  El texto de las notas de una tarea ya se puede seleccionar y copiar, también en el panel de notas del móvil.

## [1.7.0] — 2026-11-23

### Added

- **Editar tablas directamente en la tabla**
  Las tablas de los documentos ya no se editan en un cuadro de código aparte: se hace clic en una celda y se escribe ahí mismo. Tab y Mayús+Tab pasan a la celda siguiente o anterior (Tab en la última celda agrega una fila), Enter baja a la celda de abajo, las flechas arriba y abajo cambian de fila y Escape termina la edición. Al editar una celda aparece una barra con herramientas para insertar filas arriba o abajo, subir, bajar o eliminar la fila, insertar columnas a la izquierda o a la derecha, moverlas, alinearlas (izquierda, centro o derecha) o eliminarlas; sin celda activa, al pasar el mouse se pueden agregar filas y columnas al final, y "+ Nueva fila" bajo la tabla. Las celdas muestran negrita, cursiva, tachado, código y enlaces, y al editarlas se ve su Markdown. La tabla se sigue guardando como tabla Markdown (ahora con las columnas alineadas) y el código fuente sigue disponible con el botón de código.

- **Comentarios en los documentos**
  Al seleccionar un fragmento del texto, la barra flotante tiene un botón "Comentar" (también en los documentos de solo lectura). Los comentarios se muestran en una columna a la derecha del documento, que se abre con el botón de comentarios del encabezado (con el número de comentarios abiertos) y se abre sola en pantallas grandes si el documento tiene comentarios. El texto comentado queda resaltado: al hacer clic en él se activa su comentario, y al hacer clic en un comentario el documento se desplaza hasta su texto. Los comentarios se pueden responder, resolver y reabrir (los resueltos quedan en "Resueltos" y dejan de resaltarse), editar y eliminar (cada quien los suyos; el superadmin, cualquiera) y pueden mencionar a otras personas con @. El resaltado sigue al texto cuando el documento cambia, también con la edición en tiempo real; si el texto comentado se borra, el comentario se conserva con un aviso. Los comentarios no tocan el archivo Markdown: se guardan aparte, un archivo por hilo en `/comments/{documento}/`, funcionan en carpetas locales, Firebase y Cloudflare, se incluyen en el respaldo ZIP y se borran junto con el documento al vaciarlo de la papelera.

- **Referencias a documentos en las tareas**
  En la descripción y en las notas de una tarea, escribir `[[` abre una lista de documentos para enlazar uno. El enlace se guarda como un enlace Markdown normal a la ruta del documento y se muestra como una etiqueta con su título actual (y su emoji, si lo tiene); si el documento se elimina, la etiqueta aparece tachada. Al hacer clic, el documento se abre en el área principal y la tarea sigue abierta en la columna derecha.

- **Menciones en las notas de las tareas**
  En las notas, escribir `@` abre la lista de personas del proyecto (busca por usuario o por nombre). La mención se muestra con el nombre de la persona, resaltada en amarillo para quien es mencionado, y las notas sin leer que te mencionan muestran "Te mencionó".

### Changed

- **Apagar el autoguardado bloquea el documento para los demás**
  En los proyectos en la nube, apagar el autoguardado (en el menú del documento) saca el documento de la edición en tiempo real y lo bloquea para que solo esa persona lo edite; mientras tanto el modo código también se puede editar y los cambios se guardan con Guardar (Ctrl+S). Arriba del documento queda un aviso permanente de que nadie más puede editarlo en tiempo real mientras el autoguardado esté apagado, con un botón para volver a activarlo. Los demás lo ven en solo lectura, con un aviso de quién lo está editando, y siguen sus cambios a medida que los guarda; al reactivar el autoguardado o cerrar el documento, todos vuelven a la edición en tiempo real. No se puede apagar mientras otra persona está editando el documento. Cada documento empieza con el autoguardado activo. En los proyectos locales el autoguardado sigue siendo una preferencia del navegador.

- **El documento sigue abierto al abrir una tarea**
  Abrir una tarea (por ejemplo desde la búsqueda) ya no cierra el documento que se estaba viendo: la tarea se abre en la columna derecha junto a él.

### Fixed

- **Archivos con emojis en el nombre en los proyectos en la nube**
  Al listar una carpeta, los proyectos de Firebase y Cloudflare omitían los archivos cuyo nombre lleva emojis (por ejemplo, el documento "👋 Bienvenida", que se guarda como `👋-bienvenida.md`). Para Cloudflare, el arreglo está en el backend: actualiza tu copia de `cloudflare-backend` para que se despliegue de nuevo.

- **Personas que seguían apareciendo en un documento tras cerrarlo**
  En los proyectos de Cloudflare, quien cerraba un documento podía seguir apareciendo unos segundos como si lo estuviera editando.

- **Notas de tareas que se perdían**
  Si se escribía una nota justo después de cambiar la descripción, el estado u otro campo de la tarea, una de las dos entradas del historial podía perderse (también del archivo), porque ambas se guardaban a la vez sobre la misma versión. Ahora los cambios del historial se guardan uno tras otro.

- **Cambios propios que se deshacían un momento con la sincronización**
  En los proyectos en la nube, una sincronización que estaba leyendo los archivos mientras se guardaba un cambio podía mostrar por un momento los datos anteriores (una nota recién enviada, una tarea editada) hasta la siguiente sincronización. Ahora conserva lo que se acaba de guardar.

## [1.6.0] — 2026-11-23

### Added

- **Proyectos en la nube con Cloudflare**
  Nueva opción "Nube con Cloudflare" en Nuevo proyecto. Un botón "Desplegar en Cloudflare" instala el backend de Kora (carpeta `cloudflare-backend/`: un Worker y un Durable Object con SQLite) en la cuenta gratuita de Cloudflare de quien lo pulsa, sin terminal ni código. Durante el despliegue se elige una contraseña de administración (`ADMIN_TOKEN`); luego basta con pegar en Kora la dirección del Worker y esa contraseña. Funciona igual desde la versión en la nube de Kora que desde `localhost`, y los datos viven solo en la cuenta del equipo. Incluye todo lo que ya tenían los proyectos de Firebase: sincronización en tiempo real (por WebSocket), edición colaborativa de documentos con cursores y presencia, y quién edita cada documento. Los archivos pueden pesar hasta unos 5 MB (en Firebase, 1 MB). En "Opciones avanzadas" se puede usar un mismo backend para varios proyectos independientes ("espacios").

- **Invitaciones al equipo con enlace o código**
  En el inicio de un proyecto de Cloudflare, la tarjeta "Acceso al proyecto en la nube" muestra el backend y, a quien lo administra, permite crear una invitación por persona (miembro o administrador). La invitación se comparte como enlace (abre Kora en la misma dirección y une al proyecto con un clic) o como código (para quien use Kora en otra dirección: se pega en "Nube con Cloudflare → Tengo una invitación"). Al abrir el enlace, Kora pide confirmación, quita el token de la barra de direcciones y agrega el proyecto; si ya estaba, solo actualiza el acceso. Las invitaciones activas se listan y se pueden revocar: quien la tenía pierde el acceso al momento y Kora se lo avisa y lo devuelve a la lista de proyectos.

- **Rutas en la URL para cada vista**
  Las listas, tareas, documentos, carpetas de documentos, el explorador de medios, la papelera y "Acerca de" tienen su propia dirección (`#/listas/{id}`, `#/documentos/{id}`, `#/documentos/carpeta/{carpeta}`, `#/medios`, `#/papelera`, `#/acerca`). Una tarea abierta se añade como `?tarea=TSK-001` sobre la vista en la que está, y `#/tareas/TSK-001` abre la tarea sobre su lista. Las direcciones se pueden compartir y guardar en favoritos, se conservan al recargar la página (también después de iniciar sesión) y los botones Atrás y Adelante del navegador recorren la navegación, incluido el cambio entre tareas. Si una dirección apunta a algo que ya no existe, se muestra la vista más cercana. Las rutas van en el hash de la URL para que funcionen también con el servidor local del paquete distribuible.

### Changed

- **El detalle de la tarea se abre en una columna a la derecha**
  La tarea ya no tapa la pantalla: se abre en un panel a la derecha de la lista (o de la vista abierta), así que se puede pasar de una tarea a otra con un clic sin cerrarla. La tarea abierta se resalta en las vistas Lista, Kanban y Tabla, y se puede arrastrar a otra lista aunque esté abierta. El panel se ensancha o estrecha arrastrando su borde izquierdo (doble clic para volver al ancho automático) y el ancho se recuerda en el navegador. Su contenido se adapta a su ancho: con espacio suficiente, las notas y la actividad van en una columna propia; si no, en la hoja inferior. En pantallas medianas (de 1024 a 1439 px), mientras hay una tarea abierta la barra lateral se colapsa en una franja con el menú y la búsqueda, y se abre por encima del contenido. En el móvil la tarea sigue ocupando toda la pantalla. Escape cierra la tarea.

- **Filas de tareas según el espacio disponible**
  En la vista Lista, cada tarea pasa a mostrarse en dos líneas cuando la lista es estrecha (por ejemplo, junto al panel de la tarea), en lugar de recortar el título.

- **Carga más rápida de los proyectos en la nube**
  Las listas y tareas se leen en paralelo al abrir un proyecto y en cada sincronización. Un aviso de cambio que llega mientras otra sincronización está en curso ya no se pierde: se vuelve a sincronizar al terminar.

### Fixed

- **Proyecto cargado dos veces al abrir Kora en desarrollo**
  La inicialización de la app se ejecuta una sola vez aunque React la invoque dos veces en modo desarrollo. Así no se duplican las peticiones y una segunda carga ya no deshace la vista restaurada desde la URL.

## [1.5.1] — 2026-10-08

### Added

- **Mover tareas a otra lista**
  Una tarea se puede llevar a otra lista de dos formas: arrastrándola desde las vistas Lista o Kanban hasta la lista en la barra lateral (que se resalta al pasar por encima), o desde el detalle de la tarea, donde el nombre de la lista en el encabezado es ahora un desplegable con todas las listas. La tarea conserva su estado si la lista de destino tiene uno con el mismo nombre; si no, pasa al primer estado de esa lista. Queda al final de su estado y el cambio se anota en la actividad de la tarea.

### Changed

- **Emoji en el título de la lista**
  Si el nombre de una lista empieza por un emoji, el título de la lista muestra ese emoji en lugar del círculo de color, igual que en la barra lateral.

## [1.5.0] — 2026-10-06

### Added

- **Emojis como icono en la lista de documentos**
  En la vista de lista de Documentos, si el título de un documento empieza por un emoji, ese emoji reemplaza el icono de documento y no se repite en el nombre: "🔧 Herramientas" se muestra como "Herramientas" con el icono 🔧. La vista de cuadrícula no cambia y el título guardado tampoco.

- **Emojis como icono en las listas de tareas**
  En la barra lateral, una lista cuyo nombre empieza por un emoji muestra ese emoji en lugar del círculo de color, y el resto del nombre a su lado.

- **Nuevo proyecto de ejemplo**
  "Con Datos de Ejemplo" crea ahora un proyecto completo que recorre todas las funciones de Kora: el lanzamiento de "Origen", una app de suscripción de café. Incluye un equipo de tres personas (con contraseña `kora1234` para entrar como cada una) con notas sin leer en varias listas; cuatro listas con estados propios, iconos de emoji y orden manual; catorce tareas con todas las prioridades y niveles de esfuerzo, subtareas, dependencias, etiquetas, fechas vencidas, de hoy y futuras, y notas con imágenes adjuntas; ocho documentos en la raíz y en las carpetas "Diseño" y "Reuniones" con diagramas Mermaid (flujo, Gantt y secuencia), tablas, listas de tareas, código, enlaces e imágenes; imágenes en la galería de medios, y una tarea y un documento en la papelera para restaurar. Un documento de bienvenida propone un recorrido por todo.

### Changed

- **Colores en el nivel de esfuerzo**
  Las barras del medidor de esfuerzo toman el color de su nivel: verde para Fácil, verde lima para Casual, amarillo para Moderado, naranja para Difícil y rojo para Épico.

- **Vincular un proyecto desde la barra lateral**
  "Vincular Nuevo Proyecto" en el desplegable "Administrar Proyectos" abre el mismo paso del inicio para elegir entre una carpeta del computador y un proyecto en la nube, en lugar de pedir solo una carpeta local.

## [1.4.0] — 2026-10-05

### Added

- **Edición colaborativa en tiempo real en proyectos en la nube**
  En los proyectos de Firebase, varias personas pueden editar el mismo documento a la vez, como en Google Docs: los cambios de cada una aparecen en el documento de las demás mientras escriben y se combinan sin conflictos (con Yjs). Se ve el cursor de texto de cada persona con una etiqueta con su nombre y su color, y también lo que tiene seleccionado. En el encabezado del documento aparecen los avatares de quienes lo están editando. Ya no hace falta esperar a que otro termine: el documento solo pasa a solo lectura si lo tiene abierto alguien con una versión anterior de Kora. Deshacer (Ctrl+Z) deshace solo los cambios propios.
  No requiere servidor ni cambiar las reglas de seguridad: la colaboración viaja por la misma colección de Firestore del proyecto. El archivo Markdown de /docs sigue siendo la copia guardada: quien escribe lo guarda a los pocos segundos y, si el archivo quedara atrás, otro de los editores lo guarda. Si el archivo cambia fuera de una sesión colaborativa, la siguiente sesión parte de su contenido. Los proyectos locales siguen funcionando con el bloqueo de siempre.

- **Quién está editando cada documento**
  En la vista de Documentos, cada documento muestra los avatares de las personas que lo tienen abierto en ese momento (con sus nombres al pasar el mouse), tanto en proyectos en la nube como locales.

- **Vista de lista en Documentos**
  Junto al orden de los documentos hay un selector para alternar entre la cuadrícula de tarjetas y una lista compacta con el título, cuándo se editó y quién lo editó. La lista conserva el menú contextual, el arrastre a carpetas o a la papelera y el orden manual (arrastrando arriba o abajo de otro documento). La elección se recuerda en el navegador.

- **Ordenar tareas arrastrando**
  En las vistas Lista y Kanban las tareas se arrastran entre las demás para ordenarlas; una barra indica dónde quedará. Al soltarla en otro estado, la tarea cambia de estado y queda en esa posición. El orden se guarda en el archivo de cada tarea, por lo que se comparte con el equipo; las tareas nuevas aparecen al final.

- **Nivel de esfuerzo en tareas**
  Campo opcional en la ficha de la tarea con cinco niveles: Fácil, Casual, Moderado, Difícil y Épico. Se muestra como un medidor de cinco barras de altura creciente que se llenan de izquierda a derecha según el esfuerzo (Fácil llena la más baja; Épico, todas), en las vistas Lista y Kanban; se puede cambiar desde una nueva columna en la vista Tabla y su cambio queda en el historial de la tarea.

- **Ordenar las listas de tareas**
  Las listas de la barra lateral se arrastran arriba o abajo de las demás para ordenarlas; una barra indica dónde quedará. El orden se guarda en el archivo de cada lista, por lo que se comparte con el equipo; las listas nuevas aparecen al final.

### Changed

- **Autoguardado en documentos colaborativos**
  Mientras un documento se edita en tiempo real, el autoguardado siempre está activo y el modo código es de solo lectura (para editar se vuelve al modo bloques).

- **Lecturas más ligeras en proyectos en la nube**
  Al listar archivos de una carpeta, Kora ya solo descarga los de esa carpeta en lugar de todos los del proyecto.

## [1.3.1] — 2026-10-05

### Added

- **Tarjeta flotante para los enlaces de los documentos**
  Los enlaces de un documento ya se pueden abrir sin estorbar la edición, como en Notion. Al hacer clic en un enlace solo se coloca el cursor, así que se puede seguir escribiendo o seleccionando su texto. Cuando el cursor está dentro del enlace, o el mouse se detiene sobre él, aparece una tarjeta flotante debajo con la dirección (clic para abrirla en una pestaña nueva), un botón para copiarla, "Editar" para cambiarla y otro para quitar el enlace. Ctrl+clic (Cmd+clic en Mac) abre el enlace directamente, Escape oculta la tarjeta y las direcciones escritas sin protocolo (por ejemplo `lorspi.com`) se abren como `https://`. En un documento de solo lectura, un clic abre el enlace y la tarjeta solo muestra abrir y copiar.

- **Orden de los documentos**
  Junto a "Mis documentos" (o "Documentos en esta carpeta") hay un desplegable, igual al de Nori, para ordenar los documentos por última edición, alfabéticamente por título o en orden manual. La elección se recuerda en el navegador.

- **Orden manual arrastrando documentos**
  Los documentos se arrastran entre los demás para ordenarlos; una barra indica a qué lado de la tarjeta quedará. Al reordenar con otro orden activo, la vista pasa a orden manual partiendo del orden que se ve en pantalla. El orden se guarda en `/docs/info.json`, por lo que se comparte con el equipo. Los documentos nuevos, importados o recién movidos a una carpeta aparecen primero.

- **Arrastrar documentos a la papelera**
  Un documento arrastrado sobre "Papelera" en la barra lateral se mueve a la papelera, con el resaltado en rojo de la zona de destino.

## [1.3.0] — 2026-10-02

### Added

- **Vista de Documentos con cuadrícula de carpetas y documentos**
  Nueva sección "Documentos" en el área principal, con el mismo diseño del inicio de Nori. Las carpetas se muestran arriba, como tarjetas con icono de carpeta cerrada (y abierta mientras se arrastra un documento sobre ellas) y su número de documentos. Debajo aparecen los documentos en una cuadrícula de tarjetas, ordenados del más reciente al más antiguo, cada una con una vista previa de las primeras líneas del documento dibujada como una página, su título, cuándo se editó y quién lo editó. Al abrir una carpeta, el encabezado muestra la ruta "Documentos › carpeta" y el nombre de la carpeta se puede renombrar ahí mismo. Se conserva la mecánica original de subcarpetas: cada carpeta es una subcarpeta de `/docs` y solo existen en la raíz.

- **Acciones sobre carpetas y documentos**
  El botón "Crear" ofrece "Documento en blanco", "Importar Markdown" y, en la raíz, "Carpeta"; los documentos nuevos o importados se guardan en la carpeta abierta. El botón "Escanear documentos" sigue detectando archivos `.md` agregados desde fuera de Kora. Las tarjetas de documento tienen menú contextual (clic derecho o botón "Más opciones") con Abrir, Descargar Markdown, Renombrar, Duplicar, Sacar de la carpeta y Borrar (a la papelera); las de carpeta, con Abrir, Renombrar y Eliminar carpeta (sus documentos pasan a la raíz).

- **Arrastrar y soltar documentos**
  Los documentos se arrastran sobre una carpeta, sobre "Documentos" en la barra lateral o sobre la ruta del encabezado para moverlos, con resaltado de la zona de destino. También se pueden arrastrar uno o varios archivos `.md` del equipo a la ventana para importarlos en la carpeta abierta.

- **Ruta del documento en el editor**
  Sobre el título del documento se muestra "Documentos › carpeta" para volver a la vista de documentos o a la carpeta del documento.

- **Tooltips con el estilo de Nori**
  Los textos de ayuda de los botones ya no usan el tooltip nativo del navegador: aparecen con el estilo de Nori (fondo oscuro, aparición suave tras una breve espera e inmediata al pasar entre botones vecinos), se colocan debajo del elemento o encima si no hay espacio y pueden mostrar atajos de teclado como teclas (por ejemplo, la búsqueda global con Ctrl+K).

### Changed

- **Barra lateral: solo carpetas en Documentos**
  La barra lateral ya no lista los documentos. En su lugar muestra "Documentos" con el número total de documentos y, debajo, sus carpetas con el icono de carpeta abierta para la carpeta activa y cerrada para el resto, el conteo de documentos y los botones de renombrar y eliminar al pasar el mouse; también tienen menú contextual y reciben documentos arrastrados. La carpeta del documento abierto se mantiene resaltada.

- **Estado activo de "Acerca de Kora"**
  El botón "Acerca de Kora" de la barra lateral se muestra activo mientras esa pantalla está abierta, igual que en Nori.

- **Orden del changelog**
  Las versiones del changelog se muestran de la más reciente a la más antigua.

### Fixed

- **Renombrar o crear una carpeta con el nombre de otra existente**
  Ahora se avisa del conflicto en lugar de mezclar el contenido de ambas carpetas, y renombrar una carpeta vacía ya no la hace desaparecer.

## [1.2.1] — 2026-09-28
### Added

- **Autoguardado en documentos**
  Los documentos se guardan automáticamente 1,5 s después de la última edición. La opción está activa por defecto y se puede desactivar desde el menú del documento (interruptor "Autoguardado"); la preferencia se recuerda por navegador. Con el autoguardado activo se oculta el botón "Guardar" y en su lugar se muestra el estado "Guardando…" o "Guardado hace X" (con la fecha exacta al pasar el mouse). Al salir de un documento con cambios pendientes se guarda sin preguntar; el modal de cambios sin guardar solo aparece si el guardado falla.

- **Creación de múltiples tareas a la vez**
  Al pegar varias líneas en el campo "Crear tarea" se abre el nuevo diálogo "Crear tareas" con una tarea por línea, editable antes de confirmar y con selección de estado y prioridad. El diálogo también se abre desde el nuevo botón "Varias" y desde "Crear tarea" en cada columna del Kanban (con el estado de la columna preseleccionado). Se eliminan automáticamente viñetas, numeraciones, casillas (`- [ ]`) y líneas vacías. Se agregó `createTasks()` al store, que escribe un archivo por tarea pero actualiza el registro de actividad una sola vez.

- **Asignación rápida de responsables en Lista, Kanban y Tabla**
  Junto a los avatares de cada tarea aparece al pasar el mouse un botón (+) (siempre visible en pantallas táctiles) que abre la lista del equipo para marcar o desmarcar responsables. Cada cambio se guarda al instante, el menú se abre hacia arriba si no hay espacio debajo e incluye buscador cuando el equipo tiene más de 6 personas. No se muestra si otro usuario está editando la tarea.

- **Reordenar estados del flujo de trabajo arrastrando**
  En la configuración de una lista, cada estado tiene un asa de arrastre para reordenarlo con el mouse o en pantallas táctiles, y también con las flechas ↑ / ↓ del teclado sobre el asa. El nuevo orden se aplica al guardar la configuración y se refleja en las vistas Lista y Kanban. Se agregó una nota indicando que las tareas nuevas se crean en el primer estado.

### Changed

- **Bloqueo de documentos: el primero en abrir conserva la edición**
  Los bloqueos de documentos ahora viven en un archivo por documento (`/activity/doc-locks/<id>.json`) en lugar de compartir `locks.json` con las tareas, que se reescribía completo en cada bloqueo de tarea y en la limpieza periódica, borrando bloqueos ajenos. La vigencia de un bloqueo se mide con el reloj local de cada cliente (según cuándo se vio cambiar su latido), eliminando falsos vencimientos por diferencias de reloj entre equipos. Si otra sesión sobrescribe un bloqueo vigente sin haberlo visto, la primera lo recupera y la segunda queda en solo lectura. El bloqueo dura 2 minutos, se renueva cada 15 s y al volver a la pestaña, y se libera al salir del documento o cerrar la pestaña. Mientras está en solo lectura, el documento se actualiza cuando quien edita guarda, y al liberarse se recarga la última versión antes de permitir editar.

- **Menú "/" se abre hacia arriba cerca del final de la pantalla**
  Cuando no hay espacio suficiente debajo del cursor, el menú de bloques se muestra por encima.

- **Pie de tarjetas Kanban siempre visible**
  El pie de cada tarjeta (subtareas, fecha y responsables) se muestra siempre para alojar el botón de asignación rápida.

### Fixed

- **Modal "Cambios sin guardar" sin haber hecho cambios**
  El editor emitía un evento de actualización al montarse (`setEditable`), y la conversión Markdown ↔ editor no siempre es idéntica byte a byte, lo que marcaba el documento como modificado. Ahora solo cuentan las transacciones que cambian el contenido y se compara contra la serialización del propio editor además del archivo original. El título se compara contra el valor cargado o guardado (ignorando espacios al final), en lugar del título en vivo de los metadatos.

- **Modal de guardado para usuarios en solo lectura**
  Mientras otro usuario edita el documento no se registran cambios, por lo que ya no aparece el aviso de cambios sin guardar ni se ejecuta el autoguardado.

- **Modo solo lectura intermitente**
  El documento dejaba de estar en solo lectura mientras otro usuario seguía editándolo (bloqueos borrados por escrituras concurrentes, relojes desfasados y latidos ralentizados en pestañas en segundo plano). Además, la limpieza periódica ya no reescribe `locks.json`, lo que también evita que se pierdan bloqueos de tareas.

## [1.2.0] — 2026-09-24

### Added

- **Nuevo editor de documentos basado en TipTap**
  Se reemplazó por completo el editor de bloques anterior por un editor WYSIWYG construido sobre TipTap (núcleo de código abierto, licencia MIT). El editor mantiene intacto el contrato de almacenamiento en disco: los documentos se siguen guardando como Markdown legible, y la conversión Markdown ↔ editor es de ida y vuelta byte a byte para no alterar archivos existentes ni la vista previa de solo lectura. Se conservaron todas las funciones alrededor del editor: guardado, bloqueo colaborativo del documento, aviso de cambios sin guardar al salir, adjuntos (imágenes y video desde archivo o biblioteca de medios), renombrado del archivo y el modo código con Markdown crudo.

- **Controles por bloque (mover, convertir, duplicar, borrar)**
  Cada bloque muestra al pasar el mouse un botón `+` para insertar un bloque debajo y un asa de arrastre para reordenar. Al hacer clic en el asa se abre un menú contextual para borrar, duplicar o convertir el tipo de bloque (texto, encabezados, listas, lista de tareas, cita y código).

- **Barra flotante de formato y menú de comandos con "/"**
  Al seleccionar texto aparece una barra flotante con negrita, cursiva, subrayado, tachado, código y enlaces. Escribir `/` abre un menú para insertar bloques (encabezados, listas, cita, código, divisor, diagrama Mermaid y tabla).

- **Diagramas Mermaid y tablas con edición de código**
  Los diagramas Mermaid se renderizan en vivo y reaccionan al tema claro/oscuro; los bloques de Mermaid y de tabla conservan un editor de código fuente colapsable. Ambos preservan su fuente Markdown original sin reformatearla.

### Changed

- **Placeholder por bloque que sigue al cursor**
  El texto guía ("Escribe '/' para insertar un bloque…") ahora aparece solo en el bloque activo y desaparece al perder el foco, en lugar de mostrarse en todas las líneas vacías.

- **Normalización de saltos de línea al abrir documentos**
  Al cargar un documento, los finales de línea CRLF/CR se normalizan a LF. Es un cambio de una sola vez al volver a guardar y mantiene estable el indicador de cambios sin guardar.

## [1.1.1] — 2026-09-24

### Added

- **Importar respaldo ZIP en proyectos locales y en la nube**
  Ahora se puede restaurar un proyecto desde un respaldo. En "Datos del Proyecto", junto a "Respaldar como ZIP", se agregó el botón "Importar respaldo" (disponible para superadministradores), que carga el archivo `.zip` de un respaldo y reemplaza el proyecto actual. Antes de importar, un diálogo de confirmación advierte que la acción reemplazará las listas, tareas, documentos y configuración existentes y no se puede deshacer. La importación funciona igual en carpeta local y en la nube gracias al método `importBackupZip`, que escribe el contenido a través del adaptador de almacenamiento compartido, preserva el identificador del proyecto actual y recarga el estado en memoria. El respaldo ZIP ahora también incluye `trash/items.json` para que la papelera se conserve en un ciclo de exportar e importar.

### Changed

- **Iconografía migrada a Phosphor Icons (peso duotone)**
  Toda la aplicación pasó de `lucide-react` a `@phosphor-icons/react` con el peso duotone aplicado de forma global mediante un `IconContext.Provider`. Los iconos mantienen su tamaño y ubicación originales; solo cambia el estilo visual a duotone.

- **Onboarding de "Proyecto en la nube" con instrucciones plegables**
  Las instrucciones paso a paso para crear y configurar el proyecto de Firebase (incluida la plantilla de reglas de seguridad) ahora viven dentro de un acordeón colapsable, cerrado por defecto. Así, quien ya tiene su proyecto creado y configurado solo debe pegar el objeto de configuración, mientras que quien lo hace por primera vez puede desplegar la guía completa.

- **Renombrado "Equipo en la Nube" a "Proyecto en la nube"**
  Se unificó la nomenclatura en toda la interfaz (navegador de proyectos, header y panel del sidebar, dashboard y diálogo de vinculación de Firebase) para mantener consistencia con "Carpeta local", el otro tipo de proyecto.

### Fixed

- **Error del service worker al cachear peticiones de extensiones del navegador**
  Al recargar con el service worker activo, las extensiones del navegador disparaban peticiones con esquema `chrome-extension://` que la Cache API no puede almacenar, provocando el error `Failed to execute 'put' on 'Cache': Request scheme 'chrome-extension' is unsupported`. El handler `fetch` ahora ignora cualquier petición cuyo esquema no sea `http`/`https` y las peticiones de otros orígenes, y las escrituras a caché (`cache.put`) manejan correctamente el rechazo de la promesa. Se subió la versión de `CACHE_NAME` para que el nuevo service worker se active y limpie el caché anterior.

- **Aviso de meta etiqueta PWA obsoleta**
  Se agregó `<meta name="mobile-web-app-capable" content="yes">` (estándar) junto a la variante `apple-mobile-web-app-capable`, eliminando la advertencia de obsolescencia en la consola.

## [1.1.0] — 2026-09-23

### Added

- **Sincronización en tiempo real con Firebase (modo "Equipo en la Nube")**
  Se agregó un nuevo modo de proyecto que permite a los equipos sincronizar en tiempo real sin depender de la velocidad de servicios de carpetas compartidas como Drive o Mega. Cada equipo conecta su propio proyecto de Firebase (modelo "trae tu propio backend"): desde la opción "Vincular Nuevo Proyecto" se elige "Equipo en la Nube", se siguen las instrucciones paso a paso para crear el proyecto en la consola de Firebase, habilitar Firestore y el inicio de sesión anónimo, y se pega el objeto `firebaseConfig`. Kora se conecta directamente a Firestore desde el navegador, sin backend propio. Se implementó un `FirebaseAdapter` con la misma interfaz que el adaptador de archivos local, de modo que toda la lógica de tareas, listas, documentos, bloqueos de edición y sincronización funciona igual en ambos modos. La actualización en la nube usa suscripciones en tiempo real de Firestore (`onSnapshot`) con un sondeo lento de respaldo, mientras el modo local conserva su sondeo de carpeta. Los datos viven en el proyecto de Firebase del propio equipo.

- **Distinción visual entre proyectos locales y remotos**
  La interfaz ahora identifica claramente el tipo de almacenamiento de cada proyecto. En el navegador de proyectos, el header del sidebar, el panel "Proyectos Vinculados" y la tarjeta "Base de Datos" del dashboard, los proyectos en la nube muestran un icono de nube con acento naranja y la etiqueta "Equipo en la Nube", mientras que los locales conservan el icono de disco con acento azul y la etiqueta "Carpeta Local".

### Changed

- **Carga diferida del SDK de Firebase**
  El SDK de Firebase se carga bajo demanda solo cuando se usa el modo "Equipo en la Nube", quedando aislado en su propio bundle. Así, los usuarios que solo trabajan con carpetas locales no cargan esta dependencia, y el bundle principal de la aplicación se mantiene ligero.

## [1.0.0] — 2026-07-27

### Added

- **Script de release (`npm run release`)**
  Nuevo script que compila el frontend y genera una carpeta `release/` lista para distribuir. El paquete incluye los scripts de inicio y un archivo LEEME.txt con instrucciones. No requiere Node.js para ejecutarse: Windows usa PowerShell y Linux/macOS usa Python 3.

- **Verificación de versión remota en About**
  La sección "Acerca de" ahora consulta el `version.txt` del repositorio en GitHub para detectar nuevas versiones. Si hay una versión más reciente disponible, muestra un enlace a la página de releases para descargar la actualización.

- **Archivo LEEME.txt en servidor-local**
  Instrucciones de uso para el paquete distribuible, con pasos para Windows y Linux/macOS, solución de problemas y notas generales.

### Changed

- **Nueva mecánica de actualización**
  Se eliminó el sistema de auto-actualización que borraba la caché del navegador y forzaba la recarga. Ahora la verificación de versión se hace contra el repositorio de GitHub y, si hay una versión nueva, se muestra un enlace a los releases en lugar de un botón de actualización automática. Quienes usan la versión en la nube siempre tienen el build más actual; quienes usan el release local ven el aviso y deciden cuándo actualizar.

### Removed

- Lógica de `performUpdate` (borrado de caché, desregistro de service workers, recarga forzada).
- Archivos obsoletos de `servidor-local/`: `compilar.bat`, `Instrucciones.md`, zips antiguos.

## [0.1.27-beta] — 2026-07-27

### Added

- **Título dinámico en la pestaña del navegador**
  La pestaña ahora muestra "NombreDelProyecto — Kora" cuando hay un proyecto cargado, y vuelve a "Kora" al cerrar el proyecto. El título se actualiza automáticamente al renombrar el proyecto desde la configuración.

- **Selección de texto entre bloques en documentos**
  Los bloques del editor de documentos ahora permiten seleccionar texto a través de múltiples bloques arrastrando con el mouse, como en cualquier página web. Los bloques solo se vuelven editables al hacer click simple sin arrastrar. La toolbar de formato también aparece en selecciones cross-block.

- **Carpetas para organizar documentos**
  Los documentos ahora se pueden agrupar en carpetas reales dentro de `docs/`. Las carpetas se muestran en la barra lateral como secciones colapsables con chevron. Al crear un documento se puede elegir en qué carpeta guardarlo. El escaneo de documentos detecta automáticamente subcarpetas y limpia del catálogo los archivos que ya no existen en disco.

- **Arrastrar y soltar documentos entre carpetas**
  Los documentos se pueden arrastrar desde la raíz o desde cualquier carpeta hacia otra carpeta o de vuelta a la raíz. Si hay colisión de nombre en el destino, se agrega un sufijo numérico automáticamente (ej: `archivo.md` → `archivo2.md`).

- **Renombrar y eliminar carpetas**
  Cada carpeta muestra iconos de edición (lápiz y basura) al pasar el mouse. Renombrar una carpeta mueve todos los archivos a la nueva ubicación y elimina la carpeta original. Eliminar una carpeta mueve sus documentos a la raíz antes de borrarla, con confirmación previa.

- **Renombrar archivo desde el editor**
  En el header del editor de documentos, el path del archivo es clickeable. Al hacer clic se abre un input inline para cambiar el nombre del archivo en disco. Maneja colisiones y asegura la extensión `.md`.

## [0.1.26-beta] — 2026-06-21

### Added

- **Opción "Salir sin guardar" en documento con cambios**
  Al intentar salir de un documento con cambios sin guardar, el modal ahora ofrece tres opciones: "Guardar" (guarda y sale), "Salir sin guardar" (descarta los cambios y sale) y "Cancelar" (permanece en el documento). Se agregó el campo `neutralLabel` al sistema de diálogos `confirm()` para soportar un tercer botón opcional.

- **Apartado de accesibilidad en el dashboard**
  Se agregó una sección de accesibilidad en el dashboard con controles para ajustar el tamaño general de la fuente (4 niveles: Pequeño, Normal, Grande, Extra Grande) y un interruptor para activar o desactivar el modo de alto contraste.

### Fixed

- **Auto-actualización forzada al detectar nueva versión desplegada**
  Se incrustó la versión de compilación (`__APP_VERSION__`) en el bundle JS mediante Vite `define`. Al cargar la app, se compara esta versión compilada contra `version.txt` del servidor. Si hay diferencia, se eliminan todos los cachés del Service Worker, se desregistra el SW y se recarga la página con un parámetro `?v=...` que evita la caché HTTP del navegador. Todo esto ocurre automáticamente 3 segundos después de detectar la nueva versión, sin intervención del usuario y sin perder los proyectos, sesiones ni auth almacenados en `localStorage`.

### Changed

- **Orden inverso y auto-scroll en notas y actividad de tareas**
  Se invirtió el orden de visualización de notas y registros de actividad para que los más recientes aparezcan al final (orden tradicional). El scroll del contenedor se posiciona automáticamente al fondo al abrir una tarea o cambiar de pestaña, mostrando el último registro. Se usó `scrollIntoView` con doble `requestAnimationFrame` y `setTimeout` de respaldo para capturar contenido asíncrono como imágenes.

## [0.1.25-beta] — 2026-06-18

### Added

- **Persistencia de proyectos en el navegador**
  La lista de proyectos registrados ahora se guarda en `localStorage` y persiste al recargar o cerrar y volver a abrir la pestaña. Se corrigieron tres problemas: (1) `initialize()` ahora siempre relee los proyectos de `localStorage` como fallback, (2) `initializeNewProject()` ya no crea registros duplicados sino que actualiza el proyecto existente, y (3) `goToProjectBrowser()` recarga explícitamente la lista desde `localStorage` al navegar de vuelta.

### Fixed

- **Prevención de tareas duplicadas al hacer clic múltiple en "Agregar"**
  Se agregó un bloqueo de estado (`creatingTask`) que evita la creación de tareas duplicadas cuando el usuario hace clic repetidamente en el botón "Agregar" mientras se está procesando la primera solicitud. El botón se deshabilita visualmente durante la operación.

- **Arrastre continuo de bloques en el editor de documentos**
  Al arrastrar un bloque con el grip, ahora se mueve continuamente mientras se mantiene el mouse presionado, en lugar de moverse solo una vez por arrastre.

### Changed

- **Vista Kanban: columnas flexibles al ancho de pantalla**
  Las columnas del Kanban ahora tienen un ancho mínimo de 288px (`w-72`) pero se expanden automáticamente para llenar el ancho disponible de la pantalla, en lugar de tener un ancho fijo.

- **Ajustes responsive en pantallas de inicio, onboarding y autenticación**
  Se agregó padding superior e inferior (`pt-14`/`pb-14`) en móvil para que el botón de tema y el texto de versión no se solapen con el contenido. El texto de versión (`VersionBadge`) dejó de ser `fixed` y ahora fluye en el flujo normal debajo de todo.

- **Textos y márgenes reducidos en móvil para pantallas iniciales**
  En las pantallas de carga, navegador de proyectos, autenticación y onboarding se redujeron: título principal (`text-3xl → text-2xl`), logo (`h-12 → h-10`), descripción (`text-sm → text-xs`), padding de la tarjeta (`p-8 → p-5`), márgenes laterales (`px-6 → px-4`) y espaciado general de formularios. Los tamaños originales se restauran en desktop mediante breakpoints `sm:`.

### Removed

- **Funcionalidad de disco virtual**
  Se eliminó el modo de disco virtual (IndexedDB) debido a bugs persistentes y problemas de compatibilidad entre navegadores. La aplicación ahora opera exclusivamente con acceso directo al sistema de archivos local.

## [0.1.24-beta] — 2026-06-17

### Fixed

- **Render de tablas en documentos**
  Los documentos ahora soportan tablas Markdown estilo pipe (`| col1 | col2 |`). Se agregó detección y conversión a `table` HTML tanto en la vista previa (`markdown.tsx`) como en el editor por bloques (`DocView.tsx`), incluyendo un editor de código colapsable tipo mermaid y un comando `/table` en el menú de bloques.

- **Agregados nuevos tipos de contenidos en datos de ejemplo**
  Se agregaron al seed de datos de ejemplo: un nuevo documento Markdown con diagrama Mermaid y referencia a imagen (`og-image.png`), una nota de tarea con imagen adjunta (`mobile-icon.png`), y cuatro imágenes copiadas desde `public/` a la biblioteca de medios (`og-image.png`, `mobile-icon.png`, `logo-dark.svg`, `logo-light.svg`).

### Changed

- **Quitado encabezado de los diagramas y tablas**
  Se eliminaron las etiquetas "mermaid" y "tabla (X filas)" del encabezado de los bloques de diagrama y tabla en el editor. El botón de edición ahora se alinea a la derecha.

## [0.1.23-beta] — 2026-06-17

### Added

- **Sistema de notas no leídas por usuario**
  Cada usuario puede identificar visualmente qué notas de tareas no ha leído. Las notas sin leer muestran un punto azul pulsante en la tarea, el panel de notas y el sidebar. Al pasar el mouse sobre una nota se marca automáticamente como leída (con debounce de 2s para evitar escrituras excesivas). Las notas propias nunca aparecen como no leídas para su autor.

## [0.1.22-beta] — 2026-06-17

### Added

- **Dashboard con estadísticas básicas y configuración del proyecto**
  Se agregó un nuevo dashboard que muestra estadísticas básicas del proyecto, junto con la configuración inicial del mismo.

- **Papelera de reciclaje**
  Implementación de una papelera de reciclaje para gestionar documentos y elementos eliminados, permitiendo su recuperación.

- **Soporte para diagramas en los documentos**
  Los documentos ahora soportan diagramas, ampliando las capacidades de edición y representación visual.

- **Mensaje al intentar salir de un documento sin guardar**
  Se agregó una advertencia al usuario cuando intenta cerrar o salir de un documento que tiene cambios sin guardar.

- **Bloqueo de documento abierto por otro usuario**
  Ahora cuando un documento está siendo editado por otro usuario, se bloquea para evitar conflictos de edición simultánea.
