export const FONT_FACE = "Noto Sans TC";
export const FONT_FAMILY = '"Noto Sans TC", "Noto Sans CJK TC", "Microsoft JhengHei", sans-serif';
export const FIGURE_WIDTH = 540;
export const PADDING = 14;
const wordSegmenter = Intl.Segmenter && new Intl.Segmenter("zh-TW", { granularity: "word" });
const characterSegmenter = Intl.Segmenter && new Intl.Segmenter("zh-TW");

export function wrapText(context, text, maxWidth) {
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


export function figureSize(aspectRatio) {
    return {width:FIGURE_WIDTH,height:FIGURE_WIDTH*(aspectRatio==="4:3"?3/4:9/16)};
}
export function connector(x1,y1,x2,y2,arrow=true) {
    return {kind:"line",x:Math.min(x1,x2),y:Math.min(y1,y2),width:Math.abs(x2-x1),height:Math.abs(y2-y1),x1,y1,x2,y2,stroke:"465362",arrow};
}
export function boundsOf(shapes) {
    return {left:Math.min(...shapes.map(s=>s.x)),top:Math.min(...shapes.map(s=>s.y)),right:Math.max(...shapes.map(s=>s.x+s.width)),bottom:Math.max(...shapes.map(s=>s.y+s.height))};
}
