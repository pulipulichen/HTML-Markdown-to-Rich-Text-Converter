import { FONT_FACE, FONT_FAMILY, FIGURE_WIDTH, PADDING, wrapText, parseSizeRatio, figureSize, connector } from "./diagram-model.js";
import { drawFigure } from "./diagram-canvas.js";
import { layoutMermaid } from "./mermaid-flowchart.js";
export { parseSizeRatio };
const ROW_GAP = 36;
const COLUMN_GAP = 12;
import { getCardColors } from "./smartart-palettes.js";
const layouts=Object.freeze({row:"row",rows:"row",column:"column",columns:"column",col:"column"});
function listTree(list) {
    return Array.from(list.children).filter(li=>li.matches("li")).map((li,index)=>{
        const copy=li.cloneNode(true);
        copy.querySelectorAll("ul,ol").forEach(child=>child.remove());
        return {text:getLabel(copy),number:list.tagName==="OL"?String(list.start+index):"",
            images:Array.from(copy.querySelectorAll("img"),img=>({alt:img.alt,source:img.getAttribute("src")})),
            children:Array.from(li.children).filter(el=>el.matches("ul,ol")).flatMap(listTree)};
    });
}
function childLabels(items,depth=0) {
    return items.flatMap(item=>["  ".repeat(depth)+(item.number?item.number+". ":"• ")+item.text,...childLabels(item.children,depth+1)]);
}
function getLabel(element) {
    const copy = element.cloneNode(true);
    copy.querySelectorAll("img").forEach(image => image.replaceWith(image.alt));
    copy.querySelectorAll("br").forEach(lineBreak => lineBreak.replaceWith("\n"));
    copy.querySelectorAll("p, li").forEach(block => block.after("\n"));
    return copy.textContent.trim().replace(/\n+\s*\n/g, "\n");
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
        .flatMap(listTree);
    if (!items.length) {
        return;
    }

    const isAgenda = layout === "目錄";
    const isColumn = layouts[variant || "row"] === "column";
    const cardsInOrder = [];
    const direction = typeof options.layout === "string" ? options.layout : options.layout?.direction;
    const stagger = !isColumn && direction !== "82" && items.length > 1;
    const {height:figureHeight}=figureSize(aspectRatio);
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
                const available=cardWidth-badgeWidth-textPadding*2;
                const lines=wrapText(context,item.text,available);
                const bodyFont=fontSize*.72;
                context.font=bodyFont+"px "+FONT_FAMILY;
                const bodyLines=item.children.length?wrapText(context,childLabels(item.children).join("\n"),available):[];
                context.font=fontSize+"px "+FONT_FAMILY;
                return {...item,index:start+offset,badgeWidth,badgeHeight,lines,bodyLines,bodyFont};
            });
            const height = Math.max((isColumn ? 112 : 82) * factor,
                ...cards.map(card => card.lines.length * fontSize * 1.25 + card.bodyLines.length * card.bodyFont * 1.25 + (card.bodyLines.length ? 8 * factor : 0) + card.badgeHeight + 24 * factor));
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
            const { index, badgeWidth, badgeHeight, bodyLines, bodyFont } = card;
            const { stroke, fill, textColor, badgeFill, badgeColor } = getCardColors(
                options.color, index, items.length, index + 1 === highlight
            );
            const progress = (direction === "91" ? items.length - index - 1 : index) / Math.max(1, items.length - 1);
            const x = origin + (stagger ? progress * (width - cardWidth) : offset * (cardWidth + gap));
            shapes.push({
                x, y, width: cardWidth, height, fill, stroke, shadow: true,
                lines: bodyLines.length ? [] : card.lines, textColor, fontSize, textPadding, insetLeft: badgeWidth, insetTop: badgeHeight
            });
            cardsInOrder.push({x,y,width:cardWidth,height});
            if(bodyLines.length){
                const contentX=x+badgeWidth,contentY=y+badgeHeight,contentW=cardWidth-badgeWidth;
                const titleH=card.lines.length*fontSize*1.25+4*fontSize/baseFont;
                shapes.push({x:contentX,y:contentY,width:contentW,height:titleH,lines:card.lines,fontSize,bold:true,textColor,textPadding});
                shapes.push({x:contentX,y:contentY+titleH,width:contentW,height:Math.max(.1,height-badgeHeight-titleH),lines:bodyLines,fontSize:bodyFont,textColor,textPadding});
            }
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

    if(options.layout?.arrow===true){
        const arrows=[];
        for(let i=1;i<cardsInOrder.length;i++){
            const a=cardsInOrder[i-1],b=cardsInOrder[i];
            if(a.y===b.y)arrows.push(connector(a.x+a.width,a.y+a.height/2,b.x,b.y+b.height/2));
            else if(!isColumn){const cx=(Math.max(a.x,b.x)+Math.min(a.x+a.width,b.x+b.width))/2;arrows.push(connector(cx,a.y+a.height,cx,b.y));}
            else {const mid=(a.y+a.height+b.y)/2,ax=a.x+a.width/2,bx=b.x+b.width/2;arrows.push(connector(ax,a.y+a.height,ax,mid,false),connector(ax,mid,bx,mid,false),connector(bx,mid,bx,b.y));}
        }
        shapes.unshift(...arrows);
    }
    return { width: FIGURE_WIDTH, height: figureHeight, aspectRatio, fontFace: FONT_FACE, title, items,
        labels: items.map(item => item.text), shapes };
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
        let model;
        const warn=message=>{const p=document.createElement("p");p.className="text-xs text-amber-700";p.textContent=message;figure.prepend(p);};
        try{
            model=config.type==="mermaid"?layoutMermaid(context,config.source,config.options,aspectRatio,profile):layoutFigure(context,source,config,aspectRatio,profile);
        }catch(error){warn(t("controls.diagramError",{message:error.message}));return [];}
        if(config.variant&&!Object.hasOwn(layouts,config.variant))warn(t("controls.unknownDiagram",{variant:config.variant}));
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
