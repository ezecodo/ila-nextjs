import { prisma } from "@/lib/prisma";
import { auth } from "@/app/auth";
import { hasAboAccess } from "@/lib/aboAccess";

export async function GET(req, context) {
  // ?withLocked=1: quien no tiene acceso recibe además los exclusivos
  // programados como tarjeta (título, bajada, Vorspann, foto principal,
  // autor·in, fecha de liberación, `locked: true`), sin el texto ni el enlace —
  // para el panel "Editorial und Inhalt" de la portada, donde al tocarlos se
  // ofrece el Digital-Abo. Sin el parámetro, la respuesta no cambia.
  const withLocked = new URL(req.url).searchParams.get("withLocked") === "1";
  const params = await context.params;
  const { id } = params;

  const editionNumber = parseInt(id);

  if (!editionNumber || isNaN(editionNumber)) {
    return new Response(
      JSON.stringify({ error: "Número de edición inválido" }),
      { status: 400 },
    );
  }

  try {
    const edition = await prisma.edition.findUnique({
      where: { number: editionNumber },
    });

    if (!edition) {
      return new Response(JSON.stringify({ error: "Edición no encontrada" }), {
        status: 404,
      });
    }

    // 🔥 CAMBIO: Usar final del día en vez de hora actual
    const today = new Date();
    today.setHours(23, 59, 59, 999);

    // Artículos publicos: publicados y cuya fecha ya llegó.
    const publishedAndDue = {
      isPublished: true,
      OR: [{ publicationDate: null }, { publicationDate: { lte: today } }],
    };

    // 🔒 Acceso anticipado: admins ven todo el dossier; los suscriptores
    // Digital ABO ven además los artículos programados (con fecha futura).
    const session = await auth();
    const role = session?.user?.role;
    const userId = session?.user?.id;

    // 🔒 Dossier en borrador (isPublished: false): sin artículos para nadie
    // salvo admin/traductor asignado, mientras el equipo lo va armando.
    const hasEditionAccess =
      edition.isPublished ||
      role === "admin" ||
      edition.translatorId === userId;
    if (!hasEditionAccess) {
      return new Response(JSON.stringify([]), { status: 200 });
    }

    let where;
    let allowed = role === "admin";
    if (role === "admin") {
      where = { editionId: edition.id };
    } else {
      // Traductores y abonados (acceso ABO) ven además los artículos programados.
      allowed = await hasAboAccess(session);
      where = allowed
        ? {
            editionId: edition.id,
            OR: [
              publishedAndDue,
              { isPublished: false, publicationDate: { not: null } },
            ],
          }
        : { editionId: edition.id, ...publishedAndDue };
    }

    const articles = await prisma.article.findMany({
      where,
      select: {
        id: true,
        beitragsId: true,
        title: true,
        titleES: true,
        subtitle: true,
        subtitleES: true,
        isTranslatedES: true,
        legacyPath: true,
        isPublished: true,
        publicationDate: true,
        // Para distinguir los artículos del Dossier (Schwerpunkt) del resto del Heft.
        categories: { select: { name: true } },
        authors: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        publicationDate: "asc",
      },
    });

    // 🖼️ Miniatura: las imágenes viven en tabla aparte, indexadas por
    // contentId = beitragsId || id. Una sola query para todos los artículos.
    const contentIds = articles.map((a) => a.beitragsId || a.id);
    const images = contentIds.length
      ? await prisma.image.findMany({
          where: { contentType: "ARTICLE", contentId: { in: contentIds } },
          select: { contentId: true, url: true, alt: true, altES: true },
          orderBy: { id: "asc" },
        })
      : [];

    const imageByContentId = new Map();
    for (const img of images) {
      if (!imageByContentId.has(img.contentId)) {
        imageByContentId.set(img.contentId, img);
      }
    }

    const articlesWithImage = articles.map(({ beitragsId, ...rest }) => {
      const img = imageByContentId.get(beitragsId || rest.id) || null;
      return {
        ...rest,
        image: img ? { url: img.url, alt: img.alt, altES: img.altES } : null,
      };
    });

    if (withLocked && !allowed) {
      const locked = await prisma.article.findMany({
        where: {
          editionId: edition.id,
          isPublished: false,
          publicationDate: { not: null },
        },
        select: {
          id: true,
          title: true,
          titleES: true,
          subtitle: true,
          subtitleES: true,
          isTranslatedES: true,
          publicationDate: true,
          beitragsId: true,
          previewText: true,
          previewTextES: true,
          authors: { select: { id: true, name: true } },
        },
        orderBy: { publicationDate: "asc" },
      });
      const lockedImages = locked.length
        ? await prisma.image.findMany({
            where: {
              contentType: "ARTICLE",
              contentId: { in: locked.map((a) => a.beitragsId || a.id) },
            },
            select: { contentId: true, url: true, width: true, height: true },
            orderBy: { id: "asc" },
          })
        : [];
      for (const { beitragsId, ...a } of locked) {
        const img = lockedImages.find(
          (i) => i.contentId === (beitragsId || a.id),
        );
        articlesWithImage.push({
          ...a,
          images: img
            ? [{ url: img.url, width: img.width, height: img.height }]
            : [],
          isPublished: false,
          locked: true,
        });
      }
    }

    return new Response(JSON.stringify(articlesWithImage), {
      status: 200,
    });
  } catch (error) {
    console.error("Error en /api/articles/edition/[id]:", error);
    return new Response(
      JSON.stringify({ error: "Error interno", details: error.message }),
      { status: 500 },
    );
  }
}
