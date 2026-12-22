import * as T from 'three'
import {buildings,roads,shore,bank,elevation,inside,shrines,ghats,landing,toLatLng,RISE,LIMIT} from './geo.js'
import {addLandmarks,addLife} from './scenery.js'
import {createStores} from './stores.js'
import {createCrowd,dayFactor} from './crowd.js'
import {createSound} from './sound.js'

const WATER=-6.1
export const floors=i=>2+(i*71%5)
function texture(type,style=0){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=256
 const c=canvas.getContext('2d')
 const rect=(color,...args)=>{c.fillStyle=color;c.fillRect(...args)}
 rect('#fff4e4',0,0,256,256)
 if(type==='wall'&&style===1){
  // Plastered concrete with plain windows, water stains and pipes.
  rect('#c9b8a4',0,0,256,14);rect('#d8cbb8',0,14,256,4)
  for(const x of [66]){rect('#efe3cf',x-6,66,136,132);rect('#2f3b40',x,72,124,120);rect('#4d6f78',x+5,77,54,110);rect('#456069',x+65,77,54,110);for(let i=0;i<8;i++)rect('#5a4a3c',x+6+i*15,74,3,116);rect('#bfae98',x-14,52,152,10)}
  for(let i=0;i<9;i++)rect('rgba(70,55,40,.10)',i*31+Math.random()*18,14,5+Math.random()*9,60+Math.random()*170)
  rect('#8f8577',236,0,7,256)
 }else if(type==='wall'&&style===2){
  // Old carved haveli: exposed brick, wooden shutters and a deep cornice.
  for(let i=0;i<22;i++)for(let j=0;j<9;j++)rect(['#e2b9a0','#d6a78c','#edc9b2'][(i*3+j*5)%3],j*32+(i%2)*16-16,i*12+20,30,10)
  rect('#8b6a50',0,0,256,8);for(let i=0;i<16;i++)rect('#a9826200'.slice(0,7),i*16+3,8,10,12)
  rect('#f0dcc0',62,62,132,146);c.fillStyle='#e9d0b0';c.beginPath();c.moveTo(62,64);c.quadraticCurveTo(128,18,194,64);c.fill()
  rect('#3f6a62',74,72,52,126);rect('#38605a',130,72,52,126);for(let i=0;i<14;i++)rect('#2b4c47',78,78+i*8.5,100,3);rect('#c9a888',54,204,148,9)
 }else if(type==='wall'){
  rect('#ad927e',0,0,256,12)
  rect('#fff',0,3,256,4)
  rect('#ddc5ae',0,12,256,18)
  rect('#dbba99',64,77,128,137)
  rect('#342d31',74,80,108,123)
  c.fillStyle='#44353a';c.beginPath();c.arc(128,86,54,Math.PI,2*Math.PI);c.fill()
  for(let i=0;i<5;i++)rect('#99735a',80+i*22,86,4,116)
  rect('#fff7ec',52,198,152,10)
  rect('#946b52',55,208,146,6)
  for(let i=0;i<10;i++)rect('#693e2f',56+i*16,157,3,41)
  rect('#714831',50,154,156,6)
 }else{
  for(let i=0;i<8;i++){
   rect('#b0a292',0,i*32,256,2)
   for(let j=0;j<4;j++)rect('#b0a292',j*64+i%2*32,i*32,2,32)
  }
 }
 for(let i=0;i<16000;i++)rect('rgba(62,36,20,.09)',Math.random()*256,Math.random()*256,2,3)
 return repeat(canvas)
}
function repeat(canvas){
 const t=new T.CanvasTexture(canvas)
 t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace
 return t
}
// A 4 by 4 block of window bays, a few of them lit after dark.
function lamps(style=0){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256
 const c=canvas.getContext('2d');c.fillStyle='#000';c.fillRect(0,0,256,256)
 for(const [x,y,color] of [[0,1,'#ffb35c'],[2,0,'#ff9f45'],[3,2,'#ffd08a'],[1,3,'#ffb35c'],[2,2,'#ffc77a']]){const u=x*64,v=y*64;c.fillStyle=color;c.fillRect(u+19,v+(style?19:21),style===2?26:style?29:26,30);if(!style){c.beginPath();c.arc(u+32,v+21,13,Math.PI,2*Math.PI);c.fill()}c.fillStyle='#2a1608';for(let k=1;k<4;k++)c.fillRect(u+18+k*7,v+8,1.5,43)}
 const t=repeat(canvas);t.repeat.set(.25,.25);return t
}
// Batch nearby surfaces so each material needs only one draw call.
function batch(scene,map,glow,power=0){
 const vertices=[],colors=[],uv=[],indices=[]
 function face(points,color,w=1,h=1){
  const start=vertices.length/3
  const tint=new T.Color(color)
  for(const p of points){vertices.push(...p);colors.push(tint.r,tint.g,tint.b)}
  uv.push(0,0,w,0,w,h,0,h)
  indices.push(start,start+1,start+2,start,start+2,start+3)
 }
 function finish(){
  const g=new T.BufferGeometry()
  for(const [name,a,n] of [['position',vertices,3],['color',colors,3],['uv',uv,2]])
   g.setAttribute(name,new T.Float32BufferAttribute(a,n))
  g.setIndex(indices);g.computeVertexNormals()
  scene.add(new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map,...(glow&&{emissive:0xffffff,emissiveMap:glow,emissiveIntensity:power})})))
 }
 return {face,finish}
}
const palette=[0xe7af76,0xce7857,0xffde99,0xe8bd99,0xdeb178,0xf2d0a5,0x93c8c1,0xc88870,0xf0e4d0,0xe59a8a,0x9fb8d8,0xf3c65a,0xd8c0a8,0xb9cf9f]
function build(scene,x,z,wall,stone,glow,power){
 const plain=batch(scene,null),styles=wall.map((w,k)=>batch(scene,w,glow[k],power)),tiles=batch(scene,stone)
 const nearby=shrines.filter(s=>s.ring&&Math.hypot(s.x-x,s.z-z)<300).map(s=>s.ring)
 buildings.forEach((ring,i)=>{
  if(Math.hypot(ring[0][0]-x,ring[0][1]-z)>245)return
  nearby.push(ring)
  const count=floors(i),h=count*3.15
  const roof=ring.map(([a,b])=>[a,h,b])
  // Rooftop water tanks and stair rooms, as on almost every house here.
  const cx=ring.reduce((s,p)=>s+p[0],0)/ring.length,cz=ring.reduce((s,p)=>s+p[1],0)/ring.length
  if(Math.hypot(cx-x,cz-z)<150&&inside(cx,cz,ring)&&!shrines.some(s=>s.host===i)){
   const block=(x0,x1,z0,z1,y0,y1,c)=>{plain.face([[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0]],c);plain.face([[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]],c);plain.face([[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]],c);plain.face([[x1,y0,z0],[x1,y0,z1],[x1,y1,z1],[x1,y1,z0]],c);plain.face([[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]],c)}
   if(i%3===0)block(cx-1.3,cx+1.3,cz-1.2,cz+1.2,h,h+2.3,palette[(i+3)%palette.length])
   if(i%3!==1){const tx=cx+(i%3?0:.4),y=h+(i%3?.5:2.3),n=8,rim=k=>[tx+Math.cos(k*2*Math.PI/n)*.62,cz+Math.sin(k*2*Math.PI/n)*.62];for(let k=0;k<n;k++){const [a,b]=rim(k),[u,v]=rim(k+1);plain.face([[a,y,b],[u,y,v],[u,y+1.25,v],[a,y+1.25,b]],i%5?0x24272a:0xe6e2d6);plain.face([[a,y+1.25,b],[u,y+1.25,v],[tx,y+1.5,cz],[tx,y+1.5,cz]],i%5?0x303437:0xf0ece2)}}
  }
  const triangles=T.ShapeUtils.triangulateShape(ring.map(p=>new T.Vector2(...p)),[])
  for(const [a,b,c] of triangles)plain.face([roof[a],roof[b],roof[c],roof[c]],0xc69578)
  ring.forEach(([a,b],j)=>{
   const k=(j+1)%ring.length,[u,v]=ring[k]
   styles[(i*13+(i>>3))%3].face([[a,0,b],[u,0,v],roof[k],roof[j]],palette[i*5%palette.length],Math.max(1,Math.round(Math.hypot(a-u,b-v)/3)),count)
   plain.face([roof[j],roof[k],[u,h+.46,v],[a,h+.46,b]],0xffd49f)
  })
 })
 for(const [width,path] of roads){
  for(let i=1;i<path.length;i++){
   const [a,b]=path[i-1],[u,v]=path[i]
   if(Math.hypot(a-x,b-z)>370||a>bank(b)-12||u>bank(v)-12)continue
   const len=Math.hypot(u-a,v-b)||1,dx=(v-b)*width/2/len,dz=(a-u)*width/2/len
   const y=.012
   if(width>=6)plain.face([[a+dx,y,b+dz],[a-dx,y,b-dz],[u-dx,y,v-dz],[u+dx,y,v+dz]],0x77716a)
   else tiles.face([[a+dx,y,b+dz],[a-dx,y,b-dz],[u-dx,y,v-dz],[u+dx,y,v+dz]],width>=4?0xa89a8a:0xb8a48c,width/3.2,len/3.2)
  }
 }
 for(let i=1;i<shore.length;i++){
  const [a,b]=shore[i-1],[u,v]=shore[i]
  if(Math.abs(b-z)>380)continue
  tiles.face([[0,0,b],[a-11,0,b],[u-11,0,v],[0,0,v]],0xe0ba94,Math.round(a/5),1)
  for(let j=0;j<22;j++){
   const d=11-j*.5,h=-j*RISE,c=j%6===0?0xc17654:0xe4b38a
   plain.face([[a-d,h,b],[u-d,h,v],[u-d,h-RISE,v],[a-d,h-RISE,b]],j%6===5?0xf0d9b8:j%2?0xb87a58:0x9c5f45)
   tiles.face([[a-d,h-RISE,b],[a-d+.5,h-RISE,b],[u-d+.5,h-RISE,v],[u-d,h-RISE,v]],c,.1,1)
  }
 }
 for(const part of [plain,...styles,tiles])part.finish()
 return nearby
}
export function label(text){
 const c=document.createElement('canvas');c.width=768;c.height=112
 const ctx=c.getContext('2d')
 ctx.fillStyle='#092d30';ctx.fillRect(0,0,768,112)
 ctx.fillStyle='#ffd083';ctx.font='bold 58px sans-serif';ctx.textAlign='center';ctx.fillText(text,384,76)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 const s=new T.Sprite(new T.SpriteMaterial({map}));s.scale.set(6,.875,1)
 return s
}
// Height of the sun over Varanasi in degrees, from the real clock.
export function sunHeight(ms=Date.now()){
 const d=new Date(ms),day=(ms-Date.UTC(d.getUTCFullYear(),0,0))/864e5,rad=Math.PI/180
 const tilt=-23.44*Math.cos(2*Math.PI*(day+10)/365.25)*rad,hour=(d.getUTCHours()+d.getUTCMinutes()/60+83/15-12)*15*rad
 return {height:Math.asin(Math.sin(25.3*rad)*Math.sin(tilt)+Math.cos(25.3*rad)*Math.cos(tilt)*Math.cos(hour))/rad,east:Math.sin(hour)<0}
}
const LIGHT={morning:{height:7,east:true},day:{height:48,east:true},evening:{height:-1,east:false},night:{height:-25,east:false}}
export function createStreet(search,exit){
 const el=document.querySelector('#world'),canvas=el.querySelector('canvas')
 const renderer=new T.WebGLRenderer({canvas,antialias:false})
 renderer.setPixelRatio(Math.min(1.35,devicePixelRatio))
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(69,1,.055,600)
 camera.rotation.order='YXZ'
 scene.fog=new T.FogExp2(0xffe2bf,.0075)
 const ambient=new T.HemisphereLight(0xfff5ef,0xffd3a9,1.85);scene.add(ambient)
 const sun=new T.DirectionalLight(0xffe4be,2.05)
 scene.add(sun)
 const wall=[0,1,2].map(k=>texture('wall',k)),stone=texture('stone'),glow=[0,1,2].map(lamps)
 const river=new T.Mesh(new T.PlaneGeometry(4000,4000),new T.MeshBasicMaterial({color:0x528883}))
 river.rotation.x=-Math.PI/2;river.position.set(1400,WATER,0);scene.add(river)
 const ripples=new T.Mesh(new T.PlaneGeometry(4000,4000),new T.ShaderMaterial({
  uniforms:{time:{value:0},tint:{value:new T.Color()}},transparent:true,
  vertexShader:'varying vec3 pos;void main(){pos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}',
  fragmentShader:`varying vec3 pos;uniform float time;uniform vec3 tint;
   void main(){
    vec2 p=pos.xz;
    float wave=sin(p.x*3.+sin(p.y*3.+time)+time)*sin(p.y*11.+sin(p.x*5.-time));
    float light=smoothstep(.68,.96,wave);
    gl_FragColor=vec4(tint,light*.6*(1.-smoothstep(10.,75.,distance(cameraPosition,pos))));
    #include <colorspace_fragment>
   }`
 }))
 ripples.rotation.x=-Math.PI/2;ripples.position.set(1400,WATER+.02,0);scene.add(ripples)
 const skyLook={low:{value:new T.Color()},high:{value:new T.Color()},sun:{value:new T.Vector3()},disc:{value:new T.Color()},night:{value:0}}
 const sky=new T.Mesh(new T.SphereGeometry(450,32,24),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:skyLook,vertexShader:'varying vec3 d;void main(){d=position/450.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 d;uniform vec3 low,high,sun,disc;uniform float night;
   float star(vec3 p){vec3 c=floor(p*150.);return step(.9988,fract(sin(dot(c,vec3(12.9,78.2,37.7)))*43758.5));}
   void main(){vec3 n=normalize(d);float s=max(0.,dot(n,sun));
    vec3 c=mix(low,high,smoothstep(0.,.5,n.y))+disc*(pow(s,900.)*1.6+pow(s,14.)*.28);
    gl_FragColor=vec4(c+star(n)*night*.8*smoothstep(.03,.3,n.y),1.);
    #include <colorspace_fragment>
   }`
 }))
 scene.add(sky)
 function mesh(parent,geometry,color,x,y,z){
  const m=new T.Mesh(geometry,new T.MeshLambertMaterial({color}))
  m.position.set(x,y,z);parent.add(m);return m
 }
 ghats.forEach(([name],i)=>{
  const [x,z]=landing(i)
  const sign=label(name+' Ghat');sign.position.set(x-3,4.2,z);scene.add(sign)
  if(i%3)return
  // Decorative sandstone pavilion beside some landings.
  const kiosk=new T.Group()
  kiosk.position.set(bank(z-8)-18,0,z-8)
  for(const a of [-1.3,1.3])for(const b of [-1.3,1.3]){
   mesh(kiosk,new T.CylinderGeometry(.12,.18,3,8),0xe5a46e,a,1.5,b)
   for(const h of [.22,2.8])mesh(kiosk,new T.BoxGeometry(.46,.4,.46),0x9a5037,a,h,b)
  }
  mesh(kiosk,new T.BoxGeometry(3.7,.26,3.7),0xad5734,0,3,0)
  mesh(kiosk,new T.BoxGeometry(3.95,.12,3.95),0xf1b86f,0,3.18,0)
  mesh(kiosk,new T.SphereGeometry(1.56,16,10,0,Math.PI*2,0,Math.PI/2),0xc97445,0,3.2,0)
  mesh(kiosk,new T.CylinderGeometry(.04,.3,1.1),0xffb244,0,5,0)
  scene.add(kiosk)
 })
 const temples=addLandmarks(scene,floors),life=addLife(scene,WATER),stores=createStores(scene),crowd=createCrowd(scene,WATER),sound=createSound();let crowdSize=100
 // Appears in front of the player when a hiding place is found.
 const chest=new T.Group();chest.visible=false;scene.add(chest)
 mesh(chest,new T.BoxGeometry(.8,.45,.5),0x7a4a21,0,.22,0);mesh(chest,new T.CylinderGeometry(.25,.25,.8,12,1,false,0,Math.PI),0x8d5a2b,0,.45,0).rotation.set(0,0,Math.PI/2)
 for(const x of [-.28,.28])mesh(chest,new T.BoxGeometry(.07,.52,.54),0xe9b53d,x,.24,0)
 const beam=new T.Mesh(new T.CylinderGeometry(.12,.3,14,20,1,true),new T.MeshBasicMaterial({color:0xffd166,transparent:true,opacity:.22,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}))
 beam.position.y=7;chest.add(beam)
 let chestUntil=0
 // Moored river boats and pennants along the ghats.
 const boats=[]
 for(let z=-1880;z<1390;z+=19){
  const boat=new T.Group()
  boat.position.set(bank(z)+5+Math.abs(z%13),WATER+.04,z)
  boat.rotation.y=Math.sin(z)*.8
  const hull=mesh(boat,new T.SphereGeometry(1,12,8,0,Math.PI*2,Math.PI/2,Math.PI/2),0x773920,0,.45,0)
  hull.scale.set(1,.75,4);hull.material.side=T.DoubleSide
  for(let i=-2;i<=2;i++)mesh(boat,new T.BoxGeometry(1.6,.08,.32),0xd89254,0,.4,i)
  mesh(boat,new T.BoxGeometry(1.8,.13,3),palette[Math.abs(z%8)],0,1.65,0)
  for(const k of [-.8,.8])for(const l of [-1,1])mesh(boat,new T.BoxGeometry(.06,1.4,.06),0x573622,k,1,l)
  scene.add(boat);boats.push(boat)
  mesh(scene,new T.CylinderGeometry(.045,.06,5),0x6b4433,bank(z)-10,2.25,z)
  mesh(scene,new T.BoxGeometry(.04,.68,1.25),0xf35a12,bank(z)-10,4.32,z+.63)
 }
 let group,nearby,origin,active=false,yaw=0,pitch=0,last=0,mode='real',night=0,lightAt=-1e9,whereAt=0
 const p=camera.position,keys=new Set(),move={x:0,y:0}
 const collect=document.querySelector('#collect'),where=document.querySelector('#where')
 const mix=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t),ramp=T.MathUtils.smoothstep
 function light(){
  const {height,east}=LIGHT[mode]||sunHeight(),day=ramp(height,-7,14),glowing=ramp(height,-12,0)*(1-ramp(height,6,24)),was=night
  night=1-ramp(height,-7,5)
  const a=Math.max(-.05,height*Math.PI/180),side=east?1:-1
  skyLook.sun.value.set(Math.cos(a)*side,Math.sin(a),.35).normalize();sun.position.copy(skyLook.sun.value).multiplyScalar(100)
  sun.color.copy(mix(0xffa060,0xfff0d4,ramp(height,2,28)));sun.intensity=2.1*ramp(height,-2,9)
  ambient.color.copy(mix(0x8fa6d8,0xfff5ef,day));ambient.groundColor.copy(mix(0x5b4a4a,0xffd3a9,day));ambient.intensity=1.25+.6*day
  skyLook.low.value.copy(mix(0x1b2747,0xdfe6e4,day)).lerp(new T.Color(0xffbe8a),glowing*.8)
  skyLook.high.value.copy(mix(0x0a1230,0x5a9fd0,day)).lerp(new T.Color(0x6a6fa5),glowing*.45)
  skyLook.disc.value.copy(mix(0xff8a3c,0xfff3d0,ramp(height,2,28))).multiplyScalar(ramp(height,-9,2));skyLook.night.value=night
  scene.fog.color.copy(skyLook.low.value)
  river.material.color.copy(mix(0x101f33,0x4d8078,day)).lerp(new T.Color(0xb9785a),glowing*.35)
  ripples.material.uniforms.tint.value.copy(mix(0x7f95c4,0xfff0cc,day)).lerp(new T.Color(0xffb277),glowing*.6)
  life.night(night,mode);stores.night(night)
  if(group&&Math.abs(was-night)>.02)refresh()
 }
 function refresh(){
  if(group){
   group.children.forEach(m=>{m.geometry.dispose();m.material.dispose()})
   scene.remove(group)
  }
  group=new T.Group();scene.add(group);origin=p.clone()
  nearby=build(group,p.x,p.z,wall,stone,glow,night*.9)
  stores.build(p.x,p.z,mode);crowd.build(p.x,p.z,mode,night)
 }
 function resize(){
  renderer.setSize(innerWidth,innerHeight,false)
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
 }
 addEventListener('resize',resize)
 function walk(dx,dz){
  const x=p.x+dx,z=p.z+dz
  if(x<LIMIT.west||z<LIMIT.north||z>LIMIT.south||x>bank(z)-1||nearby.some(r=>inside(x,z,r)))return
  p.x=x;p.z=z
 }
 function frame(t){
  if(!active)return
  const dt=Math.min(.12,(t-last)/1000);last=t
  const held=(...codes)=>Number(codes.some(k=>keys.has(k)))
  yaw+=dt*1.8*(held('ArrowLeft')-held('ArrowRight'))
  const forward=held('KeyW','ArrowUp')-held('KeyS','ArrowDown')-move.y
  const right=held('KeyD')-held('KeyA')+move.x
  const speed=dt*(held('ShiftLeft')?10:4.5)/Math.max(1,Math.hypot(right,forward))
  walk((right*Math.cos(yaw)-forward*Math.sin(yaw))*speed,0)
  walk(0,(-forward*Math.cos(yaw)-right*Math.sin(yaw))*speed)
  p.y=1.68+elevation(p.x,p.z)
  camera.rotation.set(pitch,yaw,0,'YXZ');sky.position.copy(p)
  if(t-lightAt>20000){lightAt=t;light()}
  if(Math.hypot(p.x-origin.x,p.z-origin.z)>55)refresh()
  temples(p);life.move(t);crowd.move(t,dt,p);sound.update(t,p,crowdSize/100*dayFactor(mode))
  if(chest.visible){chest.rotation.y=t*.0008;if(t>chestUntil)chest.visible=false}
  if(t-whereAt>250){whereAt=t;where.textContent=nearestName()}
  for(const b of boats){b.visible=Math.abs(b.position.z-p.z)<200;b.position.y=WATER+.01+.07*Math.sin(t*.002+b.position.z)}
  ripples.material.uniforms.time.value=t*.001
  renderer.render(scene,camera)
  requestAnimationFrame(frame)
 }
 function nearestName(){
  let best='',distance=1e9
  const see=(name,x,z,bias)=>{const d=Math.hypot(x-p.x,z-p.z)*bias;if(d<distance){distance=d;best=name+(d/bias>12?' · '+Math.round(d/bias)+' m':'')}}
  ghats.forEach(([name],i)=>see(name+' Ghat',...landing(i),1));shrines.forEach(s=>see(s.name,s.x,s.z,1.3))
  return best
 }
 function reset(){keys.clear();move.x=move.y=0}
 addEventListener('blur',reset)
 addEventListener('keydown',e=>{
  if(!active||e.target.closest?.('input,textarea,dialog'))return
  if(e.code==='Escape')exit()
  else if(e.code==='KeyE')collect.click()
  else keys.add(e.code)
 })
 addEventListener('keyup',e=>keys.delete(e.code))
 collect.onclick=()=>search(p.x,p.z)
 canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
 canvas.onpointermove=e=>{
  if(!canvas.hasPointerCapture(e.pointerId))return
  yaw-=e.movementX*.005;pitch=T.MathUtils.clamp(pitch-e.movementY*.005,-1.28,1.28)
 }
 const pad=document.querySelector('#pad')
 function steer(e){
  const r=pad.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2
  const scale=Math.max(40,Math.hypot(x,y))
  move.x=x/scale;move.y=y/scale
  pad.firstChild.style.transform='translate('+move.x*32+'px,'+move.y*32+'px)'
 }
 pad.onpointerdown=e=>{pad.setPointerCapture(e.pointerId);steer(e)}
 pad.onpointermove=e=>{if(pad.hasPointerCapture(e.pointerId))steer(e)}
 pad.onlostpointercapture=()=>{reset();pad.firstChild.style.transform=''}
 return {
  enter(i){
   const [x,z]=landing(i),from=Math.max(LIMIT.north+2,z-15)
   p.set(bank(from)-13,1.68,from)
   yaw=Math.atan2(p.x-x,from-z);pitch=.02
   this.resume()
  },
  resume(){sound.pause(false);resize();lightAt=-1e9;light();refresh();if(!active){active=true;last=performance.now();requestAnimationFrame(frame)}},
  leave(){reset();active=false;sound.pause(true)},
  crowd(v){if(v!==undefined&&v!==crowdSize){crowdSize=v;crowd.size(v);if(group)refresh()}},
  sound:()=>sound.toggle(),
  light(m){if(m!==mode){mode=m;lightAt=-1e9}},
  reveal(){
   chest.position.set(p.x-Math.sin(yaw)*3.6,0,p.z-Math.cos(yaw)*3.6);chest.position.y=elevation(chest.position.x,chest.position.z)
   chest.visible=true;chestUntil=performance.now()+9000
  },
  stats:()=>({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,...crowd.count()}),
  look(x,z,to=0,tilt=0){p.set(x,1.68,z);yaw=to;pitch=tilt;refresh()},
  location(){return toLatLng(p.x,p.z)}
 }
}
