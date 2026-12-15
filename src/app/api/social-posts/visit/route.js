import { prisma } from "@/lib/prisma";

// Alguien llegó desde Instagram: `?ig=story` (sticker de la historia) o
// `?ig=links` (página de links: cuenta para lo último publicado). Pública a
// propósito: solo suma uno al día de esa publicación, sin guardar nada de la persona.
export async function POST(req) {
  try {
    const { path, kind } = await req.json();
    const [, lang, rest] = /^\/(de|es)(\/.+)$/.exec(path) || [];
    if (!lang || !["story", "links"].includes(kind)) {
      return new Response(null, { status: 400 });
    }
    const issue = /^\/editions\/(\d+)\/?$/.exec(rest);
    const post = await prisma.socialPost.findFirst({
      where: {
        lang,
        ...(kind === "story" ? { kind } : { publishedAt: { not: null } }),
        ...(issue
          ? { articleId: null, editionId: Number(issue[1]) }
          : { article: { legacyPath: rest } }),
      },
      // Si se publicó más de una vez, cuenta para la última.
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      select: { id: true },
    });
    if (post) {
      const day = new Date().toLocaleDateString("sv-SE", {
        timeZone: "Europe/Berlin",
      });
      // En una sola consulta: dos visitas a la vez suman las dos.
      await prisma.$executeRaw`
        INSERT INTO SocialPostVisits (postId, day, count) VALUES (${post.id}, ${day}, 1)
        ON DUPLICATE KEY UPDATE count = count + 1`;
    }
    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("❌ Error contando visita de Instagram:", error);
    return new Response(null, { status: 500 });
  }
}
