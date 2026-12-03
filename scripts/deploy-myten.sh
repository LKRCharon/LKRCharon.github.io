#!/usr/bin/env bash
set -euo pipefail

readonly DEPLOY_HOST="${DEPLOY_HOST:-myten}"
readonly DEPLOY_OWNER="${DEPLOY_OWNER:-ubuntu}"
readonly SITE_ROOT="/var/www/blog.limen.codes"
readonly RELEASE_ID="${RELEASE_ID:-$(date -u +%Y%m%d%H%M%S)}"
readonly RELEASE_DIR="${SITE_ROOT}/releases/${RELEASE_ID}"
readonly REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
readonly NGINX_CONFIG="${REPO_ROOT}/ops/nginx/blog.limen.codes.myten.conf"
readonly LIVE_NGINX_CONFIG="/etc/nginx/limen-prod-sites/blog.limen.codes.conf"
readonly NGINX_CONFIG_BACKUP="/var/backups/limen-blog/${RELEASE_ID}.conf"
readonly REMOTE_NGINX_CONFIG="/tmp/blog.limen.codes-${RELEASE_ID}.conf"
readonly WORK_DIR="$(mktemp -d "${TMPDIR:-/tmp}/blog-myten-${RELEASE_ID}.XXXXXX")"
readonly IMPORT_ROOT="${WORK_DIR}/hub-export"
readonly ARCHIVE="${WORK_DIR}/published.tar.gz"
declare -a IMPORTED_FILES=()
created_media_dir=0
nginx_config_installed=0
nginx_config_backup_created=0

cleanup() {
	for path in "${IMPORTED_FILES[@]}"; do rm -f -- "$path"; done
	if [[ "$created_media_dir" == 1 ]]; then rmdir "${REPO_ROOT}/public/hub-media" 2>/dev/null || true; fi
	rm -rf -- "$WORK_DIR"
}
trap cleanup EXIT

if [[ ! "${RELEASE_ID}" =~ ^[0-9A-Za-z._-]+$ ]]; then
	echo "RELEASE_ID may contain only letters, digits, dots, underscores, and hyphens." >&2
	exit 2
fi

mkdir -p "${IMPORT_ROOT}"
ssh "${DEPLOY_HOST}" sudo -n /usr/local/sbin/limen-hub-export-posts > "${ARCHIVE}"
tar -tzf "${ARCHIVE}" > "${WORK_DIR}/archive-files.txt"
while IFS= read -r name; do
	case "$name" in
		./|./posts|./posts/|./media|./media/) ;;
		./posts/*.md)
			relative_name="${name#./posts/}"
			[[ "$relative_name" != */* && "$relative_name" =~ ^[a-z0-9]+(-[a-z0-9]+)*\.md$ ]] || { echo "Invalid Hub article path." >&2; exit 1; }
			;;
		./media/*)
			relative_name="${name#./media/}"
			[[ "$relative_name" != */* && "$relative_name" =~ ^[a-f0-9]{32}\.(jpg|png|webp|gif)$ ]] || { echo "Invalid Hub media path." >&2; exit 1; }
			;;
		*) echo "Unexpected path in Hub export." >&2; exit 1 ;;
	esac
done < "${WORK_DIR}/archive-files.txt"
tar -xzf "${ARCHIVE}" --no-same-owner --no-same-permissions -C "${IMPORT_ROOT}"

shopt -s nullglob
for source in "${IMPORT_ROOT}/posts/"*.md; do
	name="$(basename "$source")"
	if [[ ! -f "$source" || -L "$source" || ! "$name" =~ ^[a-z0-9]+(-[a-z0-9]+)*\.md$ ]]; then echo "Invalid Hub article filename." >&2; exit 1; fi
	destination="${REPO_ROOT}/src/content/blog/${name}"
	if [[ -e "$destination" ]]; then echo "Hub article conflicts with tracked blog content: ${name}" >&2; exit 1; fi
	cp "$source" "$destination"
	IMPORTED_FILES+=("$destination")
done

if compgen -G "${IMPORT_ROOT}/media/*" >/dev/null; then
	media_dir="${REPO_ROOT}/public/hub-media"
	if [[ ! -d "$media_dir" ]]; then mkdir -p "$media_dir"; created_media_dir=1; fi
	for source in "${IMPORT_ROOT}/media/"*; do
		name="$(basename "$source")"
		if [[ ! -f "$source" || -L "$source" || ! "$name" =~ ^[a-f0-9]{32}\.(jpg|png|webp|gif)$ ]]; then echo "Invalid Hub media filename." >&2; exit 1; fi
		destination="${media_dir}/${name}"
		if [[ -e "$destination" ]]; then echo "Hub media conflicts with blog content: ${name}" >&2; exit 1; fi
		cp "$source" "$destination"
		IMPORTED_FILES+=("$destination")
	done
fi

cd "${REPO_ROOT}"
npm run check
npm run build

ssh "${DEPLOY_HOST}" sudo install -d -o "${DEPLOY_OWNER}" -g www-data -m 0755 "${RELEASE_DIR}"
rsync -az --checksum dist/ "${DEPLOY_HOST}:${RELEASE_DIR}/"
ssh "${DEPLOY_HOST}" sudo chown -R www-data:www-data "${RELEASE_DIR}"
scp "${NGINX_CONFIG}" "${DEPLOY_HOST}:${REMOTE_NGINX_CONFIG}"
ssh "${DEPLOY_HOST}" sudo install -d -o root -g root -m 0700 /var/backups/limen-blog
if ssh "${DEPLOY_HOST}" sudo test -f "${LIVE_NGINX_CONFIG}"; then
	ssh "${DEPLOY_HOST}" sudo cp -a "${LIVE_NGINX_CONFIG}" "${NGINX_CONFIG_BACKUP}"
	nginx_config_backup_created=1
fi
ssh "${DEPLOY_HOST}" sudo install -o root -g root -m 0644 "${REMOTE_NGINX_CONFIG}" "${LIVE_NGINX_CONFIG}"
nginx_config_installed=1
ssh "${DEPLOY_HOST}" rm -f "${REMOTE_NGINX_CONFIG}"
if ! ssh "${DEPLOY_HOST}" sudo /usr/sbin/nginx -t -c /etc/nginx/limen-prod.conf; then
	if [[ "${nginx_config_backup_created}" == 1 ]]; then
		ssh "${DEPLOY_HOST}" sudo install -o root -g root -m 0644 "${NGINX_CONFIG_BACKUP}" "${LIVE_NGINX_CONFIG}"
	else
		ssh "${DEPLOY_HOST}" sudo rm -f "${LIVE_NGINX_CONFIG}"
	fi
	nginx_config_installed=0
	exit 1
fi

CURRENT_TARGET="$(ssh "${DEPLOY_HOST}" readlink -f "${SITE_ROOT}/current" || true)"
if [[ -n "${CURRENT_TARGET}" && "${CURRENT_TARGET}" == "${SITE_ROOT}/releases/"* ]]; then
	ssh "${DEPLOY_HOST}" sudo ln -sfn "${CURRENT_TARGET}" "${SITE_ROOT}/previous"
fi

ssh "${DEPLOY_HOST}" sudo ln -sfn "${RELEASE_DIR}" "${SITE_ROOT}/current.next"
ssh "${DEPLOY_HOST}" sudo mv -Tf "${SITE_ROOT}/current.next" "${SITE_ROOT}/current"

rollback() {
	if [[ -n "${CURRENT_TARGET}" && "${CURRENT_TARGET}" == "${SITE_ROOT}/releases/"* ]]; then
		ssh "${DEPLOY_HOST}" sudo ln -sfn "${CURRENT_TARGET}" "${SITE_ROOT}/current.rollback"
		ssh "${DEPLOY_HOST}" sudo mv -Tf "${SITE_ROOT}/current.rollback" "${SITE_ROOT}/current"
		echo "Restored ${CURRENT_TARGET}." >&2
	fi
	if [[ "${nginx_config_installed}" == 1 ]]; then
		if [[ "${nginx_config_backup_created}" == 1 ]]; then
			ssh "${DEPLOY_HOST}" sudo install -o root -g root -m 0644 "${NGINX_CONFIG_BACKUP}" "${LIVE_NGINX_CONFIG}"
		else
			ssh "${DEPLOY_HOST}" sudo rm -f "${LIVE_NGINX_CONFIG}"
		fi
	fi
	ssh "${DEPLOY_HOST}" sudo /usr/sbin/nginx -t -c /etc/nginx/limen-prod.conf
	ssh "${DEPLOY_HOST}" sudo /usr/sbin/nginx -s reload -c /etc/nginx/limen-prod.conf
}

if ! ssh "${DEPLOY_HOST}" sudo /usr/sbin/nginx -s reload -c /etc/nginx/limen-prod.conf; then
	rollback
	exit 1
fi

if ! curl --fail --silent --show-error --retry 4 --retry-delay 2 https://blog.limen.codes/ >/dev/null; then
	echo "Health check failed for ${RELEASE_ID}." >&2
	rollback
	exit 1
fi
echo "Deployed release ${RELEASE_ID} to https://blog.limen.codes/"
