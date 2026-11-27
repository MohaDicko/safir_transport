import { NextRequest, NextResponse } from 'next/server';
import { handleStandaloneRequest } from '@/lib/standalone-backend';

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

  // On Vercel without external backend URL, immediately run the standalone serverless engine
  const isVercelWithoutBackend =
    Boolean(process.env.VERCEL) && !process.env.SAFIR_BACKEND_INTERNAL_URL;

  if (!isVercelWithoutBackend) {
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
    } catch {
      // Fall back to standalone serverless engine if local/remote NestJS is unreachable
    }
  }

  let parsedBody: any = {};
  if (rawBody) {
    try {
      parsedBody = JSON.parse(rawBody);
    } catch {
      parsedBody = {};
    }
  }

  const standalone = handleStandaloneRequest(req.method, subPath, parsedBody, req.headers);
  const resHeaders = new Headers({ 'Content-Type': 'application/json' });
  if (standalone.replayed) resHeaders.set('X-Idempotency-Replayed', standalone.replayed);

  return NextResponse.json(standalone.data, {
    status: standalone.status,
    headers: resHeaders,
  });
}

export const GET = proxyToBackend;
export const POST = proxyToBackend;
export const PATCH = proxyToBackend;
export const PUT = proxyToBackend;
export const DELETE = proxyToBackend;
