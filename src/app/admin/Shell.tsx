import Link from "next/link";
import Logo from "@/components/Logo";
import ThemeSwitcher from "@/components/ThemeSwitcher";
import { ADMIN_NAV } from "@/lib/sections";
import { logout } from "./actions";

export default function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen md:grid md:grid-cols-[230px_1fr]">
      <aside className="border-b border-line bg-surface p-4 md:border-b-0 md:border-r md:p-5">
        <div className="mb-4 md:mb-8"><Logo size="sm" /></div>
        <nav aria-label="Administration"><ul className="hide-scroll flex gap-1 overflow-x-auto md:flex-col">
          {ADMIN_NAV.map(([s, l]) => <li key={s}><Link href={`/admin${s && `/${s}`}`} className="block whitespace-nowrap rounded-lg px-3 py-2.5 text-sm hover:bg-surface-2">{l}</Link></li>)}
        </ul></nav>
        <div className="mt-4 flex items-center gap-2 md:mt-8 md:flex-col md:items-start md:gap-0">
          <ThemeSwitcher label />
          <form action={logout}><button className="rounded-lg px-3 py-2.5 text-sm text-muted underline">Se déconnecter</button></form>
        </div>
      </aside>
      <div className="min-w-0 p-4 sm:p-8">{children}</div>
    </div>
  );
}
