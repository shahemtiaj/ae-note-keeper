// AE Note Keeper - host script (ExtendScript, ES3)
// Tells the panel which project is open, so it can show that project's notebook.

function aenk_esc(s) {
    s = String(s);
    s = s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    s = s.replace(/\r/g, "\\r").replace(/\n/g, "\\n").replace(/\t/g, "\\t");
    return s;
}

function aenk_getProjectInfo() {
    try {
        if (!app.project) return '{"path":"","name":""}';
        var f = app.project.file;
        if (!f) return '{"path":"","name":""}';
        var name = f.displayName.replace(/\.aep[x]?$/i, "");
        return '{"path":"' + aenk_esc(f.fsName) + '","name":"' + aenk_esc(name) + '"}';
    } catch (e) {
        return '{"path":"","name":"","error":"' + aenk_esc(e.toString()) + '"}';
    }
}

// Adds the given text as a new text layer in the active composition.
// Returns "ok:<layer name>" or "err:<reason>".
function aenk_addTextLayer(text) {
    try {
        var comp = app.project ? app.project.activeItem : null;
        if (!comp || !(comp instanceof CompItem)) return "err:Open a composition first";
        text = String(text).replace(/\r\n/g, "\r").replace(/\n/g, "\r");
        app.beginUndoGroup("AE Note Keeper: Add text layer");
        var layer = comp.layers.addText(text);
        var first = text.split("\r")[0];
        layer.name = first.length > 40 ? first.substr(0, 40) + "..." : first;
        try { layer.startTime = comp.time; } catch (eT) {}
        app.endUndoGroup();
        return "ok:" + comp.name;
    } catch (e) {
        try { app.endUndoGroup(); } catch (e2) {}
        return "err:" + e.toString();
    }
}
