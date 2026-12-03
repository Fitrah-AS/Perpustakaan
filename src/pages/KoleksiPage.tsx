import React, { useMemo, useState } from 'react';
import { BookCopy, Edit2, Plus, Trash2 } from 'lucide-react';
import { BarcodeSvg } from '../components/BarcodeSvg';
import { ConfirmModal } from '../components/ConfirmModal';
import { PaginationBar, SearchToolbar } from '../components/DataTableControls';
import { Modal } from '../components/Modal';
import { useLibrary } from '../context/LibraryContext';
import { libraryRepository } from '../services/libraryRepository';
import { Buku, Eksemplar, KondisiEksemplar, StatusEksemplar } from '../types/erd';
import { formatRupiah } from '../utils/format';

type KoleksiTab = 'buku' | 'kategori' | 'penerbit' | 'pengarang';

const PAGE_SIZE = 10;

const STATUS_LABEL: Record<StatusEksemplar, { label: string; cls: string }> = {
  tersedia: { label: 'Tersedia', cls: 'text-emerald-700 font-medium' },
  dipinjam: { label: 'Dipinjam', cls: 'text-sky-700 font-medium' },
  dipesan: { label: 'Dipesan', cls: 'text-amber-700 font-medium' },
  rusak: { label: 'Rusak', cls: 'text-rose-700 font-medium' },
  hilang: { label: 'Hilang', cls: 'text-rose-800 font-semibold' },
};

const KONDISI_LABEL: Record<KondisiEksemplar, string> = {
  baik: 'Baik',
  rusak_ringan: 'Rusak Ringan',
  rusak_berat: 'Rusak Berat',
  hilang: 'Hilang',
};

export const KoleksiPage: React.FC = () => {
  const { db, runAction } = useLibrary();
  const [tab, setTab] = useState<KoleksiTab>('buku');

  // Filter & pagination buku
  const [searchBuku, setSearchBuku] = useState('');
  const [filterKategori, setFilterKategori] = useState<string>('semua');
  const [filterBahasa, setFilterBahasa] = useState<string>('semua');
  const [pageBuku, setPageBuku] = useState(1);

  // Modal Buku
  const [bukuModalOpen, setBukuModalOpen] = useState(false);
  const [editingBuku, setEditingBuku] = useState<Buku | null>(null);
  const [bukuForm, setBukuForm] = useState({
    judul: '',
    isbn: '',
    id_kategori: 0,
    id_penerbit: 0,
    tahun_terbit: new Date().getFullYear(),
    edisi: '',
    bahasa: 'Indonesia',
    subjek: '',
    jenis: 'Non-Fiksi',
    pengarangIds: [] as number[],
  });
  const [bukuFormError, setBukuFormError] = useState<string | null>(null);

  // Modal Kelola Eksemplar per Buku
  const [eksemplarBookId, setEksemplarBookId] = useState<number | null>(null);
  const [editingCopy, setEditingCopy] = useState<Eksemplar | null>(null);
  const [copyFormOpen, setCopyFormOpen] = useState(false);
  const [copyForm, setCopyForm] = useState({
    id_lokasi: 1,
    id_pengadaan: 1,
    kode_barcode: '',
    kondisi: 'baik' as KondisiEksemplar,
    status: 'tersedia' as StatusEksemplar,
    harga_beli: 100000,
  });
  const [copyFormError, setCopyFormError] = useState<string | null>(null);

  // Kategori state
  const [searchKategori, setSearchKategori] = useState('');
  const [katModalOpen, setKatModalOpen] = useState(false);
  const [katForm, setKatForm] = useState<{ id_kategori?: number; nama_kategori: string; kode_ddc: string }>({
    nama_kategori: '',
    kode_ddc: '',
  });
  const [katError, setKatError] = useState<string | null>(null);

  // Penerbit state
  const [searchPenerbit, setSearchPenerbit] = useState('');
  const [penModalOpen, setPenModalOpen] = useState(false);
  const [penForm, setPenForm] = useState<{ id_penerbit?: number; nama_penerbit: string; kota: string }>({
    nama_penerbit: '',
    kota: '',
  });
  const [penError, setPenError] = useState<string | null>(null);

  // Pengarang state
  const [searchPengarang, setSearchPengarang] = useState('');
  const [pengModalOpen, setPengModalOpen] = useState(false);
  const [pengForm, setPengForm] = useState<{ id_pengarang?: number; nama_pengarang: string }>({
    nama_pengarang: '',
  });
  const [pengError, setPengError] = useState<string | null>(null);

  // Confirm delete state
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    message: string;
    onConfirm: () => void;
  }>({ open: false, message: '', onConfirm: () => {} });

  // ==================== DATA DERIVED BUKU ====================
  const bahasaOptions = useMemo(
    () => Array.from(new Set(db.buku.map((b) => b.bahasa))).sort(),
    [db.buku],
  );

  const enrichedBooks = useMemo(() => {
    const q = searchBuku.trim().toLowerCase();
    return db.buku
      .map((book) => {
        const kategori = db.kategori.find((k) => k.id_kategori === book.id_kategori);
        const penerbit = db.penerbit.find((p) => p.id_penerbit === book.id_penerbit);
        const authorIds = db.buku_pengarang
          .filter((bp) => bp.id_buku === book.id_buku)
          .map((bp) => bp.id_pengarang);
        const authors = db.pengarang
          .filter((p) => authorIds.includes(p.id_pengarang))
          .map((p) => p.nama_pengarang);
        const copies = db.eksemplar.filter((e) => e.id_buku === book.id_buku);
        const availableCount = copies.filter((e) => e.status === 'tersedia').length;
        return {
          ...book,
          kategoriNama: kategori?.nama_kategori ?? '-',
          kodeDdc: kategori?.kode_ddc ?? '-',
          penerbitNama: penerbit?.nama_penerbit ?? '-',
          authorIds,
          authorText: authors.join(', ') || '-',
          totalCopies: copies.length,
          availableCount,
        };
      })
      .filter((b) => {
        if (filterKategori !== 'semua' && String(b.id_kategori) !== filterKategori) return false;
        if (filterBahasa !== 'semua' && b.bahasa !== filterBahasa) return false;
        if (!q) return true;
        return (
          b.judul.toLowerCase().includes(q) ||
          b.isbn.toLowerCase().includes(q) ||
          b.authorText.toLowerCase().includes(q) ||
          b.subjek.toLowerCase().includes(q)
        );
      });
  }, [db, searchBuku, filterKategori, filterBahasa]);

  const totalBukuPages = Math.max(1, Math.ceil(enrichedBooks.length / PAGE_SIZE));
  const safeBukuPage = Math.min(pageBuku, totalBukuPages);
  const pagedBooks = enrichedBooks.slice((safeBukuPage - 1) * PAGE_SIZE, safeBukuPage * PAGE_SIZE);

  // ==================== HANDLERS BUKU ====================
  const openAddBuku = () => {
    setEditingBuku(null);
    setBukuForm({
      judul: '',
      isbn: '',
      id_kategori: db.kategori[0]?.id_kategori ?? 0,
      id_penerbit: db.penerbit[0]?.id_penerbit ?? 0,
      tahun_terbit: new Date().getFullYear(),
      edisi: 'Cetakan 1',
      bahasa: 'Indonesia',
      subjek: '',
      jenis: 'Non-Fiksi',
      pengarangIds: [],
    });
    setBukuFormError(null);
    setBukuModalOpen(true);
  };

  const openEditBuku = (book: Buku) => {
    const authorIds = db.buku_pengarang
      .filter((bp) => bp.id_buku === book.id_buku)
      .map((bp) => bp.id_pengarang);
    setEditingBuku(book);
    setBukuForm({
      judul: book.judul,
      isbn: book.isbn,
      id_kategori: book.id_kategori,
      id_penerbit: book.id_penerbit,
      tahun_terbit: book.tahun_terbit,
      edisi: book.edisi,
      bahasa: book.bahasa,
      subjek: book.subjek,
      jenis: book.jenis,
      pengarangIds: authorIds,
    });
    setBukuFormError(null);
    setBukuModalOpen(true);
  };

  const submitBuku = (e: React.FormEvent) => {
    e.preventDefault();
    const res = runAction(
      () =>
        libraryRepository.simpanBuku({
          id_buku: editingBuku?.id_buku,
          ...bukuForm,
        }),
      editingBuku ? 'Data buku berhasil diperbarui.' : 'Judul buku baru berhasil ditambahkan.',
    );
    if (!res.ok) {
      setBukuFormError(res.error ?? 'Gagal menyimpan data buku.');
      return;
    }
    setBukuModalOpen(false);
  };

  const toggleAuthor = (idPengarang: number) => {
    setBukuForm((prev) => ({
      ...prev,
      pengarangIds: prev.pengarangIds.includes(idPengarang)
        ? prev.pengarangIds.filter((id) => id !== idPengarang)
        : [...prev.pengarangIds, idPengarang],
    }));
  };

  // ==================== HANDLERS EKSEMPLAR ====================
  const activeCopyBook = db.buku.find((b) => b.id_buku === eksemplarBookId) ?? null;
  const activeBookCopies = useMemo(
    () => db.eksemplar.filter((e) => e.id_buku === eksemplarBookId),
    [db.eksemplar, eksemplarBookId],
  );

  const openAddCopy = () => {
    const nextNum = db.eksemplar.reduce((m, e) => Math.max(m, e.id_eksemplar), 0) + 1;
    setEditingCopy(null);
    setCopyForm({
      id_lokasi: db.lokasi_rak[0]?.id_lokasi ?? 1,
      id_pengadaan: db.pengadaan[0]?.id_pengadaan ?? 1,
      kode_barcode: `PERP-${String(nextNum).padStart(4, '0')}`,
      kondisi: 'baik',
      status: 'tersedia',
      harga_beli: 100000,
    });
    setCopyFormError(null);
    setCopyFormOpen(true);
  };

  const openEditCopy = (copy: Eksemplar) => {
    setEditingCopy(copy);
    setCopyForm({
      id_lokasi: copy.id_lokasi,
      id_pengadaan: copy.id_pengadaan,
      kode_barcode: copy.kode_barcode,
      kondisi: copy.kondisi,
      status: copy.status,
      harga_beli: copy.harga_beli,
    });
    setCopyFormError(null);
    setCopyFormOpen(true);
  };

  const submitCopy = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eksemplarBookId) return;
    const res = runAction(
      () =>
        libraryRepository.simpanEksemplar({
          id_eksemplar: editingCopy?.id_eksemplar,
          id_buku: eksemplarBookId,
          ...copyForm,
        }),
      editingCopy ? 'Data eksemplar berhasil diperbarui.' : 'Eksemplar baru berhasil ditambahkan.',
    );
    if (!res.ok) {
      setCopyFormError(res.error ?? 'Gagal menyimpan eksemplar.');
      return;
    }
    setCopyFormOpen(false);
  };

  // ==================== RENDER ====================
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Manajemen Koleksi</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Kelola katalog buku (multi-pengarang), eksemplar fisik, kategori DDC, penerbit, dan pengarang.
          </p>
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg self-start overflow-x-auto max-w-full">
          {(
            [
              ['buku', 'Buku & Eksemplar'],
              ['kategori', 'Kategori (DDC)'],
              ['penerbit', 'Penerbit'],
              ['pengarang', 'Pengarang'],
            ] as [KoleksiTab, string][]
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

      {/* TAB 1: KATALOG BUKU */}
      {tab === 'buku' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <SearchToolbar
              search={searchBuku}
              onSearchChange={(val) => {
                setSearchBuku(val);
                setPageBuku(1);
              }}
              placeholder="Cari judul, ISBN, pengarang, atau subjek..."
            >
              <select
                value={filterKategori}
                onChange={(e) => {
                  setFilterKategori(e.target.value);
                  setPageBuku(1);
                }}
                aria-label="Filter kategori"
                className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:border-teal-600"
              >
                <option value="semua">Semua Kategori</option>
                {db.kategori.map((k) => (
                  <option key={k.id_kategori} value={String(k.id_kategori)}>
                    {k.kode_ddc} - {k.nama_kategori}
                  </option>
                ))}
              </select>
              <select
                value={filterBahasa}
                onChange={(e) => {
                  setFilterBahasa(e.target.value);
                  setPageBuku(1);
                }}
                aria-label="Filter bahasa"
                className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:border-teal-600"
              >
                <option value="semua">Semua Bahasa</option>
                {bahasaOptions.map((bhs) => (
                  <option key={bhs} value={bhs}>
                    {bhs}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={openAddBuku}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Tambah Buku
              </button>
            </SearchToolbar>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Judul & ISBN</th>
                  <th className="py-3 px-4">Pengarang</th>
                  <th className="py-3 px-4">Kategori / Penerbit</th>
                  <th className="py-3 px-4">Detail</th>
                  <th className="py-3 px-4 text-right">Eksemplar</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {pagedBooks.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      Tidak ada judul buku yang sesuai filter pencarian.
                    </td>
                  </tr>
                ) : (
                  pagedBooks.map((book) => (
                    <tr key={book.id_buku} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{book.judul}</div>
                        <div className="font-mono text-xs text-slate-500 mt-0.5 tabular-nums">
                          ISBN {book.isbn}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-700">{book.authorText}</td>
                      <td className="py-3 px-4">
                        <div className="text-slate-800">
                          <span className="font-mono text-xs text-slate-500">{book.kodeDdc}</span> ·{' '}
                          {book.kategoriNama}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {book.penerbitNama} ({book.tahun_terbit})
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {book.jenis} · {book.bahasa} · {book.edisi}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        <div className="font-semibold text-slate-900">{book.totalCopies} eks</div>
                        <div
                          className={`text-xs ${
                            book.availableCount > 0 ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {book.availableCount} tersedia
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEksemplarBookId(book.id_buku);
                              setCopyFormOpen(false);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors whitespace-nowrap shrink-0"
                          >
                            <BookCopy className="w-3.5 h-3.5" />
                            Eksemplar
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditBuku(book)}
                            aria-label={`Ubah ${book.judul}`}
                            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                message: `Hapus judul buku "${book.judul}"? Data yang masih memiliki eksemplar fisik tidak dapat dihapus.`,
                                onConfirm: () =>
                                  runAction(
                                    () => libraryRepository.hapusBuku(book.id_buku),
                                    'Judul buku berhasil dihapus.',
                                  ),
                              })
                            }
                            aria-label={`Hapus ${book.judul}`}
                            className="p-1.5 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-md transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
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
            page={safeBukuPage}
            totalPages={totalBukuPages}
            totalItems={enrichedBooks.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPageBuku}
          />
        </div>
      )}

      {/* TAB 2: KATEGORI */}
      {tab === 'kategori' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <SearchToolbar
              search={searchKategori}
              onSearchChange={setSearchKategori}
              placeholder="Cari nama kategori atau kode DDC..."
            >
              <button
                type="button"
                onClick={() => {
                  setKatForm({ nama_kategori: '', kode_ddc: '' });
                  setKatError(null);
                  setKatModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Tambah Kategori
              </button>
            </SearchToolbar>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Kode DDC</th>
                  <th className="py-3 px-4">Nama Kategori</th>
                  <th className="py-3 px-4 text-right">Jumlah Judul</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {db.kategori
                  .filter(
                    (k) =>
                      k.nama_kategori.toLowerCase().includes(searchKategori.toLowerCase()) ||
                      k.kode_ddc.toLowerCase().includes(searchKategori.toLowerCase()),
                  )
                  .map((k) => {
                    const count = db.buku.filter((b) => b.id_kategori === k.id_kategori).length;
                    return (
                      <tr key={k.id_kategori} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums">
                          {k.kode_ddc}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900">{k.nama_kategori}</td>
                        <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                          {count} judul
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setKatForm({
                                  id_kategori: k.id_kategori,
                                  nama_kategori: k.nama_kategori,
                                  kode_ddc: k.kode_ddc,
                                });
                                setKatError(null);
                                setKatModalOpen(true);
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
                                  message: `Hapus kategori "${k.nama_kategori}"?`,
                                  onConfirm: () =>
                                    runAction(
                                      () => libraryRepository.hapusKategori(k.id_kategori),
                                      'Kategori berhasil dihapus.',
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

      {/* TAB 3: PENERBIT */}
      {tab === 'penerbit' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <SearchToolbar
              search={searchPenerbit}
              onSearchChange={setSearchPenerbit}
              placeholder="Cari nama penerbit atau kota..."
            >
              <button
                type="button"
                onClick={() => {
                  setPenForm({ nama_penerbit: '', kota: '' });
                  setPenError(null);
                  setPenModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Tambah Penerbit
              </button>
            </SearchToolbar>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Nama Penerbit</th>
                  <th className="py-3 px-4">Kota</th>
                  <th className="py-3 px-4 text-right">Jumlah Judul</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {db.penerbit
                  .filter(
                    (p) =>
                      p.nama_penerbit.toLowerCase().includes(searchPenerbit.toLowerCase()) ||
                      p.kota.toLowerCase().includes(searchPenerbit.toLowerCase()),
                  )
                  .map((p) => {
                    const count = db.buku.filter((b) => b.id_penerbit === p.id_penerbit).length;
                    return (
                      <tr key={p.id_penerbit} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-medium text-slate-900">{p.nama_penerbit}</td>
                        <td className="py-3 px-4 text-slate-600">{p.kota}</td>
                        <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                          {count} judul
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setPenForm({
                                  id_penerbit: p.id_penerbit,
                                  nama_penerbit: p.nama_penerbit,
                                  kota: p.kota,
                                });
                                setPenError(null);
                                setPenModalOpen(true);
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
                                  message: `Hapus penerbit "${p.nama_penerbit}"?`,
                                  onConfirm: () =>
                                    runAction(
                                      () => libraryRepository.hapusPenerbit(p.id_penerbit),
                                      'Penerbit berhasil dihapus.',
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

      {/* TAB 4: PENGARANG */}
      {tab === 'pengarang' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <SearchToolbar
              search={searchPengarang}
              onSearchChange={setSearchPengarang}
              placeholder="Cari nama pengarang..."
            >
              <button
                type="button"
                onClick={() => {
                  setPengForm({ nama_pengarang: '' });
                  setPengError(null);
                  setPengModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Tambah Pengarang
              </button>
            </SearchToolbar>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Nama Pengarang</th>
                  <th className="py-3 px-4 text-right">Judul Terdaftar</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {db.pengarang
                  .filter((p) => p.nama_pengarang.toLowerCase().includes(searchPengarang.toLowerCase()))
                  .map((p) => {
                    const count = db.buku_pengarang.filter(
                      (bp) => bp.id_pengarang === p.id_pengarang,
                    ).length;
                    return (
                      <tr key={p.id_pengarang} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-medium text-slate-900">{p.nama_pengarang}</td>
                        <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                          {count} judul
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setPengForm({
                                  id_pengarang: p.id_pengarang,
                                  nama_pengarang: p.nama_pengarang,
                                });
                                setPengError(null);
                                setPengModalOpen(true);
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
                                  message: `Hapus pengarang "${p.nama_pengarang}"?`,
                                  onConfirm: () =>
                                    runAction(
                                      () => libraryRepository.hapusPengarang(p.id_pengarang),
                                      'Pengarang berhasil dihapus.',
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

      {/* MODAL CRUD BUKU */}
      <Modal
        open={bukuModalOpen}
        onClose={() => setBukuModalOpen(false)}
        title={editingBuku ? 'Ubah Data Buku' : 'Tambah Judul Buku Baru'}
        subtitle="Satu judul buku dapat memiliki lebih dari satu pengarang."
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={submitBuku} className="space-y-4">
          {bukuFormError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-sm text-rose-800">
              {bukuFormError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">Judul Buku *</label>
              <input
                type="text"
                value={bukuForm.judul}
                onChange={(e) => setBukuForm({ ...bukuForm, judul: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">ISBN *</label>
              <input
                type="text"
                value={bukuForm.isbn}
                onChange={(e) => setBukuForm({ ...bukuForm, isbn: e.target.value })}
                placeholder="978-xxx-xxx-xxx-x"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Tahun Terbit</label>
              <input
                type="number"
                value={bukuForm.tahun_terbit}
                onChange={(e) =>
                  setBukuForm({ ...bukuForm, tahun_terbit: Number(e.target.value) })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Kategori (DDC) *</label>
              <select
                value={bukuForm.id_kategori}
                onChange={(e) => setBukuForm({ ...bukuForm, id_kategori: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
              >
                {db.kategori.map((k) => (
                  <option key={k.id_kategori} value={k.id_kategori}>
                    {k.kode_ddc} - {k.nama_kategori}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Penerbit *</label>
              <select
                value={bukuForm.id_penerbit}
                onChange={(e) => setBukuForm({ ...bukuForm, id_penerbit: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
              >
                {db.penerbit.map((p) => (
                  <option key={p.id_penerbit} value={p.id_penerbit}>
                    {p.nama_penerbit}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Edisi</label>
              <input
                type="text"
                value={bukuForm.edisi}
                onChange={(e) => setBukuForm({ ...bukuForm, edisi: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Bahasa</label>
              <input
                type="text"
                value={bukuForm.bahasa}
                onChange={(e) => setBukuForm({ ...bukuForm, bahasa: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Subjek</label>
              <input
                type="text"
                value={bukuForm.subjek}
                onChange={(e) => setBukuForm({ ...bukuForm, subjek: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Jenis Koleksi</label>
              <select
                value={bukuForm.jenis}
                onChange={(e) => setBukuForm({ ...bukuForm, jenis: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-teal-600"
              >
                <option value="Fiksi">Fiksi</option>
                <option value="Non-Fiksi">Non-Fiksi</option>
                <option value="Referensi">Referensi</option>
                <option value="Panduan">Panduan</option>
                <option value="Buku Ajar">Buku Ajar</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Pengarang * (pilih satu atau lebih)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-44 overflow-y-auto p-3 border border-slate-200 rounded-lg bg-slate-50/50">
              {db.pengarang.map((p) => {
                const checked = bukuForm.pengarangIds.includes(p.id_pengarang);
                return (
                  <label
                    key={p.id_pengarang}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs cursor-pointer border transition-colors ${
                      checked
                        ? 'bg-teal-50 border-teal-300 text-teal-900 font-medium'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleAuthor(p.id_pengarang)}
                      className="accent-teal-700"
                    />
                    <span className="truncate">{p.nama_pengarang}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setBukuModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
            >
              Simpan Buku
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL KELOLA EKSEMPLAR PER BUKU */}
      <Modal
        open={Boolean(activeCopyBook)}
        onClose={() => {
          setEksemplarBookId(null);
          setCopyFormOpen(false);
        }}
        title={`Eksemplar: ${activeCopyBook?.judul ?? ''}`}
        subtitle={`ISBN ${activeCopyBook?.isbn ?? '-'} · Total ${activeBookCopies.length} eksemplar`}
        maxWidthClass="max-w-4xl"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              Setiap peminjaman menggunakan kode barcode eksemplar fisik pada masing-masing rak cabang.
            </p>
            <button
              type="button"
              onClick={openAddCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Eksemplar
            </button>
          </div>

          {copyFormOpen && (
            <form
              onSubmit={submitCopy}
              className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3"
            >
              <div className="text-sm font-semibold text-slate-900">
                {editingCopy ? `Ubah Eksemplar ${editingCopy.kode_barcode}` : 'Tambah Eksemplar Baru'}
              </div>
              {copyFormError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                  {copyFormError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kode Barcode *
                  </label>
                  <input
                    type="text"
                    value={copyForm.kode_barcode}
                    onChange={(e) => setCopyForm({ ...copyForm, kode_barcode: e.target.value })}
                    className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Lokasi Rak & Cabang
                  </label>
                  <select
                    value={copyForm.id_lokasi}
                    onChange={(e) => setCopyForm({ ...copyForm, id_lokasi: Number(e.target.value) })}
                    className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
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
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Harga Beli (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={copyForm.harga_beli}
                    onChange={(e) =>
                      setCopyForm({ ...copyForm, harga_beli: Number(e.target.value) })
                    }
                    className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kondisi</label>
                  <select
                    value={copyForm.kondisi}
                    onChange={(e) =>
                      setCopyForm({ ...copyForm, kondisi: e.target.value as KondisiEksemplar })
                    }
                    className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="baik">Baik</option>
                    <option value="rusak_ringan">Rusak Ringan</option>
                    <option value="rusak_berat">Rusak Berat</option>
                    <option value="hilang">Hilang</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={copyForm.status}
                    onChange={(e) =>
                      setCopyForm({ ...copyForm, status: e.target.value as StatusEksemplar })
                    }
                    className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="tersedia">Tersedia</option>
                    <option value="dipinjam">Dipinjam</option>
                    <option value="dipesan">Dipesan</option>
                    <option value="rusak">Rusak</option>
                    <option value="hilang">Hilang</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Batch Pengadaan
                  </label>
                  <select
                    value={copyForm.id_pengadaan}
                    onChange={(e) =>
                      setCopyForm({ ...copyForm, id_pengadaan: Number(e.target.value) })
                    }
                    className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    {db.pengadaan.map((pg) => (
                      <option key={pg.id_pengadaan} value={pg.id_pengadaan}>
                        Pengadaan #{pg.id_pengadaan} ({pg.tgl_beli})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCopyFormOpen(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  Simpan Eksemplar
                </button>
              </div>
            </form>
          )}

          <div className="border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-3">Barcode</th>
                  <th className="py-2.5 px-3">Cabang & Rak</th>
                  <th className="py-2.5 px-3">Kondisi</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Harga Beli</th>
                  <th className="py-2.5 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {activeBookCopies.map((copy) => {
                  const rak = db.lokasi_rak.find((l) => l.id_lokasi === copy.id_lokasi);
                  const cab = rak ? db.cabang.find((c) => c.id_cabang === rak.id_cabang) : undefined;
                  const st = STATUS_LABEL[copy.status];
                  return (
                    <tr key={copy.id_eksemplar} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3">
                        <BarcodeSvg value={copy.kode_barcode} height={26} />
                      </td>
                      <td className="py-2.5 px-3 text-xs">
                        <div className="font-medium text-slate-900">{cab?.nama_cabang ?? '-'}</div>
                        <div className="text-slate-500">
                          {rak?.kode_rak} · {rak?.lantai}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-700">
                        {KONDISI_LABEL[copy.kondisi]}
                      </td>
                      <td className="py-2.5 px-3 text-xs">
                        <span className={st.cls}>{st.label}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right text-xs tabular-nums text-slate-700">
                        {formatRupiah(copy.harga_beli)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEditCopy(copy)}
                            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                message: `Hapus eksemplar ${copy.kode_barcode}?`,
                                onConfirm: () =>
                                  runAction(
                                    () => libraryRepository.hapusEksemplar(copy.id_eksemplar),
                                    'Eksemplar berhasil dihapus.',
                                  ),
                              })
                            }
                            className="p-1.5 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-md"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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
      </Modal>

      {/* MODAL KATEGORI */}
      <Modal
        open={katModalOpen}
        onClose={() => setKatModalOpen(false)}
        title={katForm.id_kategori ? 'Ubah Kategori' : 'Tambah Kategori'}
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const res = runAction(
              () => libraryRepository.simpanKategori(katForm),
              'Kategori berhasil disimpan.',
            );
            if (!res.ok) setKatError(res.error ?? 'Gagal menyimpan.');
            else setKatModalOpen(false);
          }}
          className="space-y-4"
        >
          {katError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {katError}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Kode DDC *</label>
            <input
              type="text"
              value={katForm.kode_ddc}
              onChange={(e) => setKatForm({ ...katForm, kode_ddc: e.target.value })}
              placeholder="Contoh: 800"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Nama Kategori *</label>
            <input
              type="text"
              value={katForm.nama_kategori}
              onChange={(e) => setKatForm({ ...katForm, nama_kategori: e.target.value })}
              placeholder="Contoh: Sastra & Fiksi"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setKatModalOpen(false)}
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

      {/* MODAL PENERBIT */}
      <Modal
        open={penModalOpen}
        onClose={() => setPenModalOpen(false)}
        title={penForm.id_penerbit ? 'Ubah Penerbit' : 'Tambah Penerbit'}
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const res = runAction(
              () => libraryRepository.simpanPenerbit(penForm),
              'Penerbit berhasil disimpan.',
            );
            if (!res.ok) setPenError(res.error ?? 'Gagal menyimpan.');
            else setPenModalOpen(false);
          }}
          className="space-y-4"
        >
          {penError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {penError}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Nama Penerbit *</label>
            <input
              type="text"
              value={penForm.nama_penerbit}
              onChange={(e) => setPenForm({ ...penForm, nama_penerbit: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Kota *</label>
            <input
              type="text"
              value={penForm.kota}
              onChange={(e) => setPenForm({ ...penForm, kota: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setPenModalOpen(false)}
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

      {/* MODAL PENGARANG */}
      <Modal
        open={pengModalOpen}
        onClose={() => setPengModalOpen(false)}
        title={pengForm.id_pengarang ? 'Ubah Pengarang' : 'Tambah Pengarang'}
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const res = runAction(
              () => libraryRepository.simpanPengarang(pengForm),
              'Pengarang berhasil disimpan.',
            );
            if (!res.ok) setPengError(res.error ?? 'Gagal menyimpan.');
            else setPengModalOpen(false);
          }}
          className="space-y-4"
        >
          {pengError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
              {pengError}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Nama Pengarang *
            </label>
            <input
              type="text"
              value={pengForm.nama_pengarang}
              onChange={(e) => setPengForm({ ...pengForm, nama_pengarang: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setPengModalOpen(false)}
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
