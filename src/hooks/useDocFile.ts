/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Everything around the editor of a board or a database: loading the file, the editing lock
 * (one person at a time, also in the cloud), saving as it changes, following what others save
 * and holding the navigation until the changes are saved. Documents have their own in DocView,
 * with collaborative editing.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useProjectStore, DOC_LOCK_TTL, isDocLockAlive } from '../store';
import { useUI } from '../lib/ui';
import { docPath } from '../lib/docKinds';

const SAVE_DELAY = 1000;
/** Longest a change waits for a pause before it is saved anyway. */
const MAX_SAVE_WAIT = 8000;
const LOCK_HEARTBEAT = 30000;

/** Locks being released: opening the file again waits, or the release would take the new lock with it. */
const releasing = new Map<string, Promise<void>>();

export type SaveStatus = 'saved' | 'pending' | 'error';

export interface DocFile {
  /** Text of the file, or null while it loads. Changes only when it is (re)read from disk. */
  content: string | null;
  /** Grows with every (re)load: the editor starts over from `content`. */
  loadId: number;
  loadError: string | null;
  lockedBy: string | null;
  status: SaveStatus;
  /** Tell there are changes to save; the text is asked for when it is time to. */
  changed: () => void;
  save: () => Promise<boolean>;
  /** Change the title (and the name of the file with it). */
  rename: (title: string) => void;
}

/** `serialize` gives the text to save; it may throw to refuse (the file is then left as it is). */
export function useDocFile(docId: string, serialize: () => string | Promise<string>): DocFile {
  const { toast, confirm } = useUI();
  const activeUserId = useProjectStore((s) => s.activeUser?.id);
  const meta = useProjectStore((s) => s.docs.find((d) => d.id === docId));
  const docLock = useProjectStore((s) => s.docLocks[docId]);
  const pendingNavigationAction = useProjectStore((s) => s.pendingNavigationAction);

  const [content, setContent] = useState<string | null>(null);
  const [loadId, setLoadId] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lockedBy, setLockedBy] = useState<string | null>(null);
  const [status, setStatus] = useState<SaveStatus>('saved');

  const serializeRef = useRef(serialize);
  serializeRef.current = serialize;
  const lockedRef = useRef(false);
  lockedRef.current = !!lockedBy;
  /** Changes made, and how many of them are in the file. */
  const changesRef = useRef({ made: 0, saved: 0, since: 0 });
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const savingRef = useRef<Promise<boolean> | null>(null);
  /** editedAt of the version on screen. */
  const seenEditRef = useRef<number | undefined>(undefined);
  const aliveRef = useRef(true);
  const titleRef = useRef<string | null>(null);

  const dirty = () => changesRef.current.made !== changesRef.current.saved;

  // ── Load ────────────────────────────────────────────────────────────────────
  const load = useCallback(async () => {
    const s = useProjectStore.getState();
    const doc = s.docs.find((d) => d.id === docId);
    if (!s.adapter || !doc) return;
    const before = changesRef.current.made;
    try {
      // Not getDocContent: it hides the errors, and an empty text would then be saved over the file
      const text = await s.adapter.readTextFile(docPath(doc));
      if (!aliveRef.current || changesRef.current.made !== before) return;
      seenEditRef.current = doc.editedAt;
      changesRef.current = { made: 0, saved: 0, since: 0 };
      setLoadError(null);
      setContent(text);
      setLoadId((n) => n + 1);
      setStatus('saved');
      s.setDocHasUnsavedChanges(false);
    } catch (e) {
      console.warn('Could not read the file', e);
      if (aliveRef.current) setLoadError('No se pudo leer el archivo. Puede que se haya movido o borrado fuera de Kora.');
    }
  }, [docId]);

  useEffect(() => {
    aliveRef.current = true;
    load();
    return () => {
      aliveRef.current = false;
    };
  }, [load]);

  // ── Save ────────────────────────────────────────────────────────────────────
  const save = useCallback(async (): Promise<boolean> => {
    clearTimeout(timerRef.current);
    // One at a time: wait for the one in progress, then save what came after it
    while (savingRef.current) await savingRef.current;
    if (!dirty()) return true;
    if (lockedRef.current) return false;
    const run = (async () => {
      const version = changesRef.current.made;
      try {
        const text = await serializeRef.current();
        const doc = useProjectStore.getState().docs.find((d) => d.id === docId);
        if (!doc) return false;
        const title = titleRef.current ?? doc.title;
        await useProjectStore.getState().saveDocContent(docId, title, text);
        if (titleRef.current === title) titleRef.current = null;
        seenEditRef.current = useProjectStore.getState().docs.find((d) => d.id === docId)?.editedAt;
        changesRef.current.saved = version;
        changesRef.current.since = dirty() ? Date.now() : 0;
        if (aliveRef.current && !dirty()) {
          setStatus('saved');
          useProjectStore.getState().setDocHasUnsavedChanges(false);
        }
        return true;
      } catch (e) {
        console.warn('Could not save the file', e);
        if (aliveRef.current) setStatus('error');
        return false;
      }
    })();
    savingRef.current = run;
    const ok = await run;
    savingRef.current = null;
    if (ok && dirty() && aliveRef.current) timerRef.current = setTimeout(() => save(), SAVE_DELAY);
    return ok;
  }, [docId]);

  const changed = useCallback(() => {
    if (lockedRef.current) return;
    const c = changesRef.current;
    c.made++;
    if (!c.since) c.since = Date.now();
    setStatus('pending');
    useProjectStore.getState().setDocHasUnsavedChanges(true);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => save(), Math.max(0, Math.min(SAVE_DELAY, c.since + MAX_SAVE_WAIT - Date.now())));
  }, [save]);

  const rename = useCallback(
    (title: string) => {
      const next = title.trim().slice(0, 120);
      if (!next || lockedRef.current) return;
      titleRef.current = next;
      changed();
      save();
    },
    [changed, save]
  );

  // Leaving the view some other way (e.g. another project): nothing waits for the save
  useEffect(
    () => () => {
      clearTimeout(timerRef.current);
      useProjectStore.getState().setDocHasUnsavedChanges(false);
    },
    [docId]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        // Before the editor's own shortcut (Excalidraw would open its save dialog)
        e.preventDefault();
        e.stopPropagation();
        save();
      }
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!dirty()) return;
      save();
      e.preventDefault();
    };
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [save]);

  // ── Navigation waits for the changes to be saved ─────────────────────────────
  const navigatingRef = useRef(false);
  useEffect(() => {
    if (!pendingNavigationAction || navigatingRef.current) return;
    navigatingRef.current = true;
    (async () => {
      const s = useProjectStore.getState();
      const leave =
        lockedRef.current ||
        (await save()) ||
        (await confirm({
          title: 'No se pudieron guardar los cambios',
          message: 'Los últimos cambios de este archivo no se han podido guardar. Si sales ahora, se perderán.',
          confirmLabel: 'Salir sin guardar',
          cancelLabel: 'Quedarme',
          variant: 'danger',
        })) === true;
      if (leave) s.confirmPendingNavigation();
      else s.cancelPendingNavigation();
      navigatingRef.current = false;
    })();
  }, [pendingNavigationAction, save, confirm]);

  // ── Lock: whoever opened it first edits, the others read ─────────────────────
  const claimRef = useRef({ session: '', until: 0, acquire: async () => {} });
  useEffect(() => {
    if (!activeUserId) return;
    const session = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    let closed = false;
    let pending: Promise<void> | null = null;
    const acquire = () => {
      if (closed) return Promise.resolve();
      pending ??= (async () => {
        await releasing.get(docId);
        if (closed) return;
        const ok = await useProjectStore.getState().lockDoc(docId, session, claimRef.current.until > Date.now());
        if (!closed) claimRef.current.until = ok ? Date.now() + DOC_LOCK_TTL : 0;
      })().finally(() => {
        pending = null;
      });
      return pending;
    };
    claimRef.current = { session, until: 0, acquire };
    // After a renewal in progress, or it would create the lock again
    const release = () => {
      const done = Promise.resolve(pending)
        .then(() => useProjectStore.getState().unlockDoc(docId))
        .finally(() => {
          if (releasing.get(docId) === done) releasing.delete(docId);
        });
      releasing.set(docId, done);
      return done;
    };
    acquire();
    const heartbeat = setInterval(acquire, LOCK_HEARTBEAT);
    const onVisible = () => {
      if (document.visibilityState === 'visible') acquire();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pagehide', release);
    return () => {
      closed = true;
      clearInterval(heartbeat);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pagehide', release);
      release();
    };
  }, [docId, activeUserId]);

  useEffect(() => {
    const byOther = !!docLock && docLock.userId !== activeUserId && isDocLockAlive(docId, docLock);
    const oursWins = byOther && claimRef.current.until > Date.now() && docLock.replaces !== claimRef.current.session;
    if (oursWins) claimRef.current.acquire();
    const holder = byOther && !oursWins ? docLock.username : null;
    if (holder && dirty()) {
      // Someone else has it: what we hadn't saved can't be saved any more
      changesRef.current.saved = changesRef.current.made;
      useProjectStore.getState().setDocHasUnsavedChanges(false);
      toast(`${holder} está editando este archivo: tus últimos cambios no se guardaron.`, 'warning');
      load();
    }
    setLockedBy(holder);
  }, [docLock, docId, activeUserId, load, toast]);

  // Saved by someone else (or by us in another tab): show that version, unless ours has changes
  useEffect(() => {
    if (content === null || !meta || savingRef.current || dirty()) return;
    if (meta.editedAt !== seenEditRef.current) load();
  }, [meta?.editedAt, lockedBy, content, load]);

  return { content, loadId, loadError, lockedBy, status, changed, save, rename };
}
