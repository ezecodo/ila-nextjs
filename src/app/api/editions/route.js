import { NextResponse } from "next/server";
import { uploadFile, toSlug } from "@/lib/localUpload";
import { auth } from "@/app/auth";

import { prisma } from "@/lib/prisma"; // ✅ Usa la instancia compartida
import { requireAdmin } from "@/lib/apiAuth";
export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);

    // flags / filtros
    const current = searchParams.get("current");
    const adminRequested = searchParams.get("admin") === "true";
    const year = searchParams.get("year");

    // 🔒 El modo admin=true devuelve dossiers en borrador (isPublished:false)
    // y datos internos (traductor asignado, etc.) — sin este chequeo, cualquiera
    // podía pedir ?admin=true sin sesión y esquivar el gate de publicación.
    const session = await auth();
    const admin = adminRequested && session?.user?.role === "admin";
    if (adminRequested && !admin) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    if (current === "true") {
      const edition = await prisma.edition.findFirst({
        where: { isCurrent: true, isPublished: true },
        include: {
          regions: { select: { id: true, name: true, nameES: true } },
          topics: { select: { id: true, name: true, nameES: true } },
        },
      });
      return new Response(JSON.stringify(edition), { status: 200 });
    }

    // where dinámico (para filtrar por año si viene)
    // 🧭 Filtros dinámicos combinados correctamente
    let where = {};

    const translatorId = searchParams.get("translatorId");
    if (translatorId) {
      where.translatorId = translatorId;
    }
    // 👇 AQUÍ agregas las líneas NUEVAS (después de translatorId)
    const translated = searchParams.get("translated");
    if (translated === "true") {
      where.articles = {
        some: {
          isTranslatedES: true,
          needsReviewES: false,
        },
      };
    }
    if (year) {
      const y = Number(year);
      if (!Number.isNaN(y)) {
        where.datePublished = {
          gte: new Date(`${y}-01-01T00:00:00.000Z`),
          lte: new Date(`${y}-12-31T23:59:59.999Z`),
        };
      }
    }

    // 🟣 Filtro por estado(s) de traducción (p. ej. ?status=in_progress,submitted)
    const status = searchParams.get("status");
    if (status) {
      where.translationStatus = { in: status.split(",") };
    }
    // Orden seguro
    const allowedSortFields = new Set([
      "id",
      "number",
      "title",
      "subtitle",
      "datePublished",
      "isCurrent",
      "isAvailableToOrder",
      "createdAt",
    ]);
    const sortField = searchParams.get("sortField") || "number";
    const sortOrder = (searchParams.get("sortOrder") || "desc").toLowerCase();
    const orderBy = allowedSortFields.has(sortField)
      ? { [sortField]: sortOrder === "asc" ? "asc" : "desc" }
      : { number: "desc" };

    // 🔒 Dossiers en borrador ocultos salvo para admin — ya sea vía ?admin=true
    // (listado paginado del dashboard) o una sesión admin normal navegando la
    // lista plana (p. ej. el selector "Magazinausgabe" al cargar un artículo,
    // que necesita poder elegir un dossier todavía en borrador).
    // `?published=true` fuerza el filtro aunque la sesión sea admin: lo usan las
    // vistas públicas (landing) para que un admin logueado vea lo mismo que un
    // lector y no aparezca un Dossier en borrador sin artículos.
    const publishedOnly = searchParams.get("published") === "true";
    if (publishedOnly || (!admin && session?.user?.role !== "admin")) {
      where.isPublished = true;
    }

    // Si viene admin=true → devolvemos paginado { items, totalPages }
    if (admin) {
      const page = Math.max(parseInt(searchParams.get("page") || "1", 10), 1);
      const limit = Math.min(
        Math.max(parseInt(searchParams.get("limit") || "20", 10), 1),
        500
      );
      const skip = (page - 1) * limit;

      const [total, items] = await Promise.all([
        prisma.edition.count({ where }),
        prisma.edition.findMany({
          where,
          orderBy,
          skip,
          take: limit,
          include: {
            translator: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
            regions: { select: { id: true, name: true, nameES: true } },
            topics: { select: { id: true, name: true, nameES: true } },
            pdf: { select: { pdfUrl: true, fileSize: true, uploadedAt: true } },
          },
        }),
      ]);

      const totalPages = Math.max(1, Math.ceil(total / limit));

      return new Response(JSON.stringify({ items, totalPages, page, total }), {
        status: 200,
      });
    }

    // `fields=card` → solo lo que necesita una portada en un listado. La respuesta
    // completa trae el editorial y el índice (HTML) de todos los dossiers: ~3 MB.
    if (searchParams.get("fields") === "card") {
      const cards = await prisma.edition.findMany({
        where,
        orderBy,
        select: {
          id: true,
          number: true,
          title: true,
          titleES: true,
          coverImage: true,
          datePublished: true,
          isAvailableToOrder: true,
          isSpecialOffer: true,
          regions: { select: { id: true, name: true, nameES: true } },
          topics: { select: { id: true, name: true, nameES: true } },
        },
      });
      return new Response(JSON.stringify(cards), { status: 200 });
    }

    // Público (sin admin) → lista plana
    const editions = await prisma.edition.findMany({
      where,
      orderBy,
      include: {
        regions: { select: { id: true, name: true, nameES: true } },
        topics: { select: { id: true, name: true, nameES: true } },
      },
    });

    return new Response(JSON.stringify(editions), { status: 200 });
  } catch (error) {
    console.error("Error fetching editions:", error);
    return new Response(JSON.stringify({ error: "Error fetching editions" }), {
      status: 500,
    });
  }
}

export async function POST(req) {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const formData = await req.formData();

    const number = parseInt(formData.get("number"), 10);
    const title = formData.get("title");
    const isAvailableToOrder = formData.get("isAvailableToOrder") === "true";
    const subtitle = formData.get("subtitle") || null;
    const datePublished = formData.get("datePublished");
    const summary = formData.get("summary") || ""; // Editorial es opcional al crear
    const tableOfContents = formData.get("tableOfContents") || null;
    const isCurrent = formData.get("isCurrent") === "true";
    // 🔒 Si el campo no viene (formularios viejos/otros clientes), por defecto
    // publicado — mismo comportamiento de siempre. Solo queda en borrador si
    // se manda explícitamente "false" (checkbox destildado a propósito).
    const isPublished = formData.get("isPublished") !== "false";

    const regions = JSON.parse(formData.get("regions") || "[]");
    const topics = JSON.parse(formData.get("topics") || "[]");

    const coverImageFile = formData.get("coverImage");

    // Validaciones básicas
    if (!number || !title) {
      console.error("Campos obligatorios faltantes:", {
        number,
        title,
      });
      return NextResponse.json(
        { error: "Campos obligatorios faltantes" },
        { status: 400 }
      );
    }

    console.log("Datos recibidos:", {
      number,
      title,
      subtitle,
      datePublished,
      summary,
      tableOfContents,
      isCurrent,
      regions,
      topics,
    });

    // Subir imagen de portada al servidor local
    const coverImagePath = coverImageFile
      ? (await uploadFile(coverImageFile, "images", `edition_${number}_${toSlug(title)}`)).url
      : null;

    console.log("URL de portada:", { coverImagePath });

    // Crear nueva edición en la base de datos
    const newEdition = await prisma.edition.create({
      data: {
        number,
        title,
        subtitle,
        datePublished: new Date(datePublished),
        summary,
        tableOfContents,
        isCurrent,
        coverImage: coverImagePath, // Guardar URL de Cloudinary
        isAvailableToOrder,
        isPublished,
        publishedAt: isPublished ? new Date() : null,
        regions: regions.length
          ? { connect: regions.map((id) => ({ id })) }
          : undefined,
        topics: topics.length
          ? { connect: topics.map((id) => ({ id })) }
          : undefined,
      },
      include: { regions: true, topics: true },
    });

    console.log("Edición creada exitosamente:", newEdition);

    return NextResponse.json(newEdition, { status: 201 });
  } catch (error) {
    console.error("Error al crear la edición:", error);
    return NextResponse.json(
      { error: "Error interno del servidor", details: error.message },
      { status: 500 }
    );
  }
}
