#!/usr/bin/env bash
set -euo pipefail

readonly DEPLOY_HOST="${DEPLOY_HOST:-seoul}"
readonly DEPLOY_OWNER="${DEPLOY_OWNER:-ubuntu}"
readonly SITE_ROOT="/var/www/blog.limen.codes"
readonly RELEASE_ID="${RELEASE_ID:-$(date -u +%Y%m%d%H%M%S)}"
readonly RELEASE_DIR="${SITE_ROOT}/releases/${RELEASE_ID}"
readonly REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
readonly NGINX_CONFIG="${REPO_ROOT}/ops/nginx/blog.limen.codes.conf"

if [[ ! "${RELEASE_ID}" =~ ^[0-9A-Za-z._-]+$ ]]; then
	echo "RELEASE_ID may contain only letters, digits, dots, underscores, and hyphens." >&2
	exit 2
fi

cd "${REPO_ROOT}"
npm run check
npm run build

ssh "${DEPLOY_HOST}" sudo install -d -o "${DEPLOY_OWNER}" -g www-data -m 0755 "${RELEASE_DIR}"
rsync -az --checksum dist/ "${DEPLOY_HOST}:${RELEASE_DIR}/"
ssh "${DEPLOY_HOST}" sudo chown -R www-data:www-data "${RELEASE_DIR}"

scp "${NGINX_CONFIG}" "${DEPLOY_HOST}:/tmp/blog.limen.codes.conf"
ssh "${DEPLOY_HOST}" sudo install -m 0644 /tmp/blog.limen.codes.conf /etc/nginx/sites-available/blog.limen.codes
ssh "${DEPLOY_HOST}" sudo ln -sfn /etc/nginx/sites-available/blog.limen.codes /etc/nginx/sites-enabled/blog.limen.codes
ssh "${DEPLOY_HOST}" sudo nginx -t

CURRENT_TARGET="$(ssh "${DEPLOY_HOST}" readlink -f "${SITE_ROOT}/current" || true)"
if [[ -n "${CURRENT_TARGET}" && "${CURRENT_TARGET}" == "${SITE_ROOT}/releases/"* ]]; then
	ssh "${DEPLOY_HOST}" sudo ln -sfn "${CURRENT_TARGET}" "${SITE_ROOT}/previous"
fi

ssh "${DEPLOY_HOST}" sudo ln -sfn "${RELEASE_DIR}" "${SITE_ROOT}/current.next"
ssh "${DEPLOY_HOST}" sudo mv -Tf "${SITE_ROOT}/current.next" "${SITE_ROOT}/current"
ssh "${DEPLOY_HOST}" sudo systemctl reload nginx

if ! curl --fail --silent --show-error --retry 4 --retry-delay 2 https://blog.limen.codes/ >/dev/null; then
	echo "Health check failed for ${RELEASE_ID}." >&2
	if [[ -n "${CURRENT_TARGET}" && "${CURRENT_TARGET}" == "${SITE_ROOT}/releases/"* ]]; then
		ssh "${DEPLOY_HOST}" sudo ln -sfn "${CURRENT_TARGET}" "${SITE_ROOT}/current.rollback"
		ssh "${DEPLOY_HOST}" sudo mv -Tf "${SITE_ROOT}/current.rollback" "${SITE_ROOT}/current"
		ssh "${DEPLOY_HOST}" sudo systemctl reload nginx
		echo "Restored ${CURRENT_TARGET}." >&2
	fi
	exit 1
fi
echo "Deployed release ${RELEASE_ID} to https://blog.limen.codes/"
