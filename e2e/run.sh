#!/bin/sh
# Ejecuta las pruebas en la imagen oficial de Playwright (trae Chromium y WebKit).
# Uso: e2e/run.sh [argumentos de playwright test]
#   PROD=1 e2e/run.sh   contra la web pública (cabecera WAF en ~/.config/forecast/waf.env)
cd "$(dirname "$0")" || exit 1
if [ -n "$PROD" ]; then
  . "$HOME/.config/forecast/waf.env" || exit 1
  export PROD WAF_TRUSTED
fi
exec sudo --preserve-env=BASE_URL,ORIGIN,FAKE,PROD,WAF_TRUSTED docker run --rm --init --ipc=host --network host \
  --user "$(id -u):$(id -g)" -e HOME=/tmp -e BASE_URL -e ORIGIN -e FAKE -e PROD -e WAF_TRUSTED -e PW_TEST_HTML_REPORT_OPEN=never \
  -v "$PWD:/e2e" -w /e2e mcr.microsoft.com/playwright:v1.66.1-noble \
  sh -c 'npm install --no-audit --no-fund --silent && npx playwright test "$@"' sh "$@"
