/* AE Note Keeper - panel logic (v1.1) */
(function () {
    "use strict";

    var VERSION = "1.1.3";
    var cs = null;
    try { cs = new CSInterface(); } catch (e) { cs = null; }
    var Store = window.NK_Store;
    var Clean = window.NK_Sanitize;

    // ---------- colours ----------
    var TEXT_COLORS = [
        { name: "Default", value: null },
        { name: "Red", value: "#E5484D" }, { name: "Orange", value: "#F2811D" }, { name: "Yellow", value: "#D4A72C" },
        { name: "Green", value: "#30A46C" }, { name: "Teal", value: "#12A594" }, { name: "Blue", value: "#3E7BFA" },
        { name: "Purple", value: "#8E4EC6" }, { name: "Pink", value: "#D6409F" }, { name: "Grey", value: "#8B8D98" }
    ];
    var HIGHLIGHTS = [
        { name: "None", value: null },
        { name: "Yellow", value: "rgba(255, 214, 10, 0.42)" }, { name: "Orange", value: "rgba(255, 159, 10, 0.38)" },
        { name: "Red", value: "rgba(255, 69, 58, 0.32)" }, { name: "Pink", value: "rgba(255, 55, 135, 0.30)" },
        { name: "Green", value: "rgba(48, 209, 88, 0.32)" }, { name: "Teal", value: "rgba(64, 200, 224, 0.34)" },
        { name: "Blue", value: "rgba(10, 132, 255, 0.30)" }, { name: "Purple", value: "rgba(191, 90, 242, 0.30)" },
        { name: "Grey", value: "rgba(142, 142, 147, 0.32)" }
    ];
    var LABELS = [
        { id: "red", color: "#FF5A5F" }, { id: "orange", color: "#FF9F0A" }, { id: "yellow", color: "#FFCC00" },
        { id: "green", color: "#34C77B" }, { id: "blue", color: "#3E7BFA" }, { id: "purple", color: "#AF52DE" }
    ];
    function labelColor(id) { for (var i = 0; i < LABELS.length; i++) if (LABELS[i].id === id) return LABELS[i].color; return null; }

    var state = {
        projectPath: "", projectName: "", seen: false,
        bookId: Store.GLOBAL_ID, noteId: null,
        query: "", labelFilter: null,
        saveTimer: null, dirty: false,
        size: 13, theme: "auto",
        lastColor: TEXT_COLORS[1].value, lastHighlight: HIGHLIGHTS[1].value,
        savedRange: null, suppressToolbar: false
    };

    var $ = function (id) { return document.getElementById(id); };
    var el = {};

    // ================= helpers =================
    function esc(s) {
        return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }
    function pref(key, fallback) { try { var v = localStorage.getItem("aenk." + key); return v === null ? fallback : v; } catch (e) { return fallback; } }
    function setPref(key, v) { try { localStorage.setItem("aenk." + key, String(v)); } catch (e) {} }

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
            var lines = body.split(/\r?\n/), i = 0;
            while (i < lines.length && !lines[i].trim()) i++;
            body = lines.slice(i + 1).join(" ");
        }
        return body.slice(0, 400).replace(/\s+/g, " ").trim();
    }

    function snippetAround(text, q, at) {
        var start = Math.max(0, at - 40);
        var raw = text.slice(start, at + q.length + 120).replace(/\s+/g, " ");
        var qi = raw.toLowerCase().indexOf(q);
        var html = qi === -1 ? esc(raw) :
            esc(raw.slice(0, qi)) + "<mark>" + esc(raw.slice(qi, qi + q.length)) + "</mark>" + esc(raw.slice(qi + q.length));
        return (start > 0 ? "…" : "") + html;
    }

    var toastTimer = null;
    function toast(msg, actionLabel, action) {
        el.toastText.textContent = msg;
        el.toastAction.classList.toggle("hidden", !actionLabel);
        el.toast.classList.toggle("has-action", !!actionLabel);
        el.toastAction.textContent = actionLabel || "";
        el.toastAction.onclick = action ? function () { el.toast.classList.remove("show"); action(); } : null;
        el.toast.classList.add("show");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { el.toast.classList.remove("show"); }, actionLabel ? 5000 : 1800);
    }

    function bookLabel(nb) { return nb.id === Store.GLOBAL_ID ? "Global" : (nb.name || "Project"); }
    function inEditor() { return !el.editorView.classList.contains("hidden"); }

    function nodeRequire(name) {
        try { return (window.cep_node && window.cep_node.require) ? window.cep_node.require(name) : require(name); } catch (e) { return null; }
    }

    // ================= theme =================
    function aeSkin() {
        if (!cs || !cs.getHostEnvironment) return null;
        try {
            var c = cs.getHostEnvironment().appSkinInfo.panelBackgroundColor.color;
            return { r: Math.round(c.red), g: Math.round(c.green), b: Math.round(c.blue) };
        } catch (e) { return null; }
    }

    function applyTheme() {
        var skin = aeSkin(), mode = state.theme, rootStyle = document.documentElement.style;
        var light;
        if (mode === "auto") {
            light = skin ? (0.2126 * skin.r + 0.7152 * skin.g + 0.0722 * skin.b) / 255 > 0.55 : false;
        } else {
            light = mode === "light";
        }
        document.body.classList.toggle("theme-light", light);
        document.body.classList.toggle("theme-dark", !light);
        // In Auto, sit on AE's own panel colour so the docked panel blends in
        if (mode === "auto" && skin) {
            document.body.style.setProperty("--bg", "rgb(" + skin.r + "," + skin.g + "," + skin.b + ")");
        } else {
            document.body.style.removeProperty("--bg");
        }
        rootStyle.setProperty("color-scheme", light ? "light" : "dark");
        var btns = el.themeSeg.querySelectorAll("button");
        for (var i = 0; i < btns.length; i++) btns[i].classList.toggle("on", btns[i].getAttribute("data-theme") === mode);
    }

    function setTheme(mode) { state.theme = mode; setPref("theme", mode); applyTheme(); }

    // ================= project tracking =================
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
        if (path === state.projectPath && state.seen) return;
        state.seen = true;
        state.projectPath = path;
        state.projectName = info.name || "";
        if (path) {
            var nb = Store.projectBook(path, state.projectName);
            if (!state.noteId) state.bookId = nb.id;
        } else if (!state.noteId) {
            state.bookId = Store.GLOBAL_ID;
        }
        renderSelect();
        if (!state.noteId) renderList();
    }

    // ================= notebooks =================
    function otherBooks(excludeIds) {
        return Store.list().filter(function (nb) {
            return excludeIds.indexOf(nb.id) === -1 && nb.notes.length > 0;
        });
    }

    function renderSelect() {
        var projId = state.projectPath ? Store.projectIdFor(state.projectPath) : null;
        var html = '<option value="' + Store.GLOBAL_ID + '">Global notes</option>';
        if (projId) html += '<option value="' + esc(projId) + '">This project · ' + esc(state.projectName) + "</option>";
        var others = otherBooks([Store.GLOBAL_ID, projId]);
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

    // ================= list =================
    function renderLabelFilter(notes) {
        var used = {};
        notes.forEach(function (n) { if (n.label) used[n.label] = true; });
        var ids = LABELS.filter(function (l) { return used[l.id]; });
        if (!ids.length) { el.labelFilter.innerHTML = ""; el.labelFilter.classList.add("hidden"); state.labelFilter = null; return; }
        el.labelFilter.classList.remove("hidden");
        var html = '<button class="chip' + (state.labelFilter ? "" : " on") + '" data-label="">All</button>';
        ids.forEach(function (l) {
            html += '<button class="chip dot-only' + (state.labelFilter === l.id ? " on" : "") + '" data-label="' + l.id +
                '" title="' + l.id + '"><span class="dot" style="background:' + l.color + '"></span></button>';
        });
        el.labelFilter.innerHTML = html;
    }

    function renderList() {
        var q = state.query.toLowerCase().trim();
        var html = "";
        el.hint.classList.add("hidden");

        if (q) {
            var results = Store.search(q);
            renderLabelFilter(results.map(function (r) { return r.note; }));
            if (state.labelFilter) results = results.filter(function (r) { return r.note.label === state.labelFilter; });
            results.forEach(function (r) {
                var preview = r.matchAt >= 0 ? snippetAround(r.note.body, q, r.matchAt) : esc(previewOf(r.note));
                html += itemHtml(r.notebook, r.note, preview, true);
            });
            el.list.innerHTML = html;
            el.empty.classList.toggle("hidden", results.length > 0);
            el.emptyTitle.textContent = "Nothing found";
            el.emptyText.textContent = "No note contains “" + state.query.trim() + "”.";
            return;
        }

        var nb = Store.get(state.bookId) || Store.get(Store.GLOBAL_ID);
        var notes = Store.sortedNotes(nb);
        renderLabelFilter(notes);
        if (state.labelFilter) notes = notes.filter(function (n) { return n.label === state.labelFilter; });
        notes.forEach(function (n) { html += itemHtml(nb, n, esc(previewOf(n)), false); });
        el.list.innerHTML = html;
        el.empty.classList.toggle("hidden", notes.length > 0);
        el.emptyTitle.textContent = state.labelFilter ? "No notes with this label" : "No notes here yet";
        el.emptyText.textContent = state.labelFilter ? "Pick All to see every note." : "Tap New, then paste anything: code, a script, links, client messages.";

        if (!state.projectPath && nb.id === Store.GLOBAL_ID) {
            el.hint.textContent = "This project isn’t saved yet, so notes go to Global. Save it in AE to give it its own notebook.";
            el.hint.classList.remove("hidden");
        }
    }

    function itemHtml(nb, n, previewHtml, showBook) {
        var dot = n.label ? '<span class="dot" style="background:' + labelColor(n.label) + '"></span>' : "";
        var pin = n.pinned ? '<svg class="note-pin" viewBox="0 0 24 24"><path d="M12 17v5M7 4h10l-1.5 6 3.5 3.5V15H5v-1.5L8.5 10z"/></svg>' : "";
        return '<li class="note-item" data-book="' + esc(nb.id) + '" data-note="' + esc(n.id) + '">' +
            '<div class="note-head">' + dot + '<div class="note-title' + (n.mono ? " mono" : "") + '">' + esc(Store.titleOf(n)) + "</div>" + pin + "</div>" +
            (previewHtml ? '<div class="note-preview">' + previewHtml + "</div>" : "") +
            '<div class="note-meta"><span>' + esc(timeAgo(n.updatedAt)) + "</span>" +
            (showBook ? '<span class="book-chip">' + esc(bookLabel(nb)) + "</span>" : "") + "</div></li>";
    }

    // ================= editor: load / save =================
    function noteHtml(note) {
        if (note.html) return Clean.sanitize(note.html);
        return Clean.escapeText(note.body || "");
    }

    function editorText() {
        var t = el.body.innerText || "";
        return t === "\n" ? "" : t.replace(/ /g, " ");
    }

    function openNote(bookId, noteId, findText) {
        var note = Store.findNote(bookId, noteId);
        if (!note) return;
        state.bookId = bookId;
        state.noteId = noteId;
        state.suppressToolbar = false;
        el.title.value = note.title || "";
        el.body.innerHTML = noteHtml(note);
        el.body.classList.toggle("mono", !!note.mono);
        el.mono.classList.toggle("active", !!note.mono);
        el.pin.classList.toggle("active", !!note.pinned);
        setSaveState("Saved");
        el.listView.classList.add("hidden");
        el.editorView.classList.remove("hidden");
        el.body.scrollTop = 0;
        updateFoot(note.body || "");
        if (findText) jumpTo(findText);
        else if (!note.body) el.body.focus();
    }

    function closeEditor() {
        saveNow();
        hideFloating();
        var note = state.noteId && Store.findNote(state.bookId, state.noteId);
        if (note && !(note.title || "").trim() && !(note.body || "").trim()) Store.deleteNote(state.bookId, state.noteId);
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
        var big = el.body.textContent.length > 300000;
        state.saveTimer = setTimeout(saveNow, big ? 1200 : 400);
    }

    function saveNow() {
        clearTimeout(state.saveTimer);
        if (!state.dirty || !state.noteId) return;
        try {
            var body = editorText();
            var html = el.body.innerHTML;
            if (!body.trim() && !/<(ul|ol|li)/i.test(html)) html = "";
            Store.updateNote(state.bookId, state.noteId, { title: el.title.value, body: body, html: html });
            state.dirty = false;
            setSaveState("Saved");
            updateFoot(body);
        } catch (e) {
            setSaveState("Not saved", "error");
            toast("Could not save: " + (e && e.message ? e.message : e));
        }
    }

    function updateFoot(body) {
        var words = body.trim() ? body.trim().split(/\s+/).length : 0;
        var secs = Math.round(words / 150 * 60); // typical voiceover pace
        var hh = Math.floor(secs / 3600), mm = Math.floor((secs % 3600) / 60), ss = secs % 60;
        var spoken = (hh ? hh + ":" + ("0" + mm).slice(-2) : mm) + ":" + ("0" + ss).slice(-2);
        var nb = Store.get(state.bookId);
        el.footInfo.textContent = words.toLocaleString() + (words === 1 ? " word" : " words") +
            " · " + spoken + " spoken · " + (nb ? bookLabel(nb) : "");
        el.footInfo.title = body.length.toLocaleString() + " characters · " +
            (body ? body.split("\n").length : 0).toLocaleString() + " lines · spoken time at 150 words per minute";
    }

    // Select the first match of the search text inside the note and scroll to it
    function jumpTo(text) {
        var q = text.toLowerCase();
        var walker = document.createTreeWalker(el.body, NodeFilter.SHOW_TEXT, null, false);
        var node;
        while ((node = walker.nextNode())) {
            var i = node.nodeValue.toLowerCase().indexOf(q);
            if (i !== -1) {
                var r = document.createRange();
                r.setStart(node, i); r.setEnd(node, i + q.length);
                state.suppressToolbar = true;
                var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
                var rect = r.getBoundingClientRect(), box = el.body.getBoundingClientRect();
                el.body.scrollTop += rect.top - box.top - box.height / 3;
                el.body.focus();
                return;
            }
        }
    }

    // ================= paste =================
    function onPaste(e) {
        e.preventDefault();
        var text = (e.clipboardData || window.clipboardData).getData("text/plain") || "";
        text = text.replace(/\r\n?/g, "\n");
        if (!text) return;
        if (text.length < 100000) {
            document.execCommand("insertText", false, text);
        } else {
            // Very large paste: insert one text node directly (fast, no undo step)
            var sel = window.getSelection();
            if (!sel.rangeCount) return;
            var r = sel.getRangeAt(0);
            r.deleteContents();
            var node = document.createTextNode(text);
            r.insertNode(node);
            r.setStartAfter(node); r.collapse(true);
            sel.removeAllRanges(); sel.addRange(r);
        }
        scheduleSave();
        if (text.length > 20000) toast("Pasted " + text.length.toLocaleString() + " characters");
    }

    // ================= formatting =================
    function selectionInBody() {
        var sel = window.getSelection();
        if (!sel.rangeCount || sel.isCollapsed) return null;
        var r = sel.getRangeAt(0);
        return el.body.contains(r.commonAncestorContainer) ? r : null;
    }

    function rememberRange() { var r = selectionInBody(); if (r) state.savedRange = r.cloneRange(); }
    function restoreRange() {
        if (!state.savedRange) return false;
        el.body.focus();
        var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(state.savedRange);
        return true;
    }

    // Remove colour/background marks we used as a "no colour" sentinel, and empty spans
    function tidySpans(prop, sentinel) {
        var spans = el.body.querySelectorAll("span, font");
        for (var i = 0; i < spans.length; i++) {
            var s = spans[i];
            if (prop && s.style[prop] && (s.style[prop] === sentinel || s.style[prop] === "transparent" || /rgba\([^)]*,\s*0\)/.test(s.style[prop]))) {
                s.style[prop] = "";
            }
            if (s.tagName === "SPAN" && !s.getAttribute("style")) {
                while (s.firstChild) s.parentNode.insertBefore(s.firstChild, s);
                s.parentNode.removeChild(s);
            }
        }
    }

    function applyColor(kind, value) {
        if (!restoreRange()) return;
        document.execCommand("styleWithCSS", false, true);
        if (kind === "color") {
            if (value) { document.execCommand("foreColor", false, value); state.lastColor = value; el.colorBar.style.background = value; }
            else { document.execCommand("foreColor", false, "#010203"); tidySpans("color", "rgb(1, 2, 3)"); }
        } else {
            if (value) { document.execCommand("hiliteColor", false, value); state.lastHighlight = value; el.hlBar.style.background = value; }
            else { document.execCommand("hiliteColor", false, "transparent"); tidySpans("backgroundColor", "transparent"); }
        }
        document.execCommand("styleWithCSS", false, false);
        rememberRange();
        scheduleSave();
        hidePalette();
        positionToolbar();
    }

    function clearFormatting() {
        if (!restoreRange()) return;
        document.execCommand("removeFormat");
        document.execCommand("styleWithCSS", false, true);
        document.execCommand("hiliteColor", false, "transparent");
        document.execCommand("styleWithCSS", false, false);
        tidySpans("backgroundColor", "transparent");
        tidySpans("color", "");
        scheduleSave();
        updateToolbarState();
    }

    function sendToComp() {
        var r = selectionInBody() || state.savedRange;
        var text = r ? r.toString() : "";
        if (!text.trim()) { toast("Select some text first"); return; }
        if (!cs || !window.__adobe_cep__) { toast("Only works inside After Effects"); return; }
        var lit = JSON.stringify(text).replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
        cs.evalScript("aenk_addTextLayer(" + lit + ")", function (res) {
            res = String(res || "");
            if (res.indexOf("ok:") === 0) toast("Added text layer to “" + res.slice(3) + "”");
            else toast(res.indexOf("err:") === 0 ? res.slice(4) : "Could not add the text layer");
        });
    }

    function runToolbarCmd(cmd, btn) {
        rememberRange();
        switch (cmd) {
            case "copy":
                copySelection(false, true);
                break;
            case "color": case "highlight":
                showPalette(cmd === "color" ? "color" : "highlight", btn);
                return;
            case "list":
                restoreRange(); document.execCommand("insertUnorderedList"); scheduleSave(); break;
            case "layer":
                sendToComp(); break;
            case "clear":
                clearFormatting(); break;
            default:
                restoreRange(); document.execCommand(cmd); scheduleSave();
        }
        updateToolbarState();
        positionToolbar();
    }

    // ================= floating toolbar & palette =================
    function positionToolbar() {
        var r = selectionInBody();
        if (!r || !inEditor() || state.suppressToolbar) { el.toolbar.classList.add("hidden"); return; }
        var rects = r.getClientRects();
        var rect = rects.length ? rects[0] : r.getBoundingClientRect();
        var box = el.body.getBoundingClientRect();
        el.toolbar.classList.remove("hidden");
        var w = el.toolbar.offsetWidth, h = el.toolbar.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
        var anchorTop = Math.max(rect.top, box.top), anchorBottom = Math.min(rect.bottom, box.bottom);
        var left = Math.max(6, Math.min(rect.left + rect.width / 2 - w / 2, vw - w - 6));
        var top = anchorTop - h - 8;
        if (top < 6) top = anchorBottom + 8;
        top = Math.max(6, Math.min(top, vh - h - 6));
        el.toolbar.style.left = left + "px";
        el.toolbar.style.top = top + "px";
    }

    function updateToolbarState() {
        ["bold", "italic", "underline", "strikeThrough"].forEach(function (c) {
            var b = el.toolbar.querySelector('[data-cmd="' + c + '"]');
            var on = false;
            try { on = document.queryCommandState(c); } catch (e) {}
            b.classList.toggle("on", on);
        });
    }

    function showPalette(kind, btn) {
        var list = kind === "color" ? TEXT_COLORS : HIGHLIGHTS;
        el.paletteTitle.textContent = kind === "color" ? "Text colour" : "Highlight";
        var html = "";
        list.forEach(function (c, i) {
            if (!c.value) {
                html += kind === "color"
                    ? '<button class="swatch text-swatch" data-i="' + i + '" title="Default colour">A</button>'
                    : '<button class="swatch none" data-i="' + i + '" title="No highlight"></button>';
            } else {
                html += '<button class="swatch" data-i="' + i + '" title="' + c.name + '" style="background:' + c.value + '"></button>';
            }
        });
        el.paletteGrid.innerHTML = html;
        el.palette.setAttribute("data-kind", kind);
        el.palette.classList.remove("hidden");
        var tb = el.toolbar.getBoundingClientRect(), b = btn.getBoundingClientRect();
        var w = el.palette.offsetWidth, h = el.palette.offsetHeight;
        var left = Math.max(6, Math.min(b.left + b.width / 2 - w / 2, window.innerWidth - w - 6));
        var top = tb.bottom + 6;
        if (top + h > window.innerHeight - 6) top = tb.top - h - 6;
        el.palette.style.left = left + "px";
        el.palette.style.top = Math.max(6, top) + "px";
    }
    function hidePalette() { el.palette.classList.add("hidden"); }

    function hideFloating() { el.toolbar.classList.add("hidden"); hidePalette(); hideMenu(); }

    // ================= more menu =================
    function showMenu() {
        var note = Store.findNote(state.bookId, state.noteId);
        if (!note) return;
        var html = '<button class="swatch none' + (note.label ? "" : " on") + '" data-label="" title="No label"></button>';
        LABELS.forEach(function (l) {
            html += '<button class="swatch' + (note.label === l.id ? " on" : "") + '" data-label="' + l.id + '" title="' + l.id + '" style="background:' + l.color + '"></button>';
        });
        el.labelSwatches.innerHTML = html;
        el.menu.classList.remove("hidden");
        var b = el.more.getBoundingClientRect(), w = el.menu.offsetWidth;
        el.menu.style.left = Math.max(6, Math.min(b.right - w, window.innerWidth - w - 6)) + "px";
        el.menu.style.top = (b.bottom + 6) + "px";
    }
    function hideMenu() { el.menu.classList.add("hidden"); }

    function onMenu(act) {
        hideMenu();
        saveNow();
        if (act === "duplicate") {
            var copy = Store.duplicateNote(state.bookId, state.noteId);
            if (copy) { openNote(state.bookId, copy.id); toast("Duplicated"); }
        } else if (act === "move") {
            showMoveSheet();
        } else if (act === "export") {
            exportNote();
        } else if (act === "delete") {
            deleteCurrent();
        }
    }

    function deleteCurrent() {
        var bookId = state.bookId, removed = Store.removeNote(bookId, state.noteId);
        state.dirty = false;
        state.noteId = null;
        hideFloating();
        el.editorView.classList.add("hidden");
        el.listView.classList.remove("hidden");
        renderSelect(); renderList();
        if (removed) {
            toast("Note deleted", "Undo", function () {
                Store.restoreNote(bookId, removed.note, removed.index);
                renderSelect(); renderList();
            });
        }
    }

    function setLabel(id) {
        Store.updateNote(state.bookId, state.noteId, { label: id || null });
        showMenu();
    }

    // ================= sheets =================
    function openSheet(sheet) { el.scrim.classList.remove("hidden"); sheet.classList.remove("hidden"); }
    function closeSheets() {
        el.scrim.classList.add("hidden");
        el.settings.classList.add("hidden");
        el.moveSheet.classList.add("hidden");
    }

    function showMoveSheet() {
        var projId = state.projectPath ? Store.projectIdFor(state.projectPath) : null;
        var books = [Store.get(Store.GLOBAL_ID)];
        if (projId && Store.get(projId)) books.push(Store.get(projId));
        books = books.concat(otherBooks([Store.GLOBAL_ID, projId]));
        var html = "";
        books.forEach(function (nb) {
            var here = nb.id === state.bookId;
            html += '<button class="menu-item" data-book="' + esc(nb.id) + '"' + (here ? " disabled" : "") + ">" +
                '<svg viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>' +
                esc(nb.id === Store.GLOBAL_ID ? "Global notes" : (nb.id === projId ? "This project · " + nb.name : nb.name)) +
                (here ? " (here)" : "") + "</button>";
        });
        el.moveList.innerHTML = html;
        openSheet(el.moveSheet);
    }

    function moveTo(targetId) {
        var from = state.bookId, id = state.noteId;
        if (Store.moveNote(from, targetId, id)) {
            state.bookId = targetId;
            closeSheets();
            openNote(targetId, id);
            toast("Moved to " + bookLabel(Store.get(targetId)));
        }
    }

    function showSettings() {
        el.folderPath.textContent = Store.dir() ? require_path_join(Store.dir(), "notebooks") : "";
        var btns = el.sizeSeg.querySelectorAll("button");
        for (var i = 0; i < btns.length; i++) btns[i].classList.toggle("on", Number(btns[i].getAttribute("data-size")) === state.size);
        applyTheme();
        openSheet(el.settings);
    }
    function require_path_join(a, b) { return a.replace(/[\\/]+$/, "") + (a.indexOf("\\") !== -1 ? "\\" : "/") + b; }

    function openFolder() {
        var cp = nodeRequire("child_process"), dir = require_path_join(Store.dir(), "notebooks");
        if (!cp) { toast("Folder: " + dir); return; }
        var cmd = process.platform === "win32" ? 'explorer "' + dir + '"' : 'open "' + dir.replace(/"/g, '\\"') + '"';
        cp.exec(cmd);
    }

    // ================= export =================
    function exportNote() {
        var note = Store.findNote(state.bookId, state.noteId);
        if (!note) return;
        var name = (Store.titleOf(note) || "note").replace(/[\\/:*?"<>|\r\n\t]+/g, " ").trim().slice(0, 60) || "note";
        var text = (note.title ? note.title + "\n\n" : "") + (note.body || "");
        var fs = nodeRequire("fs"), os = nodeRequire("os"), path = nodeRequire("path");
        if (!fs) { toast("Export needs After Effects"); return; }
        var target = null;
        try {
            if (window.cep && window.cep.fs && window.cep.fs.showSaveDialogEx) {
                var r = window.cep.fs.showSaveDialogEx("Export note", path.join(os.homedir(), "Desktop"), ["txt"], name + ".txt");
                if (r && r.data) target = r.data; else return; // cancelled
            }
        } catch (e) {}
        if (!target) target = path.join(os.homedir(), "Desktop", name + ".txt");
        if (!/\.txt$/i.test(target)) target += ".txt";
        try {
            fs.writeFileSync(target, text, "utf8");
            toast("Exported " + path.basename(target));
        } catch (e) {
            toast("Export failed: " + e.message);
        }
    }

    // ================= clipboard & shortcuts =================
    function activeInput() {
        var a = document.activeElement;
        return (a === el.title || a === el.search) ? a : null;
    }

    // Plain text of a selection, keeping line breaks (lists, paragraphs, <br>)
    function rangeText(r) {
        if (!r) return "";
        var box = document.createElement("div");
        box.style.cssText = "position:fixed;left:-10000px;top:0;white-space:pre-wrap;width:2000px;";
        box.appendChild(r.cloneContents());
        // a <br> right before a list or block shows no empty line, so don't copy one
        var brs = box.querySelectorAll("br");
        for (var i = 0; i < brs.length; i++) {
            var nx = brs[i].nextSibling;
            while (nx && nx.nodeType === 3 && !nx.nodeValue.length) nx = nx.nextSibling;
            if (nx && nx.nodeType === 1 && /^(UL|OL|DIV|P|LI)$/.test(nx.tagName)) brs[i].parentNode.removeChild(brs[i]);
        }
        document.body.appendChild(box);
        var t = box.innerText || box.textContent || "";
        document.body.removeChild(box);
        return t.replace(/\u00a0/g, " ");
    }

    // The one copy route used everywhere. AE's built-in browser does not
    // reliably copy a rich-text selection by itself, so the text goes through
    // a hidden plain-text box (the method that works in AE), then the
    // selection is put back.
    // Write straight to the system clipboard through Node (pbcopy on Mac,
    // PowerShell on Windows). This does not depend on the panel's browser
    // copy command, which After Effects can block.
    function systemCopy(text) {
        var cp = nodeRequire("child_process");
        if (!cp || typeof process === "undefined") return false;
        try {
            if (process.platform === "darwin") {
                var env = {};
                for (var k in process.env) env[k] = process.env[k];
                env.LANG = "en_US.UTF-8"; env.LC_ALL = "en_US.UTF-8"; env.LC_CTYPE = "UTF-8";
                cp.execFileSync("/usr/bin/pbcopy", [], { input: text, env: env, timeout: 5000 });
                return true;
            }
            if (process.platform === "win32") {
                var B = nodeRequire("buffer").Buffer;
                var b64 = (B.from ? B.from(text, "utf8") : new B(text, "utf8")).toString("base64");
                cp.execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command",
                    "$b=[Console]::In.ReadToEnd(); Set-Clipboard -Value ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($b.Trim())))"],
                    { input: b64, timeout: 10000, windowsHide: true });
                return true;
            }
        } catch (e) {
            state.lastCopyError = e && e.message ? e.message : String(e);
        }
        return false;
    }

    // After Effects keeps its own copy of the clipboard and only re-reads the
    // system clipboard when it becomes the active app again. The panel writes
    // the clipboard while AE stays in front, so without this AE would paste
    // the previous copy. Hand focus away for a moment and straight back.
    // CEP can return these paths URL-encoded ("%20" for spaces, file:// prefix)
    function sysPath(kind) {
        var p = "";
        try { p = cs.getSystemPath(kind) || ""; } catch (e) {}
        p = p.replace(/^file:\/\//, "");
        try { p = decodeURIComponent(p); } catch (e2) {}
        return p;
    }

    function hostAppPath() {
        try {
            var p = sysPath(SystemPath.HOST_APPLICATION);
            var i = p.indexOf(".app");
            return i !== -1 ? p.slice(0, i + 4) : "";
        } catch (e) { return ""; }
    }

    function refreshHostClipboard() {
        if (typeof process === "undefined" || process.platform !== "darwin") return;
        var cp = nodeRequire("child_process"), app = hostAppPath();
        if (!cp || !app) return;
        var q = function (s) { return "'" + String(s).replace(/'/g, "'\\''") + "'"; };
        // Activate Finder for a split second, then bring back the exact After
        // Effects that hosts this panel: AE re-reads the clipboard when it
        // becomes active again (tested in AE 2024 on macOS).
        var cmd = "/usr/bin/osascript -e 'tell application id \"com.apple.finder\" to activate' >/dev/null 2>&1; " +
                  "sleep 0.15; /usr/bin/open " + q(app) + " >/dev/null 2>&1";
        try { cp.exec(cmd, { timeout: 5000 }, function () {}); } catch (e) {}
    }

    function copyText(text) {
        state.lastCopyRoute = "system";
        if (systemCopy(text)) { refreshHostClipboard(); return true; }
        state.lastCopyRoute = "browser";
        var keep = selectionInBody() ? selectionInBody().cloneRange() : null;
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.cssText = "position:fixed;left:-10000px;top:0;opacity:0;";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ta.setSelectionRange(0, text.length);
        var ok = false;
        state.copying = true;
        try { ok = document.execCommand("copy"); } catch (err) {}
        state.copying = false;
        document.body.removeChild(ta);
        if (keep) {
            el.body.focus();
            var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(keep);
        }
        return ok;
    }

    // Copy (or cut) the selected text in the note. Returns false if nothing was selected.
    // useSaved: the toolbar and right-click menu may have moved focus, so they
    // fall back to the selection remembered just before; keys never do.
    function copySelection(cut, useSaved) {
        var r = selectionInBody() || (useSaved && state.savedRange && !state.savedRange.collapsed ? state.savedRange : null);
        var text = rangeText(r);
        if (!text) return false;
        var ok = copyText(text);
        if (cut && ok) {
            restoreRange();
            document.execCommand("delete");
            scheduleSave();
        }
        toast(ok ? (cut ? "Cut " : "Copied ") + text.length.toLocaleString() + (text.length === 1 ? " character" : " characters")
                 : "Copy failed, try again");
        return true;
    }

    function copyButton() {
        if (copySelection(false)) return;
        var text = editorText();
        if (!text.trim()) { toast("Nothing to copy"); return; }
        var ok = copyText(text);
        toast(ok ? "Copied whole note (" + text.length.toLocaleString() + " characters)" : "Copy failed, try again");
    }

    function inputCopy(f, cut) {
        var text = f.value.slice(f.selectionStart, f.selectionEnd);
        if (!text) return;
        var s0 = f.selectionStart, e0 = f.selectionEnd;
        copyText(text);
        f.focus(); f.setSelectionRange(s0, e0);
        if (cut) { document.execCommand("insertText", false, ""); }
    }

    function onShortcut(e) {
        if (e.key === "Escape") { hideFloating(); closeSheets(); return; }
        var mod = e.metaKey || e.ctrlKey;
        if (!mod) return;
        var k = (e.key || "").toLowerCase();
        var inBody = document.activeElement === el.body, input = activeInput();
        if (inBody) {
            if (k === "c") { e.preventDefault(); copySelection(false); return; }
            if (k === "x") { e.preventDefault(); copySelection(true); return; }
            if (k === "a") { e.preventDefault(); document.execCommand("selectAll"); return; }
            if (k === "z") { e.preventDefault(); document.execCommand(e.shiftKey ? "redo" : "undo"); scheduleSave(); return; }
            if (k === "b" || k === "i" || k === "u") {
                e.preventDefault();
                document.execCommand(k === "b" ? "bold" : k === "i" ? "italic" : "underline");
                scheduleSave(); updateToolbarState(); return;
            }
        } else if (input) {
            if (k === "c") { e.preventDefault(); inputCopy(input, false); return; }
            if (k === "x") { e.preventDefault(); inputCopy(input, true); return; }
            if (k === "a") { e.preventDefault(); input.select(); return; }
            if (k === "z") { e.preventDefault(); document.execCommand(e.shiftKey ? "redo" : "undo"); return; }
        }
        if (inEditor()) {
            if (k === "=" || k === "+") { e.preventDefault(); changeSize(1); }
            else if (k === "-" || k === "_") { e.preventDefault(); changeSize(-1); }
            else if (k === "0") { e.preventDefault(); setSize(13); }
        }
    }

    // Ask After Effects to pass these shortcuts to the panel when it has focus
    // (otherwise AE may treat Cmd+C as "copy layer").
    function registerKeys() {
        if (!cs || !cs.registerKeyEventsInterest) return;
        var mac = typeof process !== "undefined" ? process.platform === "darwin" : /Mac/.test(navigator.platform);
        // macOS virtual key codes vs Windows virtual key codes
        var keys = mac
            ? [0, 6, 7, 8, 9, 11, 32, 34, 24, 27, 29].map(function (c) { return { keyCode: c, metaKey: true }; })
                .concat([{ keyCode: 6, metaKey: true, shiftKey: true }])
            : [65, 90, 88, 67, 86, 66, 85, 73, 187, 189, 48].map(function (c) { return { keyCode: c, ctrlKey: true }; })
                .concat([{ keyCode: 90, ctrlKey: true, shiftKey: true }]);
        try { cs.registerKeyEventsInterest(JSON.stringify(keys)); } catch (e) {}
    }

    // Right-click menu built by CEP (AE's native menu)
    function setupContextMenu() {
        if (!cs || !cs.setContextMenuByJSON) return;
        var menu = { menu: [
            { id: "copy", label: "Copy" }, { id: "cut", label: "Cut" }, { id: "paste", label: "Paste" },
            { label: "---" }, { id: "selectall", label: "Select All" },
            { label: "---" }, { id: "layer", label: "Add Selection as Text Layer" },
            { label: "---" }, { id: "bigger", label: "Bigger Text" }, { id: "smaller", label: "Smaller Text" }
        ] };
        try {
            cs.setContextMenuByJSON(JSON.stringify(menu), function (id) {
                if (id === "bigger") return changeSize(1);
                if (id === "smaller") return changeSize(-1);
                if (id === "layer") { restoreRange(); return sendToComp(); }
                restoreRange();
                if (id === "copy") copySelection(false, true);
                else if (id === "cut") copySelection(true, true);
                else if (id === "paste") document.execCommand("paste");
                else if (id === "selectall") { el.body.focus(); document.execCommand("selectAll"); }
            });
        } catch (e) {}
        document.addEventListener("mousedown", function (e) { if (e.button === 2) rememberRange(); }, true);
    }

    // ================= text size =================
    var SIZES = [10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32];
    function setSize(px) {
        px = Math.max(SIZES[0], Math.min(SIZES[SIZES.length - 1], px));
        state.size = px;
        document.documentElement.style.setProperty("--note-size", px + "px");
        el.sizeLabel.textContent = px;
        el.sizeDown.disabled = px <= SIZES[0];
        el.sizeUp.disabled = px >= SIZES[SIZES.length - 1];
        setPref("textSize", px);
        var btns = el.sizeSeg.querySelectorAll("button");
        for (var i = 0; i < btns.length; i++) btns[i].classList.toggle("on", Number(btns[i].getAttribute("data-size")) === px);
        positionToolbar();
    }
    function changeSize(dir) {
        var cur = state.size, i;
        if (dir > 0) { i = 0; while (i < SIZES.length && SIZES[i] <= cur) i++; setSize(SIZES[Math.min(i, SIZES.length - 1)]); }
        else { i = SIZES.length - 1; while (i >= 0 && SIZES[i] >= cur) i--; setSize(SIZES[Math.max(i, 0)]); }
    }

    // ================= other actions =================
    function newNote() {
        if (state.query) { state.query = ""; el.search.value = ""; el.clear.classList.add("hidden"); }
        var id = Store.get(state.bookId) ? state.bookId : Store.GLOBAL_ID;
        var note = Store.addNote(id);
        if (state.labelFilter) Store.updateNote(id, note.id, { label: state.labelFilter });
        openNote(id, note.id);
    }

    function toggleField(field, btn) {
        var note = Store.findNote(state.bookId, state.noteId);
        if (!note) return;
        saveNow();
        var fields = {}; fields[field] = !note[field];
        Store.updateNote(state.bookId, state.noteId, fields);
        btn.classList.toggle("active", fields[field]);
        if (field === "mono") el.body.classList.toggle("mono", fields[field]);
        toast(field === "mono" ? (fields[field] ? "Code font on" : "Code font off") : (fields[field] ? "Pinned to top" : "Unpinned"));
    }

    function onBodyKey(e) {
        if (e.key === "Tab" && !e.metaKey && !e.ctrlKey && !e.altKey) {
            e.preventDefault();
            document.execCommand("insertText", false, "\t");
            scheduleSave();
        }
    }

    // ================= wiring =================
    function keepSelection(node) { node.addEventListener("mousedown", function (e) { e.preventDefault(); }); }

    function bind() {
        el.select.addEventListener("change", function () { state.bookId = el.select.value; state.labelFilter = null; renderList(); });
        el.newBtn.addEventListener("click", newNote);
        el.settingsBtn.addEventListener("click", showSettings);
        el.search.addEventListener("input", function () {
            state.query = el.search.value;
            el.clear.classList.toggle("hidden", !state.query);
            renderList();
        });
        el.clear.addEventListener("click", function () {
            state.query = ""; el.search.value = ""; el.clear.classList.add("hidden"); renderList(); el.search.focus();
        });
        el.labelFilter.addEventListener("click", function (e) {
            var b = e.target.closest(".chip");
            if (!b) return;
            state.labelFilter = b.getAttribute("data-label") || null;
            renderList();
        });
        el.list.addEventListener("click", function (e) {
            var li = e.target.closest(".note-item");
            if (li) openNote(li.getAttribute("data-book"), li.getAttribute("data-note"), state.query.trim() || null);
        });

        el.back.addEventListener("click", closeEditor);
        el.title.addEventListener("input", scheduleSave);
        el.title.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); el.body.focus(); } });
        el.body.addEventListener("input", scheduleSave);
        el.body.addEventListener("keydown", onBodyKey);
        el.body.addEventListener("paste", onPaste);
        // Cmd/Ctrl+C and Edit > Copy arrive here as a native copy event inside
        // After Effects (the key never reaches the panel), so the same
        // system-clipboard route runs from here too.
        el.body.addEventListener("copy", function (e) {
            if (state.copying) return;
            var t = rangeText(selectionInBody());
            if (!t) return;
            e.preventDefault();
            if (e.clipboardData) e.clipboardData.setData("text/plain", t);
            setTimeout(function () {
                var ok = copyText(t);
                toast(ok ? "Copied " + t.length.toLocaleString() + (t.length === 1 ? " character" : " characters") : "Copy failed, try again");
            }, 0);
        });
        el.body.addEventListener("cut", function (e) {
            if (state.copying) return;
            var r = selectionInBody(), t = rangeText(r);
            if (!t) return;
            e.preventDefault();
            if (e.clipboardData) e.clipboardData.setData("text/plain", t);
            document.execCommand("delete");
            scheduleSave();
            setTimeout(function () { copyText(t); toast("Cut " + t.length.toLocaleString() + " characters"); }, 0);
        });
        el.body.addEventListener("blur", saveNow);
        el.title.addEventListener("blur", saveNow);
        el.body.addEventListener("scroll", function () { if (!el.toolbar.classList.contains("hidden")) { positionToolbar(); hidePalette(); } });
        el.body.addEventListener("mousedown", function () { state.suppressToolbar = false; hidePalette(); hideMenu(); });
        el.body.addEventListener("keydown", function () { state.suppressToolbar = false; });

        document.addEventListener("selectionchange", function () {
            if (!inEditor()) return;
            if (selectionInBody()) { rememberRange(); positionToolbar(); updateToolbarState(); }
            else if (document.activeElement === el.body) { el.toolbar.classList.add("hidden"); hidePalette(); }
        });

        keepSelection(el.toolbar);
        keepSelection(el.palette);
        keepSelection(el.copy);
        keepSelection(el.sizeUp);
        keepSelection(el.sizeDown);
        el.toolbar.addEventListener("click", function (e) {
            var b = e.target.closest("button[data-cmd]");
            if (b) runToolbarCmd(b.getAttribute("data-cmd"), b);
        });
        el.paletteGrid.addEventListener("click", function (e) {
            var s = e.target.closest(".swatch");
            if (!s) return;
            var kind = el.palette.getAttribute("data-kind"), i = Number(s.getAttribute("data-i"));
            applyColor(kind, (kind === "color" ? TEXT_COLORS : HIGHLIGHTS)[i].value);
        });

        el.mono.addEventListener("click", function () { toggleField("mono", el.mono); });
        el.pin.addEventListener("click", function () { toggleField("pinned", el.pin); });
        el.copy.addEventListener("click", copyButton);
        el.more.addEventListener("click", function (e) { e.stopPropagation(); if (el.menu.classList.contains("hidden")) showMenu(); else hideMenu(); });
        el.menu.addEventListener("click", function (e) {
            var sw = e.target.closest(".swatch");
            if (sw) { setLabel(sw.getAttribute("data-label")); return; }
            var it = e.target.closest(".menu-item");
            if (it) onMenu(it.getAttribute("data-act"));
        });
        document.addEventListener("mousedown", function (e) {
            if (!el.menu.contains(e.target) && e.target !== el.more && !el.more.contains(e.target)) hideMenu();
            if (!el.palette.contains(e.target) && !el.toolbar.contains(e.target)) hidePalette();
        });

        el.scrim.addEventListener("click", closeSheets);
        var dones = document.querySelectorAll(".sheet-done");
        for (var d = 0; d < dones.length; d++) dones[d].addEventListener("click", closeSheets);
        el.themeSeg.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) setTheme(b.getAttribute("data-theme")); });
        el.sizeSeg.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) setSize(Number(b.getAttribute("data-size"))); });
        el.openFolder.addEventListener("click", openFolder);
        el.moveList.addEventListener("click", function (e) {
            var b = e.target.closest(".menu-item");
            if (b && !b.disabled) moveTo(b.getAttribute("data-book"));
        });

        el.sizeUp.addEventListener("click", function () { changeSize(1); });
        el.sizeDown.addEventListener("click", function () { changeSize(-1); });
        document.addEventListener("keydown", onShortcut);
        window.addEventListener("resize", function () { positionToolbar(); hidePalette(); hideMenu(); });
        window.addEventListener("beforeunload", saveNow);
        setupContextMenu();
        registerKeys();
        if (cs && cs.addEventListener) {
            try { cs.addEventListener("com.adobe.csxs.events.ThemeColorChanged", applyTheme); } catch (e) {}
        }
    }

    function init() {
        el = {
            listView: $("listView"), editorView: $("editorView"), select: $("notebookSelect"), settingsBtn: $("settingsBtn"),
            newBtn: $("newNoteBtn"), search: $("searchInput"), clear: $("clearSearch"), hint: $("projectHint"),
            labelFilter: $("labelFilter"), list: $("noteList"), empty: $("emptyState"),
            back: $("backBtn"), saveState: $("saveState"), mono: $("monoBtn"), pin: $("pinBtn"), copy: $("copyBtn"), more: $("moreBtn"),
            title: $("titleInput"), body: $("bodyInput"), footInfo: $("footInfo"),
            sizeUp: $("sizeUp"), sizeDown: $("sizeDown"), sizeLabel: $("sizeLabel"),
            toolbar: $("selToolbar"), colorBar: $("colorBar"), hlBar: $("hlBar"),
            palette: $("palette"), paletteTitle: $("paletteTitle"), paletteGrid: $("paletteGrid"),
            menu: $("moreMenu"), labelSwatches: $("labelSwatches"),
            scrim: $("scrim"), settings: $("settingsSheet"), themeSeg: $("themeSeg"), sizeSeg: $("sizeSeg"),
            openFolder: $("openFolderBtn"), folderPath: $("folderPath"), moveSheet: $("moveSheet"), moveList: $("moveList"),
            toast: $("toast"), toastText: $("toastText"), toastAction: $("toastAction")
        };
        el.emptyTitle = el.empty.querySelector(".empty-title");
        el.emptyText = el.empty.querySelector(".empty-text");
        $("versionLabel").textContent = VERSION;

        try { Store.init(); } catch (e) {
            document.getElementById("app").innerHTML = '<div class="empty"><div class="empty-title">Could not open the notes library</div><div class="empty-text">' +
                esc(e && e.message ? e.message : e) + "</div></div>";
            return;
        }
        state.theme = pref("theme", "auto");
        if (["auto", "light", "dark"].indexOf(state.theme) === -1) state.theme = "auto";
        applyTheme();
        bind();
        setSize(parseInt(pref("textSize", "13"), 10) || 13);
        el.colorBar.style.background = state.lastColor;
        el.hlBar.style.background = state.lastHighlight;
        renderSelect();
        renderList();
        pollProject();
        setInterval(pollProject, 1500);
    }

    window.AENK_debug = function () { return { route: state.lastCopyRoute, error: state.lastCopyError || null, version: VERSION }; };

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
})();
