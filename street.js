import * as T from 'three'
import city from './city.json'

const {buildings,roads,shore}=city
function bank(z){
 const i=Math.max(0,Math.min(shore.length-2,Math.floor((z+1900)/5)))
 return shore[i][0]+(shore[i+1][0]-shore[i][0])*(z-shore[i][1])/5
}
function elevation(x,z){
 return Math.min(0,Math.floor((bank(z)-x-11)*2)*.17)
}
function texture(type){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=256
 const c=canvas.getContext('2d')
 const rect=(color,...args)=>{c.fillStyle=color;c.fillRect(...args)}
 rect('#fff4e4',0,0,256,256)
 if(type==='wall'){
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
 const t=new T.CanvasTexture(canvas)
 t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace
 return t
}
// Batch nearby surfaces so each material needs only one draw call.
function batch(scene,map){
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
  scene.add(new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map})))
 }
 return {face,finish}
}
const palette=[0xe7af76,0xce7857,0xffde99,0xe8bd99,0xdeb178,0xf2d0a5,0x93c8c1,0xc88870]
function build(scene,x,z,wall,stone){
 const plain=batch(scene,null),houses=batch(scene,wall),tiles=batch(scene,stone)
 const nearby=[]
 buildings.forEach((ring,i)=>{
  if(Math.hypot(ring[0][0]-x,ring[0][1]-z)>245)return
  nearby.push(ring)
  const floors=2+(i*71%5),h=floors*3.15
  const roof=ring.map(([a,b])=>[a,h,b])
  const triangles=T.ShapeUtils.triangulateShape(ring.map(p=>new T.Vector2(...p)),[])
  for(const [a,b,c] of triangles)plain.face([roof[a],roof[b],roof[c],roof[c]],0xc69578)
  ring.forEach(([a,b],j)=>{
   const k=(j+1)%ring.length,[u,v]=ring[k]
   houses.face([[a,0,b],[u,0,v],roof[k],roof[j]],palette[i%8],Math.max(1,Math.round(Math.hypot(a-u,b-v)/3)),floors)
   plain.face([roof[j],roof[k],[u,h+.46,v],[a,h+.46,b]],0xffd49f)
  })
 })
 for(const [width,path] of roads){
  for(let i=1;i<path.length;i++){
   const [a,b]=path[i-1],[u,v]=path[i]
   if(Math.hypot(a-x,b-z)>370||a>bank(b)-12||u>bank(v)-12)continue
   const len=Math.hypot(u-a,v-b)||1,dx=(v-b)*width/2/len,dz=(a-u)*width/2/len
   const y=.012
   plain.face([[a+dx,y,b+dz],[a-dx,y,b-dz],[u-dx,y,v-dz],[u+dx,y,v+dz]],width>=4?0x897e72:0xc7ac89)
  }
 }
 for(let i=1;i<shore.length;i++){
  const [a,b]=shore[i-1],[u,v]=shore[i]
  if(Math.abs(b-z)>380)continue
  tiles.face([[0,0,b],[a-11,0,b],[u-11,0,v],[0,0,v]],0xe0ba94,Math.round(a/5),1)
  for(let j=0;j<22;j++){
   const d=11-j*.5,h=-j*.17,c=j%6===0?0xc17654:0xe4b38a
   plain.face([[a-d,h,b],[u-d,h,v],[u-d,h-.17,v],[a-d,h-.17,b]],0x96543d)
   tiles.face([[a-d,h-.17,b],[a-d+.5,h-.17,b],[u-d+.5,h-.17,v],[u-d,h-.17,v]],c,.1,1)
  }
 }
 for(const part of [plain,houses,tiles])part.finish()
 return nearby
}
function inside(x,z,ring){
 let hit=false
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,b]=ring[i],[c,d]=ring[j]
  if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit
 }
 return hit
}
function label(text){
 const c=document.createElement('canvas');c.width=768;c.height=112
 const ctx=c.getContext('2d')
 ctx.fillStyle='#092d30';ctx.fillRect(0,0,768,112)
 ctx.fillStyle='#ffd083';ctx.font='bold 58px sans-serif';ctx.textAlign='center';ctx.fillText(text,384,76)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 const s=new T.Sprite(new T.SpriteMaterial({map}));s.scale.set(6,.875,1)
 return s
}
export function createStreet(places,search,exit){
 const el=document.querySelector('#world'),canvas=el.querySelector('canvas')
 const renderer=new T.WebGLRenderer({canvas,antialias:false})
 renderer.setPixelRatio(Math.min(1.35,devicePixelRatio))
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(69,1,.055,600)
 camera.rotation.order='YXZ'
 scene.background=new T.Color(0xffe4be)
 scene.fog=new T.FogExp2(0xffe2bf,.009)
 scene.add(new T.HemisphereLight(0xfff5ef,0xffd3a9,1.85))
 const sun=new T.DirectionalLight(0xffe4be,2.05)
 sun.position.set(80,65,20);scene.add(sun)
 const wall=texture('wall'),stone=texture('stone')
 const river=new T.Mesh(new T.PlaneGeometry(4000,4000),new T.MeshBasicMaterial({color:0x528883}))
 river.rotation.x=-Math.PI/2;river.position.set(1400,-3.54,0);scene.add(river)
 const ripples=new T.Mesh(new T.PlaneGeometry(4000,4000),new T.ShaderMaterial({
  uniforms:{time:{value:0}},transparent:true,
  vertexShader:'varying vec3 pos;void main(){pos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}',
  fragmentShader:`varying vec3 pos;uniform float time;
   void main(){
    vec2 p=pos.xz;
    float wave=sin(p.x*3.+sin(p.y*3.+time)+time)*sin(p.y*11.+sin(p.x*5.-time));
    float light=smoothstep(.68,.96,wave);
    gl_FragColor=vec4(.99,.91,.72,light*.6*(1.-smoothstep(10.,75.,distance(cameraPosition,pos))));
   }`
 }))
 ripples.rotation.x=-Math.PI/2;ripples.position.set(1400,-3.52,0);scene.add(ripples)
 const sky=new T.Mesh(new T.SphereGeometry(450,32,24),new T.ShaderMaterial({
  side:T.BackSide,vertexShader:'varying float h;void main(){h=position.y/450.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying float h;void main(){gl_FragColor=vec4(mix(vec3(1.,.89,.75),vec3(.36,.69,.87),smoothstep(.0,.5,h)),1.);}'
 }))
 scene.add(sky)
 function mesh(parent,geometry,color,x,y,z){
  const m=new T.Mesh(geometry,new T.MeshLambertMaterial({color}))
  m.position.set(x,y,z);parent.add(m);return m
 }
 const markers=places.map(([name,lat])=>{
  const z=(25.3-lat)*110780,x=bank(z)-13
  const sign=label(name+' Ghat');sign.position.set(x,3.7,z);scene.add(sign)
  const seal=mesh(scene,new T.OctahedronGeometry(.45),0xffb425,x,1.4,z)
  seal.material.emissive.setHex(0x9a5100)
  // Decorative sandstone pavilion beside each landing.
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
  seal.userData.ring=mesh(scene,new T.TorusGeometry(.72,.045,8,36),0xffb425,x,1.4,z)
  return seal
 })
 // Moored river boats and pennants along the ghats.
 const boats=[]
 for(let z=-1880;z<1390;z+=19){
  const boat=new T.Group()
  boat.position.set(bank(z)+5+Math.abs(z%13),-3.5,z)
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
 let group,nearby,origin,active=false,yaw=0,pitch=0,last=0,nearest=0
 const p=camera.position,keys=new Set(),move={x:0,y:0}
 const collect=document.querySelector('#collect')
 function refresh(){
  if(group){
   group.children.forEach(m=>{m.geometry.dispose();m.material.dispose()})
   scene.remove(group)
  }
  group=new T.Group();scene.add(group);origin=p.clone()
  nearby=build(group,p.x,p.z,wall,stone)
 }
 function resize(){
  renderer.setSize(innerWidth,innerHeight,false)
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
 }
 addEventListener('resize',resize)
 function walk(dx,dz){
  const x=p.x+dx,z=p.z+dz
  if(x<10||z< -1870||z>1370||x>bank(z)-1||nearby.some(r=>inside(x,z,r)))return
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
  if(p.distanceTo(origin)>55)refresh()
  let distance=Infinity
  markers.forEach((m,i)=>{
   m.rotation.y=t*.002;m.position.y=1.4+Math.sin(t*.003)*.15
   if(!m.visible)return
   const d=Math.hypot(m.position.x-p.x,m.position.z-p.z)
   if(d<distance){nearest=i;distance=d}
  })
  for(const b of boats){b.visible=Math.abs(b.position.z-p.z)<200;b.position.y=-3.53+.07*Math.sin(t*.002+b.position.z)}
  collect.disabled=distance>3
  collect.hidden=!Number.isFinite(distance)
  collect.textContent=distance>3?places[nearest][0]+' · '+Math.ceil(distance)+' m':'Search '+places[nearest][0]+' Ghat'
  ripples.material.uniforms.time.value=t*.001
  renderer.render(scene,camera)
  requestAnimationFrame(frame)
 }
 function reset(){keys.clear();move.x=move.y=0}
 addEventListener('blur',reset)
 addEventListener('keydown',e=>{
  if(!active)return
  if(e.code==='Escape')exit()
  else if(e.code==='KeyE')collect.click()
  else keys.add(e.code)
 })
 addEventListener('keyup',e=>keys.delete(e.code))
 collect.onclick=()=>search(nearest)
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
  progress(found,done){
   markers.forEach((m,i)=>{m.visible=m.userData.ring.visible=!done&&!found.includes(i)})
  },
  enter(i){
   const target=markers[i].position
   p.set(bank(target.z-17)-13,1.68,target.z-17)
   yaw=Math.atan2(p.x-target.x,p.z-target.z);pitch=-.05
   resize();refresh()
   if(!active){active=true;requestAnimationFrame(frame)}
  },
  leave(){reset();active=false},
  location(){return [25.3-p.z/110780,83+p.x/100650]}
 }
}
