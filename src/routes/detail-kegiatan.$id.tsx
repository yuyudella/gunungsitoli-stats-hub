import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ClipboardList, FileText, Inbox } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { statusTone } from "@/components/dashboard/KegiatanCard";
import { TargetRealisasiChart } from "@/components/dashboard/Charts";
import { EmptyState } from "@/components/common/EmptyState";
import { CardSkeleton } from "@/components/common/Skeletons";
import { getKegiatanDetail } from "@/lib/dashboard.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/detail-kegiatan/$id")({
  head: ({ params }) => ({
    meta: [
      { title: `Detail Kegiatan ${params.id} — SIMOBPS` },
      { name: "description", content: "Detail kegiatan statistik BPS Kota Gunungsitoli." },
    ],
  }),
  component: DetailPage,
});

function DetailPage() {
  const { id } = Route.useParams();
  const { data, isLoading } = useQuery({
    queryKey: ["kegiatan-detail", id],
    queryFn: () => getKegiatanDetail({ data: { id } }),
  });
  const k = data?.kegiatan ?? null;
  const wilayah = data?.wilayah ?? [];
  const petugas = data?.petugas ?? [];
  const history = data?.syncHistory ?? [];

  return (
    <div className="animate-fade-up">
      <PageHeader
        title={k?.nama ?? `Kegiatan ${id}`}
        description="Detail kegiatan dari hasil sinkronisasi Google Sheets"
        icon={<ClipboardList className="h-5 w-5" />}
        actions={
          <Button asChild variant="outline">
            <Link to="/kegiatan">
              <ArrowLeft className="mr-2 h-4 w-4" /> Kembali
            </Link>
          </Button>
        }
      />

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2"><CardSkeleton /><CardSkeleton /></div>
      ) : !k ? (
        <EmptyState icon={Inbox} title="Kegiatan tidak ditemukan" description="Spreadsheet mungkin telah diarsipkan atau belum disinkron." />
      ) : (
        <div className="space-y-6">
          <section className="rounded-2xl border border-border bg-card p-6 shadow-soft">
            <div className="flex flex-wrap items-center gap-2">
              <span className={cn("rounded-full border px-2.5 py-1 text-[11px] font-semibold", statusTone(k.status))}>{k.status}</span>
              <span className="text-xs text-muted-foreground">ID: {k.id}</span>
              {k.tahun && <span className="text-xs text-muted-foreground">Tahun {k.tahun}</span>}
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Info label="Penanggung Jawab" value={k.penanggung_jawab} />
              <Info label="Deadline" value={k.deadline ? new Date(k.deadline).toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" }) : "—"} />
              <Info label="Update Terakhir" value={k.last_update ? new Date(k.last_update).toLocaleString("id-ID") : "—"} />
              <Info label="Target" value={k.has_target ? k.target.toLocaleString("id-ID") : "Belum ada target"} />
              <Info label="Realisasi" value={k.realisasi.toLocaleString("id-ID")} />
              <Info label="Progress" value={k.has_target ? `${k.persentase}%` : "Belum ada target"} />
              <Info label={`Jumlah ${k.level_wilayah}`} value={`${k.jumlah_wilayah} ${k.level_wilayah}`} />
              <Info label="Jumlah Petugas" value={`${k.jumlah_petugas}`} />
              <Info label="Jenis Wilayah" value={k.level_wilayah} />
            </div>
          </section>

          {wilayah.length > 0 && (
            <section className="rounded-2xl border border-border bg-card p-6 shadow-soft">
              <h2 className="text-base font-semibold">Progress per {k.level_wilayah}</h2>
              <div className="mt-4 h-72">
                <TargetRealisasiChart
                  labels={wilayah.map((w) => w.nama_wilayah ?? "—")}
                  target={wilayah.map((w) => Number(w.target ?? 0))}
                  realisasi={wilayah.map((w) => Number(w.realisasi ?? 0))}
                />
              </div>
              <div className="mt-6 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-xs uppercase text-muted-foreground">
                    <tr><th className="px-3 py-2 text-left">{k.level_wilayah}</th><th className="px-3 py-2 text-right">Target</th><th className="px-3 py-2 text-right">Realisasi</th><th className="px-3 py-2 text-right">Progress</th><th className="px-3 py-2 text-left">Status</th></tr>
                  </thead>
                  <tbody>
                    {wilayah.map((w, i) => (
                      <tr key={i} className="border-t border-border">
                        <td className="px-3 py-2 font-medium">{w.nama_wilayah ?? "—"}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{Number(w.target ?? 0).toLocaleString("id-ID")}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{Number(w.realisasi ?? 0).toLocaleString("id-ID")}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{w.persentase != null ? `${Math.round(Number(w.persentase))}%` : "—"}</td>
                        <td className="px-3 py-2 text-xs">{w.status ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {petugas.length > 0 && (
            <section className="rounded-2xl border border-border bg-card p-6 shadow-soft">
              <h2 className="text-base font-semibold">Daftar Petugas ({petugas.length})</h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-xs uppercase text-muted-foreground">
                    <tr><th className="px-3 py-2 text-left">Petugas</th><th className="px-3 py-2 text-left">Wilayah</th><th className="px-3 py-2 text-right">Target</th><th className="px-3 py-2 text-right">Realisasi</th><th className="px-3 py-2 text-right">%</th><th className="px-3 py-2 text-left">Status</th><th className="px-3 py-2 text-left">No HP</th></tr>
                  </thead>
                  <tbody>
                    {petugas.map((p, i) => (
                      <tr key={i} className="border-t border-border">
                        <td className="px-3 py-2 font-medium">{p.nama_petugas ?? "—"}</td>
                        <td className="px-3 py-2">{p.wilayah_tugas ?? "—"}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{Number(p.target ?? 0).toLocaleString("id-ID")}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{Number(p.realisasi ?? 0).toLocaleString("id-ID")}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{p.persentase != null ? `${Math.round(Number(p.persentase))}%` : "—"}</td>
                        <td className="px-3 py-2 text-xs">{p.status ?? "—"}</td>
                        <td className="px-3 py-2 text-xs">{p.no_hp ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-border bg-card p-6 shadow-soft">
            <h2 className="text-base font-semibold flex items-center gap-2"><FileText className="h-4 w-4" /> Dokumentasi</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Dokumentasi terkait kegiatan ini akan ditampilkan pada fase berikutnya (integrasi file Google Drive).
            </p>
          </section>

          <section className="rounded-2xl border border-border bg-card p-6 shadow-soft">
            <h2 className="text-base font-semibold">Riwayat Sinkronisasi</h2>
            {history.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">Belum ada riwayat.</p>
            ) : (
              <ul className="mt-3 divide-y divide-border text-sm">
                {history.map((h, i) => (
                  <li key={i} className="flex items-center justify-between py-2">
                    <div className="min-w-0">
                      <p className="font-medium">{new Date(h.waktu).toLocaleString("id-ID")}</p>
                      {h.pesan_error && <p className="text-xs text-destructive truncate">{h.pesan_error}</p>}
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      <span>{h.durasi_ms ? `${h.durasi_ms} ms` : "—"}</span>
                      <span className={cn("rounded-full px-2 py-0.5 font-semibold", h.status === "success" ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive")}>
                        {h.status}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-muted/30 p-4">
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-semibold">{value}</p>
    </div>
  );
}