#!/usr/bin/env bash
set -euo pipefail

# Dependencies: Mono, Xvfb, and coreutils. No installed app or desktop session is required.
src=$(cd -- "$(dirname -- "$0")/.." && pwd)
work=$(mktemp -d)
mkdir -p "$work/data" "$work/config" "$work/registry"
touch "$work/data/.nurungji-locale-test"
xpid=
cleanup() {
    if [[ -n "$xpid" ]]; then kill "$xpid" 2>/dev/null || true; wait "$xpid" 2>/dev/null || true; fi
    rm -rf -- "$work"
}
trap cleanup EXIT

"${MCS:-mcs}" -langversion:5 -warnaserror -main:NurungjiDesk.Tests.UiLangTests \
    -r:System.Windows.Forms -r:System.Drawing \
    "-resource:$src/Art/kitten.png,NurungjiDesk.kitten.png" \
    "-resource:$src/Art/kitten.ico,NurungjiDesk.kitten.ico" \
    "-out:$work/tests.exe" "$src"/*.cs "$src/tests/UiLangTests.cs" "$src/tests/PetInteractionTests.cs"

"${XVFB:-Xvfb}" -displayfd 3 -screen 0 1024x768x24 -nolisten tcp \
    3>"$work/display" >"$work/xvfb.log" 2>&1 &
xpid=$!
for attempt in {1..100}; do
    [[ -s "$work/display" ]] && break
    if ! kill -0 "$xpid" 2>/dev/null; then cat "$work/xvfb.log" >&2; exit 1; fi
    sleep 0.05
done
[[ -s "$work/display" ]] || { echo "Private display unavailable" >&2; exit 1; }
export DISPLAY=":$(cat "$work/display")"
export XDG_DATA_HOME="$work/data" XDG_CONFIG_HOME="$work/config" MONO_REGISTRY_PATH="$work/registry"
for scenario in "fresh ja-JP" "restore ko-KR" "fallback fr-FR"; do
    read -r phase culture <<< "$scenario"
    timeout 25 "${MONO:-mono}" "$work/tests.exe" "$phase" "$culture" "$work/data"
done
for phase in pet-fresh pet-old-on pet-old-off; do
    profile="$work/$phase"
    mkdir "$profile"
    touch "$profile/.nurungji-locale-test"
    XDG_DATA_HOME="$profile" timeout 25 "${MONO:-mono}" "$work/tests.exe" "$phase" en-US "$profile"
done
