const {chromium}=require('playwright'), {pathToFileURL}=require('url'),fs=require('fs')
;(async()=>{let b=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--use-gl=angle','--use-angle=d3d11']})
try{let p=await b.newPage({viewport:{width:1400,height:860},offline:true});p.setDefaultTimeout(65000)
let bad=[];p.on('pageerror',e=>{console.log('ERR',String(e).slice(0,200));bad.push(e)});p.on('console',m=>{if(m.type()==="error")console.log('ERR',m.text().slice(0,160))})
await p.goto(pathToFileURL(require('path').resolve(process.argv[2])).href)
await p.waitForFunction(()=>window.__atlas08?.engine?.view?.id==='globe')
const run=fn=>p.evaluate(fn), wait=ms=>p.waitForTimeout(ms)
const shot=async k=>{await wait(900);await p.screenshot({path:k+'.jpg',quality:91});console.log(k,await run(()=>{let a=__atlas08.engine;return [a.view.id,a.cityMode,Math.round(a.curD()*100)/100,document.getElementById("stats")?.innerText,[...document.querySelectorAll('#labels button')].filter(x=>x.style.display!=='none').map(x=>x._id).join(',')].join(" ")}))};
const go=async (id,target)=>{await p.evaluate(async([id,target])=>{await __atlas08.openView(id,target)},[id,target]);await wait(950)}
const assert=require('node:assert/strict');
const inspect=async ids=>{let results=await p.evaluate(ids=>{const r=__atlas08.engine,v=r.view;
const list=r.labels12(v,v.labels(r.ch),r.curD()*1e3);
return ids.map(id=>{const a=r.anchor12(id,r.ch),pos=r.world12(r.db.byId[id]).applyMatrix4(r.site.inv), l=list.filter(b=>b.id===id);
return [id,l.length,Math.round(Math.min(...l.map(b=>Math.hypot(b.pos.x-pos.x,b.pos.z-pos.z)))*10)/10];})},ids)
console.log('alignment',JSON.stringify(results));for(let [id,n,d] of results){assert(n>=1,id+' missing');assert(d<=1,id+' drift '+d)}}
const wheel=async id=>{
await p.evaluate(id=>{const r=__atlas08.engine;r.cancelFlight();if(r.cityMode)r.exitCity();r.setSite(null);r.alpha=0;
r.geo.setState({T:r.world12(r.db.byId[id]),d:78,heading:0,tilt:.001});r.geo.apply();r.pin12=id;
window.monitor={samples:0,blackMask:0,lost:0};
const frame=()=>{if(!window.monitoring)return;monitor.samples++;
if(!document.querySelector("#loading").hidden&&+getComputedStyle(document.querySelector("#loading")).opacity>.95||+getComputedStyle(document.querySelector("#fade")).opacity>.95)monitor.blackMask++;
if(![...document.querySelectorAll('#labels button')].some(el=>el._id===id&&el.style.display!=='none'))monitor.lost++;
requestAnimationFrame(frame)}
window.startWatch=()=>{window.monitoring=true;frame()}
},id);await wait(850);await shot('far'+id);await run(()=>startWatch());
await p.mouse.move(700,430);for(let k=0;k<3;k++){await p.mouse.wheel(0,-400);await wait(450)}
await p.waitForFunction(()=>__atlas08.engine.cityMode); await wait(380);
let a=await run(()=>{window.monitoring=false;return monitor});console.log(id,a);assert(!a.blackMask);await shot('near'+id)
}

await run(()=>__atlas08.setChapter(620));await go('globe','tianshui_estuary');await shot('east12')
await go("lixiang","tianshui_estuary");await inspect(['tianshui_estuary','lx_ruins_belt','lixiangcheng']);await shot('estuary12')
if(bad.length)throw Error('runtime errors')
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
