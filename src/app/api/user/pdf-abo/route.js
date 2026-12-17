import { NextResponse } from "next/server";
import { auth } from "@/app/auth";
import { prisma } from "@/lib/prisma";
import { hasAboAccess } from "@/lib/aboAccess";

// GET — comprueba si el usuario actual tiene PDF ABO activo.
// Para los abonados devuelve además desde cuándo y hasta cuándo vale
// (`since`/`until`, para el saludo del panel). Admins y traductores tienen el
// acceso por su rol, sin invitación: sin fechas.
export async function GET() {
  try {
    const session = await auth();

    if (!session?.user?.email) {
      return NextResponse.json({ hasPdfAbo: false }, { status: 401 });
    }

    const hasPdfAbo = await hasAboAccess(session);
    let since = null;
    let until = null;
    if (hasPdfAbo) {
      const invitation = await prisma.pdfAboInvitation.findUnique({
        where: { email: session.user.email.toLowerCase() },
        select: { startDate: true, redeemedAt: true, endDate: true },
      });
      since = invitation?.startDate || invitation?.redeemedAt || null;
      until = invitation?.endDate || null;
    }
    return NextResponse.json({ hasPdfAbo, since, until });
  } catch (error) {
    console.error("❌ Error checking PDF ABO:", error);
    return NextResponse.json({ hasPdfAbo: false }, { status: 500 });
  }
}
