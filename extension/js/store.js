/* AE Note Keeper - local notes library
 * Notes are plain JSON files on this computer, one file per notebook:
 *   Mac:     ~/Library/Application Support/AE Note Keeper/notebooks/
 *   Windows: %APPDATA%\AE Note Keeper\notebooks\
 * No size limit on a note: text is stored as UTF-8 exactly as pasted.
 */
(function (root, factory) {
    var nodeRequire = (typeof require === "function") ? require :
        (root && root.cep_node && root.cep_node.require) ? root.cep_node.require : null;
    var api = factory(nodeRequire);
    if (typeof module === "object" && module.exports) module.exports = api;
    if (root) root.NK_Store = api;
}(typeof window !== "undefined" ? window : null, function (nodeRequire) {
    "use strict";

    var fs = nodeRequire("fs");
    var path = nodeRequire("path");
    var os = nodeRequire("os");

    var FORMAT_VERSION = 1;
    var GLOBAL_ID = "global";
    var baseDir = null;
    var books = {};          // id -> notebook object (all loaded in memory)

    function defaultDir() {
        if (process.platform === "win32") {
            return path.join(process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming"), "AE Note Keeper");
        }
        return path.join(os.homedir(), "Library", "Application Support", "AE Note Keeper");
    }

    function nowIso() { return new Date().toISOString(); }

    function uid(prefix) {
        return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }

    // FNV-1a 32 bit, used to turn a project path into a stable notebook id
    function hash(str) {
        var h = 0x811c9dc5;
        for (var i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
        }
        return ("0000000" + h.toString(16)).slice(-8);
    }

    function projectIdFor(projectPath) { return "p_" + hash(projectPath); }

    function notebooksDir() { return path.join(baseDir, "notebooks"); }
    function fileFor(id) { return path.join(notebooksDir(), id + ".json"); }

    function mkdirp(dir) {
        if (fs.existsSync(dir)) return;
        mkdirp(path.dirname(dir));
        fs.mkdirSync(dir);
    }

    function blankBook(id, name, projectPath) {
        return { version: FORMAT_VERSION, id: id, name: name, projectPath: projectPath || "",
                 createdAt: nowIso(), updatedAt: nowIso(), notes: [] };
    }

    function init(dir) {
        baseDir = dir || defaultDir();
        mkdirp(notebooksDir());
        books = {};
        var files = fs.readdirSync(notebooksDir());
        files.forEach(function (f) {
            if (!/\.json$/.test(f) || /\.(bak|tmp)\.json$/.test(f)) return;
            try {
                var nb = JSON.parse(fs.readFileSync(path.join(notebooksDir(), f), "utf8"));
                if (nb && nb.id && Array.isArray(nb.notes)) books[nb.id] = nb;
            } catch (e) {
                // Damaged file: try the backup copy written before the last save
                var bak = path.join(notebooksDir(), f.replace(/\.json$/, ".bak.json"));
                try {
                    var nb2 = JSON.parse(fs.readFileSync(bak, "utf8"));
                    if (nb2 && nb2.id) books[nb2.id] = nb2;
                } catch (e2) {}
            }
        });
        if (!books[GLOBAL_ID]) books[GLOBAL_ID] = blankBook(GLOBAL_ID, "Global");
        return baseDir;
    }

    // Safe write: temp file, keep the previous version as .bak, then swap in
    function save(nb) {
        nb.updatedAt = nowIso();
        var file = fileFor(nb.id);
        var tmp = file.replace(/\.json$/, ".tmp.json");
        fs.writeFileSync(tmp, JSON.stringify(nb, null, 1), "utf8");
        if (fs.existsSync(file)) {
            try { fs.copyFileSync(file, file.replace(/\.json$/, ".bak.json")); } catch (e) {}
        }
        fs.renameSync(tmp, file);
    }

    function get(id) { return books[id] || null; }

    // Find (or prepare) the notebook for an open project. If the .aep was moved
    // or renamed folder-wise, a notebook with the same project name whose old
    // file no longer exists is re-linked instead of starting empty.
    function projectBook(projectPath, projectName) {
        if (!projectPath) return null;
        var id = projectIdFor(projectPath);
        if (books[id]) {
            if (projectName && books[id].name !== projectName) { books[id].name = projectName; }
            return books[id];
        }
        var ids = Object.keys(books);
        for (var i = 0; i < ids.length; i++) {
            var nb = books[ids[i]];
            if (nb.projectPath && nb.name === projectName && !fs.existsSync(nb.projectPath)) {
                // Re-link: rename the file to the new id
                var oldFile = fileFor(nb.id);
                delete books[nb.id];
                nb.id = id;
                nb.projectPath = projectPath;
                books[id] = nb;
                save(nb);
                try { fs.unlinkSync(oldFile); } catch (e) {}
                try { fs.unlinkSync(oldFile.replace(/\.json$/, ".bak.json")); } catch (e) {}
                return nb;
            }
        }
        books[id] = blankBook(id, projectName || path.basename(projectPath), projectPath);
        return books[id]; // saved to disk only once it has a note
    }

    function list() {
        return Object.keys(books).map(function (id) { return books[id]; }).sort(function (a, b) {
            if (a.id === GLOBAL_ID) return -1;
            if (b.id === GLOBAL_ID) return 1;
            return (b.updatedAt || "").localeCompare(a.updatedAt || "");
        });
    }

    function sortedNotes(nb) {
        return nb.notes.slice().sort(function (a, b) {
            if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
            return (b.updatedAt || "").localeCompare(a.updatedAt || "");
        });
    }

    function addNote(nbId) {
        var nb = books[nbId];
        var note = { id: uid("n_"), title: "", body: "", mono: false, pinned: false,
                     createdAt: nowIso(), updatedAt: nowIso() };
        nb.notes.push(note);
        save(nb);
        return note;
    }

    function findNote(nbId, noteId) {
        var nb = books[nbId];
        if (!nb) return null;
        for (var i = 0; i < nb.notes.length; i++) if (nb.notes[i].id === noteId) return nb.notes[i];
        return null;
    }

    function updateNote(nbId, noteId, fields) {
        var note = findNote(nbId, noteId);
        if (!note) return null;
        Object.keys(fields).forEach(function (k) { note[k] = fields[k]; });
        note.updatedAt = nowIso();
        save(books[nbId]);
        return note;
    }

    function deleteNote(nbId, noteId) {
        var nb = books[nbId];
        if (!nb) return false;
        var before = nb.notes.length;
        nb.notes = nb.notes.filter(function (n) { return n.id !== noteId; });
        if (nb.notes.length !== before) { save(nb); return true; }
        return false;
    }

    // Put a deleted note back where it was (for Undo)
    function restoreNote(nbId, note, index) {
        var nb = books[nbId];
        if (!nb || !note) return false;
        var at = Math.max(0, Math.min(typeof index === "number" ? index : nb.notes.length, nb.notes.length));
        nb.notes.splice(at, 0, note);
        save(nb);
        return true;
    }

    function removeNote(nbId, noteId) {
        var nb = books[nbId];
        if (!nb) return null;
        for (var i = 0; i < nb.notes.length; i++) {
            if (nb.notes[i].id === noteId) {
                var note = nb.notes.splice(i, 1)[0];
                save(nb);
                return { note: note, index: i };
            }
        }
        return null;
    }

    function moveNote(fromId, toId, noteId) {
        if (fromId === toId || !books[toId]) return false;
        var r = removeNote(fromId, noteId);
        if (!r) return false;
        r.note.updatedAt = nowIso();
        books[toId].notes.push(r.note);
        save(books[toId]);
        return true;
    }

    function duplicateNote(nbId, noteId) {
        var src = findNote(nbId, noteId);
        if (!src) return null;
        var copy = JSON.parse(JSON.stringify(src));
        copy.id = uid("n_");
        copy.pinned = false;
        copy.title = (titleOf(src) || "Note") + " copy";
        copy.createdAt = copy.updatedAt = nowIso();
        books[nbId].notes.push(copy);
        save(books[nbId]);
        return copy;
    }

    function titleOf(note) {
        if (note.title && note.title.trim()) return note.title.trim();
        var first = (note.body || "").split(/\r?\n/).filter(function (l) { return l.trim(); })[0] || "";
        first = first.trim();
        return first ? (first.length > 80 ? first.slice(0, 80) + "…" : first) : "Untitled note";
    }

    function search(query) {
        var q = (query || "").toLowerCase().trim();
        if (!q) return [];
        var out = [];
        list().forEach(function (nb) {
            nb.notes.forEach(function (n) {
                var t = (n.title || "").toLowerCase(), b = (n.body || "").toLowerCase();
                var at = b.indexOf(q);
                if (t.indexOf(q) !== -1 || at !== -1) {
                    out.push({ notebook: nb, note: n, matchAt: at });
                }
            });
        });
        out.sort(function (a, b) { return (b.note.updatedAt || "").localeCompare(a.note.updatedAt || ""); });
        return out;
    }

    return {
        GLOBAL_ID: GLOBAL_ID,
        init: init, list: list, get: get, projectBook: projectBook, projectIdFor: projectIdFor,
        sortedNotes: sortedNotes, addNote: addNote, findNote: findNote, updateNote: updateNote,
        deleteNote: deleteNote, titleOf: titleOf, search: search, save: save,
        removeNote: removeNote, restoreNote: restoreNote, moveNote: moveNote, duplicateNote: duplicateNote,
        dir: function () { return baseDir; }
    };
}));
