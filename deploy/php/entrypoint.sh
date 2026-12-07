#!/bin/sh
set -e

cd /var/www/html

mkdir -p \
	storage/app/private \
	storage/app/public \
	storage/framework/cache/data \
	storage/framework/sessions \
	storage/framework/views \
	storage/logs \
	bootstrap/cache

chown -R www-data:www-data storage bootstrap/cache public 2>/dev/null || true

# Covers live on the public disk; create the symlink if missing.
if [ ! -e public/storage ]; then
	php artisan storage:link --force || true
fi

if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
	php artisan migrate --force
fi

if [ "${SEED_PRODUCTION:-false}" = "true" ]; then
	php artisan db:seed --force
fi

# supervisord must stay root (it drops privileges per program); everything
# else (php-fpm via compose, queue/scheduler services) runs as www-data.
case "$1" in
	supervisord)
		exec "$@"
		;;
	*)
		exec su-exec www-data "$@"
		;;
esac
