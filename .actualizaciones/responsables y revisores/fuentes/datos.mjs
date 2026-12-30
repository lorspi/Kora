// Proyecto ficticio de las capturas: se escribe sobre el proyecto de ejemplo de Kora ("Con Datos de Ejemplo").
// Personas y tareas inventadas. `me` es el id del usuario con el que se inició sesión.
// `inicio`: como empieza la guía, con «Probar el pago con tarjeta» en curso y sin revisores.
export function construir(me, { inicio = false, now = Date.now() } = {}) {
  const HORA = 3600e3, DIA = 24 * HORA;
  const dia = (n) => { const d = new Date(now + n * DIA); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const L = me, A = 'demo-user-ana', D = 'demo-user-diego', V = 'demo-user-valeria';
  const avatares = {
    [L]: { avatarColor: '#8b5cf6', avatar: { style: 'blobatar', seed: 'laura', shape: 'cloud', expression: 'happy', tone: 'mid' } },
    [A]: { avatarColor: '#ec4899', avatar: { style: 'blobatar', seed: 'ana', shape: 'droplet', expression: 'wink', tone: 'mid' } },
    [D]: { avatarColor: '#0ea5e9', avatar: { style: 'blobatar', seed: 'diego', shape: 'boxy', expression: 'idle', tone: 'mid' } },
    [V]: { avatarColor: '#f97316', avatar: { style: 'blobatar', seed: 'valeria', shape: 'sun', expression: 'love', tone: 'mid' } },
  };
  const LA = ['demo-list-launch', 'todo', 'inprogress', 'done', 'review'], DI = ['demo-list-design', 'ideas', 'sketching', 'approved'];
  const ER = ['demo-list-bugs', 'reported', 'investigating', 'fixed'], MA = ['demo-list-marketing', 'backlog', 'thisweek', 'published'];
  // [título, lista, estado (0 por empezar, 1 en curso, 2 hecha, 3 en revisión), personas, prioridad, esfuerzo, vence en días, subtareas hechas/total, revisores]
  const T = [
    ['Definir los planes de suscripción', LA, 2, [L, V], 'high', 'moderate'], ['Contratar el servicio de envíos', LA, 2, [L], 'high', 'hard'],
    ['Escribir las preguntas frecuentes', LA, 2, [L], 'low', 'easy'], ['Elegir las tres mezclas de lanzamiento', LA, 2, [L, A], 'medium', 'casual'],
    ['Revisar los textos legales', LA, 2, [L], 'high', 'moderate'], ['Preparar la demo para aliados', LA, 2, [L, D], 'medium', 'casual'],
    ['Cerrar el calendario de diciembre', LA, 2, [L], 'medium', 'easy'],
    ['Probar el pago con tarjeta', LA, inicio ? 1 : 3, [D], 'high', 'hard', 2, [4, 4], inicio ? [] : [L]], ['Aprobar los empaques', DI, 1, [L, A], 'medium', 'casual', 4, [1, 2]],
    ['Responder a las primeras reseñas', MA, 0, [L], 'medium', 'easy'], ['Planear la reunión de enero', LA, 3, [L], 'low', 'casual', 5, undefined, [A]],
    ['Ilustrar la pantalla de bienvenida', DI, 2, [A], 'medium', 'moderate'], ['Paleta de colores de la marca', DI, 2, [A], 'high', 'casual'],
    ['Íconos de los métodos de café', DI, 2, [A], 'low', 'moderate'], ['Prototipo del flujo de suscripción', DI, 2, [A, D], 'high', 'hard'],
    ['Plantillas para redes', DI, 2, [A, V], 'medium', 'casual'], ['Pruebas con cinco personas', DI, 2, [A], 'high', 'moderate'],
    ['Modo oscuro', DI, 1, [A, D], 'medium', 'moderate', 6, [2, 5]], ['Animación del pedido en camino', DI, 1, [A], 'low', 'casual', undefined, [1, 3]],
    ['Etiquetas de las bolsas', DI, 0, [A], 'medium', 'casual'], ['Guía de fotos de producto', DI, 0, [A, V], 'low', 'easy'], ['Capturas para las tiendas', DI, 0, [A], 'high', 'moderate', 7],
    ['Configurar el repositorio', LA, 2, [D], 'low', 'easy'], ['Inicio de sesión', LA, 2, [D], 'high', 'hard'], ['Total con costo de envío en Android', ER, 2, [D], 'high', 'casual'],
    ['Historial de pedidos', LA, 2, [D], 'medium', 'moderate'], ['Cambio de dirección de envío', LA, 2, [D], 'medium', 'moderate'], ['Avisos cuando sale el pedido', LA, 2, [D], 'medium', 'casual'],
    ['Copia de seguridad diaria', LA, 2, [D], 'high', 'casual'], ['Carga más rápida del catálogo', ER, 2, [D], 'medium', 'moderate'],
    ['Pausar o cancelar un plan', LA, 3, [D], 'high', 'moderate', 3, [3, 3], [L]], ['Cupones de regalo', LA, 0, [D, V], 'medium', 'moderate', undefined, undefined, [L]], ['Botón cortado en pantallas pequeñas', ER, 0, [D], 'low', 'easy'],
    ['Anuncio en el blog', MA, 2, [V], 'low', 'easy'], ['Lista de correo de lanzamiento', MA, 2, [V], 'medium', 'casual'], ['Entrevista con dos caficultores', MA, 2, [V], 'medium', 'hard'],
    ['Calendario de publicaciones', MA, 2, [V], 'high', 'casual'], ['Video corto de preparación', MA, 2, [V, A], 'medium', 'moderate'],
    ['Campaña de prelanzamiento', MA, 1, [V, L], 'high', 'hard', 5, [2, 4]], ['Alianza con cafeterías del barrio', MA, 0, [V], 'medium', 'moderate'], ['Encuesta a suscriptores', MA, 0, [V], 'low', 'casual'],
    ['Traducir la app al inglés', LA, 0, [], 'low', 'moderate'],
  ];
  const tasks = T.map(([title, l, st, assignees, priority, effort, due, sub, reviewers = []], i) => ({
    id: `muestra-${i + 1}`, taskCode: `TSK-${String(i + 1).padStart(3, '0')}`, listId: l[0], title, description: '', statusId: l[st + 1],
    dueDate: due === undefined ? '' : dia(due), assignees, reviewers, priority, effort, tags: [], dependencies: [], order: (i + 1) * 1024,
    subtasks: sub ? Array.from({ length: sub[1] }, (_, k) => ({ id: `s-${i}-${k}`, title: `Paso ${k + 1}`, isCompleted: k < sub[0], createdAt: now - 9 * DIA })) : [],
    lastEditedBy: assignees[0] ?? me, lastEditedAt: now - (1 + ((i * 7) % 24)) * DIA,
  }));
  return { avatares, tasks };
}
