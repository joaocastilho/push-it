import pkg from '../package.json';
import { PAIR_DO_NAME, RoomDO, VAPID_DO_NAME, type Env } from './room-do';

export { RoomDO };

const ROOM_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;

const SECURITY_HEADERS: Record<string, string> = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'DENY',
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
  'cross-origin-opener-policy': 'same-origin-allow-popups',
  'cross-origin-resource-policy': 'same-origin',
  'permissions-policy': 'camera=(), geolocation=(), microphone=()',
  'content-security-policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob:",
    "connect-src 'self' ws: wss:",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join('; '),
};

function withSecurityHeaders(
  res: Response,
  cacheMode: 'default' | 'no-store' | 'no-cache' = 'default',
): Response {
  if (res.status === 101) return res;
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(k)) headers.set(k, v);
  }
  if (cacheMode === 'no-store') {
    headers.set('cache-control', 'no-store');
  } else if (cacheMode === 'no-cache') {
    headers.set('cache-control', 'no-cache');
  }
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/version' && request.method === 'GET') {
      return withSecurityHeaders(
        Response.json({
          version: pkg.version,
          accessKeyRequired: Boolean(env.ACCESS_KEY && env.ACCESS_KEY.trim().length > 0),
        }),
        'no-store',
      );
    }

    if (url.pathname === '/api/pair/resolve' && request.method === 'POST') {
      const pairStub = env.ROOMS.get(env.ROOMS.idFromName(PAIR_DO_NAME));
      const clientIp =
        request.headers.get('cf-connecting-ip') ||
        request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
        'unknown';
      const fwdHeaders = new Headers(request.headers);
      fwdHeaders.set('x-client-ip', clientIp);
      const fwdReq = new Request(request.url, {
        method: 'POST',
        headers: fwdHeaders,
        body: request.body,
      });
      const res = await pairStub.fetch(fwdReq);
      return withSecurityHeaders(res, 'no-store');
    }

    const roomMatch = url.pathname.match(
      /^\/api\/room\/([^/]+)\/(init|join|invites|pin|ws-ticket|ws|send|delete-message|clear-history|sync-history|ack|pending|devices|subscribe|status|vapid-public-key|blob\/[A-Za-z0-9_-]{8,64})$/,
    );
    if (roomMatch) {
      const roomId = roomMatch[1];
      if (!ROOM_ID_RE.test(roomId) || roomId === VAPID_DO_NAME || roomId === PAIR_DO_NAME) {
        return withSecurityHeaders(
          Response.json({ error: 'Invalid roomId' }, { status: 400 }),
          'no-store',
        );
      }
      const id = env.ROOMS.idFromName(roomId);
      const stub = env.ROOMS.get(id);
      const res = await stub.fetch(request);
      return withSecurityHeaders(res, 'no-store');
    }

    if (url.pathname.startsWith('/api/')) {
      return withSecurityHeaders(
        Response.json({ error: 'Not Found' }, { status: 404 }),
        'no-store',
      );
    }

    const assetRes = await env.ASSETS.fetch(request);
    const contentType = assetRes.headers.get('content-type') || '';
    const isVolatileAsset =
      url.pathname === '/' ||
      url.pathname === '/index.html' ||
      url.pathname === '/sw.js' ||
      url.pathname === '/manifest.webmanifest' ||
      contentType.includes('text/html');
    return withSecurityHeaders(assetRes, isVolatileAsset ? 'no-cache' : 'default');
  },
} satisfies ExportedHandler<Env>;
