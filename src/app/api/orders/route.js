import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendDossierOrderConfirmationEmail } from "@/lib/email";
import { requireAdmin } from "@/lib/apiAuth";
import { botReason } from "@/lib/botGuard";

// Igual que en la página: las ofertas valen a partir de 3 ejemplares
const OFFER_MIN = 3;

// 🔹 OBTENER TODOS LOS PEDIDOS + CONTADOR DE NUEVOS
// GET — lista de pedidos con datos personales de compradores/destinatarios:
// solo admin (lo consume el dashboard). El POST de más abajo es el formulario
// público de pedido y queda abierto a propósito.
export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  try {
    const orders = await prisma.order.findMany({
      include: {
        items: {
          include: {
            edition: true,
          },
        },
        recipients: true,
      },
      orderBy: { createdAt: "desc" },
    });

    // 🔹 Contar pedidos nuevos (isNew = true)
    const newOrdersCount = await prisma.order.count({
      where: { isNew: true },
    });

    // 🔹 Devolver ambos datos
    return NextResponse.json({ orders, newOrdersCount }, { status: 200 });
  } catch (error) {
    console.error("❌ Error fetching orders:", error);
    return NextResponse.json(
      { error: "Failed to fetch orders" },
      { status: 500 },
    );
  }
}

// 🔹 CREAR NUEVO PEDIDO
export async function POST(req) {
  try {
    const body = await req.json();
    const { locale } = body;

    // Bot (campo oculto relleno o enviado al instante): se responde "ok" sin
    // guardar ni mandar mails, ver src/lib/botGuard.js
    const bot = botReason(body);
    if (bot) {
      console.warn(`🤖 Pedido descartado (${bot})`);
      return NextResponse.json({ success: true }, { status: 201 });
    }

    const {
      salutation,
      firstName,
      lastName,
      institution,
      street,
      addressExtra,
      zip,
      city,
      country,
      phone,
      email,
      message,
      items,
      recipients,
    } = body;

    // Validación de campos requeridos del comprador
    if (
      !firstName ||
      !lastName ||
      !street ||
      !zip ||
      !city ||
      !country ||
      !email
    ) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 },
      );
    }

    // El pedido tiene que llevar Hefte, con cantidades enteras y positivas
    if (
      !Array.isArray(items) ||
      items.length === 0 ||
      items.some(
        (it) =>
          !Number.isInteger(Number(it?.editionId)) ||
          !Number.isInteger(it?.qty) ||
          it.qty < 1,
      )
    ) {
      return NextResponse.json(
        { error: "Order has no items" },
        { status: 400 },
      );
    }

    // Mínimo de las ofertas especiales
    const offers = await prisma.edition.findMany({
      where: {
        id: { in: items.map((it) => Number(it.editionId)) },
        isSpecialOffer: true,
      },
      select: { id: true },
    });
    const offerIds = new Set(offers.map((e) => e.id));
    const offerQty = items
      .filter((it) => offerIds.has(Number(it.editionId)))
      .reduce((sum, it) => sum + it.qty, 0);
    if (offerQty > 0 && offerQty < OFFER_MIN) {
      return NextResponse.json(
        { error: `Special offers require at least ${OFFER_MIN} copies` },
        { status: 400 },
      );
    }

    // Normalizar y validar destinatarios alternativos (máx. 2)
    const recipientsInput = Array.isArray(recipients) ? recipients : [];
    if (recipientsInput.length > 2) {
      return NextResponse.json(
        { error: "Maximum 2 alternate recipients allowed" },
        { status: 400 },
      );
    }
    for (const r of recipientsInput) {
      if (
        !r.firstName ||
        !r.lastName ||
        !r.street ||
        !r.zip ||
        !r.city ||
        !r.country
      ) {
        return NextResponse.json(
          { error: "Missing recipient fields" },
          { status: 400 },
        );
      }
    }

    // Pedido + destinatarios + Hefte, todo o nada. Va como lote y no como
    // transacción interactiva: esa se corta a los 5 s y, con la base remota
    // (desarrollo), un pedido de dos Hefte ya los pasaba. Por eso los ids se
    // generan acá, para enlazar las filas sin esperar respuesta.
    const orderId = randomUUID();
    const recipientRows = recipientsInput.map((r) => ({
      id: randomUUID(),
      orderId,
      salutation: r.salutation || null,
      firstName: r.firstName,
      lastName: r.lastName,
      institution: r.institution || null,
      street: r.street,
      addressExtra: r.addressExtra || null,
      zip: r.zip,
      city: r.city,
      country: r.country,
      phone: r.phone || null,
    }));
    const [order] = await prisma.$transaction([
      prisma.order.create({
        data: {
          id: orderId,
          salutation,
          firstName,
          lastName,
          institution,
          street,
          addressExtra,
          zip,
          city,
          country,
          phone,
          email,
          message,
          isNew: true,
        },
      }),
      ...(recipientRows.length
        ? [prisma.orderRecipient.createMany({ data: recipientRows })]
        : []),
      prisma.orderItem.createMany({
        data: items.map((item) => ({
          orderId,
          editionId: Number(item.editionId),
          qty: item.qty,
          recipientId: recipientRows[item.recipientIndex]?.id ?? null,
        })),
      }),
    ]);

    // Intentar enviar email — si falla, NO romper el pedido
    try {
      await sendDossierOrderConfirmationEmail(order, locale);
    } catch (emailErr) {
      console.error("⚠️ Error sending email:", emailErr);
    }

    return NextResponse.json(order, { status: 201 });
  } catch (error) {
    console.error("❌ Error creating order:", error);
    return NextResponse.json(
      { error: "Failed to create order" },
      { status: 500 },
    );
  }
}
