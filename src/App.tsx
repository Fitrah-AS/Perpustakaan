import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Banknote,
  BarChart3,
  Bell,
  BookMarked,
  BookOpen,
  FileText,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  PackagePlus,
  Settings,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { LibraryProvider, useLibrary } from './context/LibraryContext';
import { AdminPage } from './pages/AdminPage';
import { AnggotaPage } from './pages/AnggotaPage';
import { DendaPage } from './pages/DendaPage';
import { DashboardPage } from './pages/DashboardPage';
import { KoleksiPage } from './pages/KoleksiPage';
import { LaporanPage } from './pages/LaporanPage';
import { LoginPage } from './pages/LoginPage';
import { MemberPortalPage, MemberSection } from './pages/MemberPortalPage';
import { PengadaanPage } from './pages/PengadaanPage';
import { SirkulasiPage } from './pages/SirkulasiPage';

type StaffMenu =
  | 'dashboard'
  | 'sirkulasi'
  | 'koleksi'
  | 'pengadaan'
  | 'anggota'
  | 'denda'
  | 'laporan'
  | 'admin';

const MENU_LABEL: Record<string, string> = {
  dashboard: 'Dashboard',
  sirkulasi: 'Sirkulasi',
  koleksi: 'Koleksi Buku',
  pengadaan: 'Pengadaan & Inventaris',
  anggota: 'Keanggotaan',
  denda: 'Denda & Pembayaran',
  laporan: 'Laporan & Rekap',
  admin: 'Administrasi Sistem',
  katalog: 'Katalog Perpustakaan',
  pinjaman: 'Pinjaman & Riwayat',
  reservasi: 'Reservasi Saya',
  notifikasi: 'Notifikasi',
  profil: 'Profil & Kartu Anggota',
};

const MainShell: React.FC = () => {
  const { session, logout, db, toasts, dismissToast } = useLibrary();
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const [staffMenu, setStaffMenu] = useState<StaffMenu>('dashboard');
  const [memberSection, setMemberSection] = useState<MemberSection>('katalog');

  const unreadNotifCount = useMemo(() => {
    if (!session?.id_anggota) return 0;
    return db.notifikasi.filter(
      (n) => n.id_anggota === session.id_anggota && n.status_baca === 'belum_dibaca',
    ).length;
  }, [db.notifikasi, session?.id_anggota]);

  if (!session) {
    return <LoginPage />;
  }

  const isMember = session.role === 'anggota';
  const isAdmin = session.role === 'admin';

  const staffNavItems: Array<{ key: StaffMenu; label: string; icon: React.ReactNode }> = [
    { key: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { key: 'sirkulasi', label: 'Sirkulasi', icon: <ArrowLeftRight className="w-4 h-4" /> },
    { key: 'koleksi', label: 'Koleksi Buku', icon: <BookOpen className="w-4 h-4" /> },
    { key: 'pengadaan', label: 'Pengadaan', icon: <PackagePlus className="w-4 h-4" /> },
    { key: 'anggota', label: 'Anggota', icon: <Users className="w-4 h-4" /> },
    { key: 'denda', label: 'Denda', icon: <Banknote className="w-4 h-4" /> },
    { key: 'laporan', label: 'Laporan', icon: <BarChart3 className="w-4 h-4" /> },
    ...(isAdmin
      ? [{ key: 'admin' as StaffMenu, label: 'Administrasi', icon: <Settings className="w-4 h-4" /> }]
      : []),
  ];

  const memberNavItems: Array<{
    key: MemberSection;
    label: string;
    icon: React.ReactNode;
    extra?: string;
  }> = [
    { key: 'katalog', label: 'Cari Katalog', icon: <BookOpen className="w-4 h-4" /> },
    { key: 'pinjaman', label: 'Pinjaman & Riwayat', icon: <FileText className="w-4 h-4" /> },
    { key: 'reservasi', label: 'Reservasi Saya', icon: <BookMarked className="w-4 h-4" /> },
    { key: 'denda', label: 'Denda Saya', icon: <Banknote className="w-4 h-4" /> },
    {
      key: 'notifikasi',
      label: 'Notifikasi',
      icon: <Bell className="w-4 h-4" />,
      extra: unreadNotifCount > 0 ? `(${unreadNotifCount})` : undefined,
    },
    { key: 'profil', label: 'Profil & Kartu', icon: <UserCircle className="w-4 h-4" /> },
  ];

  const currentKey = isMember ? memberSection : staffMenu;
  const activeTitle = MENU_LABEL[currentKey] ?? 'Beranda';

  const roleLabel =
    session.role === 'admin'
      ? 'Administrator'
      : session.role === 'petugas'
        ? 'Petugas'
        : 'Anggota';

  const isStaffMoreActive =
    staffMenu === 'pengadaan' ||
    staffMenu === 'denda' ||
    staffMenu === 'laporan' ||
    staffMenu === 'admin';

  const staffMoreItems: Array<{ key: StaffMenu; label: string; icon: React.ReactNode }> = [
    { key: 'pengadaan', label: 'Pengadaan & Inventaris', icon: <PackagePlus className="w-5 h-5" /> },
    { key: 'denda', label: 'Denda & Pembayaran', icon: <Banknote className="w-5 h-5" /> },
    { key: 'laporan', label: 'Laporan & Rekap', icon: <BarChart3 className="w-5 h-5" /> },
    ...(isAdmin
      ? [{ key: 'admin' as StaffMenu, label: 'Administrasi Sistem', icon: <Settings className="w-5 h-5" /> }]
      : []),
  ];

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Sidebar Navigasi Desktop */}
      <aside className="hidden lg:flex lg:sticky top-0 left-0 z-40 h-screen w-64 bg-slate-900 text-slate-100 flex-col justify-between shrink-0 no-print">
        <div>
          <div className="h-16 px-5 border-b border-slate-800 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-600 flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4 text-white" />
            </div>
            <span className="font-display font-bold text-sm text-white truncate">
              Perpustakaan Umum
            </span>
          </div>

          <nav className="p-3 space-y-1">
            {isMember
              ? memberNavItems.map((item) => {
                  const active = memberSection === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setMemberSection(item.key)}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        {item.icon}
                        <span>{item.label}</span>
                      </span>
                      {item.extra && (
                        <span className="font-mono text-xs text-teal-200 tabular-nums">
                          {item.extra}
                        </span>
                      )}
                    </button>
                  );
                })
              : staffNavItems.map((item) => {
                  const active = staffMenu === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setStaffMenu(item.key)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-800 text-xs">
          <div className="text-slate-400">{roleLabel}</div>
          <div className="font-medium text-white truncate mt-0.5">{session.nama}</div>
          <div className="font-mono text-[11px] text-slate-400 mt-0.5">@{session.username}</div>
        </div>
      </aside>

      {/* Area Konten Utama */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar 3 Zona */}
        <header className="sticky top-0 z-20 h-12 lg:h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 lg:gap-8 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="lg:hidden w-7 h-7 rounded-md bg-teal-700 flex items-center justify-center shrink-0">
              <BookOpen className="w-3.5 h-3.5 text-white" />
            </div>
            <div className="text-xs sm:text-sm text-slate-500 truncate">
              <span className="hidden sm:inline">Perpustakaan Umum</span>
              <span className="hidden sm:inline mx-2 text-slate-300">/</span>
              <span className="font-semibold text-slate-900">{activeTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isMember && (
              <button
                type="button"
                onClick={() => setMemberSection('notifikasi')}
                aria-label="Buka notifikasi"
                className={`lg:hidden inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  memberSection === 'notifikasi'
                    ? 'bg-teal-50 border-teal-200 text-teal-800'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Bell className="w-3.5 h-3.5" />
                {unreadNotifCount > 0 && (
                  <span className="font-mono tabular-nums text-[11px] font-semibold text-teal-700">
                    {unreadNotifCount}
                  </span>
                )}
              </button>
            )}
            <span className="hidden sm:inline text-xs text-slate-600 whitespace-nowrap">
              {session.nama} · <strong className="text-slate-900">{roleLabel}</strong>
            </span>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {isMember ? (
            <MemberPortalPage section={memberSection} />
          ) : (
            <>
              {staffMenu === 'dashboard' && (
                <DashboardPage onNavigate={(m) => setStaffMenu(m as StaffMenu)} />
              )}
              {staffMenu === 'sirkulasi' && <SirkulasiPage />}
              {staffMenu === 'koleksi' && <KoleksiPage />}
              {staffMenu === 'pengadaan' && <PengadaanPage />}
              {staffMenu === 'anggota' && <AnggotaPage />}
              {staffMenu === 'denda' && <DendaPage />}
              {staffMenu === 'laporan' && <LaporanPage />}
              {staffMenu === 'admin' && isAdmin && <AdminPage />}
            </>
          )}
        </main>
      </div>

      {/* Sheet Menu Lainnya untuk Petugas/Admin di Mobile */}
      {!isMember && mobileMoreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-slate-900/40 flex flex-col justify-end no-print"
          onClick={() => setMobileMoreOpen(false)}
        >
          <div
            className="bg-white rounded-t-2xl border-t border-slate-200 p-4 pb-20 space-y-3 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-1 pb-2 border-b border-slate-100">
              <div>
                <div className="text-sm font-semibold text-slate-900">{session.nama}</div>
                <div className="text-xs text-slate-500">
                  {roleLabel} · @{session.username}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                aria-label="Tutup menu lainnya"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {staffMoreItems.map((item) => {
                const active = staffMenu === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setStaffMenu(item.key);
                      setMobileMoreOpen(false);
                    }}
                    className={`flex items-center gap-3 p-3 rounded-xl border text-left text-xs font-medium transition-colors ${
                      active
                        ? 'bg-teal-50 border-teal-200 text-teal-800'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className={active ? 'text-teal-700' : 'text-slate-500'}>{item.icon}</span>
                    <span className="leading-snug">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Navigasi Bawah Khusus Mobile (gaya 5 tab seperti referensi) */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="lg:hidden fixed bottom-0 inset-x-0 z-50 bg-white border-t border-slate-200 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] pb-[env(safe-area-inset-bottom)] no-print"
      >
        <div className="grid grid-cols-5 h-16 max-w-lg mx-auto">
          {isMember ? (
            <>
              {(
                [
                  { key: 'katalog', label: 'Katalog', icon: BookOpen },
                  { key: 'pinjaman', label: 'Pinjaman', icon: FileText },
                  { key: 'reservasi', label: 'Reservasi', icon: BookMarked },
                  { key: 'denda', label: 'Denda', icon: Banknote },
                  { key: 'profil', label: 'Profil', icon: UserCircle },
                ] as Array<{ key: MemberSection; label: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }>
              ).map((item) => {
                const Icon = item.icon;
                const active = memberSection === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setMemberSection(item.key)}
                    className={`flex flex-col items-center justify-center gap-1 px-1 transition-colors ${
                      active ? 'text-teal-700' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Icon className="w-5 h-5" strokeWidth={active ? 2.25 : 1.75} />
                    <span
                      className={`text-[11px] leading-none whitespace-nowrap truncate max-w-full ${
                        active ? 'font-semibold' : 'font-medium'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </>
          ) : (
            <>
              {(
                [
                  { key: 'dashboard', label: 'Beranda', icon: LayoutDashboard },
                  { key: 'sirkulasi', label: 'Sirkulasi', icon: ArrowLeftRight },
                  { key: 'koleksi', label: 'Koleksi', icon: BookOpen },
                  { key: 'anggota', label: 'Anggota', icon: Users },
                ] as Array<{ key: StaffMenu; label: string; icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }>
              ).map((item) => {
                const Icon = item.icon;
                const active = staffMenu === item.key && !mobileMoreOpen;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setStaffMenu(item.key);
                      setMobileMoreOpen(false);
                    }}
                    className={`flex flex-col items-center justify-center gap-1 px-1 transition-colors ${
                      active ? 'text-teal-700' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Icon className="w-5 h-5" strokeWidth={active ? 2.25 : 1.75} />
                    <span
                      className={`text-[11px] leading-none whitespace-nowrap truncate max-w-full ${
                        active ? 'font-semibold' : 'font-medium'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setMobileMoreOpen((o) => !o)}
                className={`flex flex-col items-center justify-center gap-1 px-1 transition-colors ${
                  mobileMoreOpen || isStaffMoreActive
                    ? 'text-teal-700'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <LayoutGrid
                  className="w-5 h-5"
                  strokeWidth={mobileMoreOpen || isStaffMoreActive ? 2.25 : 1.75}
                />
                <span
                  className={`text-[11px] leading-none whitespace-nowrap truncate max-w-full ${
                    mobileMoreOpen || isStaffMoreActive ? 'font-semibold' : 'font-medium'
                  }`}
                >
                  Lainnya
                </span>
              </button>
            </>
          )}
        </div>
      </nav>

      {/* Toast Umpan Balik */}
      {toasts.length > 0 && (
        <div className="fixed bottom-20 lg:bottom-4 right-4 z-50 space-y-2 max-w-sm w-full px-4 sm:px-0 no-print">
          {toasts.map((t) => (
            <div
              key={t.id}
              role="status"
              className={`p-3.5 rounded-xl border shadow-lg flex items-start justify-between gap-3 text-sm ${
                t.type === 'sukses'
                  ? 'bg-white border-emerald-200 text-slate-900'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              <div>
                <div
                  className={`text-xs font-semibold ${
                    t.type === 'sukses' ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {t.type === 'sukses' ? 'Berhasil' : 'Perhatian'}
                </div>
                <div className="text-xs mt-0.5 leading-relaxed">{t.text}</div>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="p-1 text-slate-400 hover:text-slate-700 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <LibraryProvider>
      <MainShell />
    </LibraryProvider>
  );
};

export default App;
