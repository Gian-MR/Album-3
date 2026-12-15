// Only the authoring app populates this map. Published media have relative URLs.
const local=new Map<string,string>()
export function setSource(key:string,blob:Blob){
 const previous=local.get(key)
 if(previous)URL.revokeObjectURL(previous)
 local.set(key,URL.createObjectURL(blob))
}
export function source(key:string){return local.get(key)??key}
export function releaseSource(key:string){
 const url=local.get(key)
 if(url)URL.revokeObjectURL(url)
 local.delete(key)
}

