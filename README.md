# AE Note Keeper

**A simple note keeper that lives inside Adobe After Effects.**
Paste any text of any length (code, scripts, links, client messages), keep it, and find it again from any project, without leaving AE.

![AE Note Keeper panels: project notes, editor, code note and search](docs/screenshots/overview.png)

[Download the latest release](https://github.com/shahemtiaj/ae-note-keeper/releases/latest) · Made by [Shah Emtiaj](https://shahemtiaj.com)

---

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Requirements](#requirements)
- [Install on Mac](#install-on-mac)
- [Install on Windows](#install-on-windows)
- [How to use](#how-to-use)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Where your notes are saved](#where-your-notes-are-saved)
- [Backing up and moving your notes](#backing-up-and-moving-your-notes)
- [Troubleshooting](#troubleshooting)
- [Uninstall](#uninstall)
- [Project structure](#project-structure)
- [Development](#development)
- [Roadmap](#roadmap)
- [Changelog](#changelog)

---

## Features

### Writing
| Feature | What it does |
| --- | --- |
| **Paste anything** | Any text, any length: code, scripts, links, client feedback. English, Bangla and every other language. No character limit. |
| **Rich text** | Text colour (9 colours), highlight (9 colours), **bold**, *italic*, underline, ~~strikethrough~~ and bullet lists. |
| **Selection toolbar** | Select text and a toolbar pops up, like Google Docs and Word: copy, colour, highlight, format, clear formatting or send to your comp. |
| **Add as text layer** | Turn selected text into a new text layer in the active composition, starting at the playhead. |
| **Code font** | A monospace mode that keeps spaces, tabs and line breaks exactly as pasted. The Tab key types a tab. |
| **Spoken length** | Word count and how long the note takes to read aloud at a typical voiceover pace (150 words per minute). |
| **Text size** | A− / A+ (or Cmd + and Cmd −) from 10 to 32 px, remembered between sessions. |

### Organising
| Feature | What it does |
| --- | --- |
| **Notes from any project** | Notes are saved on your computer, not inside the `.aep`, so every note can be opened from any project. |
| **Automatic project notebooks** | Every saved project gets its own notebook. Open the project and its notes are already there. |
| **Global notes** | A notebook that is always available, for snippets, expressions, checklists and reusable scripts. |
| **Colour labels** | Tag notes with one of six colours and filter the list by label. |
| **Search everything** | Searches every note in every notebook. Opening a result jumps straight to the match. |
| **Pin, duplicate, move** | Pin notes to the top, duplicate a note, or move it to another notebook. |
| **Export** | Save any note as a `.txt` file. |
| **Undo delete** | Deleted a note by mistake? Tap Undo. |

### Look and safety
| Feature | What it does |
| --- | --- |
| **Glass design** | Apple-style frosted glass surfaces on Material 3 shapes and controls. |
| **Light, Dark, Auto** | Pick a theme, or let Auto follow the brightness of After Effects. |
| **Autosave** | Notes save as you type. Empty notes are cleaned up automatically. |
| **Safe saving** | Each save writes a temporary file first and keeps the previous version as a backup. A damaged notebook is restored automatically. |
| **Safe formatting** | Pasting always comes in as plain text, and stored formatting is cleaned on load: only basic formatting and colours are kept, never scripts or links. |

## Screenshots

| Notes list | Selection toolbar | Text colours | Light theme |
| --- | --- | --- | --- |
| ![Notes list](docs/screenshots/notes-list.png) | ![Selection toolbar](docs/screenshots/editor.png) | ![Colour palette](docs/screenshots/palette.png) | ![Light theme](docs/screenshots/light.png) |

## Requirements

- Adobe After Effects CC 2019 (16.0) or newer, including After Effects 2026
- macOS or Windows
- No account, licence key or internet connection needed

## Install on Mac

1. Download the latest **AE-Note-Keeper-vX.Y.Z.zip** from the [latest release](https://github.com/shahemtiaj/ae-note-keeper/releases/latest) and unzip it.
2. Move the unzipped **AE Note Keeper** folder somewhere it can stay, for example your Documents folder.
   The installer links After Effects to this folder, so don't delete it afterwards.
3. Double-click **Install AE Note Keeper.command**.
   The first time, macOS may say it can't be opened. Right-click the file, choose **Open**, then **Open** again.
4. Quit and reopen After Effects.
5. Choose **Window > Extensions > AE Note Keeper**.

Dock the panel wherever you like. AE remembers its place in your workspace.

<details>
<summary>What the Mac installer does</summary>

1. Turns on `PlayerDebugMode` for CEP versions 9 to 16, so After Effects can load panels that are not from Adobe Exchange.
2. Removes the macOS download quarantine flag from the folder.
3. Links the `extension` folder into `~/Library/Application Support/Adobe/CEP/extensions/com.se.notekeeper`.

Run `bash "Install AE Note Keeper.command" --copy` instead if you'd rather copy the files than link them.
</details>

## Install on Windows

1. Download and unzip the release.
2. Double-click **Install AE Note Keeper (Windows).bat**. No admin rights are needed.
3. Quit and reopen After Effects.
4. Choose **Window > Extensions > AE Note Keeper**.

<details>
<summary>What the Windows installer does</summary>

1. Sets `PlayerDebugMode` to `1` under `HKEY_CURRENT_USER\Software\Adobe\CSXS.9` to `CSXS.16`.
2. Copies the `extension` folder to `%APPDATA%\Adobe\CEP\extensions\com.se.notekeeper`.
</details>

## How to use

### The notebook dropdown

The dropdown at the top of the panel switches between notebooks:

- **Global notes**: always available, in every project.
- **This project · *name***: the notebook for the project that is open now. It is picked automatically when you open or switch projects.
- **Other projects**: notebooks from every other project you've written notes in. Open any of them from any project.

If the open project has never been saved, new notes go to Global. Save the project once and it gets its own notebook.

### Writing notes

1. Click **+ New** at the bottom right.
2. Type, or paste anything. Pasted text always comes in as plain text. A title is optional; without one, the first line is used as the title.
3. Click **‹ Notes** to go back. The note is already saved.

### Formatting with the selection toolbar

Select any text in a note and a toolbar appears above it:

| Button | Action |
| --- | --- |
| Copy | Copy the selected text |
| **A** | Text colour: pick one of 9 colours, or **A** to go back to the default |
| Marker | Highlight: pick one of 9 colours, or the crossed circle to remove it |
| **B** *I* <u>U</u> ~~S~~ | Bold, italic, underline, strikethrough |
| List | Turn the lines into a bullet list |
| Layers | Add the selected text to the active comp as a new text layer |
| Tx | Clear all formatting from the selection |

The colour bars under **A** and the marker show the last colours you used.

### Note tools (top bar)

| Button | Action |
| --- | --- |
| `< >` | Code font on or off for this note |
| Pin | Pin or unpin the note at the top of the list |
| Copy | Copy the selected text, or the whole note if nothing is selected |
| ••• | More: colour label, duplicate, move to notebook, export as .txt, delete |

After deleting, a message with **Undo** appears for a few seconds.

Under the note you'll see the word count and its spoken length, and A− / A+ to change the text size.

### Colour labels

Open **•••** in a note and pick a label colour. Back in the list, chips appear under the search box so you can show only notes with one label.

### Settings

Tap the gear in the list view:

- **Appearance:** Auto, Light or Dark.
- **Text size:** Small, Default, Large or XL.
- **Notes folder:** opens the folder where your notes are saved.

### Right-click menu

Right-click inside a note for **Copy**, **Cut**, **Paste**, **Select All**, **Add Selection as Text Layer**, **Bigger Text** and **Smaller Text**.

### Search

Type in **Search all notes** to search every notebook at once. Each result shows the matching text highlighted and the notebook it belongs to. Click a result to open the note at the first match.

## Keyboard shortcuts

| Shortcut (Mac / Windows) | Action |
| --- | --- |
| Cmd+C / Ctrl+C | Copy selected text |
| Cmd+X / Ctrl+X | Cut selected text |
| Cmd+V / Ctrl+V | Paste |
| Cmd+A / Ctrl+A | Select all text in the note |
| Cmd+Z / Ctrl+Z | Undo |
| Cmd+Shift+Z / Ctrl+Shift+Z | Redo |
| Cmd+B / Ctrl+B | Bold |
| Cmd+I / Ctrl+I | Italic |
| Cmd+U / Ctrl+U | Underline |
| Cmd + / Ctrl + | Bigger text |
| Cmd − / Ctrl − | Smaller text |
| Cmd 0 / Ctrl 0 | Default text size |
| Tab | Insert a tab inside a note |
| Enter in the title | Jump to the note text |
| Esc | Close the toolbar, menus and sheets |

## Where your notes are saved

| System | Folder |
| --- | --- |
| Mac | `~/Library/Application Support/AE Note Keeper/notebooks/` |
| Windows | `%APPDATA%\AE Note Keeper\notebooks\` |

Each notebook is one `.json` file:

- `global.json` holds your Global notes.
- `p_xxxxxxxx.json` holds one project's notes. The name comes from the project's file path.
- `*.bak.json` is the previous save of each notebook, kept as a backup.

Each note keeps its plain text (`body`) and its formatting (`html`) side by side, so the text stays readable even without the panel.

**If you move a project:** when you open an `.aep` from a new folder, its notes follow it as long as the project file keeps the same name.

## Backing up and moving your notes

- **Back up:** copy the `notebooks` folder anywhere.
- **Move to another computer:** install AE Note Keeper there, then copy your `notebooks` folder into the same location.
- **Sync:** you can keep the folder in Google Drive or Dropbox with a symbolic link. Avoid editing the same notebook on two computers at the same time, because the last save wins.

## Troubleshooting

**The panel is not in Window > Extensions**
- Quit After Effects completely and reopen it after installing.
- Run the installer again. On Mac, check that `~/Library/Application Support/Adobe/CEP/extensions/com.se.notekeeper` exists.

**The panel is blank or shows "Could not open the notes library"**
- Check that you can write to `~/Library/Application Support/` (Mac) or `%APPDATA%` (Windows).

**Notes are in Global instead of the project**
- The project has not been saved yet. Save it once with File > Save.

**macOS says the installer can't be opened**
- Right-click **Install AE Note Keeper.command**, choose **Open**, then **Open** again.

**Add as text layer says "Open a composition first"**
- Click a composition in the Project panel or Timeline so it is the active comp, then try again.

**After updating, the panel still behaves like the old version**
- After Effects keeps a panel loaded until it restarts. Quit and reopen After Effects.
- If you unzipped a new version into a different folder, run its **Install AE Note Keeper.command** again. The installer links After Effects to the folder you run it from, so an older copy elsewhere may still be the one in use.

**Pasting into After Effects gives an older copy**
- Update to v1.1.3 or later. After copying, the panel switches to Finder for a split second and back, which makes After Effects pick up the new clipboard.

**A shortcut does something in After Effects instead of the note**
- Click inside the note text first so the panel has focus.

## Uninstall

**Mac:** delete `~/Library/Application Support/Adobe/CEP/extensions/com.se.notekeeper`.
**Windows:** delete `%APPDATA%\Adobe\CEP\extensions\com.se.notekeeper`.

Your notes stay in the `AE Note Keeper` folder until you delete it yourself.

## Project structure

```
ae-note-keeper/
├── extension/                    The CEP panel loaded by After Effects
│   ├── CSXS/manifest.xml         Panel ID, host versions, CEP settings
│   ├── index.html                Panel layout
│   ├── css/style.css             Dark theme that follows AE's panel colour
│   ├── js/main.js                Panel logic: lists, rich editor, toolbar, themes, menus
│   ├── js/sanitize.js            Cleans note formatting so only safe tags and colours load
│   ├── js/store.js               Local notes library (file storage, backups, search)
│   ├── js/CSInterface.js         Adobe's CEP library
│   └── scripts/hostscript.jsx    ExtendScript: project name and path, add text layer
├── Install AE Note Keeper.command           Mac installer
├── Install AE Note Keeper (Windows).bat     Windows installer
├── docs/screenshots/             Images used in this README
├── CHANGELOG.md
└── README.md
```

## Development

AE Note Keeper is a CEP panel: HTML, CSS and plain JavaScript, with Node.js enabled for file access. There is no build step.

1. Run the Mac installer once. It links the `extension` folder into AE, so code edits show up after you close and reopen the panel.
2. To debug, add a `.debug` file in `extension/` with a remote debugging port, then open `http://localhost:<port>` in Chrome.

`js/store.js` also runs in plain Node.js, so the storage layer can be tested without After Effects:

```js
const store = require('./extension/js/store.js');
store.init('/tmp/aenk-test');
const note = store.addNote(store.GLOBAL_ID);
store.updateNote(store.GLOBAL_ID, note.id, { body: 'hello' });
console.log(store.search('hello').length); // 1
```

## Roadmap

Planned for later versions:

- Notes that switch with the active composition
- To-do lists per composition
- Timecode stamps that move the playhead when clicked
- Turning pasted client feedback ("0:12 make the logo bigger") into timed tasks
- Notes linked to layers and comp markers
- Premiere Pro support
- A UXP version for After Effects 27 and newer

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

---

Made by [Shah Emtiaj](https://shahemtiaj.com) · [@shahemtiaj](https://github.com/shahemtiaj)
