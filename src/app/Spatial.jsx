import {useEffect,useRef} from 'react';

const points = Array.from({length:84}, (_,i)=>{
  const y = 1 - 2*(i+.5)/84;
  const r = Math.sqrt(1-y*y);
  const a = i * 2.399963;
  const d = .76 + .23*Math.sin(i*3.71);
  return [r*Math.cos(a)*d,y*d,r*Math.sin(a)*d];
});
const edges = points.flatMap((a,i)=>points.flatMap((b,j)=>
  j>i && Math.hypot(...a.map((v,k)=>v-b[k])) < .37 ? [[i,j]] : []));

function opticalField(ctx,cx,cy,scale,progress,dark) {
  ctx.save();
  ctx.translate(cx,cy);
  ctx.rotate(-.29);
  // The instrument rings frame the conceptual point and stay still as the network turns.
  const field=ctx.createRadialGradient(0,0,0,0,0,scale*1.34);
  field.addColorStop(0,dark?'#eab88718':'#f0ab6631');
  field.addColorStop(.48,dark?'#7b96b415':'#6f83ae16');
  field.addColorStop(1,'#7896b400');
  ctx.fillStyle=field;
  ctx.fillRect(-scale*1.34,-scale*1.34,scale*2.68,scale*2.68);
  for(const [radius,flatness,opacity] of [[.46,.76,.23],[.71,.79,.17],[1,.82,.25],[1.19,.83,.11]]) {
    ctx.strokeStyle=`rgba(${dark?'183,203,223':'64,78,121'},${opacity*(1-.55*progress)})`;
    ctx.lineWidth=1;
    ctx.beginPath();
    ctx.ellipse(0,0,radius*scale,radius*scale*flatness,0,0,Math.PI*2);
    ctx.stroke();
  }
  ctx.strokeStyle=dark?'#def0fd25':'#394b7727';
  ctx.beginPath();
  ctx.moveTo(-scale*1.27,0);
  ctx.lineTo(scale*1.27,0);
  ctx.moveTo(0,-scale*.99);
  ctx.lineTo(0,scale*.99);
  ctx.stroke();
  ctx.restore();
}

export default function Spatial({stage}) {
  const canvas=useRef(null);
  const target=useRef(stage), redraw=useRef(null);
  target.current=stage;
  useEffect(()=>redraw.current?.(),[stage]);
  useEffect(()=>{
    const node=canvas.current, ctx=node.getContext('2d');
    if(!ctx)return;
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    let width,height,frame,visible=false,angle=.4,progress=0,last=0,px=0,py=0;
    function render(now) {
      frame=0;
      const dt=Math.min(now-last,35)/1000;
      last=now;
      if(!media.matches) angle+=dt*.23;
      progress=media.matches?target.current:progress+(target.current-progress)*Math.min(1,dt*5);
      ctx.clearRect(0,0,width,height);
      const compact=width<=700;
      const scale=Math.min(compact?width:width*.68,height)*(compact?.43:.44);
      const cx=width*(compact?.52:.73),cy=height*(compact?.67:.49);
      const dark=document.documentElement.dataset.theme==='dark';
      opticalField(ctx,cx,cy,scale,Math.min(1,progress),dark);
      const yaw=angle+px*.55, tilt=.23+py*.38, cos=Math.cos(yaw), sin=Math.sin(yaw);
      const transformed=points.map(([x,y,z],i)=>{
        const depth=z*cos-x*sin, vertical=y*Math.cos(tilt)-depth*Math.sin(tilt);
        const dz=y*Math.sin(tilt)+depth*Math.cos(tilt);
        const local=Math.max(0,Math.min(1,progress*1.36-i/84));
        const perspective=2.8/(2.8-dz*local);
        return [cx+(x*cos+z*sin)*scale*perspective*local,cy+vertical*scale*perspective*local,dz,local];
      });
      ctx.lineWidth=.8;
      for(const [i,j] of edges){
        const [x,y,z,p]=transformed[i], [a,b,w,q]=transformed[j];
        const opacity=Math.min(p,q)*(.31+.13*(z+w));
        if(opacity<.012)continue;
        ctx.strokeStyle=`rgba(${dark?'168,213,211':'58,81,139'},${opacity})`;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke();
      }
      for(const [x,y,z,p] of transformed){
        if(p<.04) continue;
        const tone=z>.35?(dark?'252,206,168':'161,73,43'):(dark?'165,211,215':'61,83,145');
        ctx.fillStyle=`rgba(${tone},${p*.78})`;
        ctx.beginPath();ctx.arc(x,y,1+1.5*p*(z+1),0,Math.PI*2);ctx.fill();
      }
      const glow=scale*.34;
      const halo=ctx.createRadialGradient(cx,cy,1,cx,cy,glow);
      halo.addColorStop(0,dark?'#fff1d9':'#fff5ce');halo.addColorStop(.09,dark?'#ffd18bc2':'#c37024dd');
      halo.addColorStop(.36,'#dd845359');halo.addColorStop(1,'#dd845300');
      ctx.fillStyle=halo;ctx.fillRect(cx-glow,cy-glow,glow*2,glow*2);
      ctx.fillStyle=dark?'#fff2d9':'#fff4d6';ctx.beginPath();ctx.arc(cx,cy,compact?4:6,0,Math.PI*2);ctx.fill();
      if(!media.matches&&(progress>.002||target.current>0))schedule();
    }
    function schedule(){if(visible&&!document.hidden&&!frame)frame=requestAnimationFrame(render);}
    function resize(){
      const bounds=node.getBoundingClientRect(), dpr=Math.min(devicePixelRatio||1,1.5);
      width=bounds.width;height=bounds.height;
      node.width=Math.round(width*dpr);node.height=Math.round(height*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
      schedule();
    }
    const pointer=event=>{
      if(media.matches || event.pointerType==='touch')return;
      const bounds=node.getBoundingClientRect();
      px=(event.clientX-bounds.left)/width-.5;
      py=(event.clientY-bounds.top)/height-.5;
    };
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule();});
    const resizeObserver=new ResizeObserver(resize);
    const themeObserver=new MutationObserver(schedule);
    redraw.current=schedule;
    media.addEventListener("change",schedule);
    observer.observe(node);resizeObserver.observe(node);resize();
    themeObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    node.addEventListener('pointermove',pointer);
    document.addEventListener('visibilitychange',schedule);
    return ()=>{
      redraw.current=null;media.removeEventListener("change",schedule);
      cancelAnimationFrame(frame);observer.disconnect();resizeObserver.disconnect();themeObserver.disconnect();
      node.removeEventListener('pointermove',pointer);document.removeEventListener('visibilitychange',schedule);
      node.width=0;node.height=0;
    };
  },[]);
  return <canvas className="spatial-canvas" ref={canvas} aria-hidden="true"/>;
}
