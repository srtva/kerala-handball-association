#!/bin/sh
set -eu
cd "$(dirname "$0")"
npm run build:pages
origin=$(git remote get-url origin)
test "$origin" = 'git@github.com:ariohere/kerala-handball-association.git'
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
git init -q -b gh-pages "$temp"
git -C "$temp" remote add origin "$origin"
if git ls-remote --exit-code --heads origin gh-pages >/dev/null; then
  git -C "$temp" fetch -q --depth=1 origin gh-pages
  git -C "$temp" reset -q --mixed FETCH_HEAD
fi
cp -R pages-dist/. "$temp/"
git -C "$temp" add -A
if ! git -C "$temp" diff --cached --quiet; then
  git -C "$temp" commit -qm "Publish website from $(git rev-parse --short HEAD)"
  git -C "$temp" push origin HEAD:gh-pages
fi
