import Link from "next/link";

const LINKS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/houses", label: "Houses" },
  { href: "/admin/feedback", label: "Feedback" },
];

/** Tab navigation shared by all admin pages. */
export default function AdminNav() {
  return (
    <nav aria-label="Admin sections" className="flex gap-2">
      {LINKS.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="rounded-full border border-zinc-300 bg-white px-3.5 py-1.5 text-sm font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-100 active:scale-95 dark:bg-zinc-100"
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
