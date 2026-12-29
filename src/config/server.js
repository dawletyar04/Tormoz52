// Автоопределение адреса WebSocket-сервера (wss:// на продакшене, ws:// локально и в LAN)
export const DEFAULT_RENDER_WS = 'wss://tormoz52-server.onrender.com';

export function resolveDefaultServerUrl(savedUrl = '') {
  const saved = String(savedUrl || '').trim();
  const winOverride = typeof window !== 'undefined' && typeof window.TORMOZ52_SERVER_URL === 'string'
    ? window.TORMOZ52_SERVER_URL.trim()
    : '';
  if (winOverride) return winOverride;

  const host = typeof window !== 'undefined' ? window.location.hostname : '';
  const proto = typeof window !== 'undefined' ? window.location.protocol : '';
  const isLocalhost = host === 'localhost' || host === '127.0.0.1';
  const isLan = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host);

  if (saved && !(proto === 'https:' && saved.startsWith('ws://'))) {
    if (isLan && /localhost|127\.0\.0\.1/.test(saved)) return `ws://${host}:8080`;
    return saved;
  }

  if (isLan) return `ws://${host}:8080`;
  if (isLocalhost) return 'ws://localhost:8080';

  const meta = typeof document !== 'undefined'
    ? document.querySelector('meta[name="tormoz52-ws"]')
    : null;
  const metaUrl = meta?.getAttribute('content')?.trim();
  if (metaUrl) return metaUrl;

  return DEFAULT_RENDER_WS;
}
