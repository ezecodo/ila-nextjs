import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// GET /api/editions/search?q=wasser
// Dossiers (Hefte) cuyo título/subtítulo (DE o ES) contiene el término, o cuyo
// número es exactamente el término ("499"). Lo usa /search para mostrar una
// fila de Dossiers arriba de los artículos. Solo Hefte publicados.
// No busca en el editorial (summary): es texto largo y devolvería casi todo.
const LIMIT = 12;

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    if (q.length < 2) return NextResponse.json({ editions: [] });

    const asNumber = /^\d+$/.test(q) ? parseInt(q, 10) : null;

    const editions = await prisma.edition.findMany({
      where: {
        isPublished: true,
        OR: [
          { title: { contains: q } },
          { subtitle: { contains: q } },
          { titleES: { contains: q } },
          { subtitleES: { contains: q } },
          ...(asNumber ? [{ number: asNumber }] : []),
        ],
      },
      select: {
        id: true,
        number: true,
        title: true,
        titleES: true,
        subtitle: true,
        subtitleES: true,
        coverImage: true,
        datePublished: true,
      },
      take: 100,
    });

    // La BD matchea por substring ("rechte" ⊂ "Gerechte Energiewende"). Para
    // Dossiers exigimos que el término empiece una palabra: "rechte" encuentra
    // "Rechte Netzwerke" y "Rechter …", no "Gerechte …".
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const wordStart = new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}`, "iu");
    const has = (v) => !!v && wordStart.test(v);
    const score = (e) =>
      (asNumber && e.number === asNumber ? 1000 : 0) +
      (has(e.title) || has(e.titleES) ? 100 : 0) +
      (has(e.subtitle) || has(e.subtitleES) ? 50 : 0);

    const matches = editions.filter((e) => score(e) > 0);
    matches.sort((a, b) => score(b) - score(a) || b.number - a.number);

    return NextResponse.json({
      editions: matches.slice(0, LIMIT),
      total: matches.length,
    });
  } catch (error) {
    console.error("❌ Error /api/editions/search:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 },
    );
  }
}
