import { useMemo, useState } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar, Pie, Doughnut } from "react-chartjs-2";
import { BarChart3, PieChart, CircleDot } from "lucide-react";
import { cn } from "@/lib/utils";

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

export type ChartKind = "bar" | "pie" | "donut";

export interface ProgressDatum {
  nama: string;
  target: number;
  realisasi: number;
  pct: number;
  status: string;
}

// Palet resmi BAGA (Beranda Kegiatan) — Hijau Selesai · Oranye Berjalan · Merah Terlambat · Abu Belum Dimulai
const STATUS_COLOR: Record<string, string> = {
  selesai: "#16a34a",
  berjalan: "#F59E0B",
  "sedang berjalan": "#F59E0B",
  "belum dimulai": "#94a3b8",
  "belum mulai": "#94a3b8",
  terlambat: "#dc2626",
};
function colorFor(status: string) {
  return STATUS_COLOR[status.toLowerCase()] ?? "#94a3b8";
}

function tooltipCallbacks(data: ProgressDatum[]) {
  return {
    callbacks: {
      label: (ctx: { dataIndex: number }) => {
        const d = data[ctx.dataIndex];
        if (!d) return "";
        return [
          `Nama: ${d.nama}`,
          `Target: ${d.target.toLocaleString("id-ID")}`,
          `Realisasi: ${d.realisasi.toLocaleString("id-ID")}`,
          `Progress: ${d.pct}%`,
          `Status: ${d.status}`,
        ];
      },
      title: () => "",
    },
  };
}

export function ProgressChart({
  data,
  defaultKind = "bar",
  title,
  maxItems = 15,
}: {
  data: ProgressDatum[];
  defaultKind?: ChartKind;
  title?: string;
  maxItems?: number;
}) {
  const [kind, setKind] = useState<ChartKind>(defaultKind);

  const slice = useMemo(() => data.slice(0, maxItems), [data, maxItems]);
  const colors = slice.map((d) => colorFor(d.status));

  if (slice.length === 0) {
    return (
      <div className="flex h-full min-h-[200px] flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground">
        <BarChart3 className="h-8 w-8 opacity-40" />
        <p>Belum ada data untuk divisualisasikan.</p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="mb-2 flex items-center justify-between gap-2">
        {title ? <h4 className="text-sm font-semibold">{title}</h4> : <span />}
        <div className="inline-flex rounded-lg border border-border bg-card p-0.5 text-xs">
          <KindBtn active={kind === "bar"} onClick={() => setKind("bar")} icon={<BarChart3 className="h-3.5 w-3.5" />}>Bar</KindBtn>
          <KindBtn active={kind === "pie"} onClick={() => setKind("pie")} icon={<PieChart className="h-3.5 w-3.5" />}>Pie</KindBtn>
          <KindBtn active={kind === "donut"} onClick={() => setKind("donut")} icon={<CircleDot className="h-3.5 w-3.5" />}>Donut</KindBtn>
        </div>
      </div>
      <div className="flex-1 min-h-[240px]">
        {kind === "bar" ? (
          <Bar
            data={{
              labels: slice.map((d) => d.nama),
              datasets: [
                {
                  label: "Progress (%)",
                  data: slice.map((d) => d.pct),
                  backgroundColor: colors,
                  borderRadius: 6,
                  borderSkipped: false,
                },
              ],
            }}
            options={{
              indexAxis: "y",
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { display: false }, tooltip: tooltipCallbacks(slice) },
              scales: {
                x: { beginAtZero: true, max: 100, grid: { color: "rgba(148,163,184,0.2)" }, ticks: { callback: (v) => `${v}%` } },
                y: { grid: { display: false }, ticks: { autoSkip: false, font: { size: 11 } } },
              },
            }}
          />
        ) : kind === "pie" ? (
          <Pie
            data={{
              labels: slice.map((d) => d.nama),
              datasets: [{ data: slice.map((d) => d.pct), backgroundColor: colors, borderWidth: 0 }],
            }}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { position: "bottom", labels: { boxWidth: 8, usePointStyle: true } }, tooltip: tooltipCallbacks(slice) },
            }}
          />
        ) : (
          <Doughnut
            data={{
              labels: slice.map((d) => d.nama),
              datasets: [{ data: slice.map((d) => d.pct), backgroundColor: colors, borderWidth: 0, hoverOffset: 6 }],
            }}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              cutout: "60%",
              plugins: { legend: { position: "bottom", labels: { boxWidth: 8, usePointStyle: true } }, tooltip: tooltipCallbacks(slice) },
            }}
          />
        )}
      </div>
    </div>
  );
}

function KindBtn({
  active, onClick, icon, children,
}: {
  active: boolean; onClick: () => void; icon: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition",
        active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
      )}
    >
      {icon} {children}
    </button>
  );
}