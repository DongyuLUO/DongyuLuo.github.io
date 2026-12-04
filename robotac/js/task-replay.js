(() => {
  const el=document.querySelector('#manipulation-replay');
  if(!el)return;
  const assetRoot=new URL('assets/task-replay/',document.baseURI);
  const $=q=>el.querySelector(q), video=$('video'), picker=$('.rt-task-pick'), mode=$('.rt-task-mode');
  const play=$('.rt-task-play'), restart=$('.rt-task-restart'), desc=$('.rt-task-caption');
  const panels=Array.from(el.querySelectorAll('canvas')).map(c=>[c,c.getContext('2d',{alpha:false})]);
  const action=$('canvas[data-view=action]'), actionCtx=action.getContext('2d',{alpha:false});
  const signals=$('.rt-task-signals');
  const grid=$('.rt-task-grid');
  const dualPanels=[];
  const dualGroups=['left','right'].map(side=>{
    const group=document.createElement('div');
    group.className='rt-task-dual-stack rt-task-dual-'+side;
    group.hidden=true;
    group.setAttribute('role','group');
    const arm=side==='left'?'Left Arm':'Right Arm';
    group.setAttribute('aria-label',arm+' tactile channels');
    const heading=document.createElement('h3');
    heading.textContent=arm;
    group.append(heading);
    for(const [name,label] of [['depth','Depth'],['markers','Markers'],['rgb','Tactile RGB']]){
      const row=document.createElement('figure');
      const caption=document.createElement('figcaption');
      const canvas=document.createElement('canvas');
      caption.textContent=label;
      canvas.width=320;canvas.height=240;
      canvas.dataset.view=side+'-'+name;
      canvas.setAttribute('role','img');
      canvas.setAttribute('aria-label',arm+' '+label);
      row.append(caption,canvas);group.append(row);
      dualPanels.push([canvas,canvas.getContext('2d',{alpha:false})]);
    }
    grid.append(group);
    return group;
  });
  const atlas={width:action.width,height:action.height,label:action.getAttribute('aria-label')};
  const finalFrame=document.createElement('canvas'),finalCtx=finalFrame.getContext('2d',{alpha:false});
  const dwellMs=900;
  let fb=null, requestedVideoFrame=false, poster=null, shown=null, task=null, generation=0, visible=false;
  let wanted=!matchMedia('(prefers-reduced-motion: reduce)').matches, hold=null;
  video.loop=false;
  function isCurrentVideo(){
    return task && video.currentSrc===new URL(task.src,assetRoot).href && video.readyState>=2;
  }
  function applyLayout(next){
    const paired=next.layout==='paired-rgb',dual=next.layout==='dual-arm-atlas';
    el.classList.toggle('rt-task-paired-rgb',paired);
    el.classList.toggle('rt-task-dual-arm',dual);
    for(const group of dualGroups)group.hidden=!dual;
    signals.hidden=paired||dual;
    mode.disabled=paired||dual;
    const [width,height]=dual?next.crops.action.slice(2):paired?[next.width,next.height]:[atlas.width,atlas.height];
    if(action.width!==width)action.width=width;
    if(action.height!==height)action.height=height;
    action.setAttribute('aria-label',paired?'Robot manipulation and synchronized tactile RGB':atlas.label);
  }
  function paint(src){
    if(!src)return;
    shown=src;
    if(task?.layout==='dual-arm-atlas'){
      actionCtx.drawImage(src,...task.crops.action,0,0,action.width,action.height);
      for(const [canvas,ctx] of dualPanels)ctx.drawImage(src,...task.crops[canvas.dataset.view],0,0,canvas.width,canvas.height);
      return;
    }
    if(task?.layout==='paired-rgb'){
      actionCtx.drawImage(src,0,0,action.width,action.height);
      return;
    }
    for(const [c,ctx] of panels){
      const crops={action:[0,0,848,480],depth:[848,0,320,240],markers:[1168,0,320,240],rgb:[mode.value==='marked'?848:1168,240,320,240]};
      ctx.drawImage(src,...crops[c.dataset.view],0,0,c.width,c.height);
    }
  }
  function setRate(t){
    const speed=1;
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
    hold={remaining:task?.id==='peg-insertion'?250:dwellMs,started:0,timer:null};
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
  fetch(new URL('manifest.json?v=20-peg-moving-dots',assetRoot)).then(r=>{if(!r.ok)throw Error('manifest');return r.json()}).then(({tasks})=>{
    const defaultId='steel-bead-pour';
    const featured=tasks.find(t=>t.id===defaultId);
    const orderedTasks=featured?[featured,...tasks.filter(t=>t.id!==defaultId)]:tasks;
    picker.replaceChildren(...orderedTasks.map(t=>new Option(t.label,t.id)));
    const requestedTask=new URL(document.URL).searchParams.get('task');
    if(tasks.some(t=>t.id===requestedTask))picker.value=requestedTask;
    function change(){
      const next=tasks.find(t=>t.id===picker.value);
      if(!next)return;
      const token=++generation;
      stopWatch();clearHold();video.pause();task=next;applyLayout(next);setRate(0);
      desc.textContent='';poster=null;shown=null;
      const img=new Image();
      img.onload=()=>{if(token!==generation)return;poster=img;if(video.paused&&video.currentTime===0&&!hold)paint(img)};
      img.src=new URL(task.poster,assetRoot).href;
      video.src=new URL(task.src,assetRoot).href;video.load();reconcile();
    }
    picker.addEventListener('change',change);change();
  }).catch(()=>{picker.disabled=true;desc.textContent='The task examples could not be loaded.';});
})();
