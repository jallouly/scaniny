import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getSettings } from '@/lib/settings';
import { emitOrderEvent } from '@/lib/events';
import { clientIp, hit } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

type CartPayload = {
  note?: string | null;
  items?: { menuItemId?: unknown; quantity?: unknown; note?: unknown }[];
};

// Place an order for a table. Persist first, then notify (plan §4).
// Prices are always taken from the database, never from the client.
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  // Anti-spam: anyone holding a printed QR can post, so cap per IP and per table.
  if (!hit(`order-ip:${clientIp(req.headers)}`, 10, 60_000) || !hit(`order-table:${token}`, 30, 10 * 60_000)) {
    return NextResponse.json({ error: 'Too many orders, please wait a moment' }, { status: 429 });
  }

  const settings = await getSettings();
  if (!settings.acceptingOrders) {
    return NextResponse.json({ error: 'Not accepting orders' }, { status: 403 });
  }

  const table = await db.table.findUnique({ where: { qrToken: token } });
  if (!table || !table.active) {
    return NextResponse.json({ error: 'Invalid table' }, { status: 404 });
  }

  let body: CartPayload;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }

  const rawItems = Array.isArray(body.items) ? body.items : [];
  const lines = rawItems
    .map((l) => ({
      menuItemId: Number(l.menuItemId),
      quantity: Math.min(50, Math.max(1, Math.floor(Number(l.quantity) || 0))),
      note: typeof l.note === 'string' ? l.note.slice(0, 300) : null,
    }))
    .filter((l) => Number.isInteger(l.menuItemId) && l.quantity >= 1);

  if (lines.length === 0 || lines.length > 50) {
    return NextResponse.json({ error: 'Empty order' }, { status: 400 });
  }

  const menuItems = await db.menuItem.findMany({
    where: { id: { in: lines.map((l) => l.menuItemId) }, available: true },
  });
  const byId = new Map(menuItems.map((m) => [m.id, m]));
  if (lines.some((l) => !byId.has(l.menuItemId))) {
    return NextResponse.json({ error: 'Some items are no longer available' }, { status: 409 });
  }

  const total = lines.reduce((s, l) => s + byId.get(l.menuItemId)!.price * l.quantity, 0);

  const order = await db.order.create({
    data: {
      tableId: table.id,
      status: 'NEW',
      total,
      customerNote: typeof body.note === 'string' ? body.note.slice(0, 500) : null,
      items: {
        create: lines.map((l) => ({
          menuItemId: l.menuItemId,
          quantity: l.quantity,
          unitPrice: byId.get(l.menuItemId)!.price,
          note: l.note,
        })),
      },
    },
  });

  emitOrderEvent({ type: 'order:new', orderId: order.id });

  return NextResponse.json({ orderId: order.id });
}
