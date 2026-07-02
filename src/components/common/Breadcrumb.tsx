import { Link, useRouterState } from "@tanstack/react-router";
import { ChevronRight, Home } from "lucide-react";
import { labelForPath } from "@/lib/nav";

/**
 * Auto breadcrumb derived from URL pathname.
 * - "/" → Dashboard (hidden, single crumb)
 * - "/kegiatan" → Dashboard > Kegiatan
 * - "/kegiatan/abc" → Dashboard > Kegiatan > Detail Kegiatan
 */
export function Breadcrumb() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  if (pathname === "/") return null;

  const segments = pathname.split("/").filter(Boolean);
  const crumbs: { label: string; href?: string }[] = [
    { label: "Dashboard", href: "/" },
  ];

  let acc = "";
  segments.forEach((seg, i) => {
    acc += "/" + seg;
    const isLast = i === segments.length - 1;
    // For dynamic ids (kegiatan/$id), show generic label
    const parent = "/" + segments.slice(0, i + 1).join("/");
    const label =
      i > 0 && segments[0] === "kegiatan"
        ? "Detail Kegiatan"
        : labelForPath(parent);
    crumbs.push({ label, href: isLast ? undefined : acc });
  });

  return (
    <nav
      aria-label="Breadcrumb"
      className="mb-3 flex items-center gap-1 text-[12px] text-muted-foreground"
    >
      <Link
        to="/"
        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 transition hover:bg-muted hover:text-foreground"
      >
        <Home className="h-3.5 w-3.5" />
        <span className="sr-only">Beranda</span>
      </Link>
      {crumbs.slice(1).map((c, i) => (
        <span key={i} className="flex items-center gap-1">
          <ChevronRight className="h-3.5 w-3.5 opacity-60" />
          {c.href ? (
            <Link
              to={c.href}
              className="rounded px-1.5 py-0.5 transition hover:bg-muted hover:text-foreground"
            >
              {c.label}
            </Link>
          ) : (
            <span className="rounded px-1.5 py-0.5 font-medium text-foreground">
              {c.label}
            </span>
          )}
        </span>
      ))}
    </nav>
  );
}