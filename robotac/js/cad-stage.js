// Local CPU rasterizer for the single-file viewer. Retains every CAD triangle at all quality levels.
export function makeCadStage() {
  const surface = document.createElement('canvas'), ctx = surface.getContext('2d');
  let buffer, depth, w, h;
  const memo = new WeakMap();
  function normals(tris) {
    if (memo.has(tris)) return memo.get(tris);
    const byPosition = new Map(), keys = [], face = [];
    for (let i=0;i<tris.length;i+=9) {
      const ax=tris[i+3]-tris[i], ay=tris[i+4]-tris[i+1], az=tris[i+5]-tris[i+2];
      const bx=tris[i+6]-tris[i], by=tris[i+7]-tris[i+1], bz=tris[i+8]-tris[i+2];
      const nx=ay*bz-az*by, ny=az*bx-ax*bz, nz=ax*by-ay*bx, l=Math.hypot(nx,ny,nz)||1;
      const n=[nx/l,ny/l,nz/l]; face.push(n);
      for(let k=0;k<9;k+=3) {
        const key=[tris[i+k],tris[i+k+1],tris[i+k+2]].map(x=>Math.round(x*100)).join(':');
        keys.push(key); if(!byPosition.has(key)) byPosition.set(key,[]);
        byPosition.get(key).push(n);
      }
    }
    const out=new Float32Array(tris.length);
    for(let i=0;i<keys.length;i++){
      const n=face[Math.floor(i/3)]; let x=0,y=0,z=0;
      for(const m of byPosition.get(keys[i])) if(n[0]*m[0]+n[1]*m[1]+n[2]*m[2]>0.74){x+=m[0];y+=m[1];z+=m[2];}
      const l=Math.hypot(x,y,z)||1; out.set([x/l,y/l,z/l],i*3);
    }
    memo.set(tris,out); return out;
  }
  function begin(W,H,weak) {
    const s=Math.min(weak?0.53:1, (weak?580:1140)/Math.max(W,H));
    const nw=Math.max(1,Math.round(W*s)), nh=Math.max(1,Math.round(H*s));
    if(nw!==w || nh!==h) {
      w=surface.width=nw; h=surface.height=nh; buffer=ctx.createImageData(w,h); depth=new Float32Array(w*h);
    }
    buffer.data.fill(0); depth.fill(0);
    return [w/W,h/H];
  }
  function triangle(a,b,c,colors) {
    const ax=a[0],ay=a[1],bx=b[0],by=b[1],cx=c[0],cy=c[1];
    const denom=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
    if(Math.abs(denom)<1e-6)return;
    const x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))), x1=Math.min(w-1,Math.ceil(Math.max(ax,bx,cx)));
    const y0=Math.max(0,Math.floor(Math.min(ay,by,cy))), y1=Math.min(h-1,Math.ceil(Math.max(ay,by,cy)));
    const ia=1/a[2],ib=1/b[2],ic=1/c[2], pix=buffer.data;
    const [u,v,t]=colors, ux=(by-cy)/denom,vx=(cy-ay)/denom;
    for(let y=y0;y<=y1;y++){
      const dy=y+0.5-cy, dx=x0+0.5-cx;
      let A=ux*dx+(cx-bx)*dy/denom,B=vx*dx+(ax-cx)*dy/denom;
      for(let x=x0;x<=x1;x++,A+=ux,B+=vx){
        const C=1-A-B;
        if(A<-.00001||B<-.00001||C<-.00001) continue;
        const ar=A*ia,br=B*ib,cr=C*ic, iz=ar+br+cr,k=y*w+x;
        if(iz<=depth[k]) continue;
        depth[k]=iz; const j=k*4;
        pix[j]=(u[0]*ar+v[0]*br+t[0]*cr)/iz; pix[j+1]=(u[1]*ar+v[1]*br+t[1]*cr)/iz; pix[j+2]=(u[2]*ar+v[2]*br+t[2]*cr)/iz; pix[j+3]=255;
      }
    }
  }
  function shade(n,col) {
    const d=Math.max(0,-.40*n[0]-.45*n[1]+.80*n[2]);
    const e=Math.max(0,.76*n[0]+.40*n[1]+.50*n[2]);
    const s=Math.pow(Math.max(0,.15*n[0]-.55*n[1]+.82*n[2]),24)*32;
    return col.map((c,i)=>Math.min(255,c*(.58+.43*d+.18*e)+s*(i===2?1:.88)));
  }
  function solid(tris,xform,rotate,project,col,customNormals) {
    const ns=customNormals||normals(tris), bounds=[Infinity,Infinity,-Infinity,-Infinity];
    for(let i=0;i<tris.length;i+=9) {
      const ss=[], cc=[];
      for(let j=0;j<9;j+=3){
        const k=i+j,z=tris[k+2]; const s=project(xform([tris[k],tris[k+1],z]));
        if(!s)break;
        bounds[0]=Math.min(bounds[0],s[0]);bounds[1]=Math.min(bounds[1],s[1]);bounds[2]=Math.max(bounds[2],s[0]);bounds[3]=Math.max(bounds[3],s[1]);
        ss.push(s);cc.push(shade(rotate([ns[k],ns[k+1],ns[k+2]]),typeof col==='function'?col(z):col));
      }
      if(ss.length===3)triangle(ss[0],ss[1],ss[2],cc);
    }
    return bounds[0]===Infinity?null:bounds;
  }
  return { begin,triangle,solid,shade,normals,
    visible(x,y,z){ const k=Math.floor(y)*w+Math.floor(x); return x>=0&&x<w&&y>=0&&y<h && 1/z >= depth[k]-.00006; },
    paint(dest,W,H){ctx.putImageData(buffer,0,0); dest.drawImage(surface,0,0,W,H);}
  };
}


// GelSight Mini display cap: continuous optical face and three molded edge rings.
// X/Y dimensions follow the existing GelSight Mini CAD footprint in millimeters.
export const GEL_SHOULDERS = [[12.64,10.38,1.02,-0.48],[12.61,10.35,1.03,-2.95],[13.42,11.13,1.12,-4.12],[13.70,11.40,1.18,-4.46],[13.63,11.33,1.17,-5.15]];
export function gelOutline(u,v,w=12.20,h=9.96,r=.9) {
  const x=u*w, y=v*h, ax=Math.abs(x), ay=Math.abs(y);
  const dx=Math.max(0,ax-(w-r)),dy=Math.max(0,ay-(h-r)), d=Math.hypot(dx,dy);
  if(d<=r) return [x,y];
  return [Math.sign(x)*(Math.min(ax,w-r)+dx*r/d),Math.sign(y)*(Math.min(ay,h-r)+dy*r/d)];
}
export function gelPerimeter(nx,ny) {
  const q=[];
  for(let i=0;i<nx;i++) q.push(i);
  for(let j=1;j<ny;j++) q.push(j*nx+nx-1);
  for(let i=nx-2;i>=0;i--) q.push((ny-1)*nx+i);
  for(let j=ny-2;j>0;j--) q.push(j*nx);
  return q;
}

