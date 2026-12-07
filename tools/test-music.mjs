import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const load=async p=>import('data:text/javascript;base64,'+Buffer.from(ts.transpileModule(readFileSync(new URL(p,import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ESNext}}).outputText).toString('base64'));
const {scores,musicFor,createWebMusic}=await load('../src/platform/music.ts');
assert.equal(Object.keys(scores).length,5);
assert.equal(new Set(Object.values(scores).map(s=>JSON.stringify(s.melody))).size,5);
for(const score of Object.values(scores)){assert.equal(score.melody.length,32);assert.equal(score.chords.length,8);assert(score.melody.every(n=>Number.isInteger(n)&&n>=0&&n<=100));assert(score.bpm>=70&&score.bpm<=130)}
assert.equal(musicFor('home'),'home');assert.equal(musicFor('classic'),null);assert.equal(musicFor('spirits'),'world');
const session={kind:'tower',floor:10,cursor:0,questions:Array(10).fill(null)};
assert.equal(musicFor('battle',session),'boss');
assert.equal(musicFor('battle',{...session,floor:9}),'battle');
assert.equal(musicFor('battle',{...session,kind:'world',floor:null}),'world');
assert.equal(musicFor('battle',{...session,cursor:10},true),'ending');
assert.equal(musicFor('battle',{...session,cursor:10},false),'home');
// A fake Web Audio implementation verifies loop ownership, sample data and cleanup.
let created=0,stopped=0,closed=0,starts=0;
class MockAudio{
 state='running';currentTime=0;destination={};
 createBuffer(channels,length,rate){const data=new Float32Array(length);return {data,getChannelData(){return data}}}
 createBufferSource(){created++;return {buffer:null,loop:false,connect(){},disconnect(){},start(){assert(this.loop);assert(this.buffer.data.some(x=>x!==0));assert(this.buffer.data.every(Number.isFinite));starts++},stop(){stopped++}}}
 createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){}},connect(){},disconnect(){}}}
 close(){closed++;return Promise.resolve()}
}
globalThis.AudioContext=MockAudio;
const handlers=new Map();globalThis.document={visibilityState:'visible',addEventListener:(n,f)=>handlers.set(n,f),removeEventListener:(n,f)=>{if(handlers.get(n)===f)handlers.delete(n)}};
const port=createWebMusic();port.setTrack('home');assert.equal(created,0,'no autoplay');
port.prepare();assert.equal(starts,1);port.setTrack('home');assert.equal(starts,1);
port.setTrack('boss');assert.equal(starts,2);assert.equal(stopped,1);
document.visibilityState='hidden';handlers.get('visibilitychange')();assert.equal(stopped,2);
document.visibilityState='visible';handlers.get('visibilitychange')();assert.equal(starts,3);
port.setTrack(null);assert.equal(stopped,3);port.dispose();assert.equal(closed,1);assert.equal(handlers.size,0);
console.log('Music: five original scores, no autoplay, single loop, scene switch, background stop and disposal verified.');
