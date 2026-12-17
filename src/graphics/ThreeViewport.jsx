import {useEffect,useRef,useState} from 'react';
import {ACESFilmicToneMapping,WebGLRenderer} from 'three';
import './exhibits.css';

function disposeScene(scene){
 const resources=new Set();
 scene.traverse(node=>{
  if(node.isInstancedMesh)resources.add(node);
  if(node.geometry)resources.add(node.geometry);
  for(const material of [].concat(node.material??[])){
   resources.add(material);
   for(const value of Object.values(material))if(value?.isTexture)resources.add(value);
  }
 });
 resources.forEach(resource=>resource.dispose());
}

/** The renderer owns presentation state only. Models enter as read-only scene inputs. */
export default function ThreeViewport({build,inputs,fallback,unavailable=fallback,className='',label,onPresented}){
 const host=useRef(null), latest=useRef(inputs), wake=useRef(null);
 const [status,setStatus]=useState('pending');
 useEffect(()=>{
  if(status!=='pending')onPresented?.(true);
 },[status,onPresented]);
 useEffect(()=>{
  latest.current=inputs;
  wake.current?.();
 },[inputs]);

 useEffect(()=>{
  const element=host.current;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const pointer={x:0,y:0,active:false};
  let renderer, exhibit, frame=0, last=0, width=1, height=1, quality=1, slow=0, visible=false, failed=false;
  let canvas, down;
  const enqueue=()=>{if(visible&&!document.hidden&&!frame&&!failed&&renderer)frame=requestAnimationFrame(render);};
  const resize=()=>{
   const box=element.getBoundingClientRect();
   width=Math.max(1,box.width);
   height=Math.max(1,box.height);
   if(!renderer)return;
   const maxDensity=Math.min(devicePixelRatio||1,width<600?1.25:1.55,Math.sqrt(1400000/(width*height)));
   renderer.setPixelRatio(maxDensity*quality);
   renderer.setSize(width,height,false);
   exhibit.resize?.(width,height);
   enqueue();
  };
  function render(now){
   frame=0;
   if(!visible||document.hidden||failed)return;
   const dt=last?Math.min(.06,(now-last)/1000):1/60;
   last=now;
   const start=performance.now();
   const moving=exhibit.draw(latest.current,{dt,now:now/1000,width,height,pointer,
    dark:document.documentElement.dataset.theme==='dark',reduced:motion.matches});
   renderer.render(exhibit.scene,exhibit.camera);
   slow=performance.now()-start>15?slow+1:Math.max(0,slow-1);
   if(slow>=8&&quality>.61){quality*=.8;slow=0;resize();}
   if(moving&&!motion.matches)enqueue();
  }
  function fail(event){
   event?.preventDefault();
   failed=true;
   cancelAnimationFrame(frame);
   setStatus('fallback');
   canvas?.remove();
  }
  function move(event){
   const box=canvas.getBoundingClientRect();
   pointer.x=2*(event.clientX-box.left)/box.width-1;
   pointer.y=1-2*(event.clientY-box.top)/box.height;
   pointer.active=event.pointerType!=='touch';
   enqueue();
  }
  function leave(){pointer.active=false;enqueue();}
  function press(event){down=[event.clientX,event.clientY];}
  function release(event){
   if(!down||Math.hypot(down[0]-event.clientX,down[1]-event.clientY)>8)return;
   move(event);
   exhibit.pick?.(pointer,latest.current);
  }
  function setup(){
   try{
    canvas=document.createElement('canvas');
    canvas.setAttribute('aria-hidden','true');
    renderer=new WebGLRenderer({canvas,alpha:true,antialias:devicePixelRatio<1.8,powerPreference:'low-power'});
    renderer.toneMapping=ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.25;
    exhibit=build(renderer);
    element.append(canvas);
    canvas.addEventListener('webglcontextlost',fail);
    canvas.addEventListener('pointermove',move);
    canvas.addEventListener('pointerleave',leave);
    canvas.addEventListener('pointerdown',press);
    canvas.addEventListener('pointerup',release);
    resize();
    setStatus('ready');
   }catch{fail();}
  }
  const observer=new IntersectionObserver(([entry])=>{
   visible=entry.isIntersecting;
   last=0;
   if(visible&&!renderer&&!failed)setup();
   if(visible)enqueue();
   else{cancelAnimationFrame(frame);frame=0;}
  },{rootMargin:'0px'});
  const sizes=new ResizeObserver(resize);
  const theme=new MutationObserver(enqueue);
  const wakeOnVisibility=()=>{last=0;enqueue();};
  wake.current=enqueue;
  observer.observe(element);
  sizes.observe(element);
  theme.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  motion.addEventListener('change',enqueue);
  document.addEventListener('visibilitychange',wakeOnVisibility);
  return ()=>{
   cancelAnimationFrame(frame);
   observer.disconnect();sizes.disconnect();theme.disconnect();
   document.removeEventListener('visibilitychange',wakeOnVisibility);
   motion.removeEventListener('change',enqueue);
   wake.current=null;
   canvas?.removeEventListener('webglcontextlost',fail);
   canvas?.remove();
   if(exhibit){disposeScene(exhibit.scene);exhibit.dispose?.();}
   renderer?.dispose();
   renderer?.forceContextLoss();
  };
 },[build]);

 const accessibleLabel=status==='ready'?label:undefined;
 return <div className={`three-viewport ${className}`} data-renderer={status} role={accessibleLabel?'img':undefined} aria-label={accessibleLabel}>
  <div className="three-surface" ref={host}/>
  {status==='fallback'?unavailable:status==='pending'?fallback:null}
 </div>;
}
