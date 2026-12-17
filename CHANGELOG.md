# Changelog

## v1.1.3 (2026-12-17)

Copy and paste into After Effects now works.

- After Effects keeps its own copy of the clipboard and only re-reads it when it becomes the active app again. Text copied in the panel was on the clipboard, but pasting into a text layer gave the previous copy. After each copy the panel now hands focus to Finder for a split second and straight back, so After Effects picks up the new text.
- Cmd+C inside After Effects arrives as a native copy event, not a key press. That event now goes through the same route, so Cmd+C, Edit > Copy, the right-click menu and the toolbar Copy button all behave the same.
- Tested in After Effects 2024 on macOS: copied 4 different lines from a note and pasted each into a new text layer, using Cmd+C and the toolbar Copy button. All 4 pasted the right text.
- Panel files are now loaded with a version tag so an update is never served from an old cache.

## v1.1.2 (2026-12-17)

Copy now works inside After Effects.

- Copying writes straight to the system clipboard (pbcopy on Mac, PowerShell on Windows) instead of relying on the panel's browser copy, which After Effects blocks. Tested inside After Effects 2024 on macOS: Cmd+C and the selection toolbar's Copy both copy exactly the selected text, including several lines.
- The panel now tells After Effects to pass Cmd/Ctrl + C, X, V, A, Z, B, I, U and the text-size keys to the panel while you type in it, instead of AE using them for layers.

## v1.1.1 (2026-12-16)

Copy fix.

- Copying selected text works again inside After Effects. Cmd/Ctrl+C, Cut, the right-click menu, the selection toolbar and the Copy button all copy exactly the selected text, as plain text.
- After copying, your selection stays in place.
- Line breaks and list items are kept when you copy several lines, without extra blank lines.
- Cmd/Ctrl+C with nothing selected no longer copies an earlier selection.
- Copying from AE's own Edit menu also gives plain text.

## v1.1.0 (2026-12-16)

New look and rich text.

- Redesigned panel: Apple-style frosted glass on Material 3 shapes, with a floating New button, bottom sheets and segmented controls.
- Light, Dark and Auto themes. Auto follows the brightness of After Effects.
- Rich text notes: text colour (9 colours), highlight (9 colours), bold, italic, underline, strikethrough and bullet lists.
- Selection toolbar, like Google Docs and Word: select text to copy it, colour it, highlight it, format it, clear formatting, or send it to the active comp.
- Add as text layer: selected text becomes a new text layer in the active composition, starting at the playhead (also in the right-click menu).
- Colour labels for notes, with label filter chips in the list.
- More menu: duplicate, move to another notebook, export as .txt, delete.
- Undo after deleting a note.
- Word count and spoken length (at 150 words per minute) under each note.
- Opening a note from search jumps to and selects the first match.
- Settings sheet: theme, default text size, show notes folder.
- Pasting always comes in as plain text, so formatting from web pages or other apps can't break a note.
- Note formatting is cleaned on load: only safe formatting tags and colours are kept.
- Older notes from v1.0 open unchanged.

## v1.0.0 (2026-12-16)

First release.

- Notes panel for After Effects CC 2019 and newer (Mac and Windows).
- Paste any text with no length limit: code, scripts, links, client messages, any language.
- Local notes library, readable from any project.
- Global notebook plus an automatic notebook for every saved project.
- Notes follow a project when its `.aep` is moved to another folder.
- Search across every notebook, with highlighted matches.
- Copy only the selected text with Cmd/Ctrl+C, the right-click menu or the Copy button.
- Right-click menu: Copy, Cut, Paste, Select All, Bigger Text, Smaller Text.
- Text size from 10 to 32 px with A− / A+ or Cmd/Ctrl + and −, remembered between sessions.
- Code font mode that keeps spacing exactly; Tab inserts a tab.
- Pin notes to the top.
- Autosave while typing, safe writes with a backup of the previous save, automatic recovery from a damaged notebook.
- Mac and Windows installers.
