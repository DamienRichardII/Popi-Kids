"use client";
import { useEffect } from "react";
import { useCart } from "./CartProvider";

/** Vide le panier une fois le paiement confirmé. */
export default function ClearCart() {
  const { clear } = useCart();
  useEffect(() => { clear(); }, [clear]);
  return null;
}
