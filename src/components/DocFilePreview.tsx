/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Small drawings of boards and databases for the documents view, without loading their editors. */
import { useMemo } from 'react';
import { cellText, isEmpty, parseDatabase, type DbContext } from '../lib/database';
import { parseBoard } from '../lib/board';
import { useProjectStore } from '../store';
import { DocKindIcon } from './RefLabel';

function Nothing({ kind, text }: { kind: 'board' | 'table'; text: string }) {
  return (
    <div className="h-full flex flex-col items-center justify-center gap-1.5 text-muted-foreground">
      <DocKindIcon kind={kind} className="w-8 h-8 opacity-40" />
      <span className="text-[10px] italic">{text}</span>
    </div>
  );
}

export function TablePreview({ content }: { content: string }) {
  const users = useProjectStore((s) => s.users);
  const docs = useProjectStore((s) => s.docs);
  const db = useMemo(() => {
    try {
      return parseDatabase(content);
    } catch {
      return null;
    }
  }, [content]);
  if (!db) return <Nothing kind="table" text="No se puede previsualizar" />;
  const ctx: DbContext = { users, docs, tasks: [] };
  const columns = db.columns.slice(0, 4);
  return (
    <div className="text-[9px] leading-none text-foreground">
      <div className="flex bg-secondary border-b border-border font-bold text-muted-foreground">
        {columns.map((c) => <span key={c.id} className="flex-1 min-w-0 truncate px-1.5 py-1.5 border-r border-border last:border-r-0">{c.name}</span>)}
      </div>
      {db.rows.slice(0, 7).map((r) => (
        <div key={r.id} className="flex border-b border-border">
          {columns.map((c) => {
            const v = r.cells[c.id];
            const option = c.type === 'select' ? c.options?.find((o) => o.name === v) : undefined;
            const text = c.type === 'checkbox' ? (isEmpty(v) ? '☐' : '☑') : cellText(v, c, ctx).replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
            return (
              <span key={c.id} className="flex-1 min-w-0 truncate px-1.5 py-1.5 h-5 border-r border-border last:border-r-0">
                {option && <span className="inline-block w-1.5 h-1.5 rounded-full mr-1" style={{ backgroundColor: option.color }} />}
                {text}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );
}

const MAX_SHAPES = 400;
const num = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? n : 0);

/** The shapes of a board, in a simplified way (no hand-drawn strokes, no images). */
export function BoardPreview({ content }: { content: string }) {
  const shapes = useMemo(() => {
    try {
      return parseBoard(content).elements.filter((e) => e && !e.isDeleted).slice(0, MAX_SHAPES);
    } catch {
      return null;
    }
  }, [content]);
  if (!shapes) return <Nothing kind="board" text="No se puede previsualizar" />;
  if (!shapes.length) return <Nothing kind="board" text="Pizarra vacía" />;

  const left = Math.min(...shapes.map((e) => num(e.x)));
  const top = Math.min(...shapes.map((e) => num(e.y)));
  const right = Math.max(...shapes.map((e) => num(e.x) + num(e.width)));
  const bottom = Math.max(...shapes.map((e) => num(e.y) + num(e.height)));
  const pad = 20;
  return (
    <svg viewBox={`${left - pad} ${top - pad} ${right - left + pad * 2} ${bottom - top + pad * 2}`} className="w-full h-full bg-white dark:invert-[.93] dark:hue-rotate-180" preserveAspectRatio="xMidYMid meet">
      {shapes.map((e, i) => {
        const [x, y, w, h] = [num(e.x), num(e.y), num(e.width), num(e.height)];
        const style = {
          stroke: e.strokeColor || '#1e1e1e',
          strokeWidth: num(e.strokeWidth) || 1,
          fill: e.backgroundColor && e.backgroundColor !== 'transparent' ? e.backgroundColor : 'none',
          opacity: (typeof e.opacity === 'number' ? e.opacity : 100) / 100,
          transform: e.angle ? `rotate(${(num(e.angle) * 180) / Math.PI} ${x + w / 2} ${y + h / 2})` : undefined,
        };
        if (e.type === 'ellipse') return <ellipse key={i} cx={x + w / 2} cy={y + h / 2} rx={w / 2} ry={h / 2} {...style} />;
        if (e.type === 'diamond') return <polygon key={i} points={`${x + w / 2},${y} ${x + w},${y + h / 2} ${x + w / 2},${y + h} ${x},${y + h / 2}`} {...style} />;
        if (e.type === 'rectangle' || e.type === 'frame' || e.type === 'embeddable') return <rect key={i} x={x} y={y} width={w} height={h} rx={e.roundness ? 12 : 0} {...style} />;
        if (e.type === 'image') return <rect key={i} x={x} y={y} width={w} height={h} {...style} fill="#e5e7eb" stroke="#9ca3af" />;
        if (Array.isArray(e.points)) return <polyline key={i} points={e.points.map((p: number[]) => `${x + num(p?.[0])},${y + num(p?.[1])}`).join(' ')} {...style} />;
        if (e.type === 'text') {
          const size = num(e.fontSize) || 20;
          const anchor = e.textAlign === 'center' ? 'middle' : e.textAlign === 'right' ? 'end' : 'start';
          const tx = anchor === 'middle' ? x + w / 2 : anchor === 'end' ? x + w : x;
          return (
            <text key={i} fontSize={size} textAnchor={anchor} fontFamily="sans-serif" fill={style.stroke} opacity={style.opacity} transform={style.transform}>
              {String(e.text ?? '').split('\n').slice(0, 20).map((line, j) => <tspan key={j} x={tx} y={y + size * (1 + j * 1.25)}>{line}</tspan>)}
            </text>
          );
        }
        return null;
      })}
    </svg>
  );
}
