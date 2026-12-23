const {chromium}=require('playwright'), {pathToFileURL}=require('url'),fs=require('fs')
;(async()=>{let b=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--use-gl=angle','--use-angle=d3d11']})
try{let p=await b.newPage({viewport:{width:1400,height:860},offline:true});p.setDefaultTimeout(65000)
let bad=[];p.on('pageerror',e=>{console.log('ERR',String(e).slice(0,200));bad.push(e)});p.on('console',m=>{if(m.type()==="error")console.log('ERR',m.text().slice(0,160))})
await p.goto(pathToFileURL(require('path').resolve(process.argv[2])).href)
await p.waitForFunction(()=>window.__atlas08?.engine?.view?.id==='globe')
const run=fn=>p.evaluate(fn), wait=ms=>p.waitForTimeout(ms)

let result={}
let ids=await run(()=>{const r=__atlas08.engine;r.paused=true;r.setQuality("low");return [...new Set(r.sites.map(s=>s.view))]})
for(let id of ids){
let data=await p.evaluate(async id=>{
const r=__atlas08.engine,v=await r.getView(id), out={};
for(let site of r.sites.filter(s=>s.view===id)){
 if(site.level)v.setLevel(site.level,false);
 const table=out[site.key]={}
 for(let ch of [300,620,1074,1,-2,150,225,340,501,543,550,700,800,901,980,1030]){
  if(['qingquan','xizhou','jushi'].includes(id))v.setChapter?.(ch);
  for(let a of v.labels(ch)){
   if(!r.db.byId[a.id]||/方向|示意点/.test(a.label))continue
   let [x,y,z]=a.pos.toArray().map(Math.round)
   if(Math.hypot(x,z)>site.fade1*1060)continue
   let t=table[a.id]??=[]
   if(!t.some(b=>b[0]===x&&b[1]===z))t.push([x,z,a.label,ch])
  }
 }
}
r.recent=[];r.evict();return out},id)
console.log(id,Object.values(data).map(x=>Object.keys(x).length)); Object.assign(result,data);fs.writeFileSync("points.json",JSON.stringify(result,null,1))
}
if(bad.length)throw Error('runtime errors')
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
