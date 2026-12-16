#!/bin/bash
# ==============================================================================
# AE Note Keeper - macOS installer for Adobe After Effects
# Double-click this file (first time: right-click > Open).
# Options:  --copy   copy the extension instead of linking it
# ==============================================================================
set -u

BUNDLE_ID="com.se.notekeeper"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd -P)"
EXT_SRC="$SCRIPT_DIR/extension"
CEP_DIR="$HOME/Library/Application Support/Adobe/CEP/extensions"
TARGET="$CEP_DIR/$BUNDLE_ID"
MODE="link"
[ "${1:-}" = "--copy" ] && MODE="copy"

ok()   { printf "      \033[32m%s\033[0m\n" "$1"; }
warn() { printf "      \033[33m%s\033[0m\n" "$1"; }
err()  { printf "      \033[31m%s\033[0m\n" "$1"; }

echo "========================================================"
echo "  AE Note Keeper - macOS Installer"
echo "========================================================"
echo

if [ "$(uname -s)" != "Darwin" ]; then err "This installer is for macOS."; exit 1; fi
if [ ! -f "$EXT_SRC/CSXS/manifest.xml" ]; then err "Could not find the extension folder at: $EXT_SRC"; exit 1; fi

echo "[1/3] Allowing unsigned CEP panels (PlayerDebugMode)..."
for v in 9 10 11 12 13 14 15 16; do
    defaults write "com.adobe.CSXS.$v" PlayerDebugMode 1 2>/dev/null
done
killall cfprefsd 2>/dev/null || true
ok "Done for CSXS 9 - 16."

echo "[2/3] Removing download quarantine..."
xattr -dr com.apple.quarantine "$SCRIPT_DIR" 2>/dev/null || true
ok "Done."

echo "[3/3] Installing into the CEP extensions folder..."
mkdir -p "$CEP_DIR"
if [ -L "$TARGET" ] || [ -e "$TARGET" ]; then
    warn "Replacing previous installation at $TARGET"
    rm -rf "$TARGET"
fi
if [ "$MODE" = "link" ] && ln -s "$EXT_SRC" "$TARGET" 2>/dev/null; then
    ok "Linked: $TARGET -> $EXT_SRC"
else
    cp -R "$EXT_SRC" "$TARGET"
    ok "Copied to: $TARGET"
fi

echo
echo "========================================================"
printf "  \033[32mAE Note Keeper is installed.\033[0m\n"
echo "========================================================"
echo
echo "Next steps:"
echo "1. Quit and reopen Adobe After Effects."
echo "2. Window > Extensions > AE Note Keeper"
echo
echo "Your notes are saved in:"
echo "   ~/Library/Application Support/AE Note Keeper/notebooks"
echo
