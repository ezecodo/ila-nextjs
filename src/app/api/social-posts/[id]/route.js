import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/app/auth";
import { requireAdmin } from "@/lib/apiAuth";

const failed = (error) => {
  console.error("❌ Error cambiando publicación:", error);
  return NextResponse.json(
    { error: "Error interno del servidor" },
    { status: 500 },
  );
};

// `published: true` = ya está en Instagram; `false` lo deshace.
export async function PATCH(req, { params }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const id = Number((await params).id);
    const { published } = await req.json();
    if (!Number.isInteger(id) || typeof published !== "boolean") {
      return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
    }
    const { user } = await auth();
    // Solo si cambia de estado: dos personas a la vez no se pisan la fecha.
    await prisma.socialPost.updateMany({
      where: { id, publishedAt: published ? null : { not: null } },
      data: published
        ? { publishedAt: new Date(), publishedById: user.id }
        : { publishedAt: null, publishedById: null },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return failed(error);
  }
}

// Solo lo que nunca se publicó.
export async function DELETE(_req, { params }) {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const id = Number((await params).id);
    if (!Number.isInteger(id)) {
      return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
    }
    await prisma.socialPost.deleteMany({ where: { id, publishedAt: null } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return failed(error);
  }
}
