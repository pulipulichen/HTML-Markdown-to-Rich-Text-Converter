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

// Parse a data-only object literal. No evaluation, identifiers as values,
// property access, expressions or executable functions are permitted.
function parseSmartArtOptions(text) {
    const source = text || "{}";
    let offset = 0;
    function token(pattern) {
        while (/\s/.test(source[offset] || "")) offset++;
        const match = pattern.exec(source.slice(offset));
        if (!match) throw new SyntaxError("Invalid SmartArt settings");
        offset += match[0].length;
        return match[0];
    }
    function peek() {
        while (/\s/.test(source[offset] || "")) offset++;
        return source[offset];
    }
    function readString() {
        const quote = token(/^["']/);
        let result = "";
        while (offset < source.length) {
            const ch = source[offset++];
            if (ch === quote) return result;
            if (ch === "\\") {
                const escape = source[offset++];
                if (escape === "u") {
                    const hex = source.slice(offset, offset + 4);
                    if (!/^[0-9a-f]{4}$/i.test(hex)) throw new SyntaxError("Invalid escape");
                    result += String.fromCharCode(parseInt(hex, 16));
                    offset += 4;
                } else {
                    const escapes = { n: "\n", r: "\r", t: "\t", b: "\b", f: "\f", "\\": "\\", "/": "/", "'": "'", '"': '"' };
                    if (!Object.hasOwn(escapes, escape)) throw new SyntaxError("Invalid escape");
                    result += escapes[escape];
                }
            } else {
                if (ch.charCodeAt(0) < 32) throw new SyntaxError("Invalid string");
                result += ch;
            }
        }
        throw new SyntaxError("Unclosed string");
    }
    function value(depth = 0) {
        if (depth > 32) throw new SyntaxError("Too deeply nested");
        const ch = peek();
        if (ch === '"' || ch === "'") return readString();
        if (ch === "{" || ch === "[") {
            const array = ch === "[";
            const close = array ? "]" : "}";
            const result = array ? [] : Object.create(null);
            offset++;
            while (peek() !== close) {
                if (array) result.push(value(depth + 1));
                else {
                    const key = ['"', "'"].includes(peek()) ? readString() : token(/^[A-Za-z_$][\w$-]*/);
                    token(/^:/);
                    const item = value(depth + 1);
                    if (!["__proto__", "constructor", "prototype"].includes(key)) result[key] = item;
                }
                if (peek() === close) break;
                token(/^,/);
            }
            offset++;
            return result;
        }
        const literal = token(/^(?:true|false|null|[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)/);
        if (literal === "true") return true;
        if (literal === "false") return false;
        if (literal === "null") return null;
        const number = Number(literal);
        return Number.isFinite(number) ? number : null;
    }
    try {
        const options = value();
        if (peek() !== undefined || !options || typeof options !== "object" || Array.isArray(options)) return {};
        return options;
    } catch {
        return {};
    }
}

function tokenizeDiagram(source) {
    const directive=/^ {0,3}:{3,4}[ \t]+(mermaid|drawio)(?:[ \t]+([^\n]*))?\n/i.exec(source);
    const rest=directive?source.slice(directive[0].length):source;
    const fence=/^ {0,3}([`~]{3,})[ \t]*(mermaid|drawio)[ \t]*\n/i.exec(rest);
    if(!fence || directive && directive[1].toLowerCase() !== fence[2].toLowerCase() || !/^([`~])\1+$/.test(fence[1]))return;
    const tail=rest.slice(fence[0].length);
    const close=new RegExp("^ {0,3}"+fence[1][0]+"{"+fence[1].length+",}[ \\t]*(?:\\n|$)","m").exec(tail);
    if(!close)return;
    let length=(directive?.[0].length||0)+fence[0].length+close.index+close[0].length;
    if(directive)length+=(/^ {0,3}:{3,4}[ \t]*(?:\n|$)/.exec(source.slice(length))?.[0].length||0);
    return {type:"smartArt",raw:source.slice(0,length),tokens:[],config:{type:fence[2].toLowerCase(),source:tail.slice(0,close.index),options:parseSmartArtOptions(directive?.[2])}};
}
function tokenizeSmartArt(source) {
    const diagram = tokenizeDiagram(source);
    if (diagram) return diagram;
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
            const match = /(?:^|\n) {0,3}:{3,4}[ \t]+(?:layout|smartart|mermaid|drawio)(?=[ \t:\n]|$)/i.exec(source);
            return match && match.index + (match[0].startsWith("\n") ? 1 : 0);
        },
        tokenizer: tokenizeSmartArt,
        renderer({ tokens, config }) {
            const attributes = escapeHtml(JSON.stringify(config));
            return `<figure data-smartart="${attributes}"><div class="smartart-source">${config.type ? escapeHtml(config.source) : marked.parser(tokens)}</div></figure>\n`;
        }
    }]
});
