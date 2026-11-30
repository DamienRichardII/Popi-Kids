import type { Metadata } from "next";
import Link from "next/link";
import ClearCart from "@/components/ClearCart";
import { recordPayment } from "@/lib/afterPayment";
import { retrieveSession, stripeConfigured, toCaptured } from "@/lib/stripe";

export const metadata: Metadata = { title: "Merci pour votre commande", robots: { index: false } };
export const dynamic = "force-dynamic";

/** Retour de Stripe : on vérifie auprès de Stripe que le paiement est bien reçu (le lien seul ne prouve rien). L'enregistrement est idempotent avec le webhook. */
export default async function Merci({ searchParams }: { searchParams: Promise<{ session_id?: string }> }) {
  const { session_id } = await searchParams;
  let paid: { ref?: string } | null = null;
  if (session_id && stripeConfigured()) {
    try {
      const cap = toCaptured(await retrieveSession(session_id));
      if (cap) { paid = { ref: cap.reference }; await recordPayment(cap).catch((e) => console.error("[stripe] retour", e instanceof Error ? e.message : e)); }
    } catch (e) { console.error("[stripe] vérification", e instanceof Error ? e.message : e); }
  }
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      {paid ? (
        <>
          <ClearCart />
          <h1 className="section-title text-4xl">Merci pour votre commande</h1>
          <p className="mt-4 text-muted">Votre paiement a bien été reçu.{paid.ref ? ` Référence : ${paid.ref}.` : ""} Un e-mail de confirmation vous est envoyé.</p>
        </>
      ) : (
        <>
          <h1 className="section-title text-4xl">Paiement en cours de vérification</h1>
          <p className="mt-4 text-muted">Nous n&apos;avons pas encore reçu la confirmation de votre paiement. Si vous avez été débité, vous recevrez un e-mail de confirmation sous peu ; sinon, vous pouvez réessayer.</p>
          <Link href="/checkout" className="btn mx-auto mt-6 w-fit border border-line">Retour au paiement</Link>
        </>
      )}
      <Link href="/shop" className="btn btn-primary mx-auto mt-8 w-fit">Continuer mes achats</Link>
    </div>
  );
}
