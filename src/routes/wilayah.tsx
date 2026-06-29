import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Inbox, Map, MapPin, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { getWilayahAggregate } from "@/lib/wilayah.functions";

export const Route = createFileRoute("/wilayah")({
  head: () => ({
    meta: [
      { title: "Monitoring Wilayah — SIMOBPS" },
      { name: "description", content: "Monitoring progres kegiatan per wilayah kecamatan." },
    ],
  }),
  component: WilayahPage,
});

function WilayahPage() {
  const { data } = useQuery({ queryKey: ["wilayah-agg"], queryFn: () => getWilayahAggregate() });
  const all = data ?? [];
  const [q, setQ] = useState("");
  const [level, setLevel] = useState("");
  const levels = useMemo(() => Array.from(new Set(all.map((w) => w.level))).sort(), [all]);
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return all.filter((w) => {
      if (level && w.level !== level) return false;
      if (needle && !w.nama.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [all, q, level]);
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Monitoring Wilayah"
        description={`${list.length} wilayah ditemukan`}
        icon={<Map className="h-5 w-5" />}
      />
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-3 shadow-soft">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari wilayah… (mis. gunung, hilina, 001)"
            list="wilayah-all"
            className="h-9 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-sm outline-none focus:border-ring"
          />
          <datalist id="wilayah-all">
            {all.map((w) => <option key={`${w.level}-${w.nama}`} value={w.nama} />)}
          </datalist>
        </div>
        <select
          value={level}
          onChange={(e) => setLevel(e.target.value)}
          className="h-9 rounded-lg border border-input bg-background px-2 text-xs outline-none focus:border-ring"
        >
          <option value="">Level Wilayah: Semua</option>
          {levels.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
      </div>
      {list.length === 0 ? (
        <EmptyState icon={Inbox} title="Belum ada data wilayah" description="Jalankan sinkronisasi terlebih dahulu." />
      ) : (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((w) => (
          <div key={`${w.level}-${w.nama}`} className="rounded-2xl border border-border bg-card p-5 shadow-soft transition hover:-translate-y-0.5 hover:shadow-soft-lg">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">{w.level}</p>
                <h3 className="mt-1 truncate text-base font-semibold">{w.nama}</h3>
              </div>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <MapPin className="h-5 w-5" />
              </span>
            </div>
            <div className="mt-4">
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-muted-foreground">Progres</span>
                <span className="text-2xl font-bold text-foreground">{w.progres}%</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-gradient-to-r from-primary to-accent" style={{ width: `${w.progres}%` }} />
              </div>
              <div className="mt-2 flex justify-between text-[11px] text-muted-foreground">
                <span>Realisasi <span className="font-semibold text-foreground">{w.realisasi.toLocaleString("id-ID")}</span></span>
                <span>Target <span className="font-semibold text-foreground">{w.target.toLocaleString("id-ID")}</span></span>
              </div>
              <p className="mt-2 text-[10px] text-muted-foreground">{w.jumlah_kegiatan} kegiatan</p>
            </div>
          </div>
        ))}
      </div>
      )}
    </div>
  );
}