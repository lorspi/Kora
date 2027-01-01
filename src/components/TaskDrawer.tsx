/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { useUI } from '../lib/ui';
import { useProjectStore } from '../store';
import { Task, SystemUser } from '../types';
import { MarkdownPreview } from '../lib/markdown';
import { RichText, mentionedUserIds, openDocKeepingTask, openRefRoute, taskRoute } from '../lib/richText';
import MentionTextarea from './MentionTextarea';
import { Backlinks } from './Backlinks';
import MobileNotesDrawer from './MobileNotesDrawer';
import CustomSelect from './CustomSelect';
import { Dropdown } from './Dropdown';
import { splitLeadingEmoji } from '../lib/emoji';
import { EffortMeter, EFFORT_LEVELS, EFFORT_OPTIONS } from '../lib/effort';
import {
  X,
  Trash as Trash2,
  UserPlus,
  Tag as Tags,
  Paperclip,
  CalendarBlank as Calendar,
  WarningCircle as AlertCircle,
  LockKey as FolderLock,
  Play,
  CheckSquare,
  ChatText as MessageSquare,
  PaperPlaneRight as Send,
  Link,
  Plus,
  Compass,
  FileImage,
  Clock,
  LockKeyOpen as Unlock,
  ShieldWarning as ShieldAlert,
  PencilSimple as Pencil,
  Check,
  GearSix as Settings2
} from '@phosphor-icons/react';
import { UserAvatar } from './UserAvatar';
import { isReviewStatus, taskTurn } from '../lib/review';

type TaskDetailTab = 'details' | 'subtasks' | 'dependencies';

/** Width of the task panel (desktop), remembered in this browser. */
const PANEL_WIDTH_KEY = 'kora-task-panel-width';
const MIN_PANEL_WIDTH = 380;
const defaultPanelWidth = () => Math.round(Math.min(Math.max(window.innerWidth * 0.42, 440), 900));
const clampPanelWidth = (w: number) => Math.round(Math.min(Math.max(w, MIN_PANEL_WIDTH), Math.max(MIN_PANEL_WIDTH, window.innerWidth - 480)));

export default function TaskDrawer() {
  const { toast, confirm } = useUI();
  const { 
    tasks, 
    selectedTaskId, 
    setSelectedTask, 
    lists, 
    users, 
    activeUser, 
    updateTask, 
    moveTaskToList,
    deleteTask, 
    addSubtask, 
    toggleSubtask, 
    deleteSubtask, 
    addComment, 
    editComment,
    deleteComment,
    markNoteAsRead,
    uploadAttachment, 
    resolveAttachmentUrl,
    lockTask,
    unlockTask,
    locks,
    logs,
    docs
  } = useProjectStore();

  const task = tasks.find(t => t.id === selectedTaskId);
  const activeList = lists.find(l => l?.id === task?.listId);

  // Width chosen by dragging the edge (remembered); until then it follows the window.
  const [userWidth, setUserWidth] = useState<number | null>(() => {
    try {
      const saved = Number(localStorage.getItem(PANEL_WIDTH_KEY));
      if (saved > 0) return saved;
    } catch { /* storage unavailable */ }
    return null;
  });
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth);
  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const panelWidth = userWidth !== null ? clampPanelWidth(userWidth) : defaultPanelWidth();
  void viewportWidth; // re-render on resize so the width above follows the window
  const panelWidthRef = useRef(panelWidth);
  panelWidthRef.current = panelWidth;
  const setPanelWidth = (w: number | null) => setUserWidth(w);

  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = panelWidthRef.current;
    const prevCursor = document.body.style.cursor;
    const prevSelect = document.body.style.userSelect;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    const onMove = (ev: PointerEvent) => {
      const w = clampPanelWidth(startWidth + (startX - ev.clientX));
      panelWidthRef.current = w;
      setPanelWidth(w);
    };
    const onUp = () => {
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerup', onUp);
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevSelect;
      try {
        localStorage.setItem(PANEL_WIDTH_KEY, String(panelWidthRef.current));
      } catch { /* storage unavailable */ }
    };
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onUp);
  };

  const [isLockedByOther, setIsLockedByOther] = useState(false);
  const [lockingUser, setLockingUser] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [newSub, setNewSub] = useState('');
  const [newTag, setNewTag] = useState('');
  const [newComment, setNewComment] = useState('');
  const [commentFiles, setCommentFiles] = useState<{ path: string; name: string; url: string; type: 'image' | 'video' }[]>([]);
  const [resolvedMedia, setResolvedMedia] = useState<Record<string, string>>({});
  const [previewMediaUrl, setPreviewMediaUrl] = useState<string | null>(null);
  const [previewMediaType, setPreviewMediaType] = useState<'image' | 'video'>('image');
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [detailTab, setDetailTab] = useState<TaskDetailTab>('details');
  const [activityTab, setActivityTab] = useState<'activity' | 'notes'>('notes');
  const [isEditingDesc, setIsEditingDesc] = useState(false);
  const commentTextareaRef = useRef<HTMLTextAreaElement>(null);

  const heartbeatTimer = useRef<any>(null);
  const locksRef = useRef(locks);
  const descTextareaRef = useRef<HTMLTextAreaElement>(null);
  const notesScrollRef = useRef<HTMLDivElement>(null);
  const activityScrollRef = useRef<HTMLDivElement>(null);
  locksRef.current = locks;

  // Auto-scroll notes/activity to bottom when task, tab, or content changes
  // Uses scrollIntoView on the last child for precision, plus setTimeout fallback
  // to catch async content (e.g. images loading) that shifts layout after render
  const scrollToBottom = (el: HTMLDivElement | null) => {
    if (!el) return;
    const doScroll = () => {
      const last = el.lastElementChild as HTMLElement | null;
      if (last) {
        last.scrollIntoView({ block: 'end', behavior: 'instant' });
      } else {
        el.scrollTop = el.scrollHeight;
      }
    };
    requestAnimationFrame(() => requestAnimationFrame(doScroll));
    setTimeout(doScroll, 150);
  };

  useEffect(() => {
    if (activityTab === 'notes') {
      scrollToBottom(notesScrollRef.current);
    } else if (activityTab === 'activity') {
      scrollToBottom(activityScrollRef.current);
    }
  }, [task?.id, activityTab, logs.length]);

  // Update locked-by-other status reactively when locks change
  useEffect(() => {
    if (!selectedTaskId || !activeUser) return;
    const activeLock = locks[selectedTaskId];
    const now = Date.now();
    if (activeLock && activeLock.userId !== activeUser.id && activeLock.expiresAt > now) {
      setIsLockedByOther(true);
      setLockingUser(activeLock.username);
    } else {
      setIsLockedByOther(false);
      setLockingUser(null);
    }
  }, [selectedTaskId, activeUser?.id, locks]);

  // Acquire lock and set up heartbeat interval (only re-runs when task/user changes)
  useEffect(() => {
    if (!selectedTaskId || !activeUser) return;
    const acquireLock = async () => {
      const activeLock = locksRef.current[selectedTaskId];
      const now = Date.now();
      if (!activeLock || activeLock.userId === activeUser.id || activeLock.expiresAt <= now) {
        await lockTask(selectedTaskId);
      }
    };
    acquireLock();
    // Renew well before TASK_LOCK_TTL runs out (each renewal is a read and a write).
    heartbeatTimer.current = setInterval(acquireLock, 20000);
    return () => {
      if (heartbeatTimer.current) clearInterval(heartbeatTimer.current);
      unlockTask(selectedTaskId);
    };
  }, [selectedTaskId, activeUser?.id]);

  useEffect(() => {
    if (!task) return;
    setTitle(task.title);
    setDesc(task.description || '');
    setDetailTab('details');
    setIsEditingDesc(false);
  }, [task?.id]);

  useEffect(() => {
    if (!selectedTaskId) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (previewMediaUrl) {
        setPreviewMediaUrl(null);
        return;
      }
      setSelectedTask(null);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedTaskId, previewMediaUrl, setSelectedTask]);

  useEffect(() => {
    if (!task) return;
    const taskLogs = logs.filter(l => l.taskId === task.id);
    taskLogs.forEach(log => {
      if (log.comment?.attachments) {
        log.comment.attachments.forEach(async (path) => {
          if (resolvedMedia[path]) return;
          const url = await resolveAttachmentUrl(path);
          if (url) setResolvedMedia(prev => ({ ...prev, [path]: url }));
        });
      }
    });
  }, [task?.id, logs]);

  if (!task || !activeList) return null;

  const taskLogs = logs.filter(l => l.taskId === task.id);
  // Mentions (@usuario) and document links in the description and notes.
  const richCtx = { users, docs, activeUserId: activeUser?.id };
  const openDoc = (docId: string) => openDocKeepingTask(docId, task.taskCode);

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() && commentFiles.length === 0) return;
    try {
      const filePaths = commentFiles.map(f => f.path);
      await addComment(task.id, newComment, filePaths);
      setNewComment('');
      cleanupCommentFiles();
    } catch (e) {
      toast('Error al publicar comentario', 'error');
    }
  };

  const cleanupCommentFiles = () => {
    commentFiles.forEach((file) => {
      try {
        URL.revokeObjectURL(file.url);
      } catch {
        // ignore
      }
    });
    setCommentFiles([]);
  };

  const removeCommentFile = (path: string) => {
    setCommentFiles((prev) => {
      const next = prev.filter((file) => file.path !== path);
      const removed = prev.find((file) => file.path === path);
      if (removed) {
        try {
          URL.revokeObjectURL(removed.url);
        } catch {
          // ignore
        }
      }
      return next;
    });
  };

  const addCommentFilesFromFile = async (file: File) => {
    const { path, name } = await uploadAttachment(file);
    const url = URL.createObjectURL(file);
    const type = file.type.startsWith('video/') ? 'video' : 'image';
    setCommentFiles((prev) => [...prev, { path, name, url, type }]);
  };

  const handleCommentAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    try {
      await Promise.all(files.map(addCommentFilesFromFile));
    } catch (err: any) {
      toast('No se pudo subir archivo: ' + err.message, 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleCommentPaste = async (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const clipboardItems = Array.from(e.clipboardData.items || []);
    const imageItems = clipboardItems.filter((item) => item.type.startsWith('image/'));
    if (imageItems.length === 0) return;

    e.preventDefault();

    try {
      const files = imageItems
        .map((item) => item.getAsFile())
        .filter((file): file is File => !!file);
      await Promise.all(files.map(addCommentFilesFromFile));
      commentTextareaRef.current?.focus();
    } catch (err: any) {
      toast('No se pudo pegar la imagen: ' + err.message, 'error');
    }
  };

  const getDependencyBlockerTask = () => {
    for (const depId of task.dependencies) {
      const depTask = tasks.find(t => t.id === depId);
      if (depTask) {
        const depList = lists.find(l => l.id === depTask.listId);
        const depStatus = depList?.statuses.find(s => s.id === depTask.statusId);
        if (depStatus && !depStatus.isCompleted) return depTask;
      }
    }
    return null;
  };

  const blockerTask = getDependencyBlockerTask();

  // Who does the task and, in lists with a review status, who reviews it
  const peopleGroups: { role: 'assignees' | 'reviewers'; title: string }[] = [{ role: 'assignees', title: 'Equipo Responsable' }];
  if (activeList?.statuses.some(isReviewStatus) || task.reviewers?.length) peopleGroups.push({ role: 'reviewers', title: 'Revisores' });
  const currentStatus = activeList?.statuses.find(s => s.id === task.statusId);
  const turn = taskTurn(task, currentStatus, new Set(users.map(u => u.id)));
  const turnRole = task.reviewers?.length && turn.people.length && !currentStatus?.isCompleted ? turn.role : null;

  const handleTitleBlur = () => {
    if (title.trim() && title !== task.title) updateTask({ ...task, title: title.trim() });
  };

  const handleDescBlur = () => {
    if (desc !== task.description) updateTask({ ...task, description: desc });
    setIsEditingDesc(false);
  };

  const handleDescPreviewClick = () => {
    if (isLockedByOther) return;
    setIsEditingDesc(true);
    requestAnimationFrame(() => {
      descTextareaRef.current?.focus();
      descTextareaRef.current?.setSelectionRange(desc.length, desc.length);
    });
  };

  const handleTogglePerson = (role: 'assignees' | 'reviewers', userId: string) => {
    const ids = task[role] ?? [];
    updateTask({ ...task, [role]: ids.includes(userId) ? ids.filter(id => id !== userId) : [...ids, userId] });
  };

  const handleToggleDependency = (otherTaskId: string) => {
    const dependencies = task.dependencies.includes(otherTaskId) ? task.dependencies.filter(id => id !== otherTaskId) : [...task.dependencies, otherTaskId];
    updateTask({ ...task, dependencies });
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTag.trim()) return;
    const cleaned = newTag.trim();
    if (!task.tags.includes(cleaned)) updateTask({ ...task, tags: [...task.tags, cleaned] });
    setNewTag('');
  };

  const handleRemoveTag = (tagName: string) => {
    updateTask({ ...task, tags: task.tags.filter(t => t !== tagName) });
  };

  const closeDrawer = () => setSelectedTask(null);

  return (
    <aside
      id="task-drawer-panel"
      aria-label={`Tarea ${task.taskCode}`}
      // Below lg: full screen over the app. From lg: a resizable column to the right
      // of the open view, so other tasks stay a click away.
      className="@container fixed inset-0 z-40 lg:relative lg:z-auto lg:inset-auto lg:shrink-0 lg:w-(--task-panel-w) lg:max-w-[calc(100vw-480px)] bg-card lg:border-l border-border h-full flex flex-col select-none font-body animate-fade-in"
      style={{ ['--task-panel-w' as any]: `${panelWidth}px` }}
    >
      {/* Drag the left edge to resize the panel (desktop) */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Cambiar el ancho del panel"
        onPointerDown={startResize}
        onDoubleClick={() => {
          setPanelWidth(null);
          try {
            localStorage.removeItem(PANEL_WIDTH_KEY);
          } catch { /* storage unavailable */ }
        }}
        className="hidden lg:block absolute left-0 inset-y-0 -translate-x-1/2 w-2 z-10 cursor-col-resize group/resize"
        data-tooltip="Arrastra para cambiar el ancho (doble clic: restablecer)"
      >
        <div className="mx-auto h-full w-0.5 bg-transparent group-hover/resize:bg-bento-blue/60 transition-colors" />
      </div>
      <div className="relative flex-1 min-h-0 flex flex-col">
        
        {isLockedByOther && (
          <div className="bg-bento-yellow-light border-b border-border p-3 flex items-center gap-2.5 text-bento-yellow text-xs shrink-0 select-none">
            <ShieldAlert className="w-5 h-5 shrink-0" />
            <div className="flex-1 font-semibold">
              Tarea de solo lectura: @{lockingUser} está editando este archivo desde otra terminal ahora mismo.
            </div>
          </div>
        )}

        {/* Task Header ribbon */}
        <div className="p-4 border-b border-border flex items-center justify-between shrink-0 bg-card">
          <div className="flex items-center gap-2 min-w-0">
            <Dropdown
              value={activeList.id}
              options={lists.map((l) => {
                const { icon, label } = splitLeadingEmoji(l.name);
                return {
                  value: l.id,
                  label,
                  icon: icon ? (
                    <span className="w-3.5 shrink-0 flex items-center justify-center text-xs leading-none" aria-hidden="true">{icon}</span>
                  ) : (
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: l.color }} />
                  ),
                };
              })}
              onChange={async (listId) => {
                if (listId === activeList.id) return;
                try {
                  await moveTaskToList(task.id, listId);
                  toast(`Tarea movida a "${lists.find((l) => l.id === listId)?.name ?? 'la lista'}"`, 'success');
                } catch {
                  toast('No se pudo mover la tarea', 'error');
                }
              }}
              disabled={isLockedByOther}
              align="left"
              size="sm"
              className="font-bold text-muted-foreground hover:text-foreground max-w-56"
              menuClassName="w-56 max-h-72 overflow-y-auto"
              optionClassName=""
              title="Mover a otra lista"
              ariaLabel="Lista de la tarea"
            />
            <span className="text-[10px] bg-secondary border border-border font-bold font-mono text-muted-foreground px-2 py-1 rounded truncate">
              {task.taskCode}
            </span>
            {blockerTask && (
              <span className="text-[9px] bg-destructive/20 text-destructive border border-destructive/40 px-2 py-0.5 rounded-full font-mono flex items-center gap-1">
                ⚠️ BLOQUEADA POR {blockerTask.taskCode}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button onClick={async () => { const ok = await confirm({ title: 'Eliminar tarea', message: '¿Eliminar definitivamente este archivo JSON de tarea? Esta acción no se puede deshacer.', confirmLabel: 'Eliminar', variant: 'danger' }); if (ok) deleteTask(task.id); }} disabled={isLockedByOther} className="p-1.5 hover:bg-accent rounded-lg text-muted-foreground hover:text-destructive transition-colors disabled:opacity-30 cursor-pointer" data-tooltip="Eliminar tarea">
              <Trash2 className="w-4 h-4" />
            </button>
            <button onClick={closeDrawer} className="p-1.5 hover:bg-accent rounded-lg text-muted-foreground hover:text-foreground transition-colors cursor-pointer" data-tooltip="Cerrar detalles">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Dual Layout Main scroll body (side by side when the panel is wide enough) */}
        <div className="flex-1 overflow-hidden flex flex-col @3xl:flex-row">
          
          {/* Column Left */}
          <div className="flex-1 overflow-y-auto p-4 @lg:p-6 pb-16 @3xl:pb-6 space-y-6 @3xl:border-r border-border bg-card">
            
            {blockerTask && (
              <div className="p-3.5 bg-destructive/20 border border-destructive/40 rounded-xl text-destructive text-xs">
                ⚠️ <strong>Esta tarea está bloqueada:</strong> No puedes avanzar libremente hasta completar <strong className="underline font-mono">{blockerTask.taskCode} ({blockerTask.title})</strong>.
              </div>
            )}

            <div className="space-y-1">
              <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Nombre de la Tarea</span>
              <input 
                type="text" disabled={isLockedByOther}
                className="w-full bg-transparent border-0 text-lg font-bold text-foreground hover:bg-accent focus:bg-card px-2 py-1 rounded-lg focus:outline-none focus:ring-1 focus:ring-ring transition-colors font-heading"
                value={title} onChange={(e) => setTitle(e.target.value)} onBlur={handleTitleBlur}
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between items-center text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
                <span>Descripción</span>
                <span className="text-[9px] font-mono">Soporta texto plano / Markdown</span>
              </div>
              {isEditingDesc && !isLockedByOther ? (
                <MentionTextarea
                  ref={descTextareaRef}
                  disabled={isLockedByOther}
                  className="w-full bg-card border border-input rounded-xl p-4 text-xs text-foreground placeholder-muted-foreground focus:outline-none focus:border-ring focus:ring-1 focus:ring-ring transition-colors h-44 font-body leading-relaxed shadow-card resize-y"
                  placeholder="Ingresa los requerimientos, detalles o adjuntos en formato libre..."
                  value={desc}
                  onValueChange={setDesc}
                  onBlur={handleDescBlur}
                  docs={docs}
                  showHint
                />
              ) : (
                <div
                  role="button"
                  tabIndex={isLockedByOther ? -1 : 0}
                  onClick={(e) => {
                    // A document link opens the document (the task stays open beside it).
                    const ref = (e.target as HTMLElement).closest('[data-doc-ref]');
                    if (ref) {
                      e.preventDefault();
                      openDoc(ref.getAttribute('data-doc-ref') || '');
                      return;
                    }
                    const taskRef = (e.target as HTMLElement).closest('[data-task-ref]');
                    if (taskRef) {
                      e.preventDefault();
                      openRefRoute(taskRoute(taskRef.getAttribute('data-task-ref') || ''));
                      return;
                    }
                    handleDescPreviewClick();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleDescPreviewClick();
                    }
                  }}
                  className={`w-full bg-card border border-input rounded-xl p-4 min-h-44 shadow-card overflow-y-auto ${
                    isLockedByOther ? 'cursor-default' : 'cursor-text hover:border-ring/60'
                  }`}
                >
                  <MarkdownPreview
                    content={desc}
                    richText={richCtx}
                    emptyMessage="Ingresa los requerimientos, detalles o adjuntos en formato libre..."
                  />
                </div>
              )}
            </div>

            <Backlinks key={task.id} target={{ kind: 'task', code: task.taskCode }} inline />

            {/* Task detail tabs */}
            <div className="bg-secondary rounded-xl border border-border overflow-hidden">
              <div className="flex gap-4 px-4 text-xs font-semibold text-muted-foreground border-b border-border">
                {([
                  { id: 'details' as const, label: 'Detalles', icon: Settings2 },
                  { id: 'subtasks' as const, label: 'Subtareas', icon: CheckSquare },
                  { id: 'dependencies' as const, label: 'Dependencias', icon: Link },
                ]).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDetailTab(id)}
                    className={`py-3 flex items-center gap-1.5 cursor-pointer transition-colors border-b-2 -mb-px ${
                      detailTab === id ? 'border-primary text-foreground font-bold' : 'border-transparent hover:text-foreground'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                ))}
              </div>

              <div className="p-4">
                {detailTab === 'details' && (
                  <div className="grid grid-cols-1 @md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Estado de Tarea</span>
                      <CustomSelect
                        disabled={isLockedByOther}
                        className="w-full"
                        value={task.statusId}
                        onChange={(value) => updateTask({ ...task, statusId: value })}
                        options={activeList.statuses.map(s => ({ value: s.id, label: s.name }))}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Prioridad</span>
                      <CustomSelect
                        disabled={isLockedByOther}
                        className="w-full"
                        value={task.priority}
                        onChange={(value) => updateTask({ ...task, priority: value as Task['priority'] })}
                        options={[
                          { value: 'low', label: 'Baja' },
                          { value: 'medium', label: 'Media' },
                          { value: 'high', label: 'Alta' },
                          { value: 'urgent', label: 'Urgente' },
                        ]}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
                        Nivel de esfuerzo <span className="normal-case font-semibold tracking-normal">(opcional)</span>
                      </span>
                      <CustomSelect
                        disabled={isLockedByOther}
                        className="w-full"
                        value={task.effort ?? ''}
                        onChange={(value) => updateTask({ ...task, effort: (value || undefined) as Task['effort'] })}
                        options={EFFORT_OPTIONS}
                        renderOption={(option, selected) => {
                          const level = EFFORT_LEVELS.find((l) => l.value === option.value);
                          return (
                            <span className="flex items-center gap-2 min-w-0">
                              {level ? <EffortMeter effort={level.value} /> : <span className="w-4.75" />}
                              <span className="min-w-0">
                                <span className={`block ${selected ? 'font-bold' : ''}`}>{option.label}</span>
                                {level && <span className="block text-[10px] text-muted-foreground">{level.description}</span>}
                              </span>
                            </span>
                          );
                        }}
                        renderValue={(option) => (
                          <span className="flex items-center gap-2">
                            {option.value && <EffortMeter effort={option.value as Task['effort']} />}
                            <span className={option.value ? '' : 'text-muted-foreground'}>{option.label}</span>
                          </span>
                        )}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Fecha Límite</span>
                      <input type="date" disabled={isLockedByOther} className="form-date w-full bg-card border border-input text-xs text-foreground py-2 pl-3 rounded-xl focus:outline-none focus:border-ring shadow-card" value={task.dueDate || ''} onChange={(e) => updateTask({ ...task, dueDate: e.target.value })} />
                    </div>

                    {peopleGroups.map(({ role, title }) => (
                      <div key={role} className="space-y-1.5">
                        <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider flex items-center justify-between gap-2">
                          {title}
                          {turnRole === role && (
                            <span
                              className="text-[9px] normal-case tracking-normal px-1.5 py-0.5 -my-0.5 rounded bg-bento-blue-light text-bento-blue"
                              data-tooltip="Según el estado de la tarea, ahora la tienen estas personas"
                            >
                              Le toca ahora
                            </span>
                          )}
                        </span>
                        <div role="group" aria-label={title} className="max-h-28 overflow-y-auto space-y-1.5 bg-card p-2.5 rounded-xl border border-border shadow-card font-medium">
                          {users.map(u => (
                            <label key={u.id} className="flex items-center gap-2 cursor-pointer select-none group/u py-0.5">
                              <input type="checkbox" disabled={isLockedByOther} checked={(task[role] ?? []).includes(u.id)} onChange={() => handleTogglePerson(role, u.id)} className="app-checkbox w-3.5 h-3.5 mr-1" />
                              <UserAvatar user={u} className="w-4 h-4 text-[8px]" />
                              <span className="text-xs text-foreground group-hover/u:text-foreground truncate">{u.name}</span>
                            </label>
                          ))}
                          {users.length === 0 && <span className="text-[10px] text-muted-foreground block text-center py-2">Registra miembros locales.</span>}
                        </div>
                      </div>
                    ))}

                    <div className="space-y-2.5 col-span-1 @md:col-span-2">
                      <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block">Etiquetas / Tags</span>
                      <form onSubmit={handleAddTag} className="flex gap-1.5">
                        <input type="text" disabled={isLockedByOther} className="bg-card border border-input rounded-lg px-2.5 py-1 text-[11px] text-foreground placeholder-muted-foreground focus:outline-none w-full shadow-card" placeholder="Escribir TAG..." value={newTag} onChange={(e) => setNewTag(e.target.value)} />
                        <button type="submit" disabled={isLockedByOther || !newTag.trim()} className="p-1.5 bg-secondary hover:bg-accent rounded-lg text-muted-foreground transition-colors cursor-pointer disabled:opacity-40 shrink-0 border border-border">
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </form>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {task.tags.map(tag => (
                          <span key={tag} className="inline-flex items-center gap-1 text-[9px] font-bold bg-bento-blue-light text-bento-blue border border-border px-2 py-0.5 rounded-md font-mono shadow-card">
                            #{tag}
                            <button type="button" disabled={isLockedByOther} onClick={() => handleRemoveTag(tag)} className="hover:text-destructive cursor-pointer disabled:pointer-events-none font-bold">×</button>
                          </span>
                        ))}
                        {task.tags.length === 0 && <span className="text-[10px] text-muted-foreground italic">Sin etiquetas.</span>}
                      </div>
                    </div>
                  </div>
                )}

                {detailTab === 'subtasks' && (
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Subtareas internas</span>
                      <span className="text-[10px] text-muted-foreground font-mono font-semibold">
                        {task.subtasks.filter(s => s.isCompleted).length}/{task.subtasks.length} Completado
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <input 
                        type="text" disabled={isLockedByOther} placeholder="+ Agregar subtarea..."
                        className="bg-card border border-input rounded-lg px-3 py-1.5 focus:outline-none focus:border-ring text-xs w-full text-foreground placeholder-muted-foreground shadow-card"
                        value={newSub} onChange={(e) => setNewSub(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (newSub.trim()) { addSubtask(task.id, newSub); setNewSub(''); } } }}
                      />
                      <button type="button" disabled={isLockedByOther || !newSub.trim()} onClick={() => { addSubtask(task.id, newSub); setNewSub(''); }}
                        className="px-3 bg-primary hover:opacity-90 text-primary-foreground font-bold rounded-lg text-xs transition-colors cursor-pointer disabled:opacity-40 shadow-card leading-none"
                      >Agregar</button>
                    </div>
                    <div className="space-y-1.5 mt-2 font-medium">
                      {task.subtasks.map(sub => (
                        <div key={sub.id} className="flex items-center justify-between gap-3 p-1.5 rounded bg-card border border-border hover:bg-accent transition-colors shadow-card">
                          <label className="flex items-center gap-2 cursor-pointer select-none flex-1">
                            <input type="checkbox" disabled={isLockedByOther} checked={sub.isCompleted} onChange={() => toggleSubtask(task.id, sub.id)} className="app-checkbox w-3.5 h-3.5 mr-1" />
                            <span className={`text-xs text-foreground truncate ${sub.isCompleted ? 'line-through text-muted-foreground' : ''}`}>{sub.title}</span>
                          </label>
                          <button type="button" disabled={isLockedByOther} onClick={() => deleteSubtask(task.id, sub.id)} className="text-muted-foreground hover:text-destructive p-0.5 rounded transition-colors">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                      {task.subtasks.length === 0 && <span className="text-[10px] text-muted-foreground italic block text-center py-2">Sin subtareas agregadas.</span>}
                    </div>
                  </div>
                )}

                {detailTab === 'dependencies' && (
                  <div className="space-y-3">
                    <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block">Relaciones de Dependencia (Bloqueos)</span>
                    <p className="text-[10px] text-muted-foreground leading-normal">Marca qué otras tareas deben completarse antes de comenzar esta.</p>
                    <div className="max-h-36 overflow-y-auto space-y-1.5 border border-border rounded-lg p-2.5 bg-card shadow-card font-medium">
                      {tasks.filter(t => t.id !== task.id).map(other => {
                        const isChecked = task.dependencies.includes(other.id);
                        return (
                          <label key={other.id} className="flex items-center justify-between p-1 hover:bg-accent rounded cursor-pointer select-none">
                            <span className="flex items-center gap-2 truncate">
                              <input type="checkbox" disabled={isLockedByOther} checked={isChecked} onChange={() => handleToggleDependency(other.id)} className="app-checkbox w-3.5 h-3.5 mr-1" />
                              <span className="font-mono text-[9px] font-bold text-muted-foreground">{other.taskCode}</span>
                              <span className="text-xs text-foreground truncate max-w-sm">{other.title}</span>
                            </span>
                          </label>
                        );
                      })}
                      {tasks.length <= 1 && <span className="text-[10px] text-muted-foreground block text-center py-2 italic font-mono">No hay otras tareas para enlazar.</span>}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Column Right - Activity & Notes (wide panel only; otherwise a bottom sheet) */}
          <div className="hidden @3xl:flex w-96 shrink-0 overflow-hidden p-6 bg-secondary flex-col gap-3">

            {/* Tabs */}
            <div className="flex gap-4 text-xs font-semibold text-muted-foreground border-b border-border shrink-0">
              {([  
                { id: 'notes' as const, label: 'Notas' },
                { id: 'activity' as const, label: 'Actividad' },
              ]).map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActivityTab(id)}
                  className={`py-2 transition-colors border-b-2 -mb-px cursor-pointer ${
                    activityTab === id ? 'border-primary text-foreground font-bold' : 'border-transparent hover:text-foreground'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Notes tab */}
            {activityTab === 'notes' && (
              <div className="flex-1 overflow-hidden flex flex-col gap-3">
                <div ref={notesScrollRef} className="flex-1 overflow-y-auto space-y-3 pr-1">
                  {taskLogs.filter(l => !!l.comment).reverse().map(log => {
                    const logUser = users.find(u => u.id === log.userId);
                    const isOwnComment = log.userId === activeUser?.id;
                    const canDeleteComment = isOwnComment || activeUser?.isSuperAdmin;
                    const canEditComment = isOwnComment && !isLockedByOther;
                    const isEditing = editingLogId === log.id;
                    const isUnread = log.userId !== activeUser?.id && !activeUser?.readNotes?.[log.id];
                    return (
                      <div 
                        key={log.id} 
                        onMouseEnter={() => { if (isUnread) markNoteAsRead(log.id); }}
                        className={`text-left text-[11px] leading-relaxed border-b border-border pb-2 group/log transition-colors`}
                      >
                        <div className="flex items-center gap-1.5 text-muted-foreground">
                          <UserAvatar user={logUser} name={log.username} className="w-3.5 h-3.5 text-[7px]" />
                          <strong className="text-foreground font-bold text-[10px] truncate max-w-[120px]">{log.username}</strong>
                          {isUnread && (
                            <span className="w-2 h-2 rounded-full bg-bento-blue shrink-0 animate-pulse" data-tooltip="Nota sin leer" />
                          )}
                          {isUnread && activeUser && mentionedUserIds(log.comment?.text || '', users).includes(activeUser.id) && (
                            <span className="text-[9px] font-bold text-bento-orange bg-bento-yellow-light px-1 rounded shrink-0">Te mencionó</span>
                          )}
                          {(canEditComment || canDeleteComment) && (
                            <div className="ml-auto flex items-center gap-0.5 opacity-0 group-hover/log:opacity-100 transition-opacity">
                              {isEditing ? (
                                <>
                                  <button onClick={async () => { await editComment(log.id, editingText); setEditingLogId(null); setEditingText(''); }} className="p-0.5 rounded hover:bg-accent text-bento-green transition-colors cursor-pointer" data-tooltip="Guardar"><Check className="w-3 h-3" /></button>
                                  <button onClick={() => { setEditingLogId(null); setEditingText(''); }} className="p-0.5 rounded hover:bg-accent text-muted-foreground transition-colors cursor-pointer" data-tooltip="Cancelar"><X className="w-3 h-3" /></button>
                                </>
                              ) : (
                                <>
                                  {canEditComment && (
                                    <button onClick={() => { setEditingLogId(log.id); setEditingText(log.comment?.text || ''); }} className="p-0.5 rounded hover:bg-accent text-muted-foreground hover:text-foreground transition-colors cursor-pointer" data-tooltip="Editar"><Pencil className="w-3 h-3" /></button>
                                  )}
                                  {canDeleteComment && (
                                    <button onClick={async () => { const ok = await confirm({ title: 'Eliminar nota', message: '\u00bfEliminar este comentario? Esta acci\u00f3n no se puede deshacer.', confirmLabel: 'Eliminar', variant: 'danger' }); if (ok) deleteComment(log.id); }} className="p-0.5 rounded hover:bg-accent text-muted-foreground hover:text-destructive transition-colors cursor-pointer" data-tooltip="Eliminar"><Trash2 className="w-3 h-3" /></button>
                                  )}
                                </>
                              )}
                            </div>
                          )}
                        </div>
                        {log.comment && (
                          <div className="mt-1.5 p-2 bg-card border border-border rounded-lg text-foreground font-body break-words whitespace-pre-line leading-relaxed shadow-card select-text cursor-text">
                            {isEditing ? (
                              <MentionTextarea className="w-full bg-secondary border border-input rounded-lg p-2 text-xs text-foreground focus:outline-none focus:border-ring resize-none h-16 font-body" value={editingText} onValueChange={setEditingText} users={users} docs={docs} autoFocus />
                            ) : (
                              log.comment.text && <span><RichText text={log.comment.text} ctx={richCtx} onOpenDoc={openDoc} /></span>
                            )}
                            {log.comment.attachments && log.comment.attachments.length > 0 && (
                              <div className={`space-y-1.5 ${log.comment.text ? 'mt-2' : ''}`}>
                                {log.comment.attachments.map(attPath => {
                                  const localUrl = resolvedMedia[attPath];
                                  const isVideoFile = attPath.endsWith('.mp4') || attPath.endsWith('.mov') || attPath.includes('video');
                                  return (
                                    <div key={attPath} className="rounded-lg overflow-hidden border border-border bg-secondary p-1 shadow-card">
                                      {localUrl ? (
                                        isVideoFile ? (
                                          <video src={localUrl} controls className="max-w-full rounded h-28 mx-auto" />
                                        ) : (
                                          <img src={localUrl} alt="Attached" className="max-w-full rounded max-h-24 mx-auto cursor-pointer hover:opacity-80 transition-opacity" referrerPolicy="no-referrer" onClick={() => { setPreviewMediaUrl(localUrl); setPreviewMediaType('image'); }} />
                                        )
                                      ) : null}
                                      <span className="text-[8px] font-mono block text-center text-muted-foreground py-0.5 truncate">{attPath.split('/').pop()}</span>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}
                        <span className="text-[8px] font-mono text-muted-foreground block text-right mt-1">{new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                    );
                  })}
                  {taskLogs.filter(l => !!l.comment).length === 0 && <span className="text-[10px] text-muted-foreground italic text-center block pt-4">Sin notas aún.</span>}
                </div>

                <form onSubmit={handleCommentSubmit} className="space-y-2 shrink-0 pt-2 border-t border-border">
                  <div className="flex gap-1">
                    <div className="w-full">
                      <MentionTextarea
                        ref={commentTextareaRef}
                        users={users}
                        docs={docs}
                        showHint
                        suggestionsAbove
                        disabled={isLockedByOther}
                        className="w-full bg-card border border-input text-foreground placeholder-muted-foreground rounded-lg p-2.5 text-xs focus:outline-none focus:border-ring min-h-[6rem] resize-none leading-relaxed font-body shadow-card"
                        placeholder="Escribir una nota u opinión..."
                        value={newComment}
                        onValueChange={setNewComment}
                        onPaste={handleCommentPaste}
                        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleCommentSubmit(e); } }}
                      />
                      {commentFiles.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {commentFiles.map(file => (
                            <div key={file.path} className="relative w-16 h-16 bg-background border border-border rounded-2xl overflow-hidden shadow-card">
                              {file.type === 'image' ? (
                                <img src={file.url} alt={file.name} className="object-cover w-full h-full" />
                              ) : (
                                <video src={file.url} className="object-cover w-full h-full" muted />
                              )}
                              <button
                                type="button"
                                onClick={() => removeCommentFile(file.path)}
                                className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center text-[10px] hover:bg-black"
                                data-tooltip="Eliminar imagen"
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <button type="submit" disabled={isLockedByOther || (!newComment.trim() && commentFiles.length === 0)} className="p-3 bg-primary hover:opacity-90 text-primary-foreground font-bold rounded-lg transition-colors cursor-pointer flex items-center justify-center shrink-0 disabled:opacity-40 shadow-card leading-none" data-tooltip="Enviar nota">
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] text-muted-foreground font-semibold truncate max-w-full sm:max-w-[150px]">
                      {commentFiles.length > 0 ? `📎 ${commentFiles.length} archivo(s) listos` : 'Vacío'}
                    </span>
                    <div className="flex items-center gap-2">
                      <label className="cursor-pointer text-muted-foreground hover:text-foreground transition-colors inline-flex items-center gap-1 p-1 bg-card border border-border rounded-md shadow-card">
                        <Paperclip className="w-3.5 h-3.5" />
                        <span className="text-[10px]">Adjuntar</span>
                        <input type="file" accept="image/*,video/*" multiple onChange={handleCommentAttachment} className="hidden" />
                      </label>
                      {commentFiles.length > 0 && (
                        <button type="button" onClick={cleanupCommentFiles} className="text-[10px] text-destructive hover:text-destructive/90 transition-colors">
                          Borrar todo
                        </button>
                      )}
                    </div>
                  </div>
                </form>
              </div>
            )}

            {/* Activity tab */}
            {activityTab === 'activity' && (
              <div ref={activityScrollRef} className="flex-1 overflow-y-auto space-y-3 pr-1">
                {taskLogs.filter(l => !l.comment).reverse().map(log => {
                  const logUser = users.find(u => u.id === log.userId);
                  const canDeleteActivity = activeUser?.isSuperAdmin;
                  return (
                    <div key={log.id} className="text-left text-[11px] leading-relaxed border-b border-border pb-2 group/activity">
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        <UserAvatar user={logUser} name={log.username} className="w-3.5 h-3.5 text-[7px]" />
                        <strong className="text-foreground font-bold text-[10px] truncate max-w-[120px]">{log.username}</strong>
                        <span className="text-[10px]">{log.action}</span>
                        <span className="text-[8px] font-mono text-muted-foreground ml-auto shrink-0">{new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        {canDeleteActivity && (
                          <button onClick={async () => { const ok = await confirm({ title: 'Eliminar actividad', message: '\u00bfEliminar este registro de actividad? Esta acci\u00f3n no se puede deshacer.', confirmLabel: 'Eliminar', variant: 'danger' }); if (ok) deleteComment(log.id); }} className="p-0.5 rounded hover:bg-accent text-muted-foreground hover:text-destructive transition-colors cursor-pointer opacity-0 group-hover/activity:opacity-100" data-tooltip="Eliminar actividad"><Trash2 className="w-3 h-3" /></button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {taskLogs.filter(l => !l.comment).length === 0 && <span className="text-[10px] text-muted-foreground italic text-center block pt-4">Sin actividad registrada.</span>}
              </div>
            )}
          </div>
        </div>

        {/* Mobile Bottom Sheet Drawer for Notes & Activity */}
        <MobileNotesDrawer
          activityTab={activityTab}
          setActivityTab={setActivityTab}
          taskLogs={taskLogs}
          users={users}
          activeUser={activeUser}
          isLockedByOther={isLockedByOther}
          editingLogId={editingLogId}
          setEditingLogId={setEditingLogId}
          editingText={editingText}
          setEditingText={setEditingText}
          editComment={editComment}
          deleteComment={deleteComment}
          markNoteAsRead={markNoteAsRead}
          confirm={confirm}
          resolvedMedia={resolvedMedia}
          setPreviewMediaUrl={setPreviewMediaUrl}
          setPreviewMediaType={setPreviewMediaType}
          newComment={newComment}
          setNewComment={setNewComment}
          commentFiles={commentFiles}
          removeCommentFile={removeCommentFile}
          cleanupCommentFiles={cleanupCommentFiles}
          handleCommentSubmit={handleCommentSubmit}
          handleCommentPaste={handleCommentPaste}
          handleCommentAttachment={handleCommentAttachment}
          commentTextareaRef={commentTextareaRef}
        />

        {/* Image Preview Modal */}
        {previewMediaUrl && (
          <div className="fixed inset-0 bg-foreground/40 backdrop-blur-sm z-50 flex items-center justify-center p-8" onClick={() => setPreviewMediaUrl(null)}>
            <div className="relative max-w-3xl max-h-[80vh] bg-card border border-border rounded-2xl overflow-hidden shadow-card-hover" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between p-3 border-b border-border bg-secondary">
                <span className="text-xs font-mono text-muted-foreground">Vista previa</span>
                <button onClick={() => setPreviewMediaUrl(null)} className="p-1 hover:bg-accent rounded-lg text-muted-foreground hover:text-foreground transition-colors cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 flex items-center justify-center bg-secondary/50 max-h-[70vh] overflow-auto">
                {previewMediaType === 'video' ? (
                  <video src={previewMediaUrl} controls className="max-w-full max-h-[60vh] rounded-lg" />
                ) : (
                  <img src={previewMediaUrl} alt="Preview" className="max-w-full max-h-[60vh] rounded-lg object-contain" />
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
