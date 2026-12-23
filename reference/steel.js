// Inferred works footprint on the western industrial parcel. One batch for each primitive.
function steelworks12(){
 const root=new ce(),matrix=new Le(),quat=new t1(),dims=new zt(),pos=new zt();
 root.name="力大无穷钢铁厂（推演）";root.position.set(-1084,0,-475);root.rotation.y=-.13;
 const boxes=[],tanks=[],paint=new jt({roughness:.8,metalness:.14});
 function part(x,y,z,w,h,d,color,yaw=0,roll=0,pitch=0,list=boxes){
  quat.setFromEuler(new Nn(pitch,yaw,roll));matrix.compose(pos.set(x,y,z),quat,dims.set(w,h,d));
  list.push([matrix.clone(),new Kt(color)]);
 }
 const round=(x,y,z,w,h,c)=>part(x,y,z,w,h,w,c,0,0,0,tanks);
 const dark=0x323e40,roof=0x6d7774,rust=0x954b30,cement=0xb3aca0;
 part(0,.17,0,122,.34,96,0x69665d);
 for(const z of [-18,12]){
  part(-14,7,z,81,14,25,0x8d7561);
  for(let k=-1;k<=1;k+=2){
   part(-14,15.35,z+k*6.5,83,.6,13.5,roof,0,0,k*.2);
   part(-14,10,z+k*12.55,80,2,.2,dark);
   for(let x=-53;x<27;x+=5)part(x,7,z+k*12.7,.42,14,.5,cement);
  }
  for(let x=-50;x<25;x+=9)part(x,16.9,z,6,.7,2,cement);
  part(26.7,4,z,1,8,8,dark);
 }
 for(let k=0;k<3;k++){
  let x=32+10*k;
  round(x,22,-26,4,44,rust);
  for(let y=31;y<45;y+=6)round(x,y,-26,4.1,2.7,cement);
  round(x,44,-26,3.75,.4,dark);
  round(x,9,-7,8,18,roof);round(x,18,-7,8.4,.9,cement);
  for(let y of [4,9,14])round(x,y,-7,8.2,.36,dark);
  part(x,15,-16,2,2,16,0x927d6b);
 }
 for(let x=-45;x<36;x+=13){
  part(x,4.4,34,.7,9,.7,rust);part(x,4.4,41,.7,9,.7,rust);part(x,9,37.5,1,.7,9,rust);
  for(let z of [35,40])part(x,1,z,9,1.4,2,dark);
 }
 for(let z of [34,41])part(-6,9.7,z,80,1,1,0xd2a050);
 for(const [list,geo] of [[boxes,new he(1,1,1)],[tanks,new we(.5,.5,1,16)]]){
  const m=new j1(geo,paint,list.length);
  list.forEach(([a,b],i)=>{m.setMatrixAt(i,a);m.setColorAt(i,b)});
  m.castShadow=m.receiveShadow=true;root.add(m);
 }
 return root;
}
