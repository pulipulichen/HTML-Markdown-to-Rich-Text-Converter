const FONT_FACE = "Noto Sans TC";
const FONT_FAMILY = '"Noto Sans TC", "Noto Sans CJK TC", "Microsoft JhengHei", sans-serif';
const FIGURE_WIDTH = 540;
const PADDING = 14;
const ROW_GAP = 36;
const COLUMN_GAP = 12;
import { getCardColors } from "./smartart-palettes.js";
const wordSegmenter = Intl.Segmenter && new Intl.Segmenter("zh-TW", { granularity: "word" });
const characterSegmenter = Intl.Segmenter && new Intl.Segmenter("zh-TW");

function getLabel(element) {
    const copy = element.cloneNode(true);
    copy.querySelectorAll("img").forEach(image => image.replaceWith(image.alt));
    copy.querySelectorAll("br").forEach(lineBreak => lineBreak.replaceWith("\n"));
    copy.querySelectorAll("p, li").forEach(block => block.after("\n"));
    return copy.textContent.trim().replace(/\n+\s*\n/g, "\n");
}

function wrapText(context, text, maxWidth) {
    return text.split("\n").flatMap(paragraph => {
        const lines = [];
        let line = "";
        const words = wordSegmenter
            ? Array.from(wordSegmenter.segment(paragraph), part => part.segment)
            : paragraph.split(/(\s+)/);
        for (const word of words) {
            const parts = context.measureText(word).width <= maxWidth ? [word]
                : characterSegmenter ? Array.from(characterSegmenter.segment(word), part => part.segment)
                    : Array.from(word);
            for (const segment of parts) {
                if (line && context.measureText(line + segment).width > maxWidth) {
                    lines.push(line.trimEnd());
                    line = "";
                }
                line += line ? segment : segment.trimStart();
            }
        }
        return [...lines, line.trimEnd()];
    });
}

export function layoutFigure(context, source, { layout, variant, options = {} }) {
    options = options && typeof options === 'object' ? options : {};
    const heading = source.querySelector("h1, h2, h3, h4, h5, h6");
    const title = heading ? getLabel(heading) : "";
    const items = Array.from(source.querySelectorAll(":scope > ol, :scope > ul"))
        .flatMap(list => Array.from(list.children, (item, index) => ({
            text: getLabel(item),
            number: list.tagName === "OL" ? String(list.start + index) : ""
        })));
    if (!items.length) {
        return;
    }

    const isAgenda = layout === "目錄";
    const isColumn = ["column", "columns", "col"].includes(variant);
    const direction = typeof options.layout === "string" ? options.layout : options.layout?.direction;
    const stagger = !isColumn && direction !== "82" && items.length > 1;
    const availableWidth = FIGURE_WIDTH - PADDING * 2;
    const requestedWidth = options.layout?.width ?? options.width;
    const ratio = typeof requestedWidth === "number" && requestedWidth > 0 && requestedWidth <= 1 ? requestedWidth : 1;
    // A small physical floor keeps native shapes and text measurable.
    const width = Math.max(24, availableWidth * ratio);
    const origin = (FIGURE_WIDTH - width) / 2;
    const gap = Math.min(COLUMN_GAP, width / 12);
    const columnCount = isColumn ? Math.min(items.length, 4) : 1;
    const cardWidth = isColumn
        ? (width - gap * (columnCount - 1)) / columnCount
        : width * (stagger ? 0.9 : 1);
    const fontSize = Math.min(isColumn ? 24 : 34, cardWidth / (isColumn ? 5 : 4));
    const textPadding = Math.min(14, cardWidth / 12);
    const highlight = options.highlight ?? (isAgenda ? 1 : 0);
    const shapes = [];
    let y = PADDING;

    if (title) {
        const titleSize = Math.min(36, width / 4);
        context.font = `bold ${titleSize}px ${FONT_FAMILY}`;
        const lines = wrapText(context, title, width - Math.min(16, width / 4));
        const height = lines.length * titleSize * 1.25 + 12;
        shapes.push({
            x: origin, y, width, height, lines, fontSize: titleSize, bold: true, textPadding,
            textColor: isAgenda ? "783f04" : "1f2937"
        });
        y += height + 20;
    }

    context.font = `${fontSize}px ${FONT_FAMILY}`;
    for (let start = 0; start < items.length; start += columnCount) {
        const row = items.slice(start, start + columnCount).map((item, offset) => {
            const index = start + offset;
            const badgeWidth = item.number && !isColumn ? Math.min(80, cardWidth * 0.24) : 0;
            const badgeHeight = item.number && isColumn ? Math.min(45, fontSize * 2) : 0;
            const lines = wrapText(context, item.text, cardWidth - badgeWidth - textPadding * 2);
            return { ...item, index, badgeWidth, badgeHeight, lines };
        });
        const height = Math.max(isColumn ? 112 : 82, ...row.map(card => card.lines.length * fontSize * 1.25 + card.badgeHeight + 24));

        row.forEach((card, offset) => {
            const { index, badgeWidth, badgeHeight } = card;
            const { stroke, fill, textColor, badgeFill, badgeColor } = getCardColors(
                options.color, index, items.length, index + 1 === highlight
            );
            const progress = (direction === "91" ? items.length - index - 1 : index) / Math.max(1, items.length - 1);
            const x = origin + (stagger ? progress * (width - cardWidth) : offset * (cardWidth + gap));
            shapes.push({
                x, y, width: cardWidth, height, fill, stroke, shadow: true,
                lines: card.lines, textColor, fontSize, textPadding, insetLeft: badgeWidth, insetTop: badgeHeight
            });
            if (card.number) {
                shapes.push({
                    x, y, width: badgeWidth || cardWidth, height: badgeHeight || height,
                    fill: badgeFill, lines: [card.number], textColor: badgeColor, textPadding: 0,
                    fontSize: Math.min(fontSize, (badgeWidth || cardWidth) / Math.max(2, card.number.length))
                });
            }
        });
        y += height + (isColumn ? COLUMN_GAP : ROW_GAP);
    }

    const height = y - (isColumn ? COLUMN_GAP : ROW_GAP) + PADDING;
    return { width: FIGURE_WIDTH, height, fontFace: FONT_FACE, title, labels: items.map(item => item.text), shapes };
}

function drawFigure(canvas, context, figure) {
    const scale = Math.min(2, 4096 / Math.max(figure.width, figure.height));
    canvas.width = Math.ceil(figure.width * scale);
    canvas.height = Math.ceil(figure.height * scale);
    context.scale(scale, scale);
    context.textAlign = "center";
    context.textBaseline = "middle";

    for (const shape of figure.shapes) {
        const { x, y, width, height, fill, stroke, shadow, lines, fontSize, bold, textColor, insetLeft = 0, insetTop = 0 } = shape;
        if (fill) {
            if (shadow) {
                context.shadowColor = "rgba(15, 23, 42, 0.32)";
                context.shadowBlur = 3 * scale;
                context.shadowOffsetY = 2 * scale;
            }
            context.fillStyle = `#${fill}`;
            context.fillRect(x, y, width, height);
            context.shadowColor = "transparent";
        }
        if (stroke) {
            context.strokeStyle = `#${stroke}`;
            context.lineWidth = 2;
            context.strokeRect(x + 1, y + 1, width - 2, height - 2);
        }
        context.font = `${bold ? "bold " : ""}${fontSize}px ${FONT_FAMILY}`;
        context.fillStyle = `#${textColor}`;
        const lineHeight = fontSize * 1.25;
        const centerY = y + (height + insetTop) / 2;
        lines.forEach((line, index) => {
            context.fillText(line, x + (width + insetLeft) / 2, centerY + (index - (lines.length - 1) / 2) * lineHeight);
        });
    }
}

export function renderSmartArtFigures(previewArea) {
    if (typeof parseSmartArtOptions === "undefined") {
        return [];
    }
    return Array.from(previewArea.querySelectorAll("figure[data-smartart]")).flatMap(figure => {
        const source = figure.querySelector(":scope > .smartart-source");
        if (!source) {
            return [];
        }
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");
        if (!context) {
            return [];
        }
        const model = layoutFigure(context, source, parseSmartArtOptions(figure.dataset.smartart));
        if (!model) {
            return [];
        }
        drawFigure(canvas, context, model);

        const image = document.createElement("img");
        image.className = "smartart-image";
        image.alt = "";
        image.width = model.width;
        image.height = model.height;
        image.src = canvas.toDataURL("image/png");
        figure.prepend(image);
        figure.classList.add("smartart-figure");
        return [model];
    });
}
