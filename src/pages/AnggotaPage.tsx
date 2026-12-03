import React, { useMemo, useState } from 'react';
import { CalendarPlus, CreditCard, Edit2, Plus, Printer, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react';
import { BarcodeSvg } from '../components/BarcodeSvg';
import { ConfirmModal } from '../components/ConfirmModal';
import { PaginationBar, SearchToolbar } from '../components/DataTableControls';
import { Modal } from '../components/Modal';
import { useLibrary } from '../context/LibraryContext';
import { libraryRepository } from '../services/libraryRepository';
import { Anggota, JenisKelamin, StatusKeanggotaan } from '../types/erd';
import { addDaysISO, formatRupiah, formatTanggalSingkat, todayISO } from '../utils/format';

const PAGE_SIZE = 10;

const STATUS_STYLE: Record<StatusKeanggotaan, { label: string; cls: string }> = {
  aktif: { label: 'Aktif', cls: 'text-emerald-700 font-medium' },
  nonaktif: { label: 'Nonaktif', cls: 'text-slate-600 font-medium' },
  diblokir: { label: 'Diblokir', cls: 'text-rose-700 font-semibold' },
};

export const AnggotaPage: React.FC = () => {
  const { db, runAction } = useLibrary();
  const today = todayISO();

  const [search, setSearch] = useState('');
  const [filterJenis, setFilterJenis] = useState('semua');
  const [filterStatus, setFilterStatus] = useState('semua');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Anggota | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState({
    id_jenis: db.jenis_anggota[0]?.id_jenis ?? 1,
    nama: '',
    nik: '',
    jenis_kelamin: 'L' as JenisKelamin,
    alamat: '',
    email: '',
    telepon: '',
    status_keanggotaan: 'aktif' as StatusKeanggotaan,
    tgl_berlaku: addDaysISO(today, 365),
    usernameBaru: '',
    passwordBaru: '',
  });

  const [cardMember, setCardMember] = useState<Anggota | null>(null);
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    message: string;
    onConfirm: () => void;
  }>({ open: false, message: '', onConfirm: () => {} });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.anggota
      .map((a) => {
        const jenis = db.jenis_anggota.find((j) => j.id_jenis === a.id_jenis);
        const pinjamAktif = libraryRepository.getActiveBorrowedCount(a.id_anggota);
        const tunggakan = libraryRepository.getSisaDendaAnggota(a.id_anggota);
        return {
          ...a,
          namaJenis: jenis?.nama_jenis ?? '-',
          maksPinjam: jenis?.maks_pinjam ?? 0,
          pinjamAktif,
          tunggakan,
          expired: a.tgl_berlaku < today,
        };
      })
      .filter((a) => {
        if (filterJenis !== 'semua' && String(a.id_jenis) !== filterJenis) return false;
        if (filterStatus !== 'semua' && a.status_keanggotaan !== filterStatus) return false;
        if (!q) return true;
        return (
          a.nama.toLowerCase().includes(q) ||
          a.no_anggota.toLowerCase().includes(q) ||
          a.nik.includes(q) ||
          a.email.toLowerCase().includes(q)
        );
      });
  }, [db, search, filterJenis, filterStatus, today]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const openAdd = () => {
    setEditing(null);
    setForm({
      id_jenis: db.jenis_anggota[0]?.id_jenis ?? 1,
      nama: '',
      nik: '',
      jenis_kelamin: 'L',
      alamat: '',
      email: '',
      telepon: '',
      status_keanggotaan: 'aktif',
      tgl_berlaku: addDaysISO(today, 365),
      usernameBaru: '',
      passwordBaru: '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (a: Anggota) => {
    setEditing(a);
    setForm({
      id_jenis: a.id_jenis,
      nama: a.nama,
      nik: a.nik,
      jenis_kelamin: a.jenis_kelamin,
      alamat: a.alamat,
      email: a.email,
      telepon: a.telepon,
      status_keanggotaan: a.status_keanggotaan,
      tgl_berlaku: a.tgl_berlaku,
      usernameBaru: '',
      passwordBaru: '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const submitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const res = runAction(
      () =>
        libraryRepository.simpanAnggota({
          id_anggota: editing?.id_anggota,
          ...form,
        }),
      editing ? 'Data anggota berhasil diperbarui.' : 'Anggota baru berhasil didaftarkan.',
    );
    if (!res.ok) {
      setFormError(res.error ?? 'Gagal menyimpan data anggota.');
      return;
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Manajemen Anggota</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Melayani pelajar, mahasiswa, masyarakat umum, dan lansia. Kelola masa berlaku, pemblokiran, dan cetak kartu barcode.
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0 self-start"
        >
          <Plus className="w-4 h-4" />
          Daftar Anggota Baru
        </button>
      </div>

      {/* Ringkasan Aturan Jenis Anggota */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 no-print">
        {db.jenis_anggota.map((j) => {
          const jCount = db.anggota.filter((a) => a.id_jenis === j.id_jenis).length;
          return (
            <div key={j.id_jenis} className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm text-slate-900">{j.nama_jenis}</span>
                <span className="text-xs text-slate-500 tabular-nums">{jCount} anggota</span>
              </div>
              <div className="text-xs text-slate-600 mt-2 tabular-nums">
                Maks {j.maks_pinjam} buku · {j.lama_pinjam_hari} hari · Denda{' '}
                {formatRupiah(j.denda_per_hari)}/hari
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden no-print">
        <div className="p-4 border-b border-slate-200">
          <SearchToolbar
            search={search}
            onSearchChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Cari nama, nomor anggota, NIK, atau email..."
          >
            <select
              value={filterJenis}
              onChange={(e) => {
                setFilterJenis(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700"
            >
              <option value="semua">Semua Kalangan</option>
              {db.jenis_anggota.map((j) => (
                <option key={j.id_jenis} value={String(j.id_jenis)}>
                  {j.nama_jenis}
                </option>
              ))}
            </select>
            <select
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700"
            >
              <option value="semua">Semua Status</option>
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
              <option value="diblokir">Diblokir</option>
            </select>
          </SearchToolbar>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">No. Anggota & Nama</th>
                <th className="py-3 px-4">Jenis</th>
                <th className="py-3 px-4">Kontak</th>
                <th className="py-3 px-4">Masa Berlaku & Status</th>
                <th className="py-3 px-4 text-right">Pinjaman / Denda</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {paged.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    Tidak ada anggota yang sesuai pencarian.
                  </td>
                </tr>
              ) : (
                paged.map((a) => {
                  const st = STATUS_STYLE[a.status_keanggotaan];
                  return (
                    <tr key={a.id_anggota} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{a.nama}</div>
                        <div className="font-mono text-xs text-slate-500 mt-0.5 tabular-nums">
                          {a.no_anggota} · NIK {a.nik}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-700">{a.namaJenis}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        <div>{a.telepon}</div>
                        <div className="text-slate-500">{a.email || '-'}</div>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <span className={st.cls}>{st.label}</span>
                        <div
                          className={`mt-0.5 tabular-nums ${
                            a.expired ? 'text-rose-700 font-medium' : 'text-slate-500'
                          }`}
                        >
                          s.d. {formatTanggalSingkat(a.tgl_berlaku)}
                          {a.expired ? ' (Kedaluwarsa)' : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right text-xs tabular-nums">
                        <div className="text-slate-800 font-medium">
                          {a.pinjamAktif} / {a.maksPinjam} buku
                        </div>
                        <div
                          className={
                            a.tunggakan > 0 ? 'text-rose-700 font-semibold mt-0.5' : 'text-slate-500 mt-0.5'
                          }
                        >
                          {a.tunggakan > 0 ? formatRupiah(a.tunggakan) : 'Bebas denda'}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setCardMember(a)}
                            title="Cetak Kartu Anggota"
                            className="p-1.5 text-teal-700 hover:bg-teal-50 rounded-md"
                          >
                            <CreditCard className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              runAction(
                                () => libraryRepository.perpanjangMasaBerlakuAnggota(a.id_anggota, 365),
                                `Masa berlaku kartu ${a.nama} diperpanjang 1 tahun.`,
                              )
                            }
                            title="Perpanjang Masa Berlaku (+1 Tahun)"
                            className="p-1.5 text-sky-700 hover:bg-sky-50 rounded-md"
                          >
                            <CalendarPlus className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const nextStatus: StatusKeanggotaan =
                                a.status_keanggotaan === 'diblokir' ? 'aktif' : 'diblokir';
                              runAction(
                                () => libraryRepository.ubahStatusAnggota(a.id_anggota, nextStatus),
                                nextStatus === 'diblokir'
                                  ? `Anggota ${a.nama} diblokir.`
                                  : `Anggota ${a.nama} diaktifkan kembali.`,
                              );
                            }}
                            title={a.status_keanggotaan === 'diblokir' ? 'Aktifkan Anggota' : 'Blokir Anggota'}
                            className={`p-1.5 rounded-md ${
                              a.status_keanggotaan === 'diblokir'
                                ? 'text-emerald-700 hover:bg-emerald-50'
                                : 'text-amber-700 hover:bg-amber-50'
                            }`}
                          >
                            {a.status_keanggotaan === 'diblokir' ? (
                              <ShieldCheck className="w-4 h-4" />
                            ) : (
                              <ShieldAlert className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(a)}
                            title="Ubah Data"
                            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                message: `Hapus anggota "${a.nama}"? Anggota dengan riwayat transaksi atau denda tidak boleh dihapus.`,
                                onConfirm: () =>
                                  runAction(
                                    () => libraryRepository.hapusAnggota(a.id_anggota),
                                    'Data anggota berhasil dihapus.',
                                  ),
                              })
                            }
                            title="Hapus Anggota"
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-md"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          page={safePage}
          totalPages={totalPages}
          totalItems={filtered.length}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </div>

      {/* MODAL FORM ANGGOTA */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Ubah Anggota: ${editing.nama}` : 'Pendaftaran Anggota Baru'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={submitForm} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Nama Lengkap *</label>
              <input
                type="text"
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                NIK (16 Digit) *
              </label>
              <input
                type="text"
                maxLength={16}
                value={form.nik}
                onChange={(e) => setForm({ ...form, nik: e.target.value.replace(/\D/g, '') })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Jenis Anggota *
              </label>
              <select
                value={form.id_jenis}
                onChange={(e) => setForm({ ...form, id_jenis: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                {db.jenis_anggota.map((j) => (
                  <option key={j.id_jenis} value={j.id_jenis}>
                    {j.nama_jenis} (Maks {j.maks_pinjam} buku / {j.lama_pinjam_hari} hari)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Jenis Kelamin</label>
              <select
                value={form.jenis_kelamin}
                onChange={(e) =>
                  setForm({ ...form, jenis_kelamin: e.target.value as JenisKelamin })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">No. Telepon *</label>
              <input
                type="text"
                value={form.telepon}
                onChange={(e) => setForm({ ...form, telepon: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">Alamat *</label>
              <textarea
                rows={2}
                value={form.alamat}
                onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Status Keanggotaan
              </label>
              <select
                value={form.status_keanggotaan}
                onChange={(e) =>
                  setForm({ ...form, status_keanggotaan: e.target.value as StatusKeanggotaan })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="aktif">Aktif</option>
                <option value="nonaktif">Nonaktif</option>
                <option value="diblokir">Diblokir</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Berlaku Hingga *
              </label>
              <input
                type="date"
                value={form.tgl_berlaku}
                onChange={(e) => setForm({ ...form, tgl_berlaku: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            {!editing && (
              <>
                <div className="sm:col-span-2 pt-2 border-t border-slate-200 text-xs font-medium text-slate-500">
                  Akun Login Portal Anggota (Opsional)
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Username Portal
                  </label>
                  <input
                    type="text"
                    value={form.usernameBaru}
                    onChange={(e) => setForm({ ...form, usernameBaru: e.target.value })}
                    placeholder="Kosongkan jika belum dibuat"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Password Awal
                  </label>
                  <input
                    type="password"
                    value={form.passwordBaru}
                    onChange={(e) => setForm({ ...form, passwordBaru: e.target.value })}
                    placeholder="Default: anggota123"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm border border-slate-300 rounded-lg"
            >
              Batal
            </button>
            <button type="submit" className="px-4 py-2 text-sm text-white bg-teal-700 rounded-lg">
              Simpan Anggota
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL KARTU ANGGOTA + CETAK */}
      <Modal
        open={Boolean(cardMember)}
        onClose={() => setCardMember(null)}
        title="Kartu Anggota Perpustakaan Umum"
        subtitle="Siap dicetak untuk verifikasi peminjaman di seluruh cabang."
        maxWidthClass="max-w-lg"
      >
        {cardMember && (
          <div className="space-y-5">
            <div className="border border-slate-300 rounded-xl overflow-hidden bg-white print-container">
              <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
                <div>
                  <div className="font-display font-bold text-sm">
                    PERPUSTAKAAN UMUM DAERAH
                  </div>
                  <div className="text-[11px] text-slate-300">
                    Kartu Tanda Anggota Resmi Lintas Cabang
                  </div>
                </div>
                <div className="font-mono text-xs text-teal-300 tabular-nums">
                  {cardMember.no_anggota}
                </div>
              </div>
              <div className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1.5 text-sm">
                  <div className="font-display font-bold text-base text-slate-900">
                    {cardMember.nama}
                  </div>
                  <div className="text-xs text-slate-600">
                    Kategori:{' '}
                    <strong className="text-slate-900">
                      {db.jenis_anggota.find((j) => j.id_jenis === cardMember.id_jenis)?.nama_jenis}
                    </strong>
                  </div>
                  <div className="text-xs text-slate-600 font-mono tabular-nums">
                    NIK: {cardMember.nik}
                  </div>
                  <div className="text-xs text-slate-600 tabular-nums">
                    Berlaku s.d. {formatTanggalSingkat(cardMember.tgl_berlaku)}
                  </div>
                  <div className="text-xs text-slate-500 max-w-xs">{cardMember.alamat}</div>
                </div>
                <div className="p-2 border border-slate-200 rounded-lg bg-white self-center sm:self-auto">
                  <BarcodeSvg value={cardMember.no_anggota} height={44} />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 no-print">
              <button
                type="button"
                onClick={() => setCardMember(null)}
                className="px-4 py-2 text-sm border border-slate-300 rounded-lg"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                <Printer className="w-4 h-4" />
                Cetak Kartu
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={confirmState.open}
        onClose={() => setConfirmState((s) => ({ ...s, open: false }))}
        onConfirm={confirmState.onConfirm}
        message={confirmState.message}
      />
    </div>
  );
};
