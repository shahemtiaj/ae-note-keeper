/* AE Note Keeper - panel logic */
(function () {
    "use strict";

    var cs = null;
    try { cs = new CSInterface(); } catch (e) { cs = null; }
    var Store = window.NK_Store;

    var state = {
        projectPath: "",
        projectName: "",
        bookId: Store.GLOBAL_ID,
        pickedByUser: false,   // user chose a notebook by hand for this project
        noteId: null,
        query: "",
        saveTimer: null,
        dirty: false
    };

    var $ = function (id) { return document.getElementById(id); };
    var el = {};

    // ---------- helpers ----------
    function esc(s) {
        return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }

    function timeAgo(iso) {
        if (!iso) return "";
        var d = new Date(iso), s = (Date.now() - d.getTime()) / 1000;
        if (s < 45) return "just now";
        if (s < 3600) return Math.round(s / 60) + " min ago";
        if (s < 86400) return Math.round(s / 3600) + " h ago";
        if (s < 86400 * 6) return Math.round(s / 86400) + " d ago";
        return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
    }

    function previewOf(note) {
        var body = note.body || "";
        if (!note.title || !note.title.trim()) {
            // title came from the first line, so preview starts after it
            var lines = body.split(/\r?\n/), i = 0;
            while (i < lines.length && !lines[i].trim()) i++;
            body = lines.slice(i + 1).join(" ");
        }
        body = body.slice(0, 400).replace(/\s+/g, " ").trim();
        return body;
    }

    function snippetAround(text, q, at) {
        var start = Math.max(0, at - 40);
        var raw = text.slice(start, at + q.length + 120).replace(/\s+/g, " ");
        var lower = raw.toLowerCase(), qi = lower.indexOf(q);
        var html = qi === -1 ? esc(raw) :
            esc(raw.slice(0, qi)) + "<mark>" + esc(raw.slice(qi, qi + q.length)) + "</mark>" + esc(raw.slice(qi + q.length));
        return (start > 0 ? "…" : "") + html;
    }

    function toast(msg) {
        el.toast.textContent = msg;
        el.toast.classList.add("show");
        clearTimeout(toast._t);
        toast._t = setTimeout(function () { el.toast.classList.remove("show"); }, 1600);
    }

    function bookLabel(nb) {
        if (nb.id === Store.GLOBAL_ID) return "Global";
        return nb.name || "Project";
    }

    // ---------- AE theme ----------
    function applyHostTheme() {
        if (!cs || !cs.getHostEnvironment) return;
        try {
            var skin = cs.getHostEnvironment().appSkinInfo;
            var c = skin && skin.panelBackgroundColor && skin.panelBackgroundColor.color;
            if (!c) return;
            var r = Math.round(c.red), g = Math.round(c.green), b = Math.round(c.blue);
            var lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
            var shade = function (amt) {
                var f = function (v) { return Math.max(0, Math.min(255, Math.round(v + amt * 255))); };
                return "rgb(" + f(r) + "," + f(g) + "," + f(b) + ")";
            };
            var light = lum > 0.55, root = document.documentElement.style;
            document.body.classList.toggle("theme-light", light);
            root.setProperty("--bg-main", shade(0));
            root.setProperty("--bg-card", shade(light ? -0.035 : 0.035));
            root.setProperty("--bg-secondary", shade(light ? -0.07 : 0.07));
            root.setProperty("--bg-input", shade(light ? 0.05 : -0.035));
        } catch (e) {}
    }

    // ---------- project tracking ----------
    function pollProject() {
        if (!cs || !window.__adobe_cep__) { onProject({ path: "", name: "" }); return; }
        cs.evalScript("aenk_getProjectInfo()", function (res) {
            var info = { path: "", name: "" };
            try { info = JSON.parse(res); } catch (e) {}
            onProject(info);
        });
    }

    function onProject(info) {
        var path = info.path || "";
        if (path === state.projectPath && state._seen) return;
        state._seen = true;
        state.projectPath = path;
        state.projectName = info.name || "";
        state.pickedByUser = false;
        if (path) {
            var nb = Store.projectBook(path, state.projectName);
            if (!state.noteId) state.bookId = nb.id;
        } else if (!state.noteId) {
            state.bookId = Store.GLOBAL_ID;
        }
        renderSelect();
        if (!state.noteId) renderList();
    }

    // ---------- notebook picker ----------
    function renderSelect() {
        var html = "";
        var projId = state.projectPath ? Store.projectIdFor(state.projectPath) : null;
        html += '<option value="' + Store.GLOBAL_ID + '">Global notes</option>';
        if (projId) html += '<option value="' + esc(projId) + '">This project · ' + esc(state.projectName) + "</option>";
        var others = Store.list().filter(function (nb) {
            return nb.id !== Store.GLOBAL_ID && nb.id !== projId && nb.notes.length > 0;
        });
        if (others.length) {
            html += '<optgroup label="Other projects">';
            others.forEach(function (nb) {
                html += '<option value="' + esc(nb.id) + '">' + esc(bookLabel(nb)) + " (" + nb.notes.length + ")</option>";
            });
            html += "</optgroup>";
        }
        el.select.innerHTML = html;
        el.select.value = state.bookId;
        if (el.select.value !== state.bookId) { state.bookId = Store.GLOBAL_ID; el.select.value = state.bookId; }
    }

    // ---------- list ----------
    function renderList() {
        var q = state.query.toLowerCase().trim();
        var html = "";
        el.hint.classList.add("hidden");

        if (q) {
            var results = Store.search(q);
            results.forEach(function (r) {
                var n = r.note;
                var preview = r.matchAt >= 0 ? snippetAround(n.body, q, r.matchAt) : esc(previewOf(n));
                html += itemHtml(r.notebook, n, preview, true);
            });
            el.list.innerHTML = html;
            el.empty.classList.toggle("hidden", results.length > 0);
            el.empty.querySelector(".empty-title").textContent = "Nothing found";
            el.empty.querySelector(".empty-text").textContent = "No note contains “" + state.query.trim() + "”.";
            return;
        }

        var nb = Store.get(state.bookId) || Store.get(Store.GLOBAL_ID);
        var notes = Store.sortedNotes(nb);
        notes.forEach(function (n) { html += itemHtml(nb, n, esc(previewOf(n)), false); });
        el.list.innerHTML = html;
        el.empty.classList.toggle("hidden", notes.length > 0);
        el.empty.querySelector(".empty-title").textContent = "No notes here yet";
        el.empty.querySelector(".empty-text").textContent = "Click New, then paste anything: code, a script, links, client messages.";

        if (!state.projectPath && nb.id === Store.GLOBAL_ID) {
            el.hint.textContent = "This project isn’t saved yet, so notes go to Global. Save it in AE to give it its own notebook.";
            el.hint.classList.remove("hidden");
        }
    }

    function itemHtml(nb, n, previewHtml, showBook) {
        var pin = n.pinned ? '<svg class="note-pin" viewBox="0 0 24 24"><path d="M12 17v5M7 4h10l-1.5 6 3.5 3.5V15H5v-1.5L8.5 10z"/></svg>' : "";
        return '<li class="note-item" data-book="' + esc(nb.id) + '" data-note="' + esc(n.id) + '">' +
            '<div class="note-head">' + pin + '<div class="note-title' + (n.mono ? " mono" : "") + '">' + esc(Store.titleOf(n)) + "</div></div>" +
            (previewHtml ? '<div class="note-preview">' + previewHtml + "</div>" : "") +
            '<div class="note-meta"><span>' + esc(timeAgo(n.updatedAt)) + "</span>" +
            (showBook ? '<span class="chip">' + esc(bookLabel(nb)) + "</span>" : "") + "</div></li>";
    }

    // ---------- editor ----------
    function openNote(bookId, noteId) {
        var note = Store.findNote(bookId, noteId);
        if (!note) return;
        state.bookId = bookId;
        state.noteId = noteId;
        el.title.value = note.title || "";
        el.body.value = note.body || "";
        el.body.classList.toggle("mono", !!note.mono);
        el.mono.classList.toggle("active", !!note.mono);
        el.pin.classList.toggle("active", !!note.pinned);
        el.notebookLabel.textContent = bookLabel(Store.get(bookId));
        resetDelete();
        setSaveState("Saved");
        updateCount();
        el.listView.classList.add("hidden");
        el.editorView.classList.remove("hidden");
        el.body.scrollTop = 0;
        if (!note.body) el.body.focus();
    }

    function closeEditor() {
        saveNow();
        var note = state.noteId && Store.findNote(state.bookId, state.noteId);
        if (note && !(note.title || "").trim() && !(note.body || "").trim()) {
            Store.deleteNote(state.bookId, state.noteId); // drop empty notes silently
        }
        state.noteId = null;
        el.editorView.classList.add("hidden");
        el.listView.classList.remove("hidden");
        renderSelect();
        renderList();
    }

    function setSaveState(text, cls) {
        el.saveState.textContent = text;
        el.saveState.className = "save-state" + (cls ? " " + cls : "");
    }

    function scheduleSave() {
        state.dirty = true;
        setSaveState("Saving…", "saving");
        clearTimeout(state.saveTimer);
        state.saveTimer = setTimeout(saveNow, 400);
    }

    function saveNow() {
        clearTimeout(state.saveTimer);
        if (!state.dirty || !state.noteId) return;
        try {
            Store.updateNote(state.bookId, state.noteId, { title: el.title.value, body: el.body.value });
            state.dirty = false;
            setSaveState("Saved");
        } catch (e) {
            setSaveState("Not saved", "error");
            toast("Could not save: " + (e && e.message ? e.message : e));
        }
    }

    function updateCount() {
        var v = el.body.value;
        var lines = v ? v.split("\n").length : 0;
        el.count.textContent = v.length.toLocaleString() + " characters · " + lines.toLocaleString() + (lines === 1 ? " line" : " lines");
    }

    function newNote() {
        var id = state.bookId;
        if (state.query) { state.query = ""; el.search.value = ""; el.clear.classList.add("hidden"); }
        var nb = Store.get(id);
        if (!nb) { id = Store.GLOBAL_ID; }
        var note = Store.addNote(id);
        openNote(id, note.id);
    }

    function toggleField(field, btn) {
        var note = Store.findNote(state.bookId, state.noteId);
        if (!note) return;
        saveNow();
        var v = !note[field];
        var fields = {}; fields[field] = v;
        Store.updateNote(state.bookId, state.noteId, fields);
        btn.classList.toggle("active", v);
        if (field === "mono") el.body.classList.toggle("mono", v);
        toast(field === "mono" ? (v ? "Code font on" : "Code font off") : (v ? "Pinned to top" : "Unpinned"));
    }

    // ---------- clipboard ----------
    // CEP panels on macOS do not always get Cmd+C / Cmd+X / Cmd+A / Cmd+Z by
    // themselves, so the panel handles them and copies only the selection.
    function activeField() {
        var a = document.activeElement;
        return (a === el.body || a === el.title || a === el.search) ? a : null;
    }

    function selectedText(field) {
        if (!field) return "";
        return field.value.slice(field.selectionStart, field.selectionEnd);
    }

    function writeClipboard(text) {
        var keep = document.activeElement, s = keep && keep.selectionStart, e = keep && keep.selectionEnd;
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed"; ta.style.opacity = "0"; ta.style.top = "0";
        document.body.appendChild(ta);
        ta.focus(); ta.select();
        var ok = false;
        try { ok = document.execCommand("copy"); } catch (err) {}
        document.body.removeChild(ta);
        if (keep && keep.focus) {
            keep.focus();
            try { keep.setSelectionRange(s, e); } catch (err2) {}
        }
        return ok;
    }

    function copyNote() {
        var sel = selectedText(el.body) || (document.activeElement === el.title ? selectedText(el.title) : "");
        var text = sel || el.body.value;
        if (!text) { toast("Nothing to copy"); return; }
        el.body.focus();
        var ok = writeClipboard(text);
        if (!ok) { toast("Copy failed"); return; }
        toast(sel ? "Copied selection (" + text.length.toLocaleString() + " characters)"
                  : "Copied whole note (" + text.length.toLocaleString() + " characters)");
    }

    function copySelection(cut) {
        var f = activeField();
        if (!f) return false;
        var text = selectedText(f);
        if (!text) return true;               // nothing selected: do nothing
        writeClipboard(text);
        if (cut) {
            if (!document.execCommand("insertText", false, "")) {
                var s0 = f.selectionStart;
                f.value = f.value.slice(0, s0) + f.value.slice(f.selectionEnd);
                f.selectionStart = f.selectionEnd = s0;
                f.dispatchEvent(new Event("input"));
            }
        }
        return true;
    }

    function pasteInto(f) {
        if (!f) return;
        f.focus();
        try { document.execCommand("paste"); } catch (e) {}
    }

    function onShortcut(e) {
        var mod = e.metaKey || e.ctrlKey;
        if (!mod) return;
        var k = (e.key || "").toLowerCase();
        var f = activeField();
        if (k === "c" && f) { e.preventDefault(); copySelection(false); }
        else if (k === "x" && f) { e.preventDefault(); copySelection(true); }
        else if (k === "a" && f) { e.preventDefault(); f.select(); }
        else if (k === "z" && f) { e.preventDefault(); document.execCommand(e.shiftKey ? "redo" : "undo"); }
        else if ((k === "=" || k === "+") && !el.editorView.classList.contains("hidden")) { e.preventDefault(); changeSize(1); }
        else if ((k === "-" || k === "_") && !el.editorView.classList.contains("hidden")) { e.preventDefault(); changeSize(-1); }
        else if (k === "0" && !el.editorView.classList.contains("hidden")) { e.preventDefault(); setSize(DEFAULT_SIZE); }
    }

    // Right-click menu (AE's own panel menu, built by CEP)
    var ctxField = null, ctxSel = [0, 0];
    function setupContextMenu() {
        if (!cs || !cs.setContextMenuByJSON) return;
        var menu = { menu: [
            { id: "copy", label: "Copy" },
            { id: "cut", label: "Cut" },
            { id: "paste", label: "Paste" },
            { label: "---" },
            { id: "selectall", label: "Select All" },
            { label: "---" },
            { id: "bigger", label: "Bigger Text" },
            { id: "smaller", label: "Smaller Text" }
        ] };
        try {
            cs.setContextMenuByJSON(JSON.stringify(menu), function (id) {
                var f = ctxField || el.body;
                f.focus();
                try { f.setSelectionRange(ctxSel[0], ctxSel[1]); } catch (e) {}
                if (id === "copy") copySelection(false);
                else if (id === "cut") copySelection(true);
                else if (id === "paste") pasteInto(f);
                else if (id === "selectall") f.select();
                else if (id === "bigger") changeSize(1);
                else if (id === "smaller") changeSize(-1);
            });
        } catch (e) {}
        document.addEventListener("contextmenu", function (e) {
            var t = e.target;
            ctxField = (t === el.body || t === el.title || t === el.search) ? t : null;
            if (ctxField) ctxSel = [ctxField.selectionStart, ctxField.selectionEnd];
        }, true);
        document.addEventListener("mousedown", function (e) {
            // remember selection before a right click can clear it
            if (e.button === 2 && activeField()) {
                ctxField = activeField();
                ctxSel = [ctxField.selectionStart, ctxField.selectionEnd];
            }
        }, true);
    }

    // ---------- text size ----------
    var DEFAULT_SIZE = 13, MIN_SIZE = 10, MAX_SIZE = 32;
    var SIZES = [10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32];
    function setSize(px) {
        px = Math.max(MIN_SIZE, Math.min(MAX_SIZE, px));
        state.size = px;
        document.documentElement.style.setProperty("--note-size", px + "px");
        el.sizeLabel.textContent = px;
        el.sizeDown.disabled = px <= MIN_SIZE;
        el.sizeUp.disabled = px >= MAX_SIZE;
        try { localStorage.setItem("aenk.textSize", String(px)); } catch (e) {}
    }
    function changeSize(dir) {
        var cur = state.size || DEFAULT_SIZE, i = 0;
        if (dir > 0) { while (i < SIZES.length && SIZES[i] <= cur) i++; setSize(SIZES[Math.min(i, SIZES.length - 1)]); }
        else { i = SIZES.length - 1; while (i >= 0 && SIZES[i] >= cur) i--; setSize(SIZES[Math.max(i, 0)]); }
    }
    function loadSize() {
        var v = DEFAULT_SIZE;
        try { v = parseInt(localStorage.getItem("aenk.textSize"), 10) || DEFAULT_SIZE; } catch (e) {}
        setSize(v);
    }

    var deleteTimer = null;
    function resetDelete() {
        clearTimeout(deleteTimer);
        el.del.classList.remove("confirm");
        el.del.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';
    }
    function deleteNote() {
        if (!el.del.classList.contains("confirm")) {
            el.del.classList.add("confirm");
            el.del.textContent = "Delete?";
            deleteTimer = setTimeout(resetDelete, 3000);
            return;
        }
        resetDelete();
        Store.deleteNote(state.bookId, state.noteId);
        state.dirty = false;
        state.noteId = null;
        el.editorView.classList.add("hidden");
        el.listView.classList.remove("hidden");
        renderSelect();
        renderList();
        toast("Note deleted");
    }

    // Tab key inserts a tab (for code) instead of moving focus
    function onBodyKey(e) {
        if (e.key === "Tab" && !e.metaKey && !e.ctrlKey && !e.altKey) {
            e.preventDefault();
            if (!document.execCommand("insertText", false, "\t")) {
                var s = el.body.selectionStart, en = el.body.selectionEnd;
                el.body.value = el.body.value.slice(0, s) + "\t" + el.body.value.slice(en);
                el.body.selectionStart = el.body.selectionEnd = s + 1;
            }
            scheduleSave(); updateCount();
        }
    }

    // ---------- wiring ----------
    function bind() {
        el.select.addEventListener("change", function () {
            state.bookId = el.select.value;
            state.pickedByUser = true;
            renderList();
        });
        el.newBtn.addEventListener("click", newNote);
        el.search.addEventListener("input", function () {
            state.query = el.search.value;
            el.clear.classList.toggle("hidden", !state.query);
            renderList();
        });
        el.clear.addEventListener("click", function () {
            state.query = ""; el.search.value = ""; el.clear.classList.add("hidden"); renderList(); el.search.focus();
        });
        el.list.addEventListener("click", function (e) {
            var li = e.target.closest(".note-item");
            if (li) openNote(li.getAttribute("data-book"), li.getAttribute("data-note"));
        });
        el.back.addEventListener("click", closeEditor);
        el.title.addEventListener("input", scheduleSave);
        el.title.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); el.body.focus(); } });
        el.body.addEventListener("input", function () { scheduleSave(); updateCount(); });
        el.body.addEventListener("keydown", onBodyKey);
        el.body.addEventListener("blur", saveNow);
        el.title.addEventListener("blur", saveNow);
        el.mono.addEventListener("click", function () { toggleField("mono", el.mono); });
        el.pin.addEventListener("click", function () { toggleField("pinned", el.pin); });
        el.copy.addEventListener("click", copyNote);
        // keep the text selection when the Copy button is pressed
        el.copy.addEventListener("mousedown", function (e) { e.preventDefault(); });
        el.sizeUp.addEventListener("mousedown", function (e) { e.preventDefault(); });
        el.sizeDown.addEventListener("mousedown", function (e) { e.preventDefault(); });
        el.sizeUp.addEventListener("click", function () { changeSize(1); });
        el.sizeDown.addEventListener("click", function () { changeSize(-1); });
        document.addEventListener("keydown", onShortcut);
        setupContextMenu();
        el.del.addEventListener("click", deleteNote);
        window.addEventListener("beforeunload", saveNow);
        if (cs && cs.addEventListener) {
            try { cs.addEventListener("com.adobe.csxs.events.ThemeColorChanged", applyHostTheme); } catch (e) {}
        }
    }

    function init() {
        el = {
            listView: $("listView"), editorView: $("editorView"), select: $("notebookSelect"),
            newBtn: $("newNoteBtn"), search: $("searchInput"), clear: $("clearSearch"), hint: $("projectHint"),
            list: $("noteList"), empty: $("emptyState"), back: $("backBtn"), saveState: $("saveState"),
            mono: $("monoBtn"), pin: $("pinBtn"), copy: $("copyBtn"), del: $("deleteBtn"),
            title: $("titleInput"), body: $("bodyInput"), count: $("countLabel"),
            notebookLabel: $("notebookLabel"), toast: $("toast"),
            sizeUp: $("sizeUp"), sizeDown: $("sizeDown"), sizeLabel: $("sizeLabel")
        };
        try {
            Store.init();
        } catch (e) {
            document.body.innerHTML = '<div class="empty"><div class="empty-title">Could not open the notes library</div><div class="empty-text">' +
                esc(e && e.message ? e.message : e) + "</div></div>";
            return;
        }
        applyHostTheme();
        loadSize();
        bind();
        renderSelect();
        renderList();
        pollProject();
        setInterval(pollProject, 1500);
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
})();
