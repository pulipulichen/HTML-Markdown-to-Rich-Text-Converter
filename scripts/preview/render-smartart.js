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

export function parseSizeRatio(value, fallback) {
    if (typeof value === "string" && /^\s*(?:\d+(?:\.\d+)?|\.\d+)\s*%\s*$/.test(value)) {
        value = parseFloat(value) / 100;
    }
    return typeof value === "number" && Number.isFinite(value) && value > 0 && value <= 1 ? value : fallback;
}

export function resolveAspectRatio(configs) {
    return configs.map(config => config?.options?.aspectRatio)
        .find(ratio => ratio === "4:3" || ratio === "16:9") || "16:9";
}

export function layoutFigure(context, source, { layout, variant, options = {} }, aspectRatio = resolveAspectRatio([{ options }]), profile = {}) {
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
    const figureHeight = FIGURE_WIDTH * (aspectRatio === "4:3" ? 3 / 4 : 9 / 16);
    const availableWidth = FIGURE_WIDTH - PADDING * 2;
    const availableHeight = figureHeight - PADDING * 2;
    const ratio = parseSizeRatio(options.layout?.width ?? options.width, parseSizeRatio(profile.figureWidth, 1));
    const heightRatio = parseSizeRatio(options.layout?.height ?? options.height, parseSizeRatio(profile.figureHeight));
    const width = Math.max(24, availableWidth * ratio);
    const origin = (FIGURE_WIDTH - width) / 2;
    const gap = Math.min(COLUMN_GAP, width / 12);
    const columnCount = isColumn ? Math.min(items.length, 4) : 1;
    const cardWidth = isColumn
        ? (width - gap * (columnCount - 1)) / columnCount
        : width * (stagger ? 0.9 : 1);
    const baseFont = Math.min(isColumn ? 24 : 34, cardWidth / (isColumn ? 5 : 4));
    const highlight = options.highlight ?? (isAgenda ? 1 : 0);
    const shapes = [];
    let y = PADDING;

    if (title) {
        const maxTitleHeight = availableHeight * 0.3;
        let titleSize = Math.min(36, width / 4);
        const titlePadding = Math.min(8, width / 8);
        let lines, height;
        do {
            context.font = `bold ${titleSize}px ${FONT_FAMILY}`;
            lines = wrapText(context, title, width - titlePadding * 2);
            height = lines.length * titleSize * 1.25 + Math.min(12, titleSize / 2);
            if (height <= maxTitleHeight) break;
            titleSize *= 0.8;
        } while (titleSize > 0.01);
        shapes.push({
            x: origin, y, width, height: Math.min(height, maxTitleHeight), lines, fontSize: titleSize,
            bold: true, textPadding: titlePadding, textColor: isAgenda ? "783f04" : "1f2937"
        });
        y += Math.min(height, maxTitleHeight) + Math.min(20, availableHeight * 0.05);
    }

    const remaining = figureHeight - PADDING - y;
    // Width is independent of height. A small floor prevents zero-size native shapes.
    const target = heightRatio === undefined ? remaining : Math.max(1, remaining * heightRatio);
    function measure(factor) {
        const fontSize = baseFont * factor;
        const textPadding = Math.min(14, cardWidth / 12) * factor;
        const rowGap = (isColumn ? COLUMN_GAP : ROW_GAP) * factor;
        context.font = `${fontSize}px ${FONT_FAMILY}`;
        const rows = [];
        for (let start = 0; start < items.length; start += columnCount) {
            const cards = items.slice(start, start + columnCount).map((item, offset) => {
                const badgeWidth = item.number && !isColumn ? Math.min(80, cardWidth * 0.24) : 0;
                const badgeHeight = item.number && isColumn ? Math.min(45, fontSize * 2) : 0;
                const lines = wrapText(context, item.text, cardWidth - badgeWidth - textPadding * 2);
                return { ...item, index: start + offset, badgeWidth, badgeHeight, lines };
            });
            const height = Math.max((isColumn ? 112 : 82) * factor,
                ...cards.map(card => card.lines.length * fontSize * 1.25 + card.badgeHeight + 24 * factor));
            rows.push({ cards, height });
        }
        const total = rows.reduce((sum, row) => sum + row.height, 0) + rowGap * (rows.length - 1);
        return { rows, fontSize, textPadding, rowGap, total };
    }

    let measured = measure(1);
    if (measured.total > target) {
        let low = 0, high = 1;
        for (let iteration = 0; iteration < 24; iteration++) {
            const mid = (low + high) / 2;
            if (measure(mid).total <= target) low = mid;
            else high = mid;
        }
        measured = measure(low || Number.EPSILON);
    }
    const { rows, fontSize, textPadding, rowGap, total } = measured;
    const extraPerRow = heightRatio === undefined ? 0 : Math.max(0, target - total) / rows.length;
    for (const row of rows) {
        const height = row.height + extraPerRow;
        row.cards.forEach((card, offset) => {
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
        y += height + rowGap;
    }

    return { width: FIGURE_WIDTH, height: figureHeight, aspectRatio, fontFace: FONT_FACE, title,
        labels: items.map(item => item.text), shapes };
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
            const lineWidth = Math.min(2, width / 4, height / 4);
            context.lineWidth = lineWidth;
            context.strokeRect(x + lineWidth / 2, y + lineWidth / 2, width - lineWidth, height - lineWidth);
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

export function renderSmartArtFigures(previewArea, profile, t = key => key) {
    if (typeof parseSmartArtOptions === "undefined") {
        return [];
    }
    const figures = Array.from(previewArea.querySelectorAll("figure[data-smartart]"));
    const configs = figures.map(figure => parseSmartArtOptions(figure.dataset.smartart));
    const aspectRatio = profile?.aspectRatio || resolveAspectRatio(configs);
    return figures.flatMap((figure, index) => {
        const source = figure.querySelector(":scope > .smartart-source");
        if (!source) {
            return [];
        }
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");
        if (!context) {
            return [];
        }
        const config = configs[index];
        const model = layoutFigure(context, source, config, aspectRatio, profile);
        const requested = config.options?.aspectRatio;
        if (["16:9", "4:3"].includes(requested) && requested !== aspectRatio) {
            const warning = document.createElement("p");
            warning.className = "text-xs text-amber-700";
            warning.textContent = t("controls.aspectConflict", { requested, aspectRatio });
            figure.prepend(warning);
        }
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
