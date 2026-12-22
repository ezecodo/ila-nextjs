import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { countryToRegionId } from "@/app/[locale]/components/GlobeMap/countryData";

// Muestra pública de GLOBila (globo de la oferta del Digital-Abo): por país,
// cuántos artículos hay y los cuatro últimos. Solo lo que ya se puede leer en la
// web — nunca lo de acceso anticipado ni dossiers en borrador (mismo criterio
// que /api/articles/search), para no regalar el beneficio del abo.
// Lee ?code= y ?locale=: siempre se resuelve en el momento. Sin esto el build
// intenta dejarla fija y ensucia el registro con un error.
export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const code = (searchParams.get("code") || "").toUpperCase();
    const locale = searchParams.get("locale") === "es" ? "es" : "de";
    const regionId = countryToRegionId[code];
    if (!regionId) {
      return NextResponse.json({ error: "País desconocido" }, { status: 400 });
    }

    const where = {
      isPublished: true,
      regions: { some: { id: regionId } },
      OR: [{ editionId: null }, { edition: { isPublished: true } }],
    };
    // Como el GLOBila real: cuenta todos los artículos del país en los dos
    // idiomas; en español, el título traducido si la traducción está revisada.

    const [total, latest] = await Promise.all([
      prisma.article.count({ where }),
      prisma.article.findMany({
        where,
        orderBy: { publicationDate: "desc" },
        take: 4,
        select: {
          id: true,
          title: true,
          titleES: true,
          isTranslatedES: true,
          needsReviewES: true,
          legacyPath: true,
          edition: { select: { number: true } },
        },
      }),
    ]);

    return NextResponse.json({
      total,
      latest: latest.map((a) => ({
        id: a.id,
        title:
          (locale === "es" &&
            a.isTranslatedES &&
            !a.needsReviewES &&
            a.titleES) ||
          a.title,
        href: a.legacyPath
          ? `/${locale}${a.legacyPath}`
          : `/${locale}/articles/${a.id}`,
        edition: a.edition?.number ?? null,
      })),
    });
  } catch (error) {
    console.error("❌ Error en GET globila/preview:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 },
    );
  }
}
