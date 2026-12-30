/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useUI } from '../lib/ui';
import { useProjectStore, sortTasksByOrder } from '../store';
import { Task, TaskStatus, TaskList } from '../types';
import { EffortBadge, EFFORT_OPTIONS } from '../lib/effort';
import { isReviewStatus } from '../lib/review';
import CustomSelect from './CustomSelect';
import AssigneePicker from './AssigneePicker';
import BulkTaskDialog, { parseTaskLines } from './BulkTaskDialog';
import { splitLeadingEmoji } from '../lib/emoji';
import {
  Check,
  CaretDown as ChevronDown,
  CaretRight as ChevronRight,
  Plus,
  Trash as Trash2,
  CalendarBlank as Calendar,
  WarningCircle as AlertCircle,
  ArrowsOutSimple as Maximize2,
  LockKey as FolderLock,
  PencilSimple as Edit,
  ArrowUp,
  ArrowDown,
  CircleDashed as CircleDot,
  CheckCircle as CheckCircle2,
  Table,
  Kanban,
  ListBullets as ListIcon,
  GearSix as SettingsIcon,
  User,
  PlusCircle,
  ListPlus,
  DotsSixVertical as GripVertical,
  Clock
} from '@phosphor-icons/react';

type ActiveViewTab = 'list' | 'kanban' | 'table' | 'settings';

/** Drag data type of a task, so a list in the sidebar can take it */
export const TASK_DRAG_TYPE = 'application/x-kora-task';

export default function ListViews() {
  const { 
    lists, 
    tasks, 
    selectedListId, 
    users, 
    createTask, 
    createTasks,
    reorderTasks,
    updateTask, 
    deleteTask, 
    updateListConfig, 
    deleteList, 
    setSelectedTask,
    selectedTaskId,
    locks,
    logs,
    activeUser
  } = useProjectStore();
  const { toast, confirm } = useUI();

  const [activeTab, setActiveTab] = useState<ActiveViewTab>('list');
  const [quickTitle, setQuickTitle] = useState('');
  const [quickPriority, setQuickPriority] = useState<Task['priority']>('medium');
  const [creatingTask, setCreatingTask] = useState(false);
  const [collapsedStatuses, setCollapsedStatuses] = useState<Record<string, boolean>>({});
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverStatusId, setDragOverStatusId] = useState<string | null>(null);
  // Where the dragged task would land: next to a task, or at the end of the status (no task)
  const [dropAt, setDropAt] = useState<{ statusId: string; taskId: string | null; side: 'before' | 'after' } | null>(null);
  // Multi-task dialog: open with prefilled text (e.g. pasted lines) and target status.
  const [bulkDialog, setBulkDialog] = useState<{ initialText: string; statusId: string } | null>(null);

  const activeList = lists.find(l => l.id === selectedListId);

  // Compute unread notes per task for the active user
  const unreadNotesByTask = React.useMemo(() => {
    if (!activeUser) return new Set<string>();
    const readNotes = activeUser.readNotes || {};
    const unreadTasks = new Set<string>();
    for (const log of logs) {
      if (log.comment && log.userId !== activeUser.id && !readNotes[log.id]) {
        unreadTasks.add(log.taskId);
      }
    }
    return unreadTasks;
  }, [logs, activeUser?.readNotes]);

  if (!activeList) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 bg-background text-muted-foreground font-body">
        <CircleDot className="w-12 h-12 text-muted-foreground mb-3 animate-pulse-slow" />
        <h2 className="text-sm font-semibold">Selecciona o crea una lista en la barra lateral para comenzar.</h2>
        <p className="text-xs text-muted-foreground mt-1">Todas las tareas se almacenan en tiempo real en formato JSON.</p>
      </div>
    );
  }

  // In the order the team arranged them by dragging (see sortTasksByOrder)
  const listTasks = sortTasksByOrder(tasks.filter(t => t.listId === activeList.id));

  const handleQuickTaskAdd = async (statusId: string) => {
    const titleVal = quickTitle;
    if (!titleVal.trim() || creatingTask) return;
    setCreatingTask(true);
    try {
      await createTask(titleVal, activeList.id, statusId, quickPriority);
      setQuickTitle('');
    } catch (e) {
      toast('Error al crear tarea', 'error');
    } finally {
      setCreatingTask(false);
    }
  };

  const handleBulkCreate = async (titles: string[], statusId: string, priority: Task['priority']) => {
    try {
      const created = await createTasks(titles, activeList.id, statusId, priority);
      toast(created.length === 1 ? 'Tarea creada' : `${created.length} tareas creadas`, 'success');
    } catch (e) {
      toast('Error al crear las tareas', 'error');
      throw e;
    }
  };

  // Pasting several lines into the quick-add input opens the multi-task dialog.
  const handleQuickPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const lines = parseTaskLines(e.clipboardData.getData('text'));
    if (lines.length < 2) return;
    e.preventDefault();
    const typed = quickTitle.trim();
    setBulkDialog({
      initialText: (typed ? [typed, ...lines] : lines).join('\n'),
      statusId: activeList.statuses[0].id,
    });
    setQuickTitle('');
  };

  /** Locked by someone else editing the task: no inline changes. */
  const isLockedByOther = (taskId: string) => {
    const lock = locks[taskId];
    return !!lock && Date.now() < lock.expiresAt && lock.userId !== activeUser?.id;
  };

  const toggleStatusCollapse = (statusId: string) => {
    setCollapsedStatuses(prev => ({ ...prev, [statusId]: !prev[statusId] }));
  };

  const getPriorityBadgeColor = (p: Task['priority']) => {
    switch (p) {
      case 'low': return 'bg-secondary text-muted-foreground border-border';
      case 'medium': return 'bg-bento-blue-light text-bento-blue border-border';
      case 'high': return 'bg-bento-orange-light text-bento-orange border-bento-orange/30';
      case 'urgent': return 'bg-destructive/20 text-destructive border-destructive/40 animate-pulse';
    }
  };

  const getPriorityLabel = (p: Task['priority']) => {
    switch (p) {
      case 'low': return 'Baja';
      case 'medium': return 'Media';
      case 'high': return 'Alta';
      case 'urgent': return 'Urgente';
    }
  };

  const handleTaskDragStart = (e: React.DragEvent<HTMLDivElement>, taskId: string) => {
    e.dataTransfer.setData('text/plain', taskId);
    // Lets the lists in the sidebar take the task
    e.dataTransfer.setData(TASK_DRAG_TYPE, taskId);
    e.dataTransfer.effectAllowed = 'move';
    setDraggedTaskId(taskId);
  };

  const handleTaskDragEnd = () => {
    setDraggedTaskId(null);
    setDragOverStatusId(null);
    setDropAt(null);
  };

  // Over the empty part of a status: the task would go at its end
  const handleStatusDragOver = (e: React.DragEvent<HTMLDivElement>, statusId: string) => {
    e.preventDefault();
    setDragOverStatusId(statusId);
    if (dropAt?.statusId !== statusId || dropAt.taskId !== null) setDropAt({ statusId, taskId: null, side: 'after' });
  };

  // Over a task: it would land above or below it, on the side of the cursor
  const handleTaskDragOver = (e: React.DragEvent<HTMLElement>, statusId: string, taskId: string) => {
    if (!draggedTaskId) return;
    e.preventDefault();
    e.stopPropagation();
    if (dragOverStatusId !== statusId) setDragOverStatusId(statusId);
    if (taskId === draggedTaskId) {
      if (dropAt) setDropAt(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const side = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
    if (dropAt?.taskId !== taskId || dropAt.side !== side) setDropAt({ statusId, taskId, side });
  };

  const handleStatusDragLeave = (e: React.DragEvent<HTMLDivElement>, statusId: string) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    if (dragOverStatusId === statusId) {
      setDragOverStatusId(null);
      setDropAt(null);
    }
  };

  const handleStatusDrop = async (e: React.DragEvent<HTMLDivElement>, statusId: string) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain') || draggedTaskId;
    const target = dropAt;
    setDraggedTaskId(null);
    setDragOverStatusId(null);
    setDropAt(null);
    if (!taskId) return;
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    // The status's tasks in their new order, with the dragged one where it was dropped
    const current = listTasks.filter(t => t.statusId === statusId).map(t => t.id);
    const ids = current.filter(id => id !== taskId);
    let at = ids.length;
    if (target?.statusId === statusId && target.taskId) {
      const i = ids.indexOf(target.taskId);
      if (i >= 0) at = target.side === 'before' ? i : i + 1;
    }
    ids.splice(at, 0, taskId);
    if (task.statusId === statusId && ids.every((id, i) => id === current[i])) return;

    try {
      await reorderTasks(taskId, statusId, ids);
    } catch (error) {
      toast('No se pudo mover la tarea', 'error');
    }
  };

  /** Bar showing where the dragged task would land, on the top or bottom edge of a task */
  const dropBar = (statusId: string, taskId: string) =>
    draggedTaskId && dropAt?.statusId === statusId && dropAt.taskId === taskId ? (
      <span
        className={`absolute left-2 right-2 h-0.5 rounded-full bg-primary pointer-events-none z-10 ${
          dropAt.side === 'before' ? '-top-px' : '-bottom-px'
        }`}
      />
    ) : null;

  return (
    <div id="list-views-container" className="@container flex-1 flex flex-col h-full bg-background font-body overflow-hidden">
      {bulkDialog && (
        <BulkTaskDialog
          initialText={bulkDialog.initialText}
          statuses={activeList.statuses}
          defaultStatusId={bulkDialog.statusId}
          defaultPriority={quickPriority}
          onClose={() => setBulkDialog(null)}
          onCreate={handleBulkCreate}
        />
      )}
      
      {/* Workspace Ribbon Title & View Tabs Selector */}
      <div className="bg-card px-3 sm:px-6 pt-4 sm:pt-5 pb-0 border-b border-border shrink-0">
        <div className="flex flex-col gap-3 sm:gap-4 mb-4">
          <div className="flex items-center gap-3 min-w-0">
            {(() => {
              const { icon, label } = splitLeadingEmoji(activeList.name);
              return (
                <>
                  {icon ? (
                    <span className="shrink-0 text-lg sm:text-xl leading-none" aria-hidden="true">{icon}</span>
                  ) : (
                    <div className="w-3.5 h-3.5 rounded-full shrink-0" style={{ backgroundColor: activeList.color }}></div>
                  )}
                  <h1 className="text-lg sm:text-xl font-bold text-foreground flex items-center gap-2 font-heading truncate">
                    {label}
                  </h1>
                </>
              );
            })()}
            <span className="text-xs bg-secondary text-muted-foreground font-mono px-2 py-0.5 rounded-full border border-border shrink-0">
              {listTasks.length} {listTasks.length === 1 ? 'tarea' : 'tareas'}
            </span>
          </div>

          {activeTab !== 'settings' && (
            <div className="flex gap-2 items-center flex-wrap">
              {/* Title field and button form one control: people kept pressing the button
                  with the field empty. With nothing typed, the button opens the dialog. */}
              <div className="flex items-stretch w-full sm:w-auto bg-card border border-input rounded-xl overflow-hidden focus-within:border-ring focus-within:ring-1 focus-within:ring-ring transition-colors shadow-card">
                <input
                  id="quick-task-input"
                  type="text"
                  placeholder="Título de la nueva tarea..."
                  aria-label="Título de la nueva tarea"
                  className="bg-transparent px-3 py-1.5 text-xs text-foreground placeholder-muted-foreground flex-1 min-w-0 sm:w-64 focus:outline-none"
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  onPaste={handleQuickPaste}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleQuickTaskAdd(activeList.statuses[0].id);
                  }}
                />
                <button
                  onClick={() => {
                    if (quickTitle.trim()) handleQuickTaskAdd(activeList.statuses[0].id);
                    else setBulkDialog({ initialText: '', statusId: activeList.statuses[0].id });
                  }}
                  disabled={creatingTask}
                  data-tooltip={quickTitle.trim() ? 'Crear (Enter)' : 'Escribe el título a la izquierda, o pulsa aquí para abrir el formulario'}
                  className={`bg-primary hover:opacity-90 text-primary-foreground font-bold px-3 py-1.5 text-xs transition-colors flex items-center gap-1 shrink-0 cursor-pointer ${creatingTask ? 'opacity-60 cursor-not-allowed' : ''}`}
                >
                  <Plus className="w-3.5 h-3.5" /> Crear
                </button>
              </div>
              <CustomSelect
                className="w-full sm:w-auto"
                value={quickPriority}
                onChange={(value) => setQuickPriority(value as Task['priority'])}
                options={[
                  { value: 'low', label: 'Prioridad Baja' },
                  { value: 'medium', label: 'Prioridad Media' },
                  { value: 'high', label: 'Prioridad Alta' },
                  { value: 'urgent', label: 'Prioridad Urgente' },
                ]}
              />
              <button
                onClick={() => setBulkDialog({ initialText: quickTitle.trim(), statusId: activeList.statuses[0].id })}
                className="bg-card hover:bg-accent text-muted-foreground hover:text-foreground border border-border font-semibold px-3 py-1.5 rounded-xl text-xs transition-colors flex items-center gap-1 shrink-0 cursor-pointer"
                data-tooltip="Crear varias tareas (una por línea)"
              >
                <ListPlus className="w-3.5 h-3.5" /> Varias
              </button>
            </div>
          )}
        </div>

        {/* List views select toggles */}
        <div className="flex gap-3 sm:gap-6 text-xs font-semibold text-muted-foreground overflow-x-auto">
          {(['list', 'kanban', 'table', 'settings'] as const).map(tab => {
            const icons = { list: ListIcon, kanban: Kanban, table: Table, settings: SettingsIcon };
            const labels = { list: 'Lista', kanban: 'Kanban', table: 'Tabla', settings: 'Config' };
            const Icon = icons[tab];
            return (
              <button 
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`pb-3 flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tab ? 'text-foreground font-bold' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {labels[tab]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Screen Render based on chosen view tab */}
      <div className="flex-1 overflow-auto p-3 sm:p-6">
        {activeTab === 'list' && (
          <div className="space-y-6">
            {activeList.statuses.map(status => {
              const statusTasks = listTasks.filter(t => t.statusId === status.id);
              const isCollapsed = collapsedStatuses[status.id];

              return (
                <div key={status.id} className="bg-card border border-border rounded-xl overflow-hidden shadow-card">
                  <div 
                    onClick={() => toggleStatusCollapse(status.id)}
                    className="flex items-center justify-between px-4 py-2.5 bg-secondary hover:bg-accent border-b border-border cursor-pointer transition-colors select-none"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: status.color }}></span>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                        {status.name}
                        <span className="text-[10px] bg-muted text-muted-foreground font-mono px-2 py-0.5 rounded-full">
                          {statusTasks.length}
                        </span>
                      </h3>
                    </div>
                    {isCollapsed ? <ChevronRight className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                  </div>

                  {!isCollapsed && (
                    <div
                      className={`divide-y divide-border bg-card ${dragOverStatusId === status.id && draggedTaskId && listTasks.find(t => t.id === draggedTaskId)?.statusId !== status.id ? 'border-2 border-dashed border-primary bg-primary/5' : ''}`}
                      onDragOver={(e) => handleStatusDragOver(e, status.id)}
                      onDragLeave={(e) => handleStatusDragLeave(e, status.id)}
                      onDrop={(e) => handleStatusDrop(e, status.id)}
                    >
                      {statusTasks.map(task => {
                        const isLocked = isLockedByOther(task.id);
                        const completeCount = task.subtasks.filter(s => s.isCompleted).length;
                        const totalCount = task.subtasks.length;
                        const pendingBlocked = task.dependencies.length > 0;
                        const hasUnreadNotes = unreadNotesByTask.has(task.id);

                        return (
                          <div 
                            key={task.id}
                            draggable={!isLocked}
                            onDragStart={(e) => handleTaskDragStart(e, task.id)}
                            onDragEnd={handleTaskDragEnd}
                            onDragOver={(e) => handleTaskDragOver(e, status.id, task.id)}
                            className={`relative p-3.5 hover:bg-accent/50 transition-colors group ${isLocked ? 'cursor-not-allowed' : 'cursor-grab'} ${draggedTaskId === task.id ? 'opacity-50' : ''} ${selectedTaskId === task.id ? 'bg-accent/70 shadow-[inset_3px_0_0_var(--color-bento-blue)]' : ''}`}
                          >
                            {dropBar(status.id, task.id)}
                            <div className="flex items-start gap-3 min-w-0">
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const alternateSt = activeList.statuses.find(s => s.isCompleted !== status.isCompleted);
                                  if (alternateSt) updateTask({ ...task, statusId: alternateSt.id });
                                }}
                                className={`w-5 h-5 rounded-full border transition-all flex items-center justify-center shrink-0 hover:scale-105 active:scale-95 mt-0.5 ${
                                  status.isCompleted 
                                    ? 'bg-bento-green-light border-bento-green text-bento-green' 
                                    : 'border-border hover:border-muted-foreground text-transparent hover:text-muted-foreground'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>

                              <div onClick={() => setSelectedTask(task.id)} className="cursor-pointer min-w-0 flex-1">
                                {/* Desktop: single row layout */}
                                <div className="hidden @3xl:block">
                                  <div className="flex items-center gap-2 mb-0.5">
                                    <span className="font-mono text-[10px] font-bold text-muted-foreground shrink-0">{task.taskCode}</span>
                                    {pendingBlocked && (
                                      <span className="text-[9px] bg-destructive/20 text-destructive font-mono font-bold px-1.5 py-0.5 rounded uppercase tracking-wider flex items-center gap-0.5 border border-destructive/40">
                                        <AlertCircle className="w-2.5 h-2.5" /> Bloqueada
                                      </span>
                                    )}
                                    {isLocked && (
                                      <span className="text-[9px] bg-bento-yellow-light text-bento-yellow font-mono px-1.5 py-0.5 rounded flex items-center gap-0.5 border border-border">
                                        <FolderLock className="w-2.5 h-2.5" /> En Edición: @{locks[task.id].username}
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <h4 className={`text-xs font-semibold text-foreground group-hover:text-bento-blue truncate inline-flex items-center gap-1.5 ${
                                      status.isCompleted ? 'line-through text-muted-foreground group-hover:text-muted-foreground' : ''
                                    }`}>
                                      {task.title}
                                      {hasUnreadNotes && (
                                        <span className="w-2 h-2 rounded-full bg-bento-blue shrink-0 animate-pulse" data-tooltip="Tiene notas sin leer" />
                                      )}
                                    </h4>
                                    <div className="flex items-center gap-2 ml-auto shrink-0">
                                      {totalCount > 0 && (
                                        <span className="text-[10px] bg-secondary text-muted-foreground font-semibold px-2 py-0.5 rounded-full border border-border flex items-center gap-1">
                                          <CheckCircle2 className="w-3 h-3 text-bento-blue" />
                                          {completeCount}/{totalCount}
                                        </span>
                                      )}
                                      {task.dueDate && (
                                        <span className={`text-[10px] px-2 py-0.5 rounded-md flex items-center gap-1 font-semibold border ${
                                          new Date(task.dueDate) < new Date() && !status.isCompleted
                                            ? 'bg-destructive/20 text-destructive border-destructive/40'
                                            : 'bg-secondary text-muted-foreground border-border'
                                        }`}>
                                          <Calendar className="w-3 h-3" />
                                          {task.dueDate}
                                        </span>
                                      )}
                                      <EffortBadge effort={task.effort} />
                                      <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${getPriorityBadgeColor(task.priority)}`}>
                                        {getPriorityLabel(task.priority)}
                                      </span>
                                      <AssigneePicker task={task} disabled={isLockedByOther(task.id)} />
                                    </div>
                                  </div>
                                </div>

                                {/* Narrow (mobile, or beside the task panel): stacked layout */}
                                <div className="@3xl:hidden">
                                  <div className="flex items-center gap-2 mb-0.5">
                                    <span className="font-mono text-[10px] font-bold text-muted-foreground shrink-0">{task.taskCode}</span>
                                    {pendingBlocked && (
                                      <span className="text-[9px] bg-destructive/20 text-destructive font-mono font-bold px-1.5 py-0.5 rounded uppercase tracking-wider flex items-center gap-0.5 border border-destructive/40">
                                        <AlertCircle className="w-2.5 h-2.5" /> Bloqueada
                                      </span>
                                    )}
                                    {isLocked && (
                                      <span className="text-[9px] bg-bento-yellow-light text-bento-yellow font-mono px-1.5 py-0.5 rounded flex items-center gap-0.5 border border-border">
                                        <FolderLock className="w-2.5 h-2.5" /> En Edición: @{locks[task.id].username}
                                      </span>
                                    )                                    }
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <h4 className={`text-xs font-semibold text-foreground group-hover:text-bento-blue truncate inline-flex items-center gap-1.5 ${
                                      status.isCompleted ? 'line-through text-muted-foreground group-hover:text-muted-foreground' : ''
                                    }`}>
                                      {task.title}
                                      {hasUnreadNotes && (
                                        <span className="w-2 h-2 rounded-full bg-bento-blue shrink-0 animate-pulse" data-tooltip="Tiene notas sin leer" />
                                      )}
                                    </h4>
                                    <div className="ml-auto">
                                      <AssigneePicker task={task} disabled={isLockedByOther(task.id)} />
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                                    {totalCount > 0 && (
                                      <span className="text-[10px] bg-secondary text-muted-foreground font-semibold px-2 py-0.5 rounded-full border border-border flex items-center gap-1">
                                        <CheckCircle2 className="w-3 h-3 text-bento-blue" />
                                        {completeCount}/{totalCount}
                                      </span>
                                    )}
                                    {task.dueDate && (
                                      <span className={`text-[10px] px-2 py-0.5 rounded-md flex items-center gap-1 font-semibold border ${
                                        new Date(task.dueDate) < new Date() && !status.isCompleted
                                          ? 'bg-destructive/20 text-destructive border-destructive/40'
                                          : 'bg-secondary text-muted-foreground border-border'
                                      }`}>
                                        <Calendar className="w-3 h-3" />
                                        {task.dueDate}
                                      </span>
                                    )}
                                    <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${getPriorityBadgeColor(task.priority)}`}>
                                      {getPriorityLabel(task.priority)}
                                    </span>
                                    <EffortBadge effort={task.effort} />
                                  </div>
                                </div>
                              </div>

                              <button 
                                onClick={() => setSelectedTask(task.id)}
                                className="p-1 text-muted-foreground hover:text-bento-blue hover:bg-accent rounded transition-colors hidden group-hover:block shrink-0"
                                data-tooltip="Abrir ficha"
                              >
                                <Maximize2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                      {statusTasks.length === 0 && (
                        <div className="p-3 text-muted-foreground text-xs italic text-center">No hay tareas en este estado.</div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'kanban' && (
          <div className="flex gap-4 overflow-x-auto pb-4 items-start h-full" style={{ minHeight: '400px' }}>
            {activeList.statuses.map(status => {
              const statusTasks = listTasks.filter(t => t.statusId === status.id);
              return (
                <div
                  key={status.id}
                  className={`min-w-72 flex-1 bg-card border border-border rounded-xl p-3 flex flex-col max-h-[85vh] shadow-card ${dragOverStatusId === status.id && draggedTaskId && listTasks.find(t => t.id === draggedTaskId)?.statusId !== status.id ? 'border-primary border-2 bg-primary/5' : ''}`}
                  onDragOver={(e) => handleStatusDragOver(e, status.id)}
                  onDragLeave={(e) => handleStatusDragLeave(e, status.id)}
                  onDrop={(e) => handleStatusDrop(e, status.id)}
                >
                  <div className="flex items-center justify-between pb-3 border-b border-border mb-3 shrink-0">
                    <div className="flex items-center gap-2 truncate">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: status.color }}></span>
                      <h4 className="text-xs font-bold text-foreground uppercase tracking-wide truncate">{status.name}</h4>
                      <span className="text-[10px] bg-secondary text-muted-foreground font-mono px-1.5 py-0.5 rounded border border-border">{statusTasks.length}</span>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-2 mb-3 pr-1 min-h-[150px]">                      {statusTasks.map(task => {
                      const isLocked = isLockedByOther(task.id);
                      const hasUnreadNotesKanban = unreadNotesByTask.has(task.id);
                      return (
                        <div 
                          key={task.id}
                          draggable={!isLocked}
                          onDragStart={(e) => handleTaskDragStart(e, task.id)}
                          onDragEnd={handleTaskDragEnd}
                          onDragOver={(e) => handleTaskDragOver(e, status.id, task.id)}
                          onClick={() => setSelectedTask(task.id)}
                          className={`relative bg-card hover:bg-accent/50 p-3 rounded-lg border hover:border-bento-blue/40 transition-all ${selectedTaskId === task.id ? 'border-bento-blue ring-1 ring-bento-blue/40' : 'border-border'} ${isLocked ? 'cursor-not-allowed' : 'cursor-grab'} ${draggedTaskId === task.id ? 'opacity-50' : ''} group shadow-card flex flex-col gap-2.5`}
                        >
                          {draggedTaskId && dropAt?.statusId === status.id && dropAt.taskId === task.id && (
                            <span
                              className={`absolute left-1 right-1 h-0.5 rounded-full bg-primary pointer-events-none ${
                                dropAt.side === 'before' ? '-top-[5px]' : '-bottom-[5px]'
                              }`}
                            />
                          )}
                          <div className="flex items-center justify-between gap-2.5">
                            <span className="text-[9px] font-mono text-muted-foreground font-bold">{task.taskCode}</span>
                            <div className="flex items-center gap-1">
                              <EffortBadge effort={task.effort} compact />
                              <span className={`text-[8px] font-bold uppercase px-1.5 py-0.5 rounded border ${getPriorityBadgeColor(task.priority)}`}>
                                {getPriorityLabel(task.priority)}
                              </span>
                            </div>
                          </div>
                          <h5 className={`text-xs font-semibold text-foreground group-hover:text-bento-blue leading-snug break-words inline-flex items-center gap-1.5 ${
                            status.isCompleted ? 'line-through text-muted-foreground' : ''
                          }`}>
                            {task.title}
                            {hasUnreadNotesKanban && (
                              <span className="w-1.5 h-1.5 rounded-full bg-bento-blue shrink-0 animate-pulse" data-tooltip="Tiene notas sin leer" />
                            )}
                          </h5>
                          {isLocked && (
                            <span className="text-[8px] text-bento-yellow bg-bento-yellow-light p-1 rounded font-semibold inline-flex items-center gap-1 border border-border">
                              <FolderLock className="w-2.5 h-2.5" /> En edición: @{locks[task.id].username}
                            </span>
                          )}
                          <div className="flex items-center justify-between border-t border-border pt-2 shrink-0">
                            {task.subtasks.length > 0 ? (
                              <span className="text-[9px] text-muted-foreground font-mono">
                                ✓ {task.subtasks.filter(s => s.isCompleted).length}/{task.subtasks.length}
                              </span>
                            ) : <span />}
                            <div className="flex items-center gap-1.5">
                              {task.dueDate && (
                                <span className="text-[9px] text-muted-foreground font-semibold flex items-center gap-0.5">
                                  <Clock className="w-2.5 h-2.5" /> {task.dueDate.replace(/^\d{4}-/, '')}
                                </span>
                              )}
                              <AssigneePicker task={task} size="sm" disabled={isLockedByOther(task.id)} />
                            </div>
                          </div>
                          <div className="border-t border-border pt-2 shrink-0 flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <span className="text-[8px] text-muted-foreground mr-1.5">Mover a:</span>
                            {activeList.statuses.filter(s => s.id !== status.id).map(s => (
                              <button
                                key={s.id}
                                onClick={(e) => { e.stopPropagation(); updateTask({ ...task, statusId: s.id }); }}
                                className="w-3 h-3 rounded-full hover:scale-110 active:scale-95 transition-transform"
                                style={{ backgroundColor: s.color }}
                                data-tooltip={`Mover a ${s.name}`}
                              />
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <button 
                    onClick={() => setBulkDialog({ initialText: '', statusId: status.id })}
                    className="w-full py-1.5 bg-secondary hover:bg-accent text-muted-foreground hover:text-foreground border border-border text-xs rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer font-bold leading-none shadow-card"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    Crear tarea
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'table' && (
          <div className="bg-card border border-border rounded-xl overflow-hidden shadow-card">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border bg-secondary text-muted-foreground font-bold">
                    <th className="p-3 font-mono font-bold w-16 text-center">Código</th>
                    <th className="p-3">Título de la Tarea</th>
                    <th className="p-3 w-36">Estado</th>
                    <th className="p-3 w-28">Vencimiento</th>
                    <th className="p-3 w-28">Prioridad</th>
                    <th className="p-3 w-28">Esfuerzo</th>
                    <th className="p-3 w-32">Asignados</th>
                    <th className="p-3 w-16 text-center">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-card">
                  {listTasks.map(task => {
                    const isLocked = isLockedByOther(task.id);
                    const hasUnreadNotesTable = unreadNotesByTask.has(task.id);
                    return (
                      <tr key={task.id} className={`hover:bg-accent/50 transition-colors group ${selectedTaskId === task.id ? 'bg-accent/70' : ''}`}>
                        <td className="p-3 font-mono text-[10px] font-bold text-muted-foreground text-center">
                          {task.taskCode}
                        </td>
                        <td className="p-3">
                          <button onClick={() => setSelectedTask(task.id)} className="font-semibold text-foreground hover:text-bento-blue text-left truncate hover:underline block cursor-pointer">
                            <span className="inline-flex items-center gap-1.5">
                              {task.title}
                              {hasUnreadNotesTable && (
                                <span className="w-1.5 h-1.5 rounded-full bg-bento-blue shrink-0 animate-pulse" data-tooltip="Tiene notas sin leer" />
                              )}
                            </span>
                          </button>
                          {isLocked && (
                            <span className="text-[8px] bg-bento-yellow-light text-bento-yellow rounded px-1.5 py-0.5 mt-0.5 inline-block border border-border">
                              🔒 @{locks[task.id].username} editando
                            </span>
                          )}
                        </td>
                        <td className="p-3">
                          <CustomSelect
                            size="sm"
                            className="inline-flex min-w-[100px]"
                            value={task.statusId}
                            onChange={(value) => updateTask({ ...task, statusId: value })}
                            options={activeList.statuses.map(s => ({ value: s.id, label: s.name.replace(/[^\w\s/]/g, '') }))}
                          />
                        </td>
                        <td className="p-3">
                          <input type="date" className="form-date bg-card border border-input text-foreground rounded px-2 py-0.5 text-[10px] focus:outline-none" value={task.dueDate || ''} onChange={(e) => updateTask({ ...task, dueDate: e.target.value })} />
                        </td>
                        <td className="p-3">
                          <CustomSelect
                            size="sm"
                            className="inline-flex min-w-[80px]"
                            value={task.priority}
                            onChange={(value) => updateTask({ ...task, priority: value as Task['priority'] })}
                            options={[
                              { value: 'low', label: 'Baja' },
                              { value: 'medium', label: 'Media' },
                              { value: 'high', label: 'Alta' },
                              { value: 'urgent', label: 'Urgente' },
                            ]}
                            renderValue={(option) => (
                              <span className="uppercase font-bold tracking-wider">{option.label}</span>
                            )}
                            renderOption={(option, selected) => (
                              <span className={`${selected ? 'font-bold' : ''} uppercase tracking-wider text-[10px]`}>{option.label}</span>
                            )}
                          />
                        </td>
                        <td className="p-3">
                          <CustomSelect
                            size="sm"
                            className="inline-flex min-w-[90px]"
                            value={task.effort ?? ''}
                            onChange={(value) => updateTask({ ...task, effort: (value || undefined) as Task['effort'] })}
                            options={EFFORT_OPTIONS}
                          />
                        </td>
                        <td className="p-3">
                          <AssigneePicker task={task} emptyLabel="Libre" disabled={isLockedByOther(task.id)} />
                        </td>
                        <td className="p-3 text-center">
                          <button 
                            onClick={async () => { const ok = await confirm({ title: 'Eliminar tarea', message: '¿Eliminar esta tarea de forma permanente? Esta acción no se puede deshacer.', confirmLabel: 'Eliminar', variant: 'danger' }); if (ok) deleteTask(task.id); }}
                            className="p-1 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded transition-colors cursor-pointer"
                            data-tooltip="Eliminar"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {listTasks.length === 0 && (
                    <tr><td colSpan={8} className="p-6 text-center text-muted-foreground italic text-xs">No hay tareas en esta lista. Usa el campo de arriba para crear una.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <SettingsPanel activeList={activeList} updateListConfig={updateListConfig} deleteList={deleteList} />
        )}
      </div>
    </div>
  );
}

/* ====== Settings Panel Sub-component ====== */

const STATUS_COLORS = ['#d1d5db', '#2563eb', '#eab308', '#10b981', '#ef4444', '#8b5cf6', '#f97316', '#06b6d4', '#ec4899'];

const PRESET_COLORS = [
  '#8b5cf6', '#6366f1', '#3b82f6', '#06b6d4', '#10b981', '#22c55e', '#eab308', '#f97316',
  '#ef4444', '#ec4899', '#d946ef', '#b8860b', '#6b7280', '#374151'
];

function ColorSwatchPicker({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  const customInputRef = React.useRef<HTMLInputElement>(null);

  const handleCustomClick = () => {
    if (customInputRef.current) {
      customInputRef.current.click();
    }
  };

  const isPreset = PRESET_COLORS.includes(value.toLowerCase());

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {PRESET_COLORS.map(color => (
        <button
          key={color}
          type="button"
          onClick={() => onChange(color)}
          className={`w-6 h-6 rounded-full border-2 transition-all cursor-pointer shrink-0 hover:scale-110 ${
            value.toLowerCase() === color ? 'border-foreground ring-2 ring-ring ring-offset-1 ring-offset-background scale-110' : 'border-transparent hover:border-muted-foreground/50'
          }`}
          style={{ backgroundColor: color }}
          data-tooltip={color}
        />
      ))}
      {/* Custom color button */}
      <div className="relative">
        <button
          type="button"
          onClick={handleCustomClick}
          className={`w-6 h-6 rounded-full border-2 border-dashed transition-all cursor-pointer shrink-0 hover:scale-110 flex items-center justify-center ${
            !isPreset ? 'border-foreground ring-2 ring-ring ring-offset-1 ring-offset-background scale-110' : 'border-muted-foreground/50 hover:border-muted-foreground'
          }`}
          style={!isPreset ? { backgroundColor: value } : undefined}
          data-tooltip="Color personalizado"
        >
          {isPreset && <Plus className="w-3 h-3 text-muted-foreground" />}
        </button>
        <input
          ref={customInputRef}
          type="color"
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    </div>
  );
}

function ColorSwatchPickerCompact({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  const [open, setOpen] = useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const customInputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  const isPreset = PRESET_COLORS.includes(value.toLowerCase());

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-5 h-5 rounded-full border-2 border-border cursor-pointer shrink-0 hover:scale-110 transition-all"
        style={{ backgroundColor: value }}
        data-tooltip="Cambiar color"
      />
      {open && (
        <div className="absolute z-50 top-7 left-0 bg-card border border-border rounded-xl p-2.5 shadow-xl min-w-[180px]">
          <div className="flex items-center gap-1.5 flex-wrap">
            {PRESET_COLORS.map(color => (
              <button
                key={color}
                type="button"
                onClick={() => { onChange(color); setOpen(false); }}
                className={`w-5 h-5 rounded-full border-2 transition-all cursor-pointer shrink-0 hover:scale-110 ${
                  value.toLowerCase() === color ? 'border-foreground ring-2 ring-ring ring-offset-1 ring-offset-background scale-110' : 'border-transparent hover:border-muted-foreground/50'
                }`}
                style={{ backgroundColor: color }}
                data-tooltip={color}
              />
            ))}
            {/* Custom color */}
            <div className="relative">
              <button
                type="button"
                onClick={() => customInputRef.current?.click()}
                className={`w-5 h-5 rounded-full border-2 border-dashed transition-all cursor-pointer shrink-0 hover:scale-110 flex items-center justify-center ${
                  !isPreset ? 'border-foreground ring-2 ring-ring ring-offset-1 ring-offset-background scale-110' : 'border-muted-foreground/50 hover:border-muted-foreground'
                }`}
                style={!isPreset ? { backgroundColor: value } : undefined}
                data-tooltip="Color personalizado"
              >
                {isPreset && <Plus className="w-2.5 h-2.5 text-muted-foreground" />}
              </button>
              <input
                ref={customInputRef}
                type="color"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                value={value}
                onChange={(e) => onChange(e.target.value)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SettingsPanel({ activeList, updateListConfig, deleteList }: {
  activeList: TaskList;
  updateListConfig: (listId: string, name: string, color: string, statuses: TaskStatus[]) => Promise<void>;
  deleteList: (listId: string) => Promise<void>;
}) {
  const { toast, confirm } = useUI();
  const [listName, setListName] = useState(activeList.name);
  const [listColor, setListColor] = useState(activeList.color);
  const [statuses, setStatuses] = useState<TaskStatus[]>(activeList.statuses);
  const [newStatusName, setNewStatusName] = useState('');
  const [newStatusColor, setNewStatusColor] = useState('#6b7280');
  const [saving, setSaving] = useState(false);

  // Sync local state when active list changes (only on list switch, not on data updates)
  useEffect(() => {
    setListName(activeList.name);
    setListColor(activeList.color);
    setStatuses(activeList.statuses);
  }, [activeList.id]);

  const hasChanges = listName !== activeList.name || listColor !== activeList.color || JSON.stringify(statuses) !== JSON.stringify(activeList.statuses);

  const handleSave = async () => {
    if (!listName.trim()) return;
    setSaving(true);
    try {
      await updateListConfig(activeList.id, listName, listColor, statuses);
    } catch (e) {
      toast('Error al guardar configuración', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusNameChange = (statusId: string, newName: string) => {
    setStatuses(prev => prev.map(s => s.id === statusId ? { ...s, name: newName } : s));
  };

  const handleStatusColorChange = (statusId: string, newColor: string) => {
    setStatuses(prev => prev.map(s => s.id === statusId ? { ...s, color: newColor } : s));
  };

  const handleStatusCompletedToggle = (statusId: string) => {
    setStatuses(prev => prev.map(s => s.id === statusId ? { ...s, isCompleted: !s.isCompleted, isReview: false } : s));
  };

  const handleStatusReviewToggle = (statusId: string) => {
    setStatuses(prev => prev.map(s => s.id === statusId ? { ...s, isReview: !isReviewStatus(s) } : s));
  };

  const handleRemoveStatus = (statusId: string) => {
    if (statuses.length <= 1) {
      toast('Debe haber al menos un estado en la lista.', 'warning');
      return;
    }
    setStatuses(prev => prev.filter(s => s.id !== statusId));
  };

  // ── Reorder statuses by dragging the grip (pointer events: mouse and touch) ──
  const [draggingStatusId, setDraggingStatusId] = useState<string | null>(null);
  const statusRowRefs = React.useRef<Record<string, HTMLDivElement | null>>({});

  const moveStatus = (statusId: string, toIndex: number) => {
    setStatuses(prev => {
      const from = prev.findIndex(s => s.id === statusId);
      const to = Math.max(0, Math.min(prev.length - 1, toIndex));
      if (from === -1 || from === to) return prev;
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };

  const handleGripPointerDown = (e: React.PointerEvent<HTMLButtonElement>, statusId: string) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingStatusId(statusId);
  };

  const handleGripPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!draggingStatusId) return;
    // Target slot = number of other rows whose midpoint is above the pointer.
    let target = 0;
    for (const st of statuses) {
      if (st.id === draggingStatusId) continue;
      const rect = statusRowRefs.current[st.id]?.getBoundingClientRect();
      if (rect && e.clientY > rect.top + rect.height / 2) target++;
    }
    moveStatus(draggingStatusId, target);
  };

  const handleGripPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    setDraggingStatusId(null);
  };

  const handleGripKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, statusId: string, index: number) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    moveStatus(statusId, index + (e.key === 'ArrowUp' ? -1 : 1));
    // Keep focus on the moved row's grip.
    requestAnimationFrame(() => statusRowRefs.current[statusId]?.querySelector<HTMLButtonElement>('[data-status-grip]')?.focus());
  };

  const handleAddStatus = () => {
    if (!newStatusName.trim()) return;
    const newStatus: TaskStatus = {
      id: crypto.randomUUID().slice(0, 8),
      name: newStatusName.trim(),
      color: newStatusColor,
      isCompleted: false
    };
    setStatuses(prev => [...prev, newStatus]);
    setNewStatusName('');
    setNewStatusColor('#6b7280');
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="bg-card border border-border rounded-2xl p-5 shadow-card space-y-5">
        <h3 className="text-sm font-bold text-foreground font-heading">Configurar Lista</h3>
        <p className="text-xs text-muted-foreground">Edita el nombre, color de la lista y configura los estados del flujo de trabajo.</p>

        {/* List name and color */}
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Nombre de la Lista</label>
            <input 
              type="text"
              className="w-full bg-card border border-input rounded-lg px-3 py-2 text-xs text-foreground placeholder-muted-foreground focus:outline-none focus:border-ring focus:ring-1 focus:ring-ring"
              value={listName}
              onChange={(e) => setListName(e.target.value)}
              placeholder="Nombre de la lista..."
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Color de la Lista</label>
            <ColorSwatchPicker value={listColor} onChange={setListColor} />
          </div>
        </div>

        {/* Statuses editor */}
        <div className="space-y-3 pt-3 border-t border-border">
          <label className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block">Estados del Flujo de Trabajo</label>
          <p className="text-[10px] text-muted-foreground -mt-1.5">Arrastra para reordenar. Las tareas nuevas se crean en el primer estado. En un estado de revisión, la tarea pasa a sus revisores; al salir de él, vuelve a sus responsables.</p>
          
          <div className="space-y-2">
            {statuses.map((st, index) => (
              <div
                key={st.id}
                ref={(el) => { statusRowRefs.current[st.id] = el; }}
                className={`flex flex-wrap sm:flex-nowrap items-center gap-2 bg-secondary p-2.5 rounded-lg border transition-shadow ${
                  draggingStatusId === st.id ? 'border-ring shadow-card-hover relative z-10' : 'border-border'
                }`}
              >
                {/* Drag handle */}
                <button
                  type="button"
                  data-status-grip
                  onPointerDown={(e) => handleGripPointerDown(e, st.id)}
                  onPointerMove={handleGripPointerMove}
                  onPointerUp={handleGripPointerUp}
                  onPointerCancel={handleGripPointerUp}
                  onKeyDown={(e) => handleGripKeyDown(e, st.id, index)}
                  className={`p-0.5 -ml-1 rounded text-muted-foreground hover:text-foreground hover:bg-accent transition-colors shrink-0 touch-none ${
                    draggingStatusId === st.id ? 'cursor-grabbing text-foreground' : 'cursor-grab'
                  }`}
                  data-tooltip="Arrastrar para reordenar (o usar las flechas ↑ ↓)"
                  aria-label={`Reordenar estado ${st.name}`}
                >
                  <GripVertical className="w-4 h-4" />
                </button>

                {/* Color picker */}
                <ColorSwatchPickerCompact value={st.color} onChange={(c) => handleStatusColorChange(st.id, c)} />
                
                {/* Name input */}
                <input 
                  type="text"
                  className="flex-1 min-w-[60%] sm:min-w-0 bg-card border border-input rounded-lg px-2.5 py-1.5 text-xs text-foreground focus:outline-none focus:border-ring focus:ring-1 focus:ring-ring"
                  value={st.name}
                  onChange={(e) => handleStatusNameChange(st.id, e.target.value)}
                  placeholder="Nombre del estado"
                />
                
                {/* Review toggle (a finished task isn't in review) */}
                {!st.isCompleted && (
                  <button
                    type="button"
                    onClick={() => handleStatusReviewToggle(st.id)}
                    aria-pressed={isReviewStatus(st)}
                    className={`sm:ml-0 ml-auto px-2 py-1 rounded-lg text-[9px] font-bold uppercase tracking-wider border transition-colors cursor-pointer shrink-0 ${
                      isReviewStatus(st)
                        ? 'bg-bento-orange-light text-bento-orange border-bento-orange/30'
                        : 'bg-secondary text-muted-foreground border-border hover:border-bento-orange/50'
                    }`}
                    data-tooltip={isReviewStatus(st) ? 'En este estado, la tarea la tienen sus revisores' : 'Click para que en este estado la tarea pase a sus revisores'}
                  >
                    {isReviewStatus(st) ? '✓ Revisión' : 'Revisión'}
                  </button>
                )}

                {/* Is Completed toggle */}
                <button
                  type="button"
                  onClick={() => handleStatusCompletedToggle(st.id)}
                  className={`${st.isCompleted ? 'sm:ml-0 ml-auto' : ''} px-2 py-1 rounded-lg text-[9px] font-bold uppercase tracking-wider border transition-colors cursor-pointer shrink-0 ${
                    st.isCompleted
                      ? 'bg-bento-green-light text-bento-green border-bento-green/30'
                      : 'bg-secondary text-muted-foreground border-border hover:border-bento-green/50'
                  }`}
                  data-tooltip={st.isCompleted ? 'Este estado marca la tarea como terminada' : 'Click para marcar como estado de terminación'}
                >
                  {st.isCompleted ? '✓ Terminado' : 'Activo'}
                </button>

                {/* Remove status */}
                <button
                  type="button"
                  onClick={() => handleRemoveStatus(st.id)}
                  className="p-1 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded transition-colors cursor-pointer shrink-0"
                  data-tooltip="Eliminar estado"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Add new status */}
          <div className="flex items-center gap-2 pt-2">
            <ColorSwatchPickerCompact value={newStatusColor} onChange={setNewStatusColor} />
            <input 
              type="text"
              className="flex-1 bg-card border border-input rounded-lg px-2.5 py-1.5 text-xs text-foreground placeholder-muted-foreground focus:outline-none focus:border-ring focus:ring-1 focus:ring-ring"
              value={newStatusName}
              onChange={(e) => setNewStatusName(e.target.value)}
              placeholder="Nuevo estado..."
              onKeyDown={(e) => { if (e.key === 'Enter') handleAddStatus(); }}
            />
            <button
              type="button"
              onClick={handleAddStatus}
              disabled={!newStatusName.trim()}
              className="px-3 py-1.5 bg-primary hover:opacity-90 text-primary-foreground rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Agregar
            </button>
          </div>
        </div>

        {/* Save button */}
        <div className="flex gap-3 pt-3 border-t border-border">
          <button
            onClick={handleSave}
            disabled={!hasChanges || saving}
            className={`flex-1 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
              hasChanges
                ? 'bg-primary hover:opacity-90 text-primary-foreground shadow-card'
                : 'bg-secondary text-muted-foreground cursor-not-allowed'
            }`}
          >
            {saving ? 'Guardando...' : hasChanges ? 'Guardar Cambios' : 'Sin cambios'}
          </button>
        </div>

        {/* Delete list */}
        <button
          onClick={async () => { const ok = await confirm({ title: 'Eliminar lista', message: '¿Eliminar esta lista y todas sus tareas asociadas? Esta acción es irreversible.', confirmLabel: 'Eliminar', variant: 'danger' }); if (ok) deleteList(activeList.id); }}
          className="w-full bg-destructive/10 hover:bg-destructive/20 text-destructive border border-destructive/30 rounded-xl py-2 text-xs font-semibold transition-colors cursor-pointer"
        >
          Eliminar lista completa
        </button>
      </div>
    </div>
  );
}
