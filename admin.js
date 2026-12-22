import './admin.css'
import L from 'leaflet'
import {createMap} from './map.js'
import {ghats,landmarks,landing,toLatLng,fromLatLng,reachable} from './geo.js'

const $=s=>document.querySelector(s),app=$('#app')
function el(tag,props={},...kids){const n=Object.assign(document.createElement(tag),props);n.append(...kids.flat().filter(k=>k!==null&&k!==undefined&&k!==false));return n}
const btn=(text,onclick,className='')=>el('button',{type:'button',textContent:text,onclick,className})
let timer;function toast(text,bad){const t=$('#toast');t.textContent=text;t.className=bad?'bad':'';clearTimeout(timer);timer=setTimeout(()=>t.textContent='',bad?9000:3500)}
async function api(path,body){
 const r=await fetch('/api/admin/'+path,body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:undefined)
 const out=await r.json().catch(()=>({error:'The server did not answer.'}))
 if(r.status===401&&path!=='login'){login();throw Error('Please log in.')}
 if(!r.ok)throw Error(out.error);return out
}
async function doing(fn,done){try{await fn();if(done)toast(done);return true}catch(e){toast(e.message,true);return false}}
const rupees=n=>'₹'+Number(n).toLocaleString('en-IN')
// All dates in the dashboard are Indian time, wherever the browser is.
const IST=5.5*36e5,toInput=t=>new Date(t+IST).toISOString().slice(0,16),fromInput=v=>Date.parse(v+':00Z')-IST
const when=t=>new Date(t).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'medium'})
function field(label,value,props={},help){const {tag='input',className='',...rest}=props;return el('label',{className},label,el(tag,{value:value??'',...rest}),help&&el('small',{textContent:help}))}
const val=l=>l.querySelector('input,textarea,select').value
let data,tab='hunts',dirty=false
addEventListener('beforeunload',e=>{if(dirty)e.preventDefault()})
const leave=()=>!dirty||confirm('Leave without saving your changes?')

function login(){
 const p=field('Admin password','',{type:'password',required:true,autocomplete:'current-password'})
 app.replaceChildren(el('form',{className:'card',style:'max-width:380px;margin:12vh auto',onsubmit:e=>{e.preventDefault();doing(async()=>{await api('login',{password:val(p)});await load()})}},el('h1',{textContent:'Hunt dashboard'}),el('br'),p,el('br'),el('button',{className:'main',textContent:'Log in'})))
}
async function load(){data=await api('data');dirty=false;page()}
function page(...content){
 const tabs=[['hunts','Hunts'],['players','Players'],['settings','Settings']]
 app.replaceChildren(el('div',{className:'bar'},el('h1',{textContent:data.settings.site_title}),el('span',{className:'grow'}),...tabs.map(([k,t])=>{const b=btn(t,()=>{if(!leave())return;tab=k;doing(load)});b.setAttribute('aria-current',tab===k);return b}),
  el('a',{href:'/',target:'_blank',textContent:'Open game'}),btn('Log out',()=>doing(async()=>{await api('logout',{});login()}))),...(content.length?content:{hunts,players,settings}[tab]()))
}
function hunts(){
 return [el('div',{className:'bar'},el('h2',{textContent:'Hunts'}),el('span',{className:'grow'}),btn('+ New hunt',()=>edit(blank()),'main')),
  el('div',{className:'card law'},el('b',{textContent:'Entry is always free. '}),'In India, charging an entry fee for a game with a cash prize is a banned “online money game” (Online Gaming Act 2025). Fund prizes yourself or through a sponsor.'),
  ...data.events.map(e=>el('div',{className:'card'},el('div',{className:'bar'},el('h3',{textContent:e.title}),el('span',{className:'tag '+e.phase,textContent:e.phase}),el('span',{className:'grow'}),
    btn('Edit',()=>edit(structuredClone(e))),btn('Copy to next week',()=>copy(e)),btn('Players & results',()=>results(e)),!e.players&&btn('Delete',()=>confirm('Delete “'+e.title+'”?')&&doing(async()=>{await api('remove',{id:e.id});await load()},'Deleted'),'bad')),
   el('div',{className:'muted',textContent:when(e.starts)+' to '+when(e.ends)+' IST · '+e.stages.length+' clues · '+e.players+' players · '+(e.prizes.length?'Prizes '+e.prizes.map(rupees).join(', '):'No cash prize')})))]
}
function blank(){const day=864e5,d=new Date(Date.now()+IST),sunday=Math.floor((Date.now()+IST)/day)*day-IST+((7-d.getUTCDay())%7||7)*day
 return {title:'',story:'',starts:sunday+10*36e5,ends:sunday+20*36e5,prizes:[],prize_note:'',sponsor:'',sponsor_url:'',max_players:0,ending:'',status:'draft',stages:[clue()]}}
const clue=()=>({title:'',clue:'',x:null,z:null,found:'',riddle:'',answer:'',hints:[]})
function copy(e){const week=7*864e5,c=structuredClone(e);delete c.id;c.status='draft';do{c.starts+=week;c.ends+=week}while(c.starts<Date.now());edit(c);dirty=true;toast('Copied as a draft. Change the clues, because past players know these.')}

function edit(e){
 let active=0,pins=[],fields=[]
 const top={title:field('Title',e.title,{maxLength:100}),starts:field('Starts (Indian time)',toInput(e.starts),{type:'datetime-local'}),ends:field('Ends (Indian time)',toInput(e.ends),{type:'datetime-local'}),
  prizes:field('Cash prizes in ₹',e.prizes.join(', '),{placeholder:'5000, 2000, 1000'},'First, second, third… separated by commas and spaces. Write 5000, not 5,000.'),prize_note:field('Prize note',e.prize_note,{maxLength:300}),
  sponsor:field('Sponsor name',e.sponsor,{maxLength:100}),sponsor_url:field('Sponsor link',e.sponsor_url,{type:'url',placeholder:'https://'}),max_players:field('Maximum players',e.max_players,{type:'number',min:0},'0 means no limit.'),
  story:field('Story shown before joining',e.story,{tag:'textarea',rows:3,className:'wide'}),ending:field('Text shown with the treasure',e.ending,{tag:'textarea',rows:2,className:'wide'})}
 const status=el('select',{},...[['draft','Draft: only you can see it'],['published','Published: players can join'],['cancelled','Cancelled']].map(([value,textContent])=>el('option',{value,textContent})));status.value=e.status
 const list=el('div'),pickBox=el('div',{id:'pick'}),layer=btn('Street map'),hint=el('div',{className:'muted'})
 function keep(){e.stages=fields.map((f,i)=>({title:val(f.title),clue:val(f.clue),found:val(f.found),riddle:val(f.riddle),answer:val(f.answer),hints:val(f.hints).split('\n').map(h=>h.trim()).filter(Boolean),x:e.stages[i].x,z:e.stages[i].z}))}
 const place=s=>{if(s.x===null)return 'No place chosen yet';const all=[...ghats.map(([n],i)=>[n+' Ghat',...landing(i)]),...landmarks.map(([,n,x,z])=>[n,x,z])].map(([n,x,z])=>[Math.hypot(x-s.x,z-s.z),n]).sort((a,b)=>a[0]-b[0])[0];return Math.round(all[0])+' m from '+all[1]}
 function set(x,z){if(!reachable(x,z))return toast('Players cannot walk there. Pick a street, lane or ghat.',true);keep();e.stages[active].x=Math.round(x*10)/10;e.stages[active].z=Math.round(z*10)/10;dirty=true;draw()}
 function draw(){
  fields=e.stages.map((s,i)=>({title:field('Title',s.title,{maxLength:100}),clue:field('Clue that leads here',s.clue,{tag:'textarea',rows:3,className:'wide'}),found:field('What the player finds here',s.found,{tag:'textarea',rows:2,className:'wide'}),
   riddle:field('Riddle at the spot (optional)',s.riddle,{},'The player must answer it to get the next clue.'),answer:field('Accepted answers',s.answer,{},'Separate choices with | for example: ten|10|दस'),hints:field('Hints, one per line',s.hints.join('\n'),{tag:'textarea',rows:3,className:'wide'})}))
  list.replaceChildren(...e.stages.map((s,i)=>{const f=fields[i],move=d=>{keep();[e.stages[i],e.stages[i+d]]=[e.stages[i+d],e.stages[i]];active=i+d;dirty=true;draw()}
   const spots=el('select',{ariaLabel:'Quick place',onchange:()=>{const v=spots.value;if(!v)return;active=i;const [k,n]=v.split(':');if(k==='g')set(...landing(+n));else{const [,,x,z]=landmarks[n];for(let r=0;r<18;r++)for(let a=0;a<6.3;a+=.3)if(reachable(x+Math.cos(a)*r,z+Math.sin(a)*r))return set(x+Math.cos(a)*r,z+Math.sin(a)*r)}}},
    el('option',{value:'',textContent:'Jump to a ghat or temple…'}),...ghats.map(([n],k)=>el('option',{value:'g:'+k,textContent:n+' Ghat'})),...landmarks.map(([,n],k)=>el('option',{value:'l:'+k,textContent:n})))
   const card=el('div',{className:'card stage'+(i===active?' on':'')},el('div',{className:'bar'},el('h3',{textContent:'Clue '+(i+1)+(i===e.stages.length-1?' (the treasure)':'')}),el('span',{className:'grow'}),i>0&&btn('↑',()=>move(-1)),i<e.stages.length-1&&btn('↓',()=>move(1)),e.stages.length>1&&btn('Remove',()=>{keep();e.stages.splice(i,1);active=Math.min(active,e.stages.length-1);dirty=true;draw()},'bad')),
    el('div',{className:'grid'},f.title,f.clue,f.found,f.riddle,f.answer,f.hints),el('div',{className:'bar',style:'margin-top:12px'},el('b',{textContent:place(s)}),btn('Choose on map',()=>{active=i;keep();draw();pickBox.scrollIntoView({block:'nearest'})}),spots))
   card.addEventListener('focusin',()=>{if(active!==i){active=i;mark();for(const c of list.children)c.classList.toggle('on',c===card)}});return card}));mark()
 }
 let map
 function mark(){
  hint.textContent='Click the map to place clue '+(active+1)+'.';if(!map)return
  pins.forEach(p=>p.remove());pins=e.stages.map((s,i)=>s.x===null?null:L.marker(toLatLng(s.x,s.z),{interactive:false,zIndexOffset:i===active?900:0,icon:L.divIcon({className:'',iconSize:[26,26],html:'<div class="num'+(i===active?' on':'')+'">'+(i+1)+'</div>'})}).addTo(map)).filter(Boolean)
 }
 async function save(){
  keep();const missing=e.stages.findIndex(s=>s.x===null);if(missing>=0)return toast('Clue '+(missing+1)+' has no place on the map.',true)
  const prizes=val(top.prizes).split(/[,;\s]+/).filter(Boolean).map(Number)
  await doing(async()=>{const r=await api('event',{...(e.id&&{id:e.id}),...Object.fromEntries(['title','story','prize_note','sponsor','sponsor_url','ending'].map(k=>[k,val(top[k])])),starts:fromInput(val(top.starts)),ends:fromInput(val(top.ends)),prizes,max_players:Number(val(top.max_players)),status:status.value,stages:e.stages});e.id=r.id;await load()},'Saved')
 }
 page(el('div',{className:'bar'},el('h2',{textContent:e.id?'Edit hunt':'New hunt'}),el('span',{className:'grow'}),btn('Back',()=>leave()&&doing(load)),btn('Save',save,'main')),
  el('div',{className:'card'},el('div',{className:'grid'},top.title,el('label',{},'Status',status),top.starts,top.ends,top.prizes,top.prize_note,top.sponsor,top.sponsor_url,top.max_players,top.story,top.ending)),
  el('div',{className:'editor'},el('div',{},el('h2',{textContent:'Clue trail'}),list,btn('+ Add clue',()=>{keep();e.stages.push(clue());active=e.stages.length-1;dirty=true;draw()})),el('div',{className:'pick'},el('div',{className:'bar',style:'margin:26px 0 10px'},hint,el('span',{className:'grow'}),btn('−',()=>map.zoomOut()),btn('+',()=>map.zoomIn()),layer),pickBox)))
 app.oninput=()=>dirty=true
 map=createMap(pickBox,layer);map.on('click',c=>set(...fromLatLng(c.latlng.lat,c.latlng.lng)))
 for(const [i,[name]] of ghats.entries())L.circleMarker(toLatLng(...landing(i)),{pane:'dots',radius:4,color:'#fff',weight:1,fillColor:'#ffce79',fillOpacity:1}).bindTooltip(name+' Ghat').addTo(map)
 draw();const s=e.stages[0];if(s.x!==null)map.setView(toLatLng(s.x,s.z),17)
}
async function results(e){
 await doing(async()=>{
  const r=await api('entries',{id:e.id}),again=async()=>{data=await api('data');await results(data.events.find(x=>x.id===e.id))}
  const row=(n,i)=>{const prize=n.finished&&e.prizes[i];return el('tr',{},el('td',{textContent:i+1}),el('td',{},el('b',{textContent:n.name}),el('br'),el('span',{className:'muted',textContent:n.contact})),el('td',{textContent:n.finished?'Found '+when(n.finished):'Clue '+Math.min(n.stage+1,e.stages.length)+' of '+e.stages.length}),el('td',{textContent:n.penalty+' s'}),el('td',{textContent:n.wrong}),
   el('td',{},prize?el('b',{textContent:rupees(prize)}):'–',n.paid&&el('div',{className:'muted',textContent:'Paid '+when(n.paid)+' · '+n.paid_note})),
   el('td',{},prize&&e.confirmed&&!n.paid&&btn('Mark paid',()=>{const note=prompt('Payment reference (for example the UPI transaction number):');if(note)doing(async()=>{await api('paid',{event:e.id,user:n.user_id,note});await again()},'Saved')}),btn('Remove',()=>{const reason=prompt('Why are you removing '+n.name+'? The player will see this.');if(reason)doing(async()=>{await api('dq',{event:e.id,user:n.user_id,reason});await again()},'Removed')},'bad')))}
  page(el('div',{className:'bar'},el('h2',{textContent:e.title}),el('span',{className:'tag '+e.phase,textContent:e.phase}),el('span',{className:'grow'}),btn('Back',()=>doing(load)),btn('Refresh',()=>doing(again)),
    e.phase==='ended'&&!e.confirmed&&btn('Confirm results',()=>confirm('Make these results final? Check the winners first.')&&doing(async()=>{await api('confirm',{id:e.id});await again()},'Results confirmed'),'main'),e.confirmed&&el('span',{className:'tag live',textContent:'results confirmed'})),
   el('div',{className:'card scroll'},r.board.length?el('table',{},el('thead',{},el('tr',{},...['#','Player','Progress','Hint penalty','Wrong tries','Prize',''].map(textContent=>el('th',{textContent})))),el('tbody',{},...r.board.map(row))):'No players yet.'),
   r.removed.length&&el('div',{className:'card'},el('h3',{textContent:'Removed players'}),...r.removed.map(n=>el('div',{className:'bar'},n.name+' · '+(n.dq||'account blocked'),n.dq&&btn('Restore',()=>doing(async()=>{await api('dq',{event:e.id,user:n.user_id});await again()},'Restored'))))),
   el('h2',{textContent:'Activity'}),el('p',{className:'muted',textContent:'Latest 500 actions. Very fast finds with no wrong tries are worth a closer look before you pay.'}),
   el('div',{className:'card scroll'},el('table',{},el('tbody',{},...r.log.map(l=>el('tr',{},el('td',{textContent:when(l.at)}),el('td',{textContent:l.name||''}),el('td',{textContent:l.kind}),el('td',{textContent:l.stage===null?'':'Clue '+(l.stage+1)}),el('td',{textContent:l.detail||''})))))))
 })
}
function players(){
 return [el('h2',{textContent:'Players ('+data.users.length+')'}),el('div',{className:'card scroll'},el('table',{},el('thead',{},el('tr',{},...['Name','Contact','Joined','Hunts',''].map(textContent=>el('th',{textContent})))),el('tbody',{},...data.users.map(u=>el('tr',{},el('td',{textContent:u.name}),el('td',{textContent:u.contact}),el('td',{textContent:when(u.created)}),el('td',{textContent:u.hunts}),
  el('td',{},btn('New password',()=>{const password=prompt('New password for '+u.name+' (8 characters or more):');if(password)doing(()=>api('password',{user:u.id,password}),'Password changed')}),' ',btn(u.blocked?'Unblock':'Block',()=>doing(async()=>{await api('block',{user:u.id,blocked:!u.blocked});await load()},'Saved'),'bad')))))))]
}
function settings(){
 const s=data.settings,num=k=>({type:'number',min:data.limits[k][0],max:data.limits[k][1]})
 const f={site_title:field('Site name',s.site_title),tagline:field('Tagline',s.tagline),support:field('Help contact',s.support,{},'Shown to players, for example a WhatsApp number.'),
  radius:field('Search radius (metres)',s.radius,num('radius'),'How near the exact spot counts as found.'),close_radius:field('“Very close” radius (metres)',s.close_radius,num('close_radius'),'0 turns this help off.'),wrong_wait:field('Wait after a wrong try (seconds)',s.wrong_wait,num('wrong_wait')),hint_penalty:field('Hint penalty (seconds)',s.hint_penalty,num('hint_penalty')),
  crowd:field('Crowd size (%)',s.crowd,num('crowd'),'100 is normal, 200 is festival day, 0 is empty.'),
  announcement:field('Announcement on the home panel',s.announcement,{tag:'textarea',rows:2,className:'wide'}),rules:field('Rules',s.rules,{tag:'textarea',rows:5,className:'wide'})}
 const light=el('select',{},...[['real','Real time in Varanasi'],['morning','Sunrise'],['day','Day'],['evening','Evening aarti'],['night','Night']].map(([value,textContent])=>el('option',{value,textContent})));light.value=s.light
 app.oninput=()=>dirty=true
 return [el('h2',{textContent:'Settings'}),el('div',{className:'card'},el('div',{className:'grid'},...Object.values(f).slice(0,3),el('label',{},'Light in the city',light),...Object.values(f).slice(3)),el('br'),btn('Save settings',()=>doing(async()=>{await api('settings',{...Object.fromEntries(Object.entries(f).map(([k,l])=>[k,val(l)])),light:light.value});await load()},'Settings saved'),'main'))]
}
load().catch(e=>{if(e.message!=='Please log in.')toast(e.message,true)})
