import React, { useState } from 'react';
import { Edit2, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { Modal } from '../components/Modal';
import { useLibrary } from '../context/LibraryContext';
import { libraryRepository } from '../services/libraryRepository';
import { formatRupiah } from '../utils/format';

type AdminTab = 'cabang' | 'rak' | 'petugas' | 'jenis_anggota';

export const AdminPage: React.FC = () => {
  const { db, runAction, resetDemoData } = useLibrary();
  const [tab, setTab] = useState<AdminTab>('cabang');

  // Cabang Modal
  const [cabModal, setCabModal] = useState(false);
  const [cabErr, setCabErr] = useState<string | null>(null);
  const [cabForm, setCabForm] = useState<{
    id_cabang?: number;
    nama_cabang: string;
    alamat: string;
    telepon: string;
  }>({ nama_cabang: '', alamat: '', telepon: '' });

  // Lokasi Rak Modal
  const [rakModal, setRakModal] = useState(false);
  const [rakErr, setRakErr] = useState<string | null>(null);
  const [rakForm, setRakForm] = useState<{
    id_lokasi?: number;
    id_cabang: number;
    kode_rak: string;
    lantai: string;
  }>({ id_cabang: db.cabang[0]?.id_cabang ?? 1, kode_rak: '', lantai: 'Lantai 1' });

  // Petugas & Akun Modal
  const [petModal, setPetModal] = useState(false);
  const [petErr, setPetErr] = useState<string | null>(null);
  const [petForm, setPetForm] = useState<{
    id_petugas?: number;
    id_cabang: number;
    nama_petugas: string;
    jenis_kelamin: 'L' | 'P';
    jabatan: string;
    username: string;
    password: string;
    role: 'admin' | 'petugas';
  }>({
    id_cabang: db.cabang[0]?.id_cabang ?? 1,
    nama_petugas: '',
    jenis_kelamin: 'L',
    jabatan: '',
    username: '',
    password: '',
    role: 'petugas',
  });

  // Jenis Anggota Modal
  const [jenisModal, setJenisModal] = useState(false);
  const [jenisErr, setJenisErr] = useState<string | null>(null);
  const [jenisForm, setJenisForm] = useState<{
    id_jenis?: number;
    nama_jenis: string;
    maks_pinjam: number;
    lama_pinjam_hari: number;
    denda_per_hari: number;
  }>({
    nama_jenis: '',
    maks_pinjam: 4,
    lama_pinjam_hari: 14,
    denda_per_hari: 1500,
  });

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title?: string;
    confirmLabel?: string;
    message: string;
    onConfirm: () => void;
  }>({ open: false, message: '', onConfirm: () => {} });

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Administrasi & Pengaturan Sistem
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Kelola jaringan cabang, lokasi rak, petugas & akun login, serta aturan peminjaman per jenis anggota.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            setConfirmState({
              open: true,
              title: 'Pulihkan Data Contoh',
              confirmLabel: 'Pulihkan Sekarang',
              message:
                'Seluruh perubahan data di localStorage akan dikembalikan ke data awal (seed). Lanjutkan?',
              onConfirm: resetDemoData,
            })
          }
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg self-start whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Data Seed
        </button>
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg w-fit max-w-full overflow-x-auto">
        {(
          [
            ['cabang', 'Cabang Perpustakaan'],
            ['rak', 'Lokasi Rak'],
            ['petugas', 'Petugas & Akun Login'],
            ['jenis_anggota', 'Jenis Anggota & Tarif Denda'],
          ] as [AdminTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tab === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: CABANG */}
      {tab === 'cabang' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Daftar Cabang ({db.cabang.length})
            </h2>
            <button
              type="button"
              onClick={() => {
                setCabForm({ nama_cabang: '', alamat: '', telepon: '' });
                setCabErr(null);
                setCabModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Tambah Cabang
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Nama Cabang</th>
                  <th className="py-3 px-4">Alamat</th>
                  <th className="py-3 px-4">Telepon</th>
                  <th className="py-3 px-4 text-right">Rak / Petugas</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {db.cabang.map((c) => {
                  const rakCount = db.lokasi_rak.filter((l) => l.id_cabang === c.id_cabang).length;
                  const petCount = db.petugas.filter((p) => p.id_cabang === c.id_cabang).length;
                  return (
                    <tr key={c.id_cabang} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-medium text-slate-900">{c.nama_cabang}</td>
                      <td className="py-3 px-4 text-slate-600">{c.alamat}</td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums">
                        {c.telepon}
                      </td>
                      <td className="py-3 px-4 text-right text-xs tabular-nums text-slate-600">
                        {rakCount} rak · {petCount} petugas
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setCabForm(c);
                              setCabErr(null);
                              setCabModal(true);
                            }}
                            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                message: `Hapus cabang "${c.nama_cabang}"?`,
                                onConfirm: () =>
                                  runAction(
                                    () => libraryRepository.hapusCabang(c.id_cabang),
                                    'Cabang berhasil dihapus.',
                                  ),
                              })
                            }
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-md"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: LOKASI RAK */}
      {tab === 'rak' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Lokasi Rak per Cabang ({db.lokasi_rak.length})
            </h2>
            <button
              type="button"
              onClick={() => {
                setRakForm({
                  id_cabang: db.cabang[0]?.id_cabang ?? 1,
                  kode_rak: '',
                  lantai: 'Lantai 1',
                });
                setRakErr(null);
                setRakModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Tambah Lokasi Rak
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Kode Rak</th>
                  <th className="py-3 px-4">Cabang</th>
                  <th className="py-3 px-4">Lantai</th>
                  <th className="py-3 px-4 text-right">Eksemplar</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {db.lokasi_rak.map((l) => {
                  const cab = db.cabang.find((c) => c.id_cabang === l.id_cabang);
                  const eksCount = db.eksemplar.filter((e) => e.id_lokasi === l.id_lokasi).length;
                  return (
                    <tr key={l.id_lokasi} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-medium text-slate-900">{l.kode_rak}</td>
                      <td className="py-3 px-4 text-slate-700">{cab?.nama_cabang ?? '-'}</td>
                      <td className="py-3 px-4 text-slate-600">{l.lantai}</td>
                      <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                        {eksCount} eks
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setRakForm(l);
                              setRakErr(null);
                              setRakModal(true);
                            }}
                            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                message: `Hapus lokasi rak "${l.kode_rak}"?`,
                                onConfirm: () =>
                                  runAction(
                                    () => libraryRepository.hapusLokasiRak(l.id_lokasi),
                                    'Lokasi rak berhasil dihapus.',
                                  ),
                              })
                            }
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-md"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: PETUGAS & AKUN LOGIN */}
      {tab === 'petugas' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Petugas & Akun Akses ({db.petugas.length})
            </h2>
            <button
              type="button"
              onClick={() => {
                setPetForm({
                  id_cabang: db.cabang[0]?.id_cabang ?? 1,
                  nama_petugas: '',
                  jenis_kelamin: 'L',
                  jabatan: 'Pustakawan Layanan',
                  username: '',
                  password: '',
                  role: 'petugas',
                });
                setPetErr(null);
                setPetModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Tambah Petugas & Akun
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Nama Petugas</th>
                  <th className="py-3 px-4">Cabang Penugasan</th>
                  <th className="py-3 px-4">Jabatan</th>
                  <th className="py-3 px-4">Username & Peran</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {db.petugas.map((p) => {
                  const cab = db.cabang.find((c) => c.id_cabang === p.id_cabang);
                  const akun = db.akun_login.find((a) => a.id_petugas === p.id_petugas);
                  return (
                    <tr key={p.id_petugas} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-medium text-slate-900">
                        {p.nama_petugas} ({p.jenis_kelamin})
                      </td>
                      <td className="py-3 px-4 text-slate-700">{cab?.nama_cabang ?? '-'}</td>
                      <td className="py-3 px-4 text-slate-600">{p.jabatan}</td>
                      <td className="py-3 px-4 text-xs">
                        <span className="font-mono text-slate-900">{akun?.username ?? '-'}</span> ·{' '}
                        <span className="uppercase font-semibold text-teal-700">
                          {akun?.role ?? '-'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setPetForm({
                                id_petugas: p.id_petugas,
                                id_cabang: p.id_cabang,
                                nama_petugas: p.nama_petugas,
                                jenis_kelamin: p.jenis_kelamin,
                                jabatan: p.jabatan,
                                username: akun?.username ?? '',
                                password: '',
                                role: (akun?.role === 'admin' ? 'admin' : 'petugas'),
                              });
                              setPetErr(null);
                              setPetModal(true);
                            }}
                            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                message: `Hapus petugas "${p.nama_petugas}" beserta akun loginnya?`,
                                onConfirm: () =>
                                  runAction(
                                    () => libraryRepository.hapusPetugas(p.id_petugas),
                                    'Petugas berhasil dihapus.',
                                  ),
                              })
                            }
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-md"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: JENIS ANGGOTA */}
      {tab === 'jenis_anggota' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Pengaturan Jenis Anggota
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Menentukan batas maksimal buku, durasi pinjam (hari), dan tarif denda keterlambatan per hari.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setJenisForm({
                  nama_jenis: '',
                  maks_pinjam: 4,
                  lama_pinjam_hari: 14,
                  denda_per_hari: 1500,
                });
                setJenisErr(null);
                setJenisModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Tambah Jenis Anggota
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Nama Jenis / Kalangan</th>
                  <th className="py-3 px-4 text-right">Maks. Pinjam</th>
                  <th className="py-3 px-4 text-right">Lama Pinjam</th>
                  <th className="py-3 px-4 text-right">Denda / Hari</th>
                  <th className="py-3 px-4 text-right">Jumlah Anggota</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {db.jenis_anggota.map((j) => {
                  const count = db.anggota.filter((a) => a.id_jenis === j.id_jenis).length;
                  return (
                    <tr key={j.id_jenis} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-medium text-slate-900">{j.nama_jenis}</td>
                      <td className="py-3 px-4 text-right tabular-nums">{j.maks_pinjam} buku</td>
                      <td className="py-3 px-4 text-right tabular-nums">{j.lama_pinjam_hari} hari</td>
                      <td className="py-3 px-4 text-right tabular-nums font-medium">
                        {formatRupiah(j.denda_per_hari)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-slate-600">
                        {count} orang
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setJenisForm(j);
                              setJenisErr(null);
                              setJenisModal(true);
                            }}
                            className="p-1.5 text-slate-600 hover:bg-slate-100 rounded-md"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                message: `Hapus jenis anggota "${j.nama_jenis}"?`,
                                onConfirm: () =>
                                  runAction(
                                    () => libraryRepository.hapusJenisAnggota(j.id_jenis),
                                    'Jenis anggota berhasil dihapus.',
                                  ),
                              })
                            }
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-md"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL CABANG */}
      <Modal
        open={cabModal}
        onClose={() => setCabModal(false)}
        title={cabForm.id_cabang ? 'Ubah Cabang' : 'Tambah Cabang'}
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const res = runAction(
              () => libraryRepository.simpanCabang(cabForm),
              'Data cabang berhasil disimpan.',
            );
            if (!res.ok) setCabErr(res.error ?? 'Gagal menyimpan.');
            else setCabModal(false);
          }}
          className="space-y-4"
        >
          {cabErr && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {cabErr}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Nama Cabang *</label>
            <input
              type="text"
              value={cabForm.nama_cabang}
              onChange={(e) => setCabForm({ ...cabForm, nama_cabang: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Alamat *</label>
            <textarea
              rows={2}
              value={cabForm.alamat}
              onChange={(e) => setCabForm({ ...cabForm, alamat: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Telepon *</label>
            <input
              type="text"
              value={cabForm.telepon}
              onChange={(e) => setCabForm({ ...cabForm, telepon: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setCabModal(false)}
              className="px-4 py-2 text-sm border border-slate-300 rounded-lg"
            >
              Batal
            </button>
            <button type="submit" className="px-4 py-2 text-sm text-white bg-teal-700 rounded-lg">
              Simpan
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL LOKASI RAK */}
      <Modal
        open={rakModal}
        onClose={() => setRakModal(false)}
        title={rakForm.id_lokasi ? 'Ubah Lokasi Rak' : 'Tambah Lokasi Rak'}
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const res = runAction(
              () => libraryRepository.simpanLokasiRak(rakForm),
              'Lokasi rak berhasil disimpan.',
            );
            if (!res.ok) setRakErr(res.error ?? 'Gagal menyimpan.');
            else setRakModal(false);
          }}
          className="space-y-4"
        >
          {rakErr && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {rakErr}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Cabang *</label>
            <select
              value={rakForm.id_cabang}
              onChange={(e) => setRakForm({ ...rakForm, id_cabang: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            >
              {db.cabang.map((c) => (
                <option key={c.id_cabang} value={c.id_cabang}>
                  {c.nama_cabang}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Kode Rak *</label>
            <input
              type="text"
              value={rakForm.kode_rak}
              onChange={(e) => setRakForm({ ...rakForm, kode_rak: e.target.value })}
              placeholder="Contoh: RAK-A2 (Referensi)"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Lantai *</label>
            <input
              type="text"
              value={rakForm.lantai}
              onChange={(e) => setRakForm({ ...rakForm, lantai: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setRakModal(false)}
              className="px-4 py-2 text-sm border border-slate-300 rounded-lg"
            >
              Batal
            </button>
            <button type="submit" className="px-4 py-2 text-sm text-white bg-teal-700 rounded-lg">
              Simpan
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL PETUGAS & AKUN */}
      <Modal
        open={petModal}
        onClose={() => setPetModal(false)}
        title={petForm.id_petugas ? 'Ubah Petugas & Akun' : 'Tambah Petugas & Akun Login'}
        maxWidthClass="max-w-lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const res = runAction(
              () => libraryRepository.simpanPetugasDanAkun(petForm),
              'Data petugas berhasil disimpan.',
            );
            if (!res.ok) setPetErr(res.error ?? 'Gagal menyimpan.');
            else setPetModal(false);
          }}
          className="space-y-4"
        >
          {petErr && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {petErr}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">Nama Petugas *</label>
              <input
                type="text"
                value={petForm.nama_petugas}
                onChange={(e) => setPetForm({ ...petForm, nama_petugas: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Cabang *</label>
              <select
                value={petForm.id_cabang}
                onChange={(e) => setPetForm({ ...petForm, id_cabang: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                {db.cabang.map((c) => (
                  <option key={c.id_cabang} value={c.id_cabang}>
                    {c.nama_cabang}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Jenis Kelamin</label>
              <select
                value={petForm.jenis_kelamin}
                onChange={(e) =>
                  setPetForm({ ...petForm, jenis_kelamin: e.target.value as 'L' | 'P' })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">Jabatan *</label>
              <input
                type="text"
                value={petForm.jabatan}
                onChange={(e) => setPetForm({ ...petForm, jabatan: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Username {!petForm.id_petugas && '*'}
              </label>
              <input
                type="text"
                disabled={Boolean(petForm.id_petugas)}
                value={petForm.username}
                onChange={(e) => setPetForm({ ...petForm, username: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Peran Akun</label>
              <select
                value={petForm.role}
                onChange={(e) =>
                  setPetForm({ ...petForm, role: e.target.value as 'admin' | 'petugas' })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="petugas">Petugas</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Password {petForm.id_petugas ? '(kosongkan jika tidak diubah)' : '*'}
              </label>
              <input
                type="password"
                value={petForm.password}
                onChange={(e) => setPetForm({ ...petForm, password: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setPetModal(false)}
              className="px-4 py-2 text-sm border border-slate-300 rounded-lg"
            >
              Batal
            </button>
            <button type="submit" className="px-4 py-2 text-sm text-white bg-teal-700 rounded-lg">
              Simpan
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL JENIS ANGGOTA */}
      <Modal
        open={jenisModal}
        onClose={() => setJenisModal(false)}
        title={jenisForm.id_jenis ? 'Ubah Jenis Anggota' : 'Tambah Jenis Anggota'}
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const res = runAction(
              () => libraryRepository.simpanJenisAnggota(jenisForm),
              'Pengaturan jenis anggota berhasil disimpan.',
            );
            if (!res.ok) setJenisErr(res.error ?? 'Gagal menyimpan.');
            else setJenisModal(false);
          }}
          className="space-y-4"
        >
          {jenisErr && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {jenisErr}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Nama Jenis Anggota *
            </label>
            <input
              type="text"
              value={jenisForm.nama_jenis}
              onChange={(e) => setJenisForm({ ...jenisForm, nama_jenis: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Maks. Pinjam</label>
              <input
                type="number"
                min={1}
                value={jenisForm.maks_pinjam}
                onChange={(e) => setJenisForm({ ...jenisForm, maks_pinjam: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Lama (Hari)</label>
              <input
                type="number"
                min={1}
                value={jenisForm.lama_pinjam_hari}
                onChange={(e) =>
                  setJenisForm({ ...jenisForm, lama_pinjam_hari: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Denda/Hari</label>
              <input
                type="number"
                min={0}
                step={500}
                value={jenisForm.denda_per_hari}
                onChange={(e) =>
                  setJenisForm({ ...jenisForm, denda_per_hari: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setJenisModal(false)}
              className="px-4 py-2 text-sm border border-slate-300 rounded-lg"
            >
              Batal
            </button>
            <button type="submit" className="px-4 py-2 text-sm text-white bg-teal-700 rounded-lg">
              Simpan
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={confirmState.open}
        onClose={() => setConfirmState((s) => ({ ...s, open: false }))}
        onConfirm={confirmState.onConfirm}
        title={confirmState.title}
        confirmLabel={confirmState.confirmLabel}
        message={confirmState.message}
      />
    </div>
  );
};
