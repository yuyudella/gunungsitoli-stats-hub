import { createFileRoute } from "@tanstack/react-router";
import { BarChart3 } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusKegiatanChart, TargetRealisasiChart } from "@/components/dashboard/Charts";
import { WILAYAH_LIST } from "@/lib/dummy-data";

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
          <p className="text-xs text-muted-foreground">Akumulasi bulanan</p>
          <div className="mt-3 h-80">
            <TargetRealisasiChart />
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <h2 className="text-base font-semibold">Distribusi Status</h2>
          <p className="text-xs text-muted-foreground">Persentase status kegiatan</p>
          <div className="mt-3 h-80">
            <StatusKegiatanChart />
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-border bg-card p-5 shadow-soft">
        <h2 className="text-base font-semibold">Progres per Wilayah</h2>
        <p className="text-xs text-muted-foreground">Persentase capaian setiap kecamatan</p>
        <div className="mt-4 space-y-4">
          {WILAYAH_LIST.map((w) => (
            <div key={w.nama}>
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-medium">{w.nama}</span>
                <span className="text-xs text-muted-foreground">
                  {w.realisasi} / {w.target} · <span className="font-semibold text-foreground">{w.progres}%</span>
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-primary to-accent"
                  style={{ width: `${w.progres}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}