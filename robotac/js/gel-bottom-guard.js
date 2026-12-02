// Scene coordinates are meters in the gel frame. The active pad matches the solver grid.
export const PAD_X = .0125, PAD_Y = .01025, GEL_BASE = .0045;
const STOP_Z = -GEL_BASE + .000001;
const sides = [[0,PAD_X,1],[0,-PAD_X,-1],[1,PAD_Y,1],[1,-PAD_Y,-1]];

export function meshBottomLift(tris,mat) {
  if(!tris?.length)return 0;
  const {R,tx,ty,tz}=mat;
  let bottom=STOP_Z;
  for(let i=0;i<tris.length;i+=9){
    const z=[];
    for(let j=i;j<i+9;j+=3)z.push(R[6]*tris[j]+R[7]*tris[j+1]+R[8]*tris[j+2]+tz);
    if(Math.min(z[0],z[1],z[2])>=bottom)continue;
    let poly=z.map((zz,k)=>{
      const p=i+3*k,x=tris[p],y=tris[p+1],z=tris[p+2];
      return [R[0]*x+R[1]*y+R[2]*z+tx,R[3]*x+R[4]*y+R[5]*z+ty,zz];
    });
    for(const [ax,edge,sign] of sides){
      if(!poly.length)break;
      const next=[];
      for(let k=0;k<poly.length;k++){
        const a=poly[k],b=poly[(k+1)%poly.length],da=(a[ax]-edge)*sign,db=(b[ax]-edge)*sign;
        if(da<=0)next.push(a);
        if((da<=0)!==(db<=0)){
           const t=da/(da-db);
           next.push(a.map((v,j)=>v+(b[j]-v)*t));
        }
      }
      poly=next;
    }
    for(const p of poly)bottom=Math.min(bottom,p[2]);
  }
  return STOP_Z-bottom;
}

export function liftAboveBase(mat,tris) {
  const lift=meshBottomLift(tris,mat);
  return {lift,pose:lift>0?{...mat,tz:mat.tz+lift}:mat};
}
