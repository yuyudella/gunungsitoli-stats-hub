export type StatusKegiatan = "Berjalan" | "Selesai" | "Terlambat" | "Belum Mulai";

export interface Kegiatan {
  id: string;
  nama: string;
  status: StatusKegiatan;
  target: number;
  realisasi: number;
  deadline: string;
  penanggungJawab: string;
  jumlahWilayah: number;
  jumlahPetugas: number;
}

export const KEGIATAN_LIST: Kegiatan[] = [
  { id: "k-001", nama: "Sensus Penduduk Lanjutan 2026", status: "Berjalan", target: 1200, realisasi: 842, deadline: "2026-08-30", penanggungJawab: "Andre Telaumbanua", jumlahWilayah: 14, jumlahPetugas: 32 },
  { id: "k-002", nama: "Survei Sosial Ekonomi Nasional", status: "Berjalan", target: 480, realisasi: 351, deadline: "2026-07-15", penanggungJawab: "Yusniar Zai", jumlahWilayah: 10, jumlahPetugas: 18 },
  { id: "k-003", nama: "Pendataan Potensi Desa", status: "Selesai", target: 96, realisasi: 96, deadline: "2026-05-12", penanggungJawab: "Marlin Harefa", jumlahWilayah: 6, jumlahPetugas: 12 },
  { id: "k-004", nama: "Survei Industri Mikro Kecil", status: "Terlambat", target: 220, realisasi: 134, deadline: "2026-06-20", penanggungJawab: "Riski Gulo", jumlahWilayah: 8, jumlahPetugas: 14 },
  { id: "k-005", nama: "Survei Angkatan Kerja Nasional", status: "Berjalan", target: 360, realisasi: 198, deadline: "2026-07-30", penanggungJawab: "Lestari Lase", jumlahWilayah: 9, jumlahPetugas: 16 },
  { id: "k-006", nama: "Statistik Harga Konsumen", status: "Berjalan", target: 600, realisasi: 512, deadline: "2026-12-31", penanggungJawab: "Doni Mendrofa", jumlahWilayah: 4, jumlahPetugas: 8 },
  { id: "k-007", nama: "Survei Hortikultura", status: "Belum Mulai", target: 150, realisasi: 0, deadline: "2026-09-10", penanggungJawab: "Sari Hia", jumlahWilayah: 7, jumlahPetugas: 10 },
  { id: "k-008", nama: "Sensus Pertanian 2026 Tahap 2", status: "Berjalan", target: 980, realisasi: 612, deadline: "2026-10-05", penanggungJawab: "Aris Zebua", jumlahWilayah: 12, jumlahPetugas: 28 },
  { id: "k-009", nama: "Survei Kesehatan Lingkungan", status: "Selesai", target: 180, realisasi: 180, deadline: "2026-04-30", penanggungJawab: "Mega Larosa", jumlahWilayah: 6, jumlahPetugas: 10 },
  { id: "k-010", nama: "Survei Tendensi Konsumen", status: "Terlambat", target: 240, realisasi: 142, deadline: "2026-06-10", penanggungJawab: "Putri Halawa", jumlahWilayah: 5, jumlahPetugas: 9 },
  { id: "k-011", nama: "Survei Wisatawan Nusantara", status: "Berjalan", target: 300, realisasi: 188, deadline: "2026-08-20", penanggungJawab: "Hendra Bago", jumlahWilayah: 6, jumlahPetugas: 11 },
  { id: "k-012", nama: "Survei Perusahaan Konstruksi", status: "Belum Mulai", target: 120, realisasi: 0, deadline: "2026-11-01", penanggungJawab: "Nita Wau", jumlahWilayah: 5, jumlahPetugas: 8 },
];

export const KPI = {
  totalKegiatan: KEGIATAN_LIST.length,
  berjalan: KEGIATAN_LIST.filter((k) => k.status === "Berjalan").length,
  selesai: KEGIATAN_LIST.filter((k) => k.status === "Selesai").length,
  terlambat: KEGIATAN_LIST.filter((k) => k.status === "Terlambat").length,
  jumlahPetugas: 124,
  syncTerakhir: "2 jam lalu",
};

export const WILAYAH_LIST = [
  { nama: "Gunungsitoli", progres: 78, target: 420, realisasi: 327 },
  { nama: "Gunungsitoli Utara", progres: 64, target: 280, realisasi: 179 },
  { nama: "Gunungsitoli Selatan", progres: 92, target: 240, realisasi: 220 },
  { nama: "Gunungsitoli Barat", progres: 55, target: 200, realisasi: 110 },
  { nama: "Gunungsitoli Idanoi", progres: 71, target: 360, realisasi: 256 },
  { nama: "Gunungsitoli Alo'oa", progres: 48, target: 180, realisasi: 86 },
];

export const TARGET_REALISASI = {
  labels: ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul"],
  target: [120, 180, 240, 320, 410, 520, 640],
  realisasi: [110, 160, 215, 290, 360, 460, 548],
};

export const STATUS_BREAKDOWN = {
  labels: ["Berjalan", "Selesai", "Terlambat", "Belum Mulai"],
  values: [
    KEGIATAN_LIST.filter((k) => k.status === "Berjalan").length,
    KEGIATAN_LIST.filter((k) => k.status === "Selesai").length,
    KEGIATAN_LIST.filter((k) => k.status === "Terlambat").length,
    KEGIATAN_LIST.filter((k) => k.status === "Belum Mulai").length,
  ],
};

export function statusTone(status: StatusKegiatan) {
  switch (status) {
    case "Berjalan":
      return "bg-accent/15 text-accent border-accent/30";
    case "Selesai":
      return "bg-success/15 text-success border-success/30";
    case "Terlambat":
      return "bg-destructive/15 text-destructive border-destructive/30";
    case "Belum Mulai":
    default:
      return "bg-muted text-muted-foreground border-border";
  }
}