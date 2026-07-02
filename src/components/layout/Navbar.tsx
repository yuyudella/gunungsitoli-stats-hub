import { Link, useRouterState } from "@tanstack/react-router";
import { Menu, Moon, Sun, LogOut, LogIn, ChevronRight } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { labelForPath } from "@/lib/nav";
import { Button } from "@/components/ui/button";
import { GlobalSearch } from "@/components/layout/GlobalSearch";
import { NotificationCenter } from "@/components/layout/NotificationCenter";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";

interface NavbarProps {
  onToggleSidebar: () => void;
}

export function Navbar({ onToggleSidebar }: NavbarProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();

  const crumb = labelForPath(pathname);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background/80 px-3 backdrop-blur-md md:px-5">
      <button
        type="button"
        onClick={onToggleSidebar}
        className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        aria-label="Toggle menu"
      >
        <Menu className="h-[18px] w-[18px]" />
      </button>

      <div className="hidden min-w-0 items-center gap-1.5 text-[13px] sm:flex">
        <Link to="/" className="text-muted-foreground hover:text-foreground">BAGA</Link>
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
        <span className="truncate font-medium text-foreground">{crumb}</span>
      </div>

      <GlobalSearch />

      <div className="ml-auto flex items-center gap-1 md:ml-0">
        <NotificationCenter />
        <button
          type="button"
          onClick={toggle}
          className="grid h-9 w-9 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Toggle dark mode"
        >
          {theme === "dark" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
        </button>

        {user ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="ml-1 flex items-center gap-2 rounded-xl border border-transparent p-1 pr-2 hover:border-border hover:bg-muted"
              >
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">
                  {user.nama_lengkap.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
                </span>
                <span className="hidden text-left sm:block">
                  <span className="block text-[13px] font-semibold leading-tight">{user.nama_lengkap}</span>
                  <span className="block text-[11px] capitalize text-muted-foreground">{user.role}</span>
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <div className="flex flex-col">
                  <span className="text-sm font-semibold">{user.nama_lengkap}</span>
                  <span className="text-xs font-normal text-muted-foreground">@{user.username}</span>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={async () => {
                  await logout();
                  toast.success("Anda telah keluar.");
                }}
              >
                <LogOut className="mr-2 h-4 w-4" /> Keluar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <Button asChild size="sm" className="ml-1 gap-1.5">
            <Link to="/login">
              <LogIn className="h-4 w-4" /> Masuk
            </Link>
          </Button>
        )}
      </div>
    </header>
  );
}