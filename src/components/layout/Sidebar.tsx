import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronLeft, BarChart3 } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { NAV_ITEMS } from "@/lib/nav";
import { cn } from "@/lib/utils";

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  onNavigate?: () => void;
}

export function Sidebar({ collapsed, onToggle, onNavigate }: SidebarProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { user } = useAuth();

  const visible = NAV_ITEMS.filter((item) => {
    if (item.requiresAuth && !user) return false;
    if (item.adminOnly && user?.role !== "admin") return false;
    return true;
  });
  const mainItems = visible.filter((i) => i.group === "main");
  const adminItems = visible.filter((i) => i.group === "admin");

  return (
    <aside
      className={cn(
        "flex h-full flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-300",
        collapsed ? "w-[68px]" : "w-[240px]",
      )}
    >
      <div className="flex h-14 items-center gap-2.5 border-b border-sidebar-border px-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground shadow-soft">
          <BarChart3 className="h-[18px] w-[18px]" />
        </div>
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold tracking-tight">BAGA</p>
            <p className="truncate text-[11px] text-muted-foreground">Beranda Kegiatan · BPS Gunungsitoli</p>
          </div>
        )}
        <button
          type="button"
          onClick={onToggle}
          className="hidden h-9 w-9 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-sidebar-accent hover:text-foreground md:grid"
          aria-label="Toggle sidebar"
        >
          <ChevronLeft className={cn("h-4 w-4 transition-transform", collapsed && "rotate-180")} />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-3">
        <SidebarGroup label="Menu" collapsed={collapsed}>
          {mainItems.map((item) => (
            <SidebarLink
              key={item.to}
              to={item.to}
              label={item.label}
              icon={<item.icon className="h-[18px] w-[18px]" />}
              active={isActive(pathname, item.to)}
              collapsed={collapsed}
              onClick={onNavigate}
            />
          ))}
        </SidebarGroup>

        {adminItems.length > 0 && (
          <SidebarGroup label="Admin" collapsed={collapsed} className="mt-4">
            {adminItems.map((item) => (
              <SidebarLink
                key={item.to}
                to={item.to}
                label={item.label}
                icon={<item.icon className="h-[18px] w-[18px]" />}
                active={isActive(pathname, item.to)}
                collapsed={collapsed}
                onClick={onNavigate}
              />
            ))}
          </SidebarGroup>
        )}
      </nav>

      <div className={cn("border-t border-sidebar-border p-3 text-[11px] text-muted-foreground", collapsed && "text-center")}>
        {collapsed ? "v1.0" : "BAGA · v1.0"}
      </div>
    </aside>
  );
}

function isActive(pathname: string, to: string) {
  if (to === "/") return pathname === "/";
  return pathname === to || pathname.startsWith(to + "/");
}

function SidebarGroup({
  label,
  collapsed,
  className,
  children,
}: {
  label: string;
  collapsed: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      {!collapsed && (
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </p>
      )}
      <ul className="space-y-1">{children}</ul>
    </div>
  );
}

function SidebarLink({
  to,
  label,
  icon,
  active,
  collapsed,
  onClick,
}: {
  to: string;
  label: string;
  icon: React.ReactNode;
  active: boolean;
  collapsed: boolean;
  onClick?: () => void;
}) {
  return (
    <li>
      <Link
        to={to}
        onClick={onClick}
        title={collapsed ? label : undefined}
        className={cn(
          "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium transition-colors",
          active
            ? "bg-primary text-primary-foreground shadow-soft"
            : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-foreground",
          collapsed && "justify-center px-2.5",
        )}
      >
        <span className={cn("shrink-0", active ? "text-primary-foreground" : "text-muted-foreground group-hover:text-foreground")}>
          {icon}
        </span>
        {!collapsed && <span className="truncate">{label}</span>}
      </Link>
    </li>
  );
}