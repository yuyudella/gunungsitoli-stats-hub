import {
  Home,
  ClipboardList,
  BarChart3,
  Map,
  Camera,
  RefreshCw,
  Users,
  Settings,
  ServerCog,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  group: "main" | "admin";
  adminOnly?: boolean;
  requiresAuth?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Dashboard", icon: Home, group: "main" },
  { to: "/kegiatan", label: "Kegiatan", icon: ClipboardList, group: "main" },
  { to: "/statistik", label: "Statistik", icon: BarChart3, group: "main" },
  { to: "/wilayah", label: "Monitoring Wilayah", icon: Map, group: "main" },
  { to: "/dokumentasi", label: "Dokumentasi", icon: Camera, group: "main" },
  { to: "/sinkronisasi", label: "Sinkronisasi", icon: RefreshCw, group: "admin", adminOnly: true, requiresAuth: true },
  { to: "/diagnostik", label: "Diagnostik", icon: ServerCog, group: "admin", adminOnly: true, requiresAuth: true },
  { to: "/pengguna", label: "Pengguna", icon: Users, group: "admin", adminOnly: true, requiresAuth: true },
  { to: "/pengaturan", label: "Pengaturan", icon: Settings, group: "admin", adminOnly: true, requiresAuth: true },
];

export function labelForPath(pathname: string): string {
  if (pathname === "/") return "Dashboard";
  const match = NAV_ITEMS.find((n) => n.to !== "/" && pathname.startsWith(n.to));
  if (match) return match.label;
  if (pathname.startsWith("/detail-kegiatan")) return "Detail Kegiatan";
  if (pathname.startsWith("/kegiatan/")) return "Detail Kegiatan";
  if (pathname.startsWith("/login")) return "Masuk";
  return "Halaman";
}