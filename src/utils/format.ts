// Utilitas format tanggal Indonesia, mata uang Rupiah, hashing password, dan ekspor CSV

const BULAN_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const BULAN_SINGKAT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatTanggal(isoDate: string | null | undefined): string {
  if (!isoDate) return '-';
  const datePart = isoDate.slice(0, 10);
  const parts = datePart.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (Number.isNaN(year) || month < 0 || month > 11 || Number.isNaN(day)) return isoDate;
  return `${day} ${BULAN_ID[month]} ${year}`;
}

export function formatTanggalSingkat(isoDate: string | null | undefined): string {
  if (!isoDate) return '-';
  const datePart = isoDate.slice(0, 10);
  const parts = datePart.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (Number.isNaN(year) || month < 0 || month > 11 || Number.isNaN(day)) return isoDate;
  return `${String(day).padStart(2, '0')} ${BULAN_SINGKAT_ID[month]} ${year}`;
}

export function formatTanggalWaktu(isoDateTime: string | null | undefined): string {
  if (!isoDateTime) return '-';
  const [datePart, timePart] = isoDateTime.split('T');
  const tanggal = formatTanggalSingkat(datePart);
  if (!timePart) return tanggal;
  return `${tanggal}, ${timePart.slice(0, 5)} WIB`;
}

export function formatBulanTahun(ym: string): string {
  const [y, m] = ym.split('-');
  const monthIdx = Number(m) - 1;
  if (!y || monthIdx < 0 || monthIdx > 11) return ym;
  return `${BULAN_SINGKAT_ID[monthIdx]} ${y}`;
}

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function nowTimeHHMM(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function nowDateTimeISO(): string {
  return `${todayISO()}T${nowTimeHHMM()}:00`;
}

export function addDaysISO(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toISODate(dt);
}

export function diffDays(laterISO: string, earlierISO: string): number {
  const [y1, m1, d1] = laterISO.slice(0, 10).split('-').map(Number);
  const [y2, m2, d2] = earlierISO.slice(0, 10).split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t1 - t2) / (1000 * 60 * 60 * 24));
}

export function hashPassword(plain: string): string {
  // Deterministic lightweight hash untuk simulasi password_hash di localStorage
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < plain.length; i++) {
    const ch = plain.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `sha256:${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export function exportToCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvLines = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))];
  const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
