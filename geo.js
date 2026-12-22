// Where a player can stand. Shared by the 3D world (collisions) and the server (treasure must be reachable).
import city from './city.json' with {type:'json'}
import places from './landmarks.json' with {type:'json'}

export const {roads,shore}=city
export const {ghats,landmarks}=places
export const RISE=.3 // height of one ghat step, metres
export const LIMIT={west:10,north:-1870,south:1370}
export function bank(z){
 const i=Math.max(0,Math.min(shore.length-2,Math.floor((z+1900)/5)))
 return shore[i][0]+(shore[i+1][0]-shore[i][0])*(z-shore[i][1])/5
}
export function elevation(x,z){return Math.min(0,Math.floor((bank(z)-x-11)*2)*RISE)}
export function inside(x,z,ring){
 let hit=false
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,b]=ring[i],[c,d]=ring[j]
  if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit
 }
 return hit
}
export const buildings=city.buildings
// Landmarks standing in the open get their own small footprint.
export const shrines=landmarks.map(([kind,name,x,z])=>{
 const host=buildings.findIndex(r=>inside(x,z,r))
 const s=2.2
 return {kind,name,x,z,host,ring:host<0?[[x-s,z-s],[x+s,z-s],[x+s,z+s],[x-s,z+s]]:null}
})
export const solids=[...buildings,...shrines.filter(s=>s.ring).map(s=>s.ring)]
export const inBounds=(x,z)=>x>=LIMIT.west&&z>=LIMIT.north&&z<=LIMIT.south&&x<=bank(z)-1
export const landing=i=>[bank(ghats[i][2])-13,ghats[i][2]]

// Flood fill on a 1 m grid from every ghat landing.
let grid
const W=2200,H=3300,cell=(x,z)=>Math.floor(z+1900)*W+Math.floor(x)
function fill(){
 grid=new Uint8Array(W*H) // 0 blocked, 1 open, 2 reachable
 for(let r=0;r<H;r++){const z=r-1899.5;if(z<LIMIT.north||z>LIMIT.south)continue
  for(let x=LIMIT.west;x<bank(z)-1.5;x++)grid[r*W+x]=1}
 for(const ring of solids){
  const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1])
  for(let z=Math.floor(Math.min(...zs))+.5;z<=Math.max(...zs);z++)for(let x=Math.max(0,Math.floor(Math.min(...xs)))+.5;x<=Math.max(...xs);x++)
   if(z>-1900&&z<1400&&inside(x,z,ring))grid[cell(x,z)]=0
 }
 const queue=ghats.map((_,i)=>cell(...landing(i))).filter(c=>grid[c]===1)
 for(const c of queue)grid[c]=2
 while(queue.length){const c=queue.pop()
  for(const n of [c-1,c+1,c-W,c+W])if(grid[n]===1){grid[n]=2;queue.push(n)}}
}
export function reachable(x,z){
 if(!Number.isFinite(x)||!Number.isFinite(z)||!inBounds(x,z))return false
 if(!grid)fill()
 return grid[cell(x,z)]===2
}
export const toLatLng=(x,z)=>[25.3-z/110780,83+x/100650]
export const fromLatLng=(lat,lng)=>[(lng-83)*100650,(25.3-lat)*110780]
