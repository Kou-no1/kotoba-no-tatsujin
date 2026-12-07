import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import ts from 'typescript';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const entries=JSON.parse(read('../src/data/entries.json'));
const cards=JSON.parse(read('../src/data/practice.json'));
const compiled=ts.transpileModule(read('../src/engines/quizEngine.ts'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const engine=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
const {quizTypes,availableCount,buildSession,isCorrect,retryQuestions,buildQuestion,confusable}=engine;
const bank={entries,cards};
const index=new Map(entries.map(e=>[e.id,e]));
assert.equal(cards.length,221);
assert.equal(new Set(cards.map(c=>c.entryId)).size,221);
assert.equal(cards.filter(c=>c.image).length,220);
assert.equal(cards.filter(c=>c.imageReview).length,163);
assert.equal(cards.filter(c=>c.entryId.startsWith('idiom-')&&c.image).length,70);
assert.equal(cards.filter(c=>c.entryId.startsWith('idiom-')&&c.imageReview).length,54);
assert.equal(cards.filter(c=>c.entryId.startsWith('yoji-')&&c.image).length,70);
assert.equal(cards.filter(c=>c.entryId.startsWith('yoji-')&&c.imageReview).length,53);
assert.equal(cards.filter(c=>c.usage).length,221);
for(const c of cards){
 const e=index.get(c.entryId);assert(e);
 assert(c.context&&c.blank,'every word needs a scene and blank '+e.id);
 assert(!c.context.includes(e.word),'context contains answer '+e.id);
 const canonical=new Set(entries.map(x=>x.word.normalize('NFKC')));
 for(const wrong of c.wrongFill)assert(!canonical.has(e.word.replace(c.blank,wrong).normalize('NFKC')),'fill yields another registered word '+e.id);
 if(e.category==='yoji')assert(/^\p{Script=Han}$/u.test(c.blank),'single kanji blank '+e.id);
 if(c.blank){assert(e.word.includes(c.blank));assert.equal(c.wrongFill.length,3);assert.equal(new Set([c.blank,...c.wrongFill]).size,4)}else assert.equal(c.wrongFill.length,0);
 assert(c.distractors.length>=3);
 for(const id of c.distractors){const other=index.get(id);assert(other&&id!==c.entryId&&other.category===e.category);assert(!e.synonyms.includes(other.word)&&!other.synonyms.includes(e.word));}
 assert.equal(e.reviewStatus,'draft');
 assert(c.usage&&c.usage.wrong.includes(e.word)&&c.usage.explanation.trim(),'usage missing '+e.id);
 const correctExample=c.usage.correct||e.example;
 assert(correctExample.trim());assert.notEqual(correctExample.normalize('NFKC'),c.usage.wrong.normalize('NFKC'),'duplicate usage '+e.id);
 if(c.usage.correct){const ending='この場面・考え方に「'+e.word+'」を使う。';assert(c.usage.correct.endsWith(ending)&&c.usage.wrong.endsWith(ending),'matched option format '+e.id);assert(c.usage.explanation.includes('正しい例文：'));}
}
// Audit newly approved targets AND all their possible visual distractors.
const reviewed=cards.filter(c=>c.imageReview);
const reviewedIds=new Set(reviewed.map(c=>c.entryId));
assert(!cards.find(c=>c.entryId==='proverb-0058').image,'hold turtle artwork for species review');
for(const c of reviewed){
 const e=index.get(c.entryId),a=c.imageReview;
 assert(c.image&&['proverb','yoji','idiom'].includes(e.category));
 assert(!a.hint.includes(e.word),'hint must not expose answer '+e.id);
 assert.equal(new Set(a.distractors).size,a.distractors.length);
 const bytes=readFileSync(new URL('../public/'+e.images[e.imageKind],import.meta.url));
 assert.equal(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex'),a.sha,'reviewed image changed '+e.id);
 const valid=a.distractors.filter(id=>reviewedIds.has(id)&&!confusable(e,index.get(id)));
 assert(valid.length>=3,'reviewed pool insufficient '+e.id);
 for(const id of a.distractors)assert(reviewedIds.has(id)&&id!==e.id&&index.get(id).category===e.category,'unreviewed or cross-category distractor '+id);
 for(const mode of ['image-word','word-image'])for(const value of [0,.25,.5,.75,.99999]){
  const q=buildQuestion(bank,e,c,mode,()=>value);assert(q,'reviewed question missing '+e.id);
  assert.equal(q.options.length,4);assert.equal(q.answer,e.id);
  assert(q.options.filter(o=>o.id!==e.id).every(o=>valid.includes(o.id)));
  if(mode==='image-word'){assert.equal(q.picture.path,e.images[e.imageKind]);assert.equal(q.display,a.hint)}
  else{assert(q.options.every(o=>o.picture?.path===index.get(o.id).images[index.get(o.id).imageKind]));if(a.hint)assert(q.prompt.includes(a.hint))}
 }
}
console.log('Image quiz: 163 visually reviewed additions (56 proverbs, 53 four-character idioms, 54 idioms), pinned image hashes, curated distractors, both directions and five option shuffles verified.');
let seed=42;
const rng=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
let sessions=0,questions=0;
const counts={};
for(const category of ['all','proverb','yoji','idiom'])for(const level of ['all',1,2,3,4])for(const mode of ['mixed',...quizTypes]){
 const config={category,level,mode,count:300};
 const available=availableCount(bank,config);
 const batch=buildSession(bank,config,undefined,rng);
 assert.equal(batch.length,available,JSON.stringify(config));
 assert.equal(new Set(batch.map(q=>q.entryId)).size,batch.length);
 if(category==='all'&&level==='all')counts[mode]=batch.length;
 for(const q of batch){
  const e=index.get(q.entryId);
  assert(category==='all'||e.category===category);assert(level==='all'||e.level===level);
  assert(mode==='mixed'||mode===q.type);assert(q.prompt&&q.explanation&&q.answerText);
  if(q.type==='usage'){const u=cards.find(c=>c.entryId===e.id).usage;assert.equal(q.options.find(o=>o.id===q.answer).label,u.correct||e.example);assert.equal(q.options.find(o=>o.id!==q.answer).label,u.wrong);assert.equal(q.explanation,u.explanation);}
  if(q.type==='fill'||q.type==='writing')assert(q.prompt.includes(e.easyMeaning),'meaning clue '+e.id);
  assert(isCorrect(q,q.answer));assert(!isCorrect(q,'___wrong___'));
  if(q.mode==='choice'){
   assert.equal(q.options.length,q.type==='usage'?2:4);
   assert.equal(new Set(q.options.map(o=>o.id)).size,q.options.length);
   assert.equal(q.options.filter(o=>isCorrect(q,o.id)).length,1);
   const labels=q.options.map(o=>o.picture?o.picture.path:o.label);
   assert.equal(new Set(labels).size,labels.length);
   assert(q.options.every(o=>o.label||o.picture));
   if(['meaning-word','word-meaning','image-word','word-image','context','reading','relation'].includes(q.type)){
    const answer=index.get(q.answer);assert(answer);
    for(const o of q.options.filter(o=>o.id!==q.answer)){
     const other=index.get(o.id);assert(other);assert(!confusable(e,other),'ambiguous target distractor '+e.id+' '+other.id);
     assert(!confusable(answer,other),'ambiguous answer distractor '+answer.id+' '+other.id);
    }
   }
  }else if(q.mode==='order'){
   assert.equal(q.tiles.length,4);assert.equal(new Set(q.tiles.map(t=>t.id)).size,4);
   assert.notEqual(q.tiles.map(t=>t.char).join(''),q.answer);
   assert.deepEqual(q.tiles.map(t=>t.char).sort(),Array.from(q.answer).sort());
  }else{assert.equal(q.answer.length,1);assert(isCorrect(q,' '+q.answer+' '))}
  questions++;
 }
 assert.equal(retryQuestions(batch,rng).length,batch.length);
 sessions++;
}
assert.equal(counts.mixed,221);assert.equal(counts['image-word'],220);assert.equal(counts['word-image'],220);
assert.equal(counts.order,70);assert.equal(counts.writing,70);assert.equal(counts.usage,221);
assert.equal(counts.context,221);assert.equal(counts.fill,221);assert.equal(counts['meaning-word'],221);assert.equal(counts['word-meaning'],221);assert.equal(counts.reading,221);assert(counts.relation>=7);
const one=buildSession(bank,{category:'all',level:'all',mode:'mixed',count:20},['idiom-0001'],rng);
assert.equal(one.length,1);assert.equal(one[0].entryId,'idiom-0001');
assert.equal(buildSession(bank,{category:'idiom',level:'all',mode:'order',count:10},undefined,rng).length,0);
assert.equal(buildSession(bank,{category:'all',level:'all',mode:'mixed',count:0}).length,0);
for(const c of cards){const e=index.get(c.entryId);for(const type of quizTypes){const q=buildQuestion(bank,e,c,type,()=>.99999);if(q?.mode==='order')assert.notEqual(q.tiles.map(t=>t.char).join(''),q.answer)}}
// Synthetic fixtures verify symmetric and shared-alias exclusions independently.
const a={...entries[0],id:'proverb-9001',word:'語句甲',meaning:'意味甲',synonyms:['共通の表現']};
const b={...entries[1],id:'proverb-9002',word:'語句乙',meaning:'意味乙',synonyms:['共通の表現']};
assert(confusable(a,b)&&confusable(b,a));
assert(confusable({...a,synonyms:[]},{...b,synonyms:[a.word]}));
for(const [a,b] of [['proverb-0005','proverb-0006'],['idiom-0049','idiom-0050']])assert(confusable(index.get(a),index.get(b)));
console.log('Quiz engine: '+sessions+' filter combinations, '+questions+' generated questions; '+JSON.stringify(counts));
