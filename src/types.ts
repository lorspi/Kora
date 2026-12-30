/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/** Shapes of a blobatar body (see lib/avatar.ts). */
export type BlobatarShape =
  | 'round' | 'organic' | 'boxy' | 'capsule' | 'nub'
  | 'cloud' | 'droplet' | 'hexagon' | 'sun' | 'triangle';

/** Expressions a blobatar can wear (the names blobatar exports). */
export type BlobatarExpression =
  | 'idle' | 'happy' | 'sad' | 'mad' | 'surprised' | 'wink' | 'sleepy'
  | 'smug' | 'unsure' | 'scared' | 'love' | 'shy' | 'sick' | 'thinking';

/** Body tones of a blobatar. */
export type BlobatarTone = 'pastel' | 'pale' | 'mid' | 'deep' | 'bright' | 'ink';

/**
 * How a user's avatar looks. Without it (older projects) the avatar is the
 * initial on `avatarColor`. A blobatar is generated in the browser (no network)
 * from `seed` (default: the user id), with the chosen traits pinned so that it
 * doesn't change when the user is renamed. Its hue follows `avatarColor`.
 */
export interface UserAvatar {
  style: 'initials' | 'blobatar';
  /** Seed for everything not pinned below (eyes, proportions...). "Otra variante" changes it. */
  seed?: string;
  shape?: BlobatarShape;
  expression?: BlobatarExpression;
  tone?: BlobatarTone;
}

export interface SystemUser {
  id: string; // UUID
  username: string;
  name: string;
  avatarColor: string; // Hex or tailwind class
  avatar?: UserAvatar;
  /**
   * crypto.subtle hashed with salt. In cloud projects on a Cloudflare backend
   * (API 3+) only administrators receive it: the backend checks the password.
   */
  passwordHash: string;
  salt: string; // crypto.subtle salt
  createdAt: number;
  isSuperAdmin?: boolean; // First user of a new project is marked as superadmin
  docViewModes?: Record<string, 'edit' | 'preview' | 'split'>;
  readNotes?: Record<string, number>; // { [logId]: timestamp_when_read } - tracks which notes the user has read
}

export interface ProjectConfig {
  projectId: string;
  projectName: string;
  lastOpenedBy?: string;
  lastModified: number;
}

export interface ProjectMetadata {
  id: string;
  name: string;
  description: string;
  created: number;
  tags: string[];
}

export interface TaskStatus {
  id: string;
  name: string;
  color: string; // Hex color
  isCompleted: boolean;
  /** Tasks here are with their reviewers (read it with isReviewStatus, lib/review) */
  isReview?: boolean;
}

export interface TaskList {
  id: string; // UUID
  name: string;
  color: string;
  statuses: TaskStatus[];
  createdAt: number;
  /** Position in the sidebar, set when arranged by dragging; unset until then */
  order?: number;
}

export interface Subtask {
  id: string; // UUID
  title: string;
  isCompleted: boolean;
  createdAt: number;
}

/** Optional effort level of a task (labels in lib/effort). */
export type TaskEffort = 'easy' | 'casual' | 'moderate' | 'hard' | 'epic';

export interface Task {
  id: string; // UUID
  taskCode: string; // e.g. TASK-001
  listId: string; // List UUID
  title: string;
  description: string; // Markdown / Plain text
  statusId: string; // Status ID
  dueDate: string; // YYYY-MM-DD
  assignees: string[]; // List of User UUIDs
  /** Who has the task while its status is a review one (User UUIDs, lib/review) */
  reviewers?: string[];
  priority: 'low' | 'medium' | 'high' | 'urgent';
  /** Optional effort level */
  effort?: TaskEffort;
  tags: string[];
  dependencies: string[]; // List of Task UUIDs
  subtasks: Subtask[];
  lastEditedBy?: string; // User UUID
  lastEditedAt?: number;
  /** Position within its status, set when arranged by dragging; unset until then */
  order?: number;
}

export interface ActivityComment {
  id: string;
  userId: string;
  username: string;
  text: string; // Markdown note/comment
  createdAt: number;
  attachments?: string[]; // list of attachment file paths
}

export interface TaskActivityLog {
  id: string;
  taskId: string;
  userId: string;
  username: string;
  action: string; // e.g. "created the task", "changed status to Done"
  timestamp: number;
  comment?: ActivityComment;
}

export interface ProjectLog {
  id: string;
  userId: string;
  username: string;
  action: string;
  details: string;
  timestamp: number;
}

export interface DocMetadata {
  id: string;
  title: string;
  filename: string; // e.g. "guia.md"
  folder?: string; // e.g. "proyectos" (subfolder inside docs/)
  editedBy?: string;
  editedAt?: number;
  createdAt: number;
  /** Position in the manual order of its folder (or of the root); unset until arranged */
  order?: number;
}

/**
 * Where a document comment points: the commented text plus a little of what
 * surrounds it, so it can be found again after the document changes.
 */
export interface DocCommentAnchor {
  quote: string;
  prefix: string;
  suffix: string;
}

export interface DocCommentEntry {
  id: string;
  userId: string;
  userName: string;
  /** Plain text; may hold @mentions (see lib/richText). */
  text: string;
  createdAt: number;
  editedAt?: number;
}

/** A comment thread on a fragment of a document (/comments/{docId}/{id}.json). */
export interface DocCommentThread {
  id: string;
  docId: string;
  anchor: DocCommentAnchor;
  createdAt: number;
  createdBy: string;
  updatedAt: number;
  resolved?: { userId: string; userName: string; at: number } | null;
  comments: DocCommentEntry[];
}

export interface TaskLock {
  userId: string;
  username: string;
  expiresAt: number;
  /** Doc locks only: the editor session (one open DocView) that holds the lock. */
  session?: string;
  /**
   * Doc locks only: session of the lock this one knowingly replaced. A lock written
   * without having seen ours (a stale read) doesn't beat our live claim.
   */
  replaces?: string;
  /**
   * Doc locks only: written by a realtime collaborative session (cloud projects).
   * Other collaborative sessions edit alongside it; older Kora versions, which
   * don't know the flag, still treat the doc as taken and open it read-only.
   */
  collab?: boolean;
}

export type TrashItemType = 'task' | 'document' | 'media';

export interface TrashItem {
  id: string; // UUID
  type: TrashItemType;
  originalData: any; // The original item data (task, doc metadata, or media info)
  originalPath?: string; // Original file path (for media)
  deletedAt: number;
  deletedBy: string; // User ID
  deletedByName: string;
  label: string; // Display name
  metadata?: {
    taskCode?: string;
    docFilename?: string;
    mediaType?: 'image' | 'video';
  };
}

export interface ProjectLocks {
  [taskId: string]: TaskLock;
}

/**
 * A project registered in the project browser.
 */
export type ProjectStorageType = 'FSA_API' | 'FIREBASE' | 'CLOUDFLARE';

/** Cloud projects sync in real time with the team (Firebase or a Cloudflare backend). */
export function isCloudProjectType(type: ProjectStorageType | undefined | null): boolean {
  return type === 'FIREBASE' || type === 'CLOUDFLARE';
}

export interface RegisteredProject {
  id: string;
  name: string;
  type: ProjectStorageType;
  createdAt: number;
  /** Path hint for display purposes (FSA only) */
  pathHint?: string;
}
