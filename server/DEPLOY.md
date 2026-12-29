# Деплой онлайн-сервера «Тормоз 52»

Сервер готов к бесплатному запуску на **Render** или **Railway**: добавлен HTTP healthcheck (`/health`), привязка к `0.0.0.0:$PORT` и ping/pong keepalive каждые 30 секунд.

## Вариант 1: Render (рекомендуется)
1. Залей папку `tormoz52` (или только `server`) в новый репозиторий на GitHub.
2. Зайди на https://render.com → **New +** → **Blueprint** (если залил весь проект с `render.yaml`) или **Web Service** (если только `server/`).
3. Если создаёшь **Web Service** вручную:
   - **Root Directory:** `server`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Plan:** Free
4. После деплоя получишь адрес вида `https://tormoz52-server.onrender.com`.
5. Проверь в браузере `/health` — должно вернуть `{"ok":true,...}`.

> Для игры в поле **«Адрес сервера (WebSocket)»** укажи `wss://` вместо `https://`:
> `wss://tormoz52-server.onrender.com`

## Вариант 2: Railway
1. Залей `server/` (или весь проект) на GitHub.
2. На https://railway.app выбери **New Project** → **Deploy from GitHub repo**.
3. В настройках сервиса укажи **Root Directory:** `server` (конфиг `railway.json` подхватится сам).
4. Во вкладке **Settings → Networking** нажми **Generate Domain**.
5. В игре используй `wss://<твой-домен>.up.railway.app`.

## Важный нюанс для Render Free
На бесплатном тарифе Render сервер «засыпает» через ~15 минут без активности. Первый запрос после сна будит его за 30–50 секунд — просто открой `/health` перед матчем или подожди полминуты при первом подключении.
