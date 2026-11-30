const SMART_ART_LAYOUT = /^ {0,3}:{3,4}[ \t]+layout(?:[ \t]*[:=][ \t]*|[ \t]+)([^\n]+)(?:\n|$)/i;
const SMART_ART_OPEN = /^ {0,3}(:{3,4}[ \t]+|`{3,}[ \t]*|~{3,}[ \t]*)smartart(?::([a-z]+))?(?=[ \t\n]|$)[ \t]*([^\n]*)(?:\n|$)/i;

function readSmartArtList(source, fence) {
    let length = 0;
    let hasItems = false;
    let closingLength = 0;
    const fenceEnd = fence && new RegExp(`^ {0,3}${fence[0]}{${fence.length},}[ \\t]*$`);

    for (const match of source.matchAll(/[^\n]*(?:\n|$)/g)) {
        const rawLine = match[0];
        const line = rawLine.replace(/\n$/, "");
        const isClose = fenceEnd
            ? fenceEnd.test(line)
            : /^ {0,3}:{3,4}[ \t]*$/.test(line)
                || /^ {0,3}`{3,}[ \t]*$/.test(line) && !source.slice(length + rawLine.length).trim();
        if (isClose) {
            closingLength = rawLine.length;
            break;
        }
        if (LIST_ITEM_LINE_RE.test(line)) {
            hasItems = true;
        } else if (line.trim() && !(hasItems && /^(?: {2,}|\t)/.test(line))) {
            break;
        }
        length += rawLine.length;
    }

    if (!hasItems || (fence && !closingLength)) {
        return;
    }

    const body = normalizeListIndentationInText(source.slice(0, length));
    const tokens = marked.lexer(body);
    if (!tokens.every(token => token.type === "list" || token.type === "space")) {
        return;
    }
    return { length: length + closingLength, tokens };
}

function parseSmartArtOptions(text) {
    try {
        const options = JSON.parse(text || "{}");
        return options && typeof options === "object" && !Array.isArray(options) ? options : {};
    } catch {
        return {};
    }
}

function tokenizeSmartArt(source) {
    const layout = source.match(SMART_ART_LAYOUT);
    const directive = layout
        ? source.slice(layout[0].length).replace(/^(?:[ \t]*\n)*/, "")
        : source;
    const open = directive.match(SMART_ART_OPEN);
    if (!open) {
        return;
    }

    const fence = open[1].match(/^[`~]+/)?.[0];
    const list = readSmartArtList(directive.slice(open[0].length), fence);
    if (!list) {
        return;
    }

    const length = source.length - directive.length + open[0].length + list.length;
    return {
        type: "smartArt",
        raw: source.slice(0, length),
        tokens: list.tokens,
        config: {
            layout: layout?.[1].trim(),
            variant: open[2]?.toLowerCase(),
            options: parseSmartArtOptions(open[3].trim())
        }
    };
}

const previewMarkdownParser = new marked.Marked({
    extensions: [{
        name: "smartArt",
        level: "block",
        start(source) {
            const match = /(?:^|\n) {0,3}:{3,4}[ \t]+(?:layout|smartart)(?=[ \t:\n]|$)/i.exec(source);
            return match && match.index + (match[0].startsWith("\n") ? 1 : 0);
        },
        tokenizer: tokenizeSmartArt,
        renderer({ tokens, config }) {
            const attributes = escapeHtml(JSON.stringify(config));
            return `<figure data-smartart="${attributes}"><div class="smartart-source">${marked.parser(tokens)}</div></figure>\n`;
        }
    }]
});
