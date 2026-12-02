// A real watertight contact mesh is always used for depth and marker simulation.
// The supplied red/gold/black artwork is a display-only finish on its top face.
let image;
export function makeUMDMarkMaterials(THREE, low, url){
  if(!image){
    image=new THREE.TextureLoader().load(url);
    image.colorSpace=THREE.SRGBColorSpace;
    image.anisotropy=4;
  }
  const Mat=low?THREE.MeshLambertMaterial:THREE.MeshStandardMaterial;
  const finish=low?{}:{roughness:.38,metalness:.06};
  return [
    new Mat({color:0x26242a,side:THREE.DoubleSide,...finish}),
    new Mat({color:0xffffff,map:image,side:THREE.DoubleSide,...finish})
  ];
}
export function applyUMDFaceUV(THREE,geometry){
  const a=geometry.getAttribute('position'), uv=new Float32Array(2*a.count);
  for(let i=0;i<a.count;i++){
    uv[2*i]=.5+a.getX(i)/15.0;
    uv[2*i+1]=.5+a.getY(i)/14.486301369863012;
  }
  geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  geometry.clearGroups();
  let start=0,last=-1;
  for(let i=0;i<a.count;i+=3){
    const top=Math.min(a.getZ(i),a.getZ(i+1),a.getZ(i+2))>2.27?1:0;
    if(last>=0&&top!==last){geometry.addGroup(start,i-start,last);start=i;}
    last=top;
  }
  if(last>=0)geometry.addGroup(start,a.count-start,last);
}
