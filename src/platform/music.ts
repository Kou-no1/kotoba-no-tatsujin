// Original, small, synthesized melodies; no network, licenses or external audio assets.
// The port is independent of React and can be replaced by a native player.
export type MusicTrack='home'|'world'|'battle'|'boss'|'ending';
type Score={bpm:number;melody:number[];chords:number[][]};
export const scores:Record<MusicTrack,Score>={
 home:{bpm:84,melody:[72,76,79,76,74,77,81,77,76,79,84,79,74,76,79,67,69,72,76,72,71,74,77,74,72,76,79,84,79,76,74,0],chords:[[48,55,64],[50,57,65],[52,59,67],[55,62,71],[45,52,60],[47,53,62],[48,55,64],[55,62,71]]},
 world:{bpm:100,melody:[67,72,76,79,81,79,76,72,69,74,77,81,79,77,74,69,71,74,79,83,84,83,79,74,72,76,79,76,74,71,67,0],chords:[[48,55,64],[45,52,60],[50,57,65],[53,60,69],[55,62,71],[52,59,67],[48,55,64],[55,62,71]]},
 battle:{bpm:112,melody:[69,72,76,72,67,71,74,71,65,69,72,69,64,68,71,68,69,76,81,76,74,77,81,77,72,76,79,76,71,74,76,0],chords:[[45,52,60],[43,50,59],[41,48,57],[40,47,56],[45,52,60],[50,57,65],[48,55,64],[40,47,56]]},
 boss:{bpm:124,melody:[62,69,74,69,63,70,75,70,65,72,77,72,64,67,73,67,62,69,77,74,65,72,81,77,70,74,82,77,69,73,76,0],chords:[[38,45,53],[39,46,55],[41,48,57],[45,52,61],[38,45,53],[41,48,57],[46,53,62],[45,52,61]]},
 ending:{bpm:74,melody:[72,76,79,84,81,79,76,72,74,77,81,86,84,81,77,74,76,79,84,88,86,84,79,76,77,81,84,79,76,74,72,0],chords:[[48,55,64],[45,52,60],[50,57,65],[53,60,69],[48,55,64],[52,59,67],[53,60,69],[48,55,64]]}
};
export function musicFor(view:string,active?:{kind:string;floor:number|null;cursor:number;questions:readonly unknown[]}|null,finalClear=false):MusicTrack|null{
 if(view==='classic')return null;
 if(view==='battle'&&active){
  if(active.cursor===active.questions.length)return finalClear?'ending':'home';
  if((active.kind==='tower'||active.kind==='endless')&&active.floor!==null&&active.floor%10===0)return 'boss';
  return active.kind==='world'||active.kind==='detective'?'world':'battle';
 }
 return ['world','lesson','spirits','detective'].includes(view)?'world':'home';
}
export interface MusicPort {prepare():void;setTrack(track:MusicTrack|null):void;dispose():void}
export function createWebMusic():MusicPort{
 let ctx:AudioContext|null=null,desired:MusicTrack|null=null,playing:MusicTrack|null=null,source:AudioBufferSourceNode|null=null,gain:GainNode|null=null,disposed=false;
 const buffers=new Map<MusicTrack,AudioBuffer>();
 function stop(){
  const s=source;source=null;playing=null;
  if(s){try{s.stop()}catch{}try{s.disconnect()}catch{}}
  if(gain){try{gain.disconnect()}catch{}gain=null}
 }
 function render(audio:AudioContext,track:MusicTrack){
  const cached=buffers.get(track);if(cached)return cached;
  const score=scores[track],beat=60/score.bpm,rate=22050;
  const buffer=audio.createBuffer(1,Math.round(beat*32*rate),rate),data=buffer.getChannelData(0);
  function note(midi:number,start:number,duration:number,volume:number,kind:'bell'|'pad'|'bass'){
   if(!midi)return;
   const hz=440*Math.pow(2,(midi-69)/12),offset=Math.round(start*rate),length=Math.round(duration*rate);
   for(let i=0;i<length;i++){
    const t=i/rate,attack=kind==='pad'?.10:.018,release=kind==='pad'?.28:.15;
    const envelope=Math.min(1,t/attack,Math.max(0,(duration-t)/release));
    const phase=2*Math.PI*hz*t;
    const tone=kind==='bell'?(Math.sin(phase)+.24*Math.sin(phase*2)+.09*Math.sin(phase*3))*Math.exp(-t*2):kind==='pad'?.78*Math.sin(phase)+.22*Math.sin(phase*2):Math.sin(phase);
    const index=(offset+i)%data.length;data[index]+=tone*volume*envelope;
   }
  }
  score.melody.forEach((n,i)=>note(n,i*beat,beat*.83,.13,'bell'));
  score.chords.forEach((chord,i)=>{
   const start=i*4*beat;
   chord.slice(1).forEach(n=>note(n,start,beat*3.8,.048,'pad'));
   note(chord[0],start,beat*1.65,.08,'bass');note(chord[0]+7,start+2*beat,beat*1.55,.065,'bass');
   if(track==='battle'||track==='boss')for(let j=0;j<4;j++)note(chord[1]+12,start+j*beat+.5*beat,beat*.35,.035,'bell');
  });
  buffers.set(track,buffer);return buffer;
 }
 function sync(){
  if(disposed||!ctx||ctx.state!=='running'||!desired||document.visibilityState==='hidden'){stop();return}
  if(source&&playing===desired)return;
  stop();
  try{const b=render(ctx,desired);const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=b;s.loop=true;g.gain.setValueAtTime(.001,ctx.currentTime);g.gain.linearRampToValueAtTime(.22,ctx.currentTime+.18);s.connect(g);g.connect(ctx.destination);source=s;gain=g;playing=desired;s.start()}catch{stop()}
 }
 function visibility(){sync()}
 document.addEventListener('visibilitychange',visibility);
 return {
  prepare(){if(disposed||!desired||document.visibilityState==='hidden')return;try{if(!ctx&&typeof AudioContext!=='undefined')ctx=new AudioContext();if(ctx?.state==='suspended')void ctx.resume().then(sync).catch(()=>{});else sync()}catch{}},
  setTrack(track){desired=track;sync()},
  dispose(){disposed=true;desired=null;stop();document.removeEventListener('visibilitychange',visibility);buffers.clear();if(ctx){void ctx.close().catch(()=>{});ctx=null}}
 };
}
