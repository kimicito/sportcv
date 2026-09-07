# Деплой SportCV на sportcv.ru

## Что нужно от хостинга

- **VPS** (рекомендую, например Timeweb Cloud / reg.ru VPS, тариф от ~2 ГБ RAM) — на обычном shared-хостинге Node.js-приложение с базой не поднять.
- **MySQL 8+** (или TiDB-совместимая). На VPS ставится рядом, либо managed-база.

## Шаг 1. DNS

В панели reg.ru (где куплен домен) создайте A-запись:
- `sportcv.ru` → IP вашего VPS
- `www.sportcv.ru` → тот же IP

## Шаг 2. Сервер

```bash
# на VPS (Ubuntu 22.04+)
curl -fsSL https://get.docker.com | sh
git clone <репозиторий> sportcv   # или загрузите папку проекта по sftp
cd sportcv
```

Создайте `.env` (скопируйте из `.env.example` и подставьте свою базу):

```
DATABASE_URL=mysql://user:password@host:3306/sportcv
ADMIN_TOKEN=придумайте-длинный-случайный-токен
PORT=3000
```

## Шаг 3. Запуск

```bash
docker build -t sportcv .
docker run -d --name sportcv --restart always -p 3000:3000 --env-file .env sportcv
# первый раз — применить схему БД и заполнить демо-игрока:
docker exec sportcv npx drizzle-kit push
docker exec sportcv npx tsx db/seed.ts   # опционально, демо-данные
```

## Шаг 4. HTTPS и домен (nginx + certbot)

```bash
apt install -y nginx certbot python3-certbot-nginx
```

`/etc/nginx/sites-available/sportcv`:

```nginx
server {
    server_name sportcv.ru www.sportcv.ru;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

```bash
ln -s /etc/nginx/sites-available/sportcv /etc/nginx/sites-enabled/
certbot --nginx -d sportcv.ru -d www.sportcv.ru
```

Готово: `https://sportcv.ru` — сайт, `https://sportcv.ru/admin` — админка.

## Рабочий процесс после деплоя

1. Заходите в `/admin` по токену.
2. «+ Ребёнок» → имя, адрес (slug), спорт, амплуа → показатели создаются по шаблону.
3. Родителям даёте ссылку `sportcv.ru/p/ivan-p`.
4. После каждого матча: «Сезоны и статистика» → правите цифры протокола, добавляете видео и таймкоды.

## Обновление сайта

```bash
git pull          # или заново загрузить файлы
docker build -t sportcv . && docker rm -f sportcv && docker run -d --name sportcv --restart always -p 3000:3000 --env-file .env sportcv
```

Данные в базе при обновлениях не теряются.
