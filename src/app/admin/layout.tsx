import type { Metadata } from "next";
import { isAdmin } from "@/lib/adminAuth";
import Shell from "./Shell";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Administration", robots: { index: false, follow: false } };

/** Le menu n'apparaît que connecté ; chaque page, route et action vérifie elle-même la session (requireAdmin). */
export default async function AdminRoot({ children }: { children: React.ReactNode }) {
  return (await isAdmin()) ? <Shell>{children}</Shell> : children;
}
