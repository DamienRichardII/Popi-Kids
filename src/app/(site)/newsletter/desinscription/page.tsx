import type { Metadata } from "next";

export const metadata: Metadata = { title: "Désinscription", robots: { index: false } };

export default async function Unsub({ searchParams }: { searchParams: Promise<{ e?: string; t?: string }> }) {
  const { e = "", t = "" } = await searchParams;
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="section-title text-4xl">Se désinscrire</h1>
      <p className="mt-4 text-muted">Confirmez pour ne plus recevoir la newsletter POPI KIDS{e ? ` à l'adresse ${e}` : ""}.</p>
      <form action="/api/newsletter/unsubscribe" method="post" className="mt-8">
        <input type="hidden" name="e" value={e} /><input type="hidden" name="t" value={t} />
        <button className="btn btn-primary mx-auto w-fit">Confirmer la désinscription</button>
      </form>
    </div>
  );
}
