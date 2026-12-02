(() => {
  const el=document.querySelector('#manipulation-replay');
  if(!el)return;
  const assetRoot=new URL('assets/task-replay/',document.baseURI);
  const $=q=>el.querySelector(q), video=$('.rt-task-video'), picker=$('.rt-task-pick'), mode=$('.rt-task-mode');
  const play=$('.rt-task-play'), restart=$('.rt-task-restart'), desc=$('.rt-task-caption');
  const grip=$('.rt-task-grip'), gripVideo=$('.rt-task-grip-video');
  const legacy=[$('.rt-task-mode-control'),$('.rt-task-grid'),$('.rt-task-footer')];
  const gripId='bottle-cap-grip';
  const panels=Array.from(el.querySelectorAll('canvas')).map(c=>[c,c.getContext('2d',{alpha:false})]);
  let fb=null, poster=null, shown=null, task=null, generation=0, visible=false, wanted=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  function paint(src){
    if(!src)return;
    shown=src;
    for(const [c,ctx] of panels){
      const crops={action:[0,0,848,480],depth:[848,0,320,240],markers:[1168,0,320,240],rgb:[mode.value==='marked'?848:1168,240,320,240]};
      ctx.drawImage(src,...crops[c.dataset.view],0,0,c.width,c.height);
    }
  }
  function displayed(){return video.readyState>=2 && task && video.currentSrc.endsWith('/'+task.src)?video:poster}
  function watch(){
    if(fb!==null)return;
    const newFrame=()=>{fb=null;if(video.paused)return;paint(video);watch()};
    fb=video.requestVideoFrameCallback?video.requestVideoFrameCallback(newFrame):requestAnimationFrame(newFrame);
  }
  function tryPlay(){
    if(task&&wanted&&visible&&!document.hidden)video.play().catch(()=>{play.textContent='Play'});
  }
  video.addEventListener('play',()=>{play.textContent='Pause';watch()});
  video.addEventListener('pause',()=>{play.textContent='Play';if(fb!==null){if(video.cancelVideoFrameCallback)video.cancelVideoFrameCallback(fb);else cancelAnimationFrame(fb);fb=null}});
  video.addEventListener('loadeddata',()=>{if(wanted){paint(video);tryPlay()}else if(!poster)paint(video)});
  video.addEventListener('seeked',()=>{if(video.readyState>=2)paint(video)});
  video.addEventListener('error',()=>{if(task)desc.textContent=task.description+' Playback could not load.'});
  mode.addEventListener('change',()=>paint(shown||displayed()));
  play.addEventListener('click',()=>{wanted=video.paused;if(wanted)tryPlay();else video.pause();});
  restart.addEventListener('click',()=>{video.currentTime=0;paint(displayed());tryPlay();});
  const visibility=()=>{if(visible&&!document.hidden)tryPlay();else{video.pause();gripVideo.pause()}};
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;visibility()},{threshold:.05}).observe(el);
  document.addEventListener('visibilitychange',()=>{visibility();if(document.hidden)gripVideo.pause()});
  fetch(new URL('manifest.json',assetRoot)).then(r=>{if(!r.ok)throw Error('manifest');return r.json()}).then(({tasks})=>{
    picker.replaceChildren(new Option('Bottle Cap Grip',gripId),...tasks.filter(t=>t.id!=='bottle-cap-twist').map(t=>new Option(t.label,t.id)));
    function change(){
      const token=++generation;
      const compare=picker.value===gripId;
      grip.hidden=!compare; legacy.forEach(node=>{node.hidden=compare});
      if(compare){ task=null;video.pause();return; }
      gripVideo.pause();
      task=tasks.find(t=>t.id===picker.value);
      if(!task)return;
      desc.textContent=task.description;poster=null;shown=null;
      const img=new Image();
      img.onload=()=>{if(token!==generation)return;poster=img;if(video.paused&&video.currentTime===0)paint(img)};
      img.src=new URL(task.poster,assetRoot).href;
      video.pause();video.src=new URL(task.src,assetRoot).href;video.load();tryPlay();
    }
    picker.addEventListener('change',change);change();
  }).catch(()=>{picker.disabled=true;desc.textContent='The task examples could not be loaded.';});
})();
