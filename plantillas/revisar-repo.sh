#!/usr/bin/env bash
# revisar-repo.sh — revisión determinista ANTES del primer push de un repo nuevo (módulo M9).
# Uso: revisar-repo.sh <carpeta-del-repo>
# Revisa los archivos en el índice de git (git add ya hecho con rutas explícitas).
# Sale con 1 si hay hallazgos BLOQUEANTES (secretos, datos personales, archivos >95 MB),
# con 0 si solo hay avisos y con 2 si no puede revisar. Patrones personales extra: una regex
# por línea en ~/.config/revisar-repo/patrones.txt (nombres, IPs, rutas propias...).
# Sin excepciones silenciosas: un falso positivo se saca del commit o se justifica a mano.
# Portable: bash 3.2+ (macOS), Linux y Git Bash en Windows. Solo necesita git, grep, sed, wc.
set -euo pipefail

dir="${1:?Uso: revisar-repo.sh <carpeta-del-repo>}"
cd "$dir"
git rev-parse --is-inside-work-tree >/dev/null 2>&1 || { echo "ERROR: $dir no es un repo git" >&2; exit 2; }

files=()
while IFS= read -r f; do files+=("$f"); done < <(git diff --cached --name-only --diff-filter=ACMR)
[ "${#files[@]}" -gt 0 ] || { echo "ERROR: no hay archivos en el índice (haz git add con rutas explícitas)" >&2; exit 2; }

bloq=0; avisos=0
b() { echo "BLOQUEA  $*"; bloq=$((bloq+1)); }
a() { echo "AVISO    $*"; avisos=$((avisos+1)); }

# 1. Nombres de archivo que no deben subirse nunca
for f in "${files[@]}"; do
  base="$(basename "$f")"
  case "$base" in
    .env|.env.*|*.pem|*.key|*.p12|*.pfx|*.kdbx|id_rsa*|id_ed25519*|id_ecdsa*|.netrc|.pgpass|credentials*|*.sqlite|*.db)
      [[ "$base" == .env.example || "$base" == .env.sample ]] || b "archivo sensible por nombre: $f" ;;
  esac
done

# 2. Secretos por contenido (solo archivos de texto del índice)
pat_secretos='(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,}|sk-ant-[A-Za-z0-9_-]{20,}|sk-[A-Za-z0-9]{32,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|xox[abposr]-[A-Za-z0-9-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|[0-9]{8,10}:AA[A-Za-z0-9_-]{33}|(password|passwd|secret|token|api_?key)[[:space:]]*[:=][[:space:]]*["'"'"'][^"'"'"'[:space:]]{8,})'
# 3. Datos personales: email de git, carpeta personal y usuario locales, IPs privadas, patrones propios
esc() { printf '%s' "$1" | sed 's/[.[\*^$+?(){}|]/\\&/g'; }
pers=()
em="$(git config user.email || true)"
[[ -n "$em" && "$em" != *users.noreply.github.com ]] && pers+=("$(esc "$em")")
usr="${USER:-${USERNAME:-}}"
[ -n "$usr" ] && pers+=("/(home|Users|media)/$(esc "$usr")/" "[Cc]:\\\\+Users\\\\+$(esc "$usr")")
# Carpeta personal fuera de las rutas típicas (p. ej. /var/home/<usuario>, /srv/...)
if [ -n "${HOME:-}" ] && ! printf '%s/' "$HOME" | grep -qE "^/(home|Users)/$(esc "$usr")/$"; then
  pers+=("$(esc "$HOME")/")
fi
extra="${HOME}/.config/revisar-repo/patrones.txt"
if [ -f "$extra" ]; then
  while IFS= read -r l; do [[ -n "$l" && "$l" != \#* ]] && pers+=("$l"); done < "$extra"
fi
pat_ip='(^|[^0-9])(192\.168|10\.[0-9]{1,3}|172\.(1[6-9]|2[0-9]|3[01]))\.[0-9]{1,3}\.[0-9]{1,3}'

for f in "${files[@]}"; do
  [ -f "$f" ] || continue
  tam=$(wc -c < "$f" | tr -d ' ')
  if   [ "$tam" -gt 99614720 ]; then b "archivo >95 MB (GitHub rechaza >100 MB): $f"
  elif [ "$tam" -gt 52428800 ]; then a "archivo >50 MB (valorar Git LFS o release): $f"; fi
  grep -Iq . "$f" 2>/dev/null || continue   # binario: sin revisión de contenido
  while IFS= read -r m; do b "posible secreto en $f:${m%%:*}"; done < <(git show ":$f" | grep -nEi "$pat_secretos" | cut -c1-12 || true)
  for p in "${pers[@]}"; do
    while IFS= read -r m; do b "dato personal ('$p') en $f:${m%%:*}"; done < <(git show ":$f" | grep -nE -- "$p" | cut -d: -f1 || true)
  done
  while IFS= read -r m; do a "IP privada en $f:${m%%:*} (¿es de ejemplo?)"; done < <(git show ":$f" | grep -nE "$pat_ip" | cut -d: -f1 || true)
done

# 4. Archivos base de un repo optimizado
for req in README.md LICENSE .gitignore; do
  printf '%s\n' "${files[@]}" | grep -qx "$req" || a "falta $req en el índice"
done
for opc in CONTRIBUTING.md SECURITY.md; do
  printf '%s\n' "${files[@]}" | grep -qx "$opc" || a "falta $opc (recomendado si el repo será público)"
done

# 5. Identidad del commit
[[ -z "$em" ]] && a "git user.email vacío en este repo"
[[ -n "$em" && "$em" != *users.noreply.github.com ]] && a "user.email no es noreply: el email quedará público en cada commit"

echo "---"
echo "archivos revisados: ${#files[@]} · bloqueantes: $bloq · avisos: $avisos"
[ "$bloq" -eq 0 ]
