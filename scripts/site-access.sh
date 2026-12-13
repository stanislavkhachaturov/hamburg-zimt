#!/usr/bin/env bash
# Аварийно закрывает или снова открывает сайт для посетителей политикой доступа бакета.
#
#   bash scripts/site-access.sh close    посетители получают 403, деплой и консоль работают
#   bash scripts/site-access.sh open     удаляет аварийную политику, сайт снова открыт
#   bash scripts/site-access.sh status   показывает, есть ли политика и что отвечает сайт
#
# Нужны те же переменные, что и для деплоя: YC_BUCKET, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY.
# Сервисному аккаунту ключа кроме storage.editor нужна роль storage.configurer на этот бакет:
# storage.editor не умеет менять политику доступа.
#
# Запросы, отклонённые с 403, Object Storage всё равно тарифицирует как операции GET.
# Закрытие убирает плату за исходящий трафик, но не за сами запросы.
set -euo pipefail

ACTION="${1:-status}"
: "${YC_BUCKET:?Не задано имя бакета (YC_BUCKET)}"
: "${AWS_ACCESS_KEY_ID:?Не задан AWS_ACCESS_KEY_ID}"
: "${AWS_SECRET_ACCESS_KEY:?Не задан AWS_SECRET_ACCESS_KEY}"

ENDPOINT="${S3_ENDPOINT:-https://storage.yandexcloud.net}"
SITE_URL="${SITE_URL:-http://${YC_BUCKET}.website.yandexcloud.net/}"
MARKER="hz-emergency-close"

export AWS_DEFAULT_REGION="${AWS_DEFAULT_REGION:-ru-central1}"
export AWS_REQUEST_CHECKSUM_CALCULATION=when_required
export AWS_RESPONSE_CHECKSUM_VALIDATION=when_required

s3api() {
  aws --endpoint-url "$ENDPOINT" s3api "$@"
}

summary() {
  if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
    printf '%s\n' "$@" >> "$GITHUB_STEP_SUMMARY"
  fi
}

# Печатает: none, ours или foreign. Любая ошибка, кроме «политики нет», останавливает скрипт.
policy_state() {
  local out err
  err=$(mktemp)
  if out=$(s3api get-bucket-policy --bucket "$YC_BUCKET" --query Policy --output text 2>"$err"); then
    rm -f "$err"
    if [[ "$out" == *"$MARKER"* ]]; then echo ours; else echo foreign; fi
    return
  fi
  if grep -q "NoSuchBucketPolicy" "$err" || { ! grep -qE "NoSuchBucket([^P]|$)" "$err" && grep -qE "\(404\)|Not Found" "$err"; }; then
    rm -f "$err"
    echo none
    return
  fi
  cat "$err" >&2
  rm -f "$err"
  exit 1
}

http_code() {
  local code
  code=$(curl -s -o /dev/null --max-time 15 -w '%{http_code}' "$SITE_URL") || true
  [[ -n "$code" && "$code" != "000" ]] && echo "$code" || echo "нет ответа"
}

# Политика применяется не мгновенно, поэтому ждём нужный код до минуты.
wait_for_code() {
  local want="$1" code
  for _ in $(seq 1 12); do
    code=$(http_code)
    [[ "$code" == "$want" ]] && { echo "$code"; return 0; }
    sleep 5
  done
  echo "$code"
  return 1
}

close_site() {
  local state policy
  state=$(policy_state)
  case "$state" in
    ours)
      echo "Сайт уже закрыт аварийной политикой."
      ;;
    foreign)
      echo "::error title=У бакета уже есть другая политика::Аварийное закрытие её не перезапишет. Закройте доступ вручную в консоли: Object Storage → ${YC_BUCKET} → Безопасность → Политика доступа."
      exit 1
      ;;
    none)
      policy=$(jq -cn --arg b "$YC_BUCKET" --arg k "$AWS_ACCESS_KEY_ID" --arg m "$MARKER" '{
        Version: "2012-10-17",
        Id: $m,
        Statement: [
          {
            Sid: ($m + "-deploy-key"),
            Effect: "Allow",
            Principal: "*",
            Action: "*",
            Resource: ["arn:aws:s3:::" + $b, "arn:aws:s3:::" + $b + "/*"],
            Condition: { StringEquals: { "yc:access-key-id": $k } }
          },
          {
            Sid: ($m + "-console"),
            Effect: "Allow",
            Principal: "*",
            Action: "s3:*",
            Resource: ["arn:aws:s3:::" + $b, "arn:aws:s3:::" + $b + "/*"],
            Condition: { Bool: { "aws:PrincipalIsAWSService": "true" } }
          }
        ]
      }')
      s3api put-bucket-policy --bucket "$YC_BUCKET" --policy "$policy"
      echo "Аварийная политика записана."
      ;;
  esac

  local code
  if code=$(wait_for_code 403); then
    echo "Проверка: ${SITE_URL} → ${code}"
    summary "### Сайт закрыт" "" "Посетители получают 403. Деплой и консоль работают. Открыть: тот же workflow, действие «open»." "" "Адрес без www (второй бакет) этим не закрывается."
  else
    echo "::warning title=Сайт ещё отвечает::${SITE_URL} вернул ${code} вместо 403. Политика записана; проверьте через пару минут действием «status»."
    summary "### Политика записана, но сайт ещё отвечает ${code}" "" "Проверьте через пару минут действием «status»."
  fi
}

open_site() {
  local state
  state=$(policy_state)
  case "$state" in
    none)
      echo "Аварийной политики нет, сайт не был закрыт этим workflow."
      ;;
    foreign)
      echo "::error title=Политика не аварийная::У бакета политика, которую ставил не этот workflow. Она не удалена; разберитесь в консоли: Object Storage → ${YC_BUCKET} → Безопасность → Политика доступа."
      exit 1
      ;;
    ours)
      s3api delete-bucket-policy --bucket "$YC_BUCKET"
      echo "Аварийная политика удалена."
      ;;
  esac

  local code
  if code=$(wait_for_code 200); then
    echo "Проверка: ${SITE_URL} → ${code}"
    summary "### Сайт открыт" "" "${SITE_URL} отвечает ${code}."
  else
    echo "::warning title=Сайт ещё не отвечает 200::${SITE_URL} вернул ${code}. Проверьте через пару минут действием «status» и настройки публичного доступа бакета."
    summary "### Политика снята, но сайт отвечает ${code}" "" "Проверьте через пару минут действием «status»."
  fi
}

status_site() {
  local state code text
  state=$(policy_state)
  code=$(http_code)
  case "$state" in
    none) text="аварийной политики нет" ;;
    ours) text="сайт закрыт аварийной политикой" ;;
    foreign) text="у бакета своя политика доступа, не аварийная" ;;
  esac
  echo "Политика: ${text}. ${SITE_URL} → ${code}"
  summary "### Состояние доступа" "" "- Политика: ${text}" "- ${SITE_URL} → ${code}"
}

case "$ACTION" in
  close) close_site ;;
  open) open_site ;;
  status) status_site ;;
  *)
    echo "Неизвестное действие «${ACTION}». Нужно close, open или status." >&2
    exit 2
    ;;
esac
