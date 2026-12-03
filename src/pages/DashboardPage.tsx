import React, { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { useLibrary } from '../context/LibraryContext';
import { libraryRepository } from '../services/libraryRepository';
import { formatBulanTahun, formatRupiah, formatTanggalSingkat, todayISO } from '../utils/format';

interface DashboardPageProps {
  onNavigate: (menu: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const { db } = useLibrary();
  const today = todayISO();

  const metrics = useMemo(() => {
    const totalJudul = db.buku.length;
    const totalEksemplar = db.eksemplar.length;
    const eksemplarTersedia = db.eksemplar.filter((e) => e.status === 'tersedia').length;
    const totalAnggota = db.anggota.length;
    const anggotaAktif = db.anggota.filter((a) => a.status_keanggotaan === 'aktif').length;

    const sedangDipinjam = db.detail_peminjaman.filter(
      (d) => !db.pengembalian.some((r) => r.id_detail === d.id_detail),
    ).length;

    const peminjamanTerlambat = db.peminjaman.filter(
      (p) => p.status === 'terlambat' || (p.status !== 'selesai' && p.tgl_jatuh_tempo < today),
    ).length;

    const totalDendaBelumLunas = db.denda
      .filter((d) => d.status_bayar !== 'lunas')
      .reduce(
        (sum, d) => sum + Math.max(0, d.jumlah - libraryRepository.getTotalDibayarDenda(d.id_denda)),
        0,
      );

    return {
      totalJudul,
      totalEksemplar,
      eksemplarTersedia,
      totalAnggota,
      anggotaAktif,
      sedangDipinjam,
      peminjamanTerlambat,
      totalDendaBelumLunas,
    };
  }, [db, today]);

  // Grafik peminjaman 6 bulan terakhir
  const sixMonthData = useMemo(() => {
    const now = new Date();
    const months: { ym: string; label: string; pinjam: number; kembali: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const pinjam = db.peminjaman
        .filter((p) => p.tgl_pinjam.startsWith(ym))
        .reduce((s, p) => s + p.total_buku, 0);
      const kembali = db.pengembalian.filter((r) => r.tgl_kembali.startsWith(ym)).length;
      months.push({ ym, label: formatBulanTahun(ym), pinjam, kembali });
    }
    return months;
  }, [db]);

  const maxChartVal = Math.max(
    4,
    ...sixMonthData.flatMap((m) => [m.pinjam, m.kembali]),
  );

  // 10 buku terpopuler berdasarkan total detail_peminjaman
  const topBooks = useMemo(() => {
    const counts = new Map<number, number>();
    for (const det of db.detail_peminjaman) {
      const eks = db.eksemplar.find((e) => e.id_eksemplar === det.id_eksemplar);
      if (!eks) continue;
      counts.set(eks.id_buku, (counts.get(eks.id_buku) ?? 0) + 1);
    }

    return db.buku
      .map((book) => {
        const kategori = db.kategori.find((k) => k.id_kategori === book.id_kategori);
        const authorIds = db.buku_pengarang
          .filter((bp) => bp.id_buku === book.id_buku)
          .map((bp) => bp.id_pengarang);
        const authors = db.pengarang
          .filter((p) => authorIds.includes(p.id_pengarang))
          .map((p) => p.nama_pengarang)
          .join(', ');
        return {
          ...book,
          namaKategori: kategori?.nama_kategori ?? '-',
          kodeDdc: kategori?.kode_ddc ?? '-',
          pengarang: authors || '-',
          totalDipinjam: counts.get(book.id_buku) ?? 0,
        };
      })
      .sort((a, b) => b.totalDipinjam - a.totalDipinjam)
      .slice(0, 10);
  }, [db]);

  // Daftar jatuh tempo hari ini & yang sudah terlambat
  const dueTodayAndOverdue = useMemo(() => {
    return db.peminjaman
      .filter((p) => p.status !== 'selesai' && p.tgl_jatuh_tempo <= today)
      .map((loan) => {
        const member = db.anggota.find((a) => a.id_anggota === loan.id_anggota);
        const jenis = member
          ? db.jenis_anggota.find((j) => j.id_jenis === member.id_jenis)
          : undefined;
        const unreturned = db.detail_peminjaman.filter(
          (d) =>
            d.id_peminjaman === loan.id_peminjaman &&
            !db.pengembalian.some((r) => r.id_detail === d.id_detail),
        ).length;
        const isToday = loan.tgl_jatuh_tempo === today;
        return {
          ...loan,
          namaAnggota: member?.nama ?? '-',
          noAnggota: member?.no_anggota ?? '-',
          jenisAnggota: jenis?.nama_jenis ?? '-',
          telepon: member?.telepon ?? '-',
          unreturned,
          isToday,
        };
      })
      .sort((a, b) => a.tgl_jatuh_tempo.localeCompare(b.tgl_jatuh_tempo));
  }, [db, today]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Dashboard Operasional</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Ringkasan koleksi, sirkulasi, keterlambatan, dan tagihan denda lintas cabang per{' '}
            <span className="tabular-nums">{formatTanggalSingkat(today)}</span>.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('sirkulasi')}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <span>Buka Layanan Sirkulasi</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* 6 Kartu Statistik */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Total Judul</div>
          <div className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {metrics.totalJudul}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {db.kategori.length} kategori DDC
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Total Eksemplar</div>
          <div className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {metrics.totalEksemplar}
          </div>
          <div className="text-xs text-emerald-700 font-medium mt-1 tabular-nums">
            {metrics.eksemplarTersedia} tersedia
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Total Anggota</div>
          <div className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {metrics.totalAnggota}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {metrics.anggotaAktif} status aktif
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Sedang Dipinjam</div>
          <div className="font-display text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {metrics.sedangDipinjam}
          </div>
          <div className="text-xs text-slate-500 mt-1">eksemplar aktif</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Terlambat</div>
          <div
            className={`font-display text-2xl font-bold mt-1 tabular-nums ${
              metrics.peminjamanTerlambat > 0 ? 'text-rose-700' : 'text-slate-900'
            }`}
          >
            {metrics.peminjamanTerlambat}
          </div>
          <div className="text-xs text-slate-500 mt-1">transaksi lewat tempo</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Denda Belum Lunas</div>
          <div
            className={`font-display text-xl font-bold mt-1 tabular-nums ${
              metrics.totalDendaBelumLunas > 0 ? 'text-amber-700' : 'text-slate-900'
            }`}
          >
            {formatRupiah(metrics.totalDendaBelumLunas)}
          </div>
          <div className="text-xs text-slate-500 mt-1">akumulasi tunggakan</div>
        </div>
      </div>

      {/* Grafik 6 Bulan Terakhir + Daftar Jatuh Tempo Hari Ini */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Grafik Peminjaman 6 Bulan Terakhir
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Perbandingan jumlah buku dipinjam dan dikembalikan per bulan
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-teal-700 inline-block" />
                Dipinjam
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-slate-300 inline-block" />
                Dikembalikan
              </span>
            </div>
          </div>

          <div className="grid grid-cols-6 gap-3 items-end h-56 pt-6 pb-2 border-b border-slate-200">
            {sixMonthData.map((m) => {
              const hPinjam = Math.round((m.pinjam / maxChartVal) * 150);
              const hKembali = Math.round((m.kembali / maxChartVal) * 150);
              return (
                <div key={m.ym} className="flex flex-col items-center justify-end h-full gap-2">
                  <div className="flex items-end gap-1.5 h-[168px]">
                    <div className="flex flex-col items-center justify-end">
                      <span className="text-[11px] font-medium text-teal-800 tabular-nums mb-1">
                        {m.pinjam}
                      </span>
                      <div
                        className="w-5 sm:w-6 bg-teal-700 rounded-t-sm transition-all"
                        style={{ height: `${Math.max(4, hPinjam)}px` }}
                        title={`${m.label}: ${m.pinjam} dipinjam`}
                      />
                    </div>
                    <div className="flex flex-col items-center justify-end">
                      <span className="text-[11px] font-medium text-slate-600 tabular-nums mb-1">
                        {m.kembali}
                      </span>
                      <div
                        className="w-5 sm:w-6 bg-slate-300 rounded-t-sm transition-all"
                        style={{ height: `${Math.max(4, hKembali)}px` }}
                        title={`${m.label}: ${m.kembali} dikembalikan`}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="grid grid-cols-6 gap-3 mt-2 text-center">
            {sixMonthData.map((m) => (
              <div key={m.ym} className="text-xs text-slate-600 font-medium truncate">
                {m.label}
              </div>
            ))}
          </div>
        </div>

        {/* Jatuh Tempo Hari Ini & Terlambat */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Jatuh Tempo Hari Ini & Terlambat
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Daftar transaksi aktif yang jatuh tempo hari ini atau lewat batas
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('sirkulasi')}
              className="text-xs font-medium text-teal-700 hover:text-teal-800 hover:underline whitespace-nowrap shrink-0"
            >
              Proses Sirkulasi
            </button>
          </div>

          <div className="divide-y divide-slate-200 overflow-y-auto max-h-72">
            {dueTodayAndOverdue.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                Tidak ada peminjaman yang jatuh tempo hari ini atau terlambat.
              </div>
            ) : (
              dueTodayAndOverdue.map((item) => (
                <div key={item.id_peminjaman} className="px-5 py-3.5 hover:bg-slate-50/70">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {item.namaAnggota}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {item.noAnggota} · {item.jenisAnggota} · {item.telepon}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`text-xs font-semibold tabular-nums ${
                          item.isToday ? 'text-amber-700' : 'text-rose-700'
                        }`}
                      >
                        {item.isToday ? 'Jatuh Tempo Hari Ini' : 'Terlambat'}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {item.unreturned} buku · {formatTanggalSingkat(item.tgl_jatuh_tempo)}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* 10 Buku Terpopuler */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              10 Buku Terpopuler
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Peringkat koleksi berdasarkan frekuensi peminjaman oleh seluruh anggota
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('koleksi')}
            className="text-xs font-medium text-teal-700 hover:text-teal-800 hover:underline whitespace-nowrap shrink-0"
          >
            Lihat Semua Koleksi
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4 w-14">Peringkat</th>
                <th className="py-3 px-4">Judul Buku</th>
                <th className="py-3 px-4">Pengarang</th>
                <th className="py-3 px-4">Kategori (DDC)</th>
                <th className="py-3 px-4 text-right">Total Dipinjam</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {topBooks.map((book, idx) => (
                <tr key={book.id_buku} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900">{book.judul}</div>
                    <div className="text-xs text-slate-500 font-mono mt-0.5">ISBN {book.isbn}</div>
                  </td>
                  <td className="py-3 px-4 text-slate-700">{book.pengarang}</td>
                  <td className="py-3 px-4 text-slate-600">
                    <span className="font-mono text-xs text-slate-500">{book.kodeDdc}</span> ·{' '}
                    {book.namaKategori}
                  </td>
                  <td className="py-3 px-4 text-right font-semibold text-slate-900 tabular-nums">
                    {book.totalDipinjam} kali
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
