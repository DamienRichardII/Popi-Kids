import { notFound, redirect } from "next/navigation";
import Logo from "@/components/Logo";
import { adminEnabled, isAdmin } from "@/lib/adminAuth";
import { login } from "../actions";

export default async function Login({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  if (!adminEnabled()) notFound();
  if (await isAdmin()) redirect("/admin");
  const e = (await searchParams).erreur;
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4">
      <div className="mb-8 flex justify-center"><Logo size="sm" /></div>
      <h1 className="section-title text-center text-3xl">Espace administration</h1>
      <form action={login} className="mt-8 space-y-4 text-sm">
        <label className="block">Adresse e-mail<input name="email" type="email" required autoComplete="username" className="mt-1 min-h-11 w-full rounded-lg border border-line bg-surface px-3" /></label>
        <label className="block">Mot de passe<input name="password" type="password" required autoComplete="current-password" className="mt-1 min-h-11 w-full rounded-lg border border-line bg-surface px-3" /></label>
        {e && <p role="alert" className="text-[#b3261e]">{e === "trop" ? "Trop de tentatives. Réessayez dans 15 minutes." : "Identifiants incorrects."}</p>}
        <button className="btn btn-primary w-full">Se connecter</button>
      </form>
    </main>
  );
}
