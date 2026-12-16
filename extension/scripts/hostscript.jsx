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
