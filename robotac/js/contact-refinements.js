/* RoboTacOP pressure readout + pose-gated smooth sphere geometry for browser. */
const PRESSURE_N = 256, PRESSURE_AREA = PRESSURE_N ** 2;

// Port of the archived PressureOverlay: bonded layer, ν=.5, E=.3 MPa, h=4.5 mm.
// Zero padding prevents the edges of the physical pad from wrapping onto one another.
export class BondedNormalReadout {
  constructor(dx, dy) {
    const N=PRESSURE_N, count=PRESSURE_AREA;
    this.a=new Float64Array(count);this.b=new Float64Array(count);
    this.kR=new Float64Array(count);this.kI=new Float64Array(count);
    this.rev=new Uint16Array(N);this.cos=new Float64Array(N/2);this.sin=new Float64Array(N/2);
    for(let x=0;x<N;x++){
      let n=x,v=0;for(let b=1;b<N;b<<=1){v=(v<<1)|(n&1);n>>=1;}this.rev[x]=v;
      if(x<N/2){this.cos[x]=Math.cos(2*Math.PI*x/N);this.sin[x]=Math.sin(2*Math.PI*x/N);}
    }
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const kx=2*Math.PI*(x<N/2?x:x-N)/(N*dx),ky=2*Math.PI*(y<N/2?y:y-N)/(N*dy);
      const K=Math.hypot(kx,ky),q=.0045*K,i=y*N+x;
      if(q>0&&q<40){
        const k=(.0045**2)*(2*(1-.5**2)/300000)/(Math.cosh(q)**2+q*q);
        this.kR[i]=y===N/2?0:ky*k;this.kI[i]=x===N/2?0:-kx*k;
      }
    }
  }
  transform(inverse) {
    const N=PRESSURE_N, a=this.a,b=this.b, rev=this.rev, cs=this.cos,sn=this.sin;
    for(const stride of [1,N]) {
      const axisStride=stride===1?N:1;
      for(let line=0;line<N;line++){
        const start=line*axisStride;
        for(let x=0;x<N;x++)if(x<rev[x]){
          const i=start+x*stride,j=start+rev[x]*stride,t=a[i],u=b[i];a[i]=a[j];b[i]=b[j];a[j]=t;b[j]=u;
        }
        for(let span=2;span<=N;span*=2){
          const half=span/2,hop=N/span;
          for(let k=0;k<half;k++){
            const c=cs[k*hop],s=(inverse?1:-1)*sn[k*hop];
            for(let x=k;x<N;x+=span){
              const i=start+x*stride,j=i+half*stride;
              const u=c*a[j]-s*b[j],v=s*a[j]+c*b[j];
              a[j]=a[i]-u;b[j]=b[i]-v;a[i]+=u;b[i]+=v;
            }
          }
        }
      }
    }
  }
  displacement(engine,gxs,gys) {
    const {nx,ny,u,floor,ratio,kn}=engine,N=PRESSURE_N,a=this.a,b=this.b;
    const out=this.out??=new Float32Array(gxs.length*2);
    out.fill(0);a.fill(0);b.fill(0);
    const xoff=(N-nx)>>1,yoff=(N-ny)>>1;
    let active=false;
    for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
      const i=y*nx+x,h=u[i];
      if(!(floor[i]>0 && h<=floor[i]+1e-8))continue;
      const neighbors=u[y*nx+Math.max(0,x-1)]+u[y*nx+Math.min(nx-1,x+1)]+
        u[Math.max(0,y-1)*nx+x]+u[Math.min(ny-1,y+1)*nx+x];
      const p=kn*Math.max(0,h-ratio*(neighbors-4*h));
      a[(y+yoff)*N+x+xoff]=p;
      if(p>0)active=true;
    }
    if(!active)return out;
    this.transform(false);
    // Pack X and Y vector spectra into one complex inverse transform.
    for(let i=0;i<PRESSURE_AREA;i++){
      const x=a[i],y=b[i],r=this.kR[i],t=this.kI[i];a[i]=x*r-y*t;b[i]=x*t+y*r;
    }
    this.transform(true);
    const px=14000/PRESSURE_AREA;
    for(let m=0;m<gxs.length;m++){
      const x=Math.max(0,Math.min(nx-1.001,gxs[m])),y=Math.max(0,Math.min(ny-1.001,gys[m]));
      const j=Math.floor(x),k=Math.floor(y),fx=x-j,fy=y-k,i=(k+yoff)*N+j+xoff;
      const mix=d=>((d[i]*(1-fx)+d[i+1]*fx)*(1-fy)+(d[i+N]*(1-fx)+d[i+N+1]*fx)*fy)*px;
      out[2*m]=mix(a);out[2*m+1]=mix(b);
    }
    return out;
  }
}

// Certified against this preset's exact Float32 triangle stream, not its filename only.
// The fit uses the lower dome (z < 1 mm); the optical cap is disabled outside that support.
export const SPHERE_PRESET=Object.freeze({
  id:'drive_sphere',signatures:Object.freeze(['d8efe7d1']),cx:0,cy:0,r:0.0085,cap:0.007361215932167728,limit:.000600001,
});
const LEGACY_SHALLOW_CAP=Object.freeze({
  id:'drive_sphere',signatures:Object.freeze(['a531acf8']),cx:0,cy:0,r:0.008911842105263157,cap:0.0055,limit:.000600001,
});
const LEGACY_DOME=Object.freeze({
  id:'drive_sphere',signatures:Object.freeze(['99d22db0','a0676f75']),cx:-.000002676,cy:0,r:.010587518,cap:.004246,limit:.000600001,
});
export function spherePreset(tris,id) {
  if(id!==SPHERE_PRESET.id)return null;
  const bytes=new Uint8Array(tris.buffer,tris.byteOffset,tris.byteLength);
  let hash=2166136261;
  for(const byte of bytes)hash=Math.imul(hash^byte,16777619);
  const signature=(hash>>>0).toString(16).padStart(8,'0');
  return [SPHERE_PRESET,LEGACY_SHALLOW_CAP,LEGACY_DOME].find(p=>p.signatures.includes(signature))||null;
}
export function replaceCertifiedCap(engine,mat,out,cap) {
  const {R,tx,ty,tz}=mat,{nx,ny,dx,dy}=engine;
  if(!cap||Math.acos(Math.min(1,Math.max(-1,R[8])))>8*Math.PI/180)return null;
  const r=cap.r,cx=tx+R[0]*cap.cx+R[1]*cap.cy+R[2]*r,cy=ty+R[3]*cap.cx+R[4]*cap.cy+R[5]*r;
  const cz=tz+R[6]*cap.cx+R[7]*cap.cy+R[8]*r,indent=r-cz;
  if(!(indent>0&&indent<=cap.limit))return null;
  const reach=Math.sqrt(indent*(2*r-indent)),margin=2*Math.max(dx,dy);
  const tilt=Math.acos(Math.min(1,Math.max(-1,R[8])));
  if(tilt+Math.asin(reach/r)>=Math.asin((cap.cap-margin)/r))return null;
  if(Math.abs(cx)+reach+margin>(nx-1)*dx*.5||Math.abs(cy)+reach+margin>(ny-1)*dy*.5)return null;
  const envelope=cap.cap-margin;
  const ex=tx+R[0]*cap.cx+R[1]*cap.cy,ey=ty+R[3]*cap.cx+R[4]*cap.cy;
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)if(out[y*nx+x]>0){
    const gx=(x-(nx-1)*.5)*dx,gy=(y-(ny-1)*.5)*dy;
    if(out[y*nx+x]>cap.limit||Math.hypot(gx-ex,gy-ey)>envelope)return null;
  }
  const reach2=reach*reach;let any=false;
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
    const gx=(x-(nx-1)*.5)*dx-cx,gy=(y-(ny-1)*.5)*dy-cy,d=gx*gx+gy*gy;
    const v=d<reach2?Math.max(0,Math.sqrt(r*r-d)-cz):0;
    out[y*nx+x]=v;any=any||v>0;
  }
  return any;
}

