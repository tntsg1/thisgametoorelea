// No Three.js dependency. Three.js Matrix4.toArray is column-major.
export function resolveAnchor(registry,id,chapter,heightM=0) {
  const row=registry.anchors[id]?.findLast(([start])=>start<=chapter)
  if(!row)return
  const [,siteKey,x,z]=row
  const m=registry.sites[siteKey].localToWorld
  const worldKm=[0,1,2].map(i=>m[i]*x+m[i+4]*heightM+m[i+8]*z+m[i+12])
  return {id,chapter,siteKey,localM:[x,heightM,z],worldKm}
}
