/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** The databases and the board of the demo project (see sampleProject). */
import { OPTION_COLORS, serializeDatabase, type CellValue, type Database, type DbColumn, type DbView } from '../lib/database';

type People = Record<'me' | 'ana' | 'diego' | 'valeria', string>;

const options = (...names: string[]) => names.map((name, i) => ({ name, color: OPTION_COLORS[i % OPTION_COLORS.length] }));
const view = (id: string, name: string, fields: Partial<DbView> = {}): DbView => ({ id, name, match: 'all', filters: [], sorts: [], hidden: [], ...fields });

function table(columns: DbColumn[], views: DbView[], rows: (CellValue | null)[][]): string {
  const db: Database = {
    columns,
    views,
    rows: rows.map((values, i) => ({
      id: `fila-${i + 1}`,
      cells: Object.fromEntries(columns.flatMap((c, j) => (values[j] === null || values[j] === undefined ? [] : [[c.id, values[j] as CellValue]]))),
    })),
  };
  return serializeDatabase(db);
}

/** A database with a column of each type and several views. */
export function sampleSuppliers(people: People, due: (days: number) => string, docs: { design: string }): string {
  return table(
    [
      { id: 'proveedor', name: 'Proveedor', type: 'text', width: 210, calc: 'count' },
      { id: 'estado', name: 'Estado', type: 'select', width: 140, options: [
        { name: 'Por contactar', color: '#64748b' }, { name: 'En negociación', color: '#f59e0b' }, { name: 'Activo', color: '#10b981' }, { name: 'Descartado', color: '#ef4444' },
      ] },
      { id: 'ofrece', name: 'Ofrece', type: 'multiselect', width: 210, options: options('Café verde', 'Café tostado', 'Empaques', 'Envíos', 'Imprenta') },
      { id: 'pais', name: 'País', type: 'select', width: 120, options: options('Colombia', 'Etiopía', 'Guatemala', 'Perú') },
      { id: 'precio', name: 'Precio por kg', type: 'number', width: 130, format: 'currency', currency: 'USD', calc: 'avg' },
      { id: 'contrato', name: 'Contrato', type: 'checkbox', width: 100, calc: 'checked' },
      { id: 'proxima', name: 'Próximo contacto', type: 'date', width: 150, calc: 'min' },
      { id: 'encargado', name: 'Encargado', type: 'person', width: 160 },
      { id: 'web', name: 'Contacto', type: 'url', width: 200 },
      { id: 'tarea', name: 'Tarea', type: 'task', width: 230 },
      { id: 'archivo', name: 'Archivo', type: 'doc', width: 200 },
      { id: 'notas', name: 'Notas', type: 'text', width: 320 },
    ],
    [
      view('todo', 'Todos'),
      view('por-estado', 'Por estado', { groupBy: 'estado', hidden: ['archivo', 'tarea'] }),
      view('pendientes', 'Por cerrar', { match: 'all', filters: [{ column: 'contrato', op: 'empty' }, { column: 'estado', op: 'isNot', value: 'Descartado' }], sorts: [{ column: 'proxima' }] }),
      view('precio', 'Café, del más barato', { filters: [{ column: 'precio', op: 'notEmpty' }], sorts: [{ column: 'precio' }], hidden: ['archivo', 'tarea', 'web'], wrap: true }),
    ],
    [
      ['Finca La Esperanza', 'Activo', ['Café verde'], 'Colombia', 9.8, true, due(12), [people.valeria], 'hola@laesperanza.example', null, null, 'Huila, 1.750 m. Es el café de la primera caja.'],
      ['Cooperativa Yirga', 'En negociación', ['Café verde'], 'Etiopía', 12.5, null, due(2), [people.valeria, people.me], 'https://yirga.example', null, null, 'Piden un mínimo de 60 kg. @diego calcula cuánto dura en bodega.'],
      ['Tostadora del Puerto', 'Activo', ['Café tostado', 'Empaques'], 'Colombia', 16, true, null, [people.me], 'https://tostadoradelpuerto.example', null, null, 'Tuesta los martes y entrega los jueves.'],
      ['Altos de Atitlán', 'Por contactar', ['Café verde'], 'Guatemala', 11.25, null, due(5), [people.ana], 'ventas@atitlan.example', null, null, null],
      ['Selva Alta', 'Descartado', ['Café verde'], 'Perú', 8.9, null, null, [people.valeria], 'https://selvaalta.example', null, null, 'No alcanza el volumen que necesitamos este año.'],
      ['Cajas Andinas', 'En negociación', ['Empaques', 'Imprenta'], 'Colombia', null, null, due(1), [people.ana], '+57 300 000 0000', ['TSK-007'], [docs.design], `Muestra aprobada con los colores del [Sistema de diseño](#/documentos/${docs.design}).`],
      ['Envíos Cóndor', 'Activo', ['Envíos'], 'Colombia', null, true, due(20), [people.diego], 'https://envioscondor.example', ['TSK-003'], null, 'Avisa por webhook cuando el paquete sale y cuando llega. Lo usa [TSK-003 Notificaciones push](#/tareas/TSK-003).'],
    ]
  );
}

/** A comparison, to decide on something. */
export function sampleComparison(people: People): string {
  return table(
    [
      { id: 'pasarela', name: 'Pasarela', type: 'text', width: 180 },
      { id: 'comision', name: 'Comisión', type: 'number', width: 120, format: 'percent', calc: 'min' },
      { id: 'fijo', name: 'Costo por cobro', type: 'number', width: 140, format: 'currency', currency: 'USD', calc: 'min' },
      { id: 'suscripciones', name: 'Suscripciones', type: 'checkbox', width: 120 },
      { id: 'reintentos', name: 'Reintenta cobros', type: 'checkbox', width: 130 },
      { id: 'integracion', name: 'Integración', type: 'select', width: 130, options: [{ name: 'Fácil', color: '#10b981' }, { name: 'Media', color: '#f59e0b' }, { name: 'Difícil', color: '#ef4444' }] },
      { id: 'probo', name: 'La probó', type: 'person', width: 150 },
      { id: 'conclusion', name: 'Conclusión', type: 'text', width: 360 },
    ],
    [view('todo', 'Comparación', { wrap: true }), view('comision', 'Por comisión', { sorts: [{ column: 'comision' }] })],
    [
      ['Pagos Uno', 2.9, 0.3, true, true, 'Fácil', [people.diego], '✅ La elegida para [TSK-001 Integrar la pasarela de pagos](#/tareas/TSK-001).'],
      ['CobraYa', 2.4, 0.5, true, null, 'Media', [people.diego], 'Más barata, pero no reintenta los cobros fallidos.'],
      ['Banco Directo', 1.8, 0.2, null, null, 'Difícil', [people.me], 'Sin cobros recurrentes: no sirve para suscripciones.'],
    ]
  );
}

// ─── Board ─────────────────────────────────────────────────────────────────────

/** The journey of a subscriber: shapes, arrows and links to tasks and files. */
export function sampleBoard(links: { research: string; suppliers: string; payments: string }, updated: number): string {
  const elements: any[] = [];
  let seed = 1000;
  const base = (id: string, type: string, x: number, y: number, width: number, height: number, extra: object) => {
    seed += 7919;
    const element = {
      id, type, x, y, width, height, angle: 0, strokeColor: '#1e1e1e', backgroundColor: 'transparent', fillStyle: 'solid', strokeWidth: 2, strokeStyle: 'solid',
      roughness: 1, opacity: 100, groupIds: [], frameId: null, index: null, roundness: null, seed, version: 1, versionNonce: seed, isDeleted: false,
      boundElements: [] as { id: string; type: string }[], updated, link: null as string | null, locked: false, ...extra,
    };
    elements.push(element);
    return element;
  };
  const text = (id: string, content: string, x: number, y: number, fontSize: number, extra: object = {}) => {
    const lines = content.split('\n');
    const width = Math.max(...lines.map((l) => l.length)) * fontSize * 0.52;
    return base(id, 'text', x, y, width, lines.length * fontSize * 1.25, {
      text: content, originalText: content, fontSize, fontFamily: 5, textAlign: 'left', verticalAlign: 'top', containerId: null, autoResize: true, lineHeight: 1.25, ...extra,
    });
  };
  const box = (id: string, content: string, x: number, y: number, color: string, link: string | null = null, type = 'rectangle', width = 200, height = 90) => {
    const shape = base(id, type, x, y, width, height, { backgroundColor: color, roundness: type === 'rectangle' ? { type: 3 } : { type: 2 }, link });
    const label = text(`${id}-texto`, content, 0, 0, 18, { textAlign: 'center', verticalAlign: 'middle', containerId: id });
    label.x = x + (width - label.width) / 2;
    label.y = y + (height - label.height) / 2;
    shape.boundElements.push({ id: label.id, type: 'text' });
    return shape;
  };
  const arrow = (from: any, to: any) => {
    const down = to.y > from.y + from.height;
    const start = down ? [from.x + from.width / 2, from.y + from.height + 6] : [from.x + from.width + 6, from.y + from.height / 2];
    const end = down ? [to.x + to.width / 2, to.y - 6] : [to.x - 6, to.y + to.height / 2];
    const [w, h] = [end[0] - start[0], end[1] - start[1]];
    const line = base(`flecha-${from.id}-${to.id}`, 'arrow', start[0], start[1], Math.abs(w), Math.abs(h), {
      points: [[0, 0], [w, h]], lastCommittedPoint: null, startArrowhead: null, endArrowhead: 'arrow', elbowed: false, roundness: { type: 2 },
      startBinding: { elementId: from.id, focus: 0, gap: 6 }, endBinding: { elementId: to.id, focus: 0, gap: 6 },
    });
    [from, to].forEach((shape) => shape.boundElements.push({ id: line.id, type: 'arrow' }));
  };

  text('titulo', 'El viaje de quien se suscribe a Origen', 0, -110, 32);
  text('ayuda', 'Las formas con el icono de enlace abren su tarea o su archivo', 0, -62, 16, { strokeColor: '#868e96' });
  const discover = box('descubre', 'Descubre Origen\nen redes', 0, 0, '#ffec99', '#/tareas/TSK-013');
  const taste = box('perfil', 'Responde su\nperfil de sabor', 280, 0, '#a5d8ff', '#/tareas/TSK-002');
  const plan = box('plan', '¿Elige un\nplan?', 560, -15, '#d0bfff', null, 'diamond', 200, 120);
  const pay = box('paga', 'Paga la\nsuscripción', 840, 0, '#a5d8ff', '#/tareas/TSK-001');
  const roast = box('tuesta', 'Tostamos\nsu café', 840, 190, '#b2f2bb', `#/documentos/${links.suppliers}`);
  const ship = box('recibe', 'Le avisamos\ndel envío', 560, 190, '#a5d8ff', '#/tareas/TSK-003');
  arrow(discover, taste);
  arrow(taste, plan);
  arrow(plan, pay);
  arrow(pay, roast);
  const back = [roast.x - 6, roast.y + 45, ship.x + ship.width + 6 - (roast.x - 6)];
  const line = base('flecha-tuesta-recibe', 'arrow', back[0], back[1], Math.abs(back[2]), 0, {
    points: [[0, 0], [back[2], 0]], lastCommittedPoint: null, startArrowhead: null, endArrowhead: 'arrow', elbowed: false, roundness: { type: 2 },
    startBinding: { elementId: roast.id, focus: 0, gap: 6 }, endBinding: { elementId: ship.id, focus: 0, gap: 6 },
  });
  [roast, ship].forEach((shape) => shape.boundElements.push({ id: line.id, type: 'arrow' }));
  box('hallazgo', 'Poder pausar es\ndecisivo (entrevistas)', 0, 190, '#fff3bf', `#/documentos/${links.research}`, 'rectangle', 230, 90);
  box('comparativa', 'Por qué elegimos\nesta pasarela', 1120, 0, '#e9ecef', `#/documentos/${links.payments}`);

  return `${JSON.stringify({ type: 'excalidraw', version: 2, source: 'kora', elements, appState: { gridSize: 20, viewBackgroundColor: '#ffffff' }, files: {} }, null, 2)}\n`;
}
