import {
  AkunLogin,
  Anggota,
  Buku,
  BukuPengarang,
  Cabang,
  Denda,
  DetailPeminjaman,
  Eksemplar,
  Inventaris,
  JenisAnggota,
  Kategori,
  LokasiRak,
  Notifikasi,
  PembayaranDenda,
  Peminjaman,
  Penerbit,
  Pengadaan,
  Pengarang,
  Pengembalian,
  Petugas,
  RekapPeminjaman,
  Reservasi,
  Supplier,
  LibraryDatabase,
} from '../types/erd';
import { addDaysISO, hashPassword, todayISO, toISODate } from '../utils/format';

export function createSeedDatabase(): LibraryDatabase {
  const today = todayISO();

  const shiftMonthISO = (monthsAgo: number, day: number): string => {
    const now = new Date();
    const d = new Date(now.getFullYear(), now.getMonth() - monthsAgo, day);
    return toISODate(d);
  };

  // 1. Cabang (3 cabang perpustakaan umum)
  const cabang: Cabang[] = [
    {
      id_cabang: 1,
      nama_cabang: 'Perpustakaan Pusat Kota',
      alamat: 'Jl. Merdeka Barat No. 18, Jakarta Pusat',
      telepon: '(021) 345-8120',
    },
    {
      id_cabang: 2,
      nama_cabang: 'Cabang Taman Literasi Selatan',
      alamat: 'Jl. Melawai Raya No. 45, Jakarta Selatan',
      telepon: '(021) 722-4901',
    },
    {
      id_cabang: 3,
      nama_cabang: 'Cabang Pustaka Harapan Timur',
      alamat: 'Jl. Pemuda No. 102, Jakarta Timur',
      telepon: '(021) 478-3319',
    },
  ];

  // 2. Lokasi Rak (9 rak di 3 cabang)
  const lokasi_rak: LokasiRak[] = [
    { id_lokasi: 1, id_cabang: 1, kode_rak: 'RAK-A1 (Fiksi & Sastra)', lantai: 'Lantai 1' },
    { id_lokasi: 2, id_cabang: 1, kode_rak: 'RAK-B1 (Sains & Teknologi)', lantai: 'Lantai 2' },
    { id_lokasi: 3, id_cabang: 1, kode_rak: 'RAK-C1 (Sejarah & Sosial)', lantai: 'Lantai 2' },
    { id_lokasi: 4, id_cabang: 1, kode_rak: 'RAK-D1 (Kesehatan & Umum)', lantai: 'Lantai 3' },
    { id_lokasi: 5, id_cabang: 2, kode_rak: 'RAK-S1 (Sastra & Populer)', lantai: 'Lantai 1' },
    { id_lokasi: 6, id_cabang: 2, kode_rak: 'RAK-S2 (Referensi & Bisnis)', lantai: 'Lantai 2' },
    { id_lokasi: 7, id_cabang: 2, kode_rak: 'RAK-S3 (Anak & Pelajar)', lantai: 'Lantai 1' },
    { id_lokasi: 8, id_cabang: 3, kode_rak: 'RAK-T1 (Koleksi Umum)', lantai: 'Lantai 1' },
    { id_lokasi: 9, id_cabang: 3, kode_rak: 'RAK-T2 (Teknologi & Terapan)', lantai: 'Lantai 2' },
  ];

  // 3. Petugas (1 Admin + 3 Petugas)
  const petugas: Petugas[] = [
    {
      id_petugas: 1,
      id_cabang: 1,
      nama_petugas: 'Drs. Hendra Wijaya, M.Si',
      jenis_kelamin: 'L',
      jabatan: 'Kepala Perpustakaan (Admin)',
    },
    {
      id_petugas: 2,
      id_cabang: 1,
      nama_petugas: 'Siti Rahmawati, S.I.Pust',
      jenis_kelamin: 'P',
      jabatan: 'Pustakawan Layanan Sirkulasi',
    },
    {
      id_petugas: 3,
      id_cabang: 2,
      nama_petugas: 'Bagus Prakoso, S.Sos',
      jenis_kelamin: 'L',
      jabatan: 'Pustakawan Pengolahan Koleksi',
    },
    {
      id_petugas: 4,
      id_cabang: 3,
      nama_petugas: 'Dewi Anggraini, A.Md.Pust',
      jenis_kelamin: 'P',
      jabatan: 'Petugas Layanan Cabang Timur',
    },
  ];

  // 4. Kategori (8 kategori sesuai klasifikasi DDC)
  const kategori: Kategori[] = [
    { id_kategori: 1, nama_kategori: 'Teknologi & Komputer', kode_ddc: '000' },
    { id_kategori: 2, nama_kategori: 'Filsafat & Psikologi', kode_ddc: '100' },
    { id_kategori: 3, nama_kategori: 'Agama & Etika', kode_ddc: '200' },
    { id_kategori: 4, nama_kategori: 'Ilmu Sosial & Ekonomi', kode_ddc: '300' },
    { id_kategori: 5, nama_kategori: 'Sains & Matematika', kode_ddc: '500' },
    { id_kategori: 6, nama_kategori: 'Kesehatan & Keterampilan', kode_ddc: '600' },
    { id_kategori: 7, nama_kategori: 'Sastra & Fiksi', kode_ddc: '800' },
    { id_kategori: 8, nama_kategori: 'Sejarah & Biografi', kode_ddc: '900' },
  ];

  // 5. Penerbit (10 penerbit Indonesia & internasional)
  const penerbit: Penerbit[] = [
    { id_penerbit: 1, nama_penerbit: 'Gramedia Pustaka Utama', kota: 'Jakarta' },
    { id_penerbit: 2, nama_penerbit: 'Bentang Pustaka', kota: 'Yogyakarta' },
    { id_penerbit: 3, nama_penerbit: 'Kepustakaan Populer Gramedia', kota: 'Jakarta' },
    { id_penerbit: 4, nama_penerbit: 'Mizan Pustaka', kota: 'Bandung' },
    { id_penerbit: 5, nama_penerbit: 'Penerbit Buku Kompas', kota: 'Jakarta' },
    { id_penerbit: 6, nama_penerbit: 'Erlangga', kota: 'Jakarta' },
    { id_penerbit: 7, nama_penerbit: 'Penguin Classics', kota: 'London' },
    { id_penerbit: 8, nama_penerbit: "O'Reilly Media", kota: 'Sebastopol' },
    { id_penerbit: 9, nama_penerbit: 'MIT Press', kota: 'Cambridge' },
    { id_penerbit: 10, nama_penerbit: 'Marjin Kiri', kota: 'Tangerang Selatan' },
  ];

  // 6. Pengarang (24 pengarang)
  const pengarang: Pengarang[] = [
    { id_pengarang: 1, nama_pengarang: 'Pramoedya Ananta Toer' },
    { id_pengarang: 2, nama_pengarang: 'Andrea Hirata' },
    { id_pengarang: 3, nama_pengarang: 'Tere Liye' },
    { id_pengarang: 4, nama_pengarang: 'Leila S. Chudori' },
    { id_pengarang: 5, nama_pengarang: 'Eka Kurniawan' },
    { id_pengarang: 6, nama_pengarang: 'Dee Lestari' },
    { id_pengarang: 7, nama_pengarang: 'Yuval Noah Harari' },
    { id_pengarang: 8, nama_pengarang: 'James Clear' },
    { id_pengarang: 9, nama_pengarang: 'Martin Kleppmann' },
    { id_pengarang: 10, nama_pengarang: 'Robert C. Martin' },
    { id_pengarang: 11, nama_pengarang: 'George Orwell' },
    { id_pengarang: 12, nama_pengarang: 'Harper Lee' },
    { id_pengarang: 13, nama_pengarang: 'Carl Sagan' },
    { id_pengarang: 14, nama_pengarang: 'Stephen Hawking' },
    { id_pengarang: 15, nama_pengarang: 'Dr. Tirta Mandira Hudhi' },
    { id_pengarang: 16, nama_pengarang: 'Henry Manampiring' },
    { id_pengarang: 17, nama_pengarang: 'Ahmad Fuadi' },
    { id_pengarang: 18, nama_pengarang: 'B.J. Habibie' },
    { id_pengarang: 19, nama_pengarang: 'Rhenald Kasali' },
    { id_pengarang: 20, nama_pengarang: 'Daron Acemoglu' },
    { id_pengarang: 21, nama_pengarang: 'James A. Robinson' },
    { id_pengarang: 22, nama_pengarang: 'Thomas H. Cormen' },
    { id_pengarang: 23, nama_pengarang: 'Charles E. Leiserson' },
    { id_pengarang: 24, nama_pengarang: 'Buya Hamka' },
  ];

  // 7. Buku (32 judul Indonesia & internasional)
  const buku: Buku[] = [
    { id_buku: 1, id_kategori: 7, id_penerbit: 1, isbn: '978-602-03-8591-6', judul: 'Bumi Manusia', tahun_terbit: 2019, edisi: 'Cetakan 24', bahasa: 'Indonesia', subjek: 'Sejarah Kolonial & Roman', jenis: 'Fiksi' },
    { id_buku: 2, id_kategori: 7, id_penerbit: 2, isbn: '978-979-3062-79-2', judul: 'Laskar Pelangi', tahun_terbit: 2005, edisi: 'Edisi Reguler', bahasa: 'Indonesia', subjek: 'Pendidikan & Kehidupan Belitung', jenis: 'Fiksi' },
    { id_buku: 3, id_kategori: 7, id_penerbit: 3, isbn: '978-602-424-694-5', judul: 'Laut Bercerita', tahun_terbit: 2017, edisi: 'Cetakan 15', bahasa: 'Indonesia', subjek: 'Reformasi & Kemanusiaan', jenis: 'Fiksi' },
    { id_buku: 4, id_kategori: 7, id_penerbit: 1, isbn: '978-602-03-0723-7', judul: 'Cantik Itu Luka', tahun_terbit: 2018, edisi: 'Edisi Revisi', bahasa: 'Indonesia', subjek: 'Realisme Magis', jenis: 'Fiksi' },
    { id_buku: 5, id_kategori: 7, id_penerbit: 2, isbn: '978-602-291-125-8', judul: 'Perahu Kertas', tahun_terbit: 2016, edisi: 'Cetakan 10', bahasa: 'Indonesia', subjek: 'Persahabatan & Seni', jenis: 'Fiksi' },
    { id_buku: 6, id_kategori: 7, id_penerbit: 1, isbn: '978-602-03-3211-6', judul: 'Pulang', tahun_terbit: 2015, edisi: 'Cetakan 8', bahasa: 'Indonesia', subjek: 'Drama Keluarga', jenis: 'Fiksi' },
    { id_buku: 7, id_kategori: 7, id_penerbit: 1, isbn: '978-979-22-4861-6', judul: 'Negeri 5 Menara', tahun_terbit: 2009, edisi: 'Cetakan 12', bahasa: 'Indonesia', subjek: 'Pesantren & Cita-cita', jenis: 'Fiksi' },
    { id_buku: 8, id_kategori: 7, id_penerbit: 7, isbn: '978-0-14-103614-4', judul: '1984', tahun_terbit: 2013, edisi: 'Penguin Modern Classics', bahasa: 'Inggris', subjek: 'Distopia Politik', jenis: 'Fiksi' },
    { id_buku: 9, id_kategori: 7, id_penerbit: 7, isbn: '978-0-09-954948-2', judul: 'To Kill a Mockingbird', tahun_terbit: 2010, edisi: '50th Anniversary', bahasa: 'Inggris', subjek: 'Keadilan & Hukum', jenis: 'Fiksi' },
    { id_buku: 10, id_kategori: 8, id_penerbit: 3, isbn: '978-602-424-416-3', judul: 'Sapiens: Riwayat Singkat Umat Manusia', tahun_terbit: 2018, edisi: 'Terjemahan Indonesia', bahasa: 'Indonesia', subjek: 'Sejarah Peradaban', jenis: 'Non-Fiksi' },
    { id_buku: 11, id_kategori: 2, id_penerbit: 1, isbn: '978-602-06-3317-6', judul: 'Atomic Habits', tahun_terbit: 2019, edisi: 'Terjemahan Resmi', bahasa: 'Indonesia', subjek: 'Kebiasaan & Pengembangan Diri', jenis: 'Non-Fiksi' },
    { id_buku: 12, id_kategori: 2, id_penerbit: 5, isbn: '978-602-412-518-9', judul: 'Filosofi Teras', tahun_terbit: 2018, edisi: 'Cetakan 30', bahasa: 'Indonesia', subjek: 'Stoikisme & Kesehatan Mental', jenis: 'Non-Fiksi' },
    { id_buku: 13, id_kategori: 1, id_penerbit: 8, isbn: '978-1-449-37332-0', judul: 'Designing Data-Intensive Applications', tahun_terbit: 2017, edisi: '1st Edition', bahasa: 'Inggris', subjek: 'Sistem Terdistribusi & Basis Data', jenis: 'Referensi' },
    { id_buku: 14, id_kategori: 1, id_penerbit: 8, isbn: '978-0-13-235088-4', judul: 'Clean Code: Agile Software Craftsmanship', tahun_terbit: 2008, edisi: '1st Edition', bahasa: 'Inggris', subjek: 'Rekayasa Perangkat Lunak', jenis: 'Referensi' },
    { id_buku: 15, id_kategori: 1, id_penerbit: 9, isbn: '978-0-262-04630-5', judul: 'Introduction to Algorithms (CLRS)', tahun_terbit: 2022, edisi: '4th Edition', bahasa: 'Inggris', subjek: 'Algoritma & Struktur Data', jenis: 'Referensi' },
    { id_buku: 16, id_kategori: 5, id_penerbit: 3, isbn: '978-602-424-224-4', judul: 'Kosmos (Cosmos)', tahun_terbit: 2016, edisi: 'Edisi Ilustrasi', bahasa: 'Indonesia', subjek: 'Astronomi & Alam Semesta', jenis: 'Non-Fiksi' },
    { id_buku: 17, id_kategori: 5, id_penerbit: 1, isbn: '978-602-03-8254-0', judul: 'Sejarah Singkat Waktu (A Brief History of Time)', tahun_terbit: 2018, edisi: 'Edisi Revisi', bahasa: 'Indonesia', subjek: 'Fisika Teoretis & Kosmologi', jenis: 'Non-Fiksi' },
    { id_buku: 18, id_kategori: 4, id_penerbit: 1, isbn: '978-602-03-1122-7', judul: 'Why Nations Fail: Mengapa Negara Gagal', tahun_terbit: 2017, edisi: 'Terjemahan Indonesia', bahasa: 'Indonesia', subjek: 'Ekonomi Politik & Kelembagaan', jenis: 'Non-Fiksi' },
    { id_buku: 19, id_kategori: 4, id_penerbit: 1, isbn: '978-602-03-4451-5', judul: 'Disruption: Tak Ada yang Tak Bisa Diubah', tahun_terbit: 2017, edisi: 'Cetakan 7', bahasa: 'Indonesia', subjek: 'Manajemen & Inovasi', jenis: 'Non-Fiksi' },
    { id_buku: 20, id_kategori: 8, id_penerbit: 5, isbn: '978-979-709-510-9', judul: 'Habibie & Ainun', tahun_terbit: 2010, edisi: 'Cetakan 14', bahasa: 'Indonesia', subjek: 'Biografi & Memoar', jenis: 'Non-Fiksi' },
    { id_buku: 21, id_kategori: 3, id_penerbit: 4, isbn: '978-602-441-012-4', judul: 'Tasawuf Modern', tahun_terbit: 2015, edisi: 'Edisi Baru', bahasa: 'Indonesia', subjek: 'Spiritualitas & Etika Kehidupan', jenis: 'Non-Fiksi' },
    { id_buku: 22, id_kategori: 3, id_penerbit: 4, isbn: '978-979-433-821-0', judul: 'Tenggelamnya Kapal Van Der Wijck', tahun_terbit: 2014, edisi: 'Edisi Klasik', bahasa: 'Indonesia', subjek: 'Adat & Sastra Klasik', jenis: 'Fiksi' },
    { id_buku: 23, id_kategori: 6, id_penerbit: 5, isbn: '978-623-241-552-1', judul: 'Hidup Sehat di Usia Emas: Panduan Lansia Aktif', tahun_terbit: 2021, edisi: 'Edisi 1', bahasa: 'Indonesia', subjek: 'Kesehatan Lansia & Gizi', jenis: 'Panduan' },
    { id_buku: 24, id_kategori: 6, id_penerbit: 1, isbn: '978-602-06-5890-2', judul: 'Panduan Pertolongan Pertama & Hidup Sehat', tahun_terbit: 2022, edisi: 'Cetakan 3', bahasa: 'Indonesia', subjek: 'Kesehatan Masyarakat', jenis: 'Panduan' },
    { id_buku: 25, id_kategori: 5, id_penerbit: 6, isbn: '978-602-298-771-0', judul: 'Matematika Terapan untuk Sains & Teknik', tahun_terbit: 2020, edisi: 'Edisi 3', bahasa: 'Indonesia', subjek: 'Kalkulus & Aljabar Linear', jenis: 'Buku Ajar' },
    { id_buku: 26, id_kategori: 1, id_penerbit: 6, isbn: '978-623-266-314-5', judul: 'Literasi Digital & Keamanan Siber Masyarakat', tahun_terbit: 2023, edisi: 'Edisi 1', bahasa: 'Indonesia', subjek: 'Keamanan Informasi', jenis: 'Non-Fiksi' },
    { id_buku: 27, id_kategori: 8, id_penerbit: 10, isbn: '978-979-1260-88-6', judul: 'Sejarah Pergerakan Nasional Indonesia', tahun_terbit: 2019, edisi: 'Edisi 2', bahasa: 'Indonesia', subjek: 'Sejarah Indonesia', jenis: 'Referensi' },
    { id_buku: 28, id_kategori: 4, id_penerbit: 5, isbn: '978-602-412-901-9', judul: 'Ekonomi Pancasila dan Koperasi Rakyat', tahun_terbit: 2020, edisi: 'Edisi 1', bahasa: 'Indonesia', subjek: 'Ekonomi Kerakyatan', jenis: 'Non-Fiksi' },
    { id_buku: 29, id_kategori: 7, id_penerbit: 3, isbn: '978-602-481-312-3', judul: 'Gadis Kretek', tahun_terbit: 2018, edisi: 'Cetakan 9', bahasa: 'Indonesia', subjek: 'Sastra Sejarah Nusantara', jenis: 'Fiksi' },
    { id_buku: 30, id_kategori: 2, id_penerbit: 3, isbn: '978-602-481-602-5', judul: '21 Lessons for the 21st Century', tahun_terbit: 2019, edisi: 'Terjemahan Indonesia', bahasa: 'Indonesia', subjek: 'Filsafat Kontemporer', jenis: 'Non-Fiksi' },
    { id_buku: 31, id_kategori: 6, id_penerbit: 2, isbn: '978-602-291-889-9', judul: 'Berkebun Hidroponik di Lahan Perkotaan', tahun_terbit: 2021, edisi: 'Edisi Praktis', bahasa: 'Indonesia', subjek: 'Pertanian Urban & Keterampilan', jenis: 'Panduan' },
    { id_buku: 32, id_kategori: 8, id_penerbit: 7, isbn: '978-0-14-119907-8', judul: 'Animal Farm', tahun_terbit: 2012, edisi: 'Penguin Classics', bahasa: 'Inggris', subjek: 'Satire Politik Klasik', jenis: 'Fiksi' },
  ];

  // 8. Buku Pengarang (relasi banyak-ke-banyak; termasuk buku dengan >1 pengarang)
  const buku_pengarang: BukuPengarang[] = [
    { id_buku: 1, id_pengarang: 1 },
    { id_buku: 2, id_pengarang: 2 },
    { id_buku: 3, id_pengarang: 4 },
    { id_buku: 4, id_pengarang: 5 },
    { id_buku: 5, id_pengarang: 6 },
    { id_buku: 6, id_pengarang: 3 },
    { id_buku: 7, id_pengarang: 17 },
    { id_buku: 8, id_pengarang: 11 },
    { id_buku: 9, id_pengarang: 12 },
    { id_buku: 10, id_pengarang: 7 },
    { id_buku: 11, id_pengarang: 8 },
    { id_buku: 12, id_pengarang: 16 },
    { id_buku: 13, id_pengarang: 9 },
    { id_buku: 14, id_pengarang: 10 },
    { id_buku: 15, id_pengarang: 22 },
    { id_buku: 15, id_pengarang: 23 },
    { id_buku: 16, id_pengarang: 13 },
    { id_buku: 17, id_pengarang: 14 },
    { id_buku: 18, id_pengarang: 20 },
    { id_buku: 18, id_pengarang: 21 },
    { id_buku: 19, id_pengarang: 19 },
    { id_buku: 20, id_pengarang: 18 },
    { id_buku: 21, id_pengarang: 24 },
    { id_buku: 22, id_pengarang: 24 },
    { id_buku: 23, id_pengarang: 15 },
    { id_buku: 24, id_pengarang: 15 },
    { id_buku: 25, id_pengarang: 22 },
    { id_buku: 26, id_pengarang: 9 },
    { id_buku: 26, id_pengarang: 10 },
    { id_buku: 27, id_pengarang: 1 },
    { id_buku: 28, id_pengarang: 19 },
    { id_buku: 29, id_pengarang: 4 },
    { id_buku: 30, id_pengarang: 7 },
    { id_buku: 31, id_pengarang: 16 },
    { id_buku: 32, id_pengarang: 11 },
  ];

  // 9. Supplier (4 pemasok)
  const supplier: Supplier[] = [
    { id_supplier: 1, nama_supplier: 'PT Mitra Pustaka Nusantara', alamat: 'Jl. Palmerah Selatan No. 22, Jakarta', no_telp: '021-5481234' },
    { id_supplier: 2, nama_supplier: 'CV Aksara Ilmu Mandiri', alamat: 'Jl. Cihampelas No. 90, Bandung', no_telp: '022-2034412' },
    { id_supplier: 3, nama_supplier: 'Toko Buku Gramedia Korporat', alamat: 'Jl. Matraman Raya No. 46, Jakarta', no_telp: '021-8581763' },
    { id_supplier: 4, nama_supplier: 'PT Global Academic Press', alamat: 'Jl. Sudirman Kav. 52, Jakarta', no_telp: '021-5152290' },
  ];

  // 10. Pengadaan (5 transaksi pengadaan)
  const pengadaan: Pengadaan[] = [
    { id_pengadaan: 1, id_supplier: 1, id_petugas: 3, tgl_beli: shiftMonthISO(5, 10), total_biaya: 2450000 },
    { id_pengadaan: 2, id_supplier: 3, id_petugas: 3, tgl_beli: shiftMonthISO(4, 15), total_biaya: 1980000 },
    { id_pengadaan: 3, id_supplier: 4, id_petugas: 1, tgl_beli: shiftMonthISO(3, 8), total_biaya: 3600000 },
    { id_pengadaan: 4, id_supplier: 2, id_petugas: 2, tgl_beli: shiftMonthISO(2, 20), total_biaya: 1650000 },
    { id_pengadaan: 5, id_supplier: 1, id_petugas: 3, tgl_beli: shiftMonthISO(1, 5), total_biaya: 1420000 },
  ];

  // 11. Inventaris perpustakaan (8 barang sarana)
  const inventaris: Inventaris[] = [
    { id_inventaris: 1, id_lokasi: 1, id_petugas: 1, nama_barang: 'Scanner Barcode Honeywell 1D/2D', kondisi: 'Baik', tgl_beli: shiftMonthISO(5, 4) },
    { id_inventaris: 2, id_lokasi: 1, id_petugas: 2, nama_barang: 'Komputer Katalog OPAC Pengunjung', kondisi: 'Baik', tgl_beli: shiftMonthISO(5, 4) },
    { id_inventaris: 3, id_lokasi: 2, id_petugas: 2, nama_barang: 'Meja Baca Kayu Jati 6 Kursi', kondisi: 'Baik', tgl_beli: shiftMonthISO(4, 12) },
    { id_inventaris: 4, id_lokasi: 4, id_petugas: 1, nama_barang: 'Kaca Pembesar & Lampu Baca Ramah Lansia', kondisi: 'Baik', tgl_beli: shiftMonthISO(3, 19) },
    { id_inventaris: 5, id_lokasi: 5, id_petugas: 3, nama_barang: 'Troli Distribusi Buku 3 Susun', kondisi: 'Baik', tgl_beli: shiftMonthISO(3, 22) },
    { id_inventaris: 6, id_lokasi: 6, id_petugas: 3, nama_barang: 'Printer Termal Kartu Anggota & Struk', kondisi: 'Baik', tgl_beli: shiftMonthISO(2, 11) },
    { id_inventaris: 7, id_lokasi: 8, id_petugas: 4, nama_barang: 'AC Split 2 PK Ruang Baca Timur', kondisi: 'Perlu Servis', tgl_beli: shiftMonthISO(4, 3) },
    { id_inventaris: 8, id_lokasi: 9, id_petugas: 4, nama_barang: 'Rak Besi Arsip 5 Tingkat', kondisi: 'Baik', tgl_beli: shiftMonthISO(1, 14) },
  ];

  // 12. Eksemplar (72 eksemplar tersebar di 32 judul & 3 cabang)
  const eksemplar: Eksemplar[] = [];
  let eksId = 1;
  const lokasiByKategori: Record<number, number[]> = {
    1: [2, 6, 9],
    2: [3, 5, 8],
    3: [3, 5, 8],
    4: [3, 6, 8],
    5: [2, 7, 9],
    6: [4, 7, 8],
    7: [1, 5, 7],
    8: [3, 5, 8],
  };

  for (const b of buku) {
    // Buku id 1..8 punya 3 eksemplar, sisanya 2 eksemplar -> total 8*3 + 24*2 = 72 eksemplar
    const copyCount = b.id_buku <= 8 ? 3 : 2;
    const locs = lokasiByKategori[b.id_kategori] || [1, 5, 8];
    for (let c = 0; c < copyCount; c++) {
      const id = eksId++;
      eksemplar.push({
        id_eksemplar: id,
        id_buku: b.id_buku,
        id_lokasi: locs[c % locs.length],
        id_pengadaan: ((id - 1) % 5) + 1,
        kode_barcode: `PERP-${String(id).padStart(4, '0')}`,
        kondisi: 'baik',
        status: 'tersedia',
        harga_beli: b.bahasa === 'Inggris' ? 285000 : 98000,
      });
    }
  }

  // 13. Jenis Anggota (4 jenis untuk semua kalangan)
  const jenis_anggota: JenisAnggota[] = [
    { id_jenis: 1, nama_jenis: 'Pelajar', maks_pinjam: 3, lama_pinjam_hari: 7, denda_per_hari: 1000 },
    { id_jenis: 2, nama_jenis: 'Mahasiswa', maks_pinjam: 5, lama_pinjam_hari: 14, denda_per_hari: 1500 },
    { id_jenis: 3, nama_jenis: 'Umum', maks_pinjam: 4, lama_pinjam_hari: 14, denda_per_hari: 1500 },
    { id_jenis: 4, nama_jenis: 'Lansia', maks_pinjam: 5, lama_pinjam_hari: 21, denda_per_hari: 500 },
  ];

  // 14. Anggota (20 anggota beragam usia & kalangan)
  const rawAnggota: Array<Omit<Anggota, 'id_anggota' | 'no_anggota'>> = [
    { id_jenis: 3, nama: 'Budi Santoso', nik: '3171041205880001', jenis_kelamin: 'L', alamat: 'Jl. Kebon Sirih No. 14, Jakarta Pusat', email: 'budi.santoso@mail.id', telepon: '081280001001', status_keanggotaan: 'aktif', tgl_berlaku: addDaysISO(today, 320) },
    { id_jenis: 2, nama: 'Nadia Kusuma Putri', nik: '3174015508020004', jenis_kelamin: 'P', alamat: 'Jl. Margonda Raya No. 210, Depok', email: 'nadia.kusuma@mail.id', telepon: '081380001002', status_keanggotaan: 'aktif', tgl_berlaku: addDaysISO(today, 280) },
    { id_jenis: 1, nama: 'Rafi Ramadhan', nik: '3175021409080002', jenis_kelamin: 'L', alamat: 'Jl. Rawamangun Muka No. 7, Jakarta Timur', email: 'rafi.ramadhan@mail.id', telepon: '085680001003', status_keanggotaan: 'aktif', tgl_berlaku: addDaysISO(today, 210) },
    { id_jenis: 4, nama: 'H. Soekarno Hadiwijaya', nik: '3174030104560003', jenis_kelamin: 'L', alamat: 'Jl. Kemang Timur No. 32, Jakarta Selatan', email: 'hadiwijaya@mail.id', telepon: '081180001004', status_keanggotaan: 'aktif', tgl_berlaku: addDaysISO(today, 350) },
    { id_jenis: 3, nama: 'Rina Marlina', nik: '3173064811910007', jenis_kelamin: 'P', alamat: 'Jl. Tanjung Duren Barat No. 9, Jakarta Barat', email: 'rina.marlina@mail.id', telepon: '081280001005', status_keanggotaan: 'aktif', tgl_berlaku: addDaysISO(today, 180) },
    { id_jenis: 2, nama: 'Dimas Aditya Nugroho', nik: '3171022103010005', jenis_kelamin: 'L', alamat: 'Jl. Salemba Tengah No. 19, Jakarta Pusat', email: 'dimas.aditya@mail.id', telepon: '081780001006', status_keanggotaan: 'aktif', tgl_berlaku: addDaysISO(today, 260) },
    { id_jenis: 1, nama: 'Aulia Azzahra', nik: '3174056207090001', jenis_kelamin: 'P', alamat: 'Jl. Fatmawati No. 55, Jakarta Selatan', email: 'aulia.azzahra@mail.id', telepon: '085780001007', status_keanggotaan: 'aktif', tgl_berlaku: addDaysISO(today, 150) },
    { id_jenis: 4, nama: 'Hj. Ratna Sari Dewi', nik: '3171054902580002', jenis_kelamin: 'P', alamat: 'Jl. Menteng Dalam No. 11, Jakarta Selatan', email: 'ratna.dewi@mail.id', telepon: '081680001008', status_keanggotaan: 'aktif', tgl_berlaku: addDaysISO(today, 300) },
    { id_jenis: 3, nama: 'Fajar Hidayat', nik: '3175041010850008', jenis_kelamin: 'L', alamat: 'Jl. Klender Raya No. 88, Jakarta Timur', email: 'fajar.hidayat@mail.id', telepon: '081280001009', status_keanggotaan: 'diblokir', tgl_berlaku: addDaysISO(today, 120) },
    { id_jenis: 2, nama: 'Clarissa Tanuwijaya', nik: '3172015112030006', jenis_kelamin: 'P', alamat: 'Jl. Kelapa Gading Permai No. 15, Jakarta Utara', email: 'clarissa.t@mail.id', telepon: '081980001010', status_keanggotaan: 'aktif', tgl_berlaku: addDaysISO(today, 240) },
    { id_jenis: 3, nama: 'Agus Setiawan', nik: '3175060806900003', jenis_kelamin: 'L', alamat: 'Jl. Cipinang Indah No. 27, Jakarta Timur', email: 'agus.setiawan@mail.id', telepon: '081380001011', status_keanggotaan: 'aktif', tgl_berlaku: addDaysISO(today, 200) },
    { id_jenis: 1, nama: 'Kevin Mahendra', nik: '3174081905070004', jenis_kelamin: 'L', alamat: 'Jl. Gandaria Selatan No. 6, Jakarta Selatan', email: 'kevin.m@mail.id', telepon: '085280001012', status_keanggotaan: 'aktif', tgl_berlaku: addDaysISO(today, 190) },
    { id_jenis: 4, nama: 'Drs. Bambang Sutrisno', nik: '3171030308540001', jenis_kelamin: 'L', alamat: 'Jl. Cikini Raya No. 41, Jakarta Pusat', email: 'bambang.s@mail.id', telepon: '081180001013', status_keanggotaan: 'aktif', tgl_berlaku: addDaysISO(today, 310) },
    { id_jenis: 2, nama: 'Putri Melati Sari', nik: '3173014401040009', jenis_kelamin: 'P', alamat: 'Jl. Tomang Raya No. 72, Jakarta Barat', email: 'putri.melati@mail.id', telepon: '081880001014', status_keanggotaan: 'nonaktif', tgl_berlaku: addDaysISO(today, -15) },
    { id_jenis: 3, nama: 'Yusuf Mansyurudin', nik: '3174072809940002', jenis_kelamin: 'L', alamat: 'Jl. Pasar Minggu No. 30, Jakarta Selatan', email: 'yusuf.m@mail.id', telepon: '081280001015', status_keanggotaan: 'aktif', tgl_berlaku: addDaysISO(today, 290) },
    { id_jenis: 1, nama: 'Salsabila Maharani', nik: '3175016603080005', jenis_kelamin: 'P', alamat: 'Jl. Matraman Dalam No. 18, Jakarta Timur', email: 'salsabila@mail.id', telepon: '085880001016', status_keanggotaan: 'aktif', tgl_berlaku: addDaysISO(today, 175) },
    { id_jenis: 4, nama: 'Sri Wahyuningsih', nik: '3174025812590003', jenis_kelamin: 'P', alamat: 'Jl. Tebet Barat No. 23, Jakarta Selatan', email: 'sri.wahyu@mail.id', telepon: '081580001017', status_keanggotaan: 'aktif', tgl_berlaku: addDaysISO(today, 340) },
    { id_jenis: 2, nama: 'Reza Pahlevi', nik: '3171071504010008', jenis_kelamin: 'L', alamat: 'Jl. Kramat Raya No. 64, Jakarta Pusat', email: 'reza.pahlevi@mail.id', telepon: '081380001018', status_keanggotaan: 'aktif', tgl_berlaku: addDaysISO(today, 225) },
    { id_jenis: 3, nama: 'Maya Puspitasari', nik: '3172056007930001', jenis_kelamin: 'P', alamat: 'Jl. Sunter Agung No. 12, Jakarta Utara', email: 'maya.puspita@mail.id', telepon: '081280001019', status_keanggotaan: 'aktif', tgl_berlaku: addDaysISO(today, 270) },
    { id_jenis: 3, nama: 'Andi Firmansyah', nik: '3175081111890004', jenis_kelamin: 'L', alamat: 'Jl. Pondok Kelapa No. 49, Jakarta Timur', email: 'andi.firman@mail.id', telepon: '081780001020', status_keanggotaan: 'aktif', tgl_berlaku: addDaysISO(today, 250) },
  ];

  const anggota: Anggota[] = rawAnggota.map((a, index) => ({
    id_anggota: index + 1,
    no_anggota: `ANG-2026-${String(index + 1).padStart(3, '0')}`,
    ...a,
  }));

  // 15. Akun Login (termasuk demo: admin/admin123, petugas/petugas123, anggota/anggota123)
  const akun_login: AkunLogin[] = [
    {
      id_akun: 1,
      id_anggota: null,
      id_petugas: 1,
      username: 'admin',
      password_hash: hashPassword('admin123'),
      role: 'admin',
    },
    {
      id_akun: 2,
      id_anggota: null,
      id_petugas: 2,
      username: 'petugas',
      password_hash: hashPassword('petugas123'),
      role: 'petugas',
    },
    {
      id_akun: 3,
      id_anggota: null,
      id_petugas: 3,
      username: 'bagus',
      password_hash: hashPassword('petugas123'),
      role: 'petugas',
    },
    {
      id_akun: 4,
      id_anggota: null,
      id_petugas: 4,
      username: 'dewi',
      password_hash: hashPassword('petugas123'),
      role: 'petugas',
    },
    {
      id_akun: 5,
      id_anggota: 1,
      id_petugas: null,
      username: 'anggota',
      password_hash: hashPassword('anggota123'),
      role: 'anggota',
    },
    {
      id_akun: 6,
      id_anggota: 2,
      id_petugas: null,
      username: 'nadia',
      password_hash: hashPassword('anggota123'),
      role: 'anggota',
    },
    {
      id_akun: 7,
      id_anggota: 4,
      id_petugas: null,
      username: 'hadiwijaya',
      password_hash: hashPassword('anggota123'),
      role: 'anggota',
    },
  ];

  // 16. Peminjaman, Detail Peminjaman, Pengembalian, Denda, Pembayaran
  const peminjaman: Peminjaman[] = [];
  const detail_peminjaman: DetailPeminjaman[] = [];
  const pengembalian: Pengembalian[] = [];
  const denda: Denda[] = [];
  const pembayaran_denda: PembayaranDenda[] = [];

  let pId = 1;
  let dId = 1;
  let kId = 1;
  let dnId = 1;
  let byId = 1;

  // Helper untuk membuat peminjaman historis yang sudah selesai (6 bulan terakhir)
  const addCompletedLoan = (
    id_anggota: number,
    id_petugas: number,
    tgl_pinjam: string,
    lamaHari: number,
    tgl_kembali: string,
    eksemplarIds: number[],
    kondisi: ('baik' | 'rusak' | 'hilang')[] = [],
  ) => {
    const id_peminjaman = pId++;
    const tgl_jatuh_tempo = addDaysISO(tgl_pinjam, lamaHari);
    peminjaman.push({
      id_peminjaman,
      id_anggota,
      id_petugas,
      tgl_pinjam,
      jam_pinjam: '10:15',
      tgl_jatuh_tempo,
      total_buku: eksemplarIds.length,
      status: 'selesai',
    });

    const member = anggota.find((a) => a.id_anggota === id_anggota)!;
    const jenis = jenis_anggota.find((j) => j.id_jenis === member.id_jenis)!;

    eksemplarIds.forEach((id_eksemplar, idx) => {
      const id_detail = dId++;
      detail_peminjaman.push({
        id_detail,
        id_peminjaman,
        id_eksemplar,
        jumlah_perpanjangan: 0,
      });

      const kond = kondisi[idx] ?? 'baik';
      const id_pengembalian = kId++;
      pengembalian.push({
        id_pengembalian,
        id_detail,
        id_petugas,
        tgl_kembali,
        kondisi_kembali: kond,
      });

      // Hitung keterlambatan
      const lateDays = Math.max(
        0,
        Math.round(
          (Date.parse(tgl_kembali) - Date.parse(tgl_jatuh_tempo)) / (1000 * 60 * 60 * 24),
        ),
      );
      if (lateDays > 0) {
        const jumlah = lateDays * jenis.denda_per_hari;
        const id_denda = dnId++;
        const isPaid = id_denda % 2 === 1;
        denda.push({
          id_denda,
          id_pengembalian,
          id_anggota,
          jenis_denda: 'terlambat',
          jumlah,
          status_bayar: isPaid ? 'lunas' : 'sebagian',
        });
        if (isPaid) {
          pembayaran_denda.push({
            id_bayar: byId++,
            id_denda,
            tgl_bayar: tgl_kembali,
            jumlah_bayar: jumlah,
            metode: 'qris',
          });
        } else {
          pembayaran_denda.push({
            id_bayar: byId++,
            id_denda,
            tgl_bayar: tgl_kembali,
            jumlah_bayar: Math.floor(jumlah / 2),
            metode: 'tunai',
          });
        }
      }

      if (kond === 'rusak') {
        const eks = eksemplar.find((e) => e.id_eksemplar === id_eksemplar);
        if (eks) {
          eks.kondisi = 'rusak_berat';
          eks.status = 'rusak';
        }
        denda.push({
          id_denda: dnId++,
          id_pengembalian,
          id_anggota,
          jenis_denda: 'rusak',
          jumlah: 35000,
          status_bayar: 'belum_bayar',
        });
      }
    });
  };

  // Data historis 5..1 bulan lalu untuk grafik 6 bulan dan buku terpopuler
  addCompletedLoan(2, 2, shiftMonthISO(5, 6), 14, shiftMonthISO(5, 18), [1, 4]);
  addCompletedLoan(3, 2, shiftMonthISO(5, 14), 7, shiftMonthISO(5, 20), [7, 25]);
  addCompletedLoan(4, 3, shiftMonthISO(4, 5), 21, shiftMonthISO(4, 22), [2, 50]);
  addCompletedLoan(5, 2, shiftMonthISO(4, 12), 14, shiftMonthISO(4, 29), [10, 29]); // 3 hari terlambat -> denda lunas
  addCompletedLoan(6, 3, shiftMonthISO(3, 4), 14, shiftMonthISO(3, 15), [13, 33, 35]);
  addCompletedLoan(10, 2, shiftMonthISO(3, 11), 14, shiftMonthISO(3, 28), [11, 31]); // 3 hari terlambat -> denda sebagian
  addCompletedLoan(11, 4, shiftMonthISO(2, 3), 14, shiftMonthISO(2, 16), [19, 43]);
  addCompletedLoan(12, 3, shiftMonthISO(2, 9), 7, shiftMonthISO(2, 18), [16, 41]); // 2 hari terlambat
  addCompletedLoan(1, 2, shiftMonthISO(2, 20), 14, shiftMonthISO(1, 2), [3, 28]);
  addCompletedLoan(7, 4, shiftMonthISO(1, 4), 7, shiftMonthISO(1, 10), [8, 22]);
  addCompletedLoan(15, 2, shiftMonthISO(1, 11), 14, shiftMonthISO(1, 23), [5, 30, 47]);
  addCompletedLoan(17, 3, shiftMonthISO(1, 16), 21, shiftMonthISO(0, 5), [49, 53]);
  addCompletedLoan(9, 2, shiftMonthISO(1, 8), 14, shiftMonthISO(1, 25), [62], ['rusak']); // rusak + terlambat belum lunas

  // Peminjaman aktif bulan ini:
  // A. Peminjaman aktif milik demo "anggota" (id_anggota: 1, Budi Santoso): 2 buku aktif (1 buku jatuh tempo besok -> pemicu pengingat!)
  const pDemo = pId++;
  peminjaman.push({
    id_peminjaman: pDemo,
    id_anggota: 1,
    id_petugas: 2,
    tgl_pinjam: addDaysISO(today, -13),
    jam_pinjam: '09:30',
    tgl_jatuh_tempo: addDaysISO(today, 1), // besok -> pengingat H-2 otomatis!
    total_buku: 2,
    status: 'dipinjam',
  });
  [1, 29].forEach((idEks) => {
    detail_peminjaman.push({
      id_detail: dId++,
      id_peminjaman: pDemo,
      id_eksemplar: idEks,
      jumlah_perpanjangan: 0,
    });
    const eks = eksemplar.find((e) => e.id_eksemplar === idEks)!;
    eks.status = 'dipinjam';
  });

  // B. Peminjaman jatuh tempo HARI INI (untuk daftar jatuh tempo hari ini di dashboard)
  const pDueToday = pId++;
  peminjaman.push({
    id_peminjaman: pDueToday,
    id_anggota: 2,
    id_petugas: 2,
    tgl_pinjam: addDaysISO(today, -14),
    jam_pinjam: '11:20',
    tgl_jatuh_tempo: today,
    total_buku: 2,
    status: 'dipinjam',
  });
  [4, 33].forEach((idEks) => {
    detail_peminjaman.push({
      id_detail: dId++,
      id_peminjaman: pDueToday,
      id_eksemplar: idEks,
      jumlah_perpanjangan: 1,
    });
    eksemplar.find((e) => e.id_eksemplar === idEks)!.status = 'dipinjam';
  });

  // C. Peminjaman TERLAMBAT aktif (lewat jatuh tempo)
  const pOverdue1 = pId++;
  peminjaman.push({
    id_peminjaman: pOverdue1,
    id_anggota: 6,
    id_petugas: 3,
    tgl_pinjam: addDaysISO(today, -18),
    jam_pinjam: '14:05',
    tgl_jatuh_tempo: addDaysISO(today, -4),
    total_buku: 2,
    status: 'terlambat',
  });
  [7, 35].forEach((idEks) => {
    detail_peminjaman.push({
      id_detail: dId++,
      id_peminjaman: pOverdue1,
      id_eksemplar: idEks,
      jumlah_perpanjangan: 0,
    });
    eksemplar.find((e) => e.id_eksemplar === idEks)!.status = 'dipinjam';
  });

  const pOverdue2 = pId++;
  peminjaman.push({
    id_peminjaman: pOverdue2,
    id_anggota: 3,
    id_petugas: 4,
    tgl_pinjam: addDaysISO(today, -10),
    jam_pinjam: '15:40',
    tgl_jatuh_tempo: addDaysISO(today, -3),
    total_buku: 1,
    status: 'terlambat',
  });
  detail_peminjaman.push({
    id_detail: dId++,
    id_peminjaman: pOverdue2,
    id_eksemplar: 19,
    jumlah_perpanjangan: 0,
  });
  eksemplar.find((e) => e.id_eksemplar === 19)!.status = 'dipinjam';

  // D. Peminjaman aktif untuk buku id 10 ("Sapiens", hanya punya 2 eksemplar: id 27 & 28) -> kedua eksemplarnya dipinjam agar bisa direservasi!
  const pFullBooked1 = pId++;
  peminjaman.push({
    id_peminjaman: pFullBooked1,
    id_anggota: 5,
    id_petugas: 2,
    tgl_pinjam: addDaysISO(today, -5),
    jam_pinjam: '10:00',
    tgl_jatuh_tempo: addDaysISO(today, 9),
    total_buku: 2,
    status: 'dipinjam',
  });
  [27, 28].forEach((idEks) => {
    detail_peminjaman.push({
      id_detail: dId++,
      id_peminjaman: pFullBooked1,
      id_eksemplar: idEks,
      jumlah_perpanjangan: 0,
    });
    eksemplar.find((e) => e.id_eksemplar === idEks)!.status = 'dipinjam';
  });

  // E. Buku id 11 ("Atomic Habits", eksemplar 29 & 30): 29 dipinjam oleh Budi (demo), 30 juga dipinjam oleh Clarissa
  const pFullBooked2 = pId++;
  peminjaman.push({
    id_peminjaman: pFullBooked2,
    id_anggota: 10,
    id_petugas: 3,
    tgl_pinjam: addDaysISO(today, -4),
    jam_pinjam: '13:10',
    tgl_jatuh_tempo: addDaysISO(today, 10),
    total_buku: 2,
    status: 'dipinjam',
  });
  [30, 31].forEach((idEks) => {
    detail_peminjaman.push({
      id_detail: dId++,
      id_peminjaman: pFullBooked2,
      id_eksemplar: idEks,
      jumlah_perpanjangan: 0,
    });
    eksemplar.find((e) => e.id_eksemplar === idEks)!.status = 'dipinjam';
  });

  // F. Buku id 12 ("Filosofi Teras", eksemplar 31 & 32): 31 dipinjam Clarissa, 32 dipesan oleh anggota id 4 (H. Soekarno) -> status 'dipesan'
  eksemplar.find((e) => e.id_eksemplar === 32)!.status = 'dipesan';

  // 17. Reservasi (beberapa antrean & 1 tersedia untuk diambil)
  const reservasi: Reservasi[] = [
    {
      id_reservasi: 1,
      id_anggota: 1, // Budi (demo anggota) menunggu Sapiens
      id_buku: 10,
      tgl_reservasi: addDaysISO(today, -2),
      tgl_kadaluarsa: null,
      status: 'menunggu',
    },
    {
      id_reservasi: 2,
      id_anggota: 4, // H. Soekarno reservasi Filosofi Teras -> sudah tersedia!
      id_buku: 12,
      tgl_reservasi: addDaysISO(today, -3),
      tgl_kadaluarsa: addDaysISO(today, 2),
      status: 'tersedia',
    },
    {
      id_reservasi: 3,
      id_anggota: 15,
      id_buku: 10,
      tgl_reservasi: addDaysISO(today, -1),
      tgl_kadaluarsa: null,
      status: 'menunggu',
    },
    {
      id_reservasi: 4,
      id_anggota: 8,
      id_buku: 11,
      tgl_reservasi: today,
      tgl_kadaluarsa: null,
      status: 'menunggu',
    },
  ];

  // Denda belum lunas untuk Budi? Jangan, agar akun demo "anggota" tetap bisa simulasi pinjam/perpanjang/reservasi!
  // Namun kita beri contoh denda lunas untuk Budi dan denda belum lunas untuk anggota lain (id 10, 12, 9).
  // Cek denda id 2 & 3 (anggota 10 sebagian, anggota 12 sebagian)

  const notifikasi: Notifikasi[] = [
    {
      id_notifikasi: 1,
      id_anggota: 4,
      jenis: 'reservasi_tersedia',
      pesan: 'Buku "Filosofi Teras" yang Anda reservasi sudah tersedia dan dapat diambil hingga ' + addDaysISO(today, 2) + '.',
      status_baca: 'belum_dibaca',
      tgl_kirim: `${today}T08:00:00`,
    },
  ];

  const rekap_peminjaman: RekapPeminjaman[] = [];

  return {
    cabang,
    lokasi_rak,
    petugas,
    kategori,
    penerbit,
    pengarang,
    buku,
    buku_pengarang,
    eksemplar,
    supplier,
    pengadaan,
    inventaris,
    jenis_anggota,
    anggota,
    akun_login,
    peminjaman,
    detail_peminjaman,
    pengembalian,
    denda,
    pembayaran_denda,
    reservasi,
    notifikasi,
    rekap_peminjaman,
  };
}
