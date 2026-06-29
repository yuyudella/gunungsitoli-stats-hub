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

const PRIMARY = "#005BAC";
const ACCENT = "#4AA8FF";
const SUCCESS = "#16a34a";
const DANGER = "#ef4444";
const MUTED = "#94a3b8";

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
            backgroundColor: ACCENT + "55",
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

export function StatusKegiatanChart({ labels, values }: { labels: string[]; values: number[] }) {
  return (
    <Doughnut
      data={{
        labels,
        datasets: [
          {
            data: values,
            backgroundColor: [ACCENT, SUCCESS, DANGER, MUTED],
            borderWidth: 0,
            hoverOffset: 6,
          },
        ],
      }}
      options={{
        responsive: true,
        maintainAspectRatio: false,
        cutout: "65%",
        plugins: { legend: { position: "bottom", labels: { usePointStyle: true, boxWidth: 8 } } },
      }}
    />
  );
}