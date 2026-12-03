import React, { useMemo, useState } from 'react';
import { Edit2, Eye, Plus, Trash2 } from 'lucide-react';
import { BarcodeSvg } from '../components/BarcodeSvg';
import { ConfirmModal } from '../components/ConfirmModal';
import { PaginationBar, SearchToolbar } from '../components/DataTableControls';
import { Modal } from '../components/Modal';
import { useLibrary } from '../context/LibraryContext';
import { libraryRepository } from '../services/libraryRepository';
import { formatRupiah, formatTanggalSingkat, todayISO } from '../utils/format';

type PengadaanTab = 'pengadaan' | 'supplier' | 'inventaris';
const PAGE_SIZE = 8;

export const PengadaanPage: React.FC = () => {
  const { db, session, runAction } = useLibrary();
  const [tab, setTab] = useState<PengadaanTab>('pengadaan');

  // Pengadaan
  const [searchPengadaan, setSearchPengadaan] = useState('');
  const [pagePengadaan, setPagePengadaan] = useState(1);
  const [modalPengadaanOpen, setModalPengadaanOpen] = useState(false);
  const [detailPengadaanId, setDetailPengadaanId] = useState<number | null>(null);
  const [pengadaanError, setPengadaanError] = useState<string | null>(null);
  const [pengadaanForm, setPengadaanForm] = useState({
    id_supplier: db.supplier[0]?.id_supplier ?? 1,
    tgl_beli: todayISO(),
    items: [
      {
        id_buku: db.buku[0]?.id_buku ?? 1,
        id_lokasi: db.lokasi_rak[0]?.id_lokasi ?? 1,
        jumlah: 2,
        harga_satuan: 95000,
      },
    ],
  });

  // Supplier
  const [searchSupplier, setSearchSupplier] = useState('');
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [supplierError, setSupplierError] = useState<string | null>(null);
  const [supplierForm, setSupplierForm] = useState<{
    id_supplier?: number;
    nama_supplier: string;
    alamat: string;
    no_telp: string;
  }>({ nama_supplier: '', alamat: '', no_telp: '' });

  // Inventaris
  const [searchInventaris, setSearchInventaris] = useState('');
  const [filterCabangInv, setFilterCabangInv] = useState('semua');
  const [invModalOpen, setInvModalOpen] = useState(false);
  const [invError, setInvError] = useState<string | null>(null);
  const [invForm, setInvForm] = useState<{
    id_inventaris?: number;
    id_lokasi: number;
    nama_barang: string;
    kondisi: string;
    tgl_beli: string;
  }>({
    id_lokasi: db.lokasi_rak[0]?.id_lokasi ?? 1,
    nama_barang: '',
    kondisi: 'Baik',
    tgl_beli: todayISO(),
  });

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    message: string;
    onConfirm: () => void;
  }>({ open: false, message: '', onConfirm: () => {} });

  const enrichedPengadaan = useMemo(() => {
    const q = searchPengadaan.trim().toLowerCase();
    return [...db.pengadaan]
      .sort((a, b) => b.id_pengadaan - a.id_pengadaan)
      .map((pg) => {
        const sup = db.supplier.find((s) => s.id_supplier === pg.id_supplier);
        const pet = db.petugas.find((p) => p.id_petugas === pg.id_petugas);
        const copies = db.eksemplar.filter((e) => e.id_pengadaan === pg.id_pengadaan);
        return {
          ...pg,
          namaSupplier: sup?.nama_supplier ?? '-',
          namaPetugas: pet?.nama_petugas ?? '-',
          jumlahEksemplar: copies.length,
        };
      })
      .filter((pg) => {
        if (!q) return true;
        return (
          pg.namaSupplier.toLowerCase().includes(q) ||
          pg.namaPetugas.toLowerCase().includes(q) ||
          String(pg.id_pengadaan).includes(q)
        );
      });
  }, [db, searchPengadaan]);

  const totalPages = Math.max(1, Math.ceil(enrichedPengadaan.length / PAGE_SIZE));
  const safePage = Math.min(pagePengadaan, totalPages);
  const pagedPengadaan = enrichedPengadaan.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const estimasiTotal = pengadaanForm.items.reduce(
    (sum, item) => sum + item.jumlah * item.harga_satuan,
    0,
  );

  const submitPengadaan = (e: React.FormEvent) => {
    e.preventDefault();
    const idPetugas = session?.id_petugas ?? db.petugas[0]?.id_petugas ?? 1;
    const res = runAction(
      () =>
        libraryRepository.buatPengadaanOtomatisEksemplar({
          id_supplier: pengadaanForm.id_supplier,
          id_petugas: idPetugas,
          tgl_beli: pengadaanForm.tgl_beli,
          items: pengadaanForm.items,
        }),
      'Pengadaan dicatat dan eksemplar baru beserta barcode otomatis dibuat.',
    );
    if (!res.ok) {
      setPengadaanError(res.error ?? 'Gagal mencatat pengadaan.');
      return;
    }
    setModalPengadaanOpen(false);
    if (res.data?.pengadaanId) {
      setDetailPengadaanId(res.data.pengadaanId);
    }
  };

  const detailCopies = useMemo(
    () => db.eksemplar.filter((e) => e.id_pengadaan === detailPengadaanId),
    [db.eksemplar, detailPengadaanId],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Pengadaan & Inventaris
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Catat pembelian koleksi dari supplier untuk membuat eksemplar otomatis, kelola supplier, dan sarana cabang.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg self-start overflow-x-auto max-w-full">
          {(
            [
              ['pengadaan', 'Transaksi Pengadaan'],
              ['supplier', 'Supplier'],
              ['inventaris', 'Inventaris Perpustakaan'],
            ] as [PengadaanTab, string][]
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

      {/* TAB 1: PENGADAAN */}
      {tab === 'pengadaan' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <SearchToolbar
              search={searchPengadaan}
              onSearchChange={(val) => {
                setSearchPengadaan(val);
                setPagePengadaan(1);
              }}
              placeholder="Cari supplier atau petugas pengadaan..."
            >
              <button
                type="button"
                onClick={() => {
                  setPengadaanForm({
                    id_supplier: db.supplier[0]?.id_supplier ?? 1,
                    tgl_beli: todayISO(),
                    items: [
                      {
                        id_buku: db.buku[0]?.id_buku ?? 1,
                        id_lokasi: db.lokasi_rak[0]?.id_lokasi ?? 1,
                        jumlah: 2,
                        harga_satuan: 95000,
                      },
                    ],
                  });
                  setPengadaanError(null);
                  setModalPengadaanOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Catat Pengadaan Baru
              </button>
            </SearchToolbar>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Tanggal Beli</th>
                  <th className="py-3 px-4">Supplier</th>
                  <th className="py-3 px-4">Petugas Pencatat</th>
                  <th className="py-3 px-4 text-right">Eksemplar</th>
                  <th className="py-3 px-4 text-right">Total Biaya</th>
                  <th className="py-3 px-4 text-right">Rincian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {pagedPengadaan.map((pg) => (
                  <tr key={pg.id_pengadaan} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums">
                      PGD-{String(pg.id_pengadaan).padStart(3, '0')}
                    </td>
                    <td className="py-3 px-4 tabular-nums text-slate-700">
                      {formatTanggalSingkat(pg.tgl_beli)}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">{pg.namaSupplier}</td>
                    <td className="py-3 px-4 text-slate-600">{pg.namaPetugas}</td>
                    <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                      {pg.jumlahEksemplar} eks
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-slate-900 tabular-nums">
                      {formatRupiah(pg.total_biaya)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setDetailPengadaanId(pg.id_pengadaan)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-md whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Lihat Barcode
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={safePage}
            totalPages={totalPages}
            totalItems={enrichedPengadaan.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPagePengadaan}
          />
        </div>
      )}

      {/* TAB 2: SUPPLIER */}
      {tab === 'supplier' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <SearchToolbar
              search={searchSupplier}
              onSearchChange={setSearchSupplier}
              placeholder="Cari nama supplier atau alamat..."
            >
              <button
                type="button"
                onClick={() => {
                  setSupplierForm({ nama_supplier: '', alamat: '', no_telp: '' });
                  setSupplierError(null);
                  setSupplierModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Tambah Supplier
              </button>
            </SearchToolbar>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Nama Supplier</th>
                  <th className="py-3 px-4">Alamat</th>
                  <th className="py-3 px-4">No. Telepon</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {db.supplier
                  .filter(
                    (s) =>
                      s.nama_supplier.toLowerCase().includes(searchSupplier.toLowerCase()) ||
                      s.alamat.toLowerCase().includes(searchSupplier.toLowerCase()),
                  )
                  .map((s) => (
                    <tr key={s.id_supplier} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-medium text-slate-900">{s.nama_supplier}</td>
                      <td className="py-3 px-4 text-slate-600">{s.alamat}</td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums">
                        {s.no_telp}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSupplierForm(s);
                              setSupplierError(null);
                              setSupplierModalOpen(true);
                            }}
                            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                message: `Hapus supplier "${s.nama_supplier}"?`,
                                onConfirm: () =>
                                  runAction(
                                    () => libraryRepository.hapusSupplier(s.id_supplier),
                                    'Supplier berhasil dihapus.',
                                  ),
                              })
                            }
                            className="p-1.5 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-md"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: INVENTARIS */}
      {tab === 'inventaris' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <SearchToolbar
              search={searchInventaris}
              onSearchChange={setSearchInventaris}
              placeholder="Cari nama barang inventaris..."
            >
              <select
                value={filterCabangInv}
                onChange={(e) => setFilterCabangInv(e.target.value)}
                className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700"
              >
                <option value="semua">Semua Cabang</option>
                {db.cabang.map((c) => (
                  <option key={c.id_cabang} value={String(c.id_cabang)}>
                    {c.nama_cabang}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  setInvForm({
                    id_lokasi: db.lokasi_rak[0]?.id_lokasi ?? 1,
                    nama_barang: '',
                    kondisi: 'Baik',
                    tgl_beli: todayISO(),
                  });
                  setInvError(null);
                  setInvModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Tambah Inventaris
              </button>
            </SearchToolbar>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Nama Barang / Sarana</th>
                  <th className="py-3 px-4">Cabang & Lokasi</th>
                  <th className="py-3 px-4">Penanggung Jawab</th>
                  <th className="py-3 px-4">Kondisi</th>
                  <th className="py-3 px-4">Tgl Beli</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {db.inventaris
                  .filter((inv) => {
                    const lok = db.lokasi_rak.find((l) => l.id_lokasi === inv.id_lokasi);
                    if (filterCabangInv !== 'semua' && String(lok?.id_cabang) !== filterCabangInv)
                      return false;
                    return inv.nama_barang.toLowerCase().includes(searchInventaris.toLowerCase());
                  })
                  .map((inv) => {
                    const lok = db.lokasi_rak.find((l) => l.id_lokasi === inv.id_lokasi);
                    const cab = lok
                      ? db.cabang.find((c) => c.id_cabang === lok.id_cabang)
                      : undefined;
                    const pet = db.petugas.find((p) => p.id_petugas === inv.id_petugas);
                    return (
                      <tr key={inv.id_inventaris} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-medium text-slate-900">{inv.nama_barang}</td>
                        <td className="py-3 px-4 text-xs">
                          <div className="text-slate-900 font-medium">{cab?.nama_cabang}</div>
                          <div className="text-slate-500">{lok?.kode_rak}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-600">{pet?.nama_petugas ?? '-'}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`text-xs font-medium ${
                              inv.kondisi.toLowerCase().includes('baik')
                                ? 'text-emerald-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {inv.kondisi}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs tabular-nums text-slate-600">
                          {formatTanggalSingkat(inv.tgl_beli)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setInvForm({
                                  id_inventaris: inv.id_inventaris,
                                  id_lokasi: inv.id_lokasi,
                                  nama_barang: inv.nama_barang,
                                  kondisi: inv.kondisi,
                                  tgl_beli: inv.tgl_beli,
                                });
                                setInvError(null);
                                setInvModalOpen(true);
                              }}
                              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmState({
                                  open: true,
                                  message: `Hapus barang inventaris "${inv.nama_barang}"?`,
                                  onConfirm: () =>
                                    runAction(
                                      () => libraryRepository.hapusInventaris(inv.id_inventaris),
                                      'Barang inventaris berhasil dihapus.',
                                    ),
                                })
                              }
                              className="p-1.5 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-md"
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

      {/* MODAL CATAT PENGADAAN + AUTO GENERATE EKSEMPLAR */}
      <Modal
        open={modalPengadaanOpen}
        onClose={() => setModalPengadaanOpen(false)}
        title="Catat Pengadaan Buku Baru"
        subtitle="Sistem akan otomatis membuat eksemplar fisik lengkap dengan kode barcode unik."
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={submitPengadaan} className="space-y-4">
          {pengadaanError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {pengadaanError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Supplier *</label>
              <select
                value={pengadaanForm.id_supplier}
                onChange={(e) =>
                  setPengadaanForm({ ...pengadaanForm, id_supplier: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              >
                {db.supplier.map((s) => (
                  <option key={s.id_supplier} value={s.id_supplier}>
                    {s.nama_supplier}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Tanggal Pembelian *
              </label>
              <input
                type="date"
                value={pengadaanForm.tgl_beli}
                onChange={(e) => setPengadaanForm({ ...pengadaanForm, tgl_beli: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-700">Daftar Buku Dibeli</span>
              <button
                type="button"
                onClick={() =>
                  setPengadaanForm((prev) => ({
                    ...prev,
                    items: [
                      ...prev.items,
                      {
                        id_buku: db.buku[0]?.id_buku ?? 1,
                        id_lokasi: db.lokasi_rak[0]?.id_lokasi ?? 1,
                        jumlah: 1,
                        harga_satuan: 90000,
                      },
                    ],
                  }))
                }
                className="text-xs font-medium text-teal-700 hover:underline"
              >
                + Tambah Baris Buku
              </button>
            </div>

            {pengadaanForm.items.map((item, idx) => (
              <div
                key={idx}
                className="p-3 bg-slate-50 border border-slate-200 rounded-lg grid grid-cols-1 sm:grid-cols-12 gap-2 items-end"
              >
                <div className="sm:col-span-4">
                  <label className="block text-[11px] text-slate-600 mb-1">Judul Buku</label>
                  <select
                    value={item.id_buku}
                    onChange={(e) => {
                      const next = [...pengadaanForm.items];
                      next[idx].id_buku = Number(e.target.value);
                      setPengadaanForm({ ...pengadaanForm, items: next });
                    }}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                  >
                    {db.buku.map((b) => (
                      <option key={b.id_buku} value={b.id_buku}>
                        {b.judul}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-[11px] text-slate-600 mb-1">Cabang & Rak</label>
                  <select
                    value={item.id_lokasi}
                    onChange={(e) => {
                      const next = [...pengadaanForm.items];
                      next[idx].id_lokasi = Number(e.target.value);
                      setPengadaanForm({ ...pengadaanForm, items: next });
                    }}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                  >
                    {db.lokasi_rak.map((l) => {
                      const cab = db.cabang.find((c) => c.id_cabang === l.id_cabang);
                      return (
                        <option key={l.id_lokasi} value={l.id_lokasi}>
                          {cab?.nama_cabang} — {l.kode_rak}
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-slate-600 mb-1">Jumlah</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={item.jumlah}
                    onChange={(e) => {
                      const next = [...pengadaanForm.items];
                      next[idx].jumlah = Number(e.target.value);
                      setPengadaanForm({ ...pengadaanForm, items: next });
                    }}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                  />
                </div>
                <div className="sm:col-span-2 flex items-center gap-1">
                  <div className="flex-1">
                    <label className="block text-[11px] text-slate-600 mb-1">Harga/Eks</label>
                    <input
                      type="number"
                      min={0}
                      value={item.harga_satuan}
                      onChange={(e) => {
                        const next = [...pengadaanForm.items];
                        next[idx].harga_satuan = Number(e.target.value);
                        setPengadaanForm({ ...pengadaanForm, items: next });
                      }}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                    />
                  </div>
                  {pengadaanForm.items.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setPengadaanForm((prev) => ({
                          ...prev,
                          items: prev.items.filter((_, i) => i !== idx),
                        }))
                      }
                      className="mt-4 p-1 text-rose-600 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-lg text-sm">
            <span className="text-slate-600">Total Biaya Pengadaan</span>
            <span className="font-display font-bold text-slate-900 tabular-nums">
              {formatRupiah(estimasiTotal)}
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setModalPengadaanOpen(false)}
              className="px-4 py-2 text-sm border border-slate-300 rounded-lg"
            >
              Batal
            </button>
            <button type="submit" className="px-4 py-2 text-sm text-white bg-teal-700 rounded-lg">
              Simpan & Buat Eksemplar
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL DETAIL BARCODE HASIL PENGADAAN */}
      <Modal
        open={detailPengadaanId !== null}
        onClose={() => setDetailPengadaanId(null)}
        title={`Eksemplar Pengadaan #${detailPengadaanId ?? ''}`}
        subtitle={`Daftar ${detailCopies.length} eksemplar yang tercatat pada transaksi pengadaan ini.`}
        maxWidthClass="max-w-3xl"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {detailCopies.map((copy) => {
            const book = db.buku.find((b) => b.id_buku === copy.id_buku);
            const rak = db.lokasi_rak.find((l) => l.id_lokasi === copy.id_lokasi);
            const cab = rak ? db.cabang.find((c) => c.id_cabang === rak.id_cabang) : undefined;
            return (
              <div
                key={copy.id_eksemplar}
                className="p-3 border border-slate-200 rounded-lg flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 truncate">
                    {book?.judul ?? '-'}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {cab?.nama_cabang} · {rak?.kode_rak}
                  </div>
                  <div className="text-xs text-slate-600 mt-1 tabular-nums">
                    {formatRupiah(copy.harga_beli)}
                  </div>
                </div>
                <BarcodeSvg value={copy.kode_barcode} height={32} className="shrink-0" />
              </div>
            );
          })}
        </div>
      </Modal>

      {/* MODAL SUPPLIER */}
      <Modal
        open={supplierModalOpen}
        onClose={() => setSupplierModalOpen(false)}
        title={supplierForm.id_supplier ? 'Ubah Supplier' : 'Tambah Supplier'}
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const res = runAction(
              () => libraryRepository.simpanSupplier(supplierForm),
              'Data supplier berhasil disimpan.',
            );
            if (!res.ok) setSupplierError(res.error ?? 'Gagal menyimpan.');
            else setSupplierModalOpen(false);
          }}
          className="space-y-4"
        >
          {supplierError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {supplierError}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Nama Supplier *</label>
            <input
              type="text"
              value={supplierForm.nama_supplier}
              onChange={(e) => setSupplierForm({ ...supplierForm, nama_supplier: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Alamat *</label>
            <textarea
              rows={2}
              value={supplierForm.alamat}
              onChange={(e) => setSupplierForm({ ...supplierForm, alamat: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">No. Telepon *</label>
            <input
              type="text"
              value={supplierForm.no_telp}
              onChange={(e) => setSupplierForm({ ...supplierForm, no_telp: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setSupplierModalOpen(false)}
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

      {/* MODAL INVENTARIS */}
      <Modal
        open={invModalOpen}
        onClose={() => setInvModalOpen(false)}
        title={invForm.id_inventaris ? 'Ubah Barang Inventaris' : 'Tambah Barang Inventaris'}
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const idPetugas = session?.id_petugas ?? db.petugas[0]?.id_petugas ?? 1;
            const res = runAction(
              () => libraryRepository.simpanInventaris({ ...invForm, id_petugas: idPetugas }),
              'Data inventaris berhasil disimpan.',
            );
            if (!res.ok) setInvError(res.error ?? 'Gagal menyimpan.');
            else setInvModalOpen(false);
          }}
          className="space-y-4"
        >
          {invError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {invError}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Nama Barang *</label>
            <input
              type="text"
              value={invForm.nama_barang}
              onChange={(e) => setInvForm({ ...invForm, nama_barang: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Cabang & Lokasi Rak *
            </label>
            <select
              value={invForm.id_lokasi}
              onChange={(e) => setInvForm({ ...invForm, id_lokasi: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            >
              {db.lokasi_rak.map((l) => {
                const cab = db.cabang.find((c) => c.id_cabang === l.id_cabang);
                return (
                  <option key={l.id_lokasi} value={l.id_lokasi}>
                    {cab?.nama_cabang} — {l.kode_rak}
                  </option>
                );
              })}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Kondisi *</label>
              <input
                type="text"
                value={invForm.kondisi}
                onChange={(e) => setInvForm({ ...invForm, kondisi: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Tgl Beli *</label>
              <input
                type="date"
                value={invForm.tgl_beli}
                onChange={(e) => setInvForm({ ...invForm, tgl_beli: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setInvModalOpen(false)}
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
        message={confirmState.message}
      />
    </div>
  );
};
