import {FONT_FACE,FONT_FAMILY,PADDING,figureSize,wrapText,parseSizeRatio,connector} from "./diagram-model.js";
import {getCardColors} from "./smartart-palettes.js";

// Limited data-only subset. Unsupported statements fail visibly rather than execute.
export function parseFlowchart(source){
    if(source.length>20000)throw Error("Flowchart is too large");
    const rows=source.split(/\r?\n/).map(l=>l.trim()).filter(l=>l&&!l.startsWith("%%"));
    const header=/^(?:flowchart|graph)\s+(TD|TB|BT|LR|RL)\s*;?$/i.exec(rows.shift()||"");
    if(!header)throw Error("Expected flowchart TD, TB, BT, LR or RL");
    const nodes=new Map(),edges=[];
    function read(input){
        const m=/^([A-Za-z_][\w-]*?)(?=\s|[\[({]|-->|---|$)/.exec(input);
        if(!m)throw Error("Invalid node: "+input.slice(0,60));
        const id=m[1];let rest=input.slice(m[0].length).trimStart();
        for(const [open,close,kind] of [["((","))","ellipse"],["[","]","rect"],["(",")","roundRect"],["{","}","diamond"]]){
            if(!rest.startsWith(open))continue;
            const end=rest.indexOf(close,open.length);
            if(end<0)throw Error("Unclosed node: "+id);
            const label=rest.slice(open.length,end).trim().replace(/^"(.*)"$/,"$1");
            if(/[<>]/.test(label))throw Error("HTML labels are not supported");
            nodes.set(id,{id,label,kind});rest=rest.slice(end+close.length).trimStart();break;
        }
        if(!nodes.has(id))nodes.set(id,{id,label:id,kind:"rect"});
        return {id,rest};
    }
    for(const row of rows){
        let a=read(row.replace(/;$/,""));
        while(a.rest){
            const e=/^(-->|---)\s*(?:\|([^|]*)\|\s*)?/.exec(a.rest);
            if(!e)throw Error("Unsupported flowchart syntax: "+a.rest.slice(0,60));
            const b=read(a.rest.slice(e[0].length));
            if(/[<>]/.test(e[2]||""))throw Error("HTML labels are not supported");
            edges.push({from:a.id,to:b.id,label:e[2]||"",arrow:e[1]==="-->"});a=b;
        }
    }
    if(!nodes.size||nodes.size>80||edges.length>160)throw Error("Expected 1–80 nodes and at most 160 edges");
    return {direction:header[1].toUpperCase(),nodes:[...nodes.values()],edges};
}
function ranks(graph){
    const rank=new Map(),incoming=new Set(graph.edges.map(e=>e.to));
    function visit(root){
        if(rank.has(root))return;
        const q=[root];rank.set(root,0);
        for(let i=0;i<q.length;i++)for(const e of graph.edges)if(e.from===q[i]&&!rank.has(e.to)){rank.set(e.to,rank.get(e.from)+1);q.push(e.to);}
    }
    graph.nodes.filter(n=>!incoming.has(n.id)).forEach(n=>visit(n.id));
    graph.nodes.forEach(n=>visit(n.id));return rank;
}
export function layoutMermaid(context,source,options={},aspectRatio="16:9",profile={}){
    const graph=parseFlowchart(source),size=figureSize(aspectRatio);
    const width=Math.max(24,(size.width-2*PADDING)*parseSizeRatio(options.layout?.width??options.width,parseSizeRatio(profile.figureWidth,1)));
    const height=Math.max(24,(size.height-2*PADDING)*parseSizeRatio(options.layout?.height??options.height,parseSizeRatio(profile.figureHeight,1)));
    const ox=(size.width-width)/2,oy=(size.height-height)/2,horizontal=["LR","RL"].includes(graph.direction),reverse=["BT","RL"].includes(graph.direction);
    const rank=ranks(graph),count=Math.max(...rank.values())+1,layers=Array.from({length:count},()=>[]);
    graph.nodes.forEach(n=>layers[rank.get(n.id)].push(n));
    const main=horizontal?width:height,cross=horizontal?height:width,ms=main/count,cs=cross/Math.max(...layers.map(l=>l.length));
    const cards=[],lines=[],labels=[],positions=new Map();
    layers.forEach((layer,r)=>layer.forEach((n,i)=>{
        const m=(reverse?count-r-1:r)*ms+ms/2,c=cross/2+(i-(layer.length-1)/2)*cs;
        const w=horizontal?ms*.65:cs*.72,h=horizontal?cs*.72:ms*.65;
        const x=ox+(horizontal?m:c)-w/2,y=oy+(horizontal?c:m)-h/2;
        let fontSize=Math.min(23,h/3,w/4),text;
        const inset=n.kind==="diamond"?.48:.82;
        do{context.font=fontSize+"px "+FONT_FAMILY;text=wrapText(context,n.label,w*inset);if(text.length*fontSize*1.25<=h*inset)break;fontSize*=.8;}while(fontSize>.01);
        const card={x,y,width:w,height:h,kind:n.kind,lines:text,fontSize,textPadding:w*.08,...getCardColors(options.color,graph.nodes.indexOf(n),graph.nodes.length,false)};
        cards.push(card);positions.set(n.id,card);
    }));
    function seg(x1,y1,x2,y2,arrow=false){if(Math.hypot(x2-x1,y2-y1)>.001)lines.push(connector(x1,y1,x2,y2,arrow));}
    function boundary(a,dx,dy){
        const rx=a.width/2,ry=a.height/2;
        const t=a.kind==="diamond"?1/(Math.abs(dx)/rx+Math.abs(dy)/ry):a.kind==="ellipse"?1/Math.hypot(dx/rx,dy/ry):1/Math.max(Math.abs(dx)/rx,Math.abs(dy)/ry);
        return [a.x+rx+dx*t,a.y+ry+dy*t];
    }
    graph.edges.forEach((e,i)=>{
        const a=positions.get(e.from),b=positions.get(e.to),ax=a.x+a.width/2,ay=a.y+a.height/2,bx=b.x+b.width/2,by=b.y+b.height/2;
        let lx=(ax+bx)/2,ly=(ay+by)/2;
        if(e.from===e.to||rank.get(e.to)<=rank.get(e.from)){
            if(horizontal){const g=oy+height-Math.min(3+i%4,height*.03),s=ax-a.width*.2,t=bx+b.width*.2;seg(s,a.y+a.height,s,g);seg(s,g,t,g);seg(t,g,t,b.y+b.height,e.arrow);lx=(s+t)/2;ly=g-6;}
            else{const g=ox+width-Math.min(3+i%4,width*.03),s=ay-a.height*.2,t=by+b.height*.2;seg(a.x+a.width,s,g,s);seg(g,s,g,t);seg(g,t,b.x+b.width,t,e.arrow);lx=g-16;ly=(s+t)/2;}
        }else{
            const dx=bx-ax,dy=by-ay,[x1,y1]=boundary(a,dx,dy),[x2,y2]=boundary(b,-dx,-dy);
            seg(x1,y1,x2,y2,e.arrow);lx=(x1+x2)/2;ly=(y1+y2)/2;
        }
        if(e.label){
            const fs=Math.min(12,ms*.18,cs*.18);context.font=fs+"px "+FONT_FAMILY;
            const w=Math.min(width*.35,Math.max(fs*2,context.measureText(e.label).width+6)),text=wrapText(context,e.label,Math.max(.1,w-4)),h=Math.min(height,text.length*fs*1.25+2);
            labels.push({x:Math.max(ox,Math.min(ox+width-w,lx-w/2)),y:Math.max(oy,Math.min(oy+height-h,ly-h/2)),width:w,height:h,fill:"ffffff",lines:text,fontSize:fs,textColor:"465362",textPadding:2});
        }
    });
    return {...size,aspectRatio,fontFace:FONT_FACE,title:"",labels:graph.nodes.map(n=>n.label),graph,shapes:[...lines,...cards,...labels]};
}
