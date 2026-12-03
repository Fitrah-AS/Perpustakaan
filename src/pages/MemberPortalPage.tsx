import React, { useMemo, useState } from 'react';
import { Bell, BookMarked, Check, Printer, RefreshCw } from 'lucide-react';
import { BarcodeSvg } from '../components/BarcodeSvg';
import { ConfirmModal } from '../components/ConfirmModal';
import { PaginationBar, SearchToolbar } from '../components/DataTableControls';
import { Modal } from '../components/Modal';
import { useLibrary } from '../context/LibraryContext';
import { libraryRepository } from '../services/libraryRepository';
import {
  diffDays,
  formatRupiah,
  formatTanggalSingkat,
  formatTanggalWaktu,
  todayISO,
} from '../utils/format';

export type MemberSection = 'katalog' | 'pinjaman' | 'reservasi' | 'denda' | 'notifikasi' | 'profil';

interface MemberPortalPageProps {
  section: MemberSection;
}

const PAGE_SIZE = 9;

export const MemberPortalPage: React.FC<MemberPortalPageProps> = ({ section }) => {
  const { db, session, runAction } = useLibrary();
  const today = todayISO();
  const idAnggota = session?.id_anggota ?? 1;

  const member = db.anggota.find((a) => a.id_anggota === idAnggota);
  const jenis = member ? db.jenis_anggota.find((j) => j.id_jenis === member.id_jenis) : undefined;

  const [searchKatalog, setSearchKatalog] = useState('');
  const [filterKategori, setFilterKategori] = useState('semua');
  const [filterCabang, setFilterCabang] = useState('semua');
  const [pageKatalog, setPageKatalog] = useState(1);
  const [detailBookId, setDetailBookId] = useState<number | null>(null);

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    message: string;
    onConfirm: () => void;
  }>({ open: false, message: '', onConfirm: () => {} });

  // Katalog lengkap untuk anggota
  const katalogBooks = useMemo(() => {
    const q = searchKatalog.trim().toLowerCase();
    return db.buku
      .map((book) => {
        const kategori = db.kategori.find((k) => k.id_kategori === book.id_kategori);
        const penerbit = db.penerbit.find((p) => p.id_penerbit === book.id_penerbit);
        const authorIds = db.buku_pengarang
          .filter((bp) => bp.id_buku === book.id_buku)
          .map((bp) => bp.id_pengarang);
        const authors = db.pengarang
          .filter((p) => authorIds.includes(p.id_pengarang))
          .map((p) => p.nama_pengarang)
          .join(', ');
        const copies = db.eksemplar.filter((e) => e.id_buku === book.id_buku);
        const branchFilteredCopies =
          filterCabang === 'semua'
            ? copies
            : copies.filter((e) => {
                const rak = db.lokasi_rak.find((l) => l.id_lokasi === e.id_lokasi);
                return String(rak?.id_cabang) === filterCabang;
              });
        const totalAllAvailable = copies.filter((e) => e.status === 'tersedia').length;
        const branchAvailable = branchFilteredCopies.filter((e) => e.status === 'tersedia').length;
        return {
          ...book,
          kategoriNama: kategori?.nama_kategori ?? '-',
          kodeDdc: kategori?.kode_ddc ?? '-',
          penerbitNama: penerbit?.nama_penerbit ?? '-',
          pengarang: authors || '-',
          copies: branchFilteredCopies,
          totalAllAvailable,
          branchAvailable,
        };
      })
      .filter((b) => {
        if (filterKategori !== 'semua' && String(b.id_kategori) !== filterKategori) return false;
        if (filterCabang !== 'semua' && b.copies.length === 0) return false;
        if (!q) return true;
        return (
          b.judul.toLowerCase().includes(q) ||
          b.pengarang.toLowerCase().includes(q) ||
          b.isbn.toLowerCase().includes(q) ||
          b.subjek.toLowerCase().includes(q)
        );
      });
  }, [db, searchKatalog, filterKategori, filterCabang]);

  const totalKatalogPages = Math.max(1, Math.ceil(katalogBooks.length / PAGE_SIZE));
  const safeKatalogPage = Math.min(pageKatalog, totalKatalogPages);
  const pagedKatalog = katalogBooks.slice(
    (safeKatalogPage - 1) * PAGE_SIZE,
    safeKatalogPage * PAGE_SIZE,
  );

  // Pinjaman aktif & riwayat milik anggota
  const myActiveLoans = useMemo(() => {
    const loans = db.peminjaman.filter(
      (p) => p.id_anggota === idAnggota && p.status !== 'selesai',
    );
    const items: Array<{
      id_detail: number;
      judul: string;
      barcode: string;
      tgl_pinjam: string;
      tgl_jatuh_tempo: string;
      jumlah_perpanjangan: number;
      sisaHari: number;
    }> = [];
    for (const loan of loans) {
      const dets = db.detail_peminjaman.filter((d) => d.id_peminjaman === loan.id_peminjaman);
      for (const det of dets) {
        if (db.pengembalian.some((r) => r.id_detail === det.id_detail)) continue;
        const eks = db.eksemplar.find((e) => e.id_eksemplar === det.id_eksemplar);
        const book = eks ? db.buku.find((b) => b.id_buku === eks.id_buku) : undefined;
        items.push({
          id_detail: det.id_detail,
          judul: book?.judul ?? '-',
          barcode: eks?.kode_barcode ?? '-',
          tgl_pinjam: loan.tgl_pinjam,
          tgl_jatuh_tempo: loan.tgl_jatuh_tempo,
          jumlah_perpanjangan: det.jumlah_perpanjangan,
          sisaHari: diffDays(loan.tgl_jatuh_tempo, today),
        });
      }
    }
    return items;
  }, [db, idAnggota, today]);

  const myHistory = useMemo(() => {
    return db.pengembalian
      .map((ret) => {
        const det = db.detail_peminjaman.find((d) => d.id_detail === ret.id_detail);
        const loan = det ? db.peminjaman.find((p) => p.id_peminjaman === det.id_peminjaman) : undefined;
        if (!loan || loan.id_anggota !== idAnggota) return null;
        const eks = det ? db.eksemplar.find((e) => e.id_eksemplar === det.id_eksemplar) : undefined;
        const book = eks ? db.buku.find((b) => b.id_buku === eks.id_buku) : undefined;
        return {
          id_pengembalian: ret.id_pengembalian,
          judul: book?.judul ?? '-',
          barcode: eks?.kode_barcode ?? '-',
          tgl_pinjam: loan.tgl_pinjam,
          tgl_kembali: ret.tgl_kembali,
          kondisi_kembali: ret.kondisi_kembali,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .sort((a, b) => b.id_pengembalian - a.id_pengembalian);
  }, [db, idAnggota]);

  const myReservations = useMemo(
    () =>
      db.reservasi
        .filter((r) => r.id_anggota === idAnggota)
        .sort((a, b) => b.id_reservasi - a.id_reservasi),
    [db.reservasi, idAnggota],
  );

  const myFines = useMemo(
    () =>
      db.denda
        .filter((d) => d.id_anggota === idAnggota)
        .map((d) => {
          const terbayar = libraryRepository.getTotalDibayarDenda(d.id_denda);
          return { ...d, terbayar, sisa: Math.max(0, d.jumlah - terbayar) };
        }),
    [db.denda, idAnggota],
  );

  const myNotifications = useMemo(
    () =>
      db.notifikasi
        .filter((n) => n.id_anggota === idAnggota)
        .sort((a, b) => b.id_notifikasi - a.id_notifikasi),
    [db.notifikasi, idAnggota],
  );

  const detailBook = katalogBooks.find((b) => b.id_buku === detailBookId) ?? null;

  return (
    <div className="space-y-6">
      {/* KATALOG PUBLIK / BERANDA ANGGOTA */}
      {section === 'katalog' && (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">
                Pencarian Katalog Perpustakaan
              </h1>
              <p className="text-sm text-slate-500 mt-0.5">
                Temukan buku di seluruh cabang perpustakaan dan lakukan reservasi apabila seluruh eksemplar sedang dipinjam.
              </p>
            </div>
            <div className="text-xs text-slate-600 tabular-nums">
              Pinjaman aktif Anda:{' '}
              <strong className="text-slate-900">
                {myActiveLoans.length} / {jenis?.maks_pinjam ?? 0} buku
              </strong>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <SearchToolbar
              search={searchKatalog}
              onSearchChange={(val) => {
                setSearchKatalog(val);
                setPageKatalog(1);
              }}
              placeholder="Cari judul buku, pengarang, subjek, atau ISBN..."
            >
              <select
                value={filterCabang}
                onChange={(e) => {
                  setFilterCabang(e.target.value);
                  setPageKatalog(1);
                }}
                className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700"
              >
                <option value="semua">Semua Cabang</option>
                {db.cabang.map((c) => (
                  <option key={c.id_cabang} value={String(c.id_cabang)}>
                    {c.nama_cabang}
                  </option>
                ))}
              </select>
              <select
                value={filterKategori}
                onChange={(e) => {
                  setFilterKategori(e.target.value);
                  setPageKatalog(1);
                }}
                className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700"
              >
                <option value="semua">Semua Kategori</option>
                {db.kategori.map((k) => (
                  <option key={k.id_kategori} value={String(k.id_kategori)}>
                    {k.kode_ddc} - {k.nama_kategori}
                  </option>
                ))}
              </select>
            </SearchToolbar>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mt-2">
              {pagedKatalog.map((book) => {
                const alreadyReserved = myReservations.some(
                  (r) =>
                    r.id_buku === book.id_buku &&
                    (r.status === 'menunggu' || r.status === 'tersedia'),
                );
                return (
                  <div
                    key={book.id_buku}
                    className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between hover:border-slate-300 transition-colors"
                  >
                    <div>
                      <div className="text-xs text-slate-500">
                        <span className="font-mono">{book.kodeDdc}</span> · {book.kategoriNama} ·{' '}
                        {book.bahasa}
                      </div>
                      <h3 className="font-display font-semibold text-base text-slate-900 mt-1.5 leading-snug">
                        {book.judul}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1">{book.pengarang}</p>
                      <p className="text-xs text-slate-500 mt-1">
                        {book.penerbitNama} ({book.tahun_terbit}) · ISBN {book.isbn}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-medium tabular-nums ${
                          book.branchAvailable > 0 ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {book.branchAvailable > 0
                          ? `${book.branchAvailable} tersedia`
                          : 'Semua dipinjam'}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setDetailBookId(book.id_buku)}
                          className="text-xs font-medium text-slate-700 hover:text-slate-900 hover:underline"
                        >
                          Lokasi Rak
                        </button>
                        {book.totalAllAvailable === 0 && (
                          <button
                            type="button"
                            disabled={alreadyReserved}
                            onClick={() =>
                              runAction(
                                () => libraryRepository.buatReservasi(idAnggota, book.id_buku),
                                `Reservasi untuk "${book.judul}" berhasil dibuat.`,
                              )
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md disabled:opacity-40 whitespace-nowrap"
                          >
                            <BookMarked className="w-3.5 h-3.5" />
                            {alreadyReserved ? 'Sudah Direservasi' : 'Reservasi'}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4">
              <PaginationBar
                page={safeKatalogPage}
                totalPages={totalKatalogPages}
                totalItems={katalogBooks.length}
                pageSize={PAGE_SIZE}
                onPageChange={setPageKatalog}
              />
            </div>
          </div>
        </>
      )}

      {/* PINJAMAN SAYA & RIWAYAT */}
      {section === 'pinjaman' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">Pinjaman & Riwayat</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Anda dapat memperpanjang maksimal 2 kali per buku selama tidak ada antrean reservasi anggota lain.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Sedang Dipinjam ({myActiveLoans.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Barcode & Judul</th>
                    <th className="py-3 px-4">Tgl Pinjam</th>
                    <th className="py-3 px-4">Jatuh Tempo</th>
                    <th className="py-3 px-4">Perpanjangan</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {myActiveLoans.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        Anda tidak memiliki pinjaman buku aktif saat ini.
                      </td>
                    </tr>
                  ) : (
                    myActiveLoans.map((item) => (
                      <tr key={item.id_detail}>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">{item.judul}</div>
                          <div className="font-mono text-xs text-slate-500">{item.barcode}</div>
                        </td>
                        <td className="py-3 px-4 text-xs tabular-nums text-slate-600">
                          {formatTanggalSingkat(item.tgl_pinjam)}
                        </td>
                        <td className="py-3 px-4 text-xs tabular-nums">
                          <span
                            className={
                              item.sisaHari < 0
                                ? 'text-rose-700 font-semibold'
                                : item.sisaHari <= 2
                                  ? 'text-amber-700 font-semibold'
                                  : 'text-slate-800'
                            }
                          >
                            {formatTanggalSingkat(item.tgl_jatuh_tempo)}
                          </span>
                          <div className="text-slate-500">
                            {item.sisaHari < 0
                              ? `Terlambat ${Math.abs(item.sisaHari)} hari`
                              : item.sisaHari === 0
                                ? 'Jatuh tempo hari ini'
                                : `${item.sisaHari} hari lagi`}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs tabular-nums text-slate-700">
                          {item.jumlah_perpanjangan} / 2 kali
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              runAction(
                                () => libraryRepository.perpanjangDetail(item.id_detail),
                                `Masa pinjam "${item.judul}" berhasil diperpanjang.`,
                              )
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-md"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            Perpanjang
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Riwayat Pengembalian ({myHistory.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Judul & Barcode</th>
                    <th className="py-3 px-4">Tgl Pinjam</th>
                    <th className="py-3 px-4">Tgl Kembali</th>
                    <th className="py-3 px-4">Kondisi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {myHistory.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-500">
                        Belum ada riwayat pengembalian.
                      </td>
                    </tr>
                  ) : (
                    myHistory.map((h) => (
                      <tr key={h.id_pengembalian}>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">{h.judul}</div>
                          <div className="font-mono text-xs text-slate-500">{h.barcode}</div>
                        </td>
                        <td className="py-3 px-4 text-xs tabular-nums text-slate-600">
                          {formatTanggalSingkat(h.tgl_pinjam)}
                        </td>
                        <td className="py-3 px-4 text-xs tabular-nums text-slate-600">
                          {formatTanggalSingkat(h.tgl_kembali)}
                        </td>
                        <td className="py-3 px-4 text-xs capitalize text-slate-700">
                          {h.kondisi_kembali}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* RESERVASI SAYA */}
      {section === 'reservasi' && (
        <div className="space-y-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">Reservasi Saya</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Antrean buku yang Anda pesan. Setelah tersedia, buku ditahan selama 3 hari untuk diambil.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Judul Buku</th>
                    <th className="py-3 px-4">Tgl Reservasi</th>
                    <th className="py-3 px-4">Batas Pengambilan</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {myReservations.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        Anda belum memiliki reservasi buku.
                      </td>
                    </tr>
                  ) : (
                    myReservations.map((r) => {
                      const b = db.buku.find((x) => x.id_buku === r.id_buku);
                      return (
                        <tr key={r.id_reservasi}>
                          <td className="py-3 px-4 font-medium text-slate-900">{b?.judul ?? '-'}</td>
                          <td className="py-3 px-4 text-xs tabular-nums text-slate-600">
                            {formatTanggalSingkat(r.tgl_reservasi)}
                          </td>
                          <td className="py-3 px-4 text-xs tabular-nums text-slate-600">
                            {r.tgl_kadaluarsa ? formatTanggalSingkat(r.tgl_kadaluarsa) : '-'}
                          </td>
                          <td className="py-3 px-4 text-xs capitalize font-medium text-slate-800">
                            {r.status}
                          </td>
                          <td className="py-3 px-4 text-right">
                            {(r.status === 'menunggu' || r.status === 'tersedia') && (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmState({
                                    open: true,
                                    message: `Batalkan reservasi buku "${b?.judul}"?`,
                                    onConfirm: () =>
                                      runAction(
                                        () => libraryRepository.batalkanReservasi(r.id_reservasi),
                                        'Reservasi dibatalkan.',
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
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* DENDA SAYA */}
      {section === 'denda' && (
        <div className="space-y-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">Tagihan & Riwayat Denda</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Pembayaran denda dapat dilakukan langsung melalui meja layanan petugas (tunai, QRIS, atau transfer).
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">ID Denda</th>
                    <th className="py-3 px-4">Jenis Denda</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-4 text-right">Sudah Dibayar</th>
                    <th className="py-3 px-4 text-right">Sisa</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {myFines.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        Anda tidak memiliki catatan denda. Terima kasih selalu mengembalikan tepat waktu.
                      </td>
                    </tr>
                  ) : (
                    myFines.map((d) => (
                      <tr key={d.id_denda}>
                        <td className="py-3 px-4 font-mono text-xs text-slate-500">
                          DND-{String(d.id_denda).padStart(3, '0')}
                        </td>
                        <td className="py-3 px-4 capitalize text-slate-800">{d.jenis_denda}</td>
                        <td className="py-3 px-4 text-right tabular-nums">{formatRupiah(d.jumlah)}</td>
                        <td className="py-3 px-4 text-right tabular-nums text-emerald-700">
                          {formatRupiah(d.terbayar)}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums font-semibold">
                          {formatRupiah(d.sisa)}
                        </td>
                        <td className="py-3 px-4 text-xs capitalize">
                          {d.status_bayar.replace('_', ' ')}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* NOTIFIKASI */}
      {section === 'notifikasi' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">Notifikasi</h1>
              <p className="text-sm text-slate-500 mt-0.5">
                Pengingat jatuh tempo (H-2), keterlambatan, ketersediaan reservasi, dan info denda baru.
              </p>
            </div>
            {myNotifications.some((n) => n.status_baca === 'belum_dibaca') && (
              <button
                type="button"
                onClick={() =>
                  runAction(() => {
                    libraryRepository.tandaiSemuaNotifikasiDibaca(idAnggota);
                    return { ok: true };
                  }, 'Semua notifikasi ditandai telah dibaca.')
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg self-start"
              >
                <Check className="w-3.5 h-3.5" />
                Tandai Semua Dibaca
              </button>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {myNotifications.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Belum ada notifikasi untuk akun Anda.
              </div>
            ) : (
              myNotifications.map((n) => (
                <div
                  key={n.id_notifikasi}
                  className={`p-4 flex items-start justify-between gap-4 ${
                    n.status_baca === 'belum_dibaca' ? 'bg-teal-50/40' : 'bg-white'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <Bell className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" />
                    <div>
                      <div className="text-xs font-medium text-slate-500 uppercase">
                        {n.jenis.replaceAll('_', ' ')} · {formatTanggalWaktu(n.tgl_kirim)}
                      </div>
                      <p className="text-sm text-slate-900 mt-1">{n.pesan}</p>
                    </div>
                  </div>
                  {n.status_baca === 'belum_dibaca' && (
                    <button
                      type="button"
                      onClick={() =>
                        runAction(() => {
                          libraryRepository.tandaiNotifikasiDibaca(n.id_notifikasi);
                          return { ok: true };
                        })
                      }
                      className="text-xs font-medium text-teal-700 hover:underline whitespace-nowrap shrink-0"
                    >
                      Tandai Dibaca
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* PROFIL & KARTU ANGGOTA */}
      {section === 'profil' && member && (
        <div className="space-y-6">
          <div className="flex items-center justify-between no-print">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900">
                Profil & Kartu Anggota
              </h1>
              <p className="text-sm text-slate-500 mt-0.5">
                Informasi keanggotaan dan hak pinjam Anda di jaringan Perpustakaan Umum.
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
            >
              <Printer className="w-4 h-4" />
              Cetak Kartu
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-3 text-sm no-print">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Data Keanggotaan
              </h2>
              <div className="grid grid-cols-2 gap-y-2.5 text-sm">
                <span className="text-slate-500">Nomor Anggota</span>
                <span className="font-mono font-medium text-slate-900">{member.no_anggota}</span>
                <span className="text-slate-500">Nama Lengkap</span>
                <span className="font-medium text-slate-900">{member.nama}</span>
                <span className="text-slate-500">Kalangan / Jenis</span>
                <span className="text-slate-900">{jenis?.nama_jenis}</span>
                <span className="text-slate-500">Hak Maks. Pinjam</span>
                <span className="tabular-nums text-slate-900">
                  {jenis?.maks_pinjam} buku ({jenis?.lama_pinjam_hari} hari)
                </span>
                <span className="text-slate-500">Tarif Denda Terlambat</span>
                <span className="tabular-nums text-slate-900">
                  {formatRupiah(jenis?.denda_per_hari ?? 0)} / hari
                </span>
                <span className="text-slate-500">Status</span>
                <span className="capitalize font-medium text-emerald-700">
                  {member.status_keanggotaan}
                </span>
                <span className="text-slate-500">Berlaku Hingga</span>
                <span className="tabular-nums text-slate-900">
                  {formatTanggalSingkat(member.tgl_berlaku)}
                </span>
                <span className="text-slate-500">Alamat</span>
                <span className="text-slate-800">{member.alamat}</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="border border-slate-300 rounded-xl overflow-hidden bg-white print-container">
                <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
                  <div>
                    <div className="font-display font-bold text-sm">
                      PERPUSTAKAAN UMUM DAERAH
                    </div>
                    <div className="text-[11px] text-slate-300">Kartu Anggota Resmi</div>
                  </div>
                  <div className="font-mono text-xs text-teal-300">{member.no_anggota}</div>
                </div>
                <div className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="space-y-1 text-sm">
                    <div className="font-display font-bold text-base text-slate-900">
                      {member.nama}
                    </div>
                    <div className="text-xs text-slate-600">
                      Jenis: <strong>{jenis?.nama_jenis}</strong>
                    </div>
                    <div className="text-xs text-slate-600 font-mono">NIK: {member.nik}</div>
                    <div className="text-xs text-slate-600 tabular-nums">
                      Berlaku s.d. {formatTanggalSingkat(member.tgl_berlaku)}
                    </div>
                  </div>
                  <div className="p-2 border border-slate-200 rounded-lg bg-white">
                    <BarcodeSvg value={member.no_anggota} height={44} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL LOKASI RAK EKSEMPLAR */}
      <Modal
        open={Boolean(detailBook)}
        onClose={() => setDetailBookId(null)}
        title={`Ketersediaan: ${detailBook?.judul ?? ''}`}
        subtitle={`ISBN ${detailBook?.isbn ?? ''} · ${detailBook?.pengarang ?? ''}`}
        maxWidthClass="max-w-2xl"
      >
        {detailBook && (
          <div className="space-y-3">
            {detailBook.copies.map((copy) => {
              const rak = db.lokasi_rak.find((l) => l.id_lokasi === copy.id_lokasi);
              const cab = rak ? db.cabang.find((c) => c.id_cabang === rak.id_cabang) : undefined;
              return (
                <div
                  key={copy.id_eksemplar}
                  className="p-3 border border-slate-200 rounded-lg flex items-center justify-between gap-3 text-sm"
                >
                  <div>
                    <div className="font-medium text-slate-900">{cab?.nama_cabang ?? '-'}</div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {rak?.kode_rak} · {rak?.lantai} ·{' '}
                      <span className="font-mono">{copy.kode_barcode}</span>
                    </div>
                  </div>
                  <span
                    className={`text-xs font-semibold capitalize ${
                      copy.status === 'tersedia'
                        ? 'text-emerald-700'
                        : copy.status === 'dipesan'
                          ? 'text-amber-700'
                          : 'text-slate-600'
                    }`}
                  >
                    {copy.status}
                  </span>
                </div>
              );
            })}
          </div>
        )}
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
