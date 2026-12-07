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
 // Targeted result review: do not include correctly answered words or alter tower rewards.
 let result=core.startSession(learn.emptyLearning(),make(1),10);
 const resultId=result.adventure.active.id,firstQuestions=result.adventure.active.questions;
 assert.equal(core.missedReviewQuestions(bank,result.adventure.active,rng).length,0,'no unfinished result review');
 for(let i=0;i<firstQuestions.length;i++){
  const q=firstQuestions[i],answer=i===0?q.options.find(o=>o.id!==q.answer).id:q.answer;
  result=core.answerSession(result,resultId,i,answer,at);
  result=core.advanceSession(result,resultId,i);
 }
 assert.equal(core.highestFloor(result.adventure),1,'review available even after a clear');
 const review=core.missedReviewQuestions(bank,result.adventure.active,rng);
 assert.equal(review.length,1);assert.equal(review[0].entryId,firstQuestions[0].entryId);
 assert.notEqual(review[0].type,firstQuestions[0].type);
 const duplicateResult={...result.adventure.active,questions:[firstQuestions[0],firstQuestions[0]],answers:Array(2).fill(firstQuestions[0].options.find(o=>o.id!==firstQuestions[0].answer).id),cursor:2};
 assert.equal(core.missedReviewQuestions(bank,duplicateResult,rng).length,1,'deduplicate missed words');
 const allCorrect={...result.adventure.active,answers:firstQuestions.map(q=>q.answer)};
 assert.equal(core.missedReviewQuestions(bank,allCorrect,rng).length,0);
 const firstCrystals=result.adventure.crystals;
 result=core.startSession(core.closeSession(result,resultId),{id:'review-result',kind:'training',floor:null,questions:review,answers:[],cursor:0,startedAt:at},10);
 result=core.answerSession(result,'review-result',0,review[0].answer,at);
 result=core.advanceSession(result,'review-result',0);
 assert(learn.validLearning(JSON.parse(JSON.stringify(result))));
 assert.equal(result.adventure.crystals,firstCrystals,'no extra floor clear reward');
 assert.equal(core.highestFloor(result.adventure),1);
 assert.equal(result.words[review[0].entryId].lastCorrect,true);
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
 assert.equal(core.pendingEvolution(learn.emptyLearning(),bank),null);
 const pending=core.pendingEvolution(growth,bank);assert.deepEqual([pending.id,pending.from,pending.to],['light',0,3]);
 assert.throws(()=>core.acknowledgeEvolution(learn.emptyLearning(),bank,'light',1));
 assert.throws(()=>core.acknowledgeEvolution(growth,bank,'light',4));
 const acknowledged=core.acknowledgeEvolution(growth,bank,'light',3);
 assert(learn.validLearning(acknowledged));assert.deepEqual(acknowledged.words,growth.words);
 assert.equal(acknowledged.adventure.xp,core.adventure(growth).xp);assert.equal(acknowledged.adventure.crystals,core.adventure(growth).crystals);
 assert.equal(core.pendingEvolution(JSON.parse(JSON.stringify(acknowledged)),bank),null);
 assert.equal(core.acknowledgeEvolution(acknowledged,bank,'light',3),acknowledged);
 const invalidCelebration=JSON.parse(JSON.stringify(acknowledged));invalidCelebration.adventure.celebratedSpirits.light=4;assert(!learn.validLearning(invalidCelebration));
 const finale=make(100);const clearedFinal={...finale,answers:finale.questions.map(q=>q.answer),cursor:10,startXp:state.adventure.xp,startCrystals:state.adventure.crystals-50};
 assert.equal(core.towerVictory(state.adventure,clearedFinal).final,true);assert.equal(core.towerVictory(state.adventure,clearedFinal).firstClear,true);
 assert.equal(core.towerVictory(state.adventure,{...clearedFinal,startCrystals:state.adventure.crystals}).firstClear,false);
 assert.equal(core.towerVictory(state.adventure,{...clearedFinal,cursor:9}),null);
 assert.equal(core.towerVictory(state.adventure,{...clearedFinal,answers:clearedFinal.questions.map(q=>q.mode==='choice'?q.options.find(o=>o.id!==q.answer).id:'不正解')}),null);
 console.log('Celebrations: evolution acknowledgment, legacy progress, replay and victory state validated without granting rewards.');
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
 // Endless progression has a bounded-size save: no per-floor history beyond 100.
 const baseCleared=state;
 assert.equal(core.highestFloor(baseCleared.adventure),100);
 const makeEndless=(s,n)=>({id:'endless-'+n,kind:'endless',floor:n,questions:core.endlessQuestions(bank,s,n,rng,'2026-12-06'),answers:[],cursor:0,startedAt:at});
 assert.throws(()=>core.startSession(learn.emptyLearning(),makeEndless(learn.emptyLearning(),101),100,36,true,true));
 assert.throws(()=>core.startSession(baseCleared,makeEndless(baseCleared,101),100,36,true,false));
 assert.throws(()=>core.startSession(baseCleared,makeEndless(baseCleared,102),100,36,true,true));
 const weak=learn.applyAttempt(baseCleared,{entryId:bank.entries[0].id,type:'meaning-word',correct:false,at});
 assert(core.endlessQuestions(bank,weak,101,rng,'2026-12-06').some(q=>q.entryId===bank.entries[0].id),'wrong answer prioritized');
 function runEndless(s,a,correct){
  s=core.startSession(s,a,100,36,true,true);
  for(let i=0;i<a.questions.length;i++){
   const q=a.questions[i],v=correct?q.answer:q.mode==='choice'?q.options.find(o=>o.id!==q.answer).id:'不正解';
   s=core.answerSession(s,a.id,i,v,at);
   assert(learn.validLearning(s),'endless save '+a.floor);
   assert.equal(core.answerSession(s,a.id,i,v,at),s);
   s=core.advanceSession(JSON.parse(JSON.stringify(s)),a.id,i);
   assert(learn.validLearning(s));
  }
  return core.closeSession(s,a.id);
 }
 let infinity=runEndless(baseCleared,makeEndless(baseCleared,101),false);
 assert.equal(core.endlessBest(infinity.adventure),100);
 assert.equal(infinity.adventure.crystals,baseCleared.adventure.crystals);
 for(let n=101;n<=150;n++){
  const a=makeEndless(infinity,n),before=infinity.adventure.crystals;
  assert.equal(a.questions.length,n%10===0?10:5);
  assert.equal(new Set(a.questions.map(q=>q.entryId)).size,a.questions.length);
  infinity=runEndless(infinity,a,true);
  assert.equal(core.endlessBest(infinity.adventure),n);
  assert.equal(infinity.adventure.crystals-before,n%10===0?30:10);
 }
 assert.equal(Object.keys(infinity.adventure.floors).length,100);
 assert.throws(()=>core.startSession(infinity,makeEndless(infinity,150),100,36,true,true));
 assert.equal(core.adventurerTitle(infinity.adventure),'星巡りの達人');
 const illegal=JSON.parse(JSON.stringify(learn.emptyLearning()));illegal.adventure={...core.emptyAdventure(),endlessBest:101};assert(!learn.validLearning(illegal));
 let wardrobe=learn.emptyLearning();
 assert.equal(core.currentFrame(core.adventure(wardrobe)).id,'classic');
 assert.throws(()=>core.unlockFrame(wardrobe,'copper'));
 assert.throws(()=>core.equipFrame(wardrobe,'azure'));
 wardrobe={...wardrobe,adventure:{...core.emptyAdventure(),crystals:20}};
 const inBattle=core.startSession(wardrobe,make(1),10);assert.throws(()=>core.unlockFrame(inBattle,'copper'));
 wardrobe=core.unlockFrame(wardrobe,'copper');assert.equal(wardrobe.adventure.crystals,0);assert.equal(core.currentFrame(wardrobe.adventure).id,'copper');
 assert.equal(core.unlockFrame(wardrobe,'copper'),wardrobe,'no duplicate spending');
 wardrobe=core.equipFrame(wardrobe,'classic');assert.equal(wardrobe.adventure.crystals,0);assert.equal(core.currentFrame(wardrobe.adventure).id,'classic');
 wardrobe=core.equipFrame(JSON.parse(JSON.stringify(wardrobe)),'copper');assert(learn.validLearning(wardrobe));
 const invalidFrame=JSON.parse(JSON.stringify(wardrobe));invalidFrame.adventure.equippedFrame='starlight';assert(!learn.validLearning(invalidFrame));
 const freshProfile=core.adventureProfile(learn.emptyLearning(),bank);assert.equal(freshProfile.medals.length,15);assert.equal(freshProfile.earned,0);
 const progressProfile=core.adventureProfile(state,bank,true);assert.equal(progressProfile.highest,100);
 assert(progressProfile.medals.find(m=>m.id==='tower-100').earned);
 assert.equal(core.adventureProfile(journey,bank,true).world,36);
 assert(core.adventureProfile(detective,bank,true).medals.find(m=>m.id==='detective').earned);
 assert(core.adventureProfile(growth,bank,true).medals.find(m=>m.id==='spirit-final').earned);
 assert(core.adventureProfile(wardrobe,bank).medals.find(m=>m.id==='frame').earned);
 assert(core.adventureProfile(infinity,bank,true).medals.find(m=>m.id==='endless-110').earned);
 assert.deepEqual(core.adventureProfile(JSON.parse(JSON.stringify(state)),bank,true),progressProfile);
 assert.equal(progressProfile.categories.reduce((n,c)=>n+c.total,0),221);
 // Measure coverage under sequential study without touching the user's stored data.
 const levelOne=bank.entries.filter(e=>e.level===1).map(e=>e.id);
 let coverage=learn.emptyLearning(),firstChapter=new Set(),firstChapterQuestions=0;
 for(let floor=1;floor<=10;floor++){
  const qs=core.floorQuestions(bank,floor,rng,coverage);
  assert(qs.every(q=>levelOne.includes(q.entryId)));
  for(const q of qs){firstChapter.add(q.entryId);coverage=learn.applyAttempt(coverage,{entryId:q.entryId,type:q.type,correct:true,at});firstChapterQuestions++}
 }
 assert.equal(firstChapterQuestions,55);
 assert.equal(firstChapter.size,levelOne.length,'first chapter covers all 44 starter words before repeat');
 for(let n=1;n<=36;n++){
  let rehearsal=learn.emptyLearning();const encountered=new Set();
  for(let attempt=0;attempt<2;attempt++){
   const qs=core.worldQuestions(bank,n,rng,rehearsal);assert.equal(qs.length,5);
   for(const q of qs){encountered.add(q.entryId);rehearsal=learn.applyAttempt(rehearsal,{entryId:q.entryId,type:q.type,correct:true,at})}
  }
  assert.deepEqual(encountered,new Set(core.worldStage(n).entryIds),'two passes cover stage '+n);
 }
 let minLevel=1;
 for(let n=1;n<=100;n+=10){const spec=core.floorSpec(n),min=Math.min(...spec.zone.levels);assert(min>=minLevel,'chapter must not drop difficulty');minLevel=min}
 assert.deepEqual(core.floorSpec(100).zone.levels,[4]);
 console.log('Coverage: 55 starter questions cover 44 words; 36 stages cover every assigned word within two passes; chapter level minima monotonic.');
 console.log('Profile: 15 derived medals, previous saves and all category totals validated.');
 console.log('Endless: 101–150F, adaptive review, access gates, bounded history and first-clear rewards; wardrobe: fixed prices, ownership, replay and legacy saves validated.');
 console.log('Detective: four case formats, 21 questions per full run, saved attempts and first-clear reward validated.');
 console.log('World: 36 stages, 221 distinct lesson words, 180 questions; unlocks, replay rewards, 4 spirit evolution stages and old saves validated.');
 console.log('Adventure: all 100 floors / 550 questions, progression, first-clear reward, per-answer save, duplicate prevention, review and backup validated.');
}finally{rmSync(temp,{recursive:true,force:true})}
