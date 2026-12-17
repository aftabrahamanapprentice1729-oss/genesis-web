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
      const scale=Math.min(width,height)*.39;
      const cx=width*.5, cy=height*.49;
      const gradient=ctx.createRadialGradient(cx,cy,0,cx,cy,scale*1.5);
      gradient.addColorStop(0,'#d8a98a28');gradient.addColorStop(.55,'#77b2b91c');gradient.addColorStop(1,'#77b2b900');
      ctx.fillStyle=gradient;ctx.fillRect(0,0,width,height);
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
        const opacity=Math.min(p,q)*(.22+.13*(z+w));
        if(opacity<.012)continue;
        ctx.strokeStyle=`rgba(168,213,211,${opacity})`;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.stroke();
      }
      for(const [x,y,z,p] of transformed){
        if(p<.04) continue;
        ctx.fillStyle=z>.35?`rgba(252,206,168,${p*.85})`:`rgba(165,211,215,${p*.65})`;
        ctx.beginPath();ctx.arc(x,y,1+1.5*p*(z+1),0,Math.PI*2);ctx.fill();
      }
      const halo=ctx.createRadialGradient(cx,cy,1,cx,cy,scale*.16);
      halo.addColorStop(0,'#ffe4bfc2');halo.addColorStop(.2,'#efba8260');halo.addColorStop(1,'#efba8200');
      ctx.fillStyle=halo;ctx.fillRect(cx-scale*.16,cy-scale*.16,scale*.32,scale*.32);
      ctx.fillStyle='#ffe8be';ctx.beginPath();ctx.arc(cx,cy,3.8,0,Math.PI*2);ctx.fill();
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
    redraw.current=schedule;
    media.addEventListener("change",schedule);
    observer.observe(node);resizeObserver.observe(node);resize();
    node.addEventListener('pointermove',pointer);
    document.addEventListener('visibilitychange',schedule);
    return ()=>{
      redraw.current=null;media.removeEventListener("change",schedule);
      cancelAnimationFrame(frame);observer.disconnect();resizeObserver.disconnect();
      node.removeEventListener('pointermove',pointer);document.removeEventListener('visibilitychange',schedule);
      node.width=0;node.height=0;
    };
  },[]);
  return <canvas className="spatial-canvas" ref={canvas} aria-hidden="true"/>;
}
