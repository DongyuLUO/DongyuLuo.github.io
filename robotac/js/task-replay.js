(() => {
  const el=document.querySelector('#manipulation-replay');
  if(!el)return;
  const assetRoot=new URL('assets/task-replay/',document.baseURI);
  const $=q=>el.querySelector(q), video=$('video'), picker=$('.rt-task-pick'), mode=$('.rt-task-mode');
  const play=$('.rt-task-play'), restart=$('.rt-task-restart'), desc=$('.rt-task-caption');
  const panels=Array.from(el.querySelectorAll('canvas')).map(c=>[c,c.getContext('2d',{alpha:false})]);
  const finalFrame=document.createElement('canvas'),finalCtx=finalFrame.getContext('2d',{alpha:false});
  const dwellMs=900;
  let fb=null, requestedVideoFrame=false, poster=null, shown=null, task=null, generation=0, visible=false;
  let wanted=!matchMedia('(prefers-reduced-motion: reduce)').matches, hold=null;
  video.loop=false;
  function isCurrentVideo(){
    return task && video.currentSrc===new URL(task.src,assetRoot).href && video.readyState>=2;
  }
  function paint(src){
    if(!src)return;
    shown=src;
    for(const [c,ctx] of panels){
      const crops={action:[0,0,848,480],depth:[848,0,320,240],markers:[1168,0,320,240],rgb:[mode.value==='marked'?848:1168,240,320,240]};
      ctx.drawImage(src,...crops[c.dataset.view],0,0,c.width,c.height);
    }
  }
  function setRate(t){
    const speed=task?.id==='peg-insertion'&&t>=2.55 ? 0.63 : 1;
    if(video.playbackRate!==speed)video.playbackRate=speed;
  }
  function stopWatch(){
    if(fb===null)return;
    if(requestedVideoFrame)video.cancelVideoFrameCallback(fb);else cancelAnimationFrame(fb);
    fb=null;
  }
  function watch(){
    if(fb!==null||video.paused||hold)return;
    const token=generation;
    const newFrame=(_,metadata)=>{
      fb=null;
      if(token!==generation||video.paused||hold||!isCurrentVideo())return;
      setRate(metadata?.mediaTime??video.currentTime);
      paint(video);watch();
    };
    requestedVideoFrame=typeof video.requestVideoFrameCallback==='function';
    fb=requestedVideoFrame?video.requestVideoFrameCallback(newFrame):requestAnimationFrame(newFrame);
  }
  function stopHoldClock(){
    if(!hold||hold.timer===null)return;
    clearTimeout(hold.timer);
    hold.remaining=Math.max(0,hold.remaining-(performance.now()-hold.started));
    hold.timer=null;
  }
  function clearHold(){
    stopHoldClock();hold=null;
    if(shown===finalFrame)shown=null;
  }
  function rewind(){
    clearHold();setRate(0);
    if(isCurrentVideo()){
      video.currentTime=0;
      if(!video.seeking)paint(video);
    }
    reconcile();
  }
  function canPlay(){return wanted&&visible&&!document.hidden;}
  function reconcile(){
    const active=canPlay();
    play.textContent=active&&task?'Pause':'Play';
    if(hold){
      if(!active){stopHoldClock();return;}
      if(hold.timer===null){
        const current=hold;
        current.started=performance.now();
        current.timer=setTimeout(()=>{if(hold===current&&canPlay())rewind();},current.remaining);
      }
      return;
    }
    if(!active){video.pause();return;}
    if(!isCurrentVideo()||video.ended)return;
    const token=generation;
    video.play().catch(err=>{
      if(token===generation&&canPlay()&&err.name!=='AbortError'){wanted=false;play.textContent='Play';}
    });
  }
  video.addEventListener('play',()=>{if(canPlay())watch();else video.pause();});
  video.addEventListener('pause',stopWatch);
  video.addEventListener('loadeddata',()=>{
    if(!isCurrentVideo())return;
    setRate(video.currentTime);
    if(wanted||!poster)paint(video);
    reconcile();
  });
  video.addEventListener('timeupdate',()=>{if(!hold&&isCurrentVideo())setRate(video.currentTime);});
  video.addEventListener('seeking',()=>{
    if(hold&&video.currentTime<video.duration-.02)clearHold();
    if(!hold)setRate(video.currentTime);
  });
  video.addEventListener('seeked',()=>{
    if(!isCurrentVideo()||hold)return;
    setRate(video.currentTime);paint(video);reconcile();
  });
  video.addEventListener('ended',()=>{
    if(hold||!isCurrentVideo()||!video.ended)return;
    stopWatch();
    finalFrame.width=video.videoWidth;finalFrame.height=video.videoHeight;
    finalCtx.drawImage(video,0,0);
    hold={remaining:dwellMs,started:0,timer:null};
    paint(finalFrame);reconcile();
  });
  video.addEventListener('error',()=>{
    clearHold();stopWatch();
    if(task)desc.textContent='Playback could not load.';
    wanted=false;reconcile();
  });
  mode.addEventListener('change',()=>paint(hold?finalFrame:shown||(isCurrentVideo()?video:poster)));
  play.addEventListener('click',()=>{wanted=!wanted;reconcile();});
  restart.addEventListener('click',rewind);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;reconcile();},{threshold:.05}).observe(el);
  document.addEventListener('visibilitychange',reconcile);
  fetch(new URL('manifest.json?v=7-wall-pivot',assetRoot)).then(r=>{if(!r.ok)throw Error('manifest');return r.json()}).then(({tasks})=>{
    picker.replaceChildren(...tasks.map(t=>new Option(t.label,t.id)));
    function change(){
      const next=tasks.find(t=>t.id===picker.value);
      if(!next)return;
      const token=++generation;
      stopWatch();clearHold();video.pause();task=next;setRate(0);
      desc.textContent='';poster=null;shown=null;
      const img=new Image();
      img.onload=()=>{if(token!==generation)return;poster=img;if(video.paused&&video.currentTime===0&&!hold)paint(img)};
      img.src=new URL(task.poster,assetRoot).href;
      video.src=new URL(task.src,assetRoot).href;video.load();reconcile();
    }
    picker.addEventListener('change',change);change();
  }).catch(()=>{picker.disabled=true;desc.textContent='The task examples could not be loaded.';});
})();
