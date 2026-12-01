import { FONT_FAMILY } from "./diagram-model.js";
function shapePath(c,s) {
    const {x,y,width:w,height:h}=s;
    c.beginPath();
    if (s.kind === "polygon") {
        for (const [index, [px, py]] of s.points.entries()) {
            if (index === 0) c.moveTo(x + px, y + py);
            else c.lineTo(x + px, y + py);
        }
        c.closePath();
    }
    else if(s.kind==="roundRect") c.roundRect(x,y,w,h,Math.min(w,h)/5);
    else if(s.kind==="ellipse") c.ellipse(x+w/2,y+h/2,w/2,h/2,0,0,Math.PI*2);
    else if(s.kind==="diamond") {c.moveTo(x+w/2,y);c.lineTo(x+w,y+h/2);c.lineTo(x+w/2,y+h);c.lineTo(x,y+h/2);c.closePath();}
    else if(s.kind==="triangle"){c.moveTo(x+w/2,y);c.lineTo(x+w,y+h);c.lineTo(x,y+h);c.closePath();}
    else if(s.kind==="trapezoid"){c.moveTo(x+w*.2,y);c.lineTo(x+w*.8,y);c.lineTo(x+w,y+h);c.lineTo(x,y+h);c.closePath();}
    else if(s.kind==="chevron"){c.moveTo(x,y);c.lineTo(x+w*.75,y);c.lineTo(x+w,y+h/2);c.lineTo(x+w*.75,y+h);c.lineTo(x,y+h);c.lineTo(x+w*.25,y+h/2);c.closePath();}
    else c.rect(x,y,w,h);
}
function drawLine(context, shape) {
    const { x1, y1, x2, y2, stroke, strokeWidth = 1.5, dashed, arrow, startArrow } = shape;
    context.save();
    context.strokeStyle = context.fillStyle = "#" + stroke;
    context.lineWidth = strokeWidth;
    if (dashed) context.setLineDash([strokeWidth * 4, strokeWidth * 3]);
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
    const length = Math.min(7, Math.hypot(x2 - x1, y2 - y1) / 2);
    function arrowhead(x, y, angle) {
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x - length * Math.cos(angle - .45), y - length * Math.sin(angle - .45));
        context.lineTo(x - length * Math.cos(angle + .45), y - length * Math.sin(angle + .45));
        context.closePath();
        context.fill();
    }
    const angle = Math.atan2(y2 - y1, x2 - x1);
    if (arrow) arrowhead(x2, y2, angle);
    if (startArrow) arrowhead(x1, y1, angle + Math.PI);
    context.restore();
}
export function drawFigure(canvas, context, figure) {
    const scale = Math.min(2, 4096 / Math.max(figure.width, figure.height));
    canvas.width = Math.ceil(figure.width * scale);
    canvas.height = Math.ceil(figure.height * scale);
    context.scale(scale, scale);
    context.textAlign = "center";
    context.textBaseline = "middle";

    for (const shape of figure.shapes) {
        if (shape.kind === "image") {
            context.drawImage(shape.image, shape.x, shape.y, shape.width, shape.height);
            continue;
        }
        if (shape.kind === 'line') { drawLine(context, shape); continue; }
        const { x, y, width, height, fill, stroke, shadow, lines, fontSize, bold, textColor, insetLeft = 0, insetTop = 0 } = shape;
        context.save();
        if (typeof shape.opacity === "number") context.globalAlpha = Math.max(0, Math.min(1, shape.opacity));
        if (shape.rotate) { context.translate(x+width/2,y+height/2); context.rotate(shape.rotate*Math.PI/180); context.translate(-x-width/2,-y-height/2); }
        if (fill) {
            if (shadow) {
                context.shadowColor = "rgba(15, 23, 42, 0.32)";
                context.shadowBlur = 3 * scale;
                context.shadowOffsetY = 2 * scale;
            }
            context.fillStyle = `#${fill}`;
            shapePath(context,shape); context.fill();
            context.shadowColor = "transparent";
        }
        if (stroke) {
            context.strokeStyle = `#${stroke}`;
            const lineWidth = shape.strokeWidth ?? Math.min(2, width / 4, height / 4);
            if (shape.dashed) context.setLineDash([lineWidth * 4, lineWidth * 3]);
            context.lineWidth = lineWidth;
            shapePath(context,shape); context.stroke();
        }
        if (!lines?.length) { context.restore(); continue; }
        context.font = `${bold ? "bold " : ""}${fontSize}px ${FONT_FAMILY}`;
        context.fillStyle = `#${textColor}`;
        const lineHeight = fontSize * 1.25;
        const centerY = y + (height + insetTop) / 2;
        lines.forEach((line, index) => {
            context.fillText(line, x + (width + insetLeft) / 2, centerY + (index - (lines.length - 1) / 2) * lineHeight);
        });
        context.restore();
    }
}

