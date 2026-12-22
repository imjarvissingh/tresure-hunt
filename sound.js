// Generated street sound: river and crowd murmur, temple bells, rickshaw bells. No audio files.
import {ghats,shrines,landing,bank} from './geo.js'
export function createSound(){
 let ctx,river,crowd,next=0
 function start(){
  ctx=new AudioContext();const b=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate),d=b.getChannelData(0);let v=0;for(let i=0;i<d.length;i++)d[i]=v=(v+(Math.random()*2-1)*.04)/1.012
  const layer=(freq,q,rate)=>{const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=b;s.loop=true;s.playbackRate.value=rate;f.type='bandpass';f.frequency.value=freq;f.Q.value=q;g.gain.value=0;s.connect(f).connect(g).connect(ctx.destination);s.start();return g}
  river=layer(320,.4,.7);crowd=layer(620,1.1,1.6)
 }
 function bell(freq,loud,long){for(const [m,g] of [[1,1],[2.01,.55],[2.98,.35],[4.2,.2]]){const o=ctx.createOscillator(),e=ctx.createGain();o.frequency.value=freq*m;e.gain.setValueAtTime(loud*g,ctx.currentTime);e.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+long/m);o.connect(e).connect(ctx.destination);o.start();o.stop(ctx.currentTime+long)}}
 return {
  on:false,
  toggle(){if(!ctx)start();this.on=!this.on;this.on?ctx.resume():ctx.suspend();return this.on},
  pause(quiet){if(ctx&&this.on)quiet?ctx.suspend():ctx.resume()},
  update(t,p,busy){
   if(!this.on||t<next)return
   next=t+700;const now=ctx.currentTime;river.gain.setTargetAtTime(1.1*Math.exp(-Math.max(0,bank(p.z)-p.x)/45),now,.5);crowd.gain.setTargetAtTime(.75*Math.min(1.3,busy),now,.5)
   const temple=Math.min(...shrines.filter(s=>['temple','gold','lean','jain'].includes(s.kind)).map(s=>Math.hypot(s.x-p.x,s.z-p.z)),...ghats.map((_,i)=>{const [x,z]=landing(i);return Math.hypot(x-p.x,z-p.z)+25}))
   if(Math.random()<.16&&temple<90)bell(520+Math.random()*260,.09*Math.exp(-temple/40),2.8)
   if(Math.random()<.05*busy)for(let k=0;k<2;k++)setTimeout(()=>bell(2100,.012,.35),k*140)
  }
 }
}
