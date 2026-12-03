import React, { createContext, useCallback, useContext, useState } from 'react';
import { ActionResult, libraryRepository, SessionUser } from '../services/libraryRepository';
import { LibraryDatabase } from '../types/erd';

const SESSION_KEY = 'perpustakaan_umum_session_v1';

export interface ToastMessage {
  id: number;
  type: 'sukses' | 'galat';
  text: string;
}

interface LibraryContextValue {
  db: LibraryDatabase;
  session: SessionUser | null;
  toasts: ToastMessage[];
  refresh: () => void;
  notify: (type: 'sukses' | 'galat', text: string) => void;
  dismissToast: (id: number) => void;
  login: (username: string, password: string) => ActionResult<SessionUser>;
  logout: () => void;
  resetDemoData: () => void;
  runAction: <T>(fn: () => ActionResult<T>, successMessage?: string) => ActionResult<T>;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

function loadSavedSession(): SessionUser | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SessionUser;
  } catch {
    return null;
  }
}

export const LibraryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<LibraryDatabase>(() => libraryRepository.getSnapshot());
  const [session, setSession] = useState<SessionUser | null>(() => loadSavedSession());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const refresh = useCallback(() => {
    setDb(libraryRepository.getSnapshot());
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (type: 'sukses' | 'galat', text: string) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, type, text }]);
      setTimeout(() => {
        dismissToast(id);
      }, 4500);
    },
    [dismissToast],
  );

  const login = useCallback((username: string, password: string): ActionResult<SessionUser> => {
    const res = libraryRepository.login(username, password);
    if (res.ok && res.data) {
      setSession(res.data);
      try {
        localStorage.setItem(SESSION_KEY, JSON.stringify(res.data));
      } catch {
        // abaikan error storage
      }
      setDb(libraryRepository.getSnapshot());
    }
    return res;
  }, []);

  const logout = useCallback(() => {
    setSession(null);
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // abaikan error storage
    }
  }, []);

  const resetDemoData = useCallback(() => {
    const next = libraryRepository.resetToSeed();
    setDb(next);
    notify('sukses', 'Data contoh perpustakaan berhasil dipulihkan ke kondisi awal.');
  }, [notify]);

  const runAction = useCallback(
    <T,>(fn: () => ActionResult<T>, successMessage?: string): ActionResult<T> => {
      const res = fn();
      if (res.ok) {
        setDb(libraryRepository.getSnapshot());
        if (successMessage) {
          notify('sukses', successMessage);
        }
      } else if (res.error) {
        notify('galat', res.error);
      }
      return res;
    },
    [notify],
  );

  return (
    <LibraryContext.Provider
      value={{
        db,
        session,
        toasts,
        refresh,
        notify,
        dismissToast,
        login,
        logout,
        resetDemoData,
        runAction,
      }}
    >
      {children}
    </LibraryContext.Provider>
  );
};

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary harus digunakan di dalam LibraryProvider');
  return ctx;
}
