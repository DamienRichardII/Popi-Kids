import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Newsletter", robots: { index: false } };

const MSG: Record<string, [string, string]> = {
  ok: ["Merci, vous êtes inscrit(e)", "Un e-mail de bienvenue vient de vous être envoyé."],
  deja: ["Vous êtes déjà inscrit(e)", "Votre adresse est déjà dans notre liste."],
  invalide: ["Adresse e-mail invalide", "Vérifiez l'adresse saisie et réessayez."],
  indisponible: ["Inscription momentanément indisponible", `Réessayez plus tard ou écrivez-nous à ${SITE.contactEmail}.`],
  erreur: ["Une erreur est survenue", "Réessayez dans un instant."],
  desinscrit: ["Vous êtes désinscrit(e)", "Vous ne recevrez plus nos e-mails de newsletter."],
  "lien-invalide": ["Lien invalide", `Ce lien de désinscription n'est pas valide. Écrivez-nous à ${SITE.contactEmail}.`],
};

export default async function Newsletter({ searchParams }: { searchParams: Promise<{ statut?: string }> }) {
  const [t, d] = MSG[(await searchParams).statut ?? ""] ?? ["Newsletter POPI KIDS", "Nouveautés et offres, sans spam. Inscrivez-vous depuis le pied de page."];
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="section-title text-4xl">{t}</h1>
      <p className="mt-4 text-muted">{d}</p>
      <Link href="/" className="btn btn-primary mx-auto mt-8 w-fit">Retour à l&apos;accueil</Link>
    </div>
  );
}
