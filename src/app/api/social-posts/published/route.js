import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const PAGE_SIZE = 8;
// HTML de sobra para lo que entra en la imagen; sin foto hay más lugar.
const OPENING_LENGTH = 2500;
const OPENING_LENGTH_COVER = 7000;

const issueFields = {
  select: {
    id: true,
    number: true,
    title: true,
    coverImage: true,
    datePublished: true,
  },
};

// Lo publicado en Instagram (historias y posts), para la página de links
// (pública). Un mismo artículo, una sola vez: la última publicación.
export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const page = Math.max(
      Number.parseInt(searchParams.get("page"), 10) || 1,
      1,
    );
    const query = (searchParams.get("q") || "").trim().slice(0, 100);
    const has = (...fields) =>
      fields.map((field) => ({ [field]: { contains: query } }));

    const where = {
      publishedAt: { not: null },
      AND: [
        // Nada que en la web todavía no se pueda leer.
        {
          OR: [
            { edition: { isPublished: true } },
            {
              article: {
                isPublished: true,
                OR: [{ editionId: null }, { edition: { isPublished: true } }],
              },
            },
          ],
        },
        ...(query
          ? [
              {
                OR: [
                  { edition: { OR: has("title") } },
                  {
                    article: {
                      OR: [
                        ...has("title", "titleES", "subtitle", "subtitleES"),
                        { authors: { some: { name: { contains: query } } } },
                      ],
                    },
                  },
                ],
              },
            ]
          : []),
      ],
    };

    const distinct = ["articleId", "editionId", "lang"];
    const order = [{ publishedAt: "desc" }, { id: "desc" }];
    const [all, posts] = await Promise.all([
      prisma.socialPost.findMany({
        where,
        distinct,
        orderBy: order,
        select: { id: true },
      }),
      prisma.socialPost.findMany({
        where,
        distinct,
        orderBy: order,
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        include: {
          edition: issueFields,
          article: {
            select: {
              id: true,
              beitragsId: true,
              title: true,
              subtitle: true,
              previewText: true,
              content: true,
              titleES: true,
              subtitleES: true,
              previewTextES: true,
              contentES: true,
              legacyPath: true,
              publicationDate: true,
              authors: { select: { name: true } },
              edition: issueFields,
            },
          },
        },
      }),
    ]);

    const contentIds = posts.flatMap(({ article }) =>
      article ? [article.beitragsId, article.id].filter(Boolean) : [],
    );
    const images = await prisma.image.findMany({
      where: { contentType: "ARTICLE", contentId: { in: contentIds } },
      select: {
        url: true,
        alt: true,
        title: true,
        altES: true,
        titleES: true,
        contentId: true,
      },
      orderBy: { id: "asc" },
    });

    const items = await Promise.all(
      posts.map(
        async ({
          id,
          kind,
          lang,
          background,
          publishedAt,
          article,
          edition,
        }) => {
          const issue = article ? article.edition : edition;
          const item = {
            id,
            lang,
            // La historia se muestra en formato post, roja como era.
            background: kind === "story" ? "red" : background,
            issue: issue && {
              number: issue.number,
              title: issue.title,
              cover: issue.coverImage,
              published: issue.datePublished,
            },
          };
          if (!article) {
            // "Die neue ila ist da" sigue así aunque después haya salido otra.
            const newer = await prisma.edition.count({
              where: {
                isPublished: true,
                datePublished: { gt: edition.datePublished, lte: publishedAt },
              },
            });
            return {
              ...item,
              path: `/editions/${edition.id}`,
              issue: { ...item.issue, latest: newer === 0 },
            };
          }
          const es = lang === "es" && !!article.titleES;
          const photo = images.find((i) =>
            [article.beitragsId, article.id].includes(i.contentId),
          );
          return {
            ...item,
            path: article.legacyPath,
            issue: item.issue || { published: article.publicationDate },
            article: {
              title: es ? article.titleES : article.title,
              subtitle: (es ? article.subtitleES : article.subtitle) || "",
              authors: article.authors.map((a) => a.name).join(", "),
              image: photo?.url || issue?.coverImage,
              usesCover: !photo,
              captions: photo
                ? [
                    ...(es ? [photo.titleES, photo.altES] : []),
                    photo.title,
                    photo.alt,
                  ].filter(Boolean)
                : [],
              previewText: es ? article.previewTextES : article.previewText,
              content: (es ? article.contentES : article.content)?.slice(
                0,
                photo ? OPENING_LENGTH : OPENING_LENGTH_COVER,
              ),
            },
          };
        },
      ),
    );

    const total = all.length;
    return NextResponse.json({
      total,
      pages: Math.ceil(total / PAGE_SIZE),
      posts: items,
    });
  } catch (error) {
    console.error("❌ Error leyendo posts publicados:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 },
    );
  }
}
