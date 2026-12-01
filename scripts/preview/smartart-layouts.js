import { FONT_FAMILY, connector, wrapText } from "./diagram-model.js";
import { getCardColors } from "./smartart-palettes.js";

function label({ context, maxFont: configuredFont }, text, box, style = {}) {
    const { bold = false, textColor = "1f2937", maxFont = 17 } = style;
    const textPadding = Math.min(5, box.width / 10, box.height / 10);
    const maxWidth = box.width - textPadding * 2;
    let fontSize = Math.min(configuredFont ?? maxFont, maxWidth, box.height / 1.25);
    let lines;
    while (true) {
        context.font = `${bold ? "bold " : ""}${fontSize}px ${FONT_FAMILY}`;
        lines = wrapText(context, text, maxWidth);
        if (lines.length * fontSize * 1.25 <= box.height || fontSize < 0.5) break;
        fontSize *= 0.85;
    }
    return { kind: "text", ...box, lines, fontSize, textPadding, bold, textColor };
}

function itemTitle(item) {
    return [item.number && item.number + ".", item.text].filter(Boolean).join(" ");
}

function childText(items, depth = 0) {
    return items.flatMap(item => [
        "  ".repeat(depth) + (item.number ? "" : "• ") + itemTitle(item),
        ...childText(item.children, depth + 1)
    ]);
}

function card(env, item, box, index, kind = "roundRect", palette) {
    const { fill, stroke, textColor } = getCardColors(
        palette ?? env.color, index, env.colorCount ?? env.items.length, false, palette == null ? env.progression : "uniform"
    );
    const background = { kind, ...box, fill, stroke };
    const body = childText(item.children).join("\n");
    const inset = kind === "chevron" ? box.width * 0.26 : 0;
    const content = { ...box, x: box.x + inset, width: box.width - inset * 1.75 };
    if (!body) return [background, label(env, itemTitle(item), content, { textColor, bold: true })];
    const titleHeight = content.height * 0.4;
    return [
        background,
        label(env, itemTitle(item), { ...content, height: titleHeight }, { textColor, bold: true }),
        label(env, body, { ...content, y: content.y + titleHeight, height: content.height - titleHeight }, { textColor, maxFont: 13 })
    ];
}

function partition(length, count) {
    return Math.min(10, length / (count * 8));
}

function grid(env, columns, rows) {
    const { box, items } = env;
    const gapX = partition(box.width, columns);
    const gapY = partition(box.height, rows);
    const width = (box.width - gapX * (columns - 1)) / columns;
    const height = (box.height - gapY * (rows - 1)) / rows;
    return items.map((item, i) => ({
        x: box.x + (i % columns) * (width + gapX),
        y: box.y + Math.floor(i / columns) * (height + gapY),
        width,
        height
    }));
}

function axisLink(a, b, vertical, arrow = true) {
    return vertical
        ? connector(a.x + a.width / 2, a.y + a.height, b.x + b.width / 2, b.y, arrow)
        : connector(a.x + a.width, a.y + a.height / 2, b.x, b.y + b.height / 2, arrow);
}

function process(env) {
    const vertical = env.direction === "vertical";
    const count = env.items.length;
    const boxes = grid(env, vertical ? 1 : count, vertical ? count : 1);
    const shapes = env.items.flatMap((item, i) => card(env, item, boxes[i], i, vertical ? "roundRect" : "chevron"));
    if (vertical) return [...boxes.slice(1).map((box, i) => axisLink(boxes[i], box, true)), ...shapes];
    return shapes;
}

const positiveInt = value => Number.isInteger(value) && value > 0 && value <= 12 ? value : undefined;

function matrix(env) {
    const { options, items } = env;
    const requestedColumns = positiveInt(options.columns);
    const requestedRows = positiveInt(options.rows);
    const automatic = options.auto === true;
    const columns = requestedColumns ?? (requestedRows ? Math.ceil(items.length / requestedRows) : automatic ? Math.ceil(Math.sqrt(items.length)) : 2);
    const rows = requestedRows ?? (requestedColumns || automatic ? Math.ceil(items.length / columns) : 2);
    if (items.length > rows * columns) throw new Error("matrixCapacity");
    const boxes = grid(env, columns, rows);
    return items.flatMap((item, i) => card(env, item, boxes[i], i, "rect"));
}

function comparison(env) {
    const boxes = grid(env, env.items.length, 1);
    return env.items.flatMap((item, i) => card(env, item, boxes[i], i, "rect", env.options.colors?.[i]));
}

function timeline(env) {
    const { items, box, color, progression } = env;
    const { x, y, width, height } = box;
    const vertical = env.direction === "vertical";
    const step = (vertical ? height : width) / items.length;
    const axisX = x + width / 2;
    const axisY = y + height / 2;
    const axis = vertical ? connector(axisX, y, axisX, y + height, false) : connector(x, axisY, x + width, axisY, false);
    const radius = Math.min(4, step / 5, width / 10, height / 10);
    return [axis, ...items.flatMap((item, i) => {
        const cx = vertical ? axisX : x + (i + .5) * step;
        const cy = vertical ? y + (i + .5) * step : axisY;
        const before = i % 2 === 0;
        const offset = radius * 2;
        const textBox = vertical
            ? { x: before ? x : cx + offset, y: y + i * step, width: width / 2 - offset, height: step }
            : { x: x + i * step, y: before ? y : cy + offset, width: step, height: height / 2 - offset };
        const text = [itemTitle(item), ...childText(item.children)].join("\n");
        return [
            { kind: "ellipse", x: cx - radius, y: cy - radius, width: radius * 2, height: radius * 2, fill: getCardColors(color, i, items.length, false, progression).fill },
            label(env, text, textBox, { bold: true })
        ];
    })];
}

function stacked(env, descending) {
    const { items, box, color, options, progression } = env;
    const step = box.height / items.length;
    const minimum = descending ? 0.35 : 0;
    const shapeWidth = box.width * (descending ? .85 : .64);
    const center = box.x + box.width / 2;
    const widthAt = index => shapeWidth * (minimum + (1 - minimum) * index / items.length);
    return items.flatMap((item, i) => {
        const level = descending ? items.length - i : i;
        const top = widthAt(level);
        const bottom = widthAt(level + (descending ? -1 : 1));
        const width = Math.max(top, bottom);
        const x = center - width / 2;
        const y = box.y + step * i;
        const { stroke, fill, textColor } = getCardColors(color, i, items.length, false, progression);
        const points = [
            [(width - top) / 2, 0], [(width + top) / 2, 0],
            [(width + bottom) / 2, step], [(width - bottom) / 2, step]
        ];
        const quantity = descending && Array.isArray(options.quantities) ? options.quantities[i] : undefined;
        const text = [itemTitle(item) + (quantity != null ? " (" + String(quantity) + ")" : ""), ...childText(item.children)].join("\n");
        const labelWidth = Math.min(top, bottom) * .95;
        const useOutside = !descending && labelWidth < 35;
        const textBox = useOutside
            ? { x: center + width / 2 + 3, y, width: Math.max(.1, box.x + box.width - (center + width / 2 + 3)), height: step }
            : { x: center - labelWidth / 2, y, width: labelWidth, height: step };
        return [
            { kind: "polygon", x, y, width, height: step, points, fill, stroke },
            label(env, text, textBox, { bold: true, textColor: useOutside ? "1f2937" : textColor })
        ];
    });
}

function centeredBox(x, y, width, height) {
    return { x: x - width / 2, y: y - height / 2, width, height };
}

function circleBoxes(box, count, clockwise) {
    const width = box.width * Math.min(.30, 1.65 / count);
    const height = box.height * Math.min(.24, 1.6 / count);
    return Array.from({ length: count }, (_, i) => {
        const angle = -Math.PI / 2 + (clockwise ? 1 : -1) * 2 * Math.PI * i / count;
        const x = box.x + box.width / 2 + Math.cos(angle) * (box.width - width) / 2;
        const y = box.y + box.height / 2 + Math.sin(angle) * (box.height - height) / 2;
        return centeredBox(x, y, width, height);
    });
}

function rimLink(a, b, arrow) {
    const ax = a.x + a.width / 2, ay = a.y + a.height / 2;
    const bx = b.x + b.width / 2, by = b.y + b.height / 2;
    const dx = bx - ax, dy = by - ay;
    const start = 1 / Math.max(2 * Math.abs(dx) / a.width, 2 * Math.abs(dy) / a.height);
    const end = 1 / Math.max(2 * Math.abs(dx) / b.width, 2 * Math.abs(dy) / b.height);
    return connector(ax + dx * start, ay + dy * start, bx - dx * end, by - dy * end, arrow);
}

function cycle(env) {
    const { items, box, options } = env;
    if (items.length < 3 || items.length > 12) throw new Error("cycleCount");
    const boxes = circleBoxes(box, items.length, options.clockwise !== false && env.direction !== "counterclockwise");
    const shapes = boxes.map((from, i) => rimLink(from, boxes[(i + 1) % boxes.length], true));
    shapes.push(...items.flatMap((item, i) => card(env, item, boxes[i], i)));
    if (typeof options.center === "string") {
        shapes.push(label(env, options.center, centeredBox(box.x + box.width / 2, box.y + box.height / 2, box.width * .3, box.height * .18), { bold: true }));
    }
    return shapes;
}

function radial(env) {
    const [root, ...siblings] = env.items;
    const items = [...root.children, ...siblings];
    if (!items.length || items.length > 12) throw new Error("radialCount");
    const { box } = env;
    const nodeEnv = { ...env, items: [root, ...items] };
    const boxes = circleBoxes(box, items.length, true);
    const center = centeredBox(box.x + box.width / 2, box.y + box.height / 2, box.width * .23, box.height * .23);
    return [
        ...boxes.map(target => rimLink(center, target, false)),
        ...card(nodeEnv, { ...root, children: [] }, center, 0),
        ...items.flatMap((item, i) => card(nodeEnv, item, boxes[i], i + 1))
    ];
}

function hierarchy(env) {
    const { box, items } = env;
    const horizontal = ["horizontal", "lr"].includes(env.direction);
    const entries = [];
    let leaf = 0;
    let depth = 0;
    function visit(item, level, parent) {
        const node = { item, level, parent };
        entries.push(node);
        depth = Math.max(depth, level);
        const children = item.children.map(child => visit(child, level + 1, node));
        node.position = children.length ? (children[0].position + children.at(-1).position) / 2 : leaf++;
        return node;
    }
    items.forEach(item => visit(item, 0));
    if (depth > 8 || leaf > 16) throw new Error("hierarchyCount");
    const width = box.width / (horizontal ? depth + 1 : leaf);
    const height = box.height / (horizontal ? leaf : depth + 1);
    for (const entry of entries) {
        const col = horizontal ? entry.level : entry.position;
        const row = horizontal ? entry.position : entry.level;
        entry.box = { x: box.x + (col + .1) * width, y: box.y + (row + .16) * height, width: width * .8, height: height * .68 };
    }
    const lines = entries.filter(node => node.parent).flatMap(node => {
        const line = axisLink(node.parent.box, node.box, !horizontal, false);
        const mx = (line.x1 + line.x2) / 2, my = (line.y1 + line.y2) / 2;
        return horizontal
            ? [connector(line.x1, line.y1, mx, line.y1, false), connector(mx, line.y1, mx, line.y2, false), connector(mx, line.y2, line.x2, line.y2, false)]
            : [connector(line.x1, line.y1, line.x1, my, false), connector(line.x1, my, line.x2, my, false), connector(line.x2, my, line.x2, line.y2, false)];
    });
    const nodeEnv = { ...env, colorCount: depth + 1 };
    return [...lines, ...entries.flatMap(({ item, box: nodeBox, level }) => card(nodeEnv, { ...item, children: [] }, nodeBox, level))];
}

function venn(env) {
    const { items, box, options, color } = env;
    if (items.length !== 2) throw new Error("vennCount");
    const diameter = Math.min(box.width / 1.54, box.height * .96);
    const y = box.y + (box.height - diameter) / 2;
    const center = box.x + box.width / 2;
    const left = center - diameter * .77;
    const right = center - diameter * .23;
    const circles = [left, right].map((x, i) => ({
        kind: "ellipse", x, y, width: diameter, height: diameter,
        fill: getCardColors(options.colors?.[i] ?? (i ? "red" : color), 1, 4).stroke, opacity: .45
    }));
    const inset = diameter * .14;
    const textY = y + diameter * .28;
    const height = diameter * .44;
    const width = diameter * .37;
    return [
        ...circles,
        ...items.map((item, i) => label(env, [itemTitle(item), ...childText(item.children)].join("\n"), {
            x: i ? right + diameter - inset - width : left + inset, y: textY, width, height
        }, { bold: true })),
        label(env, typeof options.intersection === "string" ? options.intersection : "", {
            x: center - diameter * .21, y: textY, width: diameter * .42, height
        }, { bold: true })
    ];
}

export const SMARTART_LAYOUTS = Object.freeze({
    process, matrix, comparison, timeline,
    pyramid: env => stacked(env, false),
    funnel: env => stacked(env, true),
    cycle, radial, hierarchy, venn
});
