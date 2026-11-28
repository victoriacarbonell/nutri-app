#!/usr/bin/env bash
# Production build for a host (Render or similar): installs the exact pnpm
# version from package.json's "packageManager" field, then installs
# dependencies and builds the API and the front end.
#
# Hosts preinstall some pnpm version but don't document which one, and this
# workspace needs pnpm 11+. Installing it locally avoids depending on that and
# needs no global permissions.
set -euo pipefail

PNPM_VERSION="$(node -p "require('./package.json').packageManager.split('@')[1]")"
echo "Installing pnpm ${PNPM_VERSION}"
npm install --no-save --no-audit --no-fund --prefix .tools "pnpm@${PNPM_VERSION}"
export PATH="${PWD}/.tools/node_modules/.bin:${PATH}"
pnpm --version

pnpm install --frozen-lockfile
pnpm run build
