#!/usr/bin/env bash
set -euo pipefail

if (( $# > 1 )); then
    echo "Usage: $0 [output.exe]" >&2
    exit 2
fi

src=$(cd -- "$(dirname -- "$0")" && pwd)
out=${1:-"$src/build/Nurungji.exe"}
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT

native=("-win32icon:$src/Art/kitten.ico")
if [[ -f "$src/app.manifest" ]]; then
    windres=${WINDRES:-}
    if [[ -z "$windres" ]]; then
        for executable in i686-w64-mingw32-windres x86_64-w64-mingw32-windres windres; do
            if windres=$(command -v "$executable"); then break; fi
        done
    fi
    if [[ -z "$windres" ]]; then
        echo "Install MinGW binutils (windres) to embed the Windows manifest and icon." >&2
        exit 1
    fi
    cp -- "$src/Art/kitten.ico" "$src/app.manifest" "$work/"
    version=$(sed -nE 's/^[[:space:]]*\[assembly: AssemblyFileVersion\("([0-9]+\.[0-9]+\.[0-9]+\.[0-9]+)"\)\].*/\1/p' "$src"/*.cs)
    if [[ ! "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
        echo "Expected one four-part AssemblyFileVersion in the desktop sources." >&2
        exit 1
    fi
    # Supplying a custom .res to mcs also replaces its default file version resource.
    cat > "$work/app.rc" <<RC
1 24 "app.manifest"
101 ICON "kitten.ico"
1 VERSIONINFO
 FILEVERSION ${version//./,}
 PRODUCTVERSION ${version//./,}
 FILEOS 0x40004
 FILETYPE 1
BEGIN
  BLOCK "StringFileInfo"
  BEGIN
    BLOCK "040904b0"
    BEGIN
      VALUE "CompanyName", "nike1985"
      VALUE "FileDescription", "Nurungji Desktop"
      VALUE "FileVersion", "$version"
      VALUE "OriginalFilename", "Nurungji.exe"
      VALUE "ProductName", "Nurungji Desktop"
      VALUE "ProductVersion", "$version"
    END
  END
  BLOCK "VarFileInfo"
  BEGIN
    VALUE "Translation", 0x0409, 1200
  END
END
RC
    (cd -- "$work" && "$windres" --preprocessor="${CPP:-cpp}" -J rc -O res app.rc app.res)
    native=("-win32res:$work/app.res")
fi

"${MCS:-mcs}" -nologo -langversion:5 -target:winexe -platform:anycpu -optimize+ \
    -r:System.Core -r:System.Drawing -r:System.Windows.Forms \
    "-resource:$src/Art/kitten.png,NurungjiDesk.kitten.png" \
    "-resource:$src/Art/kitten.ico,NurungjiDesk.kitten.ico" \
    "${native[@]}" "-out:$work/Nurungji.exe" "$src"/*.cs
mkdir -p -- "$(dirname -- "$out")"
mv -- "$work/Nurungji.exe" "$out"
echo "Built $out"
