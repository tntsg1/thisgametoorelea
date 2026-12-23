// Coordinates are local east/south metres. The original chapter-specific geometry is authoritative.
function installAtlas12(r,app){
 const sites=new Map(r.sites.map(s=>[s.key,s])), db=r.db.byId;
 const water=$g(br(1107)), west=sites.get('xizhou:');
 for(const [id,path] of [['tianshui',water.tian],['tianshui_trib',water.trib]]){
  const a=geoTable[id],p=path.at(path.near(a[1]/1000,-a[2]/1000).s);
  a[1]=1000*p.x;a[2]=-1000*p.y;
 }
 const sluice=water.dam.at(water.dam.len*.62);
 geoTable.dam=['xizhou:',sluice.x*1000,-sluice.y*1000];
 function anchor(id,ch){
  let a=geoTable[id]; if(!a)return null;
  if(id==='steel81'&&ch<193)return [a[0],10,130];
  if(id==='beijie'&&ch>=305)return [a[0],20,-10500];
  if(id==='lmc_industry'&&ch>=913)return [a[0],1200,10400];
  if(id==='limingcheng'&&ch>=913)return [a[0],400,6200];
  if(id==='vault100'&&ch>=985)return [a[0],-4000,-500];
  return a;
 }
 r.anchor12=anchor;
 r.world12=(record,ch=r.ch)=>{
  let a=anchor(record.id,ch),site=a&&sites.get(a[0]);
  if(site)return $a(site,new zt(a[1],0,a[2]));
  return ug(+record.lat,+record.lon).multiplyScalar(ba+.01);
 };
 for(const id of ['tianshui_estuary','lx_ruins_belt']){
  const p=db[id],g=r.world12(p).normalize();
  p.lat=Math.asin(g.y)/m4;p.lon=Math.atan2(g.x,g.z)/m4;
 }
 const names={jushi_steel:"力大无穷钢铁厂",jushi_industrial:"巨石城工业区",tianshui_trib:"天水支流",tianshui:"天水",battery:"超威电池厂",steel81:"81号钢铁厂",niuma_brick:"牛马砖厂",xizhou_city:"西洲市",qingquan:"清泉市",tire:"轮胎厂",jushi:"巨石城"};
 const poi=new Set(['tire','steel81','niuma_brick','battery','jushi_steel','jushi_industrial','jushi_arms','lmc_industry','yinyue_shipyard','beidao_zaochuanchang','yy_cannery']);
 const river=new Set(['tianshui','tianshui_trib','new_river','lake','linghu','dam','river_port','tianshui_estuary']);
 const main=new Set(['jushi','shuguang','qingquan','v404','xizhou_city','limingcheng','dam','tianshui','tianshui_trib','lake']);
 const size={jushi:5050,qingquan:15000,shuguang:6400,tianshui:12500,tianshui_trib:8500,lake:14200,dam:1800,tianshui_estuary:9100,v404:700,steel81:760,tire:1300,jushi_steel:510,jushi_industrial:1350,jushi_arms:530,niuma_brick:740,battery:1100,lmc_industry:3200};
 const fallback=(v,id)=>{
  const site=r.siteOfView(v),a=anchor(id,r.ch),p=db[id];
  if(!site||!p)return null;
  if(a)return a[0]===site.key?new zt(a[1],0,a[2]):null;
  if(p.lat==null||p.lon==null)return null;
  let pos=b4(site,r.world12(p));pos.y=0;return pos;
 };
 // Keep nearby points for the full time a region owns the camera.
 let cache;
 r.labels12=(v,local,distance)=>{
  const globe=v===r.globe, site=r.site;
  const near=globe?distance-ba<360:true;
  let out=local;
  if(globe)out=local.filter(p=>p.id!=='new_river'||(r.ch>=1&&r.ch<618));
  if(!globe && site){
   if(!cache||cache.v!==v||cache.ch!==r.ch||cache.site!==site){
    const missing=[],ids=new Set(local.map(p=>p.id));
    for(const p of r.globe.labels(r.ch)){
     if(p.id==='new_river'&&r.ch<1)continue; if((p.id==='new_river'&&r.ch>=618)||ids.has(p.id)||p.cls==='region'||p.id==='xizhou'||!db[p.id]||!db[p.id].lat)continue;
     const pos=fallback(v,p.id);if(!pos)continue;
     if(Math.hypot(pos.x,pos.z)>site.radius*0.98)continue;
     pos.y=v.id==='xizhou'?62:18;
     missing.push({id:p.id,pos,label:names[p.id]||p.label,pri:p.pri??2});
    }
    cache={v,ch:r.ch,site,missing};
   }
   out=local.concat(cache.missing);
  }
  const pin=r.pin12, priority=id=>id===pin?-8:near&&main.has(id)?-4:near&&poi.has(id)?-3:near&&river.has(id)?-2:0;
  return out.map(p=>{
   const id=p.id,mark=priority(id);
   if(!mark)return p;
   let label=globe&&names[id]?names[id]:p.label;
   if(id==='jushi_industrial')label=names[id];
   if(id==='steel81'&&r.ch<193)label="81号钢铁厂（南侧作坊）";
   return {...p,label,minDist:pin===id?undefined:p.minDist,maxDist:globe&&pin!==id?p.maxDist:undefined,cls:river.has(id)?'water12':poi.has(id)?'poi12':p.cls};
  }).sort((a,b)=>(priority(a.id)||a.pri||0)-(priority(b.id)||b.pri||0));
 };
 const active=new Map(),get=r.getView.bind(r);
 r.getView=async id=>{
  if(id==='jushi')id='qingquan';
  if(r.views.has(id))return r.views.get(id);
  if(active.has(id))return active.get(id);
  const work=get(id).then(v=>{
   if(id==='globe')addHydro12(v,west,water);
   if(v.kind==='region'){
    const focus=v.focus?.bind(v);
    v.focus=key=>{
     let original=focus?.(key);
     const a=anchor(key,r.ch),site=r.siteOfView(v);
     if((original&&!size[key])||!site||a&&a[0]!==site.key)return original;
     let target=fallback(v,key);
     if(!target)return original;
     if(!a&&Math.hypot(target.x,target.z)>site.radius*.7)return original;
     target.y=original?.target.y??(id==='xizhou'?55:10);
     const d=size[key]||1500;
     return {target,position:target.clone().add(new zt(.18,.68,.71).multiplyScalar(d))};
    };
   }
   return v;
  }).finally(()=>active.delete(id));
  active.set(id,work);return work;
 };
 const q=r.factories.get('qingquan'),buildRegion=q.factory;
 q.factory=ctx=>{
  const city=buildRegion(ctx), district=t9(ctx),shift=new zt(-9120,0,9920);
  city.title=si.qingquan.title;city.covers=si.qingquan.covers;
  const group=new ce(), cam=city.camera.clone(), baseBuild=city.build.bind(city), labels=city.labels.bind(city),focus=city.focus.bind(city),update=city.update.bind(city),chapter=city.setChapter.bind(city),pick=city.pick.bind(city),quality=city.setQuality.bind(city);
  group.position.copy(shift);group.name='巨石城 · 清泉西三环';
  let ready=false;
  city.build=async()=>{
   await baseBuild();await district.build();
   for(const object of [...district.scene.children]){
    if(!object.isGroup)continue;
    object.getObjectByName("ground")?.removeFromParent();
    group.add(object);
   }
   group.getObjectByName("story").add(steelworks12());city.scene.add(group);group.updateMatrixWorld(true);
   ready=true;
   city.notes=[...city.notes,...district.notes];
  };
  city.setChapter=ch=>{chapter(ch);if(ready)district.setChapter(ch)};
  city.setQuality=x=>{quality(x);district.setQuality(x)};
  city.labels=ch=>{
   const list=labels(ch).filter(p=>p.id!=='jushi'&&p.id!=='jushi_wall');
   if(ready)for(let p of district.labels(ch)){
    if(['qingquan','shuguang'].includes(p.id))continue;
    list.push({...p,pos:p.pos.clone().add(shift)});
   }
   if(ch>=1)list.push({id:'jushi_steel',label:'力大无穷钢铁厂（推演）',pos:new zt(-10204,40,9445),pri:2});
   return list;
  };
  city.focus=key=>{
   let p=district.focus(key);
   if(!p)return focus(key);
   return {position:p.position.clone().add(shift),target:p.target.clone().add(shift)};
  };
  city.pick=ray=>{
   const p=city.ground(ray);
   if(p&&Math.hypot(p.x-shift.x,p.z-shift.z)<2700){
    if(Math.hypot(p.x+10204,p.z-9445)<55)return 'jushi_steel';
    const local=new x2(ray.ray.origin.clone().sub(shift),ray.ray.direction.clone());
    return district.pick(local)||'jushi';
   }
   return pick(ray);
  };
  city.update=(dt,t,c,ctl)=>{
   update(dt,t,c,ctl);
   cam.copy(c);cam.position.sub(shift);cam.updateMatrixWorld(true);
   district.update(dt,t,cam);
  };
 return city;
 };
 r.factories.delete('jushi');
 const show=r.show.bind(r);
 r.show=(id,opts={})=>id==='jushi'?show('qingquan',{...opts,focus:opts.focus||'jushi'}):show(id,opts);
}
function addHydro12(globe,site,water){
 const group=new ce();group.name="西洲河网";globe.scene.add(group);
 const material=new jt({color:0x437889,emissive:0x376678,side:2,transparent:true,depthWrite:false});
 function strip(path,width,from=0){
  let verts=[],idx=[],count=Math.ceil((path.len-from)/.28);
  for(let i=0;i<=count;i++){
   let d=from+(path.len-from)*i/count,pt=path.at(d),w=width(d);
   for(const side of [-1,1]){
    let a=$a(site,new zt((pt.x+side*w*pt.ty)*1000,0,-(pt.y-side*w*pt.tx)*1000)).setLength(ba+.008);
    verts.push(a.x,a.y,a.z);
   }
   let j=i*2;if(i)idx.push(j-2,j-1,j,j,j-1,j+1);
  }
  const geo=new Te();geo.setAttribute('position',new He(new Float32Array(verts),3));geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh=new Vt(geo,material);group.add(mesh);return mesh;
 }
 strip(water.tian,water.tianHW);strip(water.trib,water.tribHW);
 const overflow=strip(water.over,()=>.078,water.s0);
 globe.hydro12=(alt,ch)=>{group.visible=alt<670;material.opacity=1-Up(280,670,alt);overflow.visible=ch>=1&&ch<618};
}
