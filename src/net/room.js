// Глава 4.1: Клиент онлайн-комнат (WebSocket) с авто-переподключением на то же место
// Работает с любым совместимым ws:// или wss:// сервером (server/server.js)

const TOKEN_KEY = 'tormoz52_reconnect_token';

function getOrCreateToken() {
  try {
    let t = sessionStorage.getItem(TOKEN_KEY);
    if (!t) {
      t = `tok_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem(TOKEN_KEY, t);
    }
    return t;
  } catch {
    return `tok_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `TRM-${code}`;
}

export function createRoomClient({ onStatus, onMessage } = {}) {
  let ws = null;
  let roomCode = '';
  let lastServerUrl = '';
  let lastAvatar = null;
  let playerName = '';
  let connected = false;
  let manualClose = false;
  let reconnectAttempts = 0;
  let reconnectTimer = null;
  const token = getOrCreateToken();

  function clearReconnect() {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  }

  function emitStatus(state, text) {
    if (onStatus) onStatus({ state, text, roomCode, connected });
  }

  function openSocket({ serverUrl, code, quick = false, isReconnect = false }) {
    if (ws) {
      try { ws.close(); } catch { /* ignore */ }
      ws = null;
    }
    lastServerUrl = serverUrl;
    roomCode = quick && !isReconnect ? '' : code;

    emitStatus(
      'connecting',
      isReconnect
        ? `Переподключение (${reconnectAttempts}/3)...`
        : 'Подключаемся... сервер может просыпаться до минуты'
    );

    try {
      ws = new WebSocket(serverUrl);
    } catch {
      emitStatus('error', 'Неверный адрес WebSocket-сервера');
      return false;
    }

    const sock = ws;
    sock.addEventListener('open', () => {
      if (ws !== sock) return;
      connected = true;
      reconnectAttempts = 0;
      clearReconnect();
      sock.send(JSON.stringify({
        type: isReconnect ? 'reconnect' : (quick ? 'quick' : 'join'),
        room: roomCode,
        name: playerName,
        avatar: lastAvatar || null,
        token,
      }));
      emitStatus('connected', isReconnect ? 'Связь восстановлена!' : 'Подключено');
    });

    sock.addEventListener('message', (evt) => {
      if (ws !== sock) return;
      try {
        const msg = JSON.parse(evt.data);
        if (msg.type === 'joined') roomCode = msg.room;
        if (onMessage) onMessage(msg);
      } catch {
        // ignore malformed packets
      }
    });

    sock.addEventListener('close', () => {
      if (ws !== sock) return;
      connected = false;
      if (!manualClose && roomCode && lastServerUrl && reconnectAttempts < 3) {
        reconnectAttempts += 1;
        const delay = reconnectAttempts === 1 ? 1200 : reconnectAttempts === 2 ? 2500 : 4000;
        emitStatus('connecting', `Обрыв связи. Возвращаемся за стол (${reconnectAttempts}/3)...`);
        clearReconnect();
        reconnectTimer = setTimeout(() => {
          openSocket({ serverUrl: lastServerUrl, code: roomCode, isReconnect: true });
        }, delay);
        return;
      }
      emitStatus('idle', 'Соединение закрыто');
    });

    sock.addEventListener('error', () => {
      if (ws !== sock) return;
      connected = false;
      emitStatus('error', 'Сервер недоступен. Подожди немного или проверь wss:// адрес.');
    });

    return true;
  }

  function disconnect() {
    manualClose = true;
    clearReconnect();
    reconnectAttempts = 0;
    if (ws) {
      try { ws.close(); } catch { /* ignore */ }
      ws = null;
    }
    connected = false;
    roomCode = '';
    emitStatus('idle', 'Не подключено');
  }

  function connect({ serverUrl, code, nickname, avatar, quick = false }) {
    disconnect();
    manualClose = false;
    const cleanUrl = String(serverUrl || '').trim();
    const cleanCode = quick ? '' : String(code || '').trim().toUpperCase() || generateRoomCode();
    playerName = String(nickname || 'Игрок').trim().slice(0, 14);
    lastAvatar = avatar || null;

    if (!cleanUrl) {
      emitStatus('error', 'Укажи адрес сервера (например, wss://...)');
      return false;
    }

    return openSocket({ serverUrl: cleanUrl, code: cleanCode, quick, isReconnect: false });
  }

  // Ручной возврат, когда авто-попытки закончились
  function canRejoin() {
    return !manualClose && !connected && Boolean(roomCode && lastServerUrl);
  }

  function rejoin() {
    if (!canRejoin()) return false;
    clearReconnect();
    reconnectAttempts = 0;
    return openSocket({ serverUrl: lastServerUrl, code: roomCode, isReconnect: true });
  }

  function send(payload) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify({ ...payload, room: roomCode }));
    return true;
  }

  return {
    connect,
    disconnect,
    canRejoin,
    rejoin,
    send,
    isConnected: () => connected,
    getRoomCode: () => roomCode,
  };
}
