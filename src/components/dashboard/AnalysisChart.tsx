import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar } from "react-chartjs-2";
import { BarChart3, ChevronDown, Search, X, Check } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { getAnalysisData, type AnalysisData } from "@/lib/analysis.functions";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

type Mode = "kegiatan" | "wilayah" | "petugas";
const MAX_ITEMS = 10;

/* -------- Multi Select -------- */
function MultiSelect({
  label,
  options,
  value,
  onChange,
  placeholder = "Semua",
}: {
  label: string;
  options: string[];
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
}) {
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const n = q.trim().toLowerCase();
    return n ? options.filter((o) => o.toLowerCase().includes(n)) : options;
  }, [options, q]);
  const summary =
    value.length === 0 ? placeholder : value.length === 1 ? value[0] : `${value.length} dipilih`;
  const toggle = (o: string) =>
    onChange(value.includes(o) ? value.filter((v) => v !== o) : [...value, o]);

  return (
    <div className="min-w-0 flex-1">
      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </label>
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-transparent px-3 text-sm shadow-sm transition hover:border-primary/50"
          >
            <span className={cn("truncate", value.length === 0 && "text-muted-foreground")}>
              {summary}
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-72 p-0" align="start">
          <div className="border-b border-border p-2">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari…"
                className="h-8 w-full rounded-md border border-border bg-transparent pl-7 pr-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary/40"
              />
            </div>
            {value.length > 0 && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
              >
                <X className="h-3 w-3" /> Hapus pilihan ({value.length})
              </button>
            )}
          </div>
          <ul className="max-h-64 overflow-y-auto py-1">
            {filtered.length === 0 && (
              <li className="px-3 py-4 text-center text-xs text-muted-foreground">
                Tidak ada opsi.
              </li>
            )}
            {filtered.map((o) => {
              const on = value.includes(o);
              return (
                <li key={o}>
                  <button
                    type="button"
                    onClick={() => toggle(o)}
                    className={cn(
                      "flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs transition hover:bg-muted",
                      on && "text-primary",
                    )}
                  >
                    <span
                      className={cn(
                        "grid h-4 w-4 shrink-0 place-items-center rounded border",
                        on ? "border-primary bg-primary text-primary-foreground" : "border-border",
                      )}
                    >
                      {on && <Check className="h-3 w-3" />}
                    </span>
                    <span className="truncate">{o}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </PopoverContent>
      </Popover>
    </div>
  );
}

function SingleSelect({
  label,
  options,
  value,
  onChange,
  allLabel = "Semua",
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
  allLabel?: string;
}) {
  return (
    <div className="min-w-0 flex-1">
      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-9 text-sm">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__all__">{allLabel}</SelectItem>
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/* -------- Main -------- */
export function AnalysisChart() {
  const navigate = useNavigate();
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["analysis"],
    queryFn: () => getAnalysisData(),
    staleTime: 60_000,
  });

  const [mode, setMode] = useState<Mode>("kegiatan");

  // Filters
  const [kegSingle, setKegSingle] = useState<string>("__all__"); // kegiatan mode
  const [kegSingleId, setKegSingleId] = useState<string>("__all__"); // wilayah/petugas mode
  const [selWilayah, setSelWilayah] = useState<string[]>([]);
  const [selPetugas, setSelPetugas] = useState<string[]>([]);
  const [wilLevel, setWilLevel] = useState<string>("__auto__");
  const [wilSingle, setWilSingle] = useState<string>("__all__");

  const bars = useMemo(() => computeBars({
    data, mode, kegSingle, kegSingleId, selWilayah, selPetugas, wilLevel, wilSingle,
  }), [data, mode, kegSingle, kegSingleId, selWilayah, selPetugas, wilLevel, wilSingle]);

  const onClickBar = (index: number) => {
    const b = bars.items[index];
    if (!b) return;
    if (mode === "kegiatan") {
      // klik wilayah → Monitoring Wilayah dengan filter
      navigate({ to: "/wilayah", search: { q: b.label } as never });
    } else if (mode === "wilayah") {
      // klik kegiatan → Detail Kegiatan
      if (b.kegiatan_id) navigate({ to: "/kegiatan/$id", params: { id: b.kegiatan_id } });
    } else if (mode === "petugas") {
      if (selPetugas.length === 1 && b.kegiatan_id) {
        navigate({ to: "/kegiatan/$id", params: { id: b.kegiatan_id } });
      } else {
        // Filter ke satu petugas → grafik akan berubah otomatis
        setSelPetugas([b.label]);
      }
    }
  };

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-soft">
      {/* Header */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-[18px] font-semibold leading-tight">Grafik Analisis Interaktif</h2>
          <p className="text-xs text-muted-foreground">
            Analisis realisasi berdasarkan kegiatan, wilayah, atau petugas.
          </p>
        </div>
        <ModeSwitch mode={mode} onChange={setMode} />
      </div>

      {/* Filters (kontekstual) */}
      <div className="mb-4 flex flex-col gap-3 rounded-lg border border-border/60 bg-muted/30 p-3 sm:flex-row sm:flex-wrap">
        {mode === "kegiatan" && (
          <>
            <SingleSelect
              label="Kegiatan"
              options={(data?.kegiatan ?? []).map((k) => k.nama)}
              value={kegSingle}
              onChange={setKegSingle}
              allLabel="Semua Kegiatan"
            />
            <MultiSelect
              label="Wilayah"
              options={data?.facets.wilayah ?? []}
              value={selWilayah}
              onChange={setSelWilayah}
              placeholder="Semua Wilayah"
            />
            <MultiSelect
              label="Petugas"
              options={data?.facets.petugas ?? []}
              value={selPetugas}
              onChange={setSelPetugas}
              placeholder="Semua Petugas"
            />
          </>
        )}
        {mode === "wilayah" && (
          <>
            <SingleSelect
              label="Level Wilayah"
              options={data?.facets.levels ?? []}
              value={wilLevel}
              onChange={setWilLevel}
              allLabel="Otomatis"
            />
            <SingleSelect
              label="Wilayah"
              options={wilOptionsByLevel(data, wilLevel)}
              value={wilSingle}
              onChange={setWilSingle}
              allLabel="Semua Wilayah"
            />
            <MultiSelect
              label="Petugas (opsional)"
              options={data?.facets.petugas ?? []}
              value={selPetugas}
              onChange={setSelPetugas}
              placeholder="Semua Petugas"
            />
          </>
        )}
        {mode === "petugas" && (
          <>
            <MultiSelect
              label="Petugas"
              options={data?.facets.petugas ?? []}
              value={selPetugas}
              onChange={setSelPetugas}
              placeholder="Semua Petugas"
            />
            <SingleSelect
              label="Kegiatan"
              options={(data?.kegiatan ?? []).map((k) => k.nama)}
              value={kegSingleId}
              onChange={setKegSingleId}
              allLabel="Semua Kegiatan"
            />
            <MultiSelect
              label="Wilayah (opsional)"
              options={data?.facets.wilayah ?? []}
              value={selWilayah}
              onChange={setSelWilayah}
              placeholder="Semua Wilayah"
            />
          </>
        )}
      </div>

      {/* Chart area */}
      <div className="min-h-[360px]">
        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-6 w-full" />
            ))}
          </div>
        ) : bars.items.length === 0 ? (
          <EmptyChart />
        ) : (
          <>
            <div className={cn("transition-opacity", isFetching && "opacity-70")}
                 style={{ height: Math.max(360, bars.items.length * 32 + 40) }}>
              <Bar
                data={{
                  labels: bars.items.map((b) => trim(b.label)),
                  datasets: [
                    {
                      label: "Realisasi (%)",
                      data: bars.items.map((b) => b.pct),
                      backgroundColor: bars.items.map((_, i) => {
                        const t = 1 - i / Math.max(bars.items.length - 1, 1);
                        const alpha = 0.4 + 0.55 * t;
                        return `rgba(245, 158, 11, ${alpha.toFixed(2)})`;
                      }),
                      hoverBackgroundColor: "#F59E0B",
                      borderRadius: 6,
                      borderSkipped: false,
                    },
                  ],
                }}
                options={{
                  indexAxis: "y",
                  responsive: true,
                  maintainAspectRatio: false,
                  onClick: (_e, els) => {
                    const el = els?.[0];
                    if (el) onClickBar(el.index);
                  },
                  plugins: {
                    legend: { display: false },
                    tooltip: {
                      callbacks: {
                        title: (items) => {
                          const b = bars.items[items[0].dataIndex];
                          return b?.label ?? "";
                        },
                        label: (ctx) => {
                          const b = bars.items[ctx.dataIndex];
                          if (!b) return "";
                          const out = [
                            `Progress: ${b.pct}%`,
                            `Target: ${b.target.toLocaleString("id-ID")}`,
                            `Realisasi: ${b.realisasi.toLocaleString("id-ID")}`,
                            `Status: ${b.status}`,
                          ];
                          if (b.pj) out.push(`PJ: ${b.pj}`);
                          return out;
                        },
                      },
                    },
                  },
                  scales: {
                    x: {
                      beginAtZero: true,
                      max: 100,
                      grid: { color: "rgba(148,163,184,0.2)" },
                      ticks: { callback: (v) => `${v}%` },
                    },
                    y: {
                      grid: { display: false },
                      ticks: { autoSkip: false, font: { size: 11 } },
                    },
                  },
                }}
              />
            </div>
            {bars.overflow > 0 && (
              <p className="mt-2 text-right text-[11px] text-muted-foreground">
                +{bars.overflow} {mode === "petugas" ? "petugas" : mode === "wilayah" ? "kegiatan" : "wilayah"} lainnya tidak ditampilkan
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function trim(s: string) {
  return s.length > 34 ? s.slice(0, 32) + "…" : s;
}

function ModeSwitch({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  const items: { key: Mode; label: string }[] = [
    { key: "kegiatan", label: "Kegiatan" },
    { key: "wilayah", label: "Wilayah" },
    { key: "petugas", label: "Petugas" },
  ];
  return (
    <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-xs">
      {items.map((it) => (
        <button
          key={it.key}
          type="button"
          onClick={() => onChange(it.key)}
          className={cn(
            "rounded-md px-3 py-1.5 font-semibold transition",
            mode === it.key
              ? "bg-primary text-primary-foreground shadow-soft"
              : "text-muted-foreground hover:bg-muted",
          )}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

function EmptyChart() {
  return (
    <div className="flex h-[320px] flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-muted/20 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-full bg-primary/10 text-primary">
        <BarChart3 className="h-6 w-6" />
      </div>
      <p className="text-sm font-medium text-foreground">Tidak ada data yang sesuai dengan filter.</p>
      <p className="text-xs text-muted-foreground">Ubah atau atur ulang filter untuk melihat grafik.</p>
    </div>
  );
}

function wilOptionsByLevel(data: AnalysisData | undefined, level: string): string[] {
  if (!data) return [];
  const rows = level === "__auto__" ? data.wilayahRows : data.wilayahRows.filter((r) => r.level === level);
  return Array.from(new Set(rows.map((r) => r.wilayah))).sort();
}

/* -------- Bars computation -------- */
interface BarItem {
  label: string;
  pct: number;
  target: number;
  realisasi: number;
  status: string;
  pj?: string;
  kegiatan_id?: string;
}

function aggregate(
  entries: Array<{ key: string; pct: number; target: number; realisasi: number; status: string; pj?: string; kegiatan_id?: string }>,
): BarItem[] {
  const map = new Map<string, { target: number; realisasi: number; pctSum: number; pctCount: number; status: string; pj?: string; kegiatan_id?: string }>();
  for (const e of entries) {
    const cur = map.get(e.key) ?? { target: 0, realisasi: 0, pctSum: 0, pctCount: 0, status: e.status, pj: e.pj, kegiatan_id: e.kegiatan_id };
    cur.target += e.target;
    cur.realisasi += e.realisasi;
    cur.pctSum += e.pct;
    cur.pctCount += 1;
    map.set(e.key, cur);
  }
  return Array.from(map.entries()).map(([label, v]) => {
    const pct = v.target > 0
      ? Math.min(100, Math.round((v.realisasi / v.target) * 100))
      : v.pctCount > 0
        ? Math.round(v.pctSum / v.pctCount)
        : 0;
    return {
      label,
      pct,
      target: v.target,
      realisasi: v.realisasi,
      status: v.status,
      pj: v.pj,
      kegiatan_id: v.kegiatan_id,
    };
  });
}

function computeBars(args: {
  data: AnalysisData | undefined;
  mode: Mode;
  kegSingle: string;
  kegSingleId: string;
  selWilayah: string[];
  selPetugas: string[];
  wilLevel: string;
  wilSingle: string;
}): { items: BarItem[]; overflow: number } {
  const { data, mode, kegSingle, kegSingleId, selWilayah, selPetugas, wilLevel, wilSingle } = args;
  if (!data) return { items: [], overflow: 0 };

  let items: BarItem[] = [];

  if (mode === "kegiatan") {
    // Bar per wilayah (dari kegiatan terpilih atau semua)
    let rows = data.wilayahRows;
    if (kegSingle !== "__all__") rows = rows.filter((r) => r.kegiatan_nama === kegSingle);
    if (selWilayah.length) rows = rows.filter((r) => selWilayah.includes(r.wilayah));
    if (selPetugas.length) {
      const pRows = data.petugasRows.filter((p) => selPetugas.includes(p.petugas));
      const wSet = new Set(pRows.map((p) => p.wilayah_tugas).filter(Boolean));
      rows = rows.filter((r) => wSet.size === 0 || wSet.has(r.wilayah));
    }
    items = aggregate(
      rows.map((r) => ({
        key: r.wilayah,
        pct: r.pct,
        target: r.target,
        realisasi: r.realisasi,
        status: r.status,
        pj: r.penanggung_jawab,
      })),
    ).sort((a, b) => b.pct - a.pct);
  } else if (mode === "wilayah") {
    // Bar per kegiatan yang relevan terhadap wilayah/level
    let rows = data.wilayahRows;
    if (wilLevel !== "__auto__") rows = rows.filter((r) => r.level === wilLevel);
    if (wilSingle !== "__all__") rows = rows.filter((r) => r.wilayah === wilSingle);
    if (selPetugas.length) {
      const kSet = new Set(
        data.petugasRows.filter((p) => selPetugas.includes(p.petugas)).map((p) => p.kegiatan_id),
      );
      rows = rows.filter((r) => kSet.has(r.kegiatan_id));
    }
    items = aggregate(
      rows.map((r) => ({
        key: r.kegiatan_nama,
        pct: r.pct,
        target: r.target,
        realisasi: r.realisasi,
        status: r.status,
        pj: r.penanggung_jawab,
        kegiatan_id: r.kegiatan_id,
      })),
    ).sort((a, b) => b.pct - a.pct);
  } else {
    // petugas
    let rows = data.petugasRows;
    if (kegSingleId !== "__all__") rows = rows.filter((r) => r.kegiatan_nama === kegSingleId);
    if (selWilayah.length) rows = rows.filter((r) => selWilayah.some((w) => r.wilayah_tugas.toLowerCase().includes(w.toLowerCase())));
    if (selPetugas.length) rows = rows.filter((r) => selPetugas.includes(r.petugas));

    if (selPetugas.length === 1) {
      // grafik kegiatan yang dikerjakan petugas tersebut
      items = aggregate(
        rows.map((r) => ({
          key: r.kegiatan_nama,
          pct: r.pct,
          target: r.target,
          realisasi: r.realisasi,
          status: r.status,
          pj: r.penanggung_jawab,
          kegiatan_id: r.kegiatan_id,
        })),
      ).sort((a, b) => b.pct - a.pct);
    } else {
      items = aggregate(
        rows.map((r) => ({
          key: r.petugas,
          pct: r.pct,
          target: r.target,
          realisasi: r.realisasi,
          status: r.status,
          pj: r.penanggung_jawab,
        })),
      ).sort((a, b) => b.pct - a.pct);
    }
  }

  const total = items.length;
  const sliced = items.slice(0, MAX_ITEMS);
  return { items: sliced, overflow: Math.max(0, total - sliced.length) };
}