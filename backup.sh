#!/bin/bash
# Резервная копия базы SportCV. Положите на VPS и добавьте в cron:
#   crontab -e
#   0 4 * * * /opt/sportcv/backup.sh >> /var/log/sportcv-backup.log 2>&1
#
# Перед первым запуском: создайте папку и при желании настройте отправку в облако
# (Яндекс.Диск через rclone, S3 и т.п. — строка внизу).

set -e
BACKUP_DIR="/opt/sportcv/backups"
KEEP_DAYS=30
mkdir -p "$BACKUP_DIR"

# Читаем DATABASE_URL из .env рядом со скриптом
ENV_FILE="$(dirname "$0")/.env"
DB_URL=$(grep '^DATABASE_URL=' "$ENV_FILE" | cut -d= -f2-)

# Разбираем mysql://user:pass@host:port/db
CREDS=${DB_URL#mysql://}
USERPASS=${CREDS%%@*}
HOSTDB=${CREDS#*@}
DB_USER=${USERPASS%%:*}
DB_PASS=${USERPASS#*:}
DB_HOST=${HOSTDB%%:*}
REST=${HOSTDB#*:}
DB_PORT=${REST%%/*}
DB_NAME=${REST#*/}
DB_NAME=${DB_NAME%%\?*}

FILE="$BACKUP_DIR/sportcv-$(date +%Y-%m-%d_%H-%M).sql.gz"
mysqldump -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" -p"$DB_PASS" "$DB_NAME" | gzip > "$FILE"
echo "$(date) backup saved: $FILE ($(du -h "$FILE" | cut -f1))"

# Удаляем копии старше KEEP_DAYS дней
find "$BACKUP_DIR" -name "sportcv-*.sql.gz" -mtime +$KEEP_DAYS -delete

# Опционально: копия в облако (настройте rclone один раз: rclone config)
# rclone copy "$BACKUP_DIR" yandex:sportcv-backups --max-age 24h
