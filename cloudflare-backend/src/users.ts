/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Reglas de la lista de usuarios (`/users/users.json`) en el backend.
 *
 * Kora escribe la lista entera cada vez que cambia algo (un perfil, una nota
 * leída...). El backend no confía en esa lista: la fusiona con la guardada según
 * quién escribe, de modo que
 *   - cada usuario solo puede cambiar su propio perfil;
 *   - un superadministrador de Kora (o un acceso de administración del backend)
 *     puede cambiar el de cualquiera, borrar usuarios y dar o quitar el rol;
 *   - cualquiera puede registrarse, pero nunca como superadministrador (salvo el
 *     primer usuario del proyecto);
 *   - el hash de la contraseña no sale del backend salvo para administradores, ni
 *     se puede cambiar desde fuera.
 * Lo que un usuario no puede cambiar se conserva tal como estaba, sin error: así
 * una copia algo antigua de la lista en otro navegador no deshace los cambios de
 * los demás.
 */

export const USERS_PATH = '/users/users.json';

export type StoredUser = Record<string, any> & {
  id: string;
  username: string;
  passwordHash?: string;
  salt?: string;
  isSuperAdmin?: boolean;
  docViewModes?: Record<string, unknown>;
};

/** Campos que solo un administrador puede cambiar en un usuario existente. */
const ADMIN_ONLY_FIELDS = ['username', 'isSuperAdmin', 'createdAt'] as const;
/** Campos que nadie cambia desde fuera (los conserva el backend). */
const SECRET_FIELDS = ['passwordHash', 'salt'] as const;

export function parseUsers(text: string | null | undefined): StoredUser[] {
  if (!text) return [];
  try {
    const value = JSON.parse(text);
    return Array.isArray(value) ? value.filter(isUser) : [];
  } catch {
    return [];
  }
}

function isUser(u: unknown): u is StoredUser {
  return !!u && typeof u === 'object' && typeof (u as any).id === 'string' && typeof (u as any).username === 'string';
}

/** La lista tal como la ve alguien que no es administrador: sin hashes de contraseña. */
export function redactUsers(users: StoredUser[]): StoredUser[] {
  return users.map(({ passwordHash: _omit, ...rest }) => rest as StoredUser);
}

export interface Writer {
  /** Usuario de Kora con sesión iniciada, si hay. */
  userId: string | null;
  /** Superadministrador de Kora o acceso de administración del backend. */
  privileged: boolean;
}

/**
 * ¿Es administrador quien escribe? El rol de superadministrador se mira en la
 * lista guardada, no en la que envía el cliente.
 */
export function isPrivileged(stored: StoredUser[], userId: string | null, backendAdmin: boolean): boolean {
  if (backendAdmin) return true;
  if (!userId) return false;
  return stored.some((u) => u.id === userId && u.isSuperAdmin === true);
}

export interface MergeResult {
  users: StoredUser[];
  /** El resultado difiere de lo que envió el cliente (hay que avisarle para que relea). */
  adjusted: boolean;
}

/** Fusiona la lista que envía un cliente con la guardada, según los permisos de quien escribe. */
export function mergeUsers(stored: StoredUser[], incoming: unknown, who: Writer): MergeResult {
  if (!Array.isArray(incoming)) throw new Error('La lista de usuarios no es válida.');
  const sent = incoming.filter(isUser);
  const sentById = new Map(sent.map((u) => [u.id, u]));
  const storedIds = new Set(stored.map((u) => u.id));
  const out: StoredUser[] = [];

  // Usuarios que ya existían.
  for (const old of stored) {
    const next = sentById.get(old.id);
    const mayEdit = who.privileged || who.userId === old.id;
    if (!next) {
      // Borrado: solo administradores.
      if (!who.privileged) out.push(old);
      continue;
    }
    if (!mayEdit) {
      // Perfil ajeno: se conserva. Solo se acepta quitar preferencias de vista de
      // documentos borrados (Kora las limpia en todos los usuarios al borrar un documento).
      out.push(pruneDocViewModes(old, next));
      continue;
    }
    const merged: StoredUser = { ...next, id: old.id };
    if (!who.privileged) for (const f of ADMIN_ONLY_FIELDS) copyField(merged, old, f);
    for (const f of SECRET_FIELDS) {
      // Un administrador que restaura una copia de seguridad trae los hashes; si no, se conservan.
      if (!(who.privileged && typeof next[f] === 'string' && next[f])) copyField(merged, old, f);
    }
    out.push(merged);
  }

  // Usuarios nuevos (registro). Llegan con su hash: una entrada sin hash es una
  // copia antigua de un usuario ya borrado y no se resucita.
  const usernames = new Set(out.map((u) => u.username));
  for (const u of sent) {
    if (storedIds.has(u.id)) continue;
    if (!who.privileged && (typeof u.passwordHash !== 'string' || !u.passwordHash || typeof u.salt !== 'string')) continue;
    if (usernames.has(u.username)) continue;
    const added: StoredUser = { ...u };
    // El primer usuario del proyecto es su superadministrador.
    if (!who.privileged && stored.length > 0) delete added.isSuperAdmin;
    usernames.add(added.username);
    out.push(added);
  }

  return { users: out, adjusted: !sameUsers(out, sent) };
}

function copyField(target: StoredUser, source: StoredUser, field: string) {
  if (field in source) target[field] = source[field];
  else delete target[field];
}

function pruneDocViewModes(old: StoredUser, next: StoredUser): StoredUser {
  const modes = old.docViewModes;
  if (!modes || typeof modes !== 'object') return old;
  const keep = next.docViewModes && typeof next.docViewModes === 'object' ? next.docViewModes : {};
  const pruned: Record<string, unknown> = {};
  let changed = false;
  for (const [k, v] of Object.entries(modes)) {
    if (k in keep) pruned[k] = v;
    else changed = true;
  }
  return changed ? { ...old, docViewModes: pruned } : old;
}

/** Compara ignorando los hashes (el cliente normal no los tiene) y el orden de claves. */
function sameUsers(a: StoredUser[], b: StoredUser[]): boolean {
  if (a.length !== b.length) return false;
  const strip = (u: StoredUser) => canonical(redactUsers([u])[0]);
  return a.every((u, i) => strip(u) === strip(b[i]));
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    const keys = Object.keys(value as object).filter((k) => (value as any)[k] !== undefined).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonical((value as any)[k])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

/** Comparación de cadenas en tiempo constante (para hashes de contraseña). */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
