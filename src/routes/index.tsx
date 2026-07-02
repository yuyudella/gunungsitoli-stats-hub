import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  ClipboardList,
  LayoutDashboard,
  ArrowRight,
  TrendingUp,
  Activity,
  MapPin,
  Users,
  TrendingUp as TrendingUpIcon,
} from "lucide-react";
import { statusTone } from "@/components/dashboard/KegiatanCard";
import { StatusKegiatanChart, TargetRealisasiChart } from "@/components/dashboard/Charts";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { KpiCard } from "@/components/dashboard/KpiCard";
import { getDashboardData } from "@/lib/dashboard.functions";
import { getWilayahAggregate } from "@/lib/wilayah.functions";
import {
  KegiatanAktifDrawer,
  ProgressWilayahDrawer,
  PetugasAktifDrawer,
  ProgressKeseluruhanDrawer,
  useWilayahByLevel,
  type WilayahLevel,
} from "@/components/dashboard/DashboardDrawers";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard — BAGA" },
      { name: "description", content: "Ringkasan monitoring kegiatan statistik BPS Kota Gunungsitoli." },
      { property: "og:title", content: "Dashboard BAGA" },
      { property: "og:description", content: "Pantau ringkasan kegiatan, target, dan realisasi." },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => getDashboardData(),
  });
  const { data: wilayahAgg } = useQuery({
    queryKey: ["wilayah-agg"],
    queryFn: () => getWilayahAggregate(),
  });

  const [openKeg, setOpenKeg] = useState(false);
  const [openWil, setOpenWil] = useState(false);
  const [openPtg, setOpenPtg] = useState(false);
  const [openAll, setOpenAll] = useState(false);
  const [wilLevel, setWilLevel] = useState<WilayahLevel>("Kecamatan");

  const filteredWil = useWilayahByLevel(wilayahAgg, wilLevel);
  const progressWilLevel = filteredWil.length
    ? Math.round(filteredWil.reduce((a, b) => a + b.progres, 0) / filteredWil.length)
    : 0;

  const list = data?.kegiatan ?? [];
  const recent = [...list]
    .sort((a, b) => {
      const ta = a.last_update ? new Date(a.last_update).getTime() : 0;
      const tb = b.last_update ? new Date(b.last_update).getTime() : 0;
      return tb - ta;
    })
    .slice(0, 5);
  const kpi = data?.kpi;
  const syncLabel = kpi?.syncTerakhir
    ? new Date(kpi.syncTerakhir).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })
    : "Belum disinkron";

  // Progress rata-rata seluruh kegiatan aktif
  const aktif = list.filter((k) => k.status === "Berjalan" || k.status === "Terlambat");
  const progressAll = aktif.length
    ? Math.round(aktif.reduce((a, b) => a + b.persentase, 0) / aktif.length)
    : 0;

  const top = [...list].sort((a, b) => b.target - a.target).slice(0, 8);
  const chartLabels = top.map((k) => (k.nama.length > 18 ? k.nama.slice(0, 16) + "…" : k.nama));
  const chartTarget = top.map((k) => k.target);
  const chartReal = top.map((k) => k.realisasi);
  const statusValues = kpi
    ? [kpi.berjalan, kpi.selesai, kpi.terlambat, Math.max(0, kpi.total - kpi.berjalan - kpi.selesai - kpi.terlambat)]
    : [0, 0, 0, 0];

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Dashboard Umum"
        description="Ringkasan progres kegiatan statistik BPS Kota Gunungsitoli."
        icon={<LayoutDashboard className="h-5 w-5" />}
      />

      {/* Ringkasan Monitoring — 4 KPI utama */}
      {isLoading || !kpi ? (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
        </section>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard
            label="Kegiatan Aktif"
            value={kpi.berjalan + kpi.terlambat}
            icon={Activity}
            tone="primary"
            hint={`Sinkron: ${syncLabel}`}
            onClick={() => setOpenKeg(true)}
          />
          <KpiCard
            label="Progress Wilayah"
            value={`${progressWilLevel}%`}
            icon={MapPin}
            tone="success"
            onClick={() => setOpenWil(true)}
            footer={
              <div className="space-y-2" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                <Select value={wilLevel} onValueChange={(v) => setWilLevel(v as WilayahLevel)}>
                  <SelectTrigger className="h-7 w-full text-[11px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Kecamatan">Kecamatan</SelectItem>
                    <SelectItem value="Desa">Desa</SelectItem>
                    <SelectItem value="SLS">SLS</SelectItem>
                  </SelectContent>
                </Select>
                <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all",
                      progressWilLevel >= 80 ? "bg-success" : progressWilLevel >= 40 ? "bg-primary" : "bg-destructive",
                    )}
                    style={{ width: `${Math.max(progressWilLevel, 3)}%` }}
                  />
                </div>
              </div>
            }
          />
          <KpiCard
            label="Petugas Aktif"
            value={kpi.jumlahPetugas}
            icon={Users}
            tone="accent"
            onClick={() => setOpenPtg(true)}
          />
          <KpiCard
            label="Progress Keseluruhan"
            value={`${progressAll}%`}
            icon={TrendingUpIcon}
            tone="primary"
            hint={`Rata-rata ${aktif.length} kegiatan aktif`}
            onClick={() => setOpenAll(true)}
            footer={
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn(
                    "h-full rounded-full transition-all",
                    progressAll >= 80 ? "bg-success" : progressAll >= 40 ? "bg-primary" : "bg-destructive",
                  )}
                  style={{ width: `${Math.max(progressAll, 3)}%` }}
                />
              </div>
            }
          />
        </section>
      )}

      {/* Grafik */}
      <section className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-5 shadow-soft lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-[18px] font-semibold leading-tight">Target vs Realisasi</h2>
              <p className="text-xs text-muted-foreground">Top {top.length} kegiatan berdasarkan target</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-1 text-[11px] font-semibold text-success">
              <TrendingUp className="h-3 w-3" /> Live
            </span>
          </div>
          <div className="h-72">
            {top.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">Belum ada data</div>
            ) : (
              <TargetRealisasiChart labels={chartLabels} target={chartTarget} realisasi={chartReal} />
            )}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-5 shadow-soft">
          <h2 className="text-[18px] font-semibold leading-tight">Status Kegiatan</h2>
          <p className="text-xs text-muted-foreground">Distribusi seluruh kegiatan</p>
          <div className="mt-2 h-72">
            <StatusKegiatanChart labels={["Berjalan", "Selesai", "Terlambat", "Lainnya"]} values={statusValues} />
          </div>
        </div>
      </section>

      {/* Daftar Kegiatan Terbaru */}
      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-[18px] font-semibold leading-tight">Kegiatan Terbaru</h2>
            <p className="text-xs text-muted-foreground">5 kegiatan dengan update terbaru</p>
          </div>
          <Link
            to="/kegiatan"
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-primary shadow-soft transition hover:bg-secondary"
          >
            Lihat Semua <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {isLoading ? (
          <div className="space-y-2 rounded-xl border border-border bg-card p-4 shadow-soft">
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
        ) : recent.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="Belum ada kegiatan"
            description="Jalankan sinkronisasi pada halaman Diagnostik untuk mengambil data dari Google Drive."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-soft">
            <table className="w-full min-w-[700px] text-sm">
              <thead className="bg-muted/40 text-[11px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left">Nama Kegiatan</th>
                  <th className="px-4 py-3 text-left">Penanggung Jawab</th>
                  <th className="px-4 py-3 text-left">Progress</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-left">Deadline</th>
                  <th className="px-4 py-3 text-right">Detail</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((k) => (
                  <tr key={k.id} className="border-t border-border transition-colors hover:bg-muted/40">
                    <td className="max-w-[280px] truncate px-4 py-2.5 font-medium text-foreground">{k.nama}</td>
                    <td className="max-w-[180px] truncate px-4 py-2.5 text-muted-foreground">{k.penanggung_jawab}</td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${k.has_target ? k.persentase : 0}%` }} />
                        </div>
                        <span className="w-10 text-xs font-semibold tabular-nums">{k.has_target ? `${k.persentase}%` : "—"}</span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-semibold", statusTone(k.status))}>{k.status}</span>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted-foreground">
                      {k.deadline ? new Date(k.deadline).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <Link to="/kegiatan/$id" params={{ id: k.id }} className="inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-semibold text-primary hover:bg-primary/10">
                        Detail <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Drawers */}
      <KegiatanAktifDrawer open={openKeg} onOpenChange={setOpenKeg} data={data} />
      <ProgressWilayahDrawer
        open={openWil}
        onOpenChange={setOpenWil}
        wilayah={wilayahAgg}
        level={wilLevel}
        onLevelChange={setWilLevel}
      />
      <PetugasAktifDrawer open={openPtg} onOpenChange={setOpenPtg} data={data} />
      <ProgressKeseluruhanDrawer open={openAll} onOpenChange={setOpenAll} data={data} />
    </div>
  );
}
