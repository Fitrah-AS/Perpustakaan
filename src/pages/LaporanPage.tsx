import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { libraryRepository } from '../services/libraryRepository';
import { exportToCsv, formatBulanTahun, formatRupiah, formatTanggalSingkat } from '../utils/format';

type LaporanTab = 'rekap' | 'denda' | 'koleksi';

export const LaporanPage: React.FC = () => {
  const { db, session } = useLibrary();
  const [tab, setTab] = useState<LaporanTab>('rekap');
  const [rekapMode, setRekapMode] = useState<'bulanan' | 'harian'>('bulanan');

  const idPetugas = session?.id_petugas ?? db.petugas[0]?.id_petugas ?? 1;

  // Rekap peminjaman otomatis dihitung langsung dari data transaksi (tidak pernah diinput manual)
  const rekapRows = useMemo(
    () => libraryRepository.hitungRekapOtomatis(rekapMode, idPetugas),
    [db, rekapMode, idPetugas],
  );

  // Laporan denda
  const dendaRows = useMemo(() => {
    return [...db.denda]
      .sort((a, b) => b.id_denda - a.id_denda)
      .map((d) => {
        const m = db.anggota.find((a) => a.id_anggota === d.id_anggota);
        const ret = db.pengembalian.find((r) => r.id_pengembalian === d.id_pengembalian);
        const terbayar = libraryRepository.getTotalDibayarDenda(d.id_denda);
        return {
          ...d,
          noAnggota: m?.no_anggota ?? '-',
          namaAnggota: m?.nama ?? '-',
          tglKembali: ret?.tgl_kembali ?? '-',
          terbayar,
          sisa: Math.max(0, d.jumlah - terbayar),
        };
      });
  }, [db]);

  // Laporan koleksi per cabang
  const koleksiPerCabang = useMemo(() => {
    return db.cabang.map((cab) => {
      const rakIds = db.lokasi_rak
        .filter((l) => l.id_cabang === cab.id_cabang)
        .map((l) => l.id_lokasi);
      const copies = db.eksemplar.filter((e) => rakIds.includes(e.id_lokasi));
      const judulSet = new Set(copies.map((e) => e.id_buku));
      return {
        ...cab,
        totalJudul: judulSet.size,
        totalEksemplar: copies.length,
        tersedia: copies.filter((e) => e.status === 'tersedia').length,
        dipinjam: copies.filter((e) => e.status === 'dipinjam').length,
        dipesan: copies.filter((e) => e.status === 'dipesan').length,
        rusakHilang: copies.filter((e) => e.status === 'rusak' || e.status === 'hilang').length,
      };
    });
  }, [db]);

  // Laporan koleksi per kategori
  const koleksiPerKategori = useMemo(() => {
    return db.kategori.map((kat) => {
      const books = db.buku.filter((b) => b.id_kategori === kat.id_kategori);
      const bookIds = books.map((b) => b.id_buku);
      const copies = db.eksemplar.filter((e) => bookIds.includes(e.id_buku));
      return {
        ...kat,
        totalJudul: books.length,
        totalEksemplar: copies.length,
        tersedia: copies.filter((e) => e.status === 'tersedia').length,
        dipinjam: copies.filter((e) => e.status === 'dipinjam').length,
        nilaiAset: copies.reduce((s, e) => s + e.harga_beli, 0),
      };
    });
  }, [db]);

  const handleExportCsv = () => {
    if (tab === 'rekap') {
      exportToCsv(
        `rekap-peminjaman-${rekapMode}.csv`,
        ['Periode', 'Total Buku Dipinjam', 'Total Buku Dikembalikan', 'Total Denda (Rp)'],
        rekapRows.map((r) => [r.periode, r.total_pinjam, r.total_kembali, r.total_denda]),
      );
    } else if (tab === 'denda') {
      exportToCsv(
        'laporan-denda-perpustakaan.csv',
        ['ID Denda', 'No Anggota', 'Nama Anggota', 'Tgl Kembali', 'Jenis', 'Total (Rp)', 'Terbayar (Rp)', 'Sisa (Rp)', 'Status'],
        dendaRows.map((d) => [
          d.id_denda,
          d.noAnggota,
          d.namaAnggota,
          d.tglKembali,
          d.jenis_denda,
          d.jumlah,
          d.terbayar,
          d.sisa,
          d.status_bayar,
        ]),
      );
    } else {
      exportToCsv(
        'laporan-koleksi-kategori-cabang.csv',
        ['Kelompok', 'Nama', 'Total Judul', 'Total Eksemplar', 'Tersedia', 'Dipinjam'],
        [
          ...koleksiPerCabang.map((c) => [
            'Cabang',
            c.nama_cabang,
            c.totalJudul,
            c.totalEksemplar,
            c.tersedia,
            c.dipinjam,
          ]),
          ...koleksiPerKategori.map((k) => [
            `Kategori (${k.kode_ddc})`,
            k.nama_kategori,
            k.totalJudul,
            k.totalEksemplar,
            k.tersedia,
            k.dipinjam,
          ]),
        ],
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Laporan & Rekapitulasi</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Rekap peminjaman otomatis dari data transaksi, laporan denda, serta distribusi koleksi per kategori dan cabang.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Ekspor CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" />
            Cetak Laporan
          </button>
        </div>
      </div>

      {/* Tab Kontrol */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg w-fit max-w-full overflow-x-auto no-print">
        {(
          [
            ['rekap', 'Rekap Peminjaman (Otomatis)'],
            ['denda', 'Laporan Denda'],
            ['koleksi', 'Koleksi per Kategori & Cabang'],
          ] as [LaporanTab, string][]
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

      {/* TAB 1: REKAP PEMINJAMAN OTOMATIS */}
      {tab === 'rekap' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden print-container">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Rekap Peminjaman Periode ({rekapMode === 'bulanan' ? 'Bulanan' : 'Harian'})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Dihitung otomatis dari catatan peminjaman, pengembalian, dan denda (tanpa input manual).
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg no-print">
              <button
                type="button"
                onClick={() => setRekapMode('bulanan')}
                className={`px-3 py-1 text-xs font-medium rounded ${
                  rekapMode === 'bulanan' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Per Bulan
              </button>
              <button
                type="button"
                onClick={() => setRekapMode('harian')}
                className={`px-3 py-1 text-xs font-medium rounded ${
                  rekapMode === 'harian' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Per Hari
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Periode</th>
                  <th className="py-3 px-4 text-right">Total Dipinjam</th>
                  <th className="py-3 px-4 text-right">Total Dikembalikan</th>
                  <th className="py-3 px-4 text-right">Total Denda Tercatat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {rekapRows.map((row) => (
                  <tr key={row.id_rekap} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-medium text-slate-900 tabular-nums">
                      {rekapMode === 'bulanan'
                        ? formatBulanTahun(row.periode)
                        : formatTanggalSingkat(row.periode)}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-800">
                      {row.total_pinjam} buku
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-800">
                      {row.total_kembali} buku
                    </td>
                    <td className="py-3 px-4 text-right font-semibold tabular-nums text-slate-900">
                      {formatRupiah(row.total_denda)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: LAPORAN DENDA */}
      {tab === 'denda' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden print-container">
          <div className="p-4 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Laporan Rincian Denda Anggota
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">No. Anggota & Nama</th>
                  <th className="py-3 px-4">Tgl Kembali</th>
                  <th className="py-3 px-4">Jenis</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4 text-right">Terbayar</th>
                  <th className="py-3 px-4 text-right">Sisa</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {dendaRows.map((d) => (
                  <tr key={d.id_denda}>
                    <td className="py-3 px-4">
                      <span className="font-medium text-slate-900">{d.namaAnggota}</span>{' '}
                      <span className="font-mono text-xs text-slate-500">({d.noAnggota})</span>
                    </td>
                    <td className="py-3 px-4 text-xs tabular-nums text-slate-600">
                      {formatTanggalSingkat(d.tglKembali)}
                    </td>
                    <td className="py-3 px-4 capitalize text-slate-700">{d.jenis_denda}</td>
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
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: KOLEKSI PER CABANG & KATEGORI */}
      {tab === 'koleksi' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden print-container">
            <div className="p-4 border-b border-slate-200">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Distribusi Koleksi per Cabang Perpustakaan
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Nama Cabang</th>
                    <th className="py-3 px-4 text-right">Judul Tersedia</th>
                    <th className="py-3 px-4 text-right">Total Eksemplar</th>
                    <th className="py-3 px-4 text-right">Tersedia</th>
                    <th className="py-3 px-4 text-right">Dipinjam</th>
                    <th className="py-3 px-4 text-right">Dipesan</th>
                    <th className="py-3 px-4 text-right">Rusak / Hilang</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {koleksiPerCabang.map((c) => (
                    <tr key={c.id_cabang}>
                      <td className="py-3 px-4 font-medium text-slate-900">{c.nama_cabang}</td>
                      <td className="py-3 px-4 text-right tabular-nums">{c.totalJudul}</td>
                      <td className="py-3 px-4 text-right tabular-nums font-semibold">
                        {c.totalEksemplar}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-emerald-700">
                        {c.tersedia}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-sky-700">
                        {c.dipinjam}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-amber-700">
                        {c.dipesan}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-rose-700">
                        {c.rusakHilang}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden print-container">
            <div className="p-4 border-b border-slate-200">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Koleksi per Kategori Klasifikasi DDC
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Kode DDC</th>
                    <th className="py-3 px-4">Kategori</th>
                    <th className="py-3 px-4 text-right">Total Judul</th>
                    <th className="py-3 px-4 text-right">Total Eksemplar</th>
                    <th className="py-3 px-4 text-right">Tersedia</th>
                    <th className="py-3 px-4 text-right">Dipinjam</th>
                    <th className="py-3 px-4 text-right">Nilai Perolehan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {koleksiPerKategori.map((k) => (
                    <tr key={k.id_kategori}>
                      <td className="py-3 px-4 font-mono text-xs text-slate-500">{k.kode_ddc}</td>
                      <td className="py-3 px-4 font-medium text-slate-900">{k.nama_kategori}</td>
                      <td className="py-3 px-4 text-right tabular-nums">{k.totalJudul}</td>
                      <td className="py-3 px-4 text-right tabular-nums font-semibold">
                        {k.totalEksemplar}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-emerald-700">
                        {k.tersedia}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-sky-700">
                        {k.dipinjam}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-slate-800">
                        {formatRupiah(k.nilaiAset)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
