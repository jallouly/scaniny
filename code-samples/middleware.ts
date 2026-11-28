import { NextResponse, type NextRequest } from 'next/server';
import { jwtVerify } from 'jose';
import { sessionSecret } from '@/lib/secret';

// Gate /admin behind a valid session cookie (edge-compatible check).
export async function middleware(req: NextRequest) {
  const token = req.cookies.get('session')?.value;
  if (token) {
    try {
      await jwtVerify(token, sessionSecret(), { algorithms: ['HS256'] });
      return NextResponse.next();
    } catch {}
  }
  if (req.nextUrl.pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return NextResponse.redirect(new URL('/login', req.url));
}

export const config = {
  matcher: ['/admin/:path*', '/api/admin/:path*'],
};
