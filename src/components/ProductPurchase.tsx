"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Heart, Minus, Plus } from "lucide-react";
import { eur, inStock } from "@/lib/commerce";
import { SITE } from "@/lib/site";
import { PERSONALISATION_FEE, PRINT_COLORS, PRINT_FONTS, PRINT_PLACEMENT } from "@/lib/personalisation";
import { inspectPng, PNG_MAX_BYTES, type PngCheck } from "@/lib/png";
import type { Product } from "@/lib/types";
import { useCart } from "./CartProvider";

export default function ProductPurchase({ product: p, gallery: baseGallery, colorGalleries }: { product: Product; gallery: React.ReactNode[]; colorGalleries?: Record<string, React.ReactNode[]> }) {
  const { add, favs, toggleFav } = useCart();
  const router = useRouter();
  const [img, setImg] = useState(0);
  const [color, setColor] = useState(p.colors[0]?.name ?? "");
  const [size, setSize] = useState("");
  const [qty, setQty] = useState(1);
  const [err, setErr] = useState("");
  const [added, setAdded] = useState(false);
  const [cType, setCType] = useState<"" | "prenom" | "phrase" | "logo">("");
  const [cText, setCText] = useState("");
  const [png, setPng] = useState<PngCheck | null>(null);
  const [cFont, setCFont] = useState<string>(PRINT_FONTS[0].id);
  const [cColor, setCColor] = useState<string>(PRINT_COLORS[0].name);
  const [cFile, setCFile] = useState("");
  const [uploading, setUploading] = useState(false);
  const onFile = async (f?: File) => {
    setErr(""); setPng(null); setCText(""); setCFile("");
    if (!f) return;
    if (f.size > PNG_MAX_BYTES) { setPng({ ok: false, error: "Fichier trop lourd (10 Mo max)." }); return; }
    const r = inspectPng(new Uint8Array(await f.arrayBuffer()));
    setPng(r);
    if (!r.ok) return;
    setUploading(true);
    try {
      const fd = new FormData(); fd.append("file", f);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || !d.key) { setPng({ ok: false, error: d.error ?? "Échec du téléversement, réessayez." }); return; }
      setCFile(d.key); setCText(f.name);
    } catch { setPng({ ok: false, error: "Échec du téléversement, réessayez." }); }
    finally { setUploading(false); }
  };
  const gallery = colorGalleries?.[color] ?? baseGallery;
  const fav = favs.includes(p.id);
  const noOptions = p.sizes.length === 0;
  const stock = noOptions ? 10 : p.sizes.find((s) => s.label === size)?.stock ?? 0;
  const soldOut = !inStock(p);

  const submit = (then: "cart" | "buy") => {
    if (!noOptions && !size) { setErr("Veuillez choisir une taille."); return; }
    if (stock < 1) { setErr("Cette taille n'est plus disponible."); return; }
    if (uploading) { setErr("Téléversement du fichier en cours, patientez un instant."); return; }
    if (cType && !cText.trim()) { setErr(cType === "prenom" ? "Indiquez le prénom à ajouter." : cType === "phrase" ? "Indiquez la phrase à imprimer." : "Ajoutez votre fichier PNG (fond transparent, 600 dpi)."); return; }
    setErr("");
    add({ productId: p.id, slug: p.slug, name: p.name, price: p.price, color, size, qty: Math.min(qty, stock), image: p.colorImages?.[color]?.[0] ?? p.images[0] ?? "", ...(cType ? { custom: { type: cType, text: cText.trim(), ...(cType !== "logo" ? { font: cFont, color: cColor } : { file: cFile }) } } : {}) });
    if (then === "buy") router.push("/checkout"); else { setAdded(true); setTimeout(() => setAdded(false), 1800); }
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
      <div>
        <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-line">
          {gallery[img]}
          <button onClick={() => toggleFav(p.id)} aria-pressed={fav} aria-label={fav ? "Retirer des favoris" : "Ajouter aux favoris"}
            className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-surface/90 shadow"><Heart className={fav ? "fill-accent stroke-accent" : ""} /></button>
        </div>
        {gallery.length > 1 && (
          <ul className="mt-3 flex gap-2">
            {gallery.map((g, i) => (
              <li key={i}><button onClick={() => setImg(i)} aria-label={`Photo ${i + 1}`} aria-current={i === img}
                className={`block h-20 w-16 overflow-hidden rounded-lg border-2 [&_span]:hidden ${i === img ? "border-accent-strong" : "border-line"}`}>{g}</button></li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h1 className="section-title text-4xl sm:text-5xl">{p.name}</h1>
        <p className="mt-2 text-2xl">{eur(p.price)}</p>

        {p.colors.length > 0 && <fieldset className="mt-6"><legend className="mb-2 text-sm font-medium">Couleur : <span className="font-normal text-muted">{color}</span></legend>
          <div className="flex gap-3">{p.colors.map((c) => (
            <button key={c.name} onClick={() => { setColor(c.name); setImg(0); }} aria-label={c.name} aria-pressed={color === c.name}
              className={`h-9 w-9 rounded-full border ${color === c.name ? "ring-2 ring-accent-strong ring-offset-2 ring-offset-bg" : "border-line"}`} style={{ background: c.hex }} />
          ))}</div></fieldset>}

        {noOptions ? null : (
        <fieldset className="mt-6"><legend className="mb-2 text-sm font-medium">Taille</legend>
          <div className="flex flex-wrap gap-2">{p.sizes.map((s) => (
            <button key={s.label} disabled={s.stock === 0} aria-pressed={size === s.label} onClick={() => { setSize(s.label); setErr(""); setQty(1); }}
              className={`min-h-11 min-w-16 rounded-lg border px-3 text-sm disabled:cursor-not-allowed disabled:line-through disabled:opacity-40 ${size === s.label ? "border-primary bg-primary text-primary-fg" : "border-line"}`}>{s.label}</button>
          ))}</div>
          {size && stock > 0 && stock <= 3 && <p className="mt-2 text-xs text-accent-strong">Plus que {stock} en stock</p>}
          <details className="mt-3 text-sm"><summary className="cursor-pointer underline">Guide des tailles</summary>
            <p className="mt-2 text-muted">Guide des tailles (mesures en cm) à fournir par POPI KIDS.</p></details>
        </fieldset>
        )}

        {p.customizable && (
          <fieldset className="mt-6 rounded-xl border border-line p-4">
            <legend className="px-2 text-sm font-medium">Personnalisation</legend>
            <p className="mb-3 text-sm text-muted">Ajoutez un prénom, une phrase ou votre propre fichier sur ce produit.{PRINT_PLACEMENT ? ` Emplacement : ${PRINT_PLACEMENT}.` : ""} Supplément de <strong className="font-medium text-fg">{eur(PERSONALISATION_FEE)}</strong> par article personnalisé.</p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Type de personnalisation">
              {([["", "Sans"], ["prenom", "Un prénom"], ["phrase", "Une phrase"], ["logo", "Un fichier PNG"]] as const).map(([v, l]) => (
                <button key={v} role="radio" aria-checked={cType === v} onClick={() => { setCType(v); setCText(""); setPng(null); setCFile(""); setErr(""); }}
                  className={`min-h-11 rounded-full border px-4 text-sm ${cType === v ? "border-primary bg-primary text-primary-fg" : "border-line"}`}>{l}</button>
              ))}
            </div>
            {(cType === "prenom" || cType === "phrase") && (
              <div className="mt-3 space-y-4 text-sm">
                <label className="block">{cType === "prenom" ? "Prénom (15 caractères max.)" : "Phrase (40 caractères max.)"}
                  <input value={cText} maxLength={cType === "prenom" ? 15 : 40} onChange={(e) => setCText(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-line bg-surface px-3" />
                </label>
                <div role="radiogroup" aria-label="Style d'écriture">
                  <p className="mb-2 font-medium">Style d&apos;écriture</p>
                  <div className="flex flex-wrap gap-2">
                    {PRINT_FONTS.map((f) => (
                      <button key={f.id} role="radio" aria-checked={cFont === f.id} onClick={() => setCFont(f.id)}
                        className={`min-h-11 rounded-lg border px-4 text-lg ${cFont === f.id ? "border-primary ring-1 ring-primary" : "border-line"}`} style={{ fontFamily: f.css, fontWeight: "weight" in f ? f.weight : 400 }}>{f.label}</button>
                    ))}
                  </div>
                </div>
                <div role="radiogroup" aria-label="Couleur d'impression">
                  <p className="mb-2 font-medium">Couleur d&apos;impression : <span className="font-normal text-muted">{cColor}</span></p>
                  <div className="flex max-h-44 flex-wrap gap-2.5 overflow-y-auto p-1">
                    {PRINT_COLORS.map((c) => (
                      <button key={c.name} role="radio" aria-checked={cColor === c.name} aria-label={c.name} onClick={() => setCColor(c.name)}
                        title={c.name} className={`h-8 w-8 shrink-0 rounded-full border border-line ${cColor === c.name ? "ring-2 ring-accent-strong ring-offset-2 ring-offset-bg" : ""}`} style={{ background: c.hex }} />
                    ))}
                  </div>
                </div>
                <div aria-label="Aperçu" className="flex min-h-20 items-center justify-center rounded-lg border border-line px-3 py-4 text-center text-3xl"
                  style={{ background: ["Blanc", "Vintage blanc", "Angora naturel"].includes(cColor) ? "#2b2b2b" : "#f3ece0", color: PRINT_COLORS.find((c) => c.name === cColor)?.hex, fontFamily: PRINT_FONTS.find((f) => f.id === cFont)?.css, fontWeight: cFont === "arrondie" ? 700 : 400 }}>
                  {cText || (cType === "prenom" ? "Prénom" : "Votre phrase")}
                </div>
                <p className="text-xs text-muted">Aperçu indicatif : le rendu final dépend du tissu et de la couleur du produit.</p>
              </div>
            )}
            {cType === "logo" && (
              <div className="mt-3 text-sm">
                <label className="block">Votre fichier PNG (fond transparent, 600 dpi, 10 Mo max)
                  <input type="file" accept="image/png" onChange={(e) => onFile(e.target.files?.[0])}
                    className="mt-1 block min-h-11 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm file:mr-3 file:rounded-full file:border-0 file:bg-primary file:px-4 file:py-2 file:text-primary-fg" />
                </label>
                {png && !png.ok && <p role="alert" className="mt-2 text-xs text-[#b3261e]">{png.error}</p>}
                {uploading && <p role="status" className="mt-2 text-xs text-muted">Téléversement en cours…</p>}
                {png?.ok && !uploading && cFile && <p role="status" className="mt-2 text-xs text-muted">Fichier reçu · valide ({png.width}×{png.height} px{png.dpi ? `, ${png.dpi} dpi` : ""}). {png.warning}</p>}
                <p className="mt-2 text-xs text-muted">Votre fichier est transmis avec la commande : rien d'autre à envoyer.</p>
              </div>
            )}
            {cType && <p className="mt-3 text-sm font-medium">Prix avec personnalisation : {eur(p.price + PERSONALISATION_FEE)}</p>}
            <p className="mt-2 text-xs text-muted">Impression DTF (pas de broderie).</p>
          </fieldset>
        )}

        <div className="mt-6 inline-flex items-center rounded-full border border-line">
          <button aria-label="Diminuer la quantité" className="flex h-11 w-11 items-center justify-center" onClick={() => setQty((q) => Math.max(1, q - 1))}><Minus size={16} /></button>
          <span className="w-8 text-center" aria-live="polite">{qty}</span>
          <button aria-label="Augmenter la quantité" className="flex h-11 w-11 items-center justify-center" onClick={() => setQty((q) => Math.min(stock || 10, q + 1))}><Plus size={16} /></button>
        </div>

        {err && <p role="alert" className="mt-3 text-sm text-[#b3261e]">{err}</p>}
        <div className="mt-5 flex flex-col gap-3">
          <button className="btn btn-primary" disabled={soldOut} onClick={() => submit("cart")}>{soldOut ? "Rupture de stock" : added ? "Ajouté ✓" : "Ajouter au panier"}</button>
          <button className="btn btn-gold" disabled={soldOut} onClick={() => submit("buy")}>Acheter maintenant</button>
        </div>

        <div className="mt-8 space-y-4 border-t border-line pt-6 text-sm">
          <section><h2 className="serif mb-1 text-xl">Description</h2><p className="text-muted">{p.description}</p></section>
          {p.composition && <section><h2 className="serif mb-1 text-xl">Composition et entretien</h2><p className="text-muted">{p.composition}</p></section>}
          <section><h2 className="serif mb-1 text-xl">Livraison et retours</h2>
            <p className="text-muted">Livraison sous 3 à 7 jours ouvrés. Retours sous 30 jours, article non porté, étiquettes intactes (à valider avec les CGV).</p></section>
        </div>
      </div>
    </div>
  );
}
