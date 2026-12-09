#!/bin/bash
# Cloudflare Pages build (komanda: bash build.sh, izlaz: dist).
# Kopira ceo sajt osim fajlova koji ne smeju da budu javni.
set -euo pipefail
rm -rf dist && mkdir dist
for f in * _headers _redirects; do
  case "$f" in
    dist|tools|build.sh|CLAUDE.md|CNAME|plan.txt|__pycache__|*.md|*.pyc) continue ;;
  esac
  [ -e "$f" ] && cp -R "$f" dist/
done
echo "dist: $(find dist -type f | wc -l) fajlova"
