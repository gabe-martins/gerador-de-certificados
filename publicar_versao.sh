#!/usr/bin/env bash
# Gera o changelog, o pacote Windows e publica a release no GitHub.
#   bash publicar_versao.sh 1.3.0
# Nada vai para o GitHub antes da confirmação final.
set -euo pipefail
cd "$(dirname "$0")"
BRANCH=pagels-windows-portable
falha() { echo "ERRO: $1" >&2; exit 1; }

versao=${1:-}
[[ $versao =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || falha "informe a versão, por exemplo: bash publicar_versao.sh 1.3.0"
[ "$(git branch --show-current)" = "$BRANCH" ] || falha "troque para a branch $BRANCH."
[ -z "$(git status --porcelain --untracked-files=no)" ] || falha "há mudanças sem commit."
git fetch -q --tags origin "$BRANCH"
[ "$(git rev-parse HEAD)" = "$(git rev-parse "origin/$BRANCH")" ] || falha "a branch difere do GitHub; faça pull ou push antes."
gh auth status >/dev/null 2>&1 || falha "faça login com: gh auth login"
! gh release view "v$versao" >/dev/null 2>&1 || falha "a release v$versao já existe."
atual=$(sed -n 's/.*"version": *"\([0-9.]*\)".*/\1/p' desktop/package.json | head -1)
[ "$(printf '%s\n%s\n' "$atual" "$versao" | sort -V | tail -1)" = "$versao" ] || falha "a versão deve ser $atual ou maior."

# Changelog: a entrada já escrita para a versão, ou os commits desde a anterior.
notas=$(mktemp)
trap 'rm -f "$notas"' EXIT
awk -v titulo="## $versao" '$0 == titulo { dentro = 1; next } /^## / { dentro = 0 } dentro' desktop/CHANGELOG.md | sed '/./,$!d' >"$notas"
if [ ! -s "$notas" ]; then
  base=$(git describe --tags --match 'v[0-9]*' --abbrev=0 2>/dev/null || git log -1 --format=%H -- desktop/CHANGELOG.md)
  git log --no-merges --reverse --format='- %s' "$base..HEAD" >"$notas"
fi
while :; do
  printf '\n===== Changelog %s =====\n' "$versao"
  cat "$notas"
  printf '=========================\n'
  read -rp "[a]provar, [e]ditar ou [c]ancelar? " resposta || falha "cancelado."
  case $resposta in
    a) [ -s "$notas" ] && break; echo "O changelog está vazio; edite antes de aprovar." ;;
    e) ${EDITOR:-nano} "$notas" ;;
    c) falha "cancelado; nada foi alterado." ;;
  esac
done

# Até o push, qualquer falha ou desistência desfaz o que o script mudou.
inicio=$(git rev-parse HEAD)
desfazer() {
  rm -f "$notas"
  git reset -q "$inicio" && git checkout -q -- desktop README.md docs/windows-portable.md
  echo "Nada foi publicado; a branch voltou ao estado anterior." >&2
}
trap desfazer EXIT

resto=$(awk -v titulo="## $versao" '/^## / { fora = ($0 == titulo); corpo = 1 } corpo && !fora' desktop/CHANGELOG.md)
{ printf '# Histórico da edição desktop\n\n## %s\n\n' "$versao"; cat "$notas"; printf '\n%s\n' "$resto"; } >desktop/CHANGELOG.md
SO_VERSAO=1 bash gerar_pacote_windows.sh "$versao"
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  git commit -qam "Publica a versão $versao do desktop"
fi

# Depois do commit, para o BUILD.json apontar para ele.
bash gerar_pacote_windows.sh
zip="outputs/windows/Pagels-Certificados-$versao-windows-x64-portable.zip"
[ -f "$zip" ] && [ -f "$zip.sha256" ] || falha "o pacote não foi gerado."

printf '\nPronto para publicar v%s:\n  %s\n  push de %s e release pública no GitHub.\n' "$versao" "$zip" "$BRANCH"
read -rp "Publicar agora? (digite sim) " resposta || resposta=
[ "$resposta" = sim ] || falha "publicação cancelada."
git push -q origin "$BRANCH"
trap 'rm -f "$notas"' EXIT
gh release create "v$versao" "$zip" "$zip.sha256" --target "$(git rev-parse HEAD)" \
  --title "Pagels Certificados $versao" --notes-file "$notas" ||
  falha "o push foi feito, mas a release falhou. Rode o script de novo."
echo "Versão $versao publicada."
