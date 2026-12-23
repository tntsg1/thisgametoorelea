import assert from 'node:assert/strict'
import fs from 'node:fs'
import {resolveAnchor} from './anchor.mjs'
const r=JSON.parse(fs.readFileSync(new URL('../reference/anchors.json',import.meta.url)))
assert.equal(Object.keys(r.anchors).length,198)
for(const [id,rows] of Object.entries(r.anchors)){
 let prev=-3
 for(const [ch,key] of rows){
  assert(ch>prev);prev=ch
  const {localM,worldKm}=resolveAnchor(r,id,ch)
  const m=r.sites[key].localToWorld
  for(let j=0;j<3;j++){
   const back=worldKm.reduce((sum,v,i)=>sum+(v-m[i+12])*m[j*4+i]*1e6,0)
   assert(Math.abs(back-localM[j])<.001,id)
  }
 }
}
const get=(id,ch=300)=>resolveAnchor(r,id,ch)
assert.equal(get('jushi').siteKey,get('qingquan').siteKey)
assert.deepEqual(get('jushi').localM,[-9120,0,9920])
assert.deepEqual(get('steel81',192).localM,[10,0,130])
assert.deepEqual(get('steel81',193).localM,[220,0,-4540])
assert.equal(get('tianshui_trib').siteKey,get('dam').siteKey)
console.log('198 anchors OK, including coordinate round trips and steel81 migration')
