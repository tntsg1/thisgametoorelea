// Initial interface for the three contributors. Coordinates use the Three.js convention.
export type Vec3 = readonly [number,number,number]
export type Site = { origin:string; lonLat:[number,number]; localToWorld:number[] }
export type Change = [fromChapter:number, siteKey:string, eastM:number, southM:number]
export type Registry = {sites:Record<string, Site>; anchors:Record<string, Change[]>}
export type Pin = {id:string; label:string; chapter:number; worldKm:Vec3;
  siteKey?:string; localM?:Vec3; basis:'text'|'inferred'|'unknown'}
export interface Places {
  resolve(id:string,chapter:number):Pin|undefined
  search(query:string,chapter:number):Pin[]
}
export interface District {
  siteKey:string
  setChapter(chapter:number):void
  update(cameraLocalM:Vec3, viewportHeight:number):void
  dispose():void
}
export interface Navigation {
  focus(id:string):Promise<void>
  setChapter(chapter:number):void
  selected():string|undefined
}
