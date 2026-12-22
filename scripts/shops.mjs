// Places shops on real walls. Usage: node scripts/shops.mjs overpass.json > shops.json
// The input is an Overpass result (out center tags) for shop, amenity, tourism and natural=tree in the map area.
import fs from 'node:fs'
import {buildings,roads,reachable,fromLatLng,bank} from '../geo.js'
const KIND={clothes:'clothes',fashion_accessories:'clothes',tailor:'clothes',department_store:'clothes',mall:'clothes',bakery:'sweets',confectionery:'sweets',ice_cream:'lassi',books:'books',stationery:'books',jewelry:'jewellery',gift:'brass',supermarket:'grocery',convenience:'grocery',health_food:'grocery',beverages:'lassi',greengrocer:'fruit',tobacco:'paan',mobile_phone:'mobile',electronics:'mobile',photo:'mobile',pharmacy:'medicine',hospital:'medicine',clinic:'medicine',restaurant:'food',fast_food:'kachori',cafe:'chai',hotel:'hotel',guest_house:'hotel',hostel:'hotel',bank:'office',atm:'office',post_office:'office',travel_agency:'office',laundry:'clothes',toys:'bangles',beauty:'bangles',cosmetics:'bangles',bar:'food'}
const slots=[]
for(const ring of buildings)ring.forEach(([a,b],j)=>{
 const [u,v]=ring[(j+1)%ring.length],len=Math.hypot(u-a,v-b),n=Math.floor((len-.5)/3)
 for(let k=0;k<n;k++){const t=(k+.5)/n,x=a+(u-a)*t,z=b+(v-b)*t
  for(const s of [1,-1]){const nx=s*(v-b)/len,nz=-s*(u-a)/len
   if(reachable(x+nx*1.3,z+nz*1.3)&&!reachable(x-nx*1.3,z-nz*1.3)&&bank(z)-x>13){slots.push({x,z,nx,nz});break}}}
})
const out=[],trees=[],put=(s,kind,name)=>{s.used=true;out.push([kind,name||0,+s.x.toFixed(1),+s.z.toFixed(1),+Math.atan2(s.nx,s.nz).toFixed(2)])}
let real=0
for(const e of JSON.parse(fs.readFileSync(process.argv[2])).elements){
 const t=e.tags,c=e.center||e,[x,z]=fromLatLng(c.lat,c.lon)
 if(t.natural==='tree'){if(reachable(x,z))trees.push([+x.toFixed(1),+z.toFixed(1)]);continue}
 const type=[t.shop,t.amenity,t.tourism].find(v=>v&&KIND[v]),kind=type?KIND[type]:t.shop&&'grocery';if(!kind)continue
 let best,d=30;for(const s of slots)if(!s.used){const q=Math.hypot(s.x-x,s.z-z);if(q<d){d=q;best=s}}
 if(best){real++;put(best,kind,(t['name:en']||t.name||'').split(/ [-–(]|- /)[0].trim().slice(0,30))}
}
// Unnamed stalls fill the known market areas: [x, z, spread, strength, what is sold there]
const AREAS=[[1060,-1080,130,.9,['puja','bangles','flowers','sweets','puja','brass','sari']],[980,-830,130,.85,['sari','bangles','lassi','clothes','paan','puja','chai']],[651,-988,130,.8,['clothes','mobile','sari','kachori','fruit','medicine']],
 [1175,-1462,140,.85,['sari','jewellery','sari','clothes','paan','sweets']],[1260,-1540,90,.9,['brass','brass','sweets','kachori','jewellery']],[972,-1326,70,.9,['flowers']],[760,-250,170,.5,['chai','food','clothes','books','grocery']],[640,1150,150,.6,['chai','food','books','kachori','puja']],[700,130,120,.45,['chai','puja','paan','grocery']],[1500,-1400,150,.45,['chai','puja','paan']]]
let seed=11;const rnd=()=>(seed=seed*16807%2147483647)/2147483647
const near=roads.flatMap(([w,p])=>p.slice(1).map((q,i)=>[w,...p[i],...q]))
for(const s of slots){if(s.used)continue
 const w=near.reduce((m,[w,a,b,u,v])=>{const l=(u-a)**2+(v-b)**2||1,t=Math.max(0,Math.min(1,((s.x-a)*(u-a)+(s.z-b)*(v-b))/l));return Math.hypot(s.x-a-(u-a)*t,s.z-b-(v-b)*t)<w/2+(w>=6?7:2.5)?Math.max(m,w):m},0)
 if(!w)continue
 let p=w>=6?.6:.05,goods=['grocery','chai','paan','medicine','clothes','fruit','kachori']
 for(const [x,z,r,k,g] of AREAS){const q=k*Math.exp(-(((s.x-x)**2+(s.z-z)**2)/(r*r)));if(q>p){p=q;goods=g}}
 if(rnd()<p*.75)put(s,goods[Math.floor(rnd()*goods.length)])
}
console.error(slots.length+' wall slots, '+real+' mapped places, '+(out.length-real)+' stalls, '+trees.length+' trees')
console.log(JSON.stringify({shops:out,trees}))
