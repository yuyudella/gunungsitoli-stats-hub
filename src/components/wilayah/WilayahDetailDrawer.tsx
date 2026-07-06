import { useNavigate } from "@tanstack/react-router";
import { MapPin, ClipboardList, ChevronRight, Users } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { statusTone } from "@/components/dashboard/KegiatanCard";
import { cn } from "@/lib/utils";
import type { WilayahAggregate } from "@/lib/wilayah.functions";

export function WilayahDetailDrawer({
  wilayah,
  onClose,
}: {
  wilayah: WilayahAggregate | null;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  return (
    <Sheet open={!!wilayah} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
        {wilayah && (
          <>
            <SheetHeader>
              <div className="flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary/10 text-primary">
                  <MapPin className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <SheetTitle className="truncate">{wilayah.nama}</SheetTitle>
                  <p className="text-xs text-muted-foreground">Profil {wilayah.level}</p>
                </div>
              </div>
            </SheetHeader>

            <div className="mt-4 space-y-4">
              <div className="rounded-xl border border-border bg-card p-3">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Progress Keseluruhan</span>
                  <span className="font-semibold text-foreground tabular-nums">{wilayah.progres}%</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${wilayah.progres}%` }} />
                </div>
                <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
                  <span>Realisasi <strong className="text-foreground">{wilayah.realisasi.toLocaleString("id-ID")}</strong></span>
                  <span>Target <strong className="text-foreground">{wilayah.target.toLocaleString("id-ID")}</strong></span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <MiniStat label="Status" value={
                  <span className={cn("inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold", statusTone(wilayah.status))}>{wilayah.status}</span>
                } />
                <MiniStat label="Petugas" value={<span className="tabular-nums">{wilayah.jumlah_petugas}</span>} />
                <MiniStat label="Kegiatan" value={<span className="tabular-nums">{wilayah.jumlah_kegiatan}</span>} />
              </div>

              <div className="rounded-xl border border-border bg-card p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <ClipboardList className="h-3.5 w-3.5" /> Kegiatan di wilayah ini
                  </span>
                  <span className="text-[11px] text-muted-foreground tabular-nums">{wilayah.kegiatan_detail.length}</span>
                </div>
                {wilayah.kegiatan_detail.length === 0 ? (
                  <p className="text-xs italic text-muted-foreground">Belum ada kegiatan.</p>
                ) : (
                  <ul className="space-y-2">
                    {wilayah.kegiatan_detail.map((k) => (
                      <li key={k.id}>
                        <button
                          type="button"
                          onClick={() => { onClose(); navigate({ to: "/kegiatan/$id", params: { id: k.id } }); }}
                          className="group w-full rounded-lg border border-border bg-background p-2.5 text-left transition hover:-translate-y-[1px] hover:border-primary/50 hover:shadow-soft"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="line-clamp-2 text-sm font-medium text-foreground group-hover:text-primary">
                              {k.nama}
                            </p>
                            <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
                          </div>
                          <div className="mt-2 flex items-center gap-2">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                              <div className="h-full rounded-full bg-primary" style={{ width: `${k.progres}%` }} />
                            </div>
                            <span className="w-9 text-[11px] font-semibold tabular-nums">{k.progres}%</span>
                          </div>
                          <div className="mt-2 flex items-center gap-2 text-[11px]">
                            <span className={cn("inline-block rounded-full border px-2 py-0.5 font-semibold", statusTone(k.status))}>{k.status}</span>
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <DrawerList
                icon={<Users className="h-3.5 w-3.5" />}
                title="Petugas"
                count={wilayah.petugas_names.length}
                items={wilayah.petugas_names}
              />
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function MiniStat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-card px-2.5 py-2">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <div className="mt-0.5 text-sm font-semibold">{value}</div>
    </div>
  );
}

function DrawerList({ icon, title, count, items }: {
  icon: React.ReactNode; title: string; count: number; items: string[];
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
          {icon} {title}
        </span>
        <span className="text-[11px] text-muted-foreground tabular-nums">{count}</span>
      </div>
      {items.length === 0 ? (
        <p className="text-xs italic text-muted-foreground">Belum ada data.</p>
      ) : (
        <ul className="max-h-56 space-y-1 overflow-y-auto pr-1 text-xs">
          {items.map((it) => (
            <li key={it} className="rounded-md border border-border bg-background px-2 py-1.5 text-foreground">
              {it}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}