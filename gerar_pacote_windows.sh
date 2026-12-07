#!/usr/bin/env bash
# Testa e gera o ZIP portátil para Windows.
#   bash gerar_pacote_windows.sh          versão atual
#   bash gerar_pacote_windows.sh 1.3.0    muda a versão antes de gerar
set -euo pipefail
cd "$(dirname "$0")"
export PYTHONDONTWRITEBYTECODE=1
passo() { printf '\n== %s\n' "$1"; }
falha() { echo "ERRO: $1" >&2; exit 1; }
node_serve() { node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 12) ? 0 : 1)' 2>/dev/null; }

if ! node_serve; then
  nvm_node=$(ls -d "$HOME"/.nvm/versions/node/v2[2-9]*/bin 2>/dev/null | sort -V | tail -1 || true)
  [ -n "$nvm_node" ] && export PATH="$nvm_node:$PATH"
  node_serve || falha "é preciso Node 22.12 ou mais novo (nvm install 22)."
fi

atual=$(node -p 'require("./desktop/package.json").version')
versao=${1:-$atual}
[[ $versao =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || falha "versão inválida: $versao (use algo como 1.3.0)."
if [ "$versao" != "$atual" ]; then
  passo "Versão $atual -> $versao"
  (cd desktop && npm version "$versao" --no-git-tag-version >/dev/null)
  antiga=${atual//./\\.}
  sed -i "s/\"$antiga\"/\"$versao\"/" desktop/preload.cjs
  sed -i "s/portátil $antiga/portátil $versao/" README.md desktop/LEIA-ME.txt
  sed -i "s/Certificados-$antiga-windows/Certificados-$versao-windows/; s/^versão $antiga\./versão $versao./" docs/windows-portable.md
fi
grep -q "\"$versao\"" desktop/preload.cjs || falha "desktop/preload.cjs não está na versão $versao."

passo "Dependências"
[ -x .venv/bin/python ] || python3 -m venv .venv
.venv/bin/python -m pip install -q -r requirements-dev.txt
npm --prefix frontend ci --silent
npm --prefix desktop ci --silent

passo "Testes"
.venv/bin/python -m pytest -q -p no:cacheprovider
node --test frontend/tests/*.test.mjs desktop/tests/*.test.cjs

passo "Interface"
npm --prefix frontend run build

if [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]; then
  passo "Teste da janela (o aplicativo abre por alguns segundos)"
  node desktop/tests/desktop-smoke.cjs
else
  echo "AVISO: sem tela disponível, o teste da janela foi pulado."
fi

passo "Pacote Windows"
npm --prefix desktop run build:windows

passo "Conferência do ZIP"
zip="Pagels-Certificados-$versao-windows-x64-portable.zip"
(cd outputs/windows && sha256sum -c "$zip.sha256")
.venv/bin/python -I - "outputs/windows/$zip" "$versao" <<'PY'
import json, sys
from zipfile import ZipFile
with ZipFile(sys.argv[1]) as z:
    assert z.testzip() is None, "ZIP corrompido"
    assert json.loads(z.read("Pagels Certificados/BUILD.json"))["version"] == sys.argv[2], "versão errada no pacote"
PY

passo "Pronto: $PWD/outputs/windows/$zip"
grep -q "^## $versao" desktop/CHANGELOG.md || echo "AVISO: descreva a versão $versao em desktop/CHANGELOG.md."
[ "$versao" = "$atual" ] || echo "AVISO: o rodapé do manual em PDF continua com a versão anterior."
[ -z "$(git status --porcelain)" ] || echo "AVISO: há mudanças sem commit; o BUILD.json aponta para o último commit."
echo "O pacote ainda precisa ser testado em um Windows antes de ser entregue."
