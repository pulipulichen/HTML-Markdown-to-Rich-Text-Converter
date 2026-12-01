import { FONT_FACE, FONT_FAMILY, PADDING, connector, figureSize, parseSizeRatio, wrapText } from "./diagram-model.js";
import { getCardColors } from "./smartart-palettes.js";

export const DRAWIO_MAX_SIZE = 2_000_000;
const MODEL_TAGS = ["mxfile", "mxGraphModel"];
const EDGE_STYLES = new Set(["none", "classic", "classicThin", "block", "blockThin", "open", "openThin"]);
const SHAPES = new Map([["rectangle", "rect"], ["ellipse", "ellipse"], ["rhombus", "diamond"],
    ["diamond", "diamond"], ["triangle", "triangle"], ["text", "text"], ["line", "line"], ["group", "group"]]);
const STYLES = new Set(["shape", "rounded", "fillColor", "strokeColor", "strokeWidth", "fontColor", "fontSize", "fontStyle",
    "dashed", "endArrow", "startArrow", "html", "whiteSpace", "align", "verticalAlign", "opacity", "rotation",
    "edgeStyle", "exitX", "exitY", "entryX", "entryY", "noEdgeStyle", "curved", "orthogonalLoop", "jettySize", "labelBackgroundColor"]);
const geometry = cell => cell?.querySelector(":scope > mxGeometry");
const number = (element, attr, fallback = 0) => {
    const value = element?.getAttribute(attr);
    return value != null && value.trim() && Number.isFinite(Number(value)) && Math.abs(Number(value)) <= 1e7
        ? Number(value) : fallback;
};

function parseXml(source) {
    if (source.length > DRAWIO_MAX_SIZE || /<!\s*(?:doctype|entity)\b/i.test(source)) throw new Error("drawioInvalid");
    const doc = new DOMParser().parseFromString(source, "application/xml");
    if (doc.querySelector("parsererror") || !MODEL_TAGS.includes(doc.documentElement.localName)) {
        throw new Error("drawioInvalid");
    }
    return doc.documentElement;
}

async function inflateDiagram(data, limit) {
    if (!data || data.length > DRAWIO_MAX_SIZE || typeof DecompressionStream !== "function") throw new Error("drawioInvalid");
    try {
        const bytes = Uint8Array.from(atob(data.replace(/\s+/g, "")), char => char.charCodeAt(0));
        const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
        const reader = stream.getReader();
        const decoder = new TextDecoder();
        let decoded = "";
        let size = 0;
        while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            size += value.length;
            if (size > limit) {
                await reader.cancel();
                throw new Error("drawioInvalid");
            }
            decoded += decoder.decode(value, { stream: true });
        }
        return decodeURIComponent(decoded + decoder.decode());
    } catch {
        throw new Error("drawioInvalid");
    }
}

export async function readDrawio(source) {
    const root = parseXml(source.trim());
    if (root.localName === "mxGraphModel") return [{ model: root, name: "" }];
    const pages = Array.from(root.querySelectorAll(":scope > diagram"));
    if (!pages.length || pages.length > 32) throw new Error("drawioInvalid");
    const result = [];
    let remaining = DRAWIO_MAX_SIZE;
    for (const page of pages) {
        let model = page.querySelector(":scope > mxGraphModel");
        if (!model) {
            const text = page.textContent.trim();
            const xml = text.startsWith("<") ? text : await inflateDiagram(text, remaining);
            remaining -= xml.length;
            if (remaining < 0) throw new Error("drawioInvalid");
            model = parseXml(xml);
        }
        if (model.localName !== "mxGraphModel") throw new Error("drawioInvalid");
        result.push({ model, name: page.getAttribute("name") || "" });
    }
    return result;
}

function styleOf(cell) {
    const raw = (cell.getAttribute("style") || "").split(";").filter(Boolean);
    const styles = {};
    for (const part of raw) {
        const separator = part.indexOf("=");
        if (separator < 0) {
            if (SHAPES.has(part)) styles.shape = part;
            else styles.unsupported = true;
        } else {
            const key = part.slice(0, separator);
            if (STYLES.has(key)) styles[key] = part.slice(separator + 1);
            else styles.unsupported = true;
        }
    }
    return styles;
}

function readLabel(cell, warnings) {
    const raw = cell.getAttribute("value") ?? cell.parentElement.getAttribute("label") ?? "";
    if (!raw.includes("<")) return raw;
    warnings.add("drawioHtml");
    // Parsed strings are read as text and never inserted as markup or used to request a resource.
    const template = document.createElement("template");
    template.innerHTML = raw;
    template.content.querySelectorAll("script,style,iframe,object,embed").forEach(node => node.remove());
    template.content.querySelectorAll("br").forEach(node => node.replaceWith("\n"));
    template.content.querySelectorAll("div,p").forEach(node => node.after("\n"));
    return template.content.textContent.trim();
}

function hex(value, fallback) {
    if (value === "none") return undefined;
    if (/^#[\da-f]{3}$/i.test(value)) return Array.from(value.slice(1), char => char + char).join("");
    return /^#[\da-f]{6}$/i.test(value) ? value.slice(1) : fallback;
}

function endpoint(a, b, style, end) {
    const x = end ? style.entryX : style.exitX;
    const y = end ? style.entryY : style.exitY;
    if (x != null && y != null && [x, y].every(value => Number(value) >= 0 && Number(value) <= 1)) {
        return { x: a.x + Number(x) * a.width, y: a.y + Number(y) * a.height };
    }
    const center = { x: a.x + a.width / 2, y: a.y + a.height / 2 };
    const dx = b.x - center.x, dy = b.y - center.y;
    const ratio = Math.max(Math.abs(dx) / (a.width / 2), Math.abs(dy) / (a.height / 2));
    return ratio ? { x: center.x + dx / ratio, y: center.y + dy / ratio } : center;
}

const centerOf = box => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });

function labelPoint(points) {
    const lengths = points.slice(1).map((point, i) => Math.hypot(point.x - points[i].x, point.y - points[i].y));
    let remaining = lengths.reduce((sum, length) => sum + length, 0) / 2;
    for (const [i, length] of lengths.entries()) {
        if (length && remaining <= length) {
            const ratio = remaining / length, a = points[i], b = points[i + 1];
            return { x: a.x + (b.x - a.x) * ratio, y: a.y + (b.y - a.y) * ratio };
        }
        remaining -= length;
    }
    return points[0];
}

function layoutPage(context, { model, name }, options, aspectRatio, profile) {
    const warnings = new Set();
    const cells = new Map();
    const nodes = new Map();
    const edges = [];
    const labels = [];
    const root = model.querySelector(":scope > root");
    if (!root) throw new Error("drawioInvalid");
    for (const child of root.children) {
        const cell = child.localName === "mxCell" ? child : child.querySelector(":scope > mxCell");
        if (!cell) continue;
        const id = child.getAttribute("id") || cell.getAttribute("id");
        if (id && !cells.has(id)) cells.set(id, cell);
    }
    if (cells.size > 1600) throw new Error("drawioInvalid");
    const positions = new Map();
    function position(id, visited = new Set()) {
        if (positions.has(id)) return positions.get(id);
        if (visited.has(id) || visited.size > 48) throw new Error("drawioInvalid");
        const cell = cells.get(id);
        if (!cell) return { x: 0, y: 0, width: 0, height: 0 };
        visited.add(id);
        const parent = position(cell.getAttribute("parent"), visited);
        const g = geometry(cell);
        const relative = g?.getAttribute("relative") === "1";
        const offset = g?.querySelector(':scope > mxPoint[as="offset"]');
        const result = {
            x: parent.x + number(g, "x") * (relative ? parent.width : 1) + number(offset, "x"),
            y: parent.y + number(g, "y") * (relative ? parent.height : 1) + number(offset, "y"),
            width: number(g, "width"), height: number(g, "height")
        };
        positions.set(id, result);
        return result;
    }
    for (const [id, cell] of cells) {
        if (cell.getAttribute("vertex") !== "1") continue;
        const box = position(id);
        const style = styleOf(cell);
        const text = readLabel(cell, warnings);
        if (cells.get(cell.getAttribute("parent"))?.getAttribute("edge") === "1") {
            if (text) labels.push({ edge: cell.getAttribute("parent"), text, style });
            continue;
        }
        const shape = SHAPES.get(style.shape || "rectangle");
        if (!shape || style.unsupported || style.html && rawFormatting(style)) warnings.add("drawioStyle");
        if (shape === "group") continue;
        if (box.width <= 0 || box.height <= 0 && shape !== "line") {
            warnings.add("drawioStyle");
            continue;
        }
        const kind = shape === "rect" && style.rounded === "1" ? "roundRect" : shape || "rect";
        nodes.set(id, { id, kind, box, style, text, cell });
    }
    function groupPath(cell) {
        const groups = [];
        let id = cell.getAttribute("parent");
        while (cells.has(id)) {
            const parent = cells.get(id);
            if (styleOf(parent).shape === "group") groups.unshift(id);
            id = parent.getAttribute("parent");
        }
        return groups;
    }
    const edgePaths = new Map();
    for (const [id, cell] of cells) {
        if (cell.getAttribute("edge") !== "1") continue;
        const style = styleOf(cell), g = geometry(cell);
        if (style.unsupported || style.curved === "1" || [style.endArrow, style.startArrow].some(arrow => arrow && !EDGE_STYLES.has(arrow))) warnings.add("drawioStyle");
        const parent = position(cell.getAttribute("parent"));
        const point = element => ({ x: parent.x + number(element, "x"), y: parent.y + number(element, "y") });
        const sourceId = cell.getAttribute("source"), targetId = cell.getAttribute("target");
        const source = nodes.get(sourceId)?.box, target = nodes.get(targetId)?.box;
        const sourcePoint = g?.querySelector(':scope > mxPoint[as="sourcePoint"]');
        const targetPoint = g?.querySelector(':scope > mxPoint[as="targetPoint"]');
        const waypoints = Array.from(g?.querySelectorAll(':scope > Array[as="points"] > mxPoint') || [], point);
        if ((!source && !sourcePoint) || (!target && !targetPoint)) {
            warnings.add("drawioEdge");
            continue;
        }
        if (sourceId && sourceId === targetId && source && !waypoints.length) {
            const outside = source.width / 4;
            waypoints.push({ x: source.x + source.width + outside, y: source.y + source.height / 2 },
                { x: source.x + source.width + outside, y: source.y - outside },
                { x: source.x + source.width / 2, y: source.y - outside });
        }
        const start = source ? endpoint(source, waypoints[0] || (target ? centerOf(target) : point(targetPoint)), style, false) : point(sourcePoint);
        const end = target ? endpoint(target, waypoints.at(-1) || (source ? centerOf(source) : point(sourcePoint)), style, true) : point(targetPoint);
        if (!waypoints.length && ["orthogonalEdgeStyle", "elbowEdgeStyle"].includes(style.edgeStyle) && start.x !== end.x && start.y !== end.y) {
            const middleX = (start.x + end.x) / 2;
            waypoints.push({ x: middleX, y: start.y }, { x: middleX, y: end.y });
        }
        const points = [start, ...waypoints, end];
        edgePaths.set(id, points);
        const text = readLabel(cell, warnings);
        if (text) labels.push({ edge: id, text, style });
        const unique = points.filter((point, i) => !i || point.x !== points[i - 1].x || point.y !== points[i - 1].y);
        edges.push({ points: unique, style, sourceId, targetId, groups: groupPath(cell) });
    }
    if (!nodes.size && !edges.some(edge => edge.points.length > 1)) throw new Error("drawioEmpty");
    const data = [...nodes.values()].flatMap(({ box }) => [box, { x: box.x + box.width, y: box.y + box.height }]);
    for (const edge of edges) data.push(...edge.points);
    const x = Math.min(...data.map(point => point.x)), y = Math.min(...data.map(point => point.y));
    const width = Math.max(...data.map(point => point.x)) - x;
    const height = Math.max(...data.map(point => point.y)) - y;
    const size = figureSize(aspectRatio);
    const ratio = axis => parseSizeRatio(options.layout?.[axis] ?? options[axis], parseSizeRatio(profile[axis === "width" ? "figureWidth" : "figureHeight"], 1));
    const targetWidth = (size.width - PADDING * 2) * ratio("width"), targetHeight = (size.height - PADDING * 2) * ratio("height");
    const scale = Math.min(targetWidth / Math.max(1, width), targetHeight / Math.max(1, height));
    const left = (size.width - width * scale) / 2, top = (size.height - height * scale) / 2;
    const map = point => ({ x: left + (point.x - x) * scale, y: top + (point.y - y) * scale });
    const palette = options.color && options.color !== "original" ? options.color : undefined;
    function color(style, i, kind) {
        const override = palette ? getCardColors(palette, i, nodes.size || 1) : null;
        return {
            fill: kind === "text" || kind === "line" ? undefined : override?.fill ?? hex(style.fillColor, "ffffff"),
            stroke: kind === "text" ? undefined : override?.stroke ?? hex(style.strokeColor, "202124"),
            textColor: override?.textColor ?? hex(style.fontColor, "202124") ?? "202124"
        };
    }
    const site = (point, id) => {
        const box = nodes.get(id)?.box;
        if (!box) return undefined;
        const distances = [Math.abs(point.y - box.y), Math.abs(point.x - box.x),
            Math.abs(point.y - box.y - box.height), Math.abs(point.x - box.x - box.width)];
        return distances.indexOf(Math.min(...distances));
    };
    const shapes = edges.flatMap(({ points, style, sourceId, targetId, groups }, i) => {
        const stroke = color(style, i, "line").stroke;
        return points.slice(1).flatMap((point, j) => {
            if (!stroke || point.x === points[j].x && point.y === points[j].y) return [];
            const a = map(points[j]), b = map(point);
            return [{ ...connector(a.x, a.y, b.x, b.y, j === points.length - 2 && style.endArrow !== "none"),
                startArrow: j === 0 && Boolean(style.startArrow) && style.startArrow !== "none",
                sourceId: j === 0 && sourceId, targetId: j === points.length - 2 && targetId,
                sourceSite: site(points[j], sourceId), targetSite: site(point, targetId), groupPath: groups,
                stroke, strokeWidth: Math.max(.1, (Number(style.strokeWidth) || 1) * scale),
                dashed: style.dashed === "1" }];
        });
    });
    function textShape(text, box, style, textColor) {
        let fontSize = Math.max(1, Math.min(box.height / 1.25, (Number(style.fontSize) || 12) * scale));
        const bold = Boolean(Number(style.fontStyle) & 1);
        const padding = Math.min(4, box.width / 10);
        let lines;
        do {
            context.font = `${bold ? "bold " : ""}${fontSize}px ${FONT_FAMILY}`;
            lines = wrapText(context, text, box.width - padding * 2);
            if (lines.length * fontSize * 1.25 <= box.height || fontSize < .5) break;
            fontSize *= .85;
        } while (true);
        return { ...box, kind: "text", lines, fontSize, bold, textPadding: padding, textColor };
    }
    Array.from(nodes.values()).forEach(({ id, kind, box, style, text, cell }, i) => {
        const origin = map(box);
        const bounds = { ...origin, width: box.width * scale, height: box.height * scale };
        const colors = color(style, i, kind);
        if (kind === "line") {
            if (colors.stroke) shapes.push({ ...connector(bounds.x, bounds.y, bounds.x + bounds.width, bounds.y + bounds.height, style.endArrow && style.endArrow !== "none"), stroke: colors.stroke });
            return;
        }
        const rotate = Number(style.rotation) || 0;
        const groups = groupPath(cell);
        if (kind !== "text") shapes.push({ kind, ...bounds, ...colors, rotate, nodeId: id, groupPath: groups,
            opacity: style.opacity == null ? undefined : Math.max(0, Math.min(1, Number(style.opacity) / 100 || 0)),
            strokeWidth: Math.max(.1, (Number(style.strokeWidth) || 1) * scale), dashed: style.dashed === "1" });
        if (text) shapes.push({ ...textShape(text, bounds, style, colors.textColor), rotate, groupPath: groups, nodeId: kind === "text" ? id : undefined });
    });
    for (const { edge, text, style } of labels) {
        const points = edgePaths.get(edge);
        if (!points) continue;
        const point = map(labelPoint(points));
        const boxWidth = Math.min(size.width - 2 * PADDING, 120 * Math.max(.6, scale));
        const boxHeight = 22 * Math.max(.6, Math.min(1.5, scale));
        const box = { x: Math.max(PADDING, Math.min(size.width - PADDING - boxWidth, point.x - boxWidth / 2)),
            y: Math.max(PADDING, Math.min(size.height - PADDING - boxHeight, point.y - boxHeight / 2)),
            width: boxWidth, height: boxHeight };
        shapes.push({ kind: "rect", ...box, fill: hex(style.labelBackgroundColor, "ffffff"), opacity: .9 });
        shapes.push(textShape(text, box, style, color(style, 0, "text").textColor));
    }
    if (!shapes.length) throw new Error("drawioEmpty");
    return { ...size, aspectRatio, fontFace: FONT_FACE, title: name,
        labels: [name, ...Array.from(nodes.values(), node => node.text)].filter(Boolean), shapes, warnings: Array.from(warnings) };
}

function rawFormatting(style) {
    return style.align && style.align !== "center" || style.verticalAlign && style.verticalAlign !== "middle";
}

export async function layoutDrawio(context, source, options, aspectRatio, profile) {
    const pages = await readDrawio(source);
    return pages.map(page => layoutPage(context, page, options, aspectRatio, profile));
}
