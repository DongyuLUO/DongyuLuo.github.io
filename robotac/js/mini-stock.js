export const STOCK_MINI={colors:[0xb9bdbe,0xc7ccce,0x24282a],world:0x66747b,floor:0x87949a};
export async function readStockMiniParts(url){
 const r=await fetch(url);if(!r.ok)throw Error('Official GelSight Mini CAD unavailable');
 const b=await r.arrayBuffer();if(b.byteLength<8)throw Error('Truncated CAD');
 const d=new DataView(b);if(d.getUint32(0,true)!==0x37345347||d.getUint32(4,true)!==3)throw Error('Expected three stock CAD parts');
 const p=[];let i=8;
 for(let n=0;n<3;n++){
  if(i+8>b.byteLength)throw Error('Truncated CAD part');
  const v=d.getUint32(i,true),f=d.getUint32(i+4,true);i+=8;
  if(v<3||f<3||f%3||i+24*v+4*f>b.byteLength)throw Error('Invalid CAD counts');
  const position=new Float32Array(b,i,3*v);i+=12*v;
  const normal=new Float32Array(b,i,3*v);i+=12*v;
  const index=new Uint32Array(b,i,f);i+=4*f;
  if(position.some(x=>!Number.isFinite(x))||normal.some(x=>!Number.isFinite(x))||index.some(x=>x>=v))throw Error('Invalid CAD samples');
  p.push({position,normal,index});
 }
 if(i!==b.byteLength)throw Error('Trailing CAD data');
 return p;
}
export function makeStockMiniGeometry(T,{position,normal,index}){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(position,3));g.setAttribute('normal',new T.BufferAttribute(normal,3));
 g.setIndex(new T.BufferAttribute(index,1));g.computeBoundingBox();return g;
}
export function makeStockMiniMaterials(T,low=false){
 const M=low?T.MeshLambertMaterial:T.MeshStandardMaterial;
 return STOCK_MINI.colors.map((color,i)=>new M({color,side:T.DoubleSide,...(low?{}:{metalness:[.19,.03,.04][i],roughness:[.43,.46,.41][i]})}));
}
export function expandStockMiniPart({position,normal,index}){
 const vertices=new Float32Array(index.length*3),normals=new Float32Array(vertices.length);
 for(let j=0;j<index.length;j++)for(let a=0;a<3;a++){vertices[j*3+a]=position[index[j]*3+a];normals[j*3+a]=normal[index[j]*3+a];}
 return {vertices,normals};
}
