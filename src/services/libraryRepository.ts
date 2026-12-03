import { createSeedDatabase } from '../data/seedData';
import {
  AkunLogin,
  Anggota,
  Buku,
  Cabang,
  Denda,
  Eksemplar,
  Inventaris,
  JenisAnggota,
  Kategori,
  KondisiEksemplar,
  KondisiKembali,
  LibraryDatabase,
  LokasiRak,
  MetodePembayaran,
  Notifikasi,
  Peminjaman,
  Penerbit,
  Pengarang,
  Petugas,
  RekapPeminjaman,
  Reservasi,
  StatusEksemplar,
  StatusKeanggotaan,
  Supplier,
  UserRole,
} from '../types/erd';
import {
  addDaysISO,
  diffDays,
  formatRupiah,
  formatTanggal,
  hashPassword,
  nowDateTimeISO,
  nowTimeHHMM,
  todayISO,
} from '../utils/format';

const STORAGE_KEY = 'perpustakaan_umum_db_v1';

export interface ActionResult<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface SessionUser {
  id_akun: number;
  username: string;
  role: UserRole;
  id_petugas: number | null;
  id_anggota: number | null;
  nama: string;
}

function nextId<T>(items: T[], selector: (item: T) => number): number {
  return items.reduce((max, item) => Math.max(max, selector(item)), 0) + 1;
}

class LibraryRepository {
  private db: LibraryDatabase;

  constructor() {
    this.db = this.load();
    this.syncAutomaticRules();
  }

  private load(): LibraryDatabase {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as LibraryDatabase;
        if (parsed && Array.isArray(parsed.buku) && Array.isArray(parsed.anggota)) {
          return parsed;
        }
      }
    } catch {
      // Fallback ke seed data apabila localStorage rusak
    }
    const seed = createSeedDatabase();
    this.saveRaw(seed);
    return seed;
  }

  private saveRaw(data: LibraryDatabase): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Abaikan error kuota penyimpanan
    }
  }

  private commit(): void {
    this.syncAutomaticRules();
    this.saveRaw(this.db);
  }

  public getSnapshot(): LibraryDatabase {
    return structuredClone(this.db);
  }

  public resetToSeed(): LibraryDatabase {
    this.db = createSeedDatabase();
    this.commit();
    return this.getSnapshot();
  }

  // ==================== ATURAN BISNIS 9: OTOMASI NOTIFIKASI & KETERLAMBATAN ====================
  public syncAutomaticRules(): void {
    const today = todayISO();
    const nowDT = nowDateTimeISO();

    // 1. Cek peminjaman aktif untuk status terlambat dan pengingat H-2
    for (const loan of this.db.peminjaman) {
      if (loan.status === 'selesai') continue;

      const details = this.db.detail_peminjaman.filter((d) => d.id_peminjaman === loan.id_peminjaman);
      const unreturnedCount = details.filter(
        (d) => !this.db.pengembalian.some((r) => r.id_detail === d.id_detail),
      ).length;

      if (unreturnedCount === 0 && details.length > 0) {
        loan.status = 'selesai';
        continue;
      }

      const daysUntilDue = diffDays(loan.tgl_jatuh_tempo, today);
      const member = this.db.anggota.find((a) => a.id_anggota === loan.id_anggota);
      if (!member) continue;

      // Aturan Bisnis 9b: Pemberitahuan keterlambatan
      if (daysUntilDue < 0) {
        loan.status = 'terlambat';
        const marker = `[Peminjaman #${loan.id_peminjaman}]`;
        const alreadySentToday = this.db.notifikasi.some(
          (n) =>
            n.id_anggota === loan.id_anggota &&
            n.jenis === 'keterlambatan' &&
            n.pesan.includes(marker) &&
            n.tgl_kirim.slice(0, 10) === today,
        );
        if (!alreadySentToday) {
          this.db.notifikasi.push({
            id_notifikasi: nextId(this.db.notifikasi, (n) => n.id_notifikasi),
            id_anggota: loan.id_anggota,
            jenis: 'keterlambatan',
            pesan: `${marker} Peminjaman ${unreturnedCount} buku telah terlambat ${Math.abs(daysUntilDue)} hari (jatuh tempo ${formatTanggal(loan.tgl_jatuh_tempo)}). Segera kembalikan untuk menghindari tambahan denda.`,
            status_baca: 'belum_dibaca',
            tgl_kirim: nowDT,
          });
        }
      } else if (daysUntilDue >= 0 && daysUntilDue <= 2) {
        // Aturan Bisnis 9a: Pengingat 2 hari sebelum jatuh tempo
        const marker = `[Pengingat #${loan.id_peminjaman}]`;
        const alreadyReminded = this.db.notifikasi.some(
          (n) =>
            n.id_anggota === loan.id_anggota &&
            n.jenis === 'pengingat_jatuh_tempo' &&
            n.pesan.includes(marker),
        );
        if (!alreadyReminded) {
          const waktuText =
            daysUntilDue === 0
              ? 'hari ini'
              : daysUntilDue === 1
                ? 'besok'
                : `${daysUntilDue} hari lagi`;
          this.db.notifikasi.push({
            id_notifikasi: nextId(this.db.notifikasi, (n) => n.id_notifikasi),
            id_anggota: loan.id_anggota,
            jenis: 'pengingat_jatuh_tempo',
            pesan: `${marker} Pengingat: ${unreturnedCount} buku pinjaman Anda jatuh tempo ${waktuText} (${formatTanggal(loan.tgl_jatuh_tempo)}).`,
            status_baca: 'belum_dibaca',
            tgl_kirim: nowDT,
          });
        }
      }
    }

    // 2. Cek reservasi kadaluarsa (Aturan Bisnis 8: kadaluarsa 3 hari setelah tersedia)
    for (const resv of this.db.reservasi) {
      if (resv.status === 'tersedia' && resv.tgl_kadaluarsa && resv.tgl_kadaluarsa < today) {
        resv.status = 'kadaluarsa';
        // Alihkan eksemplar 'dipesan' ke antrean berikutnya jika ada
        const heldCopy = this.db.eksemplar.find(
          (e) => e.id_buku === resv.id_buku && e.status === 'dipesan',
        );
        if (heldCopy) {
          const nextQueue = this.db.reservasi
            .filter((r) => r.id_buku === resv.id_buku && r.status === 'menunggu')
            .sort((a, b) =>
              a.tgl_reservasi === b.tgl_reservasi
                ? a.id_reservasi - b.id_reservasi
                : a.tgl_reservasi.localeCompare(b.tgl_reservasi),
            )[0];
          if (nextQueue) {
            nextQueue.status = 'tersedia';
            nextQueue.tgl_kadaluarsa = addDaysISO(today, 3);
            const book = this.db.buku.find((b) => b.id_buku === resv.id_buku);
            this.db.notifikasi.push({
              id_notifikasi: nextId(this.db.notifikasi, (n) => n.id_notifikasi),
              id_anggota: nextQueue.id_anggota,
              jenis: 'reservasi_tersedia',
              pesan: `Buku "${book?.judul ?? 'Koleksi'}" yang Anda reservasi kini tersedia. Ambil sebelum ${formatTanggal(nextQueue.tgl_kadaluarsa)}.`,
              status_baca: 'belum_dibaca',
              tgl_kirim: nowDT,
            });
          } else {
            heldCopy.status = 'tersedia';
          }
        }
      }
    }
  }

  // ==================== AUTENTIKASI ====================
  public login(username: string, password: string): ActionResult<SessionUser> {
    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      return { ok: false, error: 'Username dan password wajib diisi.' };
    }
    const hashed = hashPassword(password);
    const akun = this.db.akun_login.find(
      (a) => a.username.toLowerCase() === cleanUser.toLowerCase() && a.password_hash === hashed,
    );
    if (!akun) {
      return { ok: false, error: 'Username atau password tidak sesuai.' };
    }

    let nama = akun.username;
    if (akun.id_petugas) {
      const p = this.db.petugas.find((x) => x.id_petugas === akun.id_petugas);
      if (p) nama = p.nama_petugas;
    } else if (akun.id_anggota) {
      const m = this.db.anggota.find((x) => x.id_anggota === akun.id_anggota);
      if (m) nama = m.nama;
    }

    return {
      ok: true,
      data: {
        id_akun: akun.id_akun,
        username: akun.username,
        role: akun.role,
        id_petugas: akun.id_petugas,
        id_anggota: akun.id_anggota,
        nama,
      },
    };
  }

  // ==================== HELPER KALKULASI ====================
  public getTotalDibayarDenda(id_denda: number): number {
    return this.db.pembayaran_denda
      .filter((p) => p.id_denda === id_denda)
      .reduce((sum, p) => sum + p.jumlah_bayar, 0);
  }

  public getSisaDendaAnggota(id_anggota: number): number {
    return this.db.denda
      .filter((d) => d.id_anggota === id_anggota && d.status_bayar !== 'lunas')
      .reduce((sum, d) => sum + Math.max(0, d.jumlah - this.getTotalDibayarDenda(d.id_denda)), 0);
  }

  public getActiveBorrowedCount(id_anggota: number): number {
    const memberLoans = this.db.peminjaman.filter(
      (p) => p.id_anggota === id_anggota && p.status !== 'selesai',
    );
    let count = 0;
    for (const loan of memberLoans) {
      const details = this.db.detail_peminjaman.filter((d) => d.id_peminjaman === loan.id_peminjaman);
      for (const det of details) {
        const returned = this.db.pengembalian.some((r) => r.id_detail === det.id_detail);
        if (!returned) count++;
      }
    }
    return count;
  }

  // ==================== ATURAN BISNIS 1-4: PEMINJAMAN ====================
  public buatPeminjaman(
    id_anggota: number,
    id_petugas: number,
    barcodes: string[],
  ): ActionResult<Peminjaman> {
    const today = todayISO();
    const member = this.db.anggota.find((a) => a.id_anggota === id_anggota);
    if (!member) {
      return { ok: false, error: 'Data anggota tidak ditemukan.' };
    }

    // Aturan Bisnis 2: Validasi status aktif, masa berlaku, denda belum lunas
    if (member.status_keanggotaan !== 'aktif') {
      return {
        ok: false,
        error: `Anggota "${member.nama}" berstatus ${member.status_keanggotaan}. Hanya anggota berstatus aktif yang dapat meminjam.`,
      };
    }
    if (member.tgl_berlaku < today) {
      return {
        ok: false,
        error: `Masa berlaku kartu anggota "${member.nama}" telah berakhir pada ${formatTanggal(member.tgl_berlaku)}. Silakan perpanjang keanggotaan terlebih dahulu.`,
      };
    }
    const unpaidTotal = this.getSisaDendaAnggota(id_anggota);
    if (unpaidTotal > 0) {
      return {
        ok: false,
        error: `Anggota masih memiliki tunggakan denda belum lunas sebesar ${formatRupiah(unpaidTotal)}. Lunasi denda terlebih dahulu sebelum meminjam.`,
      };
    }

    // Aturan Bisnis 1: Batas pinjam & lama pinjam mengikuti jenis_anggota
    const jenis = this.db.jenis_anggota.find((j) => j.id_jenis === member.id_jenis);
    if (!jenis) {
      return { ok: false, error: 'Konfigurasi jenis anggota tidak ditemukan.' };
    }

    const cleanBarcodes = Array.from(new Set(barcodes.map((b) => b.trim().toUpperCase()).filter(Boolean)));
    if (cleanBarcodes.length === 0) {
      return { ok: false, error: 'Tambahkan minimal 1 barcode eksemplar buku.' };
    }

    const activeCount = this.getActiveBorrowedCount(id_anggota);
    if (activeCount + cleanBarcodes.length > jenis.maks_pinjam) {
      return {
        ok: false,
        error: `Melebihi batas maksimal pinjam (${jenis.nama_jenis}: maks ${jenis.maks_pinjam} buku). Saat ini sedang meminjam ${activeCount} buku.`,
      };
    }

    // Aturan Bisnis 3: Validasi setiap eksemplar berdasarkan barcode
    const targetCopies: { copy: Eksemplar; fulfilledReservationId?: number }[] = [];
    for (const code of cleanBarcodes) {
      const copy = this.db.eksemplar.find((e) => e.kode_barcode.toUpperCase() === code);
      if (!copy) {
        return { ok: false, error: `Barcode "${code}" tidak ditemukan dalam data eksemplar.` };
      }
      if (copy.status === 'tersedia') {
        targetCopies.push({ copy });
      } else if (copy.status === 'dipesan') {
        const resv = this.db.reservasi.find(
          (r) => r.id_buku === copy.id_buku && r.id_anggota === id_anggota && r.status === 'tersedia',
        );
        if (!resv) {
          return {
            ok: false,
            error: `Eksemplar ${code} sedang ditahan (dipesan) untuk anggota lain yang melakukan reservasi.`,
          };
        }
        targetCopies.push({ copy, fulfilledReservationId: resv.id_reservasi });
      } else {
        return {
          ok: false,
          error: `Eksemplar ${code} tidak dapat dipinjam karena berstatus "${copy.status}".`,
        };
      }
    }

    // Aturan Bisnis 4: Simpan 1 transaksi peminjaman + banyak detail_peminjaman
    const id_peminjaman = nextId(this.db.peminjaman, (p) => p.id_peminjaman);
    const tgl_jatuh_tempo = addDaysISO(today, jenis.lama_pinjam_hari);
    const newLoan: Peminjaman = {
      id_peminjaman,
      id_anggota,
      id_petugas,
      tgl_pinjam: today,
      jam_pinjam: nowTimeHHMM(),
      tgl_jatuh_tempo,
      total_buku: targetCopies.length,
      status: 'dipinjam',
    };
    this.db.peminjaman.push(newLoan);

    for (const item of targetCopies) {
      this.db.detail_peminjaman.push({
        id_detail: nextId(this.db.detail_peminjaman, (d) => d.id_detail),
        id_peminjaman,
        id_eksemplar: item.copy.id_eksemplar,
        jumlah_perpanjangan: 0,
      });
      item.copy.status = 'dipinjam';

      if (item.fulfilledReservationId) {
        const resv = this.db.reservasi.find((r) => r.id_reservasi === item.fulfilledReservationId);
        if (resv) resv.status = 'diambil';
      }
    }

    this.commit();
    return { ok: true, data: newLoan };
  }

  // ==================== ATURAN BISNIS 5: PERPANJANGAN ====================
  public perpanjangDetail(id_detail: number): ActionResult<Peminjaman> {
    const today = todayISO();
    const detail = this.db.detail_peminjaman.find((d) => d.id_detail === id_detail);
    if (!detail) return { ok: false, error: 'Detail peminjaman tidak ditemukan.' };

    const alreadyReturned = this.db.pengembalian.some((r) => r.id_detail === id_detail);
    if (alreadyReturned) return { ok: false, error: 'Buku ini sudah dikembalikan.' };

    const loan = this.db.peminjaman.find((p) => p.id_peminjaman === detail.id_peminjaman);
    if (!loan) return { ok: false, error: 'Transaksi peminjaman tidak ditemukan.' };

    const member = this.db.anggota.find((a) => a.id_anggota === loan.id_anggota);
    if (!member) return { ok: false, error: 'Anggota tidak ditemukan.' };
    if (member.status_keanggotaan !== 'aktif') {
      return { ok: false, error: 'Perpanjangan ditolak karena status keanggotaan tidak aktif.' };
    }
    if (this.getSisaDendaAnggota(member.id_anggota) > 0) {
      return { ok: false, error: 'Perpanjangan ditolak karena anggota memiliki denda belum lunas.' };
    }

    // Aturan Bisnis 5a: Maksimal 2 kali per buku
    if (detail.jumlah_perpanjangan >= 2) {
      return { ok: false, error: 'Batas perpanjangan maksimal (2 kali) untuk buku ini sudah tercapai.' };
    }

    // Aturan Bisnis 5b: Tidak boleh jika buku sedang direservasi orang lain
    const copy = this.db.eksemplar.find((e) => e.id_eksemplar === detail.id_eksemplar);
    if (!copy) return { ok: false, error: 'Eksemplar tidak ditemukan.' };

    const reservedByOther = this.db.reservasi.some(
      (r) =>
        r.id_buku === copy.id_buku &&
        r.id_anggota !== loan.id_anggota &&
        (r.status === 'menunggu' || r.status === 'tersedia'),
    );
    if (reservedByOther) {
      return {
        ok: false,
        error: 'Perpanjangan tidak diizinkan karena judul buku ini sedang direservasi oleh anggota lain.',
      };
    }

    const jenis = this.db.jenis_anggota.find((j) => j.id_jenis === member.id_jenis);
    const addDays = jenis?.lama_pinjam_hari ?? 7;

    detail.jumlah_perpanjangan += 1;
    const baseDate = loan.tgl_jatuh_tempo < today ? today : loan.tgl_jatuh_tempo;
    loan.tgl_jatuh_tempo = addDaysISO(baseDate, addDays);
    if (loan.tgl_jatuh_tempo >= today) {
      loan.status = 'dipinjam';
    }

    this.commit();
    return { ok: true, data: loan };
  }

  // ==================== ATURAN BISNIS 6 & 8: PENGEMBALIAN + DENDA + ANTREAN RESERVASI ====================
  public kembalikanDetail(params: {
    id_detail: number;
    id_petugas: number;
    kondisi_kembali: KondisiKembali;
    denda_kerusakan_atau_hilang?: number;
    tgl_kembali?: string;
  }): ActionResult<{ dendaTerbuat: Denda[]; reservasiTerpenuhi?: Reservasi }> {
    const tglKembali = params.tgl_kembali ?? todayISO();
    const detail = this.db.detail_peminjaman.find((d) => d.id_detail === params.id_detail);
    if (!detail) return { ok: false, error: 'Detail peminjaman tidak ditemukan.' };

    if (this.db.pengembalian.some((r) => r.id_detail === detail.id_detail)) {
      return { ok: false, error: 'Eksemplar pada transaksi ini sudah dikembalikan sebelumnya.' };
    }

    const loan = this.db.peminjaman.find((p) => p.id_peminjaman === detail.id_peminjaman);
    const copy = this.db.eksemplar.find((e) => e.id_eksemplar === detail.id_eksemplar);
    if (!loan || !copy) return { ok: false, error: 'Data peminjaman atau eksemplar tidak valid.' };

    const member = this.db.anggota.find((a) => a.id_anggota === loan.id_anggota);
    const jenis = member ? this.db.jenis_anggota.find((j) => j.id_jenis === member.id_jenis) : undefined;
    const book = this.db.buku.find((b) => b.id_buku === copy.id_buku);

    if (
      (params.kondisi_kembali === 'rusak' || params.kondisi_kembali === 'hilang') &&
      (!params.denda_kerusakan_atau_hilang || params.denda_kerusakan_atau_hilang <= 0)
    ) {
      return {
        ok: false,
        error: `Nominal denda untuk buku ${params.kondisi_kembali} harus diisi lebih besar dari Rp0.`,
      };
    }

    const id_pengembalian = nextId(this.db.pengembalian, (r) => r.id_pengembalian);
    this.db.pengembalian.push({
      id_pengembalian,
      id_detail: detail.id_detail,
      id_petugas: params.id_petugas,
      tgl_kembali: tglKembali,
      kondisi_kembali: params.kondisi_kembali,
    });

    const dendaTerbuat: Denda[] = [];
    const nowDT = nowDateTimeISO();

    // Aturan Bisnis 6a: Denda keterlambatan = hari terlambat x denda_per_hari
    const lateDays = Math.max(0, diffDays(tglKembali, loan.tgl_jatuh_tempo));
    if (lateDays > 0 && jenis) {
      const jumlahTerlambat = lateDays * jenis.denda_per_hari;
      const dendaLate: Denda = {
        id_denda: nextId(this.db.denda, (d) => d.id_denda),
        id_pengembalian,
        id_anggota: loan.id_anggota,
        jenis_denda: 'terlambat',
        jumlah: jumlahTerlambat,
        status_bayar: 'belum_bayar',
      };
      this.db.denda.push(dendaLate);
      dendaTerbuat.push(dendaLate);
      this.db.notifikasi.push({
        id_notifikasi: nextId(this.db.notifikasi, (n) => n.id_notifikasi),
        id_anggota: loan.id_anggota,
        jenis: 'denda_baru',
        pesan: `Denda keterlambatan ${lateDays} hari untuk "${book?.judul ?? copy.kode_barcode}" sebesar ${formatRupiah(jumlahTerlambat)} telah dicatat.`,
        status_baca: 'belum_dibaca',
        tgl_kirim: nowDT,
      });
    }

    // Aturan Bisnis 6b: Denda rusak / hilang sesuai nominal dari petugas
    if (params.kondisi_kembali === 'rusak' || params.kondisi_kembali === 'hilang') {
      const nominal = Math.round(params.denda_kerusakan_atau_hilang ?? 0);
      const dendaKondisi: Denda = {
        id_denda: nextId(this.db.denda, (d) => d.id_denda),
        id_pengembalian,
        id_anggota: loan.id_anggota,
        jenis_denda: params.kondisi_kembali,
        jumlah: nominal,
        status_bayar: 'belum_bayar',
      };
      this.db.denda.push(dendaKondisi);
      dendaTerbuat.push(dendaKondisi);
      this.db.notifikasi.push({
        id_notifikasi: nextId(this.db.notifikasi, (n) => n.id_notifikasi),
        id_anggota: loan.id_anggota,
        jenis: 'denda_baru',
        pesan: `Denda buku ${params.kondisi_kembali} untuk "${book?.judul ?? copy.kode_barcode}" sebesar ${formatRupiah(nominal)} telah dicatat.`,
        status_baca: 'belum_dibaca',
        tgl_kirim: nowDT,
      });

      copy.kondisi = params.kondisi_kembali === 'hilang' ? 'hilang' : 'rusak_berat';
      copy.status = params.kondisi_kembali === 'hilang' ? 'hilang' : 'rusak';
    } else {
      // Kondisi kembali baik -> periksa antrean reservasi berdasarkan urutan (Aturan Bisnis 8)
      const nextResv = this.db.reservasi
        .filter((r) => r.id_buku === copy.id_buku && r.status === 'menunggu')
        .sort((a, b) =>
          a.tgl_reservasi === b.tgl_reservasi
            ? a.id_reservasi - b.id_reservasi
            : a.tgl_reservasi.localeCompare(b.tgl_reservasi),
        )[0];

      if (nextResv) {
        copy.status = 'dipesan';
        nextResv.status = 'tersedia';
        nextResv.tgl_kadaluarsa = addDaysISO(tglKembali, 3);
        this.db.notifikasi.push({
          id_notifikasi: nextId(this.db.notifikasi, (n) => n.id_notifikasi),
          id_anggota: nextResv.id_anggota,
          jenis: 'reservasi_tersedia',
          pesan: `Buku "${book?.judul ?? 'Koleksi'}" yang Anda reservasi sudah tersedia dan dapat diambil maksimal hingga ${formatTanggal(nextResv.tgl_kadaluarsa)}.`,
          status_baca: 'belum_dibaca',
          tgl_kirim: nowDT,
        });
      } else {
        copy.status = 'tersedia';
      }
    }

    // Perbarui status header peminjaman jika semua detail telah dikembalikan
    const allDetails = this.db.detail_peminjaman.filter((d) => d.id_peminjaman === loan.id_peminjaman);
    const allReturned = allDetails.every((d) =>
      this.db.pengembalian.some((r) => r.id_detail === d.id_detail),
    );
    if (allReturned) {
      loan.status = 'selesai';
    }

    this.commit();
    return { ok: true, data: { dendaTerbuat } };
  }

  // ==================== ATURAN BISNIS 7: PEMBAYARAN DENDA (CICIL / LUNAS) ====================
  public bayarDenda(
    id_denda: number,
    jumlah_bayar: number,
    metode: MetodePembayaran,
  ): ActionResult<Denda> {
    const fine = this.db.denda.find((d) => d.id_denda === id_denda);
    if (!fine) return { ok: false, error: 'Data denda tidak ditemukan.' };
    if (fine.status_bayar === 'lunas') {
      return { ok: false, error: 'Denda ini sudah berstatus lunas.' };
    }

    const paidBefore = this.getTotalDibayarDenda(id_denda);
    const remaining = Math.max(0, fine.jumlah - paidBefore);
    if (!Number.isFinite(jumlah_bayar) || jumlah_bayar <= 0) {
      return { ok: false, error: 'Jumlah pembayaran harus lebih besar dari Rp0.' };
    }
    if (jumlah_bayar > remaining) {
      return {
        ok: false,
        error: `Jumlah pembayaran (${formatRupiah(jumlah_bayar)}) melebihi sisa tagihan (${formatRupiah(remaining)}).`,
      };
    }

    this.db.pembayaran_denda.push({
      id_bayar: nextId(this.db.pembayaran_denda, (p) => p.id_bayar),
      id_denda,
      tgl_bayar: todayISO(),
      jumlah_bayar: Math.round(jumlah_bayar),
      metode,
    });

    const totalPaidNow = paidBefore + Math.round(jumlah_bayar);
    fine.status_bayar = totalPaidNow >= fine.jumlah ? 'lunas' : 'sebagian';

    this.commit();
    return { ok: true, data: fine };
  }

  // ==================== ATURAN BISNIS 8: RESERVASI ====================
  public buatReservasi(id_anggota: number, id_buku: number): ActionResult<Reservasi> {
    const member = this.db.anggota.find((a) => a.id_anggota === id_anggota);
    if (!member) return { ok: false, error: 'Anggota tidak ditemukan.' };
    if (member.status_keanggotaan !== 'aktif') {
      return { ok: false, error: 'Hanya anggota berstatus aktif yang dapat membuat reservasi.' };
    }

    const book = this.db.buku.find((b) => b.id_buku === id_buku);
    if (!book) return { ok: false, error: 'Judul buku tidak ditemukan.' };

    const copies = this.db.eksemplar.filter((e) => e.id_buku === id_buku);
    if (copies.length === 0) {
      return { ok: false, error: 'Judul buku ini belum memiliki eksemplar.' };
    }

    // Aturan Bisnis 8a: Reservasi hanya untuk judul yang semua eksemplarnya sedang tidak tersedia
    const availableCount = copies.filter((e) => e.status === 'tersedia').length;
    if (availableCount > 0) {
      return {
        ok: false,
        error: `Masih terdapat ${availableCount} eksemplar tersedia untuk judul "${book.judul}". Silakan pinjam langsung tanpa reservasi.`,
      };
    }

    // Cegah duplikasi reservasi aktif oleh anggota yang sama
    const duplicate = this.db.reservasi.some(
      (r) =>
        r.id_anggota === id_anggota &&
        r.id_buku === id_buku &&
        (r.status === 'menunggu' || r.status === 'tersedia'),
    );
    if (duplicate) {
      return { ok: false, error: 'Anda sudah memiliki antrean reservasi aktif untuk judul buku ini.' };
    }

    // Cegah jika anggota sedang meminjam buku tersebut
    const activeBorrowedSameBook = this.db.peminjaman.some((loan) => {
      if (loan.id_anggota !== id_anggota || loan.status === 'selesai') return false;
      return this.db.detail_peminjaman.some((det) => {
        if (det.id_peminjaman !== loan.id_peminjaman) return false;
        const returned = this.db.pengembalian.some((r) => r.id_detail === det.id_detail);
        if (returned) return false;
        const eks = this.db.eksemplar.find((e) => e.id_eksemplar === det.id_eksemplar);
        return eks?.id_buku === id_buku;
      });
    });
    if (activeBorrowedSameBook) {
      return { ok: false, error: 'Anda sedang meminjam eksemplar dari judul buku ini.' };
    }

    const newResv: Reservasi = {
      id_reservasi: nextId(this.db.reservasi, (r) => r.id_reservasi),
      id_anggota,
      id_buku,
      tgl_reservasi: todayISO(),
      tgl_kadaluarsa: null,
      status: 'menunggu',
    };
    this.db.reservasi.push(newResv);
    this.commit();
    return { ok: true, data: newResv };
  }

  public batalkanReservasi(id_reservasi: number): ActionResult {
    const resv = this.db.reservasi.find((r) => r.id_reservasi === id_reservasi);
    if (!resv) return { ok: false, error: 'Data reservasi tidak ditemukan.' };
    if (resv.status !== 'menunggu' && resv.status !== 'tersedia') {
      return { ok: false, error: 'Hanya reservasi aktif yang dapat dibatalkan.' };
    }

    const wasReady = resv.status === 'tersedia';
    resv.status = 'dibatalkan';

    if (wasReady) {
      const heldCopy = this.db.eksemplar.find(
        (e) => e.id_buku === resv.id_buku && e.status === 'dipesan',
      );
      if (heldCopy) {
        const nextQueue = this.db.reservasi
          .filter((r) => r.id_buku === resv.id_buku && r.status === 'menunggu')
          .sort((a, b) =>
            a.tgl_reservasi === b.tgl_reservasi
              ? a.id_reservasi - b.id_reservasi
              : a.tgl_reservasi.localeCompare(b.tgl_reservasi),
          )[0];
        if (nextQueue) {
          nextQueue.status = 'tersedia';
          nextQueue.tgl_kadaluarsa = addDaysISO(todayISO(), 3);
          const book = this.db.buku.find((b) => b.id_buku === resv.id_buku);
          this.db.notifikasi.push({
            id_notifikasi: nextId(this.db.notifikasi, (n) => n.id_notifikasi),
            id_anggota: nextQueue.id_anggota,
            jenis: 'reservasi_tersedia',
            pesan: `Buku "${book?.judul ?? 'Koleksi'}" yang Anda reservasi kini tersedia. Ambil sebelum ${formatTanggal(nextQueue.tgl_kadaluarsa)}.`,
            status_baca: 'belum_dibaca',
            tgl_kirim: nowDateTimeISO(),
          });
        } else {
          heldCopy.status = 'tersedia';
        }
      }
    }

    this.commit();
    return { ok: true };
  }

  // ==================== NOTIFIKASI ====================
  public tandaiNotifikasiDibaca(id_notifikasi: number): void {
    const notif = this.db.notifikasi.find((n) => n.id_notifikasi === id_notifikasi);
    if (notif) {
      notif.status_baca = 'dibaca';
      this.commit();
    }
  }

  public tandaiSemuaNotifikasiDibaca(id_anggota: number): void {
    for (const n of this.db.notifikasi) {
      if (n.id_anggota === id_anggota) n.status_baca = 'dibaca';
    }
    this.commit();
  }

  // ==================== KOLEKSI: BUKU, EKSEMPLAR, KATEGORI, PENERBIT, PENGARANG ====================
  public simpanBuku(
    input: Omit<Buku, 'id_buku'> & { id_buku?: number; pengarangIds: number[] },
  ): ActionResult<Buku> {
    if (!input.judul.trim()) return { ok: false, error: 'Judul buku wajib diisi.' };
    if (!input.isbn.trim()) return { ok: false, error: 'ISBN wajib diisi.' };
    if (!input.id_kategori) return { ok: false, error: 'Kategori wajib dipilih.' };
    if (!input.id_penerbit) return { ok: false, error: 'Penerbit wajib dipilih.' };
    if (input.pengarangIds.length === 0) return { ok: false, error: 'Pilih minimal satu pengarang.' };

    const duplicateIsbn = this.db.buku.some(
      (b) => b.isbn.toLowerCase() === input.isbn.trim().toLowerCase() && b.id_buku !== input.id_buku,
    );
    if (duplicateIsbn) return { ok: false, error: 'ISBN sudah terdaftar pada judul buku lain.' };

    let saved: Buku;
    if (input.id_buku) {
      const existing = this.db.buku.find((b) => b.id_buku === input.id_buku);
      if (!existing) return { ok: false, error: 'Buku tidak ditemukan.' };
      Object.assign(existing, {
        id_kategori: input.id_kategori,
        id_penerbit: input.id_penerbit,
        isbn: input.isbn.trim(),
        judul: input.judul.trim(),
        tahun_terbit: Number(input.tahun_terbit) || new Date().getFullYear(),
        edisi: input.edisi.trim() || '-',
        bahasa: input.bahasa.trim() || 'Indonesia',
        subjek: input.subjek.trim() || '-',
        jenis: input.jenis.trim() || 'Umum',
      });
      saved = existing;
      this.db.buku_pengarang = this.db.buku_pengarang.filter((bp) => bp.id_buku !== saved.id_buku);
    } else {
      saved = {
        id_buku: nextId(this.db.buku, (b) => b.id_buku),
        id_kategori: input.id_kategori,
        id_penerbit: input.id_penerbit,
        isbn: input.isbn.trim(),
        judul: input.judul.trim(),
        tahun_terbit: Number(input.tahun_terbit) || new Date().getFullYear(),
        edisi: input.edisi.trim() || '-',
        bahasa: input.bahasa.trim() || 'Indonesia',
        subjek: input.subjek.trim() || '-',
        jenis: input.jenis.trim() || 'Umum',
      };
      this.db.buku.push(saved);
    }

    for (const id_pengarang of Array.from(new Set(input.pengarangIds))) {
      this.db.buku_pengarang.push({ id_buku: saved.id_buku, id_pengarang });
    }

    this.commit();
    return { ok: true, data: saved };
  }

  public hapusBuku(id_buku: number): ActionResult {
    if (this.db.eksemplar.some((e) => e.id_buku === id_buku)) {
      return {
        ok: false,
        error: 'Buku tidak dapat dihapus karena masih memiliki eksemplar fisik terdaftar.',
      };
    }
    if (this.db.reservasi.some((r) => r.id_buku === id_buku && (r.status === 'menunggu' || r.status === 'tersedia'))) {
      return {
        ok: false,
        error: 'Buku tidak dapat dihapus karena masih memiliki antrean reservasi aktif.',
      };
    }
    this.db.buku = this.db.buku.filter((b) => b.id_buku !== id_buku);
    this.db.buku_pengarang = this.db.buku_pengarang.filter((bp) => bp.id_buku !== id_buku);
    this.commit();
    return { ok: true };
  }

  public simpanEksemplar(input: {
    id_eksemplar?: number;
    id_buku: number;
    id_lokasi: number;
    id_pengadaan: number;
    kode_barcode: string;
    kondisi: KondisiEksemplar;
    status: StatusEksemplar;
    harga_beli: number;
  }): ActionResult<Eksemplar> {
    const barcode = input.kode_barcode.trim().toUpperCase();
    if (!barcode) return { ok: false, error: 'Kode barcode wajib diisi.' };
    const dup = this.db.eksemplar.some(
      (e) => e.kode_barcode.toUpperCase() === barcode && e.id_eksemplar !== input.id_eksemplar,
    );
    if (dup) return { ok: false, error: `Barcode "${barcode}" sudah digunakan oleh eksemplar lain.` };

    if (input.id_eksemplar) {
      const existing = this.db.eksemplar.find((e) => e.id_eksemplar === input.id_eksemplar);
      if (!existing) return { ok: false, error: 'Eksemplar tidak ditemukan.' };
      if (existing.status === 'dipinjam' && input.status !== 'dipinjam') {
        return { ok: false, error: 'Status eksemplar yang sedang dipinjam hanya dapat diubah melalui proses pengembalian.' };
      }
      Object.assign(existing, {
        id_buku: input.id_buku,
        id_lokasi: input.id_lokasi,
        id_pengadaan: input.id_pengadaan,
        kode_barcode: barcode,
        kondisi: input.kondisi,
        status: input.status,
        harga_beli: Number(input.harga_beli) || 0,
      });
      this.commit();
      return { ok: true, data: existing };
    }

    const created: Eksemplar = {
      id_eksemplar: nextId(this.db.eksemplar, (e) => e.id_eksemplar),
      id_buku: input.id_buku,
      id_lokasi: input.id_lokasi,
      id_pengadaan: input.id_pengadaan,
      kode_barcode: barcode,
      kondisi: input.kondisi,
      status: input.status,
      harga_beli: Number(input.harga_beli) || 0,
    };
    this.db.eksemplar.push(created);
    this.commit();
    return { ok: true, data: created };
  }

  public hapusEksemplar(id_eksemplar: number): ActionResult {
    const eks = this.db.eksemplar.find((e) => e.id_eksemplar === id_eksemplar);
    if (!eks) return { ok: false, error: 'Eksemplar tidak ditemukan.' };
    if (eks.status === 'dipinjam' || eks.status === 'dipesan') {
      return { ok: false, error: 'Eksemplar yang sedang dipinjam atau dipesan tidak boleh dihapus.' };
    }
    if (this.db.detail_peminjaman.some((d) => d.id_eksemplar === id_eksemplar)) {
      return { ok: false, error: 'Eksemplar tidak dapat dihapus karena memiliki riwayat peminjaman.' };
    }
    this.db.eksemplar = this.db.eksemplar.filter((e) => e.id_eksemplar !== id_eksemplar);
    this.commit();
    return { ok: true };
  }

  public simpanKategori(input: { id_kategori?: number; nama_kategori: string; kode_ddc: string }): ActionResult<Kategori> {
    if (!input.nama_kategori.trim() || !input.kode_ddc.trim()) {
      return { ok: false, error: 'Nama kategori dan kode DDC wajib diisi.' };
    }
    if (input.id_kategori) {
      const item = this.db.kategori.find((k) => k.id_kategori === input.id_kategori);
      if (!item) return { ok: false, error: 'Kategori tidak ditemukan.' };
      item.nama_kategori = input.nama_kategori.trim();
      item.kode_ddc = input.kode_ddc.trim();
      this.commit();
      return { ok: true, data: item };
    }
    const created: Kategori = {
      id_kategori: nextId(this.db.kategori, (k) => k.id_kategori),
      nama_kategori: input.nama_kategori.trim(),
      kode_ddc: input.kode_ddc.trim(),
    };
    this.db.kategori.push(created);
    this.commit();
    return { ok: true, data: created };
  }

  public hapusKategori(id_kategori: number): ActionResult {
    if (this.db.buku.some((b) => b.id_kategori === id_kategori)) {
      return { ok: false, error: 'Kategori tidak dapat dihapus karena masih digunakan oleh data buku.' };
    }
    this.db.kategori = this.db.kategori.filter((k) => k.id_kategori !== id_kategori);
    this.commit();
    return { ok: true };
  }

  public simpanPenerbit(input: { id_penerbit?: number; nama_penerbit: string; kota: string }): ActionResult<Penerbit> {
    if (!input.nama_penerbit.trim() || !input.kota.trim()) {
      return { ok: false, error: 'Nama penerbit dan kota wajib diisi.' };
    }
    if (input.id_penerbit) {
      const item = this.db.penerbit.find((p) => p.id_penerbit === input.id_penerbit);
      if (!item) return { ok: false, error: 'Penerbit tidak ditemukan.' };
      item.nama_penerbit = input.nama_penerbit.trim();
      item.kota = input.kota.trim();
      this.commit();
      return { ok: true, data: item };
    }
    const created: Penerbit = {
      id_penerbit: nextId(this.db.penerbit, (p) => p.id_penerbit),
      nama_penerbit: input.nama_penerbit.trim(),
      kota: input.kota.trim(),
    };
    this.db.penerbit.push(created);
    this.commit();
    return { ok: true, data: created };
  }

  public hapusPenerbit(id_penerbit: number): ActionResult {
    if (this.db.buku.some((b) => b.id_penerbit === id_penerbit)) {
      return { ok: false, error: 'Penerbit tidak dapat dihapus karena masih memiliki koleksi buku.' };
    }
    this.db.penerbit = this.db.penerbit.filter((p) => p.id_penerbit !== id_penerbit);
    this.commit();
    return { ok: true };
  }

  public simpanPengarang(input: { id_pengarang?: number; nama_pengarang: string }): ActionResult<Pengarang> {
    if (!input.nama_pengarang.trim()) {
      return { ok: false, error: 'Nama pengarang wajib diisi.' };
    }
    if (input.id_pengarang) {
      const item = this.db.pengarang.find((p) => p.id_pengarang === input.id_pengarang);
      if (!item) return { ok: false, error: 'Pengarang tidak ditemukan.' };
      item.nama_pengarang = input.nama_pengarang.trim();
      this.commit();
      return { ok: true, data: item };
    }
    const created: Pengarang = {
      id_pengarang: nextId(this.db.pengarang, (p) => p.id_pengarang),
      nama_pengarang: input.nama_pengarang.trim(),
    };
    this.db.pengarang.push(created);
    this.commit();
    return { ok: true, data: created };
  }

  public hapusPengarang(id_pengarang: number): ActionResult {
    if (this.db.buku_pengarang.some((bp) => bp.id_pengarang === id_pengarang)) {
      return { ok: false, error: 'Pengarang tidak dapat dihapus karena masih terhubung dengan data buku.' };
    }
    this.db.pengarang = this.db.pengarang.filter((p) => p.id_pengarang !== id_pengarang);
    this.commit();
    return { ok: true };
  }

  // ==================== PENGADAAN, SUPPLIER, INVENTARIS ====================
  public buatPengadaanOtomatisEksemplar(input: {
    id_supplier: number;
    id_petugas: number;
    tgl_beli: string;
    items: Array<{ id_buku: number; id_lokasi: number; jumlah: number; harga_satuan: number }>;
  }): ActionResult<{ pengadaanId: number; eksemplarBaru: Eksemplar[] }> {
    if (!input.id_supplier) return { ok: false, error: 'Supplier wajib dipilih.' };
    if (!input.tgl_beli) return { ok: false, error: 'Tanggal pembelian wajib diisi.' };
    if (input.items.length === 0) return { ok: false, error: 'Tambahkan minimal 1 item buku pengadaan.' };

    for (const item of input.items) {
      if (item.jumlah <= 0 || item.harga_satuan < 0) {
        return { ok: false, error: 'Jumlah eksemplar minimal 1 dan harga satuan tidak boleh negatif.' };
      }
    }

    const total_biaya = input.items.reduce((sum, i) => sum + i.jumlah * i.harga_satuan, 0);
    const id_pengadaan = nextId(this.db.pengadaan, (p) => p.id_pengadaan);

    this.db.pengadaan.push({
      id_pengadaan,
      id_supplier: input.id_supplier,
      id_petugas: input.id_petugas,
      tgl_beli: input.tgl_beli,
      total_biaya,
    });

    const eksemplarBaru: Eksemplar[] = [];
    for (const item of input.items) {
      for (let i = 0; i < item.jumlah; i++) {
        const id_eksemplar = nextId(this.db.eksemplar, (e) => e.id_eksemplar);
        const kode_barcode = `PERP-${String(id_eksemplar).padStart(4, '0')}`;
        const copy: Eksemplar = {
          id_eksemplar,
          id_buku: item.id_buku,
          id_lokasi: item.id_lokasi,
          id_pengadaan,
          kode_barcode,
          kondisi: 'baik',
          status: 'tersedia',
          harga_beli: item.harga_satuan,
        };
        this.db.eksemplar.push(copy);
        eksemplarBaru.push(copy);
      }
    }

    this.commit();
    return { ok: true, data: { pengadaanId: id_pengadaan, eksemplarBaru } };
  }

  public simpanSupplier(input: { id_supplier?: number; nama_supplier: string; alamat: string; no_telp: string }): ActionResult<Supplier> {
    if (!input.nama_supplier.trim() || !input.alamat.trim() || !input.no_telp.trim()) {
      return { ok: false, error: 'Semua kolom supplier wajib diisi.' };
    }
    if (input.id_supplier) {
      const s = this.db.supplier.find((x) => x.id_supplier === input.id_supplier);
      if (!s) return { ok: false, error: 'Supplier tidak ditemukan.' };
      s.nama_supplier = input.nama_supplier.trim();
      s.alamat = input.alamat.trim();
      s.no_telp = input.no_telp.trim();
      this.commit();
      return { ok: true, data: s };
    }
    const created: Supplier = {
      id_supplier: nextId(this.db.supplier, (x) => x.id_supplier),
      nama_supplier: input.nama_supplier.trim(),
      alamat: input.alamat.trim(),
      no_telp: input.no_telp.trim(),
    };
    this.db.supplier.push(created);
    this.commit();
    return { ok: true, data: created };
  }

  public hapusSupplier(id_supplier: number): ActionResult {
    if (this.db.pengadaan.some((p) => p.id_supplier === id_supplier)) {
      return { ok: false, error: 'Supplier tidak dapat dihapus karena memiliki riwayat pengadaan.' };
    }
    this.db.supplier = this.db.supplier.filter((s) => s.id_supplier !== id_supplier);
    this.commit();
    return { ok: true };
  }

  public simpanInventaris(input: {
    id_inventaris?: number;
    id_lokasi: number;
    id_petugas: number;
    nama_barang: string;
    kondisi: string;
    tgl_beli: string;
  }): ActionResult<Inventaris> {
    if (!input.nama_barang.trim() || !input.kondisi.trim() || !input.tgl_beli) {
      return { ok: false, error: 'Nama barang, kondisi, dan tanggal beli wajib diisi.' };
    }
    if (input.id_inventaris) {
      const inv = this.db.inventaris.find((x) => x.id_inventaris === input.id_inventaris);
      if (!inv) return { ok: false, error: 'Inventaris tidak ditemukan.' };
      Object.assign(inv, {
        id_lokasi: input.id_lokasi,
        id_petugas: input.id_petugas,
        nama_barang: input.nama_barang.trim(),
        kondisi: input.kondisi.trim(),
        tgl_beli: input.tgl_beli,
      });
      this.commit();
      return { ok: true, data: inv };
    }
    const created: Inventaris = {
      id_inventaris: nextId(this.db.inventaris, (x) => x.id_inventaris),
      id_lokasi: input.id_lokasi,
      id_petugas: input.id_petugas,
      nama_barang: input.nama_barang.trim(),
      kondisi: input.kondisi.trim(),
      tgl_beli: input.tgl_beli,
    };
    this.db.inventaris.push(created);
    this.commit();
    return { ok: true, data: created };
  }

  public hapusInventaris(id_inventaris: number): ActionResult {
    this.db.inventaris = this.db.inventaris.filter((x) => x.id_inventaris !== id_inventaris);
    this.commit();
    return { ok: true };
  }

  // ==================== ANGGOTA & KEANGGOTAAN ====================
  public simpanAnggota(
    input: Omit<Anggota, 'id_anggota' | 'no_anggota'> & {
      id_anggota?: number;
      no_anggota?: string;
      usernameBaru?: string;
      passwordBaru?: string;
    },
  ): ActionResult<Anggota> {
    if (!input.nama.trim() || !input.nik.trim() || !input.alamat.trim() || !input.telepon.trim()) {
      return { ok: false, error: 'Nama, NIK, alamat, dan nomor telepon wajib diisi.' };
    }
    if (!/^\d{16}$/.test(input.nik.trim())) {
      return { ok: false, error: 'NIK harus terdiri dari tepat 16 digit angka.' };
    }
    const dupNik = this.db.anggota.some(
      (a) => a.nik === input.nik.trim() && a.id_anggota !== input.id_anggota,
    );
    if (dupNik) return { ok: false, error: 'NIK sudah terdaftar pada anggota lain.' };

    if (input.id_anggota) {
      const existing = this.db.anggota.find((a) => a.id_anggota === input.id_anggota);
      if (!existing) return { ok: false, error: 'Anggota tidak ditemukan.' };
      Object.assign(existing, {
        id_jenis: input.id_jenis,
        nama: input.nama.trim(),
        nik: input.nik.trim(),
        jenis_kelamin: input.jenis_kelamin,
        alamat: input.alamat.trim(),
        email: input.email.trim(),
        telepon: input.telepon.trim(),
        status_keanggotaan: input.status_keanggotaan,
        tgl_berlaku: input.tgl_berlaku,
      });
      this.commit();
      return { ok: true, data: existing };
    }

    const id_anggota = nextId(this.db.anggota, (a) => a.id_anggota);
    const no_anggota =
      input.no_anggota?.trim() ||
      `ANG-${new Date().getFullYear()}-${String(id_anggota).padStart(3, '0')}`;

    if (this.db.anggota.some((a) => a.no_anggota === no_anggota)) {
      return { ok: false, error: 'Nomor anggota sudah digunakan.' };
    }

    if (input.usernameBaru?.trim()) {
      const uname = input.usernameBaru.trim();
      if (this.db.akun_login.some((a) => a.username.toLowerCase() === uname.toLowerCase())) {
        return { ok: false, error: `Username "${uname}" sudah digunakan.` };
      }
      this.db.akun_login.push({
        id_akun: nextId(this.db.akun_login, (a) => a.id_akun),
        id_anggota,
        id_petugas: null,
        username: uname,
        password_hash: hashPassword(input.passwordBaru?.trim() || 'anggota123'),
        role: 'anggota',
      });
    }

    const created: Anggota = {
      id_anggota,
      id_jenis: input.id_jenis,
      no_anggota,
      nama: input.nama.trim(),
      nik: input.nik.trim(),
      jenis_kelamin: input.jenis_kelamin,
      alamat: input.alamat.trim(),
      email: input.email.trim(),
      telepon: input.telepon.trim(),
      status_keanggotaan: input.status_keanggotaan,
      tgl_berlaku: input.tgl_berlaku,
    };
    this.db.anggota.push(created);
    this.commit();
    return { ok: true, data: created };
  }

  public ubahStatusAnggota(id_anggota: number, status: StatusKeanggotaan): ActionResult {
    const member = this.db.anggota.find((a) => a.id_anggota === id_anggota);
    if (!member) return { ok: false, error: 'Anggota tidak ditemukan.' };
    member.status_keanggotaan = status;
    this.commit();
    return { ok: true };
  }

  public perpanjangMasaBerlakuAnggota(id_anggota: number, tambahHari = 365): ActionResult<Anggota> {
    const member = this.db.anggota.find((a) => a.id_anggota === id_anggota);
    if (!member) return { ok: false, error: 'Anggota tidak ditemukan.' };
    const base = member.tgl_berlaku > todayISO() ? member.tgl_berlaku : todayISO();
    member.tgl_berlaku = addDaysISO(base, tambahHari);
    if (member.status_keanggotaan === 'nonaktif') {
      member.status_keanggotaan = 'aktif';
    }
    this.commit();
    return { ok: true, data: member };
  }

  public hapusAnggota(id_anggota: number): ActionResult {
    if (this.db.peminjaman.some((p) => p.id_anggota === id_anggota)) {
      return { ok: false, error: 'Anggota tidak dapat dihapus karena memiliki riwayat transaksi peminjaman.' };
    }
    if (this.db.denda.some((d) => d.id_anggota === id_anggota)) {
      return { ok: false, error: 'Anggota tidak dapat dihapus karena memiliki catatan denda.' };
    }
    if (this.db.reservasi.some((r) => r.id_anggota === id_anggota && (r.status === 'menunggu' || r.status === 'tersedia'))) {
      return { ok: false, error: 'Anggota masih memiliki reservasi aktif.' };
    }
    this.db.anggota = this.db.anggota.filter((a) => a.id_anggota !== id_anggota);
    this.db.akun_login = this.db.akun_login.filter((ak) => ak.id_anggota !== id_anggota);
    this.db.notifikasi = this.db.notifikasi.filter((n) => n.id_anggota !== id_anggota);
    this.commit();
    return { ok: true };
  }

  // ==================== ADMIN: CABANG, RAK, PETUGAS & AKUN, JENIS ANGGOTA ====================
  public simpanCabang(input: { id_cabang?: number; nama_cabang: string; alamat: string; telepon: string }): ActionResult<Cabang> {
    if (!input.nama_cabang.trim() || !input.alamat.trim() || !input.telepon.trim()) {
      return { ok: false, error: 'Nama cabang, alamat, dan telepon wajib diisi.' };
    }
    if (input.id_cabang) {
      const c = this.db.cabang.find((x) => x.id_cabang === input.id_cabang);
      if (!c) return { ok: false, error: 'Cabang tidak ditemukan.' };
      c.nama_cabang = input.nama_cabang.trim();
      c.alamat = input.alamat.trim();
      c.telepon = input.telepon.trim();
      this.commit();
      return { ok: true, data: c };
    }
    const created: Cabang = {
      id_cabang: nextId(this.db.cabang, (c) => c.id_cabang),
      nama_cabang: input.nama_cabang.trim(),
      alamat: input.alamat.trim(),
      telepon: input.telepon.trim(),
    };
    this.db.cabang.push(created);
    this.commit();
    return { ok: true, data: created };
  }

  public hapusCabang(id_cabang: number): ActionResult {
    if (this.db.lokasi_rak.some((l) => l.id_cabang === id_cabang)) {
      return { ok: false, error: 'Cabang tidak dapat dihapus karena masih memiliki lokasi rak.' };
    }
    if (this.db.petugas.some((p) => p.id_cabang === id_cabang)) {
      return { ok: false, error: 'Cabang tidak dapat dihapus karena masih memiliki petugas terdaftar.' };
    }
    this.db.cabang = this.db.cabang.filter((c) => c.id_cabang !== id_cabang);
    this.commit();
    return { ok: true };
  }

  public simpanLokasiRak(input: { id_lokasi?: number; id_cabang: number; kode_rak: string; lantai: string }): ActionResult<LokasiRak> {
    if (!input.kode_rak.trim() || !input.lantai.trim()) {
      return { ok: false, error: 'Kode rak dan lantai wajib diisi.' };
    }
    if (input.id_lokasi) {
      const l = this.db.lokasi_rak.find((x) => x.id_lokasi === input.id_lokasi);
      if (!l) return { ok: false, error: 'Lokasi rak tidak ditemukan.' };
      l.id_cabang = input.id_cabang;
      l.kode_rak = input.kode_rak.trim();
      l.lantai = input.lantai.trim();
      this.commit();
      return { ok: true, data: l };
    }
    const created: LokasiRak = {
      id_lokasi: nextId(this.db.lokasi_rak, (x) => x.id_lokasi),
      id_cabang: input.id_cabang,
      kode_rak: input.kode_rak.trim(),
      lantai: input.lantai.trim(),
    };
    this.db.lokasi_rak.push(created);
    this.commit();
    return { ok: true, data: created };
  }

  public hapusLokasiRak(id_lokasi: number): ActionResult {
    if (this.db.eksemplar.some((e) => e.id_lokasi === id_lokasi)) {
      return { ok: false, error: 'Lokasi rak tidak dapat dihapus karena masih ditempati eksemplar buku.' };
    }
    if (this.db.inventaris.some((i) => i.id_lokasi === id_lokasi)) {
      return { ok: false, error: 'Lokasi rak tidak dapat dihapus karena masih memiliki barang inventaris.' };
    }
    this.db.lokasi_rak = this.db.lokasi_rak.filter((l) => l.id_lokasi !== id_lokasi);
    this.commit();
    return { ok: true };
  }

  public simpanPetugasDanAkun(input: {
    id_petugas?: number;
    id_cabang: number;
    nama_petugas: string;
    jenis_kelamin: 'L' | 'P';
    jabatan: string;
    username?: string;
    password?: string;
    role?: 'admin' | 'petugas';
  }): ActionResult<Petugas> {
    if (!input.nama_petugas.trim() || !input.jabatan.trim()) {
      return { ok: false, error: 'Nama petugas dan jabatan wajib diisi.' };
    }

    if (input.id_petugas) {
      const p = this.db.petugas.find((x) => x.id_petugas === input.id_petugas);
      if (!p) return { ok: false, error: 'Petugas tidak ditemukan.' };
      p.id_cabang = input.id_cabang;
      p.nama_petugas = input.nama_petugas.trim();
      p.jenis_kelamin = input.jenis_kelamin;
      p.jabatan = input.jabatan.trim();

      const akun = this.db.akun_login.find((a) => a.id_petugas === p.id_petugas);
      if (akun && input.role) {
        akun.role = input.role;
      }
      if (akun && input.password?.trim()) {
        akun.password_hash = hashPassword(input.password.trim());
      }
      this.commit();
      return { ok: true, data: p };
    }

    if (!input.username?.trim() || !input.password?.trim()) {
      return { ok: false, error: 'Username dan password akun login wajib diisi untuk petugas baru.' };
    }
    const uname = input.username.trim();
    if (this.db.akun_login.some((a) => a.username.toLowerCase() === uname.toLowerCase())) {
      return { ok: false, error: `Username "${uname}" sudah terdaftar.` };
    }

    const id_petugas = nextId(this.db.petugas, (p) => p.id_petugas);
    const created: Petugas = {
      id_petugas,
      id_cabang: input.id_cabang,
      nama_petugas: input.nama_petugas.trim(),
      jenis_kelamin: input.jenis_kelamin,
      jabatan: input.jabatan.trim(),
    };
    this.db.petugas.push(created);
    this.db.akun_login.push({
      id_akun: nextId(this.db.akun_login, (a) => a.id_akun),
      id_anggota: null,
      id_petugas,
      username: uname,
      password_hash: hashPassword(input.password.trim()),
      role: input.role ?? 'petugas',
    });

    this.commit();
    return { ok: true, data: created };
  }

  public hapusPetugas(id_petugas: number): ActionResult {
    if (this.db.peminjaman.some((p) => p.id_petugas === id_petugas)) {
      return { ok: false, error: 'Petugas tidak dapat dihapus karena terhubung dengan transaksi peminjaman.' };
    }
    if (this.db.pengadaan.some((p) => p.id_petugas === id_petugas)) {
      return { ok: false, error: 'Petugas tidak dapat dihapus karena terhubung dengan transaksi pengadaan.' };
    }
    if (this.db.pengembalian.some((p) => p.id_petugas === id_petugas)) {
      return { ok: false, error: 'Petugas tidak dapat dihapus karena terhubung dengan transaksi pengembalian.' };
    }
    this.db.petugas = this.db.petugas.filter((p) => p.id_petugas !== id_petugas);
    this.db.akun_login = this.db.akun_login.filter((a) => a.id_petugas !== id_petugas);
    this.commit();
    return { ok: true };
  }

  public simpanJenisAnggota(input: {
    id_jenis?: number;
    nama_jenis: string;
    maks_pinjam: number;
    lama_pinjam_hari: number;
    denda_per_hari: number;
  }): ActionResult<JenisAnggota> {
    if (!input.nama_jenis.trim()) return { ok: false, error: 'Nama jenis anggota wajib diisi.' };
    if (input.maks_pinjam < 1 || input.lama_pinjam_hari < 1 || input.denda_per_hari < 0) {
      return { ok: false, error: 'Batas pinjam dan lama pinjam minimal 1, serta tarif denda tidak boleh negatif.' };
    }
    if (input.id_jenis) {
      const j = this.db.jenis_anggota.find((x) => x.id_jenis === input.id_jenis);
      if (!j) return { ok: false, error: 'Jenis anggota tidak ditemukan.' };
      j.nama_jenis = input.nama_jenis.trim();
      j.maks_pinjam = Number(input.maks_pinjam);
      j.lama_pinjam_hari = Number(input.lama_pinjam_hari);
      j.denda_per_hari = Number(input.denda_per_hari);
      this.commit();
      return { ok: true, data: j };
    }
    const created: JenisAnggota = {
      id_jenis: nextId(this.db.jenis_anggota, (x) => x.id_jenis),
      nama_jenis: input.nama_jenis.trim(),
      maks_pinjam: Number(input.maks_pinjam),
      lama_pinjam_hari: Number(input.lama_pinjam_hari),
      denda_per_hari: Number(input.denda_per_hari),
    };
    this.db.jenis_anggota.push(created);
    this.commit();
    return { ok: true, data: created };
  }

  public hapusJenisAnggota(id_jenis: number): ActionResult {
    if (this.db.anggota.some((a) => a.id_jenis === id_jenis)) {
      return { ok: false, error: 'Jenis anggota tidak dapat dihapus karena masih digunakan oleh anggota aktif.' };
    }
    this.db.jenis_anggota = this.db.jenis_anggota.filter((j) => j.id_jenis !== id_jenis);
    this.commit();
    return { ok: true };
  }

  public simpanAkunLogin(input: {
    id_akun?: number;
    username: string;
    password?: string;
    role: UserRole;
    id_petugas: number | null;
    id_anggota: number | null;
  }): ActionResult<AkunLogin> {
    const uname = input.username.trim();
    if (!uname) return { ok: false, error: 'Username wajib diisi.' };
    const dup = this.db.akun_login.some(
      (a) => a.username.toLowerCase() === uname.toLowerCase() && a.id_akun !== input.id_akun,
    );
    if (dup) return { ok: false, error: `Username "${uname}" sudah terdaftar.` };

    if (input.id_akun) {
      const ak = this.db.akun_login.find((a) => a.id_akun === input.id_akun);
      if (!ak) return { ok: false, error: 'Akun tidak ditemukan.' };
      ak.username = uname;
      ak.role = input.role;
      ak.id_petugas = input.id_petugas;
      ak.id_anggota = input.id_anggota;
      if (input.password?.trim()) ak.password_hash = hashPassword(input.password.trim());
      this.commit();
      return { ok: true, data: ak };
    }

    if (!input.password?.trim()) return { ok: false, error: 'Password wajib diisi untuk akun baru.' };
    const created: AkunLogin = {
      id_akun: nextId(this.db.akun_login, (a) => a.id_akun),
      username: uname,
      password_hash: hashPassword(input.password.trim()),
      role: input.role,
      id_petugas: input.id_petugas,
      id_anggota: input.id_anggota,
    };
    this.db.akun_login.push(created);
    this.commit();
    return { ok: true, data: created };
  }

  // ==================== REKAP PEMINJAMAN OTOMATIS (TIDAK DIINPUT MANUAL) ====================
  public hitungRekapOtomatis(
    mode: 'bulanan' | 'harian',
    id_petugas_pelapor: number,
  ): RekapPeminjaman[] {
    const periodMap = new Map<string, { pinjam: number; kembali: number; denda: number }>();

    const getKey = (iso: string) => (mode === 'bulanan' ? iso.slice(0, 7) : iso.slice(0, 10));

    for (const loan of this.db.peminjaman) {
      const key = getKey(loan.tgl_pinjam);
      const entry = periodMap.get(key) ?? { pinjam: 0, kembali: 0, denda: 0 };
      entry.pinjam += loan.total_buku;
      periodMap.set(key, entry);
    }

    for (const ret of this.db.pengembalian) {
      const key = getKey(ret.tgl_kembali);
      const entry = periodMap.get(key) ?? { pinjam: 0, kembali: 0, denda: 0 };
      entry.kembali += 1;
      periodMap.set(key, entry);
    }

    for (const fine of this.db.denda) {
      const ret = this.db.pengembalian.find((r) => r.id_pengembalian === fine.id_pengembalian);
      if (!ret) continue;
      const key = getKey(ret.tgl_kembali);
      const entry = periodMap.get(key) ?? { pinjam: 0, kembali: 0, denda: 0 };
      entry.denda += fine.jumlah;
      periodMap.set(key, entry);
    }

    const sortedPeriods = Array.from(periodMap.keys()).sort((a, b) => b.localeCompare(a));
    return sortedPeriods.map((periode, idx) => {
      const val = periodMap.get(periode)!;
      return {
        id_rekap: idx + 1,
        id_petugas: id_petugas_pelapor,
        periode,
        total_pinjam: val.pinjam,
        total_kembali: val.kembali,
        total_denda: val.denda,
      };
    });
  }
}

export const libraryRepository = new LibraryRepository();
