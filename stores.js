// Shopfronts, street clutter and overhead wires for the area around the player.
import * as T from 'three'
import data from './shops.json' with {type:'json'}
import {roads,bank,reachable} from './geo.js'

export const shops=data.shops
export const SIGN={chai:'चाय · Chai',paan:'बनारसी पान · Paan',flowers:'फूल माला · Flowers',puja:'पूजन सामग्री · Puja',sari:'बनारसी साड़ी · Silk sari',bangles:'चूड़ी श्रृंगार · Bangles',brass:'पीतल बर्तन · Brass',sweets:'मिष्ठान भंडार · Sweets',kachori:'कचौड़ी जलेबी · Kachori',lassi:'लस्सी ठंडाई · Lassi',grocery:'किराना स्टोर · Grocery',medicine:'दवाखाना · Medicine',books:'पुस्तक भंडार · Books',clothes:'वस्त्रालय · Clothes',jewellery:'आभूषण · Jewellery',mobile:'मोबाइल · Mobile',fruit:'फल सब्ज़ी · Fruit',food:'भोजनालय · Food',hotel:'अतिथि गृह · Guest house',office:'कार्यालय · Office'}
const LOOK={ // sign colour, awning colours, goods colours
 chai:['#7a2f12',[0x8b5a2b,0xd9b98a],['#b5651d','#e8d3ad','#8a8f94']],paan:['#0d5c2f',[0x1d7a3f,0xe9d9a0],['#3f8f3a','#b3202a','#e7d36b']],flowers:['#a8480c',[0xe8761a,0xf4d03f],['#ff8c1a','#ffc21a','#e0265e']],puja:['#8f1420',[0xb3202a,0xf0b429],['#c62828','#f0b429','#ff8c1a']],
 sari:['#5b1150',[0x8e1c5f,0xe3a53a],['#b0124f','#2246a8','#1c8f6b','#e3a53a','#7a1fa0']],bangles:['#8c1550',[0xd04a8a,0xf6d5e3],['#e8357c','#f0c02c','#29a19c','#c62828']],brass:['#5a3b06',[0x9a6b12,0xe0c275],['#d9a520','#b8791a','#f0cf6a']],sweets:['#8a3a06',[0xd9822b,0xfff0cc],['#f2b03d','#fff0d8','#c9772e','#eec9a0']],
 kachori:['#8a2a06',[0xc2501c,0xf3dcb0],['#d98a2e','#a85a1a','#f0b94a']],lassi:['#0e4f78',[0x2f86b8,0xffffff],['#fff7e6','#f3e2b8','#d96b3a']],grocery:['#1f4a86',[0x2f62ab,0xf2c230],['#d23c2e','#f0c030','#2f8f4a','#2f62ab']],medicine:['#0a6b4c',[0xffffff,0x28a06f],['#ffffff','#9fd8c0','#4a90c8']],
 books:['#3b2a6b',[0x5a4a9a,0xe8e0f0],['#a83232','#2f62ab','#e0c060','#3a8a5a']],clothes:['#7a1f3a',[0xb8324a,0xf4e4d0],['#c43b52','#3b6fc4','#e0a83a','#f0ece0']],jewellery:['#4a0f1c',[0x6b1426,0xe3b64a],['#f0c94a','#fff2c0','#c62850']],mobile:['#12408a',[0x1f5cc0,0xffffff],['#1b1f2a','#4aa3ff','#e63946']],
 fruit:['#2a6b1c',[0x3f8f3a,0xf5f0d0],['#e6452e','#f5a623','#5fae3a','#f7dc4a']],food:['#8a1f0e',[0xb0301a,0xf6e0b0],['#6b3f22','#e0b070','#8a2a1a']],hotel:['#10454a',null,['#6b4a2e','#a87c50']],office:['#26436b',null,['#8a97a6','#c8d2dc']]}
const COLS=6,ROWS=64,CW=341,CH=40
const signs=new Map(),kinds=Object.keys(SIGN)
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')]}
function sheet(c){const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
function signTexture(){
 const [c,g]=canvas(2048,ROWS*CH)
 g.textAlign='center';g.textBaseline='middle'
 for(const [kind,name] of [...kinds.map(k=>[k,0]),...shops]){
  const key=name||kind;if(signs.has(key)||signs.size>=COLS*ROWS)continue
  const n=signs.size,x=n%COLS*CW,y=Math.floor(n/COLS)*CH;signs.set(key,n)
  g.fillStyle=LOOK[kind][0];g.fillRect(x,y,CW,CH);g.strokeStyle='#f3cf7a';g.lineWidth=2;g.strokeRect(x+3,y+3,CW-6,CH-6)
  g.fillStyle='#fff3d2';g.font='bold 23px system-ui,"Noto Sans Devanagari",sans-serif';g.fillText(name||SIGN[kind],x+CW/2,y+CH/2+1,CW-22)
 }
 return sheet(c)
}
// One open shop interior per kind, plus a closed shutter in the last cell.
function insideTexture(){
 const [c,g]=canvas(1536,1024);let s=5;const r=()=>(s=s*16807%2147483647)/2147483647
 for(let n=0;n<24;n++){
  const x=n%6*256,y=Math.floor(n/6)*256
  if(n>=kinds.length){g.fillStyle='#7f8a8c';g.fillRect(x,y,256,256);for(let k=0;k<256;k+=10){g.fillStyle=k%20?'#6d787a':'#98a3a4';g.fillRect(x,y+k,256,4)}g.fillStyle='#3a4244';g.fillRect(x+112,y+218,32,14);continue}
  const goods=LOOK[kinds[n]][2],k=kinds[n],shade=g.createLinearGradient(x,y,x,y+256);shade.addColorStop(0,'#6b4a2c');shade.addColorStop(1,'#2a1a10');g.fillStyle=shade;g.fillRect(x,y,256,256)
  g.save();g.beginPath();g.rect(x,y,256,256);g.clip()
  if(k==='hotel'||k==='office'){g.fillStyle='#d9c39a';g.fillRect(x+8,y+8,240,248);g.fillStyle=goods[0];g.fillRect(x+78,y+50,100,206);g.fillStyle='#8fb4bd';g.fillRect(x+88,y+62,80,90);g.fillStyle='#fff';g.fillRect(x+16,y+90,48,60);g.fillRect(x+192,y+90,48,60)}
  else if(k==='sari'||k==='clothes'){for(let i=0;i<9;i++){const col=goods[Math.floor(r()*goods.length)];g.fillStyle=col;g.fillRect(x+6+i*28,y+16,25,150+r()*30);g.fillStyle='#f0cf6a';g.fillRect(x+6+i*28,y+145,25,6)}for(let i=0;i<4;i++)for(let j=0;j<12;j++){g.fillStyle=goods[Math.floor(r()*goods.length)];g.fillRect(x+4+j*21,y+200+i*13,19,11)}}
  else if(k==='flowers'){for(let i=0;i<13;i++)for(let j=0;j<16;j++){g.fillStyle=goods[i%goods.length];g.beginPath();g.arc(x+12+i*19,y+10+j*(9+i%3*2),7,0,7);g.fill()}}
  else for(let i=0;i<5;i++){const top=y+14+i*48;g.fillStyle='#9a6a3c';g.fillRect(x,top+38,256,5)
   for(let j=0;j<12;j++){const w=12+r()*7,h=14+r()*22;g.fillStyle=goods[Math.floor(r()*goods.length)];if(k==='brass'||k==='bangles'||k==='fruit'){g.beginPath();g.ellipse(x+12+j*21,top+38-h/2,w/1.7,h/2,0,0,7);g.fill()}else g.fillRect(x+4+j*21,top+38-h,w,h)}}
  g.fillStyle='#ffe9b0';g.fillRect(x+70,y+2,116,6);g.restore()
 }
 return sheet(c)
}
// Collects coloured, textured quads into one mesh.
function quads(){
 const pos=[],col=[],uv=[],idx=[],tint=new T.Color()
 return {
  face(p,color,u0=0,v0=0,u1=1,v1=1){const n=pos.length/3;tint.set(color);for(const q of p){pos.push(...q);col.push(tint.r,tint.g,tint.b)}uv.push(u0,v0,u1,v0,u1,v1,u0,v1);idx.push(n,n+1,n+2,n,n+2,n+3)},
  mesh(material){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return new T.Mesh(g,material)}
 }
}
export const isOpen=mode=>{const h=(Date.now()/36e5+5.5)%24;return mode!=='real'||h>=6.5&&h<22.5}
const RANGE=125
export const shopsNear=(x,z,r=RANGE)=>shops.filter(s=>Math.hypot(s[2]-x,s[3]-z)<r)
export function createStores(scene){
 const mat=(map,extra)=>new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map,...extra})
 const signMap=signTexture(),insideMap=insideTexture()
 const signMat=mat(signMap,{emissive:0xffffff,emissiveMap:signMap,emissiveIntensity:0}),insideMat=mat(insideMap,{emissive:0xffffff,emissiveMap:insideMap,emissiveIntensity:0}),plainMat=mat(null)
 const wireMat=new T.LineBasicMaterial({color:0x1c1a18});let group
 return {
  night(n){signMat.emissiveIntensity=.55*n;insideMat.emissiveIntensity=.12+.75*n},
  build(px,pz,mode){
   if(group){group.children.forEach(m=>m.geometry.dispose());scene.remove(group)}
   group=new T.Group();scene.add(group)
   const sign=quads(),room=quads(),plain=quads(),open=isOpen(mode)
   for(const [kind,name,x,z,a] of shopsNear(px,pz)){
    const n=[Math.sin(a),Math.cos(a)],t=[n[1],-n[0]],P=(s,y,d)=>[x+t[0]*s+n[0]*d,y,z+t[1]*s+n[1]*d]
    const box=(s0,s1,y0,y1,d0,d1,c)=>{plain.face([P(s0,y0,d1),P(s1,y0,d1),P(s1,y1,d1),P(s0,y1,d1)],c);plain.face([P(s0,y1,d0),P(s1,y1,d0),P(s1,y1,d1),P(s0,y1,d1)],c);plain.face([P(s0,y0,d0),P(s0,y0,d1),P(s0,y1,d1),P(s0,y1,d0)],c);plain.face([P(s1,y0,d0),P(s1,y0,d1),P(s1,y1,d1),P(s1,y1,d0)],c)}
    const [,awning,goods]=LOOK[kind],k=open||!awning?kinds.indexOf(kind):23,cu=k%6/6,cv=1-(Math.floor(k/6)+1)/4
    room.face([P(-1.3,.05,.05),P(1.3,.05,.05),P(1.3,2.4,.05),P(-1.3,2.4,.05)],0xffffff,cu+.002,cv+.002,cu+1/6-.002,cv+.248)
    for(const s of [-1.4,1.3])box(s,s+.1,0,2.45,.0,.14,0x5d432c)
    const i=signs.get(name||kind)??kinds.indexOf(kind),u=i%COLS*CW/2048,v=1-(Math.floor(i/COLS)+1)/ROWS
    sign.face([P(-1.4,2.5,.2),P(1.4,2.5,.2),P(1.4,2.86,.2),P(-1.4,2.86,.2)],0xffffff,u,v,u+CW/2048,v+1/ROWS)
    if(!awning||!open)continue
    for(let j=0;j<7;j++){const s=-1.4+j*.4;plain.face([P(s,2.47,.1),P(s+.4,2.47,.1),P(s+.4,2.12,1.05),P(s,2.12,1.05)],awning[j%2]);plain.face([P(s,2.12,1.05),P(s+.4,2.12,1.05),P(s+.4,1.98,1.06),P(s,1.98,1.06)],awning[j%2])}
    box(-1.2,.75,0,.62,.1,.62,0x8a6238)
    // Heaped goods on the counter.
    for(let j=0;j<5;j++){const s=-1+j*.38,c=goods[(j+i)%goods.length],y=.62,h=.14+(j*7+i)%4*.05,top=P(s,y+h,.36);for(const [p,q] of [[P(s-.17,y,.17),P(s+.17,y,.17)],[P(s+.17,y,.17),P(s+.17,y,.56)],[P(s+.17,y,.56),P(s-.17,y,.56)],[P(s-.17,y,.56),P(s-.17,y,.17)]])plain.face([p,q,top,top],c)}
    if(['flowers','puja'].includes(kind))for(let j=0;j<8;j++){const s=-1.25+j*.36;plain.face([P(s-.05,1.15+j%3*.12,.95),P(s+.05,1.15+j%3*.12,.95),P(s+.05,2.1,.95),P(s-.05,2.1,.95)],j%2?0xff8c1a:0xffc928)}
    if(['sari','clothes'].includes(kind))for(let j=0;j<4;j++){const s=-1.2+j*.62;plain.face([P(s,1.05,.9),P(s+.42,1.05,.9),P(s+.42,2.08,.9),P(s,2.08,.9)],goods[(i+j)%goods.length])}
   }
   // Poles, sagging wires and festival bunting across the lanes.
   const wires=[]
   const span=(a,b,sag,steps=5)=>{for(let i=0;i<steps;i++){const f=k=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k-sag*4*k*(1-k),a[2]+(b[2]-a[2])*k];wires.push(...f(i/steps),...f((i+1)/steps))}}
   for(const [w,path] of roads){let carry=8,last=null
    for(let i=1;i<path.length;i++){const [a,b]=path[i-1],[u,v]=path[i],len=Math.hypot(u-a,v-b);if(!len)continue
     const nx=(v-b)/len,nz=-(u-a)/len
     for(let d=carry;d<len;d+=17){const x=a+(u-a)*d/len,z=b+(v-b)*d/len;carry=17-(len-d)
      if(Math.hypot(x-px,z-pz)>105||x>bank(z)-18){last=null;continue}
      const e=w/2+.1,p=[x+nx*e,5.6,z+nz*e],side=s=>[x+nx*e*s,5.1,z+nz*e*s]
      plain.face([[p[0]-.07,0,p[2]],[p[0]+.07,0,p[2]],[p[0]+.05,6,p[2]],[p[0]-.05,6,p[2]]],0x6e6a64);plain.face([[p[0],0,p[2]-.07],[p[0],0,p[2]+.07],[p[0],6,p[2]+.05],[p[0],6,p[2]-.05]],0x6e6a64)
      if(last)for(let k=0;k<4;k++)span([last[0],last[1]-k*.18,last[2]],[p[0],p[1]-k*.18,p[2]],.35+k*.16)
      span(p,side(-1.5),.4);last=p
      if(w<=4&&Math.floor(x+z)%3===0){const A=side(-1),B=side(1);for(let k=0;k<9;k++){const t=(k+.5)/9,y=5-.35*4*t*(1-t),cx=A[0]+(B[0]-A[0])*t,cz=A[2]+(B[2]-A[2])*t,ww=.13;plain.face([[cx-nx*ww,y,cz-nz*ww],[cx+nx*ww,y,cz+nz*ww],[cx,y-.32,cz],[cx,y-.32,cz]],[0xf35a12,0xf7c325,0xd6275a,0x2a9d5a][k%4])}}
     }}}
   group.add(sign.mesh(signMat),room.mesh(insideMat),plain.mesh(plainMat))
   if(wires.length)group.add(new T.LineSegments(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(wires,3)),wireMat))
  }
 }
}
export const trees=data.trees
