import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Search, ClipboardList, User, MapPin, Calendar, Hash, Activity } from "lucide-react";
import { getDashboardData } from "@/lib/dashboard.functions";
import { cn } from "@/lib/utils";
import { useWilayahDrawer } from "@/components/wilayah/WilayahDrawerProvider";

type Hit = {
  kind: "kegiatan" | "pj" | "petugas" | "wilayah" | "tahun" | "status";
  label: string;
  sub?: string;
  to: () => void;
};

export function GlobalSearch() {
  const navigate = useNavigate();
  const { openWilayah } = useWilayahDrawer();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);

  const { data } = useQuery({ queryKey: ["dashboard"], queryFn: () => getDashboardData() });

  const hits = useMemo<Hit[]>(() => {
    const term = q.trim().toLowerCase();
    if (!term || !data) return [];
    const out: Hit[] = [];
    // Kegiatan
    for (const k of data.kegiatan) {
      const hay = [k.nama, String(k.tahun ?? ""), k.id].join(" ").toLowerCase();
      if (hay.includes(term)) {
        out.push({
          kind: "kegiatan",
          label: k.nama,
          sub: `${k.tahun ?? "—"} • ${k.penanggung_jawab}`,
          to: () => navigate({ to: "/kegiatan/$id", params: { id: k.id } }),
        });
      }
      if (out.length >= 30) break;
    }
    // PJ
    const pjSeen = new Set<string>();
    for (const pj of data.facets.penanggungJawab) {
      if (pj.toLowerCase().includes(term) && !pjSeen.has(pj)) {
        pjSeen.add(pj);
        const first = data.kegiatan.find((k) => k.penanggung_jawab === pj);
        out.push({
          kind: "pj", label: pj, sub: "Penanggung Jawab",
          to: () => first ? navigate({ to: "/kegiatan/$id", params: { id: first.id } }) : navigate({ to: "/kegiatan" }),
        });
      }
      if (out.length >= 40) break;
    }
    // Petugas
    for (const p of data.facets.petugas) {
      if (p.toLowerCase().includes(term)) {
        const first = data.kegiatan.find((k) => k.petugas_names.includes(p));
        out.push({
          kind: "petugas", label: p, sub: "Petugas",
          to: () => first ? navigate({ to: "/kegiatan/$id", params: { id: first.id } }) : navigate({ to: "/kegiatan" }),
        });
      }
      if (out.length >= 60) break;
    }
    // Wilayah
    for (const w of data.facets.wilayah) {
      if (w.toLowerCase().includes(term)) {
        out.push({
          kind: "wilayah", label: w, sub: "Wilayah",
          to: () => openWilayah(w),
        });
      }
      if (out.length >= 80) break;
    }
    // Tahun
    for (const t of data.facets.tahun) {
      if (String(t).includes(term)) {
        out.push({
          kind: "tahun", label: String(t), sub: "Tahun",
          to: () => navigate({ to: "/kegiatan" }),
        });
      }
    }
    // Status
    for (const s of data.facets.status) {
      if (s.toLowerCase().includes(term)) {
        out.push({
          kind: "status", label: s, sub: "Status Kegiatan",
          to: () => navigate({ to: "/kegiatan" }),
        });
      }
    }
    return out.slice(0, 80);
  }, [q, data, navigate, openWilayah]);

  // Group by kind for display
  const grouped = useMemo(() => {
    const map = new Map<Hit["kind"], Hit[]>();
    for (const h of hits) {
      const arr = map.get(h.kind) ?? [];
      arr.push(h);
      map.set(h.kind, arr);
    }
    return Array.from(map.entries());
  }, [hits]);

  // Flatten for keyboard nav
  const flat = useMemo(() => grouped.flatMap(([, arr]) => arr), [grouped]);

  useEffect(() => { setActiveIdx(0); }, [q]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  return (
    <div ref={wrapRef} className="relative ml-auto hidden max-w-md flex-1 md:block">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <input
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setActiveIdx((i) => Math.min(flat.length - 1, i + 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActiveIdx((i) => Math.max(0, i - 1)); }
          else if (e.key === "Enter") {
            const hit = flat[activeIdx];
            if (hit) { hit.to(); setOpen(false); setQ(""); }
          } else if (e.key === "Escape") setOpen(false);
        }}
        placeholder="Cari kegiatan, PJ, petugas, wilayah, tahun…"
        className="h-10 w-full rounded-lg border border-input bg-muted/40 pl-9 pr-3 text-sm outline-none transition focus:border-ring focus:bg-background focus:shadow-soft"
      />
      {open && q.trim() !== "" && (
        <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-40 max-h-[60vh] overflow-y-auto rounded-xl border border-border bg-popover p-2 text-sm shadow-soft-lg">
          {hits.length === 0 ? (
            <div className="px-3 py-4 text-center text-muted-foreground">Tidak ada hasil untuk "{q}".</div>
          ) : (
            grouped.map(([kind, arr]) => (
              <div key={kind} className="mb-1">
                <p className="px-2 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {kindLabel(kind)} ({arr.length})
                </p>
                <ul>
                  {arr.slice(0, 8).map((h) => {
                    const idx = flat.indexOf(h);
                    const isActive = idx === activeIdx;
                    return (
                      <li key={`${h.kind}-${h.label}-${idx}`}>
                        <button
                          type="button"
                          onMouseEnter={() => setActiveIdx(idx)}
                          onClick={() => { h.to(); setOpen(false); setQ(""); }}
                          className={cn(
                            "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition",
                            isActive ? "bg-primary/10 text-foreground" : "hover:bg-muted",
                          )}
                        >
                          <KindIcon kind={h.kind} />
                          <span className="min-w-0 flex-1 truncate font-medium">{h.label}</span>
                          {h.sub && <span className="shrink-0 text-[10px] text-muted-foreground">{h.sub}</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function kindLabel(k: Hit["kind"]) {
  return k === "kegiatan" ? "Kegiatan"
    : k === "pj" ? "Penanggung Jawab"
    : k === "petugas" ? "Petugas"
    : k === "wilayah" ? "Wilayah"
    : k === "status" ? "Status"
    : "Tahun";
}

function KindIcon({ kind }: { kind: Hit["kind"] }) {
  const cls = "h-3.5 w-3.5 shrink-0 text-primary";
  if (kind === "kegiatan") return <ClipboardList className={cls} />;
  if (kind === "pj") return <User className={cls} />;
  if (kind === "petugas") return <User className={cls} />;
  if (kind === "wilayah") return <MapPin className={cls} />;
  if (kind === "tahun") return <Calendar className={cls} />;
  if (kind === "status") return <Activity className={cls} />;
  return <Hash className={cls} />;
}