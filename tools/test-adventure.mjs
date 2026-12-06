import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const temp=mkdtempSync(join(tmpdir(),'kotoba-adventure-'));
try{
 for(const [src,name] of [['../src/engines/quizEngine.ts','quizEngine'],['../src/engines/learning.ts','learning'],['../src/adventure/core.ts','core']]){
  const code=ts.transpileModule(read(src),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText.replace(/from ['"](?:\.\.\/engines\/)?(?:\.\/)?(quizEngine|learning)['"]/g,(_,n)=>"from './"+n+".mjs'");
  writeFileSync(join(temp,name+'.mjs'),code);
 }
 const core=await import(pathToFileURL(join(temp,'core.mjs')).href);
 const learn=await import(pathToFileURL(join(temp,'learning.mjs')).href);
 const quiz=await import(pathToFileURL(join(temp,'quizEngine.mjs')).href);
 const bank={entries:JSON.parse(read('../src/data/entries.json')),cards:JSON.parse(read('../src/data/practice.json'))};
 let seed=42;const rng=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
 let state=learn.emptyLearning(),total=0;
 const at='2026-12-06T01:00:00.000Z';
 function make(floor){return {id:'session-'+floor,kind:'tower',floor,questions:core.floorQuestions(bank,floor,rng),answers:[],cursor:0,startedAt:at}}
 function run(s,a,correct=true){
  const starting=core.adventure(s);s=core.startSession(s,a,100);
  assert.equal(s.adventure.active.startXp,starting.xp);assert.equal(s.adventure.active.startCrystals,starting.crystals);
  for(let i=0;i<a.questions.length;i++){
   const q=a.questions[i],v=correct?q.answer:q.mode==='choice'?q.options.find(o=>o.id!==q.answer).id:'不正解';
   s=core.answerSession(s,a.id,i,v,at);
   assert(learn.validLearning(s),'valid after answer '+a.floor+':'+i);
   assert.equal(core.answerSession(s,a.id,i,v,at),s,'duplicate tap');
   const snapshot=JSON.parse(JSON.stringify(s));
   assert(learn.validLearning(snapshot),'backup roundtrip');
   s=core.advanceSession(snapshot,a.id,i);
   assert(learn.validLearning(s),'valid after next');
  }
  const reward=core.sessionReward(s.adventure,s.adventure.active);assert.equal(reward.xp,s.adventure.xp-starting.xp);assert.equal(reward.crystals,s.adventure.crystals-starting.crystals);
  return core.closeSession(s,a.id);
 }
 assert(learn.validLearning(state),'legacy save');
 assert.throws(()=>core.startSession(state,make(2),10));
 const before=state;
 let failed=run(before,make(1),false);
 assert.equal(core.highestFloor(core.adventure(failed)),0);
 assert.equal(Object.keys(failed.words).length,5);
 assert.equal(core.adventure(failed).crystals,0);
 assert.throws(()=>core.startSession(failed,make(11),10));
 for(let f=1;f<=100;f++){
  const a=make(f),spec=core.floorSpec(f);
  assert.equal(a.questions.length,spec.total);
  assert.equal(new Set(a.questions.map(q=>q.entryId)).size,spec.total);
  assert(a.questions.every(q=>quiz.isCorrect(q,q.answer)));
  total+=a.questions.length;
  state=run(state,a);
  assert.equal(core.highestFloor(core.adventure(state)),f);
 }
 assert.equal(total,550);assert.equal(state.sessions,100);
 assert.equal(core.adventure(state).crystals,90*20+10*50);
 assert.equal(core.highestFloor(core.adventure(state)),100);
 const crystals=core.adventure(state).crystals;
 state=run(state,make(1));
 assert.equal(core.adventure(state).crystals,crystals,'no repeated first-clear reward');
 assert.equal(core.adventure(state).floors['1'].attempts,2);
 assert.equal(core.trainingQuestions(bank,learn.emptyLearning(),'wrong',rng).length,0);
 const wrong=core.trainingQuestions(bank,failed,'wrong',rng);
 assert(wrong.length>0&&wrong.every(q=>failed.words[q.entryId]&&!failed.words[q.entryId].lastCorrect));
 const invalid=JSON.parse(JSON.stringify(state));invalid.adventure.xp=-1;assert(!learn.validLearning(invalid));
 const active=core.startSession(learn.emptyLearning(),make(1),10);
 const oldSession=JSON.parse(JSON.stringify(active));delete oldSession.adventure.active.startXp;delete oldSession.adventure.active.startCrystals;assert(learn.validLearning(oldSession));assert.equal(core.sessionReward(oldSession.adventure,oldSession.adventure.active).xp,null);
assert.throws(()=>core.closeSession(active,active.adventure.active.id));
 assert.equal(core.closeSession(active,active.adventure.active.id,true).adventure.active,null);
 console.log('Adventure: all 100 floors / 550 questions, progression, first-clear reward, per-answer save, duplicate prevention, review and backup validated.');
}finally{rmSync(temp,{recursive:true,force:true})}
