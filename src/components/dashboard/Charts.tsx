import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler,
} from "chart.js";
import { Bar, Doughnut } from "react-chartjs-2";

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler,
);

// Palet resmi BAGA (Beranda Kegiatan) — putih + oranye + warna status
const PRIMARY = "#F59E0B";   // Primary Orange
const SECONDARY = "#FDBA74"; // Secondary Orange (lebih lembut)
const SUCCESS = "#16a34a";   // Hijau (Selesai)
const DANGER = "#dc2626";    // Merah (Terlambat)
const MUTED = "#94a3b8";     // Abu (Belum Dimulai / Lainnya)

export function TargetRealisasiChart({ labels, target, realisasi }: {
  labels: string[]; target: number[]; realisasi: number[];
}) {
  return (
    <Bar
      data={{
        labels,
        datasets: [
          {
            label: "Target",
            data: target,
            backgroundColor: SECONDARY,
            borderRadius: 8,
            borderSkipped: false,
          },
          {
            label: "Realisasi",
            data: realisasi,
            backgroundColor: PRIMARY,
            borderRadius: 8,
            borderSkipped: false,
          },
        ],
      }}
      options={{
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "bottom", labels: { usePointStyle: true, boxWidth: 8 } } },
        scales: {
          x: { grid: { display: false } },
          y: { grid: { color: "rgba(148, 163, 184, 0.2)" }, ticks: { precision: 0 } },
        },
      }}
    />
  );
}

export function StatusKegiatanChart({
  labels,
  values,
  onSelect,
}: {
  labels: string[];
  values: number[];
  onSelect?: (label: string) => void;
}) {
  return (
    <Doughnut
      data={{
        labels,
        datasets: [
          {
            data: values,
            backgroundColor: [PRIMARY, SUCCESS, DANGER, MUTED],
            borderWidth: 0,
            hoverOffset: 6,
          },
        ],
      }}
      options={{
        responsive: true,
        maintainAspectRatio: false,
        cutout: "65%",
        onClick: onSelect
          ? (_e, elements) => {
              const el = elements?.[0];
              if (el && labels[el.index]) onSelect(labels[el.index]);
            }
          : undefined,
        plugins: { legend: { position: "bottom", labels: { usePointStyle: true, boxWidth: 8 } } },
      }}
    />
  );
}