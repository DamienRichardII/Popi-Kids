import { NextResponse } from "next/server";
import { adminEnabled, isAdmin } from "@/lib/adminAuth";
import { dbConfigured } from "@/lib/db";
import { listSubscribers } from "@/lib/newsletter";

export const dynamic = "force-dynamic";

const cell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;

export async function GET() {
  if (!adminEnabled() || !(await isAdmin())) return new NextResponse("Not found", { status: 404 });
  if (!dbConfigured()) return new NextResponse("Base non configurée", { status: 503 });
  const rows = (await listSubscribers()).map((s) => [s.email, s.status, s.source ?? "", s.created_at, s.unsubscribed_at ?? ""].map(cell).join(","));
  const csv = ["email,statut,source,inscrit_le,desinscrit_le", ...rows].join("\n");
  return new NextResponse(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="abonnes-popikids.csv"', "Cache-Control": "no-store" } });
}
