/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** A row with all its fields, one under the other. */
import { createPortal } from 'react-dom';
import { CaretDown, CaretUp, Trash, X } from '@phosphor-icons/react';
import { cellText, isEmpty, type DbColumn, type DbContext, type DbRow } from '../../lib/database';
import { CellContent, TypeIcon } from './cells';

export function RowPanel({ row, columns, ctx, readOnly, position, onEdit, onToggle, onMove, onDelete, onClose }: {
  row: DbRow;
  columns: DbColumn[];
  ctx: DbContext;
  readOnly: boolean;
  position: string;
  onEdit: (col: DbColumn, anchor: HTMLElement) => void;
  onToggle: (col: DbColumn) => void;
  onMove: (step: 1 | -1) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const title = cellText(row.cells[columns[0].id], columns[0], ctx).replace(/\[([^\]]*)\]\([^)]*\)/g, '$1') || 'Sin nombre';
  const iconButton = 'p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent cursor-pointer';

  return createPortal(
    <div
      className="fixed inset-0 z-[9980] flex items-center justify-center p-4 bg-foreground/20 backdrop-blur-[2px] animate-fade-in"
      onMouseDown={onClose}
      // React events cross the portal: they aren't the grid's
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape') onClose();
      }}
      onPaste={(e) => e.stopPropagation()}
      onCopy={(e) => e.stopPropagation()}
      onCut={(e) => e.stopPropagation()}
    >
      <div
        role="dialog"
        aria-label={title}
        tabIndex={-1}
        ref={(el) => {
          if (el && !el.contains(document.activeElement) && document.activeElement === document.body) el.focus();
        }}
        onMouseDown={(e) => e.stopPropagation()}
        // Opening a task or a file from a field leaves this panel
        onClickCapture={(e) => {
          if ((e.target as HTMLElement).closest('a[href^="#/"]')) onClose();
        }}
        className="w-full max-w-xl max-h-[85vh] flex flex-col bg-card border border-border rounded-2xl shadow-card-hover focus:outline-none"
      >
        <div className="flex items-center gap-1 px-4 py-3 border-b border-border">
          <h2 className="flex-1 min-w-0 truncate text-sm font-bold font-heading text-foreground">{title}</h2>
          <span className="text-[10px] text-muted-foreground font-mono px-1">{position}</span>
          <button onClick={() => onMove(-1)} aria-label="Fila anterior" data-tooltip="Fila anterior" className={iconButton}><CaretUp className="w-4 h-4" /></button>
          <button onClick={() => onMove(1)} aria-label="Fila siguiente" data-tooltip="Fila siguiente" className={iconButton}><CaretDown className="w-4 h-4" /></button>
          {!readOnly && <button onClick={onDelete} aria-label="Eliminar fila" data-tooltip="Eliminar fila" className={iconButton}><Trash className="w-4 h-4" /></button>}
          <button onClick={onClose} aria-label="Cerrar" className={iconButton}><X className="w-4 h-4" /></button>
        </div>
        <div className="overflow-y-auto p-3 space-y-1">
          {columns.map((col) => {
            const value = row.cells[col.id];
            return (
              <div key={col.id} className="flex flex-col sm:flex-row gap-0.5 sm:gap-2 text-xs">
                <div className="sm:w-40 shrink-0 flex items-center sm:items-start gap-1.5 px-1 sm:pt-2 text-muted-foreground font-semibold">
                  <TypeIcon type={col.type} /> <span className="truncate">{col.name}</span>
                </div>
                {col.type === 'checkbox' ? (
                  <label className="flex-1 flex items-center px-2 min-h-8">
                    <input type="checkbox" aria-label={col.name} checked={value === true} disabled={readOnly} onChange={() => onToggle(col)} className="w-4 h-4 cursor-pointer" />
                  </label>
                ) : (
                  <div
                    role={readOnly ? undefined : 'button'}
                    tabIndex={readOnly ? undefined : 0}
                    aria-label={readOnly ? undefined : `Editar ${col.name}`}
                    onClick={(e) => !readOnly && !(e.target as HTMLElement).closest('a') && onEdit(col, e.currentTarget)}
                    onKeyDown={(e) => {
                      if (readOnly || e.key !== 'Enter' || e.target !== e.currentTarget) return;
                      e.preventDefault();
                      onEdit(col, e.currentTarget);
                    }}
                    className={`flex-1 min-w-0 flex items-center min-h-8 px-2 py-1 rounded-lg text-foreground ${readOnly ? '' : 'hover:bg-accent cursor-text focus:outline-none focus-visible:ring-1 focus-visible:ring-ring'} ${col.type === 'number' ? '[&>span]:text-left' : ''}`}
                  >
                    {isEmpty(value) ? <span className="text-muted-foreground/60">Vacío</span> : <CellContent col={col} value={value} wrap />}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>,
    document.body
  );
}
