// The 2D map, shared by the game and the dashboard.
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {VectorTile} from '@mapbox/vector-tile'
import Pbf from 'pbf'
import {landmarks,toLatLng} from './geo.js'
export function createMap(el,layerButton){
const map=L.map(el,{zoomControl:false,minZoom:14,maxZoom:19,maxBounds:[[25.269,82.992],[25.33,83.036]]}).setView([25.302,83.008],16)
map.attributionControl.setPrefix(false)
map.attributionControl.addAttribution('OpenFreeMap · <a href="https://openmaptiles.org/">OpenMapTiles</a> · <a href="https://openstreetmap.org/copyright">© OpenStreetMap</a>')
const streets=L.canvas({padding:.4})
async function draw(x,y){
  const data = await fetch('/14/'+x+'/'+y+'.pbf')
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
  layerButton.textContent=map.hasLayer(photo)?'Street map':'Satellite'
}
photo.on('tileerror',()=>{if(map.hasLayer(photo))toggle()})
layerButton.onclick=toggle
const dots=map.createPane('dots');dots.style.zIndex=590
for(const [,name,x,z] of landmarks)L.circleMarker(toLatLng(x,z),{pane:'dots',radius:5,color:'#fff',weight:1.5,fillColor:'#b8324a',fillOpacity:1}).bindTooltip(name).addTo(map)
return map
}
