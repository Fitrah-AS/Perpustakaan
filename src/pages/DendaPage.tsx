import React, { useMemo, useState } from 'react';
import { Banknote } from 'lucide-react';
import { PaginationBar, SearchToolbar } from '../components/DataTableControls';
import { Modal } from '../components/Modal';
import { useLibrary } from '../context/LibraryContext';
import { libraryRepository } from '../services/libraryRepository';
import { MetodePembayaran, StatusBayarDenda } from '../types/erd';
import { formatRupiah, formatTanggalSingkat } from '../utils/format';

type DendaTab = 'daftar' | 'riwayat';
const PAGE_SIZE = 10;

const STATUS_BAYAR_LABEL: Record<StatusBayarDenda, { label: string; cls: string }> = {
  belum_bayar: { label: 'Belum Bayar', cls: 'text-rose-700 font-semibold' },
  sebagian: { label: 'Cicilan (Sebagian)', cls: 'text-amber-700 font-medium' },
  lunas: { label: 'Lunas', cls: 'text-emerald-700 font-medium' },
};

export const DendaPage: React.FC = () => {
  const { db, runAction } = useLibrary();
  const [tab, setTab] = useState<DendaTab>('daftar');
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('semua');
  const [page, setPage] = useState(1);

  const [payFineId, setPayFineId] = useState<number | null>(null);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<MetodePembayaran>('tunai');
  const [payError, setPayError] = useState<string | null>(null);

  const enrichedFines = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...db.denda]
      .sort((a, b) => b.id_denda - a.id_denda)
      .map((fine) => {
        const member = db.anggota.find((a) => a.id_anggota === fine.id_anggota);
        const ret = db.pengembalian.find((r) => r.id_pengembalian === fine.id_pengembalian);
        const det = ret ? db.detail_peminjaman.find((d) => d.id_detail === ret.id_detail) : undefined;
        const eks = det ? db.eksemplar.find((e) => e.id_eksemplar === det.id_eksemplar) : undefined;
        const book = eks ? db.buku.find((b) => b.id_buku === eks.id_buku) : undefined;
        const terbayar = libraryRepository.getTotalDibayarDenda(fine.id_denda);
        const sisa = Math.max(0, fine.jumlah - terbayar);
        return {
          ...fine,
          namaAnggota: member?.nama ?? '-',
          noAnggota: member?.no_anggota ?? '-',
          judulBuku: book?.judul ?? '-',
          tglKembali: ret?.tgl_kembali ?? '-',
          terbayar,
          sisa,
        };
      })
      .filter((f) => {
        if (filterStatus !== 'semua' && f.status_bayar !== filterStatus) return false;
        if (!q) return true;
        return (
          f.namaAnggota.toLowerCase().includes(q) ||
          f.noAnggota.toLowerCase().includes(q) ||
          f.judulBuku.toLowerCase().includes(q)
        );
      });
  }, [db, search, filterStatus]);

  const summary = useMemo(() => {
    const total = db.denda.reduce((s, d) => s + d.jumlah, 0);
    const terbayar = db.pembayaran_denda.reduce((s, p) => s + p.jumlah_bayar, 0);
    return {
      total,
      terbayar,
      sisa: Math.max(0, total - terbayar),
    };
  }, [db]);

  const totalPages = Math.max(1, Math.ceil(enrichedFines.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedFines = enrichedFines.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const selectedFine = enrichedFines.find((f) => f.id_denda === payFineId) ?? null;

  const submitPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFine) return;
    const res = runAction(
      () => libraryRepository.bayarDenda(selectedFine.id_denda, payAmount, payMethod),
      'Pembayaran denda berhasil dicatat.',
    );
    if (!res.ok) {
      setPayError(res.error ?? 'Gagal mencatat pembayaran.');
      return;
    }
    setPayFineId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Pengelolaan Denda</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Daftar denda keterlambatan, kerusakan, kehilangan, serta pembayaran penuh maupun cicilan.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setTab('daftar')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'daftar' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Daftar Denda
          </button>
          <button
            type="button"
            onClick={() => setTab('riwayat')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'riwayat' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Riwayat Pembayaran ({db.pembayaran_denda.length})
          </button>
        </div>
      </div>

      {/* Ringkasan Denda */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Total Denda Tercatat</div>
          <div className="font-display text-xl font-bold text-slate-900 mt-1 tabular-nums">
            {formatRupiah(summary.total)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Total Sudah Dibayar</div>
          <div className="font-display text-xl font-bold text-emerald-700 mt-1 tabular-nums">
            {formatRupiah(summary.terbayar)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Sisa Tunggakan Belum Lunas</div>
          <div className="font-display text-xl font-bold text-rose-700 mt-1 tabular-nums">
            {formatRupiah(summary.sisa)}
          </div>
        </div>
      </div>

      {tab === 'daftar' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <SearchToolbar
              search={search}
              onSearchChange={(val) => {
                setSearch(val);
                setPage(1);
              }}
              placeholder="Cari nama anggota, no. anggota, atau judul buku..."
            >
              <select
                value={filterStatus}
                onChange={(e) => {
                  setFilterStatus(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700"
              >
                <option value="semua">Semua Status</option>
                <option value="belum_bayar">Belum Bayar</option>
                <option value="sebagian">Sebagian (Cicil)</option>
                <option value="lunas">Lunas</option>
              </select>
            </SearchToolbar>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Anggota</th>
                  <th className="py-3 px-4">Buku & Tgl Kembali</th>
                  <th className="py-3 px-4">Jenis Denda</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4 text-right">Terbayar</th>
                  <th className="py-3 px-4 text-right">Sisa</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {pagedFines.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-500">
                      Tidak ada data denda sesuai filter.
                    </td>
                  </tr>
                ) : (
                  pagedFines.map((f) => {
                    const st = STATUS_BAYAR_LABEL[f.status_bayar];
                    return (
                      <tr key={f.id_denda} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">{f.namaAnggota}</div>
                          <div className="font-mono text-xs text-slate-500">{f.noAnggota}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-slate-800">{f.judulBuku}</div>
                          <div className="text-xs text-slate-500 tabular-nums">
                            Kembali: {formatTanggalSingkat(f.tglKembali)}
                          </div>
                        </td>
                        <td className="py-3 px-4 capitalize text-slate-700">{f.jenis_denda}</td>
                        <td className="py-3 px-4 text-right tabular-nums text-slate-900">
                          {formatRupiah(f.jumlah)}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums text-emerald-700">
                          {formatRupiah(f.terbayar)}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold tabular-nums text-slate-900">
                          {formatRupiah(f.sisa)}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          <span className={st.cls}>{st.label}</span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          {f.status_bayar !== 'lunas' && (
                            <button
                              type="button"
                              onClick={() => {
                                setPayFineId(f.id_denda);
                                setPayAmount(f.sisa);
                                setPayMethod('tunai');
                                setPayError(null);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md whitespace-nowrap"
                            >
                              <Banknote className="w-3.5 h-3.5" />
                              Bayar / Cicil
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
          <PaginationBar
            page={safePage}
            totalPages={totalPages}
            totalItems={enrichedFines.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
          />
        </div>
      )}

      {tab === 'riwayat' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">ID Bayar</th>
                  <th className="py-3 px-4">Tanggal Bayar</th>
                  <th className="py-3 px-4">Anggota</th>
                  <th className="py-3 px-4">Jenis Denda</th>
                  <th className="py-3 px-4">Metode</th>
                  <th className="py-3 px-4 text-right">Jumlah Dibayar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {[...db.pembayaran_denda]
                  .sort((a, b) => b.id_bayar - a.id_bayar)
                  .map((pay) => {
                    const fine = db.denda.find((d) => d.id_denda === pay.id_denda);
                    const member = fine
                      ? db.anggota.find((a) => a.id_anggota === fine.id_anggota)
                      : undefined;
                    return (
                      <tr key={pay.id_bayar} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums">
                          BYR-{String(pay.id_bayar).padStart(3, '0')}
                        </td>
                        <td className="py-3 px-4 text-xs tabular-nums text-slate-600">
                          {formatTanggalSingkat(pay.tgl_bayar)}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900">
                          {member?.nama ?? '-'}
                        </td>
                        <td className="py-3 px-4 capitalize text-slate-600">
                          {fine?.jenis_denda ?? '-'}
                        </td>
                        <td className="py-3 px-4 uppercase text-xs font-mono text-slate-700">
                          {pay.metode}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-emerald-700 tabular-nums">
                          {formatRupiah(pay.jumlah_bayar)}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL PEMBAYARAN / CICILAN DENDA */}
      <Modal
        open={Boolean(selectedFine)}
        onClose={() => setPayFineId(null)}
        title="Pembayaran Denda"
        subtitle={
          selectedFine
            ? `${selectedFine.namaAnggota} (${selectedFine.noAnggota}) · Jenis: ${selectedFine.jenis_denda}`
            : undefined
        }
        maxWidthClass="max-w-md"
      >
        {selectedFine && (
          <form onSubmit={submitPayment} className="space-y-4">
            {payError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                {payError}
              </div>
            )}
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1 tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-500">Total Denda</span>
                <strong className="text-slate-900">{formatRupiah(selectedFine.jumlah)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Sudah Dibayar</span>
                <strong className="text-emerald-700">{formatRupiah(selectedFine.terbayar)}</strong>
              </div>
              <div className="flex justify-between pt-1 border-t border-slate-200">
                <span className="text-slate-700 font-medium">Sisa Tagihan</span>
                <strong className="text-rose-700">{formatRupiah(selectedFine.sisa)}</strong>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Jumlah Pembayaran (Rp) *
              </label>
              <input
                type="number"
                min={1}
                max={selectedFine.sisa}
                value={payAmount}
                onChange={(e) => setPayAmount(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm tabular-nums border border-slate-300 rounded-lg"
              />
              <div className="flex gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => setPayAmount(Math.ceil(selectedFine.sisa / 2))}
                  className="text-xs px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded text-slate-700"
                >
                  Cicil 50% ({formatRupiah(Math.ceil(selectedFine.sisa / 2))})
                </button>
                <button
                  type="button"
                  onClick={() => setPayAmount(selectedFine.sisa)}
                  className="text-xs px-2.5 py-1 bg-teal-50 hover:bg-teal-100 rounded text-teal-800 font-medium"
                >
                  Lunasi Semua
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Metode Pembayaran
              </label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as MetodePembayaran)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                <option value="tunai">Tunai</option>
                <option value="qris">QRIS</option>
                <option value="transfer">Transfer Bank</option>
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setPayFineId(null)}
                className="px-4 py-2 text-sm border border-slate-300 rounded-lg"
              >
                Batal
              </button>
              <button type="submit" className="px-4 py-2 text-sm text-white bg-teal-700 rounded-lg">
                Catat Pembayaran
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
