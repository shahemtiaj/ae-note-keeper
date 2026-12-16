/* AE Note Keeper - rich text sanitizer
 * The panel runs with Node.js enabled, so note HTML is never trusted:
 * only a short list of formatting tags and two CSS properties survive.
 * Everything else (scripts, events, links, images, iframes, other styles)
 * is removed, keeping only its text.
 */
(function (root) {
    "use strict";

    var ALLOWED = {
        DIV: 1, P: 1, BR: 1, SPAN: 1, B: 1, STRONG: 1, I: 1, EM: 1, U: 1,
        S: 1, STRIKE: 1, DEL: 1, UL: 1, OL: 1, LI: 1, FONT: 1
    };
    var DROP_WITH_CONTENT = { SCRIPT: 1, STYLE: 1, IFRAME: 1, OBJECT: 1, EMBED: 1, TEMPLATE: 1,
                              NOSCRIPT: 1, SVG: 1, MATH: 1, LINK: 1, META: 1, TITLE: 1, HEAD: 1 };
    // #rgb, #rrggbb, rgb(), rgba() only
    var COLOR_RE = /^(#[0-9a-f]{3}|#[0-9a-f]{6}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\))$/i;

    function cleanColor(v) {
        v = String(v || "").trim();
        return COLOR_RE.test(v) ? v : "";
    }

    function cleanNode(node, doc) {
        var kids = Array.prototype.slice.call(node.childNodes);
        for (var i = 0; i < kids.length; i++) {
            var k = kids[i];
            if (k.nodeType === 3) continue; // text
            if (k.nodeType !== 1) { node.removeChild(k); continue; } // comments etc.
            var tag = k.tagName.toUpperCase();
            if (DROP_WITH_CONTENT[tag]) { node.removeChild(k); continue; }
            cleanNode(k, doc);
            if (!ALLOWED[tag]) {
                // unwrap: keep the children (text), lose the element
                while (k.firstChild) node.insertBefore(k.firstChild, k);
                node.removeChild(k);
                continue;
            }
            var color = "", bg = "";
            if (tag === "FONT") color = cleanColor(k.getAttribute("color"));
            if (k.style) {
                color = cleanColor(k.style.color) || color;
                bg = cleanColor(k.style.backgroundColor);
            }
            // strip every attribute, then put back only the safe style
            while (k.attributes.length) k.removeAttribute(k.attributes[0].name);
            if (tag === "FONT") {
                var span = doc.createElement("span");
                while (k.firstChild) span.appendChild(k.firstChild);
                node.replaceChild(span, k);
                k = span;
            }
            if (color) k.style.color = color;
            if (bg && !/^rgba\([^)]*,\s*0\s*\)$/i.test(bg)) k.style.backgroundColor = bg;
        }
    }

    function sanitize(html) {
        var doc = document.implementation.createHTMLDocument("x");
        var box = doc.createElement("div");
        box.innerHTML = String(html || ""); // inert document: nothing runs or loads
        cleanNode(box, doc);
        return box.innerHTML;
    }

    function escapeText(text) {
        return String(text || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }

    root.NK_Sanitize = { sanitize: sanitize, escapeText: escapeText };
}(window));
