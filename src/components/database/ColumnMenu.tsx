/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Settings of a column: name, type, options and what to do with it. */
import React, { useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, EyeSlash, Funnel, Plus, Rows, Trash, X } from '@phosphor-icons/react';
import { addOption, COLUMN_TYPES, OPTION_COLORS, type ColumnType, type DbColumn, type NumberFormat } from '../../lib/database';
import { Popover } from '../Popover';
import { TypeIcon } from './cells';

export interface ColumnActions {
  update: (col: DbColumn) => void;
  rename: (colId: string, name: string) => void;
  changeType: (col: DbColumn, type: ColumnType) => void;
  renameOption: (col: DbColumn, from: string, to?: string) => void;
  sort: (col: DbColumn, desc: boolean) => void;
  filter: (col: DbColumn) => void;
  group: (col: DbColumn) => void;
  hide: (col: DbColumn) => void;
  insert: (col: DbColumn, side: 'left' | 'right') => void;
  remove: (col: DbColumn) => void;
}

export const fieldClass =
  'bg-secondary border border-input rounded-lg px-2 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring min-w-0';

const CURRENCIES = ['USD', 'EUR', 'COP', 'MXN', 'ARS', 'CLP', 'PEN', 'BRL', 'GBP'];

function Item({ icon: Icon, children, danger, onClick }: { icon: React.ElementType; children: React.ReactNode; danger?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className={`w-full flex items-center gap-2 px-3 py-1.5 text-left cursor-pointer ${danger ? 'text-destructive hover:bg-destructive/10' : 'hover:bg-accent'}`}>
      <Icon className="w-3.5 h-3.5 shrink-0 opacity-70" /> {children}
    </button>
  );
}

export function ColumnMenu({ col, anchor, readOnly, canDelete, isNew, grouped, actions, onClose }: {
  col: DbColumn;
  anchor: HTMLElement;
  readOnly: boolean;
  canDelete: boolean;
  isNew: boolean;
  grouped: boolean;
  actions: ColumnActions;
  onClose: () => void;
}) {
  const [name, setName] = useState(col.name);
  const [newOption, setNewOption] = useState('');
  const commitName = () => {
    const next = name.trim().slice(0, 80);
    if (next && next !== col.name) actions.rename(col.id, next);
  };
  const close = () => {
    if (!readOnly) commitName();
    onClose();
  };
  const run = (action: () => void) => () => {
    close();
    action();
  };
  const addNew = () => {
    const option = newOption.replace(/[,;\n]/g, ' ').trim();
    if (option) actions.update(addOption(col, option));
    setNewOption('');
  };

  return (
    <Popover anchor={anchor} label={`Columna ${col.name}`} onClose={(reason) => (reason === 'escape' ? onClose() : close())} className="w-64 max-h-[75vh] overflow-y-auto">
      {!readOnly && (
        <div className="p-2.5 space-y-2 border-b border-border">
          <input
            autoFocus
            aria-label="Nombre de la columna"
            value={name}
            onFocus={(e) => isNew && e.currentTarget.select()}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && close()}
            className={`${fieldClass} w-full font-semibold`}
          />
          <label className="flex items-center gap-2">
            <TypeIcon type={col.type} className="w-4 h-4 text-muted-foreground" />
            <select
              aria-label="Tipo de la columna"
              value={col.type}
              onChange={(e) => {
                const type = e.target.value as ColumnType;
                // With the name just typed, or the change of type would bring the old one back
                const next = name.trim().slice(0, 80) || col.name;
                actions.changeType({ ...col, name: next }, type);
              }}
              className={`${fieldClass} flex-1`}
            >
              {COLUMN_TYPES.map((t) => <option key={t.type} value={t.type}>{t.label}</option>)}
            </select>
          </label>
          <p className="text-[10px] text-muted-foreground px-0.5">{COLUMN_TYPES.find((t) => t.type === col.type)?.description}</p>
          {col.type === 'number' && (
            <div className="flex gap-2">
              <select aria-label="Formato" value={col.format ?? 'plain'} onChange={(e) => actions.update({ ...col, format: e.target.value as NumberFormat })} className={`${fieldClass} flex-1`}>
                <option value="plain">Número</option>
                <option value="currency">Dinero</option>
                <option value="percent">Porcentaje</option>
              </select>
              {col.format === 'currency' && (
                <select aria-label="Moneda" value={col.currency ?? 'USD'} onChange={(e) => actions.update({ ...col, currency: e.target.value })} className={fieldClass}>
                  {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              )}
            </div>
          )}
          {(col.type === 'select' || col.type === 'multiselect') && (
            <div className="space-y-1">
              <p className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground pt-1">Opciones</p>
              {(col.options ?? []).map((o) => (
                <div key={o.name} className="flex items-center gap-1.5">
                  <button
                    aria-label={`Cambiar el color de ${o.name}`}
                    data-tooltip="Cambiar el color"
                    onClick={() =>
                      actions.update({
                        ...col,
                        options: col.options!.map((x) => (x === o ? { ...o, color: OPTION_COLORS[(OPTION_COLORS.indexOf(o.color) + 1) % OPTION_COLORS.length] } : x)),
                      })
                    }
                    className="w-4 h-4 rounded-full shrink-0 cursor-pointer ring-1 ring-border"
                    style={{ backgroundColor: o.color }}
                  />
                  <input
                    aria-label={`Nombre de la opción ${o.name}`}
                    defaultValue={o.name}
                    onBlur={(e) => {
                      const to = e.target.value.replace(/[,;\n]/g, ' ').trim();
                      if (!to) e.target.value = o.name;
                      else if (to !== o.name) actions.renameOption(col, o.name, to);
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                    className="flex-1 min-w-0 bg-transparent px-1 py-1 rounded hover:bg-accent focus:bg-accent focus:outline-none"
                  />
                  <button aria-label={`Eliminar la opción ${o.name}`} onClick={() => actions.renameOption(col, o.name)} className="p-1 text-muted-foreground hover:text-destructive cursor-pointer">
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
              <div className="flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-muted-foreground shrink-0" />
                <input
                  aria-label="Nueva opción"
                  placeholder="Agregar opción"
                  value={newOption}
                  onChange={(e) => setNewOption(e.target.value)}
                  onBlur={addNew}
                  onKeyDown={(e) => e.key === 'Enter' && addNew()}
                  className="flex-1 min-w-0 bg-transparent px-1 py-1 focus:outline-none placeholder-muted-foreground"
                />
              </div>
            </div>
          )}
        </div>
      )}
      <div className="py-1">
        <Item icon={ArrowUp} onClick={run(() => actions.sort(col, false))}>Ordenar ascendente</Item>
        <Item icon={ArrowDown} onClick={run(() => actions.sort(col, true))}>Ordenar descendente</Item>
        <Item icon={Funnel} onClick={run(() => actions.filter(col))}>Filtrar por esta columna</Item>
        <Item icon={Rows} onClick={run(() => actions.group(col))}>{grouped ? 'Dejar de agrupar' : 'Agrupar por esta columna'}</Item>
        {!readOnly && (
          <>
            <div className="my-1 h-px bg-border" />
            <Item icon={ArrowLeft} onClick={run(() => actions.insert(col, 'left'))}>Insertar a la izquierda</Item>
            <Item icon={ArrowRight} onClick={run(() => actions.insert(col, 'right'))}>Insertar a la derecha</Item>
          </>
        )}
        <Item icon={EyeSlash} onClick={run(() => actions.hide(col))}>Ocultar en esta vista</Item>
        {!readOnly && canDelete && <Item icon={Trash} danger onClick={run(() => actions.remove(col))}>Eliminar columna</Item>}
      </div>
    </Popover>
  );
}
