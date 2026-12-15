import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/app/auth";
import { requireAdmin } from "@/lib/apiAuth";

const KINDS = ["story", "post"];
const LANGS = ["de", "es"];

const person = { select: { name: true } };

// Imágenes de ila Stories guardadas o compartidas, la más reciente primero.
export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const posts = await prisma.socialPost.findMany({
      orderBy: { createdAt: "desc" },
      take: 500,
      include: {
        createdBy: person,
        publishedBy: person,
        visits: { select: { count: true } },
        article: {
          select: {
            id: true,
            beitragsId: true,
            title: true,
            titleES: true,
            legacyPath: true,
            edition: { select: { number: true, coverImage: true } },
          },
        },
        edition: { select: { number: true, title: true, coverImage: true } },
      },
    });

    const contentIds = posts.flatMap(({ article }) =>
      article ? [article.beitragsId, article.id].filter(Boolean) : [],
    );
    const images = await prisma.image.findMany({
      where: { contentType: "ARTICLE", contentId: { in: contentIds } },
      select: { url: true, contentId: true },
      orderBy: { id: "asc" },
    });

    return NextResponse.json(
      posts.map(({ article, edition, visits, ...post }) => {
        const issue = article ? article.edition : edition;
        const own =
          article &&
          images.find((i) =>
            [article.beitragsId, article.id].includes(i.contentId),
          );
        return {
          id: post.id,
          articleId: post.articleId,
          editionId: post.editionId,
          kind: post.kind,
          lang: post.lang,
          createdAt: post.createdAt,
          createdBy: post.createdBy?.name || null,
          publishedAt: post.publishedAt,
          publishedBy: post.publishedBy?.name || null,
          title: article
            ? (post.lang === "es" && article.titleES) || article.title
            : edition?.title,
          path: article ? article.legacyPath : `/editions/${post.editionId}`,
          issueNumber: issue?.number || null,
          image: own?.url || issue?.coverImage || null,
          visits: visits.reduce((sum, v) => sum + v.count, 0),
        };
      }),
    );
  } catch (error) {
    console.error("❌ Error leyendo publicaciones:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 },
    );
  }
}

// Se llama al guardar o compartir una imagen. Repetir la misma no suma otra fila
// mientras no esté publicada.
export async function POST(req) {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const { user } = await auth();
    const { articleId, editionId, kind, lang, background } = await req.json();
    const isId = (id) => Number.isInteger(id) && id > 0;
    if (
      !KINDS.includes(kind) ||
      !LANGS.includes(lang) ||
      isId(articleId) === isId(editionId)
    ) {
      return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
    }

    const same = {
      articleId: articleId || null,
      editionId: editionId || null,
      kind,
      lang,
      createdById: user.id,
    };
    const data = { background: background === "red" ? "red" : "light" };
    const pending = await prisma.socialPost.findFirst({
      where: { ...same, publishedAt: null },
      select: { id: true },
    });
    const post = pending
      ? await prisma.socialPost.update({
          where: { id: pending.id },
          data: { ...data, createdAt: new Date() },
        })
      : await prisma.socialPost.create({ data: { ...same, ...data } });
    return NextResponse.json({ id: post.id }, { status: 201 });
  } catch (error) {
    console.error("❌ Error registrando publicación:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 },
    );
  }
}
