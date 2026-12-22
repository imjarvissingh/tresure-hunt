import {createStreet} from './street.js'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import './style.css'
import {VectorTile} from '@mapbox/vector-tile'
import Pbf from 'pbf'

const $ = s => document.querySelector(s)
const map = L.map('map',{zoomControl:false,minZoom:14,maxZoom:19,
  maxBounds:[[25.269,82.992],[25.33,83.036]]}).setView([25.302,83.008],16)
map.attributionControl.setPrefix(false)
map.attributionControl.addAttribution('OpenFreeMap · <a href="https://openmaptiles.org/">OpenMapTiles</a> · <a href="https://openstreetmap.org/copyright">© OpenStreetMap</a>')
const streets = L.canvas({padding:.4})
async function draw(x,y){
  const data = await fetch(window.tiles?.[x+"-"+y] ?? '/14/'+x+'/'+y+'.pbf')
  const {layers} = new VectorTile(new Pbf(new Uint8Array(await data.arrayBuffer())))
  for(const name of ['park','water','transportation']){
    const layer = layers[name]
    for(let i=0;i<(layer?.length||0);i++){
      const f=layer.feature(i)
      const major=['primary','secondary','tertiary','trunk'].includes(f.properties.class)
      L.geoJSON(f.toGeoJSON(x,y,14),{renderer:streets,interactive:false,
        style:{color:name==='water'?'#397783':name==='park'?'#91ab81':major?'#ce924e':'#fff8df',
          weight:major?4:1.6,fillOpacity:1,opacity:1}}).addTo(map)
    }
  }
}
for(const x of [11969,11970])for(const y of [7000,7001,7002])draw(x,y)
map.createPane('photo').style.zIndex=420
const photo=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{
  pane:'photo',maxNativeZoom:18,maxZoom:19,
  attribution:'Esri, Vantor, Earthstar Geographics, GIS User Community'
}).addTo(map)
function toggle(){
  if(map.hasLayer(photo))photo.remove()
  else photo.addTo(map)
  $('#layer').textContent=map.hasLayer(photo)?'Street map':'Satellite'
}
photo.on('tileerror',()=>{if(map.hasLayer(photo))toggle()})
$('#layer').onclick=toggle
$('#plus').onclick=()=>map.zoomIn()
$('#minus').onclick=()=>map.zoomOut()

const places=[
 ['Assi',25.289041,83.006971],
 ['Tulsi',25.290239,83.006344],
 ['Chet Singh',25.29522,83.007122],
 ['Kedar',25.299051,83.007283],
 ['Narad',25.301772,83.007529],
 ['Darbhanga',25.30522,83.009541],
 ['Dashashwamedh',25.306932,83.010651],
 ['Manmandir',25.307655,83.010984],
 ['Panchganga',25.315021,83.017985]
]
const clues=[
 [3,'The mountain shrine','Find the ghat named for Kedarnath, a Himalayan shrine to Shiva.','Look north of Chet Singh for Kedar.'],
 [1,'The poet’s steps','Sail south to the steps named for the poet who wrote the Ramcharitmanas.','Tulsidas gives Tulsi Ghat its name.'],
 [6,'A river of fire','Where ten horses gave the steps their name, lamps rise together in the evening aarti.','Dasha means ten. Look just south of Manmandir.'],
 [7,'Written in the stars','Find the palace steps beneath an observatory where stone instruments tracked the sky.','Manmandir is to the north.'],
 [8,'Five rivers','Legend brings five rivers together at the last seal. Which name holds the number five?','Panch means five. Sail to the northernmost marker.']
]
const key='kashi-seals-v1'
let level=Number(localStorage.getItem(key))||0
let current=level?clues[level-1][0]:4
let moving=false
const coords=i=>places[i].slice(1)
const dock=i=>[places[i][1],places[i][2]+.00057]
const boat=L.marker(dock(current),{zIndexOffset:2000,interactive:false,icon:L.divIcon({
 className:'boat',iconSize:[38,48],html:'<svg viewBox="0 0 38 48"><circle cx="19" cy="24" r="18" fill="#52eded55" stroke="white"/><path d="M19 2Q36 24 19 46Q2 24 19 2" fill="#a34b23" stroke="white" stroke-width="2"/><path d="M12 19h14v11H12z" fill="#ffc34d"/></svg>'
})}).addTo(map)
const pins=places.map(([name],i)=>{
 const el=document.createElement('button')
 el.className='pin'
 el.innerHTML='<b>◆</b><span>'+name+' Ghat</span>'
 el.onclick=()=>sail(i)
 L.marker(coords(i),{keyboard:false,zIndexOffset:[0,5,7].includes(i)?-1000:0,icon:L.divIcon({html:el,className:'',iconSize:[32,32]})}).addTo(map)
 return el
})
function padding(){
 const mobile=innerWidth<=780
 return {paddingTopLeft:[mobile?132:460,105],paddingBottomRight:[mobile?40:130,mobile?$('section').offsetHeight+58:65],animate:false}
}
function focus(){
 const p=padding()
 map.setView(boat.getLatLng(),17,{animate:false})
 map.panBy([(p.paddingBottomRight[0]-p.paddingTopLeft[0])/2,(p.paddingBottomRight[1]-105)/2],{animate:false})
}
$('#home').onclick=focus
let street,walking=false
const walker=L.circleMarker(coords(current),{radius:7,fillOpacity:1,color:'white',fillColor:'#df6526'})
function switchView(on){
 if(moving)return
 if(on){
  try{
   street??=createStreet(places,searchHere,()=>switchView(false))
   street.enter(current)
  }catch(error){
   console.error(error)
   $('#note').textContent='3D requires WebGL 2. You can still play on the map.'
   return
  }
 }else{
  street.leave()
  walker.setLatLng(street.location()).addTo(map)
  map.setView(street.location(),17)
 }
 walking=on
 document.body.classList.toggle('walking',on)
 $('#world').hidden=!on
 $('#mode').textContent=on?'Map':'Walk 3D'
 render()
}
$('#mode').onclick=()=>switchView(!walking)
function searchHere(i){
 if(!clues[level])return
 current=i
 boat.setLatLng(dock(i))
 const correct=i===clues[level][0]
 if(correct)localStorage.setItem(key,++level)
 render(places[i][0]+' Ghat · '+(correct?'Seal recovered!':'No seal here. Try another ghat.'))
}
function render(message){
 const clue=clues[level]
 street?.progress(clues.slice(0,level).map(c=>c[0]),!clue)
 $('#stage').textContent=clue?'SEAL 0'+(level+1)+' / 05':'TREASURE FOUND'
 $('#seals').textContent='◆'.repeat(level)+'◇'.repeat(5-level)
 $('h1').textContent=clue?.[1]||'The golden lotus'
 $('p').textContent=clue?.[2]||'All five seals open the brass chest. Inside rests a golden lotus engraved with the course of the Ganga.'
 $('#note').textContent=message||(!clue?'All seals recovered.':walking?'Drag to look · Walk with WASD or the joystick.':'Tap a ghat to travel there, then walk to the gold seal.')
 $('#hint').hidden=!clue
 $('#hint').onclick=()=>$('#note').textContent=clue[3]
 $('#action').textContent=clue?'View ghats ↗':'Play again'
 $('#action').onclick=()=>{
   if(!clue){level=0;current=4;localStorage.removeItem(key);boat.setLatLng(dock(current));render();focus();if(walking)street.enter(current);return}
   if(walking)switchView(false)
   map.fitBounds(places.map((_,i)=>coords(i)),{...padding(),maxZoom:16})
 }
 pins.forEach((el,i)=>{
   el.classList.toggle('found',clues.slice(0,level).some(c=>c[0]===i))
   el.disabled=moving||!clue
 })
 layoutPins()
}
function layoutPins(){
 const compact=map.getZoom()<17
 pins.forEach((el,i)=>{
   const offset=compact?({0:23,5:22,7:-28}[i]||0):0
   el.style.transform='translateY('+offset+'px)'
   el.querySelector('span').hidden=map.getZoom()<16&&[0,5].includes(i)
 })
}
map.on('zoomend',layoutPins)
function sail(i){
 if(moving||!clues[level])return
 walker.remove()
 moving=true
 render('Sailing to '+places[i][0]+' Ghat…')
 const route=[dock(current)]
 for(let j=current;j!==i;){j+=Math.sign(i-current);route.push(dock(j))}
 if(route.length===1)route.push(dock(i))
 const start=performance.now()
 function frame(now){
   const t=Math.min(1,Math.max(0,now-start)/(450+route.length*170))
   const pos=t*(route.length-1), k=Math.min(route.length-2,Math.floor(pos))
   boat.setLatLng(route[k].map((v,n)=>v+(route[k+1][n]-v)*(pos-k)))
   if(t<1)return requestAnimationFrame(frame)
   current=i;moving=false
   focus()
   switchView(true)
   if(!walking)searchHere(i)
  }
 requestAnimationFrame(frame)
}
render()
focus()
switchView(true)
