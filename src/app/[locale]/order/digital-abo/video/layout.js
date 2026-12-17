// Página de grabación del video de Instagram: no se indexa.
export const metadata = {
  robots: { index: false, follow: false },
};

export default function DigiAboVideoLayout({ children }) {
  return children;
}
