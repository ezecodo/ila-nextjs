import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/apiAuth";

// Búsqueda por significado sobre el archivo. La hace el servicio `ila-rag`, un
// proceso aparte en la misma máquina (proyecto propio, fuera de este repo).
const SERVICE_URL = "http://127.0.0.1:4340/buscar";
const RESULTS = 15;

export async function GET(req) {
  const denied = await requireAdmin();
  if (denied) return denied;

  const q = (new URL(req.url).searchParams.get("q") || "").trim();
  if (!q || q.length > 300) {
    return NextResponse.json({ error: "Consulta inválida" }, { status: 400 });
  }

  let found;
  try {
    const res = await fetch(
      `${SERVICE_URL}?${new URLSearchParams({ q, n: String(RESULTS) })}`,
      { cache: "no-store", signal: AbortSignal.timeout(15_000) },
    );
    if (!res.ok) throw new Error(`ila-rag respondió ${res.status}`);
    found = (await res.json()).resultados;
  } catch (error) {
    console.error("❌ Archivsuche:", error);
    Sentry.captureException(error);
    return NextResponse.json(
      { error: "El buscador del archivo no responde" },
      { status: 503 },
    );
  }

  try {
    // El índice puede ser más viejo que la base: los datos salen de acá, y lo que ya
    // no está publicado no se muestra.
    const articles = await prisma.article.findMany({
      where: {
        id: { in: found.map((r) => r.articuloId) },
        isPublished: true,
        OR: [{ editionId: null }, { edition: { isPublished: true } }],
      },
      select: {
        id: true,
        title: true,
        subtitle: true,
        legacyPath: true,
        publicationDate: true,
        authors: { select: { name: true } },
        edition: { select: { number: true, datePublished: true } },
      },
    });
    const byId = new Map(articles.map((a) => [a.id, a]));

    const results = found.flatMap((r) => {
      const a = byId.get(r.articuloId);
      if (!a) return [];
      const date = a.edition?.datePublished || a.publicationDate;
      return {
        id: a.id,
        title: a.title,
        subtitle: a.subtitle,
        path: a.legacyPath,
        issue: a.edition?.number ?? null,
        year: date ? new Date(date).getUTCFullYear() : null,
        authors: a.authors.map((p) => p.name),
        excerpt: r.texto.slice(0, 600),
      };
    });
    return NextResponse.json({ results });
  } catch (error) {
    console.error("❌ Archivsuche:", error);
    Sentry.captureException(error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 },
    );
  }
}
