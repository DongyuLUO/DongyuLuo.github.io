const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const hero=document.querySelector('#paper-hero-video'), toggle=document.querySelector('.paper-hero-toggle');
let heroWants=!reduced.matches,heroVisible=true;
function heroState(){
  toggle.textContent=heroWants?'Pause Background Video':'Play Background Video';
  if(heroWants&&heroVisible&&!document.hidden){
    if(!hero.src)hero.src='./assets/paper-home/hero-manipulation-25.mp4';
    hero.muted=true;hero.play().catch(()=>{});
  }else hero.pause();
}
toggle.addEventListener('click',()=>{heroWants=!heroWants;heroState();});
reduced.addEventListener('change',e=>{heroWants=!e.matches;heroState();});
new IntersectionObserver(([event])=>{heroVisible=event.isIntersecting;heroState();}).observe(hero);
document.addEventListener('visibilitychange',heroState);
const pipeline=document.querySelector('#pipeline');
if(pipeline){
  const video=pipeline.querySelector('video'), play=pipeline.querySelector('button'), empty=pipeline.querySelector('.paper-empty');
  const grid=pipeline.querySelector('.paper-key-views');
  const ctx=[...grid.querySelectorAll('canvas')].map(c=>c.getContext('2d',{alpha:false}));
  let visible=false,wants=!reduced.matches,frame=null,rvfc=false;
  function draw(src){
    if((src.videoWidth||src.naturalWidth)!==1280||(src.videoHeight||src.naturalHeight)!==960)return;
    ctx.forEach((c,i)=>c.drawImage(src,(i%2)*640,Math.floor(i/2)*480,640,480,0,0,640,480));
  }
  function label(){
    play.textContent=video.paused?'Play':'Pause';
    play.setAttribute('aria-label',(video.paused?'Play':'Pause')+' synchronized pipeline video');
  }
  function stop(){
    if(frame===null)return;
    rvfc?video.cancelVideoFrameCallback(frame):cancelAnimationFrame(frame);
    frame=null;
  }
  function tick(){
    if(frame!==null||video.paused)return;
    const callback=()=>{frame=null;if(video.readyState>=2)draw(video);tick();};
    rvfc=typeof video.requestVideoFrameCallback==='function';
    frame=rvfc?video.requestVideoFrameCallback(callback):requestAnimationFrame(callback);
  }
  function reconcile(){
    if(visible&&!document.hidden&&wants){
      if(!video.hasAttribute('src'))video.src=video.dataset.video;
      video.play().catch(label);
    }else video.pause();
  }
  play.addEventListener('click',()=>{wants=video.paused;reconcile();});
  video.addEventListener('loadeddata',()=>draw(video));
  video.addEventListener('playing',()=>{draw(video);label();tick();});
  video.addEventListener('pause',()=>{stop();label();});
  video.addEventListener('error',()=>{stop();play.disabled=true;empty.hidden=false;label();});
  document.addEventListener('visibilitychange',reconcile);
  reduced.addEventListener('change',e=>{wants=!e.matches;reconcile();});
  const poster=new Image();
  poster.onload=()=>{if(video.readyState<2)draw(poster);};
  new IntersectionObserver(([entry],observer)=>{if(entry.isIntersecting){poster.src=video.dataset.poster;observer.disconnect();}},{rootMargin:'200px'}).observe(grid);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;reconcile();},{threshold:0.1}).observe(grid);
}
const mount=document.querySelector('#studio-embed');
const cover=mount?.querySelector('.paper-studio-cover');
const trigger=cover?.querySelector('.paper-launch');
let studioFrame=null;
function closeStudio(){
 if(!studioFrame)return;
 studioFrame=null;
 mount.replaceChildren(cover);
 trigger.setAttribute('aria-expanded','false');
 trigger.focus({preventScroll:true});
}
function loadStudio(){
 if(!trigger||studioFrame)return;
 const bar=document.createElement('div');
 bar.className='paper-studio-toolbar';
 const collapse=document.createElement('button');
 collapse.type='button';collapse.textContent='Collapse Demo';
 collapse.setAttribute('aria-controls','robo-studio-frame');
 collapse.addEventListener('click',closeStudio);
 bar.append(collapse);
 const frame=document.createElement('iframe');
 frame.id='robo-studio-frame';
 frame.className='paper-studio-frame';
 frame.title='RoboTac Interactive Demo';
 frame.src='./demo.html?embed=1&v=stock-collapsible';
 trigger.setAttribute('aria-expanded','true');
 studioFrame=frame;
 mount.replaceChildren(bar,frame);
 collapse.focus({preventScroll:true});
}
window.addEventListener('message',e=>{
 const h=e.data?.height;
 if(studioFrame&&e.origin===location.origin&&e.source===studioFrame.contentWindow&&e.data?.type==='robotac:studio-size'&&Number.isFinite(h)&&h>=200&&h<=1800){
  const value=Math.ceil(h)+'px';
  if(studioFrame.style.height!==value)studioFrame.style.height=value;
 }
});
trigger?.addEventListener('click',loadStudio);
const openLinkedStudio=()=>{if(location.hash==='#studio-embed'&&trigger?.isConnected)loadStudio();};
openLinkedStudio();window.addEventListener('hashchange',openLinkedStudio);

const pairInitObserver=new IntersectionObserver(entries=>{
 for(const entry of entries)if(entry.isIntersecting){pairInitObserver.unobserve(entry.target);initComparison(entry.target);}
},{rootMargin:'200px 0px'});
let manifest;
async function initComparison(section){
 const kind=section.dataset.comparison,root='./assets/paper-home/';
 const viewer=section.querySelector('.paper-clip-media'), video=viewer.querySelector('video');
 const tabs=section.querySelector('.paper-clips'), controls=viewer.querySelector('.paper-pair-controls');
 const empty=viewer.querySelector('.paper-empty'), caption=section.querySelector('.paper-clip-caption');
 const play=controls.querySelector('.paper-pair-play'), scale=viewer.querySelector('.paper-pair-scale');
 const canvases=[...viewer.querySelectorAll('canvas')], contexts=canvases.map(c=>c.getContext('2d',{alpha:false}));
 let index=-1, cuts, visible=false, wants=!reduced.matches, frame=null, nativeFrame=false;
 function draw(media){
  if(!cuts||contexts.some(v=>!v))return;
  const W=media.videoWidth||media.naturalWidth,H=media.videoHeight||media.naturalHeight;
  if(!W||!H||cuts.some(([x,y,w,h])=>x+w>W||y+h>H))return;
  cuts.forEach(([x,y,w,h],i)=>{
   const c=canvases[i];
   if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
   contexts[i].drawImage(media,x,y,w,h,0,0,w,h);
  });
 }
 function stop(){
  if(frame===null)return;
  if(nativeFrame)video.cancelVideoFrameCallback(frame);else cancelAnimationFrame(frame);
  frame=null;
 }
 function next(){
  if(frame!==null||video.paused)return;
  nativeFrame=typeof video.requestVideoFrameCallback==='function';
  const tick=()=>{frame=null;if(!video.paused&&video.readyState>=2)draw(video);next();};
  frame=nativeFrame?video.requestVideoFrameCallback(tick):requestAnimationFrame(tick);
 }
 function label(){play.textContent=video.paused?'Play':'Pause';}
 function reconcile(){
  if(visible&&!document.hidden&&wants&&video.hasAttribute('src'))video.play().catch(label);
  else video.pause();
 }
 try{
   manifest??=fetch(root+'comparisons.json?v=title-case').then(r=>{if(!r.ok)throw new Error('Comparison manifest unavailable');return r.json();});
   const items=(await manifest)[kind];
   if(!items?.length)throw new Error('No verified clips');
   const defaults=kind==='taxim'?[[34,50,424,318],[502,50,424,318]]:[[26,82,640,480],[694,82,640,480],[26,614,640,480],[694,614,640,480]];
   function select(i){
     const record=items[i];index=i;
     for (let j=0;j<tabs.children.length;j++)tabs.children[j].setAttribute('aria-pressed',String(i===j));
     video.pause();stop();empty.hidden=true;play.disabled=false;
     cuts=record.crops||defaults;
     for(const fig of viewer.querySelectorAll('.rgb-taxim-rt, .rgb-taxim-base, .rgb-rt')){
      fig.title=record.id==='umd-m'?'RGB with edge antialiasing; depth and marker data unchanged.':'';
     }
     if(cuts.length!==canvases.length)throw new Error('Invalid view count');
     const poster=new Image();
     poster.onload=()=>{if(index===i&&video.readyState<2)draw(poster);};
     if(record.poster)poster.src=root+record.poster;
     video.src=root+record.src;video.load();
     caption.textContent=record.note||'';
     if(scale){
       const values=record.arrowScale;
       scale.textContent=values?'Arrows: '+(values[0]===values[1]?values[0]+'×':'RoboTac '+values[0]+'× · HydroShear '+values[1]+'×'):'Arrows: shared 4×';
       const depth=viewer.querySelector('.paper-pair-depthscale');
       if(depth)depth.textContent='0–'+(record.depthScaleUm||1000).toLocaleString('en-US')+' µm';
     }
     label();reconcile();
   }
   items.forEach((record,i)=>{
     const b=document.createElement('button');b.type='button';b.textContent=record.label;
     b.addEventListener('click',()=>select(i));tabs.append(b);
   });
   play.addEventListener('click',()=>{wants=video.paused;reconcile();});
   controls.querySelectorAll('button[data-rate]').forEach(b=>b.addEventListener('click',()=>{
     video.playbackRate=+b.dataset.rate;video.defaultPlaybackRate=video.playbackRate;
     controls.querySelectorAll('button[data-rate]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
   }));
   video.addEventListener('loadeddata',()=>draw(video));
   video.addEventListener('playing',()=>{draw(video);label();next();});
   video.addEventListener('pause',()=>{stop();label();});
   video.addEventListener('error',()=>{stop();play.disabled=true;empty.hidden=false;label();});
   document.addEventListener('visibilitychange',reconcile);
   reduced.addEventListener('change',e=>{wants=!e.matches;reconcile();});
   new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;reconcile();}).observe(viewer.querySelector('.paper-pair-grid'));
   select(0);
 }catch(e){empty.hidden=false;console.warn(e);}
}
document.querySelectorAll('.paper-comparison').forEach(s=>pairInitObserver.observe(s));

const dual=document.querySelector('.paper-dual');
const wipe=dual.querySelector('.paper-wipe'), handle=wipe.querySelector('[role=slider]');
const source=wipe.querySelector('video'), motion=dual.querySelector('.paper-motion');
const views=[...wipe.querySelectorAll('canvas')].map(canvas=>canvas.getContext('2d',{alpha:false}));
let reveal=50, pointer=null, visible=false, intent=null, frame=null, onVideoFrame=false;
function setReveal(value){
 reveal=Math.max(0,Math.min(100,Math.round(value)));
 wipe.style.setProperty('--reveal',reveal+'%');
 handle.setAttribute('aria-valuenow',reveal);
 handle.setAttribute('aria-valuetext',reveal+'% marked, '+(100-reveal)+'% markerless');
}
function point(e){const r=wipe.getBoundingClientRect();if(r.width)setReveal(100*(e.clientX-r.left)/r.width);}
wipe.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0||pointer!==null)return;
 pointer=e.pointerId;wipe.setPointerCapture(pointer);
 if(!handle.contains(e.target))point(e);
});
wipe.addEventListener('pointermove',e=>{if(e.pointerId===pointer)point(e);});
wipe.addEventListener('pointerup',e=>{if(e.pointerId===pointer){point(e);pointer=null;}});
for(const name of ['pointercancel','lostpointercapture'])wipe.addEventListener(name,e=>{if(e.pointerId===pointer)pointer=null;});
handle.addEventListener('keydown',e=>{
 const n=e.shiftKey?10:2, keys={ArrowLeft:reveal-n,ArrowDown:reveal-n,ArrowRight:reveal+n,ArrowUp:reveal+n,Home:0,End:100};
 if(!(e.key in keys))return;
 e.preventDefault();setReveal(keys[e.key]);
});
function paint(){
 if(source.readyState<2||source.videoWidth!==640||source.videoHeight!==240||views.some(v=>!v))return;
 // Both views come from the same decoded frame.
 views[0].drawImage(source,320,0,320,240,0,0,440,330);
 views[1].drawImage(source,0,0,320,240,0,0,440,330);
 wipe.classList.add('has-frame');
}
function schedule(){
 if(source.paused||frame!==null)return;
 onVideoFrame=typeof source.requestVideoFrameCallback==='function';
 const tick=()=>{frame=null;paint();schedule();};
 frame=onVideoFrame?source.requestVideoFrameCallback(tick):requestAnimationFrame(tick);
}
function cancelFrame(){
 if(frame===null)return;
 if(onVideoFrame)source.cancelVideoFrameCallback(frame);else cancelAnimationFrame(frame);
 frame=null;
}
function motionState(){
 motion.textContent=source.paused?'▶':'Ⅱ';
 motion.setAttribute('aria-label',source.paused?'Play motion':'Pause motion');
 motion.title=motion.getAttribute('aria-label');
}
function reconcileDual(){
 if(visible&&!document.hidden&&(intent??!reduced.matches)){
   if(!source.hasAttribute('src'))source.src=source.dataset.motion;
   source.play().catch(motionState);
 }else source.pause();
}
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;reconcileDual();},{threshold:0.1}).observe(wipe);
document.addEventListener('visibilitychange',reconcileDual);
reduced.addEventListener('change',reconcileDual);
motion.addEventListener('click',()=>{intent=source.paused;reconcileDual();});
source.addEventListener('loadeddata',paint);
source.addEventListener('playing',()=>{paint();schedule();motionState();});
source.addEventListener('pause',()=>{cancelFrame();motionState();});
source.addEventListener('error',()=>{if(!source.hasAttribute('src'))return;cancelFrame();wipe.classList.remove('has-frame');motion.disabled=true;});
const choices=document.querySelector('.paper-dual-choices');
choices.addEventListener('click',e=>{
 const selected=e.target.closest('button[data-object]');
 if(!selected||selected.getAttribute('aria-pressed')==='true')return;
 const key=selected.dataset.object, root='./assets/paper-home/dual-'+key+(key==='umd-m'?'-refined':'');
 for(const b of choices.children)b.setAttribute('aria-pressed',String(b===selected));
 source.pause();cancelFrame();
 source.removeAttribute('src');source.load();
 wipe.classList.remove('has-frame');
 wipe.querySelector('img:not(.paper-wipe-marked)').src=root+'-markerless.jpg'+(key==='sphere'?'?v=sphere-loaded':key==='cross'?'?v=low-cross-v1':'');
 wipe.querySelector('img.paper-wipe-marked').src=root+'-marked.jpg'+(key==='sphere'?'?v=sphere-loaded':key==='cross'?'?v=low-cross-v1':'');
 source.dataset.motion=root+'-motion.mp4'+(key==='sphere'?'?v=sphere-loaded':key==='cross'?'?v=low-cross-v1':'');
 motion.disabled=false;motionState();reconcileDual();
});
setReveal(50);
