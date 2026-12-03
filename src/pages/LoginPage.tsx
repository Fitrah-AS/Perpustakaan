import React, { useState } from 'react';
import { BookOpen, Building2, Lock, UserCheck, Users } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';

export const LoginPage: React.FC = () => {
  const { login, db } = useLibrary();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = login(username, password);
    if (!res.ok) {
      setError(res.error ?? 'Gagal masuk ke sistem.');
    }
  };

  const quickFill = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl w-full mx-auto bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Panel Informasi Perpustakaan */}
        <div className="lg:col-span-6 bg-slate-900 text-white p-8 sm:p-10 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-teal-600 flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5 text-white" />
              </div>
              <span className="font-display font-bold text-lg tracking-tight">
                Perpustakaan Umum Daerah
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-8 leading-snug text-balance">
              Sistem Informasi Perpustakaan Umum Multi-Cabang
            </h1>
            <p className="text-slate-300 text-sm leading-relaxed mt-3">
              Layanan literasi terpadu untuk pelajar, mahasiswa, masyarakat umum, dan warga lansia di seluruh jaringan cabang perpustakaan daerah.
            </p>
          </div>

          <div className="mt-10 pt-6 border-t border-slate-800 grid grid-cols-3 gap-4 text-sm">
            <div>
              <div className="flex items-center gap-1.5 text-slate-400 text-xs">
                <Building2 className="w-3.5 h-3.5" />
                <span>Cabang</span>
              </div>
              <p className="font-display font-semibold text-xl text-white mt-1 tabular-nums">
                {db.cabang.length}
              </p>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-slate-400 text-xs">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Judul Buku</span>
              </div>
              <p className="font-display font-semibold text-xl text-white mt-1 tabular-nums">
                {db.buku.length}
              </p>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-slate-400 text-xs">
                <Users className="w-3.5 h-3.5" />
                <span>Anggota</span>
              </div>
              <p className="font-display font-semibold text-xl text-white mt-1 tabular-nums">
                {db.anggota.length}
              </p>
            </div>
          </div>
        </div>

        {/* Panel Form Login */}
        <div className="lg:col-span-6 p-8 sm:p-10 flex flex-col justify-center">
          <h2 className="font-display text-xl font-bold text-slate-900">Masuk ke Sistem</h2>
          <p className="text-sm text-slate-500 mt-1">
            Gunakan akun Admin, Petugas, atau Anggota Perpustakaan.
          </p>

          {error && (
            <div
              className="mt-5 p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800"
              role="alert"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-username" className="block text-sm font-medium text-slate-700 mb-1.5">
                Username
              </label>
              <div className="relative">
                <UserCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="login-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Masukkan username"
                  autoComplete="username"
                  className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password"
                  autoComplete="current-password"
                  className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
            >
              Masuk
            </button>
          </form>

          {/* Akun Demo */}
          <div className="mt-8 pt-5 border-t border-slate-200">
            <p className="text-xs font-medium text-slate-500 mb-2.5">
              Akun Demo (klik untuk mengisi otomatis):
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => quickFill('admin', 'admin123')}
                className="text-left px-3 py-2 rounded-lg border border-slate-200 hover:border-teal-600 hover:bg-teal-50/40 transition-colors"
              >
                <div className="text-xs font-semibold text-slate-900">Admin</div>
                <div className="font-mono text-[11px] text-slate-500 mt-0.5">admin / admin123</div>
              </button>
              <button
                type="button"
                onClick={() => quickFill('petugas', 'petugas123')}
                className="text-left px-3 py-2 rounded-lg border border-slate-200 hover:border-teal-600 hover:bg-teal-50/40 transition-colors"
              >
                <div className="text-xs font-semibold text-slate-900">Petugas</div>
                <div className="font-mono text-[11px] text-slate-500 mt-0.5">petugas / petugas123</div>
              </button>
              <button
                type="button"
                onClick={() => quickFill('anggota', 'anggota123')}
                className="text-left px-3 py-2 rounded-lg border border-slate-200 hover:border-teal-600 hover:bg-teal-50/40 transition-colors"
              >
                <div className="text-xs font-semibold text-slate-900">Anggota</div>
                <div className="font-mono text-[11px] text-slate-500 mt-0.5">anggota / anggota123</div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
