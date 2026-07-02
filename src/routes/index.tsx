import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  ClipboardList,
  LayoutDashboard,
  ArrowRight,
  Activity,
  MapPin,
  Users,
  TrendingUp as TrendingUpIcon,
} from "lucide-react";
import { statusTone } from "@/components/dashboard/KegiatanCard";
import { AnalysisChart } from "@/components/dashboard/AnalysisChart";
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
  const navigate = useNavigate();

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

      {/* Grafik Analisis Interaktif */}
      <div className="mt-6">
        <AnalysisChart />
      </div>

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
            title="Belum ada kegiatan terbaru."
            description="Data kegiatan akan muncul setelah sinkronisasi berhasil."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-soft">
            <table className="w-full min-w-[700px] table-fixed border-collapse text-sm">
              <colgroup>
                <col style={{ width: "32%" }} />
                <col style={{ width: "20%" }} />
                <col style={{ width: "20%" }} />
                <col style={{ width: "14%" }} />
                <col style={{ width: "14%" }} />
              </colgroup>
              <thead className="bg-muted text-[11px] uppercase tracking-wide text-muted-foreground">
                <tr className="h-11 border-b border-border">
                  <th className="px-4 text-left align-middle font-medium">Nama Kegiatan</th>
                  <th className="px-4 text-left align-middle font-medium">Penanggung Jawab</th>
                  <th className="px-4 text-left align-middle font-medium">Progress</th>
                  <th className="px-4 text-left align-middle font-medium">Status</th>
                  <th className="px-4 text-left align-middle font-medium">Deadline</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((k) => (
                  <tr
                    key={k.id}
                    onClick={() => navigate({ to: "/kegiatan/$id", params: { id: k.id } })}
                    className="h-14 cursor-pointer border-t border-border transition-colors duration-150 hover:bg-muted/50"
                  >
                    <td className="truncate px-4 align-middle font-medium text-foreground">{k.nama}</td>
                    <td className="truncate px-4 align-middle text-muted-foreground">{k.penanggung_jawab}</td>
                    <td className="px-4 align-middle">
                      <div className="flex flex-col items-center gap-1">
                        <div className="h-1.5 w-full max-w-[140px] overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${k.has_target ? k.persentase : 0}%` }} />
                        </div>
                        <span className="text-xs font-semibold tabular-nums">{k.has_target ? `${k.persentase}%` : "—"}</span>
                      </div>
                    </td>
                    <td className="px-4 align-middle">
                      <span className={cn("inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold", statusTone(k.status))}>{k.status}</span>
                    </td>
                    <td className="px-4 align-middle text-xs text-muted-foreground">
                      {k.deadline ? new Date(k.deadline).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : "—"}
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
