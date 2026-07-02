import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Cloud, ExternalLink, Loader2, RefreshCw, XCircle } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { AuthGate } from "@/components/common/AuthGate";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { getDiagnostics, runSync } from "@/lib/sync.functions";
import { CardSkeleton } from "@/components/common/Skeletons";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/sinkronisasi")({
  head: () => ({
    meta: [
      { title: "Sinkronisasi — BAGA" },
      { name: "description", content: "Sinkronisasi data dari Google Drive dan Google Sheets." },
    ],
  }),
  component: SinkronisasiPage,
});

function SinkronisasiPage() {
  return (
    <AuthGate>
      <SinkronisasiInner />
    </AuthGate>
  );
}

function SinkronisasiInner() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["diagnostics"],
    queryFn: () => getDiagnostics(),
  });
  const mut = useMutation({
    mutationFn: () => runSync(),
    onMutate: () => setBusy(true),
    onSettled: () => setBusy(false),
    onSuccess: (s) => {
      toast.success(`Sinkronisasi ${s.status}: ${s.valid} valid, ${s.invalid} invalid, ${s.archived} diarsipkan`);
      qc.invalidateQueries({ queryKey: ["diagnostics"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["wilayah-agg"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const lastRunAt = data?.lastRun.at;
  const apisOk = !!data && data.serviceAccount.ok && data.accessToken.ok && data.driveApi.ok && data.sheetsApi.ok;
  const driveTotal = data?.drive.total ?? 0;
  const driveOk = !!data?.drive.ok;
  const cacheTotal = data?.counts.total ?? 0;
  const drift = driveOk ? driveTotal - cacheTotal : 0;

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Sinkronisasi Data"
        description="Tarik data terbaru dari Google Drive & Google Sheets."
        icon={<RefreshCw className="h-5 w-5" />}
        actions={
          <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={cn("mr-2 h-4 w-4", isFetching && "animate-spin")} /> Refresh
          </Button>
        }
      />

      {isLoading || !data ? (
        <CardSkeleton />
      ) : (
        <div className="space-y-6">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
              <div className="min-w-0">
                <h2 className="text-base font-semibold">Status Integrasi</h2>
                <p className={cn("mt-1 flex items-center gap-1.5 text-xs", apisOk ? "text-success" : "text-destructive")}>
                  {apisOk ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                  {apisOk ? "Google Drive & Sheets terhubung" : "Periksa konfigurasi pada halaman Diagnostik"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Terakhir disinkron: {lastRunAt ? new Date(lastRunAt).toLocaleString("id-ID") : "Belum pernah"}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Cloud className="h-3.5 w-3.5" />
                  {driveOk
                    ? `Google Drive: ${driveTotal} spreadsheet terdeteksi live di folder terhubung`
                    : `Google Drive: ${data?.drive.error ?? "tidak dapat diakses"}`}
                </p>
                {driveOk && drift !== 0 && (
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-warning">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {drift > 0
                      ? `${drift} spreadsheet baru di Drive belum tersinkron ke cache.`
                      : `${Math.abs(drift)} spreadsheet ada di cache tapi tidak ditemukan di Drive.`}
                  </p>
                )}
              </div>
              <Button disabled={busy} onClick={() => mut.mutate()}>
                {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                Sinkronkan Sekarang
              </Button>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5 text-center">
              <Stat label="Total di Drive" value={driveTotal} tone={driveOk ? "primary" : "muted"} />
              <Stat label="Total (cache)" value={data.counts.total} />
              <Stat label="Valid" value={data.counts.valid} tone="success" />
              <Stat label="Invalid" value={data.counts.invalid} tone="destructive" />
              <Stat label="Diarsipkan" value={data.counts.archived} tone="muted" />
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button asChild variant="outline" size="sm">
                <Link to="/diagnostik">
                  Buka Diagnostik <ExternalLink className="ml-2 h-3.5 w-3.5" />
                </Link>
              </Button>
              <p className="text-xs text-muted-foreground">
                Untuk pemantauan rinci per spreadsheet dan log error, gunakan halaman Diagnostik.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, tone = "primary" }: { label: string; value: number; tone?: "primary" | "success" | "destructive" | "muted" }) {
  const tones = {
    primary: "text-primary",
    success: "text-success",
    destructive: "text-destructive",
    muted: "text-muted-foreground",
  };
  return (
    <div className="rounded-xl border border-border bg-muted/30 p-4">
      <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-2xl font-bold tabular-nums", tones[tone])}>{value}</p>
    </div>
  );
}