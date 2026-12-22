// Named landmarks plus the daily life of the ghats. Positions are mapped; shapes are simplified.
import * as T from 'three'
import {shrines,bank,elevation,ghats,landing} from './geo.js'
import {label} from './street.js'

const lambert=color=>new T.MeshLambertMaterial({color})
function put(g,geometry,color,x=0,y=0,z=0){const m=new T.Mesh(geometry,lambert(color));m.position.set(x,y,z);g.add(m);return m}
function spire(g,color,x,y,z,s,tip=0xffc23d){
 const curve=[[1,0],[1,.5],[.97,1.2],[.86,2.1],[.66,3],[.4,3.7],[.2,4]].map(([r,h])=>new T.Vector2(r*s,h*s))
 put(g,new T.LatheGeometry(curve,8),color,x,y,z)
 for(let k=0;k<4;k++){const a=k*Math.PI/2;put(g,new T.ConeGeometry(.34*s,1.9*s,6),color,x+Math.cos(a)*.85*s,y+1.2*s,z+Math.sin(a)*.85*s)}
 put(g,new T.SphereGeometry(.34*s,12,6),color,x,y+4.05*s,z).scale.y=.45
 put(g,new T.ConeGeometry(.12*s,.8*s,8),tip,x,y+4.6*s,z)
}
function flag(g,y,h){put(g,new T.CylinderGeometry(.03,.04,h),0x6b4433,1.1,y+h/2,0);put(g,new T.BoxGeometry(.03,.5,.9),0xf35a12,1.1,y+h-.3,.45)}
const make={
 temple(g,y){put(g,new T.BoxGeometry(4.2,2.4,4.2),0xb8593a,0,y+1.2,0);spire(g,0xc8643f,0,y+2.4,0,1.35);flag(g,y+2.4,7);return 9.6},
 jain(g,y){put(g,new T.BoxGeometry(4.2,2.4,4.2),0xf0e6d6,0,y+1.2,0);spire(g,0xfaf3e6,0,y+2.4,0,1.35);return 9.6},
 gold(g,y){put(g,new T.BoxGeometry(4.4,3.6,4.4),0xa9543a,0,y+1.8,0);spire(g,0xffc02e,-.9,y+3.6,0,1.9);put(g,new T.SphereGeometry(1.35,18,12),0xffc83d,1.2,y+4.4,0);put(g,new T.ConeGeometry(.12,1.3),0xffd766,1.2,y+6.2,0);flag(g,y+3.6,11);return 14.5},
 lean(g){put(g,new T.BoxGeometry(4.2,3,4.2),0x9c7458,0,1.2,0);spire(g,0xa9805f,0,2.6,0,2);g.rotation.z=.157;return 13},
 mosque(g,y){put(g,new T.BoxGeometry(4.2,2.6,4.2),0xece5d6,0,y+1.3,0);for(const [x,r] of [[0,1.5],[-1.9,.8],[1.9,.8]]){put(g,new T.SphereGeometry(r,18,12),0xf6f1e6,x,y+2.6+r*.6,0);put(g,new T.ConeGeometry(.08,.8),0xd8b35a,x,y+3+r*1.75,0)}
  for(const z of [-2.2,2.2]){put(g,new T.CylinderGeometry(.28,.4,9,10),0xece5d6,-2.1,y+4.5,z);put(g,new T.SphereGeometry(.42,12,8),0xf6f1e6,-2.1,y+9.2,z)}return 10.5},
 wood(g,y){for(let k=0;k<3;k++){put(g,new T.BoxGeometry(3.4-k*.9,1.3,3.4-k*.9),0x6d3f25,0,y+.65+k*1.9,0);const r=put(g,new T.ConeGeometry(3.3-k*.8,.9,4),0x8c5a35,0,y+1.6+k*1.9,0);r.rotation.y=Math.PI/4}put(g,new T.ConeGeometry(.14,1.1),0xffc23d,0,y+6.6,0);return 7.6},
 observatory(g){const s=new T.Shape([new T.Vector2(-2.1,0),new T.Vector2(2.1,0),new T.Vector2(2.1,4.4)]);put(g,new T.ExtrudeGeometry(s,{depth:.8,bevelEnabled:false}),0xd9a47b,0,0,-.4)
  const arc=put(g,new T.TorusGeometry(1.8,.16,6,24,Math.PI),0xf2e3c8,0,2.2,0);arc.rotation.set(0,Math.PI/2,Math.PI);return 5.4},
 well(g){put(g,new T.CylinderGeometry(2.1,2.2,.9,24,1,true),0xc07a52,0,.45,0).material.side=T.DoubleSide;const w=put(g,new T.CircleGeometry(2.05,24),0x2f5e5c,0,.3,0);w.rotation.x=-Math.PI/2;return 3},
 palace(g,y){for(const x of [-5,0,5]){for(const a of [-1,1])for(const b of [-1,1])put(g,new T.CylinderGeometry(.13,.16,2.2,8),0xe3b083,x+a,y+1.1,b);put(g,new T.BoxGeometry(2.8,.2,2.8),0xcf8c5c,x,y+2.3,0);put(g,new T.SphereGeometry(1.25,16,8,0,7,0,Math.PI/2),0xc97445,x,y+2.4,0)}return 5}
}
export function addLandmarks(scene,floors){
 const list=shrines.map(s=>{
  const g=new T.Group(),y=s.host<0?0:floors(s.host)*3.15,top=make[s.kind](g,y)
  g.position.set(s.x,0,s.z);scene.add(g)
  const sign=label(s.name);sign.position.set(s.x,s.host<0?top+1:y+top+1,s.z);sign.scale.set(9,1.3,1);scene.add(sign)
  return {s,g,sign}
 })
 return p=>{for(const {s,g,sign} of list){const d=Math.hypot(s.x-p.x,s.z-p.z);g.visible=d<330;sign.visible=d<95}}
}
function instances(scene,geometry,items,material=lambert(0xffffff)){
 const m=new T.InstancedMesh(geometry,material,items.length),o=new T.Object3D()
 items.forEach(({x,y,z,turn=0,s=1,color},i)=>{o.position.set(x,y,z);o.rotation.y=turn;o.scale.setScalar(s);o.updateMatrix();m.setMatrixAt(i,o.matrix);if(color!==undefined)m.setColorAt(i,new T.Color(color))})
 m.frustumCulled=false;scene.add(m);return m
}
export function addLife(scene,water){
 let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,pick=a=>a[Math.floor(rnd()*a.length)]
 const people=[],shades=[],diyas=[]
 for(let z=-1860;z<1365;z+=4.2){
  const edge=bank(z)
  if(rnd()<.62){const x=edge-1.5-rnd()*15;people.push({x,z:z+rnd()*3,y:elevation(x,z),turn:rnd()*6.3,s:.88+rnd()*.16,color:pick([0xe8612c,0xf4efe4,0xf2b632,0xb8324a,0x2f7f7a,0x4d5fa8,0xf7dcc0,0xd9478a])})}
  if(rnd()<.2)shades.push({x:edge-11.6-rnd()*1.5,y:0,z,turn:rnd()*6,color:pick([0xd9a05b,0xc98546,0xe6bd7f,0xb5532f])})
  for(let k=0;k<3;k++)diyas.push(edge+2+rnd()*rnd()*60,water+.12,z+rnd()*4)
 }
 instances(scene,new T.LatheGeometry([[.23,0],[.2,.45],[.15,.85],[.21,1.2],[.18,1.32],[.06,1.4]].map(p=>new T.Vector2(...p)),9),people)
 instances(scene,new T.SphereGeometry(.14,8,6).translate(0,1.5,0),people.map(p=>({...p,color:pick([0x7b4b30,0x5d3823,0x936040])})))
 instances(scene,new T.ConeGeometry(1.7,.55,14,1,true).translate(0,2.35,0),shades,new T.MeshLambertMaterial({color:0xffffff,side:T.DoubleSide}))
 instances(scene,new T.CylinderGeometry(.04,.04,2.4,5).translate(0,1.2,0),shades.map(s=>({...s,color:0x7a5230})))
 instances(scene,new T.BoxGeometry(1.9,.32,1.5).translate(0,.3,0),shades.map(s=>({...s,color:0x9a6a3e})))
 const dot=document.createElement('canvas');dot.width=dot.height=32;const c=dot.getContext('2d'),r=c.createRadialGradient(16,16,0,16,16,16)
 r.addColorStop(0,'#fff');r.addColorStop(.3,'#ffc35a');r.addColorStop(1,'#0000');c.fillStyle=r;c.fillRect(0,0,32,32);const map=new T.CanvasTexture(dot)
 function glowing(points,size){
  const m=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(points,3)),new T.PointsMaterial({map,size,color:0xffb050,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
  m.frustumCulled=false;scene.add(m);return m}
 const river=glowing(diyas,.55)
 // Lamp posts, one at each ghat.
 const posts=ghats.map((_,i)=>{const [x,z]=landing(i);return {x:x-1.5,y:0,z:z+4,color:0x3d3a38}})
 instances(scene,new T.CylinderGeometry(.05,.08,4.6,6).translate(0,2.3,0),posts)
 const lampGlow=glowing(posts.flatMap(p=>[p.x,4.7,p.z]),3.2)
 // Evening aarti: seven platforms at Dashashwamedh.
 const aarti=new T.Group(),[,az]=landing(ghats.findIndex(g=>g[0]==='Dashashwamedh')),fires=[]
 for(let k=-3;k<=3;k++){const z=az+k*3.4,x=bank(z)-8.5,y=elevation(x,z)
  put(aarti,new T.BoxGeometry(1.7,.7,1.7),0xe0672c,x,y+.35,z);put(aarti,new T.CylinderGeometry(.17,.3,1.35,8),0xf3c13a,x-.3,y+1.4,z);put(aarti,new T.SphereGeometry(.15,8,6),0x7b4b30,x-.3,y+2.2,z)
  for(let j=0;j<5;j++)fires.push(x+.35,y+1.9+j*.2,z+(j%2?.12:-.12)*(5-j)/2)}
 scene.add(aarti);const fire=glowing(fires,1.1);const aartiParts=[aarti,fire]
 // Smoke over the two cremation ghats, seen from a distance only as haze.
 const smoke=ghats.filter(g=>['Manikarnika','Harishchandra'].includes(g[0])).flatMap(g=>{const x=bank(g[2])-9
  return Array.from({length:14},(_,k)=>{const m=new T.Sprite(new T.SpriteMaterial({map,color:0x8a8580,transparent:true,opacity:.1,depthWrite:false}));m.userData={x,z:g[2],k};scene.add(m);return m})})
 let glow=0
 return {
  night(n,mode){
   glow=n;river.visible=lampGlow.visible=n>.05;lampGlow.material.opacity=n
   const ist=(Date.now()/36e5+5.5)%24,on=mode==='evening'||mode==='real'&&ist>17.75&&ist<19.75;for(const a of aartiParts)a.visible=on
  },
  move(t){
   river.material.opacity=glow*(.8+.2*Math.sin(t*.006));river.position.z=Math.sin(t*.00005)*6;fire.material.size=1.1+.2*Math.sin(t*.02)
   for(const m of smoke){const {x,z,k}=m.userData,a=(t*.00006+k/14)%1;m.position.set(x+a*9,elevation(x,z)+a*24,z+Math.sin(a*5+k)*2.5);m.scale.setScalar(2+a*9);m.material.opacity=.16*(1-a)}
  }
 }
}
