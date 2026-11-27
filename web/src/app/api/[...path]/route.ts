import { NextRequest, NextResponse } from 'next/server';

const BACKEND_ORIGIN = process.env.SAFIR_BACKEND_INTERNAL_URL || 'http://127.0.0.1:4000/api';

async function proxyToBackend(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params;
  const subPath = (path || []).join('/');
  const search = req.nextUrl.search || '';
  const targetUrl = `${BACKEND_ORIGIN}/${subPath}${search}`;

  const headers = new Headers();
  headers.set('Content-Type', req.headers.get('content-type') || 'application/json');
  const auth = req.headers.get('authorization');
  if (auth) headers.set('Authorization', auth);
  const idem = req.headers.get('x-idempotency-key');
  if (idem) headers.set('X-Idempotency-Key', idem);

  const hasBody = !['GET', 'HEAD'].includes(req.method);
  const rawBody = hasBody ? await req.text() : undefined;

  try {
    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers,
      body: rawBody && rawBody.length > 0 ? rawBody : undefined,
      cache: 'no-store',
    });

    const dataText = await upstream.text();
    const resHeaders = new Headers({
      'Content-Type': upstream.headers.get('content-type') || 'application/json',
    });
    const replayed = upstream.headers.get('x-idempotency-replayed');
    if (replayed) resHeaders.set('X-Idempotency-Replayed', replayed);

    return new NextResponse(dataText, {
      status: upstream.status,
      headers: resHeaders,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        message: `Service Backend Safir Transport indisponible (${err?.message || 'ECONNREFUSED'})`,
      },
      { status: 502 },
    );
  }
}

export const GET = proxyToBackend;
export const POST = proxyToBackend;
export const PATCH = proxyToBackend;
export const PUT = proxyToBackend;
export const DELETE = proxyToBackend;
