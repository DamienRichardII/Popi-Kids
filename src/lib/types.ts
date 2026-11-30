export type Color = { name: string; hex: string };
export type Size = { label: string; stock: number };

export type Product = {
  id: string;
  slug: string;
  name: string;
  /** Prix en centimes d'euro */
  price: number;
  categories: string[];
  colors: Color[];
  sizes: Size[];
  /** Clés d'assets (voir lib/assets.ts). Jamais d'URL externe. */
  images: string[];
  /** Photos propres à une couleur (ex. sac Bingo : un modèle animal par couleur). */
  colorImages?: Record<string, string[]>;
  description: string;
  composition?: string;
  isNew?: boolean;
  /** Référence fournisseur (SKU) du site actuel */
  reference?: string;
  /** Indicateur de stock du site actuel, utilisé tant que les tailles/stocks réels sont inconnus */
  available?: boolean;
  /** Personnalisation (prénom ou dessin) proposée : t-shirts, polos et sweat-shirts (impression DTF) */
  customizable?: boolean;
  /** true tant que le produit vient du jeu d'exemples, pas du catalogue réel */
  isDemo: boolean;
};

export type Category = { slug: string; name: string; description: string; image: string };

export type CartLine = {
  productId: string;
  slug: string;
  name: string;
  price: number;
  color: string;
  size: string;
  qty: number;
  image: string;
  /** Personnalisation choisie (prénom ou description du dessin) */
  custom?: { type: "prenom" | "phrase" | "logo"; text: string; font?: string; color?: string; file?: string };
};

export type AdminStats = {
  revenue: number;
  orders: number;
  customers: number;
  products: number;
  series: { label: string; value: number }[];
  recentOrders: { id: string; customer: string; total: number; status: string }[];
  lowStock: { name: string; size: string; stock: number }[];
};
