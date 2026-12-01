const PPTX_MIME_TYPE = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
const PPTX_LIBRARY_URL = "https://cdn.jsdelivr.net/npm/pptxgenjs@4.0.1/dist/pptxgen.bundle.js";
const PPTX_LIBRARY_INTEGRITY = "sha384-qb0Xhi7LLYpvW1HCK6oMrmDLSY9sy7vwm6ZlV6KjtrlL9yg30+YN4neTwnmX+Kp8";
const PRESENTATION_NS = "http://schemas.openxmlformats.org/presentationml/2006/main";
const DRAWING_NS = "http://schemas.openxmlformats.org/drawingml/2006/main";
const EMU_PER_INCH = 914400;
// Match the physical canvas of native Google Slides, not PowerPoint LAYOUT_WIDE.
const PAGE_WIDTH = 10;
const WIDESCREEN_HEIGHT = 5.625;
const STANDARD_HEIGHT = 7.5;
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
        const { lines, fill, stroke, shadow, insetLeft = 0, insetTop = 0, textPadding = 8 } = shape;
        slide.addText(lines.join("\n"), {
            x: x + shape.x * scale,
            y: y + shape.y * scale,
            w: shape.width * scale,
            h: shape.height * scale,
            shape: presentation.ShapeType.rect,
            isTextBox: !fill,
            fill: fill ? { color: fill } : undefined,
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
    const left = Math.min(...figure.shapes.map(shape => shape.x));
    const top = Math.min(...figure.shapes.map(shape => shape.y));
    const right = Math.max(...figure.shapes.map(shape => shape.x + shape.width));
    const bottom = Math.max(...figure.shapes.map(shape => shape.y + shape.height));
    return { x: x + left * scale, y: y + top * scale, width: (right - left) * scale, height: (bottom - top) * scale };
}

function groupSlideShapes(xml, bounds) {
    const parser = new DOMParser();
    const slide = parser.parseFromString(xml, "application/xml");
    const tree = slide.getElementsByTagNameNS(PRESENTATION_NS, "spTree")[0];
    const shapes = Array.from(tree.children).filter(child => child.localName === "sp");
    const shapeIds = Array.from(tree.getElementsByTagNameNS(PRESENTATION_NS, "cNvPr"), node => Number(node.getAttribute("id")));
    const groupId = Math.max(...shapeIds) + 1;
    const [x, y, width, height] = [bounds.x, bounds.y, bounds.width, bounds.height]
        .map(value => Math.round(value * EMU_PER_INCH));

    // PptxGenJS emits native shapes. Wrap them in a native group so they can be copied together.
    const group = parser.parseFromString(`
        <p:grpSp xmlns:p="${PRESENTATION_NS}" xmlns:a="${DRAWING_NS}">
            <p:nvGrpSpPr><p:cNvPr id="${groupId}" name="SmartArt"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>
            <p:grpSpPr><a:xfrm>
                <a:off x="${x}" y="${y}"/><a:ext cx="${width}" cy="${height}"/>
                <a:chOff x="${x}" y="${y}"/><a:chExt cx="${width}" cy="${height}"/>
            </a:xfrm></p:grpSpPr>
        </p:grpSp>`, "application/xml").documentElement;
    tree.append(group);
    group.append(...shapes);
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

export async function downloadSmartArtPptx(figures) {
    const filename = smartArtFilename(figures);
    await loadPptxLibrary();
    const presentation = new window.PptxGenJS();
    const pageWidth = PAGE_WIDTH;
    const pageHeight = figures[0]?.aspectRatio === "4:3" ? STANDARD_HEIGHT : WIDESCREEN_HEIGHT;
    presentation.defineLayout({ name: "SMARTART", width: pageWidth, height: pageHeight });
    presentation.layout = "SMARTART";
    presentation.title = "Markdown SmartArt";
    const bounds = figures.map(figure => addFigureSlide(presentation, figure, pageWidth, pageHeight));
    const archive = await window.JSZip.loadAsync(await presentation.write({ outputType: "arraybuffer" }));

    await Promise.all(bounds.map(async (figureBounds, index) => {
        const path = `ppt/slides/slide${index + 1}.xml`;
        const xml = await archive.file(path).async("string");
        archive.file(path, groupSlideShapes(xml, figureBounds));
    }));

    const blob = await archive.generateAsync({ type: "blob", mimeType: PPTX_MIME_TYPE, compression: "DEFLATE" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
