#!/usr/bin/env bash
# Выгружает собранный сайт (dist/) в бакет Yandex Object Storage по S3 API.
#
# Нужны переменные окружения:
#   YC_BUCKET              имя бакета (совпадает с адресом сайта, например www.hamburg-zimt.ru)
#   AWS_ACCESS_KEY_ID      идентификатор статического ключа сервисного аккаунта
#   AWS_SECRET_ACCESS_KEY  секретный ключ
# Необязательные: DIST (по умолчанию dist), S3_ENDPOINT (по умолчанию https://storage.yandexcloud.net),
#   GZIP=0 чтобы выгрузить без сжатия, SITE_URL для проверки сжатия (по умолчанию адрес хостинга бакета).
#
# Порядок важен: сначала хешированные ассеты, потом остальные файлы, потом HTML,
# и только в конце удаление устаревших файлов. Так открытая у посетителя страница
# не ссылается на ещё не загруженные или уже удалённые файлы.
set -euo pipefail

: "${YC_BUCKET:?Не задано имя бакета (YC_BUCKET)}"
: "${AWS_ACCESS_KEY_ID:?Не задан AWS_ACCESS_KEY_ID}"
: "${AWS_SECRET_ACCESS_KEY:?Не задан AWS_SECRET_ACCESS_KEY}"

DIST="${DIST:-dist}"
ENDPOINT="${S3_ENDPOINT:-https://storage.yandexcloud.net}"
DEST="s3://${YC_BUCKET}"
SITE_URL="${SITE_URL:-http://${YC_BUCKET}.website.yandexcloud.net}"

export AWS_DEFAULT_REGION="${AWS_DEFAULT_REGION:-ru-central1}"
# Новые версии AWS CLI по умолчанию считают контрольные суммы CRC, которые не все
# S3-совместимые хранилища принимают. Считаем их только там, где без них нельзя.
export AWS_REQUEST_CHECKSUM_CALCULATION=when_required
export AWS_RESPONSE_CHECKSUM_VALIDATION=when_required

if [[ ! -f "${DIST}/index.html" || ! -f "${DIST}/404.html" ]]; then
  echo "В ${DIST}/ нет index.html или 404.html. Сначала выполните npm run build." >&2
  exit 1
fi

CACHE_IMMUTABLE="public, max-age=31536000, immutable" # _astro/: имена файлов с хешем
CACHE_STATIC="public, max-age=3600"                   # фото, иконки, og.jpg: имена постоянные
CACHE_HTML="no-cache"                                 # браузер каждый раз сверяет страницу с бакетом

# Тип содержимого задаём сами, а не доверяем угадыванию по расширению.
declare -A TYPES=(
  [html]="text/html; charset=utf-8"
  [css]="text/css; charset=utf-8"
  [js]="text/javascript; charset=utf-8"
  [mjs]="text/javascript; charset=utf-8"
  [json]="application/json; charset=utf-8"
  [webmanifest]="application/manifest+json; charset=utf-8"
  [xml]="application/xml; charset=utf-8"
  [txt]="text/plain; charset=utf-8"
  [svg]="image/svg+xml"
  [png]="image/png"
  [jpg]="image/jpeg"
  [jpeg]="image/jpeg"
  [webp]="image/webp"
  [avif]="image/avif"
  [gif]="image/gif"
  [ico]="image/x-icon"
  [woff2]="font/woff2"
  [woff]="font/woff"
  [ttf]="font/ttf"
  [otf]="font/otf"
  [pdf]="application/pdf"
  [mp4]="video/mp4"
  [webm]="video/webm"
)

# Служебные файлы, которые не выгружаем и не удаляем из бакета.
EXCLUDES=(--exclude ".gitkeep" --exclude "*/.gitkeep" --exclude ".DS_Store" --exclude "*/.DS_Store" --exclude ".well-known/*")

s3() {
  aws --endpoint-url "$ENDPOINT" s3 "$@" --no-progress --only-show-errors
}

# Расширения файлов в каталоге (в нижнем регистре), с фильтром find.
extensions() {
  find "$@" -type f -name "*.*" ! -name ".gitkeep" ! -name ".DS_Store" | sed -E 's/.*\.([^./]+)$/\1/' | tr '[:upper:]' '[:lower:]' | sort -u
}

unknown=()
check_known() {
  local ext
  for ext in "$@"; do
    [[ -n "${TYPES[$ext]:-}" ]] || unknown+=("$ext")
  done
}

# Object Storage не сжимает ответы сам, поэтому текстовые файлы выгружаем заранее сжатыми gzip
# с заголовком Content-Encoding: так главный скрипт весит ~50 КБ вместо ~135 КБ.
GZIP_EXTS=(html css js mjs json webmanifest xml txt svg)
declare -A GZIPPED=()

upload() {
  local src="$1" dest="$2" ext="$3" cache="$4"
  shift 4
  local encoding=()
  [[ -n "${GZIPPED[$ext]:-}" ]] && encoding=(--content-encoding gzip)
  # Фильтры AWS CLI: более поздний перекрывает более ранний.
  s3 sync "$src" "$dest" --exclude "*" --include "*.${ext}" --include "*.${ext^^}" "$@" "${EXCLUDES[@]}" \
    --content-type "${TYPES[$ext]}" --cache-control "$cache" "${encoding[@]}"
}

# Сжатые файлы отдаём, только если сайт действительно возвращает Content-Encoding: проверяем
# на маленьком файле через адрес хостинга. Иначе браузер получил бы нераспакованный gzip.
# Проверочный файл удаляется последним проходом синхронизации (его нет в dist/).
gzip_supported() {
  local probe="gzip-check.txt" tmp headers body
  tmp=$(mktemp -d)
  printf 'gzip-ok' | gzip -9 -n > "${tmp}/${probe}"
  aws --endpoint-url "$ENDPOINT" s3 cp "${tmp}/${probe}" "${DEST}/${probe}" --only-show-errors \
    --content-type "text/plain; charset=utf-8" --content-encoding gzip --cache-control "no-store" || { rm -rf "$tmp"; return 1; }
  headers=$(curl -s --max-time 20 --compressed -D - -o "${tmp}/body" "${SITE_URL}/${probe}" || true)
  body=$(cat "${tmp}/body" 2>/dev/null || true)
  rm -rf "$tmp"
  grep -qiE '^content-encoding:[[:space:]]*gzip' <<<"$headers" && [[ "$body" == "gzip-ok" ]]
}

echo "Выгрузка ${DIST}/ в ${DEST} (${ENDPOINT})"

STAGE=$(mktemp -d)
trap 'rm -rf "$STAGE"' EXIT
cp -a "${DIST}/." "$STAGE/"

if [[ "${GZIP:-1}" == "1" ]]; then
  if gzip_supported; then
    for ext in "${GZIP_EXTS[@]}"; do
      GZIPPED[$ext]=1
      find "$STAGE" -type f \( -iname "*.${ext}" \) ! -path "*/.well-known/*" -exec sh -c 'gzip -9 -n -c "$1" > "$1.gz" && mv "$1.gz" "$1"' _ {} \;
    done
    echo "  текстовые файлы сжаты gzip"
  else
    echo "::warning::Сайт не вернул Content-Encoding: gzip на проверочный файл (хостинг ещё не включён или не поддерживает заголовок). Файлы выгружены без сжатия."
  fi
fi
DIST="$STAGE"

if [[ -d "${DIST}/_astro" ]]; then
  mapfile -t astro_exts < <(extensions "${DIST}/_astro")
  check_known "${astro_exts[@]}"
  for ext in "${astro_exts[@]}"; do
    [[ -n "${TYPES[$ext]:-}" ]] || continue
    echo "  _astro/*.${ext}"
    upload "${DIST}/_astro" "${DEST}/_astro" "$ext" "$CACHE_IMMUTABLE"
  done
fi

mapfile -t static_exts < <(extensions "$DIST" -not -path "${DIST}/_astro/*" -not -name "*.html")
check_known "${static_exts[@]}"
for ext in "${static_exts[@]}"; do
  [[ -n "${TYPES[$ext]:-}" ]] || continue
  echo "  *.${ext}"
  upload "$DIST" "$DEST" "$ext" "$CACHE_STATIC" --exclude "_astro/*"
done

echo "  *.html"
upload "$DIST" "$DEST" html "$CACHE_HTML" --exclude "_astro/*"

if ((${#unknown[@]})); then
  echo "::warning::Файлы с расширениями без заданного типа содержимого (${unknown[*]}) выгружены с типом, который угадал AWS CLI. Добавьте их в TYPES в scripts/deploy-yandex.sh."
fi

# Всё уже загружено выше, поэтому с --size-only этот проход только удаляет из бакета
# файлы, которых больше нет в dist/, и догружает файлы с неизвестными расширениями.
echo "  удаление устаревших файлов"
s3 sync "$DIST" "$DEST" --delete --size-only "${EXCLUDES[@]}" --cache-control "$CACHE_STATIC"

echo "Готово."
