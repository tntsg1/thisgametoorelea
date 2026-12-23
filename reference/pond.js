function lake(flood){
 const positions=[],indices=[],step=.12;
 for(let z=-6.2;z<8;z+=step)for(let x=-21;x<-1.35;x+=step){
  if(water.lakeD(x,z)>1.3&&(!flood||water.basinD(x,z)>1.3))continue;
  if(!flood&&water.dam.near(x,z).side<=0)continue;
  if(water.H(x,z)>(flood?52:51))continue;
  let i=positions.length/3;
  for(let [dx,dz] of [[0,0],[1,0],[1,1],[0,1]]){
   const p=$a(site,new zt(1000*(x+dx*step),0,-1000*(z+dz*step))).setLength(ba+.008);
   positions.push(p.x,p.y,p.z);
  }
  indices.push(i,i+1,i+2,i,i+2,i+3);
 }
 const g=new Te();g.setAttribute('position',new He(new Float32Array(positions),3));g.setIndex(indices);g.computeVertexNormals();
 const mesh=new Vt(g,material);group.add(mesh);return mesh;
}
const high=lake(true), low=lake(false);
const dam=strip(water.dam,()=>.055);dam.material=material.clone();dam.material.emissive.set(0xb8a68a);
const node=globe.hydro12;
globe.hydro12=(alt,ch)=>{
 node(alt,ch);high.visible=overflow.visible;low.visible=!high.visible;dam.visible=ch>=618;dam.material.opacity=material.opacity;
};
