const COPY_HEADING_KEEP_WITH_NEXT_STYLE =
    "page-break-after: avoid; break-after: avoid-page; mso-pagination: widow-orphan lines keep-with-next;";

function stripKeepWithNextStyles(styleValue) {
    return String(styleValue || "")
        .replace(/page-break-after\s*:\s*[^;]+;?/gi, "")
        .replace(/break-after\s*:\s*[^;]+;?/gi, "")
        .replace(/mso-pagination\s*:\s*[^;]+;?/gi, "")
        .replace(/;\s*;/g, ";")
        .replace(/^\s*;\s*|\s*;\s*$/g, "")
        .trim();
}

function getStructureInlineStyles(node) {
    const style = node.style;
    const weight = String(style?.fontWeight || "").toLowerCase().trim();
    const fontStyle = String(style?.fontStyle || "").toLowerCase().trim();
    const decoration = `${style?.textDecorationLine || ""} ${style?.textDecoration || ""}`.toLowerCase();
    return {
        bold: weight === "bold" || weight === "bolder" || (Number(weight) >= 600),
        italic: fontStyle === "italic" || fontStyle.startsWith("oblique"),
        // Google Docs does not reliably interpret a bare <del>, so add the
        // equivalent text decoration even when no inline CSS was supplied.
        strike: node.tagName === "DEL" || /\bline-through\b/.test(decoration)
    };
}

function applyStructureInlineStyles(node, styles) {
    if (styles.bold) node.style.fontWeight = "bold";
    if (styles.italic) node.style.fontStyle = "italic";
    if (styles.strike) node.style.textDecoration = "line-through";
}

function buildStructureOnlyClipboardHtml(previewArea) {
    const clone = previewArea.cloneNode(true);
    clone.querySelectorAll(".smartart-figure > .smartart-source").forEach(source => {
        source.parentElement.replaceWith(...source.childNodes);
    });

    // A checklist's checked state is content, even when its visual styling is removed.
    clone.querySelectorAll('input[type="checkbox"]').forEach(input => {
        input.replaceWith(document.createTextNode(input.checked ? "☑ " : "☐ "));
    });
    clone.querySelectorAll("script, style, iframe, object, embed, link, meta, input").forEach(node => node.remove());
    clone.querySelectorAll("u, ins, mark, font, small, big, sub, sup, span").forEach(node => {
        const styles = getStructureInlineStyles(node);
        if (!styles.bold && !styles.italic && !styles.strike) {
            node.replaceWith(...node.childNodes);
            return;
        }
        const replacement = document.createElement("span");
        applyStructureInlineStyles(replacement, styles);
        replacement.append(...node.childNodes);
        node.replaceWith(replacement);
    });

    // Keep document structure and meaningful emphasis while removing source
    // fonts, colors, alignment, dimensions and other presentation attributes.
    const allowedAttributes = {
        A: ["href", "title"],
        IMG: ["src", "alt", "title"],
        TD: ["colspan", "rowspan"], TH: ["colspan", "rowspan", "scope"],
        OL: ["start", "reversed"], LI: ["value"]
    };
    clone.querySelectorAll("*").forEach(node => {
        const styles = getStructureInlineStyles(node);
        if (node.tagName === "IMG" && node.hasAttribute("src")) node.setAttribute("src", node.src);
        if (node.tagName === "A" && node.hasAttribute("href")) node.setAttribute("href", node.href);
        const allowed = allowedAttributes[node.tagName] || [];
        Array.from(node.attributes).forEach(attribute => {
            if (!allowed.includes(attribute.name.toLowerCase())) node.removeAttribute(attribute.name);
        });
        applyStructureInlineStyles(node, styles);
    });

    // Tables are the one presentation exception: full width and black grid
    // lines make them usable when pasted into Google Docs and other editors.
    clone.querySelectorAll("table").forEach(table => {
        table.setAttribute("width", "100%");
        table.style.width = "100%";
        table.style.borderCollapse = "collapse";
        table.style.border = "1px solid #000";
    });
    clone.querySelectorAll("th, td").forEach(cell => {
        cell.style.border = "1px solid #000";
    });

    return clone.innerHTML;
}

function buildRichTextClipboardHtml(previewArea, format = previewArea.dataset.outputProfile) {
    if (format === "structure-only") return buildStructureOnlyClipboardHtml(previewArea);
    const clone = previewArea.cloneNode(true);
    clone.querySelectorAll(".smartart-figure > .smartart-source").forEach(source => {
        source.parentElement.replaceWith(...source.childNodes);
    });

    Array.from(clone.querySelectorAll("h1, h2, h3, h4, h5, h6")).forEach(heading => {
        const withoutKeepWithNext = stripKeepWithNextStyles(heading.getAttribute("style"));
        const nextStyle = withoutKeepWithNext
            ? `${withoutKeepWithNext}; ${COPY_HEADING_KEEP_WITH_NEXT_STYLE}`
            : COPY_HEADING_KEEP_WITH_NEXT_STYLE;

        // data-* attributes are not CSS-parsed, so mso-pagination survives serialization.
        heading.removeAttribute("style");
        heading.removeAttribute("data-mso-pagination");
        heading.setAttribute("data-copy-style", nextStyle);
    });

    return clone.outerHTML.replace(/\sdata-copy-style="([^"]*)"/g, ' style="$1"');
}

function copyRichText(previewArea, format = previewArea.dataset.outputProfile) {
    const html = buildRichTextClipboardHtml(previewArea, format);
    const plain = previewArea.innerText;

    const onCopy = event => {
        event.preventDefault();
        event.clipboardData.setData("text/html", html);
        event.clipboardData.setData("text/plain", plain);
    };

    document.addEventListener("copy", onCopy);

    const range = document.createRange();
    range.selectNode(previewArea);

    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);

    try {
        const successful = document.execCommand("copy");
        selection.removeAllRanges();
        return successful;
    } catch (err) {
        selection.removeAllRanges();
        return false;
    } finally {
        document.removeEventListener("copy", onCopy);
    }
}
