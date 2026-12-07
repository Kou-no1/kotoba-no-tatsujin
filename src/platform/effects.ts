// Platform adapter: no network, no external sound assets, and no autoplay.
export type Effect='correct'|'retry'|'clear'|'level'|'evolve'|'victory';
export interface EffectsPort {prepare():void;play(effect:Effect):void;dispose():void}
const sequences:Record<Effect,readonly number[]>={
 correct:[523.25,659.25,783.99],retry:[392,329.63],clear:[523.25,659.25,783.99,1046.5],level:[659.25,783.99,987.77,1046.5],evolve:[523.25,659.25,880,1046.5,1318.51],victory:[392,523.25,659.25,783.99,1046.5,1318.51]
};
export function createWebEffects():EffectsPort{
 let ctx:AudioContext|null=null;
 return {
  prepare(){try{if(!ctx&&typeof AudioContext!=='undefined')ctx=new AudioContext();if(ctx?.state==='suspended')void ctx.resume().catch(()=>{})}catch{/* sound is optional */}},
  play(effect){try{
   if(!ctx||ctx.state!=='running')return;
   const audio=ctx,start=audio.currentTime+.015;
   sequences[effect].forEach((hz,i)=>{
    const t=start+i*.095,osc=audio.createOscillator(),gain=audio.createGain();
    osc.type='sine';osc.frequency.value=hz;gain.gain.setValueAtTime(.001,t);
    gain.gain.exponentialRampToValueAtTime(.035,t+.025);
    gain.gain.exponentialRampToValueAtTime(.001,t+.19);
    osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+.20);
   });
  }catch{/* feedback must never prevent study */}},
  dispose(){if(ctx){void ctx.close().catch(()=>{});ctx=null}}
 };
}
