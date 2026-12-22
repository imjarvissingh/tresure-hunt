// People, animals, vehicles, boats and birds. Models are merged once and drawn as instances;
// limbs swing in the vertex shader, so the processor only moves positions.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {roads,bank,elevation,reachable,landing,ghats,shrines} from './geo.js'
import {shopsNear,isOpen,trees} from './stores.js'

const clock={value:0},WHITE=0xffffff
function part(g,color,at=[0,0,0],rot=[0,0,0],swing=0,pivot=0,scale=[1,1,1]){
 g=g.index?g.toNonIndexed():g;g.deleteAttribute('uv')
 g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...at),new T.Quaternion().setFromEuler(new T.Euler(...rot)),new T.Vector3(...scale)))
 const n=g.attributes.position.count,c=new T.Color(color),col=new Float32Array(n*3),sw=new Float32Array(n*2)
 for(let i=0;i<n;i++){col.set([c.r,c.g,c.b],i*3);sw.set([swing,pivot],i*2)}
 g.setAttribute('color',new T.BufferAttribute(col,3));g.setAttribute('swing',new T.BufferAttribute(sw,2));return g
}
const cyl=(a,b,h,n=6)=>new T.CylinderGeometry(a,b,h,n),box=(...a)=>new T.BoxGeometry(...a),ball=(r,n=7)=>new T.SphereGeometry(r,n,5)
const lathe=(p,n=8)=>new T.LatheGeometry(p.map(q=>new T.Vector2(...q)),n)
const SKIN=0x8a5636,HAIR=0x17110e
// White surfaces take each person's own colour.
const head=(y=1.55,hair=HAIR,skin=SKIN)=>[part(ball(.115),skin,[0,y,0],[0,0,0],0,0,[1,1.2,1]),part(ball(.125),hair,[0,y+.045,-.025],[0,0,0],0,0,[1,1.05,1]),part(cyl(.05,.06,.12),skin,[0,y-.15,0])]
const arms=(color,y=1.36,len=.56)=>[-1,1].flatMap(s=>[part(cyl(.05,.04,len),color,[s*.235,y-len/2,0],[0,0,s*.09],s*.5,y),part(ball(.045,5),SKIN,[s*.265,y-len,0],[0,0,0],s*.5,y)])
const legs=color=>[-1,1].flatMap(s=>[part(cyl(.085,.06,.8),color,[s*.095,.43,0],[0,0,0],-s*.62,.85),part(box(.09,.06,.22),0x3a2a20,[s*.095,.04,.04],[0,0,0],-s*.62,.85)])
const MODELS={
 man:()=>[...legs(0xd8d2c4),part(lathe([[.2,.62],[.185,.95],[.2,1.25],[.17,1.4],[.06,1.45]]),WHITE,[0,0,0],[0,0,0],0,0,[1,1,.72]),...arms(WHITE),...head()],
 worker:()=>[...legs(0x2d3b52),part(lathe([[.17,.78],[.18,1.1],[.21,1.3],[.16,1.4],[.06,1.45]]),WHITE,[0,0,0],[0,0,0],0,0,[1,1,.7]),...arms(WHITE,1.36,.52),...head()],
 woman:()=>[part(lathe([[.26,.02],[.21,.5],[.17,.92]]),WHITE,[0,0,0],[0,0,0],.1,.9),part(lathe([[.16,.9],[.17,1.1],[.185,1.27],[.15,1.36],[.05,1.42]]),0xc7355a,[0,0,0],[0,0,0],0,0,[1,1,.75]),part(box(.13,.82,.03),WHITE,[.02,1.08,.14],[0,0,.55]),part(box(.24,.85,.03),WHITE,[.1,.98,-.16],[.06,0,0],.08,1.35),...arms(SKIN,1.32,.52),...head(1.5),part(ball(.075,6),HAIR,[0,1.5,-.13])],
 veiled:()=>[part(lathe([[.27,.02],[.21,.5],[.18,.92],[.2,1.25],[.13,1.38]]),WHITE,[0,0,0],[0,0,0],.1,.9),...arms(WHITE,1.3,.5),part(ball(.11),SKIN,[0,1.5,.025]),part(new T.SphereGeometry(.15,8,6,0,7,0,2),WHITE,[0,1.51,-.03]),part(box(.3,.5,.05),WHITE,[0,1.22,-.14],[.1,0,0])],
 sadhu:()=>[part(lathe([[.24,.05],[.2,.6],[.2,1.2],[.16,1.38],[.05,1.44]]),0xe8761a,[0,0,0],[0,0,0],.12,1),...arms(0xe8761a),...head(1.55,0x6a5a4c),part(new T.ConeGeometry(.085,.26,6),0xcfc7ba,[0,1.38,.09],[Math.PI-.2,0,0]),part(ball(.085,6),0x6a5a4c,[0,1.72,-.02]),part(cyl(.017,.017,1.7,4),0x6b4a2c,[.32,.85,.1])],
 visitor:()=>[...legs(0x6b6350),part(lathe([[.18,.8],[.19,1.1],[.21,1.3],[.16,1.4],[.06,1.45]]),WHITE,[0,0,0],[0,0,0],0,0,[1,1,.7]),...arms(0xd2a07c),...head(1.58,0x6b4a2a,0xd2a07c),part(box(.3,.44,.17),0x2c5d70,[0,1.17,-.21])],
 sitting:()=>[part(lathe([[.33,0],[.36,.1],[.25,.24],[.17,.34]]),WHITE,[0,0,.05],[0,0,0],0,0,[1,1,.85]),part(lathe([[.17,.24],[.18,.5],[.2,.68],[.06,.84]]),WHITE,[0,0,0],[0,0,0],0,0,[1,1,.75]),part(cyl(.05,.04,.5),WHITE,[.2,.5,.12],[-.75,0,.12]),part(cyl(.05,.04,.5),WHITE,[-.2,.5,.12],[-.75,0,-.12]),part(ball(.05,5),SKIN,[.22,.31,.3]),part(ball(.05,5),SKIN,[-.22,.31,.3]),...head(.96)],
 cow:()=>[part(ball(.5,9),WHITE,[0,.98,0],[0,0,0],0,0,[.62,.66,1.35]),part(ball(.2,6),WHITE,[0,1.36,.28],[0,0,0],0,0,[1,.8,1]),part(cyl(.13,.2,.55),WHITE,[0,1.14,.72],[.9,0,0]),part(box(.2,.22,.42),WHITE,[0,1.26,1.02],[.35,0,0]),part(box(.15,.12,.1),0x4a3a34,[0,1.15,1.2],[.35,0,0]),...[-1,1].flatMap(s=>[part(new T.ConeGeometry(.03,.26,5),0x4c4238,[s*.12,1.46,.92],[0,0,-s*.5]),part(box(.2,.09,.03),WHITE,[s*.2,1.34,.9]),part(cyl(.07,.05,.72),WHITE,[s*.17,.36,.45],[0,0,0],s*.4,.7),part(cyl(.08,.05,.72),WHITE,[s*.17,.36,-.48],[0,0,0],-s*.4,.7)]),part(cyl(.02,.03,.7,4),WHITE,[0,.85,-.7],[.12,0,0])],
 dog:()=>[part(ball(.17,7),WHITE,[0,.42,0],[0,0,0],0,0,[.8,.85,1.9]),part(ball(.11,6),WHITE,[0,.58,.36]),part(box(.07,.07,.13),0x3a2a20,[0,.55,.47]),part(cyl(.015,.03,.3,4),WHITE,[0,.58,-.36],[-.7,0,0]),...[-1,1].flatMap(s=>[part(cyl(.03,.025,.32,5),WHITE,[s*.08,.16,.22],[0,0,0],s*.6,.32),part(cyl(.03,.025,.32,5),WHITE,[s*.08,.16,-.22],[0,0,0],-s*.6,.32),part(new T.ConeGeometry(.035,.09,4),WHITE,[s*.06,.69,.33])])],
 bike:()=>[...[-.62,.62].map(z=>part(new T.TorusGeometry(.27,.055,5,12),0x151515,[0,.32,z],[0,Math.PI/2,0])),part(box(.2,.24,.55),0x3a3d40,[0,.5,0]),part(ball(.2,7),WHITE,[0,.8,.16],[0,0,0],0,0,[.75,.6,1.35]),part(box(.22,.1,.72),0x1a1a1a,[0,.79,-.36]),part(cyl(.02,.02,.62,4),0x9aa0a4,[0,.98,.5],[0,0,Math.PI/2]),part(cyl(.03,.03,.72,5),0x9aa0a4,[0,.65,.56],[.35,0,0]),part(ball(.1,6),0xfff3c4,[0,.87,.62])],
 rider:()=>[...MODELS.bike(),part(lathe([[.17,.82],[.18,1.1],[.2,1.3],[.06,1.44]]),WHITE,[0,0,-.22],[.1,0,0],0,0,[1,1,.72]),...[-1,1].flatMap(s=>[part(cyl(.08,.06,.5),0x2d3b52,[s*.17,.76,.02],[1.25,0,0]),part(cyl(.05,.04,.6),WHITE,[s*.22,1.17,.12],[1.15,0,0])]),part(ball(.15,8),0x22262b,[0,1.62,-.08])],
 rickshaw:()=>[...[[0,1.05],[-.45,-.45],[.45,-.45]].map(([x,z])=>part(new T.TorusGeometry(.33,.035,5,14),0x151515,[x,.36,z],[0,Math.PI/2,0])),part(box(.84,.12,.62),0x9c2430,[0,.75,-.5]),part(box(.84,.55,.1),0x9c2430,[0,1.03,-.84],[-.15,0,0]),part(new T.CylinderGeometry(.62,.62,.95,10,1,true,0,Math.PI),WHITE,[0,1.28,-.55],[0,0,Math.PI/2],0,0,[1,1,1]),part(cyl(.025,.025,1.5,4),0x2d6a4a,[0,.62,.3],[Math.PI/2-.1,0,0]),part(cyl(.025,.025,.7,4),0x2d6a4a,[0,.72,.95],[.25,0,0]),
  part(cyl(.02,.02,.5,4),0x888888,[0,1.06,.88],[0,0,Math.PI/2]),part(lathe([[.16,.9],[.18,1.25],[.19,1.42],[.06,1.52]]),0xe8e0cc,[0,0,.28],[.1,0,0],0,0,[1,1,.7]),...[-1,1].map(s=>part(cyl(.07,.05,.72),0x4a4e6a,[s*.12,.62,.42],[.3,0,0],s*.35,.95)),...head(1.7,0xc8412e).map(g=>g.translate(0,0,.42))],
 auto:()=>[...[[0,1.02],[-.52,-.62],[.52,-.62]].map(([x,z])=>part(cyl(.22,.22,.12,10),0x151515,[x,.22,z],[0,0,Math.PI/2])),part(box(1.2,.62,1.75),0x1f7a3d,[0,.62,-.2]),part(box(.8,.7,.5),0x1f7a3d,[0,.62,.85],[-.18,0,0]),part(box(1.24,.1,2.1),0xf3c21b,[0,1.72,0]),part(box(1.2,.75,.08),0xf3c21b,[0,1.32,-1.02]),part(box(.95,.5,.03),0x9cc4d0,[0,1.32,.92],[-.22,0,0]),...[-.56,.56].map(x=>part(box(.05,.8,.05),0x222222,[x,1.32,.86],[-.2,0,0])),part(box(1,.35,.2),0x222222,[0,1.05,-.72]),part(ball(.13,7),0x22262b,[0,1.45,.25]),part(box(.36,.42,.22),0xc2a878,[0,1.13,.22])],
 cart:()=>[...[-.62,.62].flatMap(x=>[-.5,.5].map(z=>part(new T.TorusGeometry(.26,.03,4,12),0x2a2a2a,[x,.28,z],[0,Math.PI/2,0]))),part(box(1.1,.08,1.7),0x7d5a34,[0,.72,0]),...[0,1,2,3,4,5].map(i=>part(ball(.24,6),[0xf5a623,0xe6452e,0x5fae3a,0xf7dc4a][i%4],[i%2?.26:-.26,.82,-.55+Math.floor(i/2)*.55],[0,0,0],0,0,[1,.6,1])),...[-.5,.5].map(x=>part(cyl(.02,.02,1.4,4),0x6b4a2c,[x,1.4,-.8])),part(box(1.3,.04,1.2),WHITE,[0,2.08,-.4],[.12,0,0])],
 tree:()=>[part(cyl(.28,.5,4,8),0x6a4f38,[0,2,0]),...[[0,5.6,0,2.4],[1.5,4.9,.7,1.7],[-1.4,5,-.6,1.8],[.3,5,-1.6,1.6],[-.4,4.8,1.6,1.6]].map(([x,y,z,r],i)=>part(new T.IcosahedronGeometry(r,1),[0x4b7a34,0x3f6b2e,0x5a8a3c][i%3],[x,y,z],[i,i,0],0,0,[1,.8,1])),part(new T.CylinderGeometry(1.2,1.3,.55,12),0xc98a5e,[0,.27,0])],
 boat:()=>[part(new T.SphereGeometry(1,12,6,0,7,Math.PI/2,Math.PI/2),0x5a3a20,[0,.5,0],[0,0,0],0,0,[1.05,.75,4.2]),part(box(1.5,.06,5.4),0xb98a55,[0,.28,0]),...[-1.6,-.5,.6,1.7].flatMap((z,i)=>[-.4,.4].flatMap((x,j)=>[part(lathe([[.24,.28],[.19,.6],[.06,1]],6),[0xe8612c,0xf4efe4,0xb8324a,0x2f7f7a,0xf2b632,0x4d5fa8,0xd9478a,0xffffff][i*2+j]-1,[x,0,z]),part(ball(.12,6),SKIN,[x,1.13,z])])),part(cyl(.03,.03,2.8,4),0xc9a26a,[1.4,.75,-2.4],[0,0,1.2],.6,.4),part(cyl(.03,.03,2.8,4),0xc9a26a,[-1.4,.75,-2.4],[0,0,-1.2],.6,.4)],
 bird:()=>[part(new T.ConeGeometry(.07,.42,5),0xf4f4f0,[0,0,0],[Math.PI/2,0,0])]
}
const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
material.onBeforeCompile=s=>{s.uniforms.clock=clock
 s.vertexShader='attribute vec2 swing;attribute vec2 gait;uniform float clock;\n'+s.vertexShader
  .replace('#include <color_vertex>','#include <color_vertex>\nif(color.r+color.g+color.b<2.97)vColor.rgb=color.rgb;')
  .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.z+=swing.x*gait.y*sin(clock*6.5+gait.x)*(swing.y-position.y);\ntransformed.y+=abs(sin(clock*6.5+gait.x))*.025*gait.y*step(.001,abs(swing.x)+swing.y);')}
const dummy=new T.Object3D(),tint=new T.Color()
function herd(scene,kind,max){
 const g=mergeGeometries(MODELS[kind]()),gait=new T.InstancedBufferAttribute(new Float32Array(max*2),2);g.setAttribute('gait',gait)
 const m=new T.InstancedMesh(g,material,max);m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(max*3),3);m.frustumCulled=false;m.count=0;scene.add(m)
 return {m,begin(){m.count=0},
  add(x,y,z,turn,color=WHITE,phase=0,moving=0,s=1){if(m.count>=max)return;const i=m.count++;dummy.position.set(x,y,z);dummy.rotation.set(0,turn,0);dummy.scale.setScalar(s);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);m.setColorAt(i,tint.set(color));gait.setXY(i,phase,moving)},
  end(){m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=gait.needsUpdate=true}}
}
const rnd=Math.random,pick=a=>a[Math.floor(rnd()*a.length)]
const CLOTH=[0xe8612c,0xf4efe4,0xf2b632,0xb8324a,0x2f7f7a,0x4d5fa8,0xf0c9a0,0xd9478a,0x6b8e4e,0xe9e2d0,0x7a3f8a,0x3f8fb0,0xc9a24a]
const COWS=[0xf1e9dc,0xcfc4b4,0x8a6a4c,0x4a3a30,0xe4d6c0],DOGS=[0xb98a55,0x8a6440,0xd9c4a0,0x3a302a],PAINT=[0xb3202a,0x1f3f8a,0x222428,0x8a8f94]
const BUSY=[...shrines.map(s=>[s.x,s.z,s.kind==='gold'?3:1.2,45]),...ghats.map((g,i)=>[...landing(i),['Dashashwamedh','Prayag','Assi','Manikarnika','Rajendra Prasad'].includes(g[0])?2.4:.8,45])]
const buzz=(x,z)=>BUSY.reduce((s,[a,b,k,r])=>s+k*Math.exp(-((x-a)**2+(z-b)**2)/(r*r)),.6)
export function dayFactor(mode){
 if(mode!=='real')return {morning:1,day:.8,evening:1.25,night:.45}[mode]
 const h=(Date.now()/36e5+5.5)%24;return h<4?.12:h<5.5?.45:h<9.5?1:h<16.5?.75:h<20.5?1.25:h<22.5?.6:.2
}
// Joined-up lanes, so walkers can turn at junctions.
const joints=new Map(),key=p=>Math.round(p[0])+','+Math.round(p[1])
roads.forEach(([,p],r)=>[0,p.length-1].forEach(i=>{const k=key(p[i]);joints.has(k)||joints.set(k,[]);joints.get(k).push([r,i])}))
const lane=(x,z)=>x<bank(z)-14&&x>10&&z>-1870&&z<1370
export function createCrowd(scene,water){
 const small=matchMedia('(pointer:coarse)').matches?.55:1,cap=n=>Math.ceil(n*small)
 const PEOPLE=['man','worker','woman','veiled','sadhu','visitor'],herds=Object.fromEntries([...PEOPLE.map(k=>[k,cap(170)]),['sitting',cap(420)],['cow',26],['dog',24],['bike',70],['rider',26],['rickshaw',16],['auto',16],['cart',24],['tree',24],['boat',16],['bird',60]].map(([k,n])=>[k,herd(scene,k,n)]))
 const wings=new T.InstancedMesh(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([0,0,-.1,0,0,.12,.5,0,-.05],3)),new T.MeshBasicMaterial({color:0xf4f4f0,side:T.DoubleSide}),120);wings.frustumCulled=false;scene.add(wings)
 let walkers=[],still=[],segments=[],amount=1,mode='real',night=0
 const boats=Array.from({length:14},(_,i)=>({z:-1800+i*225,off:26+i*37%60,v:(i%2?1:-1)*(1.1+i%4*.3)})),birds=Array.from({length:46},()=>({a:rnd()*7,r:12+rnd()*45,h:3+rnd()*13,v:.12+rnd()*.2,p:rnd()*7,s:rnd()<.5?1:-1}))
 function route(w,r,i,dir){w.r=r;w.i=i;w.dir=dir;w.road=roads[r];w.from=w.road[1][i];w.to=w.road[1][i+dir];w.len=Math.hypot(w.to[0]-w.from[0],w.to[1]-w.from[1])||.1;w.d=0}
 function next(w){
  if(w.road[1][w.i+2*w.dir])return route(w,w.r,w.i+w.dir,w.dir)
  const options=(joints.get(key(w.to))||[]).filter(([r])=>r!==w.r&&(!w.wide||roads[r][0]>=w.wide))
  if(options.length){const [r,i]=pick(options);return route(w,r,i,i?-1:1)}
  route(w,w.r,w.i+w.dir,-w.dir)
 }
 function spawn(w,px,pz,near){
  if(w.ghat){w.z=pz+(rnd()<.5?-1:1)*(near?rnd()*65:45+rnd()*25);w.off=2+rnd()*rnd()*15;w.dir=rnd()<.5?1:-1;w.gone=w.z<-1865||w.z>1365;return}
  const list=w.wide?segments.filter(s=>roads[s.r][0]>=w.wide):segments;w.gone=!list.length;if(w.gone)return
  let s;for(let t=0;t<10;t++){s=pick(list);const d=Math.hypot(s.x-px,s.z-pz);if((near||d>38)&&rnd()*4.5<s.busy)break}
  route(w,s.r,s.i,1);if(rnd()<.5)route(w,s.r,s.i+1,-1);w.d=rnd()*w.len
 }
 function person(){const kind=pick(['man','man','worker','worker','woman','woman','woman','veiled','sadhu','visitor']);return {kind,color:pick(CLOTH),phase:rnd()*7,v:.75+rnd()*.7,s:.9+rnd()*.14,side:(rnd()-.5)*.75}}
 return {
  size(v){amount=v/100},
  build(px,pz,m,n){
   mode=m;night=n;segments=[]
   const r=78,busy=amount*dayFactor(m)
   roads.forEach(([,p],ri)=>{for(let i=0;i<p.length-1;i++){const x=(p[i][0]+p[i+1][0])/2,z=(p[i][1]+p[i+1][1])/2;if(lane(...p[i])&&lane(...p[i+1])&&Math.hypot(x-px,z-pz)<r+15)segments.push({r:ri,i,x,z,busy:buzz(x,z)*Math.min(3,Math.hypot(p[i][0]-p[i+1][0],p[i][1]-p[i+1][1])/12)})}})
   const riverside=bank(pz)-px<95,here=Math.min(3,buzz(px,pz)),want=[]
   const count=(n,f)=>{for(let i=0;i<Math.round(n*small*busy);i++)want.push(f())}
   count(riverside?90:150+here*45,person);if(riverside)count(80+here*45,()=>({...person(),ghat:true}))
   count(8,()=>({kind:'rider',wide:4,color:pick(PAINT),v:3.2+rnd()*1.5,s:1,vehicle:true}));count(9,()=>({kind:'rickshaw',wide:5,color:pick([0x1f5cc0,0x2a8a4a,0xb3202a]),v:2+rnd()*.6,s:1,phase:rnd()*7,vehicle:true}));count(9,()=>({kind:'auto',wide:5,color:WHITE,v:4+rnd()*2,s:1,vehicle:true}))
   for(let i=0;i<8;i++)want.push({kind:'cow',color:pick(COWS),v:.35,s:.9+rnd()*.2,phase:rnd()*7,side:(rnd()-.5)*.7});for(let i=0;i<6;i++)want.push({kind:'dog',color:pick(DOGS),v:1.1,s:1,phase:rnd()*7,side:(rnd()-.5)*.8})
   // Keep the people already in view, so nobody vanishes when the area is rebuilt.
   const old={};for(const w of walkers)if(!w.gone)(old[w.kind+!!w.ghat]??=[]).push(w)
   walkers=want.map(w=>{const k=old[w.kind+!!w.ghat]?.pop();if(k)return k;spawn(w,px,pz,true);return w})
   // People and things that stay put.
   still=[];const stay=(kind,x,z,turn,color,s=1,moving=0)=>{if(reachable(x,z))still.push({kind,x,y:elevation(x,z),z,turn,color,s,moving,phase:x+z})}
   let seed=Math.round(px)*31+Math.round(pz);const q=()=>(seed=(seed*16807+11)%2147483647)/2147483647
   const steady=(x,z,k)=>{const v=Math.sin(x*12.9+z*78.2+k*3.7)*43758.5;return v-Math.floor(v)}
   const open=isOpen(m)
   for(const [kind,,x,z,a] of shopsNear(px,pz,75)){
    const n=[Math.sin(a),Math.cos(a)],t=[n[1],-n[0]],at=(s,d)=>[x+t[0]*s+n[0]*d,z+t[1]*s+n[1]*d],f=k=>steady(x,z,k)
    if(kind!=='hotel'&&kind!=='office'&&open){if(f(1)<.85)still.push({kind:f(1)<.4?'man':'worker',x:at(1.05,.36)[0],y:0,z:at(1.05,.36)[1],turn:a,color:CLOTH[Math.floor(f(2)*13)],s:.96,moving:0,phase:0})
     for(let k=0;k<3;k++)if(f(3+k)<.42*busy)stay(PEOPLE[Math.floor(f(7+k)*6)],...at(-1+k*.75,1.25+f(9+k)*.5),a+Math.PI+(f(5+k)-.5)*.8,CLOTH[Math.floor(f(11+k)*13)],.92+f(k)*.12)}
    if(f(20)<.16)stay('bike',...at(1.7,.75),a+1.2+f(21)*.7,PAINT[Math.floor(f(22)*4)]);if(f(23)<.05&&open)stay('cart',...at(-2.4,1),a+1.57,[0xe8761a,0x2f86b8,0xf2e6c8][Math.floor(f(24)*3)])
   }
   for(let z=Math.max(-1865,pz-85);z<Math.min(1365,pz+85);z+=1.7){const zz=Math.round(z/1.7)*1.7,f=k=>steady(1,zz,k),e=bank(zz);if(Math.abs(e-px)>110)continue
    if(f(1)<.34*busy)stay('sitting',e-3.2-f(2)*8,zz,Math.PI/2+(f(3)-.5),CLOTH[Math.floor(f(4)*13)]);if(f(5)<.14*busy)stay(PEOPLE[Math.floor(f(6)*6)],e-1.6-f(7)*14,zz,f(8)*6.3,CLOTH[Math.floor(f(9)*13)]);if(f(10)<.025)stay('cow',e-13-f(11)*2,zz,f(12)*6.3,COWS[Math.floor(f(13)*5)])}
   // Seated crowd for the evening aarti, with an aisle down the middle.
   const h=(Date.now()/36e5+5.5)%24,aarti=landing(ghats.findIndex(g=>g[0]==='Dashashwamedh'))
   if((m==='evening'||m==='real'&&h>17.25&&h<19.75)&&Math.hypot(px-aarti[0],pz-aarti[1])<130)for(let row=0;row<13;row++)for(let k=-16;k<=16;k++){const z=aarti[1]+k*.85+(row%2)*.4;if(Math.abs(k)>1&&steady(row,k,1)<.85*Math.min(1,amount))stay('sitting',bank(z)-11.4-row*.95,z,Math.PI/2+(steady(row,k,2)-.5)*.3,CLOTH[Math.floor(steady(row,k,3)*13)])}
   for(const [x,z] of trees)if(Math.hypot(x-px,z-pz)<260)still.push({kind:'tree',x,y:0,z,turn:x,color:WHITE,s:.9+steady(x,z,1)*.5,moving:0,phase:0})
  },
  move(t,dt,p){
   clock.value=t*.001;for(const h of Object.values(herds))h.begin()
   for(const s of still)if(s.kind==='tree'||Math.hypot(s.x-p.x,s.z-p.z)>1.1)herds[s.kind].add(s.x,s.y,s.z,s.turn,s.color,s.phase,s.moving,s.s)
   for(const w of walkers){
    if(w.gone){if(rnd()<.01)spawn(w,p.x,p.z);continue}
    let x,z,turn,y=0
    if(w.ghat){w.z+=w.dir*w.v*dt;z=w.z;x=bank(z)-w.off;y=elevation(x,z);turn=Math.atan2(bank(z+w.dir)-bank(z),w.dir);if(z<-1868||z>1368||Math.abs(z-p.z)>74){spawn(w,p.x,p.z);continue}}
    else{
     const ux=(w.to[0]-w.from[0])/w.len,uz=(w.to[1]-w.from[1])/w.len,half=w.road[0]/2
     // Keep left, as traffic does in India. People drift anywhere across the lane.
     const off=w.vehicle?half*.45:w.side*Math.max(.8,half-.5)*1.6
     x=w.from[0]+ux*w.d+uz*off;z=w.from[1]+uz*w.d-ux*off;turn=Math.atan2(ux,uz)
     const dx=x-p.x,dz=z-p.z,gap=Math.hypot(dx,dz)
     const wait=gap<(w.vehicle?3.5:1.1)&&-(dx*ux+dz*uz)>0
     if(!wait||(w.stuck=(w.stuck||0)+dt)>2.5){w.d+=w.v*dt;if(!wait)w.stuck=0}
     if(gap>92||!lane(x,z)){spawn(w,p.x,p.z);continue}
     if(w.d>=w.len)next(w)
     if(gap<.7)continue
    }
    // Ease the facing so people do not snap round corners.
    const turnBy=Math.atan2(Math.sin(turn-(w.turn??turn)),Math.cos(turn-(w.turn??turn)));w.turn=(w.turn??turn)+turnBy*Math.min(1,dt*6)
    herds[w.kind].add(x,y,z,w.turn,w.color,w.phase||0,w.vehicle&&w.kind!=='rickshaw'?0:1,w.s)
   }
   for(const b of boats){b.z+=b.v*dt;if(b.z>1360||b.z<-1860)b.v*=-1;if(Math.abs(b.z-p.z)<260&&night<.9)herds.boat.add(bank(b.z)+b.off,water+.05+.05*Math.sin(t*.0015+b.off),b.z,b.v>0?0:Math.PI,WHITE,b.off,1)}
   let n=0;const river=bank(p.z);if(night<.5&&river-p.x<140)for(const b of birds){const a=b.a+t*.001*b.v*b.s,x=river+24+Math.cos(a)*b.r,z=p.z*.9+Math.sin(a)*b.r+Math.sin(b.p)*20,y=water+b.h+Math.sin(t*.0007+b.p)*1.5,turn=Math.atan2(-Math.sin(a)*b.s,Math.cos(a)*b.s),flap=Math.sin(t*.012+b.p)*.7
    herds.bird.add(x,y,z,turn);for(const s of [0,Math.PI]){dummy.position.set(x,y,z);dummy.rotation.set(0,turn+s,flap,'YXZ');dummy.scale.set(1,1,1);dummy.updateMatrix();wings.setMatrixAt(n++,dummy.matrix)}}
   wings.count=n;wings.instanceMatrix.needsUpdate=true;dummy.rotation.order='XYZ'
   for(const h of Object.values(herds))h.end()
  },
  count:()=>Object.fromEntries(Object.entries(herds).map(([k,h])=>[k,h.m.count]))
 }
}
