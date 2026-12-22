// frontend/api/proxy.ts
async function handleProxy(request: Request): Promise<Response> {
  const backendBase = process.env.BASE_URL?.trim().replace(/\/+$/, '');
  if (!backendBase) {
    return Response.json(
      { message: 'Server misconfigured: BASE_URL is missing.' },
      { status: 500 },
    );
  }

  // Extract subpath from the vercel.json rewrite (?__path=...)
  const incomingUrl = new URL(request.url);
  const subPath = incomingUrl.searchParams.get('__path') ?? '';
  incomingUrl.searchParams.delete('__path');
  const query = incomingUrl.searchParams.toString();

  // Build final NestJS URL (handles BASE_URL with or without trailing /api)
  const apiPath = `/api/${subPath}`.replace(/\/+/g, '/');
  const targetPath = backendBase.endsWith('/api')
    ? apiPath.replace(/^\/api/, '')
    : apiPath;
  const targetUrl = `${backendBase}${targetPath}${query ? `?${query}` : ''}`;

  // Forward auth + JSON headers
  const headers = new Headers();
  const auth = request.headers.get('authorization');
  if (auth) headers.set('authorization', auth);
  const contentType = request.headers.get('content-type');
  if (contentType) headers.set('content-type', contentType);
  headers.set('accept', request.headers.get('accept') ?? 'application/json');

  const hasBody = !['GET', 'HEAD'].includes(request.method);
  const upstream = await fetch(targetUrl, {
    method: request.method,
    headers,
    body: hasBody ? await request.arrayBuffer() : undefined,
  });

  const responseHeaders = new Headers();
  const upstreamType = upstream.headers.get('content-type');
  if (upstreamType) responseHeaders.set('content-type', upstreamType);

  return new Response(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export const GET = handleProxy;
export const POST = handleProxy;
export const PATCH = handleProxy;
export const PUT = handleProxy;
export const DELETE = handleProxy;