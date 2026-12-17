import { redirect } from "next/navigation";

// Dirección corta para difundir (videos de Instagram, impresos):
// ila-web.de/abo → /de/abo (next-intl agrega el idioma) → /de/order/abo,
// que abre con el Digital-Abo elegido.
export default async function AboShortLink({ params }) {
  const { locale } = await params;
  redirect(`/${locale}/order/abo`);
}
