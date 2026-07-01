/**
 * Tiny persistence layer. Today it writes to localStorage; the SAME interface
 * (load/save) can later be backed by the Westy API with zero call-site changes.
 */
const KEY = "westy.state.v1";

export interface PersistedRepo {
  load<T>(): Partial<T> | null;
  save<T>(slice: T): void;
  clear(): void;
}

export const localRepo: PersistedRepo = {
  load() {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  save(slice) {
    try {
      localStorage.setItem(KEY, JSON.stringify(slice));
    } catch {
      /* quota / private mode — non-fatal */
    }
  },
  clear() {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* no-op */
    }
  },
};
