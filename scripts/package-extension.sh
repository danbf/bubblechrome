#!/bin/sh
set -eu

ROOT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
OUTPUT_DIR=${1:-"$ROOT_DIR/dist"}
case "$OUTPUT_DIR" in
  /*) ;;
  *) OUTPUT_DIR="$ROOT_DIR/$OUTPUT_DIR" ;;
esac

command -v jq >/dev/null 2>&1 || { printf '%s\n' "Error: jq is required." >&2; exit 1; }
command -v zip >/dev/null 2>&1 || { printf '%s\n' "Error: zip is required." >&2; exit 1; }
command -v unzip >/dev/null 2>&1 || { printf '%s\n' "Error: unzip is required." >&2; exit 1; }

cd "$ROOT_DIR"
jq -e '
  .manifest_version == 3 and
  (.name | type == "string" and length > 0) and
  (.version | type == "string" and test("^[0-9]+(\\.[0-9]+){0,3}$")) and
  (.description | type == "string" and length <= 132)
' manifest.json >/dev/null || {
  printf '%s\n' "Error: manifest.json is invalid or missing required release metadata." >&2
  exit 1
}

for resource in $(jq -r '
  [
    .background.service_worker,
    .options_ui.page,
    (.content_scripts[]?.js[]?),
    (.content_scripts[]?.css[]?),
    (.icons // {} | .[]?)
  ] | .[] | select(type == "string")
' manifest.json); do
  if [ ! -f "$resource" ]; then
    printf 'Error: manifest resource is missing: %s\n' "$resource" >&2
    exit 1
  fi
done

for resource in options.js options.css src/settings-utils.js; do
  if [ ! -f "$resource" ]; then
    printf 'Error: options page resource is missing: %s\n' "$resource" >&2
    exit 1
  fi
done

VERSION=$(jq -r '.version' manifest.json)
mkdir -p "$OUTPUT_DIR"
ARCHIVE="$OUTPUT_DIR/Bubblechrome-v$VERSION.zip"
if [ -e "$ARCHIVE" ]; then
  printf 'Error: refusing to overwrite existing package: %s\n' "$ARCHIVE" >&2
  exit 1
fi

TEMP_ARCHIVE="$ARCHIVE.tmp.$$"
trap 'rm -f "$TEMP_ARCHIVE"' EXIT HUP INT TERM
zip -X -q "$TEMP_ARCHIVE" \
  manifest.json \
  options.html options.js options.css \
  src/background.js src/content.js src/content.css src/feed-utils.js src/fountain.js src/settings-utils.js \
  icons/bubblechrome-128.png
unzip -tq "$TEMP_ARCHIVE"
unzip -Z1 "$TEMP_ARCHIVE" | grep -Fxq 'manifest.json' || {
  printf '%s\n' "Error: package does not contain manifest.json at its root." >&2
  exit 1
}
if unzip -Z1 "$TEMP_ARCHIVE" | grep -Eq '(^|/)(tests|\.agents|\.git)/|(^|/)\.DS_Store$'; then
  printf '%s\n' "Error: package unexpectedly contains development or Finder files." >&2
  exit 1
fi
mv "$TEMP_ARCHIVE" "$ARCHIVE"
trap - EXIT HUP INT TERM
printf 'Created and verified %s\n' "$ARCHIVE"
if ! jq -e '.icons["128"] | type == "string" and length > 0' manifest.json >/dev/null; then
  printf '%s\n' "Warning: this ZIP is not Chrome Web Store ready; manifest.json has no 128x128 PNG icon."
fi
