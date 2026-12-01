const MAX_DATA_LENGTH = 6 * 1024 * 1024;

export async function loadDiagramImage(source) {
    if (typeof source !== "string" || !source || source.length > MAX_DATA_LENGTH) {
        throw new Error("diagramImageError");
    }
    const url = new URL(source, document.baseURI);
    const embedded = /^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(url.href);
    if (!embedded && !["https:", "http:"].includes(url.protocol)) throw new Error("diagramImageError");

    const image = new Image();
    if (!embedded) image.crossOrigin = "anonymous";
    image.src = url.href;
    await image.decode();
    if (image.naturalWidth * image.naturalHeight > 24_000_000) throw new Error("diagramImageError");
    return image;
}

export function pictureShape(image, box, fit, alt) {
    const scaleX = box.width / image.naturalWidth;
    const scaleY = box.height / image.naturalHeight;
    const cover = fit === "cover" || fit === "crop";
    const scale = cover ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
    const width = cover ? box.width : image.naturalWidth * scale;
    const height = cover ? box.height : image.naturalHeight * scale;
    const canvas = document.createElement("canvas");
    const resolution = Math.min(4, Math.min(image.naturalWidth / width, image.naturalHeight / height));
    canvas.width = Math.max(1, Math.ceil(width * resolution));
    canvas.height = Math.max(1, Math.ceil(height * resolution));
    const sourceWidth = width / scale;
    const sourceHeight = height / scale;
    canvas.getContext("2d").drawImage(image, (image.naturalWidth - sourceWidth) / 2, (image.naturalHeight - sourceHeight) / 2,
        sourceWidth, sourceHeight, 0, 0, canvas.width, canvas.height);
    return {
        kind: "image", x: box.x + (box.width - width) / 2, y: box.y + (box.height - height) / 2,
        width, height, image: canvas, data: canvas.toDataURL("image/png"), alt
    };
}
