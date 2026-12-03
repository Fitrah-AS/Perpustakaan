import React, { useMemo, useState } from 'react';
import { CheckCircle2, Plus, RefreshCw, RotateCcw, ScanBarcode, Trash2 } from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { PaginationBar, SearchToolbar } from '../components/DataTableControls';
import { Modal } from '../components/Modal';
import { useLibrary } from '../context/LibraryContext';
import { libraryRepository } from '../services/libraryRepository';
import { KondisiKembali } from '../types/erd';
import { diffDays, formatRupiah, formatTanggalSingkat, todayISO } from '../utils/format';

type SirkulasiTab = 'pinjam_cepat' | 'aktif_kembali' | 'reservasi' | 'riwayat';
const PAGE_SIZE = 10;

export const SirkulasiPage: React.FC = () => {
  const { db, session, notify, runAction } = useLibrary();
  const today = todayISO();

  const [tab, setTab] = useState<SirkulasiTab>('pinjam_cepat');

  // ==================== STATE PEMINJAMAN CEPAT ====================
  const [selectedMemberId, setSelectedMemberId] = useState<number>(
    db.anggota.find((a) => a.status_keanggotaan === 'aktif')?.id_anggota ?? 1,
  );
  const [barcodeInput, setBarcodeInput] = useState('');
  const [cartBarcodes, setCartBarcodes] = useState<string[]>([]);

  // ==================== STATE PENGEMBALIAN & PERPANJANGAN ====================
  const [searchAktif, setSearchAktif] = useState('');
  const [pageAktif, setPageAktif] = useState(1);
  const [returnModalDetailId, setReturnModalDetailId] = useState<number | null>(null);
  const [returnKondisi, setReturnKondisi] = useState<KondisiKembali>('baik');
  const [returnFineNominal, setReturnFineNominal] = useState<number>(50000);

  // ==================== STATE RESERVASI ====================
  const [resvModalOpen, setResvModalOpen] = useState(false);
  const [resvForm, setResvForm] = useState({ id_anggota: 1, id_buku: 10 });
  const [resvError, setResvError] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    message: string;
    onConfirm: () => void;
  }>({ open: false, message: '', onConfirm: () => {} });

  // Info kelayakan anggota terpilih untuk Peminjaman Cepat
  const selectedMemberInfo = useMemo(() => {
    const member = db.anggota.find((a) => a.id_anggota === selectedMemberId);
    if (!member) return null;
    const jenis = db.jenis_anggota.find((j) => j.id_jenis === member.id_jenis);
    const activeCount = libraryRepository.getActiveBorrowedCount(member.id_anggota);
    const unpaidFine = libraryRepository.getSisaDendaAnggota(member.id_anggota);
    const expired = member.tgl_berlaku < today;
    const eligible =
      member.status_keanggotaan === 'aktif' &&
      !expired &&
      unpaidFine === 0 &&
      activeCount < (jenis?.maks_pinjam ?? 0);

    return {
      member,
      jenis,
      activeCount,
      unpaidFine,
      expired,
      eligible,
      remainingQuota: Math.max(0, (jenis?.maks_pinjam ?? 0) - activeCount),
    };
  }, [db, selectedMemberId, today]);

  // Daftar eksemplar yang tersedia (atau dipesan khusus untuk anggota terpilih)
  const borrowableCopies = useMemo(() => {
    return db.eksemplar
      .filter((e) => {
        if (e.status === 'tersedia') return true;
        if (e.status === 'dipesan') {
          return db.reservasi.some(
            (r) =>
              r.id_buku === e.id_buku &&
              r.id_anggota === selectedMemberId &&
              r.status === 'tersedia',
          );
        }
        return false;
      })
      .map((e) => {
        const book = db.buku.find((b) => b.id_buku === e.id_buku);
        const rak = db.lokasi_rak.find((l) => l.id_lokasi === e.id_lokasi);
        const cab = rak ? db.cabang.find((c) => c.id_cabang === rak.id_cabang) : undefined;
        return { ...e, judul: book?.judul ?? '-', lokasi: `${cab?.nama_cabang ?? ''} · ${rak?.kode_rak ?? ''}` };
      });
  }, [db, selectedMemberId]);

  const handleAddBarcode = (codeOverride?: string) => {
    const code = (codeOverride ?? barcodeInput).trim().toUpperCase();
    if (!code) {
      notify('galat', 'Ketik atau pindai kode barcode eksemplar terlebih dahulu.');
      return;
    }
    if (cartBarcodes.includes(code)) {
      notify('galat', `Barcode ${code} sudah ada di daftar peminjaman.`);
      return;
    }
    const copy = db.eksemplar.find((e) => e.kode_barcode.toUpperCase() === code);
    if (!copy) {
      notify('galat', `Barcode "${code}" tidak ditemukan.`);
      return;
    }
    if (copy.status !== 'tersedia') {
      const heldForThisMember =
        copy.status === 'dipesan' &&
        db.reservasi.some(
          (r) =>
            r.id_buku === copy.id_buku &&
            r.id_anggota === selectedMemberId &&
            r.status === 'tersedia',
        );
      if (!heldForThisMember) {
        notify('galat', `Eksemplar ${code} sedang berstatus "${copy.status}" dan tidak dapat dipinjam.`);
        return;
      }
    }
    if (selectedMemberInfo && cartBarcodes.length >= selectedMemberInfo.remainingQuota) {
      notify(
        'galat',
        `Kuota pinjam tersisa hanya ${selectedMemberInfo.remainingQuota} buku untuk anggota ini.`,
      );
      return;
    }
    setCartBarcodes((prev) => [...prev, code]);
    if (!codeOverride) setBarcodeInput('');
  };

  const submitQuickLoan = () => {
    const idPetugas = session?.id_petugas ?? db.petugas[0]?.id_petugas ?? 1;
    const res = runAction(
      () => libraryRepository.buatPeminjaman(selectedMemberId, idPetugas, cartBarcodes),
      `Transaksi peminjaman berhasil disimpan (${cartBarcodes.length} buku).`,
    );
    if (res.ok) {
      setCartBarcodes([]);
      setBarcodeInput('');
    }
  };

  // ==================== DATA DETAIL PEMINJAMAN AKTIF ====================
  const activeDetails = useMemo(() => {
    const q = searchAktif.trim().toLowerCase();
    return db.detail_peminjaman
      .filter((d) => !db.pengembalian.some((r) => r.id_detail === d.id_detail))
      .map((d) => {
        const loan = db.peminjaman.find((p) => p.id_peminjaman === d.id_peminjaman)!;
        const member = db.anggota.find((a) => a.id_anggota === loan.id_anggota)!;
        const jenis = db.jenis_anggota.find((j) => j.id_jenis === member.id_jenis)!;
        const copy = db.eksemplar.find((e) => e.id_eksemplar === d.id_eksemplar)!;
        const book = db.buku.find((b) => b.id_buku === copy.id_buku)!;
        const lateDays = Math.max(0, diffDays(today, loan.tgl_jatuh_tempo));
        const hasOtherReservation = db.reservasi.some(
          (r) =>
            r.id_buku === book.id_buku &&
            r.id_anggota !== member.id_anggota &&
            (r.status === 'menunggu' || r.status === 'tersedia'),
        );
        return {
          detail: d,
          loan,
          member,
          jenis,
          copy,
          book,
          lateDays,
          estLateFine: lateDays * jenis.denda_per_hari,
          hasOtherReservation,
        };
      })
      .filter((row) => {
        if (!q) return true;
        return (
          row.member.nama.toLowerCase().includes(q) ||
          row.member.no_anggota.toLowerCase().includes(q) ||
          row.copy.kode_barcode.toLowerCase().includes(q) ||
          row.book.judul.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.loan.tgl_jatuh_tempo.localeCompare(b.loan.tgl_jatuh_tempo));
  }, [db, searchAktif, today]);

  const totalAktifPages = Math.max(1, Math.ceil(activeDetails.length / PAGE_SIZE));
  const safeAktifPage = Math.min(pageAktif, totalAktifPages);
  const pagedAktif = activeDetails.slice((safeAktifPage - 1) * PAGE_SIZE, safeAktifPage * PAGE_SIZE);

  const activeReturnRow = activeDetails.find((r) => r.detail.id_detail === returnModalDetailId) ?? null;

  const submitReturn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeReturnRow) return;
    const idPetugas = session?.id_petugas ?? db.petugas[0]?.id_petugas ?? 1;
    const res = runAction(
      () =>
        libraryRepository.kembalikanDetail({
          id_detail: activeReturnRow.detail.id_detail,
          id_petugas: idPetugas,
          kondisi_kembali: returnKondisi,
          denda_kerusakan_atau_hilang:
            returnKondisi === 'baik' ? 0 : returnFineNominal,
        }),
      'Pengembalian buku berhasil diproses.',
    );
    if (res.ok) {
      setReturnModalDetailId(null);
    }
  };

  // Judul yang bisa direservasi (semua eksemplarnya tidak tersedia)
  const reservableBooks = useMemo(() => {
    return db.buku.filter((b) => {
      const copies = db.eksemplar.filter((e) => e.id_buku === b.id_buku);
      return copies.length > 0 && copies.every((e) => e.status !== 'tersedia');
    });
  }, [db]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Layanan Sirkulasi</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Peminjaman cepat berbasis barcode eksemplar, pengembalian, perpanjangan, dan antrean reservasi.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg self-start overflow-x-auto max-w-full">
          {(
            [
              ['pinjam_cepat', 'Peminjaman Cepat'],
              ['aktif_kembali', `Kembali & Perpanjang (${activeDetails.length})`],
              ['reservasi', 'Daftar Reservasi'],
              ['riwayat', 'Riwayat Transaksi'],
            ] as [SirkulasiTab, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === key
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: PEMINJAMAN CEPAT */}
      {tab === 'pinjam_cepat' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Kolom Kiri: Pilih Anggota & Scan Barcode */}
          <div className="lg:col-span-7 space-y-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h2 className="font-display text-base font-semibold text-slate-900">
                1. Pilih Anggota Peminjam
              </h2>
              <select
                value={selectedMemberId}
                onChange={(e) => {
                  setSelectedMemberId(Number(e.target.value));
                  setCartBarcodes([]);
                }}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
              >
                {db.anggota.map((a) => {
                  const j = db.jenis_anggota.find((x) => x.id_jenis === a.id_jenis);
                  return (
                    <option key={a.id_anggota} value={a.id_anggota}>
                      {a.no_anggota} — {a.nama} ({j?.nama_jenis}) [{a.status_keanggotaan}]
                    </option>
                  );
                })}
              </select>

              {selectedMemberInfo && (
                <div
                  className={`p-4 rounded-lg border text-sm ${
                    selectedMemberInfo.eligible
                      ? 'bg-emerald-50/50 border-emerald-200'
                      : 'bg-rose-50/60 border-rose-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-slate-900">
                      {selectedMemberInfo.member.nama} · {selectedMemberInfo.jenis?.nama_jenis}
                    </div>
                    <span
                      className={`text-xs font-semibold ${
                        selectedMemberInfo.eligible ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {selectedMemberInfo.eligible ? 'Memenuhi Syarat Pinjam' : 'Tidak Dapat Meminjam'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3 text-xs tabular-nums">
                    <div>
                      <span className="text-slate-500 block">Status</span>
                      <strong className="text-slate-800">
                        {selectedMemberInfo.member.status_keanggotaan}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Masa Berlaku</span>
                      <strong
                        className={selectedMemberInfo.expired ? 'text-rose-700' : 'text-slate-800'}
                      >
                        {formatTanggalSingkat(selectedMemberInfo.member.tgl_berlaku)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Kuota Pinjam</span>
                      <strong className="text-slate-800">
                        {selectedMemberInfo.activeCount} / {selectedMemberInfo.jenis?.maks_pinjam} buku
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Tunggakan Denda</span>
                      <strong
                        className={
                          selectedMemberInfo.unpaidFine > 0 ? 'text-rose-700' : 'text-slate-800'
                        }
                      >
                        {formatRupiah(selectedMemberInfo.unpaidFine)}
                      </strong>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h2 className="font-display text-base font-semibold text-slate-900">
                2. Pindai atau Ketik Barcode Eksemplar
              </h2>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <ScanBarcode className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={barcodeInput}
                    onChange={(e) => setBarcodeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddBarcode();
                      }
                    }}
                    placeholder="Contoh: PERP-0002"
                    className="w-full pl-9 pr-3 py-2 text-sm font-mono uppercase border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleAddBarcode()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-800 hover:bg-slate-900 rounded-lg whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Tambah ke Daftar
                </button>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-500 mb-2">
                  Pilih cepat eksemplar tersedia (klik untuk tambah):
                </div>
                <div className="max-h-56 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100">
                  {borrowableCopies.slice(0, 20).map((copy) => {
                    const inCart = cartBarcodes.includes(copy.kode_barcode);
                    return (
                      <div
                        key={copy.id_eksemplar}
                        className="px-3 py-2 flex items-center justify-between gap-2 text-xs hover:bg-slate-50"
                      >
                        <div className="min-w-0">
                          <span className="font-mono font-semibold text-slate-800">
                            {copy.kode_barcode}
                          </span>{' '}
                          · <span className="text-slate-900 font-medium">{copy.judul}</span>
                          <div className="text-[11px] text-slate-500 truncate">
                            {copy.lokasi}
                            {copy.status === 'dipesan' ? ' · Siap diambil (Reservasi Anda)' : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={inCart}
                          onClick={() => handleAddBarcode(copy.kode_barcode)}
                          className="px-2.5 py-1 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 rounded disabled:opacity-40 whitespace-nowrap shrink-0"
                        >
                          {inCart ? 'Ditambahkan' : 'Pilih'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Kolom Kanan: Ringkasan Keranjang Pinjam */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                3. Daftar Buku Akan Dipinjam
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                Lama pinjam {selectedMemberInfo?.jenis?.lama_pinjam_hari ?? 14} hari · Denda{' '}
                {formatRupiah(selectedMemberInfo?.jenis?.denda_per_hari ?? 1500)}/hari
              </p>

              <div className="mt-4 divide-y divide-slate-200 border border-slate-200 rounded-lg">
                {cartBarcodes.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    Belum ada eksemplar dipilih. Pindai barcode atau pilih dari daftar di samping.
                  </div>
                ) : (
                  cartBarcodes.map((code) => {
                    const copy = db.eksemplar.find((e) => e.kode_barcode === code);
                    const book = copy ? db.buku.find((b) => b.id_buku === copy.id_buku) : undefined;
                    return (
                      <div key={code} className="p-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 truncate">
                            {book?.judul ?? '-'}
                          </div>
                          <div className="font-mono text-xs text-slate-500">{code}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setCartBarcodes((prev) => prev.filter((c) => c !== code))
                          }
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-200 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600">Total Buku Transaksi Ini</span>
                <strong className="text-slate-900 tabular-nums">{cartBarcodes.length} eksemplar</strong>
              </div>
              <button
                type="button"
                disabled={cartBarcodes.length === 0 || !selectedMemberInfo?.eligible}
                onClick={submitQuickLoan}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg disabled:opacity-40 disabled:pointer-events-none transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                Simpan Transaksi Peminjaman
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PENGEMBALIAN & PERPANJANGAN */}
      {tab === 'aktif_kembali' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <SearchToolbar
              search={searchAktif}
              onSearchChange={(val) => {
                setSearchAktif(val);
                setPageAktif(1);
              }}
              placeholder="Cari nama anggota, no. anggota, barcode, atau judul buku..."
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Anggota</th>
                  <th className="py-3 px-4">Barcode & Judul Buku</th>
                  <th className="py-3 px-4">Pinjam / Jatuh Tempo</th>
                  <th className="py-3 px-4">Perpanjangan</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {pagedAktif.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      Tidak ada peminjaman aktif saat ini.
                    </td>
                  </tr>
                ) : (
                  pagedAktif.map((row) => (
                    <tr key={row.detail.id_detail} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{row.member.nama}</div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          {row.member.no_anggota} · {row.jenis.nama_jenis}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{row.book.judul}</div>
                        <div className="font-mono text-xs text-slate-500 mt-0.5">
                          {row.copy.kode_barcode}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs tabular-nums">
                        <div className="text-slate-500">
                          Pinjam: {formatTanggalSingkat(row.loan.tgl_pinjam)}
                        </div>
                        <div
                          className={
                            row.lateDays > 0 ? 'text-rose-700 font-semibold mt-0.5' : 'text-slate-800 mt-0.5'
                          }
                        >
                          Tempo: {formatTanggalSingkat(row.loan.tgl_jatuh_tempo)}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs tabular-nums text-slate-700">
                        {row.detail.jumlah_perpanjangan} / 2 kali
                        {row.hasOtherReservation && (
                          <div className="text-[11px] text-amber-700 mt-0.5">
                            Direservasi anggota lain
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs tabular-nums">
                        {row.lateDays > 0 ? (
                          <div>
                            <span className="text-rose-700 font-semibold">
                              Terlambat {row.lateDays} hari
                            </span>
                            <div className="text-rose-700">{formatRupiah(row.estLateFine)}</div>
                          </div>
                        ) : (
                          <span className="text-emerald-700 font-medium">Aktif</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              runAction(
                                () => libraryRepository.perpanjangDetail(row.detail.id_detail),
                                `Masa pinjam "${row.book.judul}" berhasil diperpanjang.`,
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-md whitespace-nowrap"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            Perpanjang
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReturnModalDetailId(row.detail.id_detail);
                              setReturnKondisi('baik');
                              setReturnFineNominal(row.copy.harga_beli || 75000);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md whitespace-nowrap"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Kembalikan
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={safeAktifPage}
            totalPages={totalAktifPages}
            totalItems={activeDetails.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPageAktif}
          />
        </div>
      )}

      {/* TAB 3: DAFTAR RESERVASI */}
      {tab === 'reservasi' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Antrean Reservasi Buku
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Hanya judul yang seluruh eksemplarnya sedang tidak tersedia. Kadaluarsa 3 hari setelah buku tersedia.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setResvForm({
                  id_anggota: db.anggota.find((a) => a.status_keanggotaan === 'aktif')?.id_anggota ?? 1,
                  id_buku: reservableBooks[0]?.id_buku ?? 1,
                });
                setResvError(null);
                setResvModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0 self-start"
            >
              <Plus className="w-4 h-4" />
              Buat Reservasi
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Antrean</th>
                  <th className="py-3 px-4">Anggota</th>
                  <th className="py-3 px-4">Judul Buku</th>
                  <th className="py-3 px-4">Tgl Reservasi</th>
                  <th className="py-3 px-4">Batas Ambil</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {[...db.reservasi]
                  .sort((a, b) => a.id_reservasi - b.id_reservasi)
                  .map((r) => {
                    const m = db.anggota.find((a) => a.id_anggota === r.id_anggota);
                    const b = db.buku.find((x) => x.id_buku === r.id_buku);
                    const statusCls =
                      r.status === 'tersedia'
                        ? 'text-emerald-700 font-semibold'
                        : r.status === 'menunggu'
                          ? 'text-amber-700 font-medium'
                          : r.status === 'diambil'
                            ? 'text-sky-700 font-medium'
                            : 'text-slate-500';
                    return (
                      <tr key={r.id_reservasi} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums">
                          #{r.id_reservasi}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">{m?.nama ?? '-'}</div>
                          <div className="font-mono text-xs text-slate-500">{m?.no_anggota}</div>
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-800">{b?.judul ?? '-'}</td>
                        <td className="py-3 px-4 text-xs tabular-nums text-slate-600">
                          {formatTanggalSingkat(r.tgl_reservasi)}
                        </td>
                        <td className="py-3 px-4 text-xs tabular-nums text-slate-600">
                          {r.tgl_kadaluarsa ? formatTanggalSingkat(r.tgl_kadaluarsa) : '-'}
                        </td>
                        <td className="py-3 px-4 text-xs capitalize">
                          <span className={statusCls}>{r.status}</span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          {(r.status === 'menunggu' || r.status === 'tersedia') && (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmState({
                                  open: true,
                                  message: `Batalkan reservasi "${b?.judul}" untuk ${m?.nama}?`,
                                  onConfirm: () =>
                                    runAction(
                                      () => libraryRepository.batalkanReservasi(r.id_reservasi),
                                      'Reservasi berhasil dibatalkan.',
                                    ),
                                })
                              }
                              className="text-xs font-medium text-rose-600 hover:underline"
                            >
                              Batalkan
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: RIWAYAT TRANSAKSI */}
      {tab === 'riwayat' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Anggota</th>
                  <th className="py-3 px-4">Petugas</th>
                  <th className="py-3 px-4">Tgl & Jam Pinjam</th>
                  <th className="py-3 px-4">Jatuh Tempo</th>
                  <th className="py-3 px-4 text-right">Total Buku</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {[...db.peminjaman]
                  .sort((a, b) => b.id_peminjaman - a.id_peminjaman)
                  .map((loan) => {
                    const m = db.anggota.find((a) => a.id_anggota === loan.id_anggota);
                    const p = db.petugas.find((x) => x.id_petugas === loan.id_petugas);
                    const stCls =
                      loan.status === 'selesai'
                        ? 'text-emerald-700 font-medium'
                        : loan.status === 'terlambat'
                          ? 'text-rose-700 font-semibold'
                          : 'text-sky-700 font-medium';
                    return (
                      <tr key={loan.id_peminjaman} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums">
                          PJM-{String(loan.id_peminjaman).padStart(3, '0')}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900">{m?.nama ?? '-'}</td>
                        <td className="py-3 px-4 text-slate-600 text-xs">{p?.nama_petugas ?? '-'}</td>
                        <td className="py-3 px-4 text-xs tabular-nums text-slate-600">
                          {formatTanggalSingkat(loan.tgl_pinjam)} · {loan.jam_pinjam} WIB
                        </td>
                        <td className="py-3 px-4 text-xs tabular-nums text-slate-700">
                          {formatTanggalSingkat(loan.tgl_jatuh_tempo)}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-slate-800">
                          {loan.total_buku} eks
                        </td>
                        <td className="py-3 px-4 text-xs capitalize">
                          <span className={stCls}>{loan.status}</span>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL PENGEMBALIAN BUKU */}
      <Modal
        open={Boolean(activeReturnRow)}
        onClose={() => setReturnModalDetailId(null)}
        title="Proses Pengembalian Buku"
        subtitle={
          activeReturnRow
            ? `${activeReturnRow.book.judul} (${activeReturnRow.copy.kode_barcode})`
            : undefined
        }
        maxWidthClass="max-w-lg"
      >
        {activeReturnRow && (
          <form onSubmit={submitReturn} className="space-y-4">
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1.5">
              <div>
                Anggota: <strong className="text-slate-900">{activeReturnRow.member.nama}</strong> (
                {activeReturnRow.jenis.nama_jenis})
              </div>
              <div className="tabular-nums">
                Jatuh Tempo: <strong>{formatTanggalSingkat(activeReturnRow.loan.tgl_jatuh_tempo)}</strong>{' '}
                · Kembali Hari Ini: <strong>{formatTanggalSingkat(today)}</strong>
              </div>
              {activeReturnRow.lateDays > 0 ? (
                <div className="text-rose-700 font-semibold tabular-nums">
                  Terlambat {activeReturnRow.lateDays} hari ×{' '}
                  {formatRupiah(activeReturnRow.jenis.denda_per_hari)} ={' '}
                  {formatRupiah(activeReturnRow.estLateFine)}
                </div>
              ) : (
                <div className="text-emerald-700 font-medium">Tepat waktu (tidak ada denda terlambat)</div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Kondisi Buku Saat Dikembalikan *
              </label>
              <select
                value={returnKondisi}
                onChange={(e) => setReturnKondisi(e.target.value as KondisiKembali)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="baik">Baik (dapat dipinjam kembali / alokasi reservasi)</option>
                <option value="rusak">Rusak (dikenakan denda kerusakan)</option>
                <option value="hilang">Hilang (dikenakan denda penggantian)</option>
              </select>
            </div>

            {(returnKondisi === 'rusak' || returnKondisi === 'hilang') && (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Nominal Denda {returnKondisi === 'rusak' ? 'Kerusakan' : 'Kehilangan'} (Rp) *
                </label>
                <input
                  type="number"
                  min={1000}
                  step={500}
                  value={returnFineNominal}
                  onChange={(e) => setReturnFineNominal(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm tabular-nums border border-slate-300 rounded-lg"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Harga beli tercatat eksemplar ini:{' '}
                  {formatRupiah(activeReturnRow.copy.harga_beli)}.
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setReturnModalDetailId(null)}
                className="px-4 py-2 text-sm border border-slate-300 rounded-lg"
              >
                Batal
              </button>
              <button type="submit" className="px-4 py-2 text-sm text-white bg-teal-700 rounded-lg">
                Konfirmasi Pengembalian
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* MODAL BUAT RESERVASI */}
      <Modal
        open={resvModalOpen}
        onClose={() => setResvModalOpen(false)}
        title="Buat Reservasi Judul Buku"
        subtitle="Hanya berlaku untuk judul yang seluruh eksemplarnya sedang dipinjam/dipesan."
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const res = runAction(
              () => libraryRepository.buatReservasi(resvForm.id_anggota, resvForm.id_buku),
              'Reservasi berhasil ditambahkan ke antrean.',
            );
            if (!res.ok) setResvError(res.error ?? 'Gagal membuat reservasi.');
            else setResvModalOpen(false);
          }}
          className="space-y-4"
        >
          {resvError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {resvError}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Anggota *</label>
            <select
              value={resvForm.id_anggota}
              onChange={(e) => setResvForm({ ...resvForm, id_anggota: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            >
              {db.anggota
                .filter((a) => a.status_keanggotaan === 'aktif')
                .map((a) => (
                  <option key={a.id_anggota} value={a.id_anggota}>
                    {a.no_anggota} — {a.nama}
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Judul Buku (Stok Tersedia 0) *
            </label>
            {reservableBooks.length === 0 ? (
              <div className="p-3 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg">
                Saat ini seluruh judul buku masih memiliki eksemplar yang tersedia untuk dipinjam langsung.
              </div>
            ) : (
              <select
                value={resvForm.id_buku}
                onChange={(e) => setResvForm({ ...resvForm, id_buku: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                {reservableBooks.map((b) => (
                  <option key={b.id_buku} value={b.id_buku}>
                    {b.judul}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setResvModalOpen(false)}
              className="px-4 py-2 text-sm border border-slate-300 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={reservableBooks.length === 0}
              className="px-4 py-2 text-sm text-white bg-teal-700 rounded-lg disabled:opacity-40"
            >
              Simpan Reservasi
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={confirmState.open}
        onClose={() => setConfirmState((s) => ({ ...s, open: false }))}
        onConfirm={confirmState.onConfirm}
        title="Konfirmasi Pembatalan"
        confirmLabel="Ya, Batalkan"
        message={confirmState.message}
      />
    </div>
  );
};
