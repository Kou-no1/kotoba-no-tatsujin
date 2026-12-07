import type {Category,Entry,Level} from '../types';

export const quizTypes=['image-word','word-image','meaning-word','word-meaning','fill','reading','order','context','usage','writing','relation'] as const;
export type QuizType=typeof quizTypes[number];
export type QuizMode=QuizType|'mixed';
export type PracticeCard={
  entryId:string;
  context:string;
  blank:string;
  wrongFill:string[];
  distractors:string[];
  image:boolean;
  imageReview?:{sha:string;hint:string;distractors:string[]};
  usage?:{wrong:string;explanation:string;correct?:string};
};
export type QuizSettings={
  category:Category|'all';
  level:Level|'all';
  mode:QuizMode;
  count:number;
};
export type Picture={path:string;alt:string};
export type Choice={id:string;label:string;picture?:Picture};
export type Tile={id:string;char:string};
export type Question={
  id:string;
  entryId:string;
  type:QuizType;
  mode:'choice'|'input'|'order';
  prompt:string;
  display:string;
  options:Choice[];
  answer:string;
  answerText:string;
  picture?:Picture;
  tiles?:Tile[];
  explanation:string;
};
export type Bank={entries:Entry[];cards:PracticeCard[]};
export const quizLabels:Record<QuizMode,string>={
  mixed:'いろいろな問題','image-word':'絵から言葉を選ぶ','word-image':'言葉から絵を選ぶ',
  'meaning-word':'意味から言葉を選ぶ','word-meaning':'言葉の意味を選ぶ',fill:'穴埋め',
  reading:'読み方',order:'四字熟語の並べ替え',context:'場面から選ぶ',usage:'正しい使い方',
  writing:'四字熟語の漢字入力',relation:'似た意味の言葉'
};
export const quizDescriptions:Record<QuizMode,string>={
  mixed:'出題できる形式を組み合わせる','image-word':'絵を見て答える。意味のヒントが付くこともある','word-image':'4枚の絵から選ぶ',
  'meaning-word':'説明に合う言葉を探す','word-meaning':'言葉の正しい意味を選ぶ',fill:'□に入る言葉を選ぶ',
  reading:'図鑑に載っている読みを選ぶ',order:'4つの漢字を正しい順に並べる',
  context:'文章で示された場面に合う言葉を選ぶ',usage:'正しい用例・説明と誤った説明を見分ける',
  writing:'□に入る漢字をキーボードで入力する',relation:'意味や考え方の近い言葉を探す'
};
export function shuffle<T>(values:readonly T[],rng:()=>number=Math.random):T[]{
  const a=[...values];
  for(let i=a.length-1;i>0;i--){const j=Math.min(i,Math.max(0,Math.floor(rng()*(i+1))));[a[i],a[j]]=[a[j],a[i]]}
  return a;
}
export function normalizeAnswer(value:string):string{
  return value.normalize('NFKC').replace(/\s+/g,'').trim();
}
function getPicture(e:Entry):Picture|undefined{
  const path=e.images[e.imageKind];
  return path?{path,alt:e.imageAlt}:undefined;
}
// Conservative exclusions: not a claim that all expressions in a group are synonyms.
// Similar lessons or overlapping usage can make two choices defensible for a learner.
const confusionGroups=[
 ['proverb-0005','proverb-0006','proverb-0078'],
 ['idiom-0006','idiom-0013','idiom-0049','idiom-0050'],
 ['proverb-0002','proverb-0036','proverb-0068'],
 ['proverb-0012','proverb-0036'],
 ['proverb-0024','proverb-0025'],
 ['yoji-0022','yoji-0040','yoji-0062'],
 ['yoji-0028','yoji-0029'],
 ['yoji-0005','yoji-0027','yoji-0055'],
 ['yoji-0006','yoji-0035','yoji-0052','yoji-0066'],
 ['yoji-0012','yoji-0038'],
 ['yoji-0020','yoji-0044','yoji-0064'],
 ['yoji-0002','yoji-0013','yoji-0018'],
 ['yoji-0026','yoji-0031'],
 ['idiom-0001','idiom-0005'],
 ['idiom-0002','idiom-0039'],
 ['idiom-0007','idiom-0030'],
 ['idiom-0010','idiom-0028'],
 ['idiom-0029','idiom-0042'],
 ['idiom-0031','idiom-0069'],
 ['idiom-0004','idiom-0046'],
 ['idiom-0038','idiom-0058'],
 ['idiom-0054','idiom-0059'],
 ['idiom-0039','idiom-0069'],
 ['idiom-0055','idiom-0070']
] as const;
export function confusable(a:Entry,b:Entry):boolean{
 return a.id===b.id||normalizeAnswer(a.word)===normalizeAnswer(b.word)||normalizeAnswer(a.meaning)===normalizeAnswer(b.meaning)||
 a.synonyms.includes(b.word)||b.synonyms.includes(a.word)||a.synonyms.some(s=>b.synonyms.includes(s))||
 confusionGroups.some(g=>g.some(id=>id===a.id)&&g.some(id=>id===b.id));
}
function distractorEntries(bank:Bank,entry:Entry,card:PracticeCard):Entry[]{
  const byId=new Map(bank.entries.map(e=>[e.id,e]));
  return [...new Set(card.distractors)].flatMap(id=>{
    const e=byId.get(id);
    return e&&e.category===entry.category&&!confusable(entry,e)?[e]:[];
  });
}
// Newly reviewed images use only explicitly inspected, visually distinct peers.
// Older image cards retain their existing behavior until individually reviewed.
function imageDistractorEntries(bank:Bank,entry:Entry,card:PracticeCard):Entry[]{
 if(!card.imageReview)return distractorEntries(bank,entry,card);
 const reviewed=new Set(bank.cards.filter(c=>c.image&&c.imageReview).map(c=>c.entryId));
 const byId=new Map(bank.entries.map(e=>[e.id,e]));
 return [...new Set(card.imageReview.distractors)].flatMap(id=>{
  const e=byId.get(id);
  return e&&reviewed.has(id)&&e.category===entry.category&&!confusable(entry,e)&&getPicture(e)?[e]:[];
 });
}
function similarEntries(bank:Bank,entry:Entry):Entry[]{
  return bank.entries.filter(e=>e.id!==entry.id&&entry.synonyms.includes(e.word));
}
function relationOthers(bank:Bank,entry:Entry,card:PracticeCard,similar:Entry):Entry[]{
 return distractorEntries(bank,entry,card).filter(e=>!confusable(similar,e));
}
function validRelationAnswers(bank:Bank,entry:Entry,card:PracticeCard):Entry[]{
 return similarEntries(bank,entry).filter(s=>new Set(relationOthers(bank,entry,card,s).map(e=>e.word)).size>=3);
}
function blankedWord(entry:Entry,card:PracticeCard):string{
  if(!card.blank)return '';
  const i=entry.word.indexOf(card.blank);
  return i<0?'':entry.word.slice(0,i)+'□'.repeat(Array.from(card.blank).length)+entry.word.slice(i+card.blank.length);
}
function availableTypes(bank:Bank,entry:Entry,card:PracticeCard):QuizType[]{
  const others=distractorEntries(bank,entry,card);
  const enough=new Set(others.map(e=>e.word)).size>=3;
  const distinct=(key:(e:Entry)=>string|undefined)=>new Set(others.map(key).filter(v=>v&&v!==key(entry))).size>=3;
  const types:QuizType[]=[];
  if(card.image&&getPicture(entry)){
    const peers=imageDistractorEntries(bank,entry,card);
    if(new Set(peers.map(e=>e.word)).size>=3)types.push('image-word');
    if(new Set(peers.map(e=>getPicture(e)?.path).filter(p=>p&&p!==getPicture(entry)?.path)).size>=3)types.push('word-image');
  }
  if(enough){
    types.push('meaning-word');if(distinct(e=>e.meaning))types.push('word-meaning');
    if(new Set(others.map(e=>e.reading).filter(r=>r!==entry.reading)).size>=3)types.push('reading');
    if(card.context&&!card.context.includes(entry.word))types.push('context');
    if(validRelationAnswers(bank,entry,card).length>0)types.push('relation');
  }
  if(blankedWord(entry,card)&&card.wrongFill.length===3&&new Set([card.blank,...card.wrongFill]).size===4)types.push('fill');
  if(entry.category==='yoji'&&Array.from(entry.word).length===4&&new Set(entry.word).size>1)types.push('order');
  if(entry.category==='yoji'&&blankedWord(entry,card)&&/^\p{Script=Han}$/u.test(card.blank))types.push('writing');
  if(card.usage?.wrong&&card.usage.explanation)types.push('usage');
  return types;
}
function targets(bank:Bank,settings:QuizSettings,scope?:readonly string[]){
  const byId=new Map(bank.entries.map(e=>[e.id,e]));
  const ids=scope?new Set(scope):null;
  return bank.cards.flatMap(card=>{
    const entry=byId.get(card.entryId);
    if(!entry||(ids&&!ids.has(entry.id))||(settings.category!=='all'&&entry.category!==settings.category)||(settings.level!=='all'&&entry.level!==settings.level))return [];
    const types=availableTypes(bank,entry,card).filter(t=>settings.mode==='mixed'||settings.mode===t);
    return types.length?[{entry,card,types}]:[];
  });
}
export function availableCount(bank:Bank,settings:QuizSettings,scope?:readonly string[]):number{
  return targets(bank,settings,scope).length;
}
function selectOthers(bank:Bank,entry:Entry,card:PracticeCard,rng:()=>number,kind:'word'|'meaning'|'reading'|'picture'='word',imageOnly=false):Entry[]{
  const seen=new Set<string>();
  const key=(e:Entry)=>kind==='picture'?getPicture(e)?.path:kind==='reading'?e.reading:kind==='meaning'?e.meaning:e.word;
  const first=key(entry);
  if(first)seen.add(first);
  return shuffle(imageOnly?imageDistractorEntries(bank,entry,card):distractorEntries(bank,entry,card),rng)
    .sort((a,b)=>Math.abs(a.level-entry.level)-Math.abs(b.level-entry.level))
    .filter(e=>{const v=key(e);if(!v||seen.has(v))return false;seen.add(v);return true})
    .slice(0,3);
}
function wordChoice(e:Entry):Choice{return {id:e.id,label:e.word}}
export function scrambledTiles(word:string,rng:()=>number=Math.random):Tile[]{
  const original=Array.from(word).map((char,i)=>({id:'tile-'+i,char}));
  const mixed=shuffle(original,rng);
  if(mixed.map(x=>x.char).join('')===word){
    const other=mixed.findIndex(t=>t.char!==mixed[0].char);
    if(other>0)[mixed[0],mixed[other]]=[mixed[other],mixed[0]];
  }
  return mixed;
}
export function buildQuestion(bank:Bank,entry:Entry,card:PracticeCard,type:QuizType,rng:()=>number=Math.random):Question|null{
  if(!availableTypes(bank,entry,card).includes(type))return null;
  const q:Question={id:type+':'+entry.id,entryId:entry.id,type,mode:'choice',prompt:'',display:'',
    options:[],answer:entry.id,answerText:entry.word,explanation:entry.meaning};
  const choose=(correct:Choice,others:Choice[])=>{
    if(others.length!==3||new Set([correct.id,...others.map(o=>o.id)]).size!==4)return false;
    q.options=shuffle([correct,...others],rng);q.answer=correct.id;return true;
  };
  switch(type){
    case 'image-word':
      q.prompt=card.imageReview?.hint?'絵とヒントから言葉を選ぼう。':'絵が表している言葉を選ぼう。';q.picture=getPicture(entry);
      q.display=card.imageReview?.hint||'';
      if(!choose(wordChoice(entry),selectOthers(bank,entry,card,rng,'word',true).map(wordChoice)))return null;
      break;
    case 'word-image':{
      q.prompt='この言葉に合う絵を選ぼう。'+(card.imageReview?.hint?' ヒント：'+card.imageReview.hint:'');q.display=entry.word;
      const pic=(e:Entry):Choice=>({id:e.id,label:'',picture:getPicture(e)});
      if(!choose(pic(entry),selectOthers(bank,entry,card,rng,'picture',true).map(pic)))return null;
      break;
    }
    case 'meaning-word':
      q.prompt='この意味に合う言葉を選ぼう。';q.display=entry.meaning;
      if(!choose(wordChoice(entry),selectOthers(bank,entry,card,rng).map(wordChoice)))return null;
      break;
    case 'word-meaning':{
      q.prompt='この言葉の意味を選ぼう。';q.display=entry.word;q.answerText=entry.meaning;
      const meaning=(e:Entry)=>({id:e.id,label:e.meaning});
      if(!choose(meaning(entry),selectOthers(bank,entry,card,rng,'meaning').map(meaning)))return null;
      break;
    }
    case 'reading':{
      q.prompt='図鑑に載っている読み方を選ぼう。';q.display=entry.word;q.answerText=entry.reading;
      const reading=(e:Entry)=>({id:e.id,label:e.reading});
      if(!choose(reading(entry),selectOthers(bank,entry,card,rng,'reading').map(reading)))return null;
      break;
    }
    case 'context':
      q.prompt='この場面に最も合う言葉を選ぼう。';q.display=card.context;
      if(!choose(wordChoice(entry),selectOthers(bank,entry,card,rng).map(wordChoice)))return null;
      break;
    case 'fill':
      q.prompt='次の意味になるように、□に入る言葉を選ぼう。 '+entry.easyMeaning;q.display=blankedWord(entry,card);q.answerText=card.blank;
      q.answer='fill-0';q.options=shuffle([card.blank,...card.wrongFill].map((label,i)=>({id:'fill-'+i,label})),rng);
      break;
    case 'writing':
      q.prompt='次の意味になるように、□に入る漢字を1字入力しよう。 '+entry.easyMeaning;q.display=blankedWord(entry,card);q.mode='input';q.answer=card.blank;q.answerText=card.blank;
      break;
    case 'order':
      q.prompt='4つの漢字を選んで、正しい四字熟語を作ろう。';q.display=entry.meaning;q.mode='order';q.answer=entry.word;q.tiles=scrambledTiles(entry.word,rng);
      break;
    case 'usage':
      if(!card.usage)return null;
      q.prompt='図鑑の意味に合う使い方・説明はどちら？';q.display=entry.word;q.answer='usage-correct';q.answerText=card.usage.correct||entry.example;q.explanation=card.usage.explanation;
      q.options=shuffle([{id:'usage-correct',label:q.answerText},{id:'usage-wrong',label:card.usage.wrong}],rng);
      break;
    case 'relation':{
      const similar=shuffle(validRelationAnswers(bank,entry,card),rng)[0];
      if(!similar)return null;
      q.prompt='意味や考え方が近い言葉を選ぼう。';q.display=entry.word;q.answerText=similar.word;
      q.explanation=entry.word+'：'+entry.meaning+' ／ '+similar.word+'：'+similar.meaning;
      if(!choose(wordChoice(similar),shuffle(relationOthers(bank,entry,card,similar),rng).filter((e,i,a)=>a.findIndex(x=>x.word===e.word)===i).slice(0,3).map(wordChoice)))return null;
      break;
    }
  }
  return q;
}
export function buildSession(bank:Bank,settings:QuizSettings,scope?:readonly string[],rng:()=>number=Math.random):Question[]{
  if(!Number.isInteger(settings.count)||settings.count<1)return [];
  const candidates=shuffle(targets(bank,settings,scope),rng);
  const questions:Question[]=[];
  const used=new Map<QuizType,number>();
  for(const candidate of candidates){
    const modes=shuffle(candidate.types,rng).sort((a,b)=>(used.get(a)||0)-(used.get(b)||0));
    for(const type of modes){const q=buildQuestion(bank,candidate.entry,candidate.card,type,rng);if(q){questions.push(q);used.set(type,(used.get(type)||0)+1);break}}
    if(questions.length>=settings.count)break;
  }
  return questions;
}
export function isCorrect(question:Question,response:string):boolean{
  return question.mode==='choice'?response===question.answer:normalizeAnswer(response)===normalizeAnswer(question.answer);
}
export function responseLabel(question:Question,response:string):string{
  const option=question.options.find(o=>o.id===response);
  return option?(option.picture?option.picture.alt:option.label):response;
}
export function retryQuestions(questions:readonly Question[],rng:()=>number=Math.random):Question[]{
  return shuffle(questions,rng).map(q=>({...q,options:shuffle(q.options,rng),tiles:q.mode==='order'?scrambledTiles(q.answer,rng):undefined}));
}
