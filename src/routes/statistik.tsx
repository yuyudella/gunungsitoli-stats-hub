import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Inbox } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusKegiatanChart, TargetRealisasiChart } from "@/components/dashboard/Charts";
import { getDashboardData } from "@/lib/dashboard.functions";
import { EmptyState } from "@/components/common/EmptyState";

export const Route = createFileRoute("/statistik")({
  head: () => ({
    meta: [
      { title: "Statistik — SIMOBPS" },
      { name: "description", content: "Statistik agregat seluruh kegiatan BPS Kota Gunungsitoli." },
    ],
  }),
  component: StatistikPage,
});

function StatistikPage() {
  const { data } = useQuery({ queryKey: ["dashboard"], queryFn: () => getDashboardData() });
  const list = data?.kegiatan ?? [];
  const kpi = data?.kpi;

  const top = [...list].sort((a, b) => b.target - a.target).slice(0, 10);
  const labels = top.map((k) => (k.nama.length > 18 ? k.nama.slice(0, 16) + "…" : k.nama));
  const target = top.map((k) => k.target);
  const realisasi = top.map((k) => k.realisasi);
  const statusValues = kpi
    ? [kpi.berjalan, kpi.selesai, kpi.terlambat, Math.max(0, kpi.total - kpi.berjalan - kpi.selesai - kpi.terlambat)]
    : [0, 0, 0, 0];

  // Aggregate per kegiatan progress for "per kegiatan" bar list
  const progress = [...list]
    .sort((a, b) => b.persentase - a.persentase)
    .slice(0, 15);

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Statistik"
        description="Visualisasi agregat capaian kegiatan."
        icon={<BarChart3 className="h-5 w-5" />}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft lg:col-span-2">
          <h2 className="text-base font-semibold">Target vs Realisasi</h2>
          <p className="text-xs text-muted-foreground">Top {top.length} kegiatan</p>
          <div className="mt-3 h-80">
            {top.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">Belum ada data</div>
            ) : (
              <TargetRealisasiChart labels={labels} target={target} realisasi={realisasi} />
            )}
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <h2 className="text-base font-semibold">Distribusi Status</h2>
          <p className="text-xs text-muted-foreground">Persentase status kegiatan</p>
          <div className="mt-3 h-80">
            <StatusKegiatanChart labels={["Berjalan", "Selesai", "Terlambat", "Lainnya"]} values={statusValues} />
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-border bg-card p-5 shadow-soft">
        <h2 className="text-base font-semibold">Progres per Kegiatan</h2>
        <p className="text-xs text-muted-foreground">Persentase capaian masing-masing kegiatan</p>
        {progress.length === 0 ? (
          <EmptyState icon={Inbox} title="Belum ada data" description="Jalankan sinkronisasi terlebih dahulu." />
        ) : (
          <div className="mt-4 space-y-4">
            {progress.map((k) => (
              <div key={k.id}>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-medium truncate">{k.nama}</span>
                  <span className="text-xs text-muted-foreground">
                    {k.realisasi.toLocaleString("id-ID")} / {k.target.toLocaleString("id-ID")} ·{" "}
                    <span className="font-semibold text-foreground">{k.persentase}%</span>
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-primary to-accent"
                    style={{ width: `${k.persentase}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}