from pathlib import Path
import json, re
src=Path('original.html').read_text('utf8')
base=Path('base.js').read_text('utf8').splitlines()
def sub(n,a,b):
 assert a in base[n-1], (n,a)
 base[n-1]=base[n-1].replace(a,b)
def line(n,x):
 base[n-1]=x
def add(n,x):
 base[n-1]+='\n'+x
P=json.load(open('points.json',encoding='utf8'))
coords={}
for key,ids in P.items():
 for id,v in ids.items():
  if id in ['guandao','hedi','new_elevator'] or (id=='daliegu' and key=='bugela:') or (id=='huangzhao' and key=='xueyuan:north'):continue
  if re.match('^[→↓↑←]', v[0][2]): continue
  x,z=v[0][:2]
  if key=='jushi:': x-=9120;z+=9920
  coords[id]=['qingquan:' if key=='jushi:' else key,x,z]
coords.update({i:['qingquan:',x,z] for i,x,z in [
 ('qingquan',0,18000),('jushi_steel',-9120-1084,9920-475),('jushi_prison',-9120,9920),('qq_metro',0,18000),('beite_castle',0,3000),('v404',0,0)]})
coords.update({i:['xizhou:',x,z] for i,x,z in [('xizhou_city',0,0),('vault101',5000,120),('vault100_station',-3820,-360),('xizhou_univ',5500,-900),('camp101_new',5500,-900),('xizhou_subway',0,0)]})
# Select the shared regional origin before constructing the globe.
sub(17159,'anchor: "qingquan", fade0: 15, fade1: 34','anchor: "v404", fade0: 48, fade1: 67')
sub(17159,'{ view: "jushi", anchor: "jushi", fade0: 9, fade1: 20 }, ','')
sub(17159,'fade0: 22, fade1: 50 }, { view: "qingquan"','fade0: 39, fade1: 62 }, { view: "qingquan"')
# Replace low resolution replica. Flatten only inside the inserted city.
sub(26539,'b = -2e4, M = 24e3, N = -32e3, G = 24e3','b = -47e3, M = 47e3, N = -48e3, G = 48e3')
sub(19143,'let U = k(B);','if(B.id==="new_river"&&(F<1||F>=618))return false; let U=k(B);')
sub(26796,'15e-6','9e-6')
sub(19110,'return X &&','if(geoTable[B])Y=86; return X &&')
sub(19110,'X && X.child &&','X && X.child && !geoTable[B] &&')
sub(17418,'e.onBuilt &&','t==="globe" && e.focus && (e.home=this.globe.focus(e.focus)), e.onBuilt &&')
add(49304,'''const region=geoTable[f]?.[0].split(":")[0];
if((region==="qingquan"||region==="xizhou")&&region!==m.id&&m.id!=="globe"){e.openView(region,f);return;}''')
sub(26796,'U2(), n1(), wn()','U2(), wn()')
sub(26589,'))), ie;', '))), ie * To(3000,3650,Math.hypot(Ot-g.jushi[0],ee-g.jushi[1]));')
sub(26786,'[g.jushi, 2300]','[g.jushi, 2760]')
sub(31547,'Yt = 7200','Yt = 2750')
sub(31571,'Xt < q.length - 1','Xt < q.length - 1')
sub(31574,'let ue =','let ue =')
add(31162,'S.clearArea(-1084,-475,81,{streets:true});')
add(31574,'if (Math.hypot(fe,Re)>2800) continue;')
sub(26793,'te("qingquan", 0, 14e3','te("qingquan", 0, 18e3')
sub(26793,'北部工业区（原轮胎厂）','北部工业区 · 原轮胎厂')
sub(25039,'-11500, 7200, 8200','-4450, 31000, 14100')
sub(25039,'-2e3, 60, -700','-3900, 50, -4200')
sub(24992,'M("xizhou_city", 0.3, 0.3','M("xizhou_city", 0, 0')
# Surface water anchor positions follow the actual centerlines.
add(24995,'''if(O.id==="dam"){const sluice=f.dam.at(f.dam.len*.62);v=sluice.x*1000;_=-sluice.y*1000;L=64;}
if (O.id==="tianshui" || O.id==="tianshui_trib"){
 const path=O.id==="tianshui"?f.tian:f.trib, start=path.at(path.near(O.xk,O.yk).s);
 v=start.x*1000; _=-start.y*1000;
}''')
sub(20785,'_ = t.blackW(O, v)','_ = t.blackW(O, v) * en(.995,1.065,t.lakeD(O,v))')
sub(24949,'19e-6','12e-6')
sub(25053,'"#77694a", deep: "#2f2c22"','"#728d8f", deep: "#193b4c"')
sub(25053,'"#6a6a4c", deep: "#1f2d2b"','"#749296", deep: "#234957"')
sub(27570,'250, 0, -9e3','0, 0, 3500')
sub(27570,'3900, 5600, 700','0, 46700, 10100')
sub(27572,'坐标原点=', '巨石城与清泉市共用地形和街区。巨石城在西三环，工业区内力大无穷钢铁厂的具体厂址为推演。坐标原点=')
# One entry, one camera. Redirect any old links to the district.
add(49255,'''si.qingquan.title="清泉市 · 巨石城 · 曙光城";
si.qingquan.covers=[...new Set([...si.qingquan.covers,...si.jushi.covers,...Object.keys(geoTable).filter(id=>geoTable[id][0]==="qingquan:")])];
si.xizhou.covers=[...new Set([...si.xizhou.covers,...Object.keys(geoTable).filter(id=>geoTable[id][0]==="xizhou:")])];
delete si.jushi;''')
add(49272,'''if(f==="jushi"){f="qingquan";u ||= "jushi"}
if(u) e.engine.pin12=u; else e.engine.pin12=null;''')
add(49302,'if(e.engine)e.engine.pin12=f;')
add(49370,'installAtlas12(r,e);')
# No full-screen mask after first paint. Keep the current WebGL frame visible during async loading.
sub(49289,'x && Tc(', 'x && w2(')
line(17450,'await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));')
sub(17423,'i.classList.add("on"), l && await new Promise((c) => setTimeout(c, 260)), ', '')
sub(17457,'this._flight = null','this.cancelFlight()')
sub(17423,'this.view && this.view.exit','this._fly=null, this.view && this.view.exit')
sub(17432,'this.syncCity(a);','this.site===r && this.syncCity(a);')
add(17597,'this.cancelFlight();')
sub(17670,'() => this.syncCity(c)','() => this.site===l && !this._flight && this.syncCity(c)')
sub(17578,'(this.alpha === 0 || !r)','(this.alpha === 0 || !r || u)')
sub(17636,'n.minD = r && i >= 1 ? Math.min(a.fade0 * 0.5, n.d) : 0.3','n.minD = this._preload && !r ? Math.min(6,n.d) : r && i >= 1 ? Math.min(a.fade0 * 0.5, n.d) : 0.3')
add(30230,'Yt._uiLevel=mt;')
add(18452,'s.on("chapter",()=>{if(s.currentView()?.id==="camp101")i(s.currentView())});')
# Use exactly one world point for map pins, labels, picking and focus. No radial shuffling.
for k in range(19245,19251):line(k,'')
line(19245,'J = s.engine.world12(kt,c);')
sub(19065,'for (let Y of T) Y.on','for(let row of S)if(row.p)row.pos.copy(s.engine.world12(row.p,c)); z.clear(); for (let Y of T) Y.pos.copy(s.engine.world12(Y.p,c)), N.setMatrixAt(Y.idx,new Le().makeTranslation(Y.pos.x,Y.pos.y,Y.pos.z)), Y.on')
add(19065,'N.instanceMatrix.needsUpdate=true;')
sub(19110,'b0(+U.lat, +U.lon).multiplyScalar(an + Y)','s.engine.world12(U,c).normalize().multiplyScalar(an + Y)')
sub(19274,'* (an + 2) / yt.pos.length()','')
add(19075,'if(v.hydro12)v.hydro12(U.position.length()-an,c);')
sub(17747,'r = [],','r = [],')
add(17747,'if(t && !this.hideLabels && this.mode==="earth")u=this.labels12(t,u,n);')
sub(17749,'l.z > 1','l.z < -1 || l.z > 1')
line(17751,'''let shift=0,dx=0;
if(this.mode==="earth"){
 p=24+Math.ceil(Array.from(h.label).reduce((sum,ch)=>sum+(ch.charCodeAt(0)<128?0.58:1),0)*(h.pri===0?14:12));
 if(m<0||m>c||x<0||x>f)continue;
 const close=t!==this.globe||n<ba+480;
 const big=h.id===this.pin12||h.pri===0||h.cls==='poi12'||h.cls==='water12';
 const opts=!close?[[0,0]]:[[0,0],[-62,28],[62,28],[0,44],[-106,45],[106,45],[0,77],[-104,81],[104,81],[0,108]];
 let hit=false;
 for(let [sx,sy] of opts){
  const px=Math.min(c-p/2-4,Math.max(p/2+4,m+sx)),py=x-sy;
  if(!big&&sy>45||py<31||px-p/2<90&&py<455||py>f-110&&Math.abs(px-c/2)<325+p/2||py<82&&(px-p/2<438||px+p/2>c-140))continue;
  if(r.some(g=>Math.abs(g[0]-px)<(g[2]+p)/2+3&&Math.abs(g[1]-py)<30))continue;
  dx=px-m;shift=sy;hit=true;break;
 }
 if(!hit)continue;
 m+=dx;
 x-=shift;
}else if (r.some((g) => Math.abs(g[0] - m) < (g[2] + p) / 2 && Math.abs(g[1] - x) < 24)) continue;''')
sub(17754,'d._id = h.id,','d._id = h.id, d.style.setProperty("--rise",shift+"px"),d.style.setProperty("--dx",dx+"px"),d.style.setProperty("--length",Math.hypot(dx,shift)+"px"),d.style.setProperty("--angle",Math.atan2(dx,shift)+"rad"),d.dataset.place!==h.id&&(d.dataset.place=h.id),')
sub(17754,'(h.cls ?','(this.pin12===h.id?" picked12":"") + (h.cls ?')
# Ground markers, bridge and merged scene
add(17159,"const geoTable="+json.dumps(coords,ensure_ascii=False,separators=(',',':'))+";\n"+Path('bridge.js').read_text('utf8').rstrip()[:-1]+Path('pond.js').read_text('utf8')+'}\n'+Path('steel.js').read_text('utf8'))
head=src[:src.rfind('<script>')].replace("全书地图 10","全书地图 12").replace("全书地图11","全书地图12")
head=head.replace('</style>',"""#labels button:after{left:calc(50% - 4px - var(--dx,0px));bottom:calc(-6px - var(--rise,0px))}
#labels button:before{content:'';position:absolute;height:var(--length,0px);transform-origin:top center;transform:rotate(var(--angle,0rad));top:100%;left:50%;width:1px;background:#ffe2a8a6;pointer-events:none}
#labels button.picked12{color:#ffdc94;background:#101f2bea;box-shadow:inset 0 0 0 1px #e8bc60}
#labels button.water12{color:#c1f4ff;background:#0b2e40e3}
#labels button.poi12{color:#ffe6ac;background:#17202de6}
#fade{display:none}
</style>""")
js='\n'.join(base)
js=re.sub('全书地图 ?1[01][：:].*?资料仍然', '全书地图 12：清泉市与巨石城共用一幅地图。地球和地区共用地点坐标，重叠名称用引线指回原位。坐标和河道形状为推演，设施位置随时期变化。资料仍然',js)
out=head+'<script>'+js.replace('</script','<\\/script')+src[src.rfind('</script>'):]
Path('index.html').write_text(out,'utf8')
Path('check.js').write_text(js,'utf8')
print('coordinates',len(coords),'bytes',len(out.encode()))
