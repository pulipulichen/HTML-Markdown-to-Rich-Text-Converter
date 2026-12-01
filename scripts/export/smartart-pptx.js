import {boundsOf} from "../preview/diagram-model.js";
const PPTX_MIME_TYPE = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
const PPTX_LIBRARY_URL = "https://cdn.jsdelivr.net/npm/pptxgenjs@4.0.1/dist/pptxgen.bundle.js";
const PPTX_LIBRARY_INTEGRITY = "sha384-qb0Xhi7LLYpvW1HCK6oMrmDLSY9sy7vwm6ZlV6KjtrlL9yg30+YN4neTwnmX+Kp8";
const PRESENTATION_NS = "http://schemas.openxmlformats.org/presentationml/2006/main";
const DRAWING_NS = "http://schemas.openxmlformats.org/drawingml/2006/main";
const EMU_PER_INCH = 914400;
// Match the physical canvas of native Google Slides, not PowerPoint LAYOUT_WIDE.

let pptxLibraryLoad;

function loadPptxLibrary() {
    pptxLibraryLoad ??= new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = PPTX_LIBRARY_URL;
        script.integrity = PPTX_LIBRARY_INTEGRITY;
        script.crossOrigin = "anonymous";
        script.addEventListener("load", resolve, { once: true });
        script.addEventListener("error", () => {
            script.remove();
            reject(new Error("Could not load PptxGenJS"));
        }, { once: true });
        document.head.append(script);
    }).catch(error => {
        pptxLibraryLoad = undefined;
        throw error;
    });
    return pptxLibraryLoad;
}

function addFigureSlide(presentation, figure, pageWidth, pageHeight) {
    const slide = presentation.addSlide();
    const scale = Math.min(pageWidth / figure.width, pageHeight / figure.height);
    const x = (pageWidth - figure.width * scale) / 2;
    const y = (pageHeight - figure.height * scale) / 2;
    const toPoints = value => value * scale * 72;

    for (const shape of figure.shapes) {
        if (shape.kind === "image") {
            slide.addImage({ data: shape.data, x: x + shape.x * scale, y: y + shape.y * scale,
                w: shape.width * scale, h: shape.height * scale, altText: shape.alt });
            continue;
        }
        if(shape.kind==="line"){
            slide.addShape(presentation.ShapeType.line,{x:x+shape.x*scale,y:y+shape.y*scale,w:shape.width*scale,h:shape.height*scale,
                flipH:shape.x2<shape.x1,flipV:shape.y2<shape.y1,line:{color:shape.stroke,width:toPoints(shape.strokeWidth ?? 1.5),dashType:shape.dashed ? "dash" : undefined,beginArrowType:shape.startArrow?"triangle":undefined,endArrowType:shape.arrow?"triangle":undefined}});
            continue;
        }
        if (shape.kind !== "text" && !shape.lines?.length) {
            const polygon = shape.kind === "polygon";
            const kind = polygon ? "custGeom" : shape.kind;
            slide.addShape(presentation.ShapeType[kind] || presentation.ShapeType.rect, {
                points: polygon ? [...shape.points.map(([x, y]) => ({ x: x * scale, y: y * scale })), { close: true }] : undefined,
                x: x + shape.x * scale, y: y + shape.y * scale, w: shape.width * scale, h: shape.height * scale,
                rotate: shape.rotate || 0,
                fill: shape.fill ? { color: shape.fill, transparency: typeof shape.opacity === "number" ? 100 * (1 - shape.opacity) : undefined } : undefined,
                line: shape.stroke ? { color: shape.stroke, width: toPoints(shape.strokeWidth ?? 1.5), dashType: shape.dashed ? "dash" : undefined } : { transparency: 100 },
                shadow: shape.shadow ? { type: "outer", color: "0f172a", opacity: 0.32, blur: toPoints(3), angle: 90, offset: toPoints(2) } : undefined
            });
            continue;
        }
        const { lines = [], fill, stroke, shadow, insetLeft = 0, insetTop = 0, textPadding = 8 } = shape;
        slide.addText(lines.join("\n"), {
            x: x + shape.x * scale,
            y: y + shape.y * scale,
            w: shape.width * scale,
            h: shape.height * scale,
            shape: presentation.ShapeType[shape.kind || "rect"] || presentation.ShapeType.rect,
            isTextBox: !fill,
            fill: fill ? { color: fill, transparency: typeof shape.opacity === "number" ? 100*(1-Math.max(0,Math.min(1,shape.opacity))) : undefined } : undefined,
            rotate: shape.rotate || 0,
            line: stroke ? { color: stroke, width: toPoints(Math.min(2, shape.width / 4, shape.height / 4)) } : undefined,
            shadow: shadow ? { type: "outer", color: "0f172a", opacity: 0.32, blur: toPoints(3), angle: 90, offset: toPoints(2) } : undefined,
            fontFace: figure.fontFace,
            fontSize: toPoints(shape.fontSize),
            bold: shape.bold ?? false,
            color: shape.textColor,
            // PptxGenJS 4.0.1 emits text-shape margins as left, right, bottom, top.
            margin: [toPoints(insetLeft + textPadding), toPoints(textPadding), 0, toPoints(insetTop)],
            align: "center",
            valign: "middle",
            lineSpacing: toPoints(shape.fontSize * 1.25),
            lang: "zh-TW",
            wrap: true
        });
    }
    return { x, y, scale };
}

function groupSlideShapes(xml, transform, model) {
    const parser = new DOMParser();
    const slide = parser.parseFromString(xml, "application/xml");
    const tree = slide.getElementsByTagNameNS(PRESENTATION_NS, "spTree")[0];
    const shapes = Array.from(tree.children).filter(child => ["sp","cxnSp","pic","grpSp"].includes(child.localName));
    const nodeIds = new Map();
    model.shapes.forEach((item, index) => {
        if (item.nodeId) {
            const id = shapes[index].getElementsByTagNameNS(PRESENTATION_NS, "cNvPr")[0].getAttribute("id");
            nodeIds.set(item.nodeId, id);
        }
    });
    model.shapes.forEach((item, index) => {
        if (item.kind !== "line" || (!item.sourceId && !item.targetId)) return;
        const shape = shapes[index];
        const native = slide.createElementNS(PRESENTATION_NS, "p:cxnSp");
        const nonVisual = slide.createElementNS(PRESENTATION_NS, "p:nvCxnSpPr");
        const properties = slide.createElementNS(PRESENTATION_NS, "p:cNvCxnSpPr");
        for (const [tag, target, site] of [["stCxn", item.sourceId, item.sourceSite], ["endCxn", item.targetId, item.targetSite]]) {
            if (!nodeIds.has(target)) continue;
            const reference = slide.createElementNS(DRAWING_NS, "a:" + tag);
            reference.setAttribute("id", nodeIds.get(target));
            reference.setAttribute("idx", String(site ?? 0));
            properties.append(reference);
        }
        nonVisual.append(shape.getElementsByTagNameNS(PRESENTATION_NS, "cNvPr")[0], properties,
            shape.getElementsByTagNameNS(PRESENTATION_NS, "nvPr")[0]);
        native.append(nonVisual, shape.getElementsByTagNameNS(PRESENTATION_NS, "spPr")[0]);
        shape.replaceWith(native);
        shapes[index] = native;
    });
    const shapeIds = Array.from(tree.getElementsByTagNameNS(PRESENTATION_NS, "cNvPr"), node => Number(node.getAttribute("id")));
    let nextGroupId = Math.max(...shapeIds) + 1;
    const container = { children: [], groups: new Map(), geometry: [] };
    shapes.forEach((element, index) => {
        const shape = model.shapes[index];
        let parent = container;
        for (const id of shape.groupPath || []) {
            if (!parent.groups.has(id)) {
                const group = { children: [], groups: new Map(), geometry: [] };
                parent.groups.set(id, group);
                parent.children.push(group);
            }
            parent.geometry.push(shape);
            parent = parent.groups.get(id);
        }
        parent.geometry.push(shape);
        parent.children.push(element);
    });

    function makeGroup(group, name) {
        const { left, top, right, bottom } = boundsOf(group.geometry);
        const { x, y, scale } = transform;
        const [groupX, groupY, width, height] = [x + left * scale, y + top * scale,
            (right - left) * scale, (bottom - top) * scale].map(value => Math.round(value * EMU_PER_INCH));
        const w = Math.max(1, width), h = Math.max(1, height);
        const element = parser.parseFromString(`
            <p:grpSp xmlns:p="${PRESENTATION_NS}" xmlns:a="${DRAWING_NS}">
                <p:nvGrpSpPr><p:cNvPr id="${nextGroupId++}" name="${name}"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
                <p:grpSpPr><a:xfrm>
                    <a:off x="${groupX}" y="${groupY}"/><a:ext cx="${w}" cy="${h}"/>
                    <a:chOff x="${groupX}" y="${groupY}"/><a:chExt cx="${w}" cy="${h}"/>
                </a:xfrm></p:grpSpPr>
            </p:grpSp>`, "application/xml").documentElement;
        element.append(...group.children.map(child => child.geometry ? makeGroup(child, "Draw.io group") : child));
        return element;
    }
    tree.append(makeGroup(container, "SmartArt"));
    return new XMLSerializer().serializeToString(slide);
}

export function smartArtFilename(figures, now = new Date()) {
    const pad = value => String(value).padStart(2, "0");
    const timestamp = pad(now.getMonth() + 1) + pad(now.getDate()) + "-" + pad(now.getHours()) + pad(now.getMinutes());
    const labels = figures.flatMap(figure => figure.labels || [])
        .map(label => String(label).replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, " ").replace(/\s+/g, " ").trim())
        .filter(Boolean).join(",");
    const chars = Array.from(labels);
    const summary = chars.slice(0, 20).join("").replace(/[. ,]+$/g, "") || "smartart";
    return timestamp + "-" + summary + (chars.length > 20 ? "..." : "") + ".pptx";
}

export async function createSmartArtPptxBlob(figures) {
    if (!figures.length) throw new Error("No diagrams");
    await loadPptxLibrary();
    const presentation = new window.PptxGenJS();
    const { widthIn: pageWidth, heightIn: pageHeight } = OutputProfiles.forAspect(figures[0]?.aspectRatio);
    presentation.defineLayout({ name: "SMARTART", width: pageWidth, height: pageHeight });
    presentation.layout = "SMARTART";
    presentation.title = "Markdown SmartArt";
    const bounds = figures.map(figure => addFigureSlide(presentation, figure, pageWidth, pageHeight));
    const archive = await window.JSZip.loadAsync(await presentation.write({ outputType: "arraybuffer" }));

    const presentationPath = "ppt/presentation.xml";
    const presentationXml = new DOMParser().parseFromString(await archive.file(presentationPath).async("string"), "application/xml");
    const slideSize = presentationXml.getElementsByTagNameNS(PRESENTATION_NS, "sldSz")[0];
    slideSize.setAttribute("type", figures[0]?.aspectRatio === "4:3" ? "screen4x3" : "screen16x9");
    archive.file(presentationPath, new XMLSerializer().serializeToString(presentationXml));

    await Promise.all(bounds.map(async (figureBounds, index) => {
        const path = `ppt/slides/slide${index + 1}.xml`;
        const xml = await archive.file(path).async("string");
        archive.file(path, groupSlideShapes(xml, figureBounds, figures[index]));
    }));

    return archive.generateAsync({ type: "blob", mimeType: PPTX_MIME_TYPE, compression: "DEFLATE" });
}

export async function downloadSmartArtPptx(figures) {
    const filename = smartArtFilename(figures);
    const blob = await createSmartArtPptxBlob(figures);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.style.display = "none";
    document.body.append(link);
    link.click();
    setTimeout(() => { link.remove(); URL.revokeObjectURL(url); }, 10000);
}
