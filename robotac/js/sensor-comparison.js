'use strict';
(()=>{
const root=document.querySelector('#sensor-comparison');if(!root)return;
const objects=Array.from(root.querySelectorAll('.rt-sensor-objects button'));
const speeds=Array.from(root.querySelectorAll('.rt-sensor-speeds button'));
let selected=objects[0].dataset.sensorObject, rate=1;
const play = root.querySelector('[data-sensor-play]');
const video = root.querySelector('[data-sensor-source]');
const status = root.querySelector('.rt-sensor-status');
const contexts = Array.from(root.querySelectorAll('canvas'), c=>c.getContext('2d',{ alpha:false }));
let revision=0, frameToken=null, mediaBegan=false;
let wantsPlayback=!matchMedia('(prefers-reduced-motion: reduce)').matches;

function draw(source){
  const width=source.videoWidth??source.naturalWidth, height=source.videoHeight??source.naturalHeight;
  if(width!==960||height!==480)return false;
  contexts.forEach((ctx,slot)=>ctx.drawImage(source,320*Math.floor(slot/2),240*(slot%2),320,240,0,0,320,240));
  return true;
}
function updateButton(){play.textContent=wantsPlayback?'Pause':'Play';}
function cancelFrame(){
  if(frameToken===null)return;
  if('cancelVideoFrameCallback' in video)video.cancelVideoFrameCallback(frameToken);
  else cancelAnimationFrame(frameToken);
  frameToken=null;
}
function queue(active){
  if(frameToken!==null||!wantsPlayback||video.paused||active!==revision)return;
  const callback=()=>{
    frameToken=null;
    if(active!==revision)return;
    if(video.readyState>=2 && draw(video))mediaBegan=true;
    queue(active);
  };
  frameToken='requestVideoFrameCallback' in video?video.requestVideoFrameCallback(callback):requestAnimationFrame(callback);
}
function syncPlayback(active){
  cancelFrame();
  if(!wantsPlayback){video.pause();updateButton();return;}
  updateButton();
  video.play().then(()=>queue(active)).catch((error)=>{
    if(active===revision&&wantsPlayback&&error.name!=='AbortError'){
      wantsPlayback=false;updateButton();
    }
  });
}
function load(){
  const active=++revision;
  cancelFrame();video.pause();mediaBegan=false;status.hidden=true;
  contexts.forEach(ctx=>{ctx.fillStyle='#edf1f7';ctx.fillRect(0,0,320,240);});
  const base='./assets/sensor-comparison-v2/'+(selected==='umd-m'?'umd-m-pedestal':selected);
  const still=new Image();
  still.onload=()=>{if(active===revision&&!mediaBegan)draw(still);};
  still.src=base+'.jpg';
  video.src=base+'.mp4';
  video.playbackRate=rate;
  syncPlayback(active);
}
play.addEventListener('click',()=>{wantsPlayback=!wantsPlayback;syncPlayback(revision);});
objects.forEach(button=>button.addEventListener('click',()=>{
  if(selected===button.dataset.sensorObject)return;
  selected=button.dataset.sensorObject;
  objects.forEach(o=>o.setAttribute('aria-pressed',String(o===button)));
  load();
}));
speeds.forEach(button=>button.addEventListener('click',()=>{
  rate=Number(button.dataset.sensorRate);video.playbackRate=rate;
  speeds.forEach(o=>o.setAttribute('aria-pressed',String(o===button)));
}));
video.addEventListener('error',()=>{status.textContent='The replay file could not be loaded.';status.hidden=false;});
load();

})();
