/* La ventana que se mueve sola. Cada escena es una lista de pasos sobre pantallas de 1600×900:
     foto    demo/<escena>-<foto>.webp
     texto   lo que se lee debajo
     camara  [x, y, ancho visible] del centro del encuadre; sin ella se ve la pantalla entera
     movil   lo mismo para pantallas estrechas; sin ella se acerca a la luz o al puntero
     luz     recuadro: nombre de una marca de demo/marcas.js, o [x, y, ancho, alto]
     clic    adónde va el puntero y hace clic antes de pasar al paso siguiente
   «quien» es el personaje que salta al elegir la escena. */
{
const ESCENAS = {
  tareas: { quien: 'laura', pasos: [
    { foto: 'lista', texto: 'Una lista con sus tareas, agrupadas por estado.', clic: 'nueva', movil: [500, 250, 560] },
    { foto: 'escribe', texto: 'Escribe el título de una tarea y créala.', camara: [700, 270, 960], clic: 'crear', movil: [480, 220, 460] },
    { foto: 'creada', texto: 'Ya está en «Por hacer».', camara: [900, 351, 1250], luz: 'fila', clic: 'kanban', movil: [520, 260, 560] },
    { foto: 'kanban', texto: 'La misma lista, como tablero Kanban.', clic: 'tabla', movil: [560, 370, 680] },
    { foto: 'tabla', texto: 'O como tabla, para editar muchas tareas seguidas.', movil: [600, 400, 700] },
  ] },
  documentos: { quien: 'valeria', pasos: [
    { foto: 'todos', texto: 'Todos los archivos del proyecto, con carpetas y vista previa.', clic: 'carpeta', movil: [700, 420, 700] },
    { foto: 'carpeta', texto: 'Una carpeta puede tener otras adentro. También las ves en la barra lateral.', luz: 'dentro', clic: 'doc', movil: [380, 440, 720] },
    { foto: 'abierto', texto: 'Abre uno y escribe directamente en la página.', camara: [930, 380, 1080], clic: [576, 246, 300, 20], movil: [800, 360, 520] },
    { foto: 'barra', texto: 'Con la tecla «/» eliges qué bloque añadir.', camara: [860, 380, 880], clic: 'opcion', movil: [760, 400, 480] },
    { foto: 'casillas', texto: 'Por ejemplo, una lista de tareas.', camara: [860, 330, 880], luz: 'casillas', movil: [790, 330, 480] },
    { foto: 'diagrama', texto: 'También caben diagramas, tablas, código e imágenes.', camara: [930, 480, 1080], movil: [928, 540, 720] },
  ] },
  bases: { quien: 'ana', pasos: [
    { foto: 'tabla', texto: 'Una tabla de proveedores. Sirve para precios, contactos o lo que necesites.', clic: 'celda', movil: [880, 260, 640] },
    { foto: 'escrita', texto: 'Escribe sobre una celda, como en una hoja de cálculo.', camara: [880, 250, 1000], luz: 'celda', clic: 'estado', movil: [960, 260, 480] },
    { foto: 'estado', texto: 'Una vista puede agrupar las filas, aquí por estado.', camara: [860, 380, 1250], clic: 'cafe', movil: [560, 300, 600] },
    { foto: 'cafe', texto: 'Y otra, filtrar y ordenar: solo el café, del más barato al más caro.', camara: [928, 300, 1250], luz: 'orden', movil: [1160, 240, 620] },
    { foto: 'cafe', texto: 'Debajo de cada columna, un promedio, una suma o un conteo.', camara: [928, 560, 1250], luz: 'promedio', movil: [960, 450, 900] },
  ] },
  pizarras: { quien: 'valeria', pasos: [
    { foto: 'dibujo', texto: 'Dibuja diagramas, flechas y notas.', camara: [928, 450, 1344], clic: 'forma', movil: [940, 470, 700] },
    { foto: 'elegida', texto: 'Selecciona una forma y enlázala.', camara: [1100, 300, 1000], clic: 'enlazar', movil: [1180, 250, 620] },
    { foto: 'buscar', texto: 'Busca la tarea o el archivo que le corresponde.', camara: [800, 300, 900], clic: 'opcion', movil: [800, 260, 520] },
    { foto: 'enlazada', texto: 'La forma muestra un icono de enlace.', camara: [960, 420, 900], luz: 'icono', clic: 'icono', movil: [950, 430, 440] },
    { foto: 'abierta', texto: 'Haz clic en él y la tarea se abre al lado.', movil: [1200, 300, 640] },
  ] },
  enlaces: { quien: 'diego', pasos: [
    { foto: 'corchetes', texto: 'Escribe dos corchetes y elige qué enlazar.', camara: [850, 660, 850], clic: 'opcion', movil: [840, 680, 580] },
    { foto: 'enlace', texto: 'Funciona en tareas, comentarios y documentos.', camara: [850, 660, 850], luz: 'enlace', movil: [770, 740, 440] },
    { foto: 'mencionado', texto: 'Cada archivo sabe desde dónde lo mencionan.', camara: [1200, 260, 900], luz: 'sale', clic: 'tarea', movil: [1380, 220, 440] },
    { foto: 'tarea', texto: 'Y te lleva hasta allí, también si es una tarea.', movil: [1200, 300, 640] },
  ] },
  comentarios: { quien: 'ana', pasos: [
    { foto: 'doc', texto: 'Hay una frase que quieres comentar.', camara: [930, 380, 1080], luz: [592, 390, 210, 28], movil: [770, 370, 480] },
    { foto: 'seleccion', texto: 'Selecciónala y pulsa «Comentar».', camara: [780, 380, 800], clic: 'comentar', movil: [740, 390, 440] },
    { foto: 'mencion', texto: 'Escribe @ para mencionar a alguien del equipo.', camara: [1200, 300, 800], clic: 'diego', movil: [1420, 280, 360] },
    { foto: 'escrito', texto: 'Así queda claro para quién es la pregunta.', camara: [1200, 300, 800], clic: 'publicar', movil: [1420, 260, 360] },
    { foto: 'hilo', texto: 'El hilo queda unido a la frase, para responder ahí mismo.', camara: [1050, 320, 1100], luz: 'hilo', movil: [1420, 260, 360] },
  ] },
  equipo: { quien: 'diego', pasos: [
    { foto: 'juntos', texto: 'Laura abre el documento. Diego ya está dentro.', camara: [1050, 310, 1100], luz: [1344, 32, 40, 40], movil: [1050, 300, 700] },
    { foto: 'diego0', texto: 'Diego empieza a escribir y Laura lo ve al instante.', camara: [820, 400, 760], ms: 1500, movil: [740, 420, 420] },
    { foto: 'diego1', texto: 'Diego empieza a escribir y Laura lo ve al instante.', camara: [820, 400, 760], ms: 1300, movil: [740, 420, 420] },
    { foto: 'diego2', texto: 'Diego empieza a escribir y Laura lo ve al instante.', camara: [820, 400, 760], ms: 1900, movil: [740, 420, 420] },
    { foto: 'laura', texto: 'Laura completa otra línea a la vez, sin pisarse.', camara: [820, 400, 760], luz: [592, 389, 350, 30], movil: [760, 420, 440] },
  ] },
  carga: { quien: 'valeria', pasos: [
    { foto: 'general', texto: 'Cada caja es una tarea. En verde, las terminadas.', luz: 'torres', clic: 'compartida', movil: [640, 440, 620] },
    { foto: 'compartida', texto: 'Una tarea compartida se ilumina en las dos torres.', camara: [760, 440, 900], clic: [900, 520, 60, 50], movil: [570, 440, 460] },
    { foto: 'diego', texto: 'Elige a una persona para ver sus pendientes y lo que ha hecho.', camara: [928, 600, 1200], luz: [352, 629, 1152, 262], movil: [640, 640, 600] },
    { foto: 'tres', texto: 'Si son demasiadas, muestra solo las tres siguientes.', camara: [928, 440, 1200], movil: [640, 440, 620] },
  ] },
  revisores: { quien: 'laura', pasos: [
    { foto: 'panel', texto: 'Diego hace esta tarea. Falta alguien que la revise.', camara: [1240, 560, 760], clic: 'laura', movil: [1265, 620, 600] },
    { foto: 'elegida', texto: 'Laura será la revisora.', camara: [1240, 560, 760], luz: 'rev', clic: 'estado', movil: [1265, 620, 600] },
    { foto: 'estado', texto: 'Cuando Diego termina, la pasa a «En revisión».', camara: [1240, 560, 760], clic: 'opcion', movil: [1230, 620, 560] },
    { foto: 'revision', texto: 'Ahora le toca a Laura.', camara: [1240, 560, 760], luz: 'rev', movil: [1265, 620, 600] },
    { foto: 'torre', texto: 'La tarea aparece en su torre, con un ojo: está por revisar.', camara: [680, 440, 760], luz: 'cajas', movil: [560, 440, 440] },
  ] },
  avatares: { quien: 'ana', pasos: [
    { foto: 'usuarios', texto: 'Cada persona del equipo tiene su personaje.', camara: [928, 390, 1000], clic: 'editar', movil: [700, 400, 440] },
    { foto: 'editor', texto: 'Elige la forma…', camara: [800, 400, 720], clic: 'forma', movil: [740, 400, 500] },
    { foto: 'forma', texto: '…y la expresión.', camara: [800, 400, 720], clic: [752, 465, 36, 36], movil: [740, 400, 500] },
    { foto: 'expresion', texto: 'O deja que «Sorpréndeme» decida por ti.', camara: [800, 400, 720], clic: 'sorpresa', movil: [740, 400, 500] },
    { foto: 'sorpresa0', texto: 'O deja que «Sorpréndeme» decida por ti.', camara: [800, 400, 720], clic: [848, 343, 104, 25], ms: 1200, movil: [740, 400, 500] },
    { foto: 'sorpresa2', texto: 'O deja que «Sorpréndeme» decida por ti.', camara: [800, 400, 720], clic: [848, 343, 104, 25], ms: 1200, movil: [740, 400, 500] },
    { foto: 'sorpresa3', texto: 'Guárdalo y tu equipo te verá así.', camara: [800, 400, 720], movil: [740, 400, 500] },
  ] },
  datos: { quien: 'valeria', pasos: [
    { foto: 'app', texto: 'Este proyecto vive en una carpeta del computador.', camara: [560, 320, 1120], luz: [12, 10, 150, 44], movil: [260, 260, 520] },
    { foto: 'carpeta', texto: 'Estos son sus archivos, sin Kora de por medio.', clic: 'json', movil: [300, 560, 620] },
    { foto: 'json', texto: 'Una tarea es un archivo JSON que se puede leer.', camara: [700, 394, 1400], clic: 'tabla', movil: [880, 260, 560] },
    { foto: 'tabla', texto: 'Una base de datos también, con una fila por línea.', camara: [700, 394, 1400], clic: 'md', movil: [880, 260, 640] },
    { foto: 'md', texto: 'Y un documento es Markdown, que abre cualquier editor de texto.', camara: [700, 394, 1400], movil: [900, 300, 640] },
  ] },
};

const lista = document.querySelector('.lista-demo'), M = window.MARCAS, calma = matchMedia('(prefers-reduced-motion: reduce)');
const temas = [...lista.children].map((li) => ({ id: li.dataset.escena, titulo: li.querySelector('h3').textContent, sobre: li.querySelector('p').textContent, ...ESCENAS[li.dataset.escena] }));
const JUGAR = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M4 2l12 7-12 7z"/></svg>', PARAR = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 2h4v14H3zM11 2h4v14h-4z"/></svg>', OTRA = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M9 3a6 6 0 1 0 6 6h-2.2A3.8 3.8 0 1 1 9 5.2V8l5-4-5-4z"/></svg>';

const visor = document.createElement('div');
visor.className = 'visor';
visor.innerHTML = `
  <div role="tablist" aria-label="Características">${temas.map((t) => `<button role="tab" id="tab-${t.id}" aria-controls="panel-demo">${t.titulo}</button>`).join('')}</div>
  <div role="tabpanel" id="panel-demo">
    <div class="repisa" aria-hidden="true">${['ana', 'diego', 'laura', 'valeria'].map((n) => `<img src="img/${n}.svg" alt="" data-n="${n}" width="62" height="62">`).join('')}</div>
    <div class="ventana">
      <div class="vista"><div class="escenario" role="img"><div class="luz"></div><div class="puntero"><svg viewBox="0 0 24 24"><path d="M4 2l15 13-7 .8L8.5 22z" fill="#fff" stroke="#111" stroke-width="1.5" stroke-linejoin="round"/></svg></div></div></div>
      <div class="mandos"><button class="jugar" type="button"></button><p class="leyenda"></p><div class="pasos"></div></div>
    </div>
    <div class="sobre"><p></p><button type="button"></button></div>
  </div>`;
lista.replaceWith(visor);
const $ = (s) => visor.querySelector(s), tabs = [...visor.querySelectorAll('[role=tab]')];
const vista = $('.vista'), escenario = $('.escenario'), luz = $('.luz'), puntero = $('.puntero'), jugar = $('.jugar'), leyenda = $('.leyenda'), pasos = $('.pasos'), sigue = $('.sobre button');

let n = 0, k = 0, t = 0, andando = false, visible = false, fin = false, listo = false, antes = 0, pulsado = false, turno = 0;
const tema = () => temas[n], paso = () => tema().pasos[k];
const caja = (v) => (typeof v === 'string' ? M[tema().id][paso().foto][v] : v);
const centro = ([x, y, w, h]) => [x + w / 2, y + h / 2];
const dura = (p) => p.ms ?? Math.max(2900, 1500 + p.texto.length * 45);

function encuadra() {
  const W = vista.clientWidth, H = vista.clientHeight, p = paso(), estrecha = W / H < 1.4;
  let [x, y, w] = (estrecha && p.movil) || p.camara || [800, 450, 1600];
  w = Math.min(w, 1600, 900 * W / H);
  const z = W / w, h = H / z;
  x = Math.min(Math.max(x - w / 2, 0), 1600 - w); y = Math.min(Math.max(y - h / 2, 0), 900 - h);
  escenario.style.transform = `translate(${-x * z}px, ${-y * z}px) scale(${z})`;
  escenario.style.setProperty('--z', z);
}
const mueve = (v) => { const [x, y] = centro(v); puntero.style.transform = `translate(${x}px, ${y}px)`; };

function pinta(seco) {
  const p = paso();
  visor.classList.toggle('quieto', !!seco);
  for (const i of escenario.querySelectorAll('img')) i.classList.toggle('on', i.dataset.foto === p.foto);
  luz.classList.remove('on'); puntero.classList.remove('clic'); pulsado = false;
  puntero.style.opacity = p.clic ? 1 : 0;
  leyenda.textContent = p.texto; escenario.setAttribute('aria-label', 'Pantalla de Kora. ' + p.texto);
  encuadra(); marca();
  if (seco) { void escenario.offsetWidth; requestAnimationFrame(() => visor.classList.remove('quieto')); }
}
// Lo que pasa dentro de un paso según el tiempo transcurrido
function marca() {
  const p = paso(), d = dura(p), foto = !andando && t === 0;
  if (p.luz && (t > 700 || foto || calma.matches)) { const [x, y, w, h] = caja(p.luz); Object.assign(luz.style, { left: x - 4 + 'px', top: y - 4 + 'px', width: w + 8 + 'px', height: h + 8 + 'px' }); luz.classList.add('on'); }
  if (p.clic && (t > d - 1700 || foto || calma.matches)) mueve(caja(p.clic));
  if (p.clic && t > d - 420 && !pulsado) { pulsado = true; puntero.classList.add('clic'); }
  [...pasos.children].forEach((b, i) => { b.querySelector('b').style.transform = `scaleX(${i < k || fin ? 1 : i > k ? 0 : calma.matches ? 1 : Math.min(1, t / d)})`; b.setAttribute('aria-current', i === k ? 'step' : 'false'); });
}
function boton() {
  jugar.innerHTML = fin ? OTRA : andando ? PARAR : JUGAR;
  jugar.setAttribute('aria-label', fin ? 'Ver de nuevo' : andando ? 'Pausar la animación' : 'Reproducir la animación');
  sigue.classList.toggle('llama', fin);
}
function reloj(ahora) {
  const dt = Math.min(ahora - antes, 100); antes = ahora;
  if (andando && listo && visible && !document.hidden) {
    t += dt;
    if (t >= dura(paso())) {
      if (k < tema().pasos.length - 1) { k++; t = 0; pinta(); } else { andando = false; fin = true; marca(); boton(); }
    } else marca();
  }
  requestAnimationFrame(reloj);
}
const fotos = (i) => temas[i].pasos.map((p) => `demo/${temas[i].id}-${p.foto}.webp`);
const trae = (i) => fotos(i).forEach((src) => { new Image().src = src; });

async function elige(i, { foco, salta = true } = {}) {
  n = i; k = 0; t = 0; fin = false; listo = false; andando = !calma.matches;
  const mio = ++turno;
  tabs.forEach((b, j) => { b.setAttribute('aria-selected', j === i); b.tabIndex = j === i ? 0 : -1; });
  const b = tabs[i], tira = b.parentElement; if (foco) b.focus({ preventScroll: true });
  if (tira.scrollWidth > tira.clientWidth) tira.scrollTo({ left: b.offsetLeft - tira.offsetLeft - (tira.clientWidth - b.offsetWidth) / 2, behavior: calma.matches ? 'auto' : 'smooth' });
  $('[role=tabpanel]').setAttribute('aria-labelledby', b.id);
  $('.sobre p').textContent = tema().sobre; sigue.textContent = 'Siguiente: ' + temas[(i + 1) % temas.length].titulo;
  pasos.innerHTML = tema().pasos.map((p, j) => `<button type="button" aria-label="Paso ${j + 1} de ${tema().pasos.length}"><i><b></b></i></button>`).join('');
  escenario.querySelectorAll('img').forEach((x) => x.remove());
  luz.before(...tema().pasos.map((p, j) => Object.assign(new Image(1600, 900), { src: fotos(i)[j], alt: '' })));
  escenario.querySelectorAll('img').forEach((x, j) => { x.dataset.foto = tema().pasos[j].foto; });
  puntero.style.transform = 'translate(800px, 700px)';
  pinta(true); boton();
  if (salta) { const q = $(`[data-n=${tema().quien}]`); q.classList.remove('salta'); void q.offsetWidth; q.classList.add('salta'); }
  await Promise.allSettled([...escenario.querySelectorAll('img')].map((x) => x.decode()));
  if (mio === turno) { listo = true; trae((i + 1) % temas.length); }
}

tabs.forEach((b, i) => { b.addEventListener('click', () => elige(i)); b.addEventListener('pointerenter', () => trae(i), { once: true }); });
$('[role=tablist]').addEventListener('keydown', (e) => {
  const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key], a = e.key === 'Home' ? 0 : e.key === 'End' ? temas.length - 1 : d && (n + d + temas.length) % temas.length;
  if (a === undefined) return; e.preventDefault(); elige(a, { foco: true });
});
sigue.addEventListener('click', () => elige((n + 1) % temas.length));
jugar.addEventListener('click', () => {
  if (fin) { k = 0; t = 0; fin = false; andando = true; pinta(); } else andando = !andando;
  boton();
});
// Elegir un paso lo deja quieto para poder mirarlo
pasos.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; k = [...pasos.children].indexOf(b); t = 0; fin = false; andando = false; pinta(); boton(); });

new ResizeObserver(() => { visor.classList.add('quieto'); encuadra(); requestAnimationFrame(() => visor.classList.remove('quieto')); }).observe(vista);
new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: .35 }).observe(vista);
elige(0, { salta: false });
requestAnimationFrame(reloj);
}
