import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

// Customer-facing order status. The table token acts as the access key:
// an order is only visible from the table that placed it.
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ token: string; orderId: string }> }
) {
  const { token, orderId } = await params;
  const order = await db.order.findUnique({
    where: { id: Number(orderId) || 0 },
    include: { table: true },
  });
  if (!order || order.table.qrToken !== token) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  return NextResponse.json({ status: order.status, total: order.total });
}
