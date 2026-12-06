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
 const stageIds=core.worldStages.flatMap(s=>s.entryIds);
 assert.equal(core.worldStages.length,36);assert.equal(stageIds.length,221);assert.equal(new Set(stageIds).size,221);
 assert.deepEqual(new Set(stageIds),new Set(bank.entries.map(e=>e.id)));
 let journey=learn.emptyLearning();const first=core.worldStages[0];
 const makeWorld=n=>({id:'world-'+n,kind:'world',stage:n,floor:null,questions:core.worldQuestions(bank,n,rng),answers:[],cursor:0,startedAt:at});
 assert.throws(()=>core.startSession(journey,makeWorld(2),10,6));
 let worldQuestionCount=0;
 for(let n=1;n<=36;n++){
  const a=makeWorld(n);assert(a.questions.every(q=>core.worldStage(n).entryIds.includes(q.entryId)));
  worldQuestionCount+=a.questions.length;
  if(n===7)assert.throws(()=>core.startSession(journey,a,10,6));
  journey=core.startSession(journey,a,10,36);
  for(let i=0;i<5;i++){
   const q=a.questions[i];
   journey=core.answerSession(journey,a.id,i,q.answer,at);
   assert.equal(core.answerSession(journey,a.id,i,q.answer,at),journey);
   assert(learn.validLearning(journey));
   journey=core.advanceSession(JSON.parse(JSON.stringify(journey)),a.id,i);
   assert(learn.validLearning(journey));
  }
  assert.equal(core.worldCleared(journey.adventure),n);
  assert.equal(core.sessionReward(journey.adventure,journey.adventure.active).crystals,15+(n%6===0?50:0));
  journey=core.closeSession(journey,a.id);
 }
 assert.equal(worldQuestionCount,180);assert.equal(journey.adventure.crystals,36*15+6*50);
 const again=makeWorld(1);journey=core.startSession(journey,again,10,36);
 for(let i=0;i<5;i++){journey=core.answerSession(journey,again.id,i,again.questions[i].answer,at);journey=core.advanceSession(journey,again.id,i)}
 assert.equal(core.sessionReward(journey.adventure,journey.adventure.active).crystals,0);
 journey=core.closeSession(journey,again.id);
 assert.equal(core.equippedSpirit(learn.emptyLearning(),bank).stage,0);
 assert.equal(core.equippedSpirit(journey,bank).stage,1,'same-day play cannot reach later evolution');
 assert.throws(()=>core.equipSpirit(journey,bank,'flame',false));
 let growth=learn.emptyLearning();
 for(let i=0;i<25;i++){const id=bank.entries[i].id;growth=learn.applyAttempt(growth,{entryId:id,type:'meaning-word',correct:true,at});growth=learn.applyAttempt(growth,{entryId:id,type:'reading',correct:true,at:'2026-12-07T01:00:00.000Z'})}
 assert.equal(core.equippedSpirit(growth,bank).stage,3);
 const afterError=learn.applyAttempt(growth,{entryId:bank.entries[0].id,type:'reading',correct:false,at:'2026-12-08T01:00:00.000Z'});
 assert.equal(core.equippedSpirit(afterError,bank).stage,3);
 const equipped=core.equipSpirit(journey,bank,'flame',true);assert(learn.validLearning(equipped));assert.equal(core.equippedSpirit(equipped,bank,true).rule.id,'flame');assert.equal(core.equippedSpirit(equipped,bank,false).rule.id,'light');
 const invalidWorld=JSON.parse(JSON.stringify(journey));invalidWorld.adventure.worldStages['37']={best:5,attempts:1,total:5,cleared:true};assert(!learn.validLearning(invalidWorld));
 const comicData=JSON.parse(read('../src/data/comics.json'));
 let detective=learn.emptyLearning();
 for(const spec of core.detectiveCasesList){
  const qs=core.detectiveQuestions(bank,comicData,spec.id,rng);
  assert.equal(qs.length,spec.total);assert.equal(new Set(qs.map(q=>q.entryId)).size,spec.total);assert(qs.every(q=>q.type===spec.type&&quiz.isCorrect(q,q.answer)));
  const a={id:'case-'+spec.id,kind:'detective',floor:null,caseId:spec.id,questions:qs,answers:[],cursor:0,startedAt:at};
  if(!spec.free)assert.throws(()=>core.startSession(detective,a,10,6,false));
  for(let round=0;round<2;round++){
   detective=core.startSession(detective,a,10,6,true);
   for(let i=0;i<qs.length;i++){detective=core.answerSession(detective,a.id,i,qs[i].answer,at);assert(learn.validLearning(detective));assert.equal(core.answerSession(detective,a.id,i,qs[i].answer,at),detective);detective=core.advanceSession(detective,a.id,i)}
   assert.equal(core.sessionReward(detective.adventure,detective.adventure.active).crystals,round===0?20:0);
   assert(detective.adventure.detectiveCases[spec.id].cleared);
   detective=core.closeSession(detective,a.id);
  }
 }
 assert.equal(detective.adventure.crystals,80);
 console.log('Detective: four case formats, 21 questions per full run, saved attempts and first-clear reward validated.');
 console.log('World: 36 stages, 221 distinct lesson words, 180 questions; unlocks, replay rewards, 4 spirit evolution stages and old saves validated.');
 console.log('Adventure: all 100 floors / 550 questions, progression, first-clear reward, per-answer save, duplicate prevention, review and backup validated.');
}finally{rmSync(temp,{recursive:true,force:true})}
