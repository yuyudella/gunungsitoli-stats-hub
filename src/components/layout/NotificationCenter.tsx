import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  Bell,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Info,
  RefreshCw,
  MapPin,
} from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { getDashboardData } from "@/lib/dashboard.functions";
import { cn } from "@/lib/utils";

type NotifType = "success" | "warning" | "error" | "info";
interface Notif {
  id: string;
  type: NotifType;
  title: string;
  desc: string;
  time: number;
  href?: { to: string; params?: Record<string, string> };
}

const READ_KEY = "baga:notif:read";

function loadRead(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(READ_KEY);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw) as string[]);
  } catch { return new Set(); }
}
function saveRead(s: Set<string>) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(READ_KEY, JSON.stringify(Array.from(s)));
}

function relTime(ts: number): string {
  const diff = Date.now() - ts;
  const m = Math.floor(diff / 60000);
  if (m < 1) return "Baru saja";
  if (m < 60) return `${m} menit lalu`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} jam lalu`;
  const d = Math.floor(h / 24);
  if (d === 1) return "Kemarin";
  if (d < 7) return `${d} hari lalu`;
  return new Date(ts).toLocaleDateString("id-ID", { day: "2-digit", month: "short" });
}

const ICON: Record<NotifType, typeof Bell> = {
  success: CheckCircle2,
  warning: AlertTriangle,
  error: XCircle,
  info: Info,
};
const TONE: Record<NotifType, string> = {
  success: "bg-success/10 text-success",
  warning: "bg-warning/15 text-warning-foreground",
  error: "bg-destructive/10 text-destructive",
  info: "bg-muted text-muted-foreground",
};

export function NotificationCenter() {
  const navigate = useNavigate();
  const { data } = useQuery({ queryKey: ["dashboard"], queryFn: () => getDashboardData() });
  const [read, setRead] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState(false);

  useEffect(() => { setRead(loadRead()); }, []);

  const notifs = useMemo<Notif[]>(() => {
    if (!data) return [];
    const now = Date.now();
    const out: Notif[] = [];
    // Sync
    if (data.kpi.syncTerakhir) {
      out.push({
        id: `sync:${data.kpi.syncTerakhir}`,
        type: "success",
        title: "Sinkronisasi berhasil",
        desc: "Data terbaru berhasil diambil dari Google Drive.",
        time: new Date(data.kpi.syncTerakhir).getTime(),
        href: { to: "/sinkronisasi" },
      });
    } else {
      out.push({
        id: "sync:none",
        type: "warning",
        title: "Belum pernah sinkronisasi",
        desc: "Jalankan sinkronisasi untuk memuat data.",
        time: now,
        href: { to: "/sinkronisasi" },
      });
    }
    // Kegiatan
    for (const k of data.kegiatan) {
      if (k.status === "Terlambat") {
        out.push({
          id: `late:${k.id}`,
          type: "error",
          title: "Kegiatan melewati deadline",
          desc: k.nama,
          time: k.last_update ? new Date(k.last_update).getTime() : now,
          href: { to: "/kegiatan/$id", params: { id: k.id } },
        });
      } else if (k.persentase >= 100) {
        out.push({
          id: `done:${k.id}`,
          type: "success",
          title: "Progress mencapai 100%",
          desc: k.nama,
          time: k.last_update ? new Date(k.last_update).getTime() : now,
          href: { to: "/kegiatan/$id", params: { id: k.id } },
        });
      } else if (k.status === "Berjalan" && k.persentase < 30) {
        out.push({
          id: `low:${k.id}`,
          type: "warning",
          title: "Progress di bawah target",
          desc: `${k.nama} — ${k.persentase}%`,
          time: k.last_update ? new Date(k.last_update).getTime() : now,
          href: { to: "/kegiatan/$id", params: { id: k.id } },
        });
      }
    }
    out.sort((a, b) => b.time - a.time);
    return out.slice(0, 30);
  }, [data]);

  const unreadCount = notifs.filter((n) => !read.has(n.id)).length;

  const markAll = () => {
    const s = new Set(notifs.map((n) => n.id));
    saveRead(s);
    setRead(s);
  };
  const markOne = (id: string) => {
    const s = new Set(read);
    s.add(id);
    saveRead(s);
    setRead(s);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="relative grid h-9 w-9 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Notifikasi"
        >
          <Bell className="h-[18px] w-[18px]" />
          {unreadCount > 0 && (
            <span className="absolute right-1 top-1 grid h-4 min-w-[16px] place-items-center rounded-full bg-destructive px-1 text-[9px] font-bold text-destructive-foreground">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[380px] p-0" sideOffset={8}>
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div>
            <p className="text-sm font-semibold">Notifikasi</p>
            <p className="text-[11px] text-muted-foreground">{unreadCount} belum dibaca</p>
          </div>
          <button
            type="button"
            onClick={markAll}
            disabled={unreadCount === 0}
            className="text-[11px] font-semibold text-primary hover:underline disabled:text-muted-foreground disabled:no-underline"
          >
            Tandai semua dibaca
          </button>
        </div>
        <div className="max-h-[420px] overflow-y-auto">
          {notifs.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <RefreshCw className="mx-auto mb-2 h-6 w-6 text-muted-foreground" />
              <p className="text-xs text-muted-foreground">Belum ada notifikasi.</p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {notifs.map((n) => {
                const Icon = ICON[n.type];
                const isRead = read.has(n.id);
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => {
                        markOne(n.id);
                        setOpen(false);
                        if (n.href) navigate({ to: n.href.to as never, params: n.href.params as never });
                      }}
                      className={cn(
                        "flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-muted/50",
                        !isRead && "bg-primary/[0.03]",
                      )}
                    >
                      <span className={cn("mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full", TONE[n.type])}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                          <span className="truncate">{n.title}</span>
                          {!isRead && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-[12px] text-muted-foreground">{n.desc}</p>
                        <p className="mt-1 text-[10px] text-muted-foreground">{relTime(n.time)}</p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className="border-t border-border px-4 py-2 text-center">
          <button
            type="button"
            onClick={() => { setOpen(false); navigate({ to: "/sinkronisasi" }); }}
            className="text-[12px] font-semibold text-primary hover:underline"
          >
            Lihat semua notifikasi
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

// Small helper to hint unused imports may exist
export const _dummy = MapPin;