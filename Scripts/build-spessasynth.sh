#!/bin/bash
set -euo pipefail

LIB_VERSION="4.4.12"
CORE_VERSION="4.4.15"
FFLATE_VERSION="0.8.3"
VORBIS_VERSION="0.0.8"
ESBUILD_VERSION="0.28.2"

# Xcode launched from Finder may not inherit a Homebrew PATH.
PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin:${PATH:-}"
export PATH

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "error: MeloScore V1.0.0 needs Node.js and npm on the Mac to bundle its offline SpessaSynth audio engine." >&2
  echo "Install Node.js 20 or newer (which includes npm), then build the Xcode target again." >&2
  exit 1
fi
NODE_MAJOR="$(node -p 'Number(process.versions.node.split(".")[0])')"
if [ "${NODE_MAJOR}" -lt 20 ]; then
  echo "error: Node.js 20 or newer is required to bundle SpessaSynth." >&2
  exit 1
fi

CACHE_ROOT="${HOME}/Library/Caches/MeloScore/SpessaSynth-${LIB_VERSION}-${CORE_VERSION}"
NODE_MODULES="${CACHE_ROOT}/node_modules"
BUILD_ENTRY="${CACHE_ROOT}/meloscore-spessasynth-entry.js"
OUTPUT_DIR="${TARGET_BUILD_DIR}/${UNLOCALIZED_RESOURCES_FOLDER_PATH}/MSCZViewer/vendor"
OUTPUT_JS="${OUTPUT_DIR}/spessasynth_lib.js"
OUTPUT_WORKLET="${OUTPUT_DIR}/spessasynth_processor.min.js"
OUTPUT_LICENSES="${OUTPUT_DIR}/ThirdPartyLicenses"

mkdir -p "${CACHE_ROOT}" "${OUTPUT_DIR}"

cat > "${CACHE_ROOT}/package.json" <<PACKAGE
{
  "private": true,
  "type": "module",
  "dependencies": {
    "spessasynth_lib": "${LIB_VERSION}",
    "spessasynth_core": "${CORE_VERSION}",
    "fflate": "${FFLATE_VERSION}",
    "stb-vorbis": "${VORBIS_VERSION}",
    "esbuild": "${ESBUILD_VERSION}"
  }
}
PACKAGE

NEEDS_INSTALL=0
if [ ! -x "${NODE_MODULES}/.bin/esbuild" ] || \
   [ ! -f "${NODE_MODULES}/spessasynth_lib/dist/index.js" ] || \
   [ ! -f "${NODE_MODULES}/spessasynth_lib/dist/spessasynth_processor.min.js" ]; then
  NEEDS_INSTALL=1
else
  for PACKAGE_VERSION in \
    "spessasynth_lib:${LIB_VERSION}" \
    "spessasynth_core:${CORE_VERSION}" \
    "fflate:${FFLATE_VERSION}" \
    "stb-vorbis:${VORBIS_VERSION}" \
    "esbuild:${ESBUILD_VERSION}"; do
    PACKAGE_NAME="${PACKAGE_VERSION%%:*}"
    EXPECTED_VERSION="${PACKAGE_VERSION##*:}"
    if ! node -e 'const p=require(process.argv[1]); process.exit(p.version === process.argv[2] ? 0 : 1)' \
      "${NODE_MODULES}/${PACKAGE_NAME}/package.json" "${EXPECTED_VERSION}"; then
      NEEDS_INSTALL=1
    fi
  done
fi

if [ "${NEEDS_INSTALL}" = "1" ]; then
  echo "Installing pinned offline audio engine build dependencies..."
  rm -rf "${NODE_MODULES}" "${CACHE_ROOT}/package-lock.json"
  npm install --prefix "${CACHE_ROOT}" --no-audit --no-fund
fi

cat > "${BUILD_ENTRY}" <<'ENTRY'
export { WorkletSynthesizer } from "spessasynth_lib";
ENTRY

"${NODE_MODULES}/.bin/esbuild" "${BUILD_ENTRY}" \
  --bundle --minify --format=esm --platform=browser --target=safari17 \
  --outfile="${OUTPUT_JS}"

# The WorkletSynthesizer processor must match the same spessasynth_lib version.
cp "${NODE_MODULES}/spessasynth_lib/dist/spessasynth_processor.min.js" "${OUTPUT_WORKLET}"

rm -rf "${OUTPUT_LICENSES}"
mkdir -p "${OUTPUT_LICENSES}"
cp "${NODE_MODULES}/spessasynth_lib/LICENSE" "${OUTPUT_LICENSES}/spessasynth_lib-Apache-2.0.txt"
cp "${NODE_MODULES}/spessasynth_core/LICENSE" "${OUTPUT_LICENSES}/spessasynth_core-Apache-2.0.txt"
if [ -f "${NODE_MODULES}/fflate/LICENSE" ]; then
  cp "${NODE_MODULES}/fflate/LICENSE" "${OUTPUT_LICENSES}/fflate-MIT.txt"
elif [ -f "${NODE_MODULES}/fflate/LICENSE.txt" ]; then
  cp "${NODE_MODULES}/fflate/LICENSE.txt" "${OUTPUT_LICENSES}/fflate-MIT.txt"
else
  echo "error: fflate license file not found in npm package." >&2
  exit 1
fi
if [ -f "${NODE_MODULES}/stb-vorbis/LICENSE" ]; then
  cp "${NODE_MODULES}/stb-vorbis/LICENSE" "${OUTPUT_LICENSES}/stb-vorbis-Apache-2.0.txt"
elif [ -f "${NODE_MODULES}/stb-vorbis/LICENSE.txt" ]; then
  cp "${NODE_MODULES}/stb-vorbis/LICENSE.txt" "${OUTPUT_LICENSES}/stb-vorbis-Apache-2.0.txt"
else
  echo "error: stb-vorbis license file not found in npm package." >&2
  exit 1
fi
if [ -f "${NODE_MODULES}/esbuild/LICENSE.md" ]; then
  cp "${NODE_MODULES}/esbuild/LICENSE.md" "${OUTPUT_LICENSES}/esbuild-MIT.txt"
elif [ -f "${NODE_MODULES}/esbuild/LICENSE" ]; then
  cp "${NODE_MODULES}/esbuild/LICENSE" "${OUTPUT_LICENSES}/esbuild-MIT.txt"
else
  echo "error: esbuild license file not found in npm package." >&2
  exit 1
fi
cp "${SRCROOT}/MeloScore/Resources/MSCZViewer/vendor/MS-Basic-LICENSE.txt" "${OUTPUT_DIR}/MS-Basic-LICENSE.txt"

echo "Bundled SpessaSynth ${LIB_VERSION} / Core ${CORE_VERSION} and MS Basic SF3 locally."
