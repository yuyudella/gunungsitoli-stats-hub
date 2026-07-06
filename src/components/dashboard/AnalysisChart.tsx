import { useEffect, useMemo, useState } from "react";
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
import { useTheme } from "@/lib/theme";

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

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
  placeholder,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
  allLabel?: string;
  placeholder?: string;
}) {
  return (
    <div className="min-w-0 flex-1">
      <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-9 text-sm">
          <SelectValue placeholder={placeholder} />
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
  const { theme } = useTheme();
  // Warna teks selaras dengan design system BAGA (token foreground/muted-foreground).
  // Chart.js membutuhkan warna eksplisit sehingga kita memetakan token ke nilai konkret.
  const axisLabelColor = theme === "dark" ? "rgb(241, 245, 249)" : "rgb(30, 41, 59)";
  const axisTickColor = theme === "dark" ? "rgb(203, 213, 225)" : "rgb(71, 85, 105)";
  const gridColor = theme === "dark" ? "rgba(148,163,184,0.18)" : "rgba(148,163,184,0.25)";
  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["analysis"],
    queryFn: () => getAnalysisData(),
    staleTime: 60_000,
  });

  // Filters — hanya tiga: Kegiatan (single), Wilayah (multi), Petugas (multi)
  const [kegSingle, setKegSingle] = useState<string>("__all__");
  const [selWilayah, setSelWilayah] = useState<string[]>([]);
  const [selPetugas, setSelPetugas] = useState<string[]>([]);

  // Reset otomatis Wilayah & Petugas saat Kegiatan berubah
  useEffect(() => {
    setSelWilayah([]);
    setSelPetugas([]);
  }, [kegSingle]);

  // Opsi Wilayah — hanya wilayah yang dipakai kegiatan terpilih
  const wilayahOptions = useMemo(() => {
    if (!data) return [];
    const rows = kegSingle === "__all__"
      ? data.wilayahRows
      : data.wilayahRows.filter((r) => r.kegiatan_nama === kegSingle);
    return Array.from(new Set(rows.map((r) => r.wilayah))).sort();
  }, [data, kegSingle]);

  // Opsi Petugas — dipersempit oleh Kegiatan lalu oleh Wilayah
  const petugasOptions = useMemo(() => {
    if (!data) return [];
    let rows = data.petugasRows;
    if (kegSingle !== "__all__") rows = rows.filter((r) => r.kegiatan_nama === kegSingle);
    if (selWilayah.length) {
      rows = rows.filter((r) =>
        selWilayah.some((w) => r.wilayah_tugas.toLowerCase().includes(w.toLowerCase())),
      );
    }
    return Array.from(new Set(rows.map((r) => r.petugas))).sort();
  }, [data, kegSingle, selWilayah]);

  // Bersihkan pilihan yang tidak lagi valid ketika opsi menyempit
  useEffect(() => {
    setSelWilayah((prev) => prev.filter((v) => wilayahOptions.includes(v)));
  }, [wilayahOptions]);
  useEffect(() => {
    setSelPetugas((prev) => prev.filter((v) => petugasOptions.includes(v)));
  }, [petugasOptions]);

  const bars = useMemo(
    () => computeBars({ data, kegSingle, selWilayah, selPetugas }),
    [data, kegSingle, selWilayah, selPetugas],
  );

  const onClickBar = (index: number) => {
    const b = bars.items[index];
    if (!b) return;
    if (kegSingle === "__all__") {
      if (b.kegiatan_id) navigate({ to: "/kegiatan/$id", params: { id: b.kegiatan_id } });
    } else {
      navigate({ to: "/wilayah", search: { q: b.label } as never });
    }
  };

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-soft">
      {/* Header */}
      <div className="mb-4">
        <h2 className="text-[18px] font-semibold leading-tight">Grafik Analisis Interaktif</h2>
        <p className="text-xs text-muted-foreground">
          Pilih kegiatan untuk mempersempit wilayah dan petugas secara otomatis.
        </p>
      </div>

      {/* Filters dinamis — 3 dropdown */}
      <div className="mb-4 flex flex-col gap-3 rounded-lg border border-border/60 bg-muted/30 p-3 sm:flex-row sm:flex-wrap">
        <SingleSelect
          label="Kegiatan"
          options={(data?.kegiatan ?? []).map((k) => k.nama)}
          value={kegSingle}
          onChange={setKegSingle}
          allLabel="Semua Kegiatan"
        />
        <MultiSelect
          label="Wilayah"
          options={wilayahOptions}
          value={selWilayah}
          onChange={setSelWilayah}
          placeholder={kegSingle === "__all__" ? "Semua Wilayah" : "Wilayah pada kegiatan"}
        />
        <MultiSelect
          label="Petugas"
          options={petugasOptions}
          value={selPetugas}
          onChange={setSelPetugas}
          placeholder={
            kegSingle === "__all__"
              ? "Semua Petugas"
              : selWilayah.length
                ? "Petugas pada wilayah terpilih"
                : "Petugas pada kegiatan"
          }
        />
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
                      grid: { color: gridColor },
                      ticks: {
                        callback: (v) => `${v}%`,
                        color: axisTickColor,
                        font: { size: 11, weight: 500 },
                      },
                    },
                    y: {
                      grid: { display: false },
                      ticks: {
                        autoSkip: false,
                        color: axisLabelColor,
                        font: { size: 12, weight: 600 },
                      },
                    },
                  },
                }}
              />
            </div>
            {bars.overflow > 0 && (
              <p className="mt-2 text-right text-[11px] text-muted-foreground">
                +{bars.overflow} {kegSingle === "__all__" ? "kegiatan" : "wilayah"} lainnya tidak ditampilkan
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
  kegSingle: string;
  selWilayah: string[];
  selPetugas: string[];
}): { items: BarItem[]; overflow: number } {
  const { data, kegSingle, selWilayah, selPetugas } = args;
  if (!data) return { items: [], overflow: 0 };

  let items: BarItem[] = [];

  if (kegSingle !== "__all__") {
    // Kegiatan terpilih → bar per wilayah pada kegiatan itu
    let rows = data.wilayahRows;
    rows = rows.filter((r) => r.kegiatan_nama === kegSingle);
    if (selWilayah.length) rows = rows.filter((r) => selWilayah.includes(r.wilayah));
    if (selPetugas.length) {
      const pRows = data.petugasRows.filter(
        (p) => p.kegiatan_nama === kegSingle && selPetugas.includes(p.petugas),
      );
      const wSet = new Set(pRows.map((p) => p.wilayah_tugas).filter(Boolean));
      rows = rows.filter(
        (r) =>
          wSet.size === 0 ||
          Array.from(wSet).some((wt) => wt.toLowerCase().includes(r.wilayah.toLowerCase())),
      );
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
  } else {
    // Semua kegiatan → bar per kegiatan (aggregate wilayah rows)
    let rows = data.wilayahRows;
    if (selWilayah.length) rows = rows.filter((r) => selWilayah.includes(r.wilayah));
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
  }

  const total = items.length;
  const sliced = items.slice(0, MAX_ITEMS);
  return { items: sliced, overflow: Math.max(0, total - sliced.length) };
}