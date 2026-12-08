"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function WorkspaceNav({
  links,
}: {
  links: { href: string; label: string }[];
}) {
  const pathname = usePathname();
  return (
    <nav aria-label="Workspace">
      {links.map(({ href, label }) => {
        const current = pathname === href;
        const within = href !== "/workspace" && pathname.startsWith(href + "/");
        return (
          <Link
            href={href}
            key={href}
            aria-current={current ? "page" : within ? "location" : undefined}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
