// Run only on the known offline export. Capture resolved coordinates, never book text.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const html=fs.readFileSync(process.argv[2]);
if(require('node:crypto').createHash('sha256').update(html).digest('hex')!=='734a081ea073e527a7d893a23556653805c52e16f00a39c2c7f826b5f51095e8')throw Error('Expected original release 12');
const ids=Object.keys(JSON.parse(html.toString().match(/const geoTable=(.+);/)[1]));
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined});
 try{
 const p=await b.newPage({offline:true,viewport:{width:900,height:600}});
 await p.goto(pathToFileURL(path.resolve(process.argv[2])).href,{timeout:80000});
 await p.waitForFunction(()=>window.__atlas08?.engine?.view?.id==='globe',null,{timeout:90000});
 const result=await p.evaluate(ids=>{
 const r=__atlas08.engine;r.paused=true;
 const sites=Object.fromEntries(r.sites.map(s=>[s.key,{origin:s.anchor,lonLat:[s.ll[1],s.ll[0]],localToWorld:s.m.toArray()}]));
 const anchors=Object.fromEntries(ids.map(id=>{
 const changes=[];let prev;
 for(let chapter=-2;chapter<=1074;chapter++){
 const pos=r.anchor12(id,chapter);
 if(!sites[pos[0]]||!pos.slice(1).every(Number.isFinite))throw Error(id);
 if(JSON.stringify(pos)!==prev)changes.push([chapter,...pos]);
 prev=JSON.stringify(pos);
 }
 return [id,changes]}));
 return {sites,anchors};
 },ids);
 console.log(Object.keys(result.sites).length, Object.keys(result.anchors).length,result.anchors.dam);
 fs.writeFileSync(process.argv[3],JSON.stringify(result,null,2)+'\n');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
