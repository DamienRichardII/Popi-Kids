import { redirect } from "next/navigation";

/** Anciennes sections de démonstration : redirigées vers le tableau de bord. */
export default function AdminSection() { redirect("/admin"); }
