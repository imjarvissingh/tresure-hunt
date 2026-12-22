import {VectorTile} from '@mapbox/vector-tile'
import Pbf from 'pbf'
import fs from 'node:fs'
const data=[]
for(const x of [11969,11970])for(const y of [7000,7001]){
 const layers=new VectorTile(new Pbf(fs.readFileSync('public/14/'+x+'/'+y+'.pbf'))).layers
 for(const name of ['transportation','water']){
 const layer=layers[name]
 for(let i=0;i<layer.length;i++){
 const f=layer.feature(i)
 if(name==='transportation'&&f.type!==2)continue
 data.push(f.toGeoJSON(x,y,14))
 }
 }
}
console.log(JSON.stringify(data))
