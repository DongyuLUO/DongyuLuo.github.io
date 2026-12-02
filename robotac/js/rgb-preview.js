// Presentation only. Keep the solver image, mechanics and exported PNG untouched.
export function nativeClarity(src, dst, w, h) {
  dst.set(src);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = (y * w + x) * 4, v = w * 4;
    let gx = 0, gy = 0;
    for (let c = 0; c < 3; c++) {
      const k = i + c;
      gx = Math.max(gx, Math.abs(src[k + 4] - src[k - 4]));
      gy = Math.max(gy, Math.abs(src[k + v] - src[k - v]));
    }
    const contrast = Math.max(gx, gy);
    if (contrast <= 12) continue; // Do not amplify low-contrast reference texture.
    const step = gx >= gy ? 4 : v;
    const amount = .40 * Math.min(1, (contrast - 12) / 28);
    for (let c = 0; c < 3; c++) {
      const k = i + c, a = src[k - step], b = src[k + step], m = src[k];
      // Only steepen monotonic edges, never add bright/dark rims or alter extrema.
      if ((a - m) * (b - m) >= 0) continue;
      dst[k] = Math.max(Math.min(a, b), Math.min(Math.max(a, b), m + amount * (m - (a + b) * .5)));
    }
  }
}

function edgeSample(a, b, c, d, t, clear) {
  if (!clear) return b + (c - b) * t;
  const u = t * t, v = u * t;
  const m0 = (c - a) * .5, m1 = (d - b) * .5;
  const value = (2*v-3*u+1)*b + (v-2*u+t)*m0 + (-2*v+3*u)*c + (v-u)*m1;
  return Math.max(Math.min(b, c), Math.min(Math.max(b, c), value));
}

// Pixel-center aligned separable 2x reconstruction, clamped to the local sample range.
export function enlargeRGB(src, dst, w, h, clear, tmp = new Float32Array(w*h*8)) {
  const sw = w * 2;
  for (let y=0;y<h;y++) for (let j=0;j<sw;j++) {
    const pos = j*.5-.25, i = Math.floor(pos), t = pos-i;
    const p = k => (y*w + Math.max(0,Math.min(w-1,k)))*4;
    const a=p(i-1), b=p(i), c=p(i+1), d=p(i+2), o=(y*sw+j)*4;
    for(let k=0;k<3;k++) tmp[o+k]=edgeSample(src[a+k],src[b+k],src[c+k],src[d+k],t,clear);
  }
  for (let j=0;j<h*2;j++) {
    const pos=j*.5-.25, i=Math.floor(pos), t=pos-i;
    const p=k=>Math.max(0,Math.min(h-1,k))*sw*4;
    const a=p(i-1), b=p(i), c=p(i+1), d=p(i+2);
    for(let x=0;x<sw*4;x+=4) {
      const o=j*sw*4+x;
      for(let k=0;k<3;k++) dst[o+k]=edgeSample(tmp[a+x+k],tmp[b+x+k],tmp[c+x+k],tmp[d+x+k],t,clear);
      dst[o+3]=255;
    }
  }
}

export function bindRGBPreview(canvas, trigger, dialog, detail, mode) {
  const w=canvas.width, h=canvas.height;
  const original=canvas.ownerDocument.createElement('canvas');
  original.width=w; original.height=h;
  const raw=original.getContext('2d'), live=canvas.getContext('2d'), inspect=detail.getContext('2d');
  const clear=live.createImageData(w,h), snap=live.createImageData(w,h);
  const enlarged=live.createImageData(w*2,h*2), tmp=new Float32Array(w*h*8);
  let valid=false,clarity=true;
  const refresh=()=>{
    const isRaw=mode.value==='native';
    detail.width=isRaw?w:w*2; detail.height=isRaw?h:h*2;
    if(isRaw) inspect.putImageData(snap,0,0);
    else {
      const sharp=mode.value==='clear';
      if(sharp) nativeClarity(snap.data,clear.data,w,h);
      enlargeRGB(sharp?clear.data:snap.data,enlarged.data,w,h,sharp,tmp);
      inspect.putImageData(enlarged,0,0);
    }
  };
  trigger.addEventListener('click',()=>{
    if(!valid) return;
    snap.data.set(raw.getImageData(0,0,w,h).data);
    refresh(); dialog.showModal();
  });
  mode.addEventListener('change',refresh);
  const target={
    createImageData:(width,height)=>raw.createImageData(width,height),
    putImageData:(img,x,y)=>{
      raw.putImageData(img,x,y);
      if(clarity) {
        nativeClarity(img.data,clear.data,w,h);
        live.putImageData(clear,0,0);
      } else live.putImageData(img,x,y);
      valid=true;
    },
  };
  return {original,target,setClarity(enabled){clarity=!!enabled;}};
}
