// Definisi tipe data sesuai 2 diagram ERD Sistem Informasi Perpustakaan Umum

export type UserRole = 'admin' | 'petugas' | 'anggota';
export type JenisKelamin = 'L' | 'P';
export type StatusKeanggotaan = 'aktif' | 'nonaktif' | 'diblokir';
export type KondisiEksemplar = 'baik' | 'rusak_ringan' | 'rusak_berat' | 'hilang';
export type StatusEksemplar = 'tersedia' | 'dipinjam' | 'dipesan' | 'rusak' | 'hilang';
export type StatusPeminjaman = 'dipinjam' | 'terlambat' | 'selesai';
export type KondisiKembali = 'baik' | 'rusak' | 'hilang';
export type JenisDenda = 'terlambat' | 'rusak' | 'hilang';
export type StatusBayarDenda = 'belum_bayar' | 'sebagian' | 'lunas';
export type MetodePembayaran = 'tunai' | 'qris' | 'transfer';
export type StatusReservasi = 'menunggu' | 'tersedia' | 'diambil' | 'dibatalkan' | 'kadaluarsa';
export type JenisNotifikasi =
  | 'pengingat_jatuh_tempo'
  | 'keterlambatan'
  | 'reservasi_tersedia'
  | 'denda_baru';

export interface Cabang {
  id_cabang: number;
  nama_cabang: string;
  alamat: string;
  telepon: string;
}

export interface LokasiRak {
  id_lokasi: number;
  id_cabang: number;
  kode_rak: string;
  lantai: string;
}

export interface Petugas {
  id_petugas: number;
  id_cabang: number;
  nama_petugas: string;
  jenis_kelamin: JenisKelamin;
  jabatan: string;
}

export interface Kategori {
  id_kategori: number;
  nama_kategori: string;
  kode_ddc: string;
}

export interface Penerbit {
  id_penerbit: number;
  nama_penerbit: string;
  kota: string;
}

export interface Pengarang {
  id_pengarang: number;
  nama_pengarang: string;
}

export interface Buku {
  id_buku: number;
  id_kategori: number;
  id_penerbit: number;
  isbn: string;
  judul: string;
  tahun_terbit: number;
  edisi: string;
  bahasa: string;
  subjek: string;
  jenis: string;
}

export interface BukuPengarang {
  id_buku: number;
  id_pengarang: number;
}

export interface Eksemplar {
  id_eksemplar: number;
  id_buku: number;
  id_lokasi: number;
  id_pengadaan: number;
  kode_barcode: string;
  kondisi: KondisiEksemplar;
  status: StatusEksemplar;
  harga_beli: number;
}

export interface Supplier {
  id_supplier: number;
  nama_supplier: string;
  alamat: string;
  no_telp: string;
}

export interface Pengadaan {
  id_pengadaan: number;
  id_supplier: number;
  id_petugas: number;
  tgl_beli: string;
  total_biaya: number;
}

export interface Inventaris {
  id_inventaris: number;
  id_lokasi: number;
  id_petugas: number;
  nama_barang: string;
  kondisi: string;
  tgl_beli: string;
}

export interface JenisAnggota {
  id_jenis: number;
  nama_jenis: string;
  maks_pinjam: number;
  lama_pinjam_hari: number;
  denda_per_hari: number;
}

export interface Anggota {
  id_anggota: number;
  id_jenis: number;
  no_anggota: string;
  nama: string;
  nik: string;
  jenis_kelamin: JenisKelamin;
  alamat: string;
  email: string;
  telepon: string;
  status_keanggotaan: StatusKeanggotaan;
  tgl_berlaku: string;
}

export interface AkunLogin {
  id_akun: number;
  id_anggota: number | null;
  id_petugas: number | null;
  username: string;
  password_hash: string;
  role: UserRole;
}

export interface Peminjaman {
  id_peminjaman: number;
  id_anggota: number;
  id_petugas: number;
  tgl_pinjam: string;
  jam_pinjam: string;
  tgl_jatuh_tempo: string;
  total_buku: number;
  status: StatusPeminjaman;
}

export interface DetailPeminjaman {
  id_detail: number;
  id_peminjaman: number;
  id_eksemplar: number;
  jumlah_perpanjangan: number;
}

export interface Pengembalian {
  id_pengembalian: number;
  id_detail: number;
  id_petugas: number;
  tgl_kembali: string;
  kondisi_kembali: KondisiKembali;
}

export interface Denda {
  id_denda: number;
  id_pengembalian: number;
  id_anggota: number;
  jenis_denda: JenisDenda;
  jumlah: number;
  status_bayar: StatusBayarDenda;
}

export interface PembayaranDenda {
  id_bayar: number;
  id_denda: number;
  tgl_bayar: string;
  jumlah_bayar: number;
  metode: MetodePembayaran;
}

export interface Reservasi {
  id_reservasi: number;
  id_anggota: number;
  id_buku: number;
  tgl_reservasi: string;
  tgl_kadaluarsa: string | null;
  status: StatusReservasi;
}

export interface Notifikasi {
  id_notifikasi: number;
  id_anggota: number;
  jenis: JenisNotifikasi;
  pesan: string;
  status_baca: 'belum_dibaca' | 'dibaca';
  tgl_kirim: string;
}

export interface RekapPeminjaman {
  id_rekap: number;
  id_petugas: number;
  periode: string;
  total_pinjam: number;
  total_kembali: number;
  total_denda: number;
}

export interface LibraryDatabase {
  cabang: Cabang[];
  lokasi_rak: LokasiRak[];
  petugas: Petugas[];
  kategori: Kategori[];
  penerbit: Penerbit[];
  pengarang: Pengarang[];
  buku: Buku[];
  buku_pengarang: BukuPengarang[];
  eksemplar: Eksemplar[];
  supplier: Supplier[];
  pengadaan: Pengadaan[];
  inventaris: Inventaris[];
  jenis_anggota: JenisAnggota[];
  anggota: Anggota[];
  akun_login: AkunLogin[];
  peminjaman: Peminjaman[];
  detail_peminjaman: DetailPeminjaman[];
  pengembalian: Pengembalian[];
  denda: Denda[];
  pembayaran_denda: PembayaranDenda[];
  reservasi: Reservasi[];
  notifikasi: Notifikasi[];
  rekap_peminjaman: RekapPeminjaman[];
}
