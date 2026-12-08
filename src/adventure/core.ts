import type {Bank, Question, QuizType} from '../engines/quizEngine';
import {buildQuestion, buildSession, isCorrect, shuffle} from '../engines/quizEngine';
import {applyAttempt, localDay, mastered, dueIds, wrongIds, ENDLESS_MAX_FLOOR} from '../engines/learning';
import type {Learning, AdventureSave, AdventureSession, SpiritId, DetectiveId, FrameId} from '../engines/learning';
import type {Level} from '../types';

export const MAX_FLOOR=100;
export const zones=[
 {name:'はじまりの城',boss:'城の守護騎士',mark:'城',color:'#b89a67',levels:[1],types:['image-word','meaning-word','word-meaning']},
 {name:'精霊の庭園',boss:'庭園の精霊',mark:'花',color:'#b18caa',levels:[1,2],types:['meaning-word','reading','word-meaning']},
 {name:'魔法の書庫',boss:'書庫の賢者',mark:'書',color:'#8f7ab7',levels:[2],types:['fill','order','meaning-word']},
 {name:'古代の遺跡',boss:'遺跡の番人',mark:'石',color:'#b19b76',levels:[2],types:['context','fill','word-meaning']},
 {name:'氷雪の宮殿',boss:'氷の守護鳥',mark:'氷',color:'#81a9c3',levels:[2,3],types:['context','reading','order','meaning-word']},
 {name:'炎の鍛錬場',boss:'炎の獅子',mark:'炎',color:'#d48b6f',levels:[2,3],types:['usage','relation','context','fill']},
 {name:'水晶の迷宮',boss:'水晶の魔導士',mark:'晶',color:'#71b3bb',levels:[3],types:['relation','context','usage','order']},
 {name:'雷鳴の回廊',boss:'雷の巨人',mark:'雷',color:'#a6a0cd',levels:[3],types:['context','fill','reading','order']},
 {name:'天空の城',boss:'天空の騎士',mark:'空',color:'#85a9d0',levels:[4],types:['context','relation','usage','word-meaning']},
 {name:'星界の神殿',boss:'星界の守護竜',mark:'星',color:'#ba9be0',levels:[4],types:['context','fill','order','relation','usage','meaning-word']}
] as {name:string;boss:string;mark:string;color:string;levels:Level[];types:QuizType[]}[];
export function floorSpec(floor:number){
 if(!Number.isSafeInteger(floor)||floor<1||floor>ENDLESS_MAX_FLOOR)throw Error('unknown floor');
 const endless=floor>MAX_FLOOR;
 const zone=endless?{...zones[(Math.floor((floor-101)/10))%zones.length],name:'星巡りの回廊',boss:'星巡りの守護者',mark:'∞',color:'#a6a2de'}:zones[Math.floor((floor-1)/10)];
 const boss=floor%10===0,total=boss?10:5;
 return {floor,zone,boss,total,pass:boss?8:4,endless};
}
export function emptyAdventure():AdventureSave{return {schemaVersion:1,xp:0,crystals:0,floors:{},dailyXp:{},masteryRewards:[],active:null}}
export function adventure(state:Learning):AdventureSave{return state.adventure||emptyAdventure()}
export function highestFloor(save:AdventureSave):number{
 let n=0;while(n<MAX_FLOOR&&save.floors[String(n+1)]?.cleared)n++;return n;
}
export function xpThreshold(level:number){return 100*(level-1)+25*(level-1)*(level-2)}
export function adventurerLevel(xp:number){let n=1;while(n<100&&xp>=xpThreshold(n+1))n++;return n}
export function floorQuestions(bank:Bank,floor:number,rng:()=>number=Math.random,state?:Learning):Question[]{
 const spec=floorSpec(floor);if(spec.endless)throw Error('use endlessQuestions');const pool=shuffle(bank.entries.filter(e=>spec.zone.levels.includes(e.level)),rng);
 const cards=new Map(bank.cards.map(c=>[c.entryId,c]));
 const used=new Set<string>(),out:Question[]=[];
 // Prefer the intended format, then use only genuinely supported formats.
 const preferred=spec.zone.types;
 for(let i=0;i<spec.total;i++){
  const primary=preferred[(i+floor-1)%preferred.length];
  const modes=[...new Set<QuizType>([primary,...preferred,'meaning-word','word-meaning','reading'])];
  let q:Question|null=null;
  // First balance lifetime exposure, then favor the chapter's question format.
  // With no previous state supplied, the old randomized format-first behavior remains.
  const remaining=pool.filter(e=>cards.has(e.id)&&!used.has(e.id));
  const count=(id:string)=>state?.words[id]?.attempts||0;
  const groups=[...new Set(remaining.map(e=>count(e.id)))].sort((a,b)=>a-b);
  for(const exposure of groups){
   const candidates=remaining.filter(e=>count(e.id)===exposure);
   for(const mode of modes){
    for(const e of candidates){q=buildQuestion(bank,e,cards.get(e.id)!,mode,rng);if(q)break}
    if(q)break;
   }
   if(q)break;
  }
  if(!q)throw Error('出題に必要なことばが足りません。');
  used.add(q.entryId);out.push(q);
 }
 return out;
}
export type TrainingKind='wrong'|'due'|'mixed';
export function trainingQuestions(bank:Bank,state:Learning,kind:TrainingKind,rng:()=>number=Math.random){
 const scope=kind==='wrong'?wrongIds(state):kind==='due'?dueIds(state):undefined;
 return buildSession(bank,{category:'all',level:'all',mode:'mixed',count:5},scope,rng);
}
// Only completed sessions can seed this short, targeted review.
export function missedReviewQuestions(bank:Bank,session:AdventureSession,rng:()=>number=Math.random):Question[]{
 if(session.cursor!==session.questions.length||session.answers.length!==session.questions.length)return [];
 const out:Question[]=[],seen=new Set<string>();
 const entries=new Map(bank.entries.map(e=>[e.id,e])),cards=new Map(bank.cards.map(c=>[c.entryId,c]));
 for(const [i,original] of session.questions.entries()){
  if(out.length===5)break;
  if(isCorrect(original,session.answers[i])||seen.has(original.entryId))continue;
  const entry=entries.get(original.entryId),card=cards.get(original.entryId);
  if(!entry||!card)continue;
  const modes:QuizType[]=['word-meaning','meaning-word','reading',original.type];
  for(const mode of [...new Set(modes)].filter(m=>m!==original.type).concat(original.type)){
   const question=buildQuestion(bank,entry,card,mode,rng);
   if(question){out.push(question);seen.add(original.entryId);break}
  }
 }
 return out;
}
export function startSession(state:Learning,session:AdventureSession,limit:number,worldLimit=6,detectiveFull=false,endlessFull=false):Learning{
 const s=adventure(state);
 if(s.active)throw Error('先に進行中の冒険を終えてね。');
 if(session.cursor!==0||session.answers.length!==0||!session.questions.length)throw Error('invalid session');
 if(session.kind==='tower'){
  const spec=floorSpec(session.floor!);
  if(spec.endless||spec.floor>limit||spec.floor>highestFloor(s)+1||session.questions.length!==spec.total)throw Error('まだ挑戦できない階です。');
 }else if(session.kind==='endless'){
  const spec=floorSpec(session.floor!);
  if(!spec.endless||!endlessFull||limit<100||highestFloor(s)!==100||spec.floor!==endlessBest(s)+1||session.stage!==undefined||session.caseId!==undefined||session.questions.length!==spec.total||new Set(session.questions.map(q=>q.entryId)).size!==spec.total)throw Error('無限の塔にはまだ挑戦できません。');
 }else if(session.kind==='detective'){
  const spec=detectiveCase(session.caseId!);
  if(session.floor!==null||session.stage!==undefined||(!detectiveFull&&!spec.free)||session.questions.length!==spec.total||new Set(session.questions.map(q=>q.entryId)).size!==spec.total||session.questions.some(q=>q.type!==spec.type))throw Error('この事件簿にはまだ挑戦できません。');
 }else if(session.kind==='world'){
  const stage=worldStage(session.stage!);
  if(session.floor!==null||stage.number>worldLimit||stage.number>worldCleared(s)+1||session.questions.length!==5||new Set(session.questions.map(q=>q.entryId)).size!==5||session.questions.some(q=>!stage.entryIds.includes(q.entryId)))throw Error('まだ挑戦できないステージです。');
 }else if(session.kind!=='training'||session.stage!==undefined||session.floor!==null||session.questions.length>5)throw Error('invalid training');
 return {...state,adventure:{...s,active:{...session,startXp:s.xp,startCrystals:s.crystals}}};
}
export function score(session:AdventureSession){return session.answers.reduce((n,a,i)=>n+(isCorrect(session.questions[i],a)?1:0),0)}
export function answerSession(state:Learning,id:string,index:number,value:string,at:string):Learning{
 const s=adventure(state),a=s.active;
 if(!a||a.id!==id||a.cursor!==index||a.answers.length!==index||index>=a.questions.length)return state;
 const q=a.questions[index];
 if(!value.trim()||value.length>100||q.mode==='choice'&&!q.options.some(o=>o.id===value))throw Error('invalid answer');
 const correct=isCorrect(q,value),before=state.words[q.entryId],day=localDay(new Date(at));
 let next=applyAttempt(state,{entryId:q.entryId,type:q.type,correct,at});
 let xp=s.xp,crystals=s.crystals,dailyXp={...s.dailyXp},masteryRewards=[...s.masteryRewards],floors={...s.floors},worldStages={...s.worldStages},detectiveCases={...s.detectiveCases},bestEndless=s.endlessBest;
 const claim=q.entryId+':'+q.type;
 if(correct&&dailyXp[claim]!==day){
  xp+=10+(before?.correct?0:20)+(before&&before.due<=day?10:0);
  dailyXp[claim]=day;
 }
 if(correct&&mastered(next.words[q.entryId])&&!masteryRewards.includes(q.entryId)){xp+=100;masteryRewards.push(q.entryId)}
 const active={...a,answers:[...a.answers,value]};
 if(active.answers.length===active.questions.length){
  next={...next,sessions:next.sessions+1};
  if(a.kind==='tower'){
   const spec=floorSpec(a.floor!),key=String(a.floor),old=floors[key],points=score(active),cleared=points>=spec.pass;
   if(cleared&&!old?.cleared){xp+=spec.boss?150:50;crystals+=spec.boss?50:20}
   floors[key]={best:Math.max(old?.best||0,points),attempts:(old?.attempts||0)+1,total:spec.total,cleared:!!old?.cleared||cleared};
  }else if(a.kind==='endless'){
   const spec=floorSpec(a.floor!);
   if(score(active)>=spec.pass&&spec.floor===endlessBest(s)+1){
    bestEndless=spec.floor;xp+=spec.boss?180:70;crystals+=spec.boss?30:10;
   }
  }else if(a.kind==='world'){
   const key=String(a.stage),old=worldStages[key],points=score(active),cleared=points>=4;
   if(cleared&&!old?.cleared){xp+=60;crystals+=15;if(a.stage!%6===0){xp+=300;crystals+=50}}
   worldStages[key]={best:Math.max(old?.best||0,points),attempts:(old?.attempts||0)+1,total:5,cleared:!!old?.cleared||cleared};
  }else if(a.kind==='detective'){
   const spec=detectiveCase(a.caseId!),old=detectiveCases[spec.id],points=score(active),cleared=points>=spec.pass;
   if(cleared&&!old?.cleared){xp+=80;crystals+=20}
   detectiveCases[spec.id]={best:Math.max(old?.best||0,points),attempts:(old?.attempts||0)+1,total:spec.total,cleared:!!old?.cleared||cleared};
  }
 }
 return {...next,adventure:{...s,xp,crystals,dailyXp,masteryRewards,floors,worldStages,detectiveCases,endlessBest:bestEndless,active}};
}
export function advanceSession(state:Learning,id:string,index:number):Learning{
 const s=adventure(state),a=s.active;
 if(!a||a.id!==id||a.cursor!==index||a.answers.length<=index)return state;
 return {...state,adventure:{...s,active:{...a,cursor:index+1}}};
}
export function closeSession(state:Learning,id:string,discard=false):Learning{
 const s=adventure(state),a=s.active;
 if(!a||a.id!==id)return state;
 if(a.cursor<a.questions.length&&!discard)throw Error('まだ冒険の途中です。');
 return {...state,adventure:{...s,active:null}};
}
export function cardRank(state:Learning,id:string):0|1|2|3{
 const p=state.words[id];return !p?.correct?0:mastered(p)?3:p.types.length>=2?2:1;
}

export function sessionReward(save:AdventureSave,session:AdventureSession){
 const xp=session.startXp===undefined?null:Math.max(0,save.xp-session.startXp);
 const crystals=session.startCrystals===undefined?null:Math.max(0,save.crystals-session.startCrystals);
 const level=adventurerLevel(save.xp);
 const gainedLevels=session.startXp===undefined?0:Math.max(0,level-adventurerLevel(session.startXp));
 return {xp,crystals,level,gainedLevels};
}

// Stable curriculum: IDs are assigned once and preserved when vocabulary is extended.
export const worldRegions=[
  {
    "name": "はじまりの草原",
    "theme": "やさしいことば・意味と読み方",
    "mark": "草",
    "color": "#9bbf8b"
  },
  {
    "name": "知恵の森",
    "theme": "ことわざ・暮らしの知恵",
    "mark": "森",
    "color": "#8bb4a6"
  },
  {
    "name": "古代の砂漠",
    "theme": "四字熟語・知恵のことば",
    "mark": "砂",
    "color": "#d9b784"
  },
  {
    "name": "感情の湖",
    "theme": "慣用句・身近な場面",
    "mark": "湖",
    "color": "#88b8cc"
  },
  {
    "name": "氷雪の山脈",
    "theme": "難しいことば・使い方",
    "mark": "雪",
    "color": "#b0c8df"
  },
  {
    "name": "天空の島",
    "theme": "総合・発展",
    "mark": "空",
    "color": "#b7a3da"
  }
];
export const worldStages:{number:number;region:number;entryIds:string[]}[]=[
  {
    "number": 1,
    "region": 0,
    "entryIds": [
      "proverb-0001",
      "proverb-0005",
      "proverb-0006",
      "proverb-0007",
      "proverb-0008",
      "proverb-0031"
    ]
  },
  {
    "number": 2,
    "region": 0,
    "entryIds": [
      "proverb-0036",
      "proverb-0041",
      "proverb-0046",
      "proverb-0051",
      "proverb-0056",
      "proverb-0061"
    ]
  },
  {
    "number": 3,
    "region": 0,
    "entryIds": [
      "proverb-0071",
      "proverb-0076",
      "idiom-0001",
      "idiom-0005",
      "idiom-0006",
      "idiom-0007"
    ]
  },
  {
    "number": 4,
    "region": 0,
    "entryIds": [
      "idiom-0008",
      "idiom-0021",
      "idiom-0026",
      "idiom-0031",
      "idiom-0036",
      "idiom-0041"
    ]
  },
  {
    "number": 5,
    "region": 0,
    "entryIds": [
      "idiom-0046",
      "idiom-0051",
      "idiom-0056",
      "idiom-0061",
      "idiom-0066",
      "yoji-0001"
    ]
  },
  {
    "number": 6,
    "region": 0,
    "entryIds": [
      "yoji-0005",
      "yoji-0006",
      "yoji-0007",
      "yoji-0008",
      "yoji-0021",
      "yoji-0026"
    ]
  },
  {
    "number": 7,
    "region": 1,
    "entryIds": [
      "proverb-0002",
      "proverb-0009",
      "proverb-0010",
      "proverb-0011",
      "proverb-0012",
      "proverb-0013"
    ]
  },
  {
    "number": 8,
    "region": 1,
    "entryIds": [
      "proverb-0014",
      "proverb-0015",
      "proverb-0016",
      "proverb-0017",
      "proverb-0032",
      "proverb-0035"
    ]
  },
  {
    "number": 9,
    "region": 1,
    "entryIds": [
      "proverb-0037",
      "proverb-0040",
      "proverb-0042",
      "proverb-0045",
      "proverb-0047",
      "proverb-0050"
    ]
  },
  {
    "number": 10,
    "region": 1,
    "entryIds": [
      "proverb-0052",
      "proverb-0055",
      "proverb-0057",
      "proverb-0060",
      "proverb-0062",
      "proverb-0065"
    ]
  },
  {
    "number": 11,
    "region": 1,
    "entryIds": [
      "proverb-0067",
      "proverb-0070",
      "proverb-0072",
      "proverb-0075",
      "proverb-0077",
      "proverb-0080"
    ]
  },
  {
    "number": 12,
    "region": 1,
    "entryIds": [
      "proverb-0003",
      "proverb-0018",
      "proverb-0019",
      "proverb-0020",
      "proverb-0021",
      "proverb-0022",
      "proverb-0023"
    ]
  },
  {
    "number": 13,
    "region": 2,
    "entryIds": [
      "yoji-0031",
      "yoji-0036",
      "yoji-0041",
      "yoji-0046",
      "yoji-0051",
      "yoji-0056"
    ]
  },
  {
    "number": 14,
    "region": 2,
    "entryIds": [
      "yoji-0061",
      "yoji-0066",
      "yoji-0002",
      "yoji-0009",
      "yoji-0010",
      "yoji-0011"
    ]
  },
  {
    "number": 15,
    "region": 2,
    "entryIds": [
      "yoji-0012",
      "yoji-0022",
      "yoji-0025",
      "yoji-0027",
      "yoji-0030",
      "yoji-0032"
    ]
  },
  {
    "number": 16,
    "region": 2,
    "entryIds": [
      "yoji-0035",
      "yoji-0037",
      "yoji-0040",
      "yoji-0042",
      "yoji-0045",
      "yoji-0047"
    ]
  },
  {
    "number": 17,
    "region": 2,
    "entryIds": [
      "yoji-0050",
      "yoji-0052",
      "yoji-0055",
      "yoji-0057",
      "yoji-0060",
      "yoji-0062"
    ]
  },
  {
    "number": 18,
    "region": 2,
    "entryIds": [
      "yoji-0065",
      "yoji-0067",
      "yoji-0070",
      "yoji-0003",
      "yoji-0013",
      "yoji-0014",
      "yoji-0015"
    ]
  },
  {
    "number": 19,
    "region": 3,
    "entryIds": [
      "idiom-0002",
      "idiom-0009",
      "idiom-0010",
      "idiom-0011",
      "idiom-0012",
      "idiom-0022"
    ]
  },
  {
    "number": 20,
    "region": 3,
    "entryIds": [
      "idiom-0025",
      "idiom-0027",
      "idiom-0030",
      "idiom-0032",
      "idiom-0035",
      "idiom-0037"
    ]
  },
  {
    "number": 21,
    "region": 3,
    "entryIds": [
      "idiom-0040",
      "idiom-0042",
      "idiom-0045",
      "idiom-0047",
      "idiom-0050",
      "idiom-0052"
    ]
  },
  {
    "number": 22,
    "region": 3,
    "entryIds": [
      "idiom-0055",
      "idiom-0057",
      "idiom-0060",
      "idiom-0062",
      "idiom-0065",
      "idiom-0067"
    ]
  },
  {
    "number": 23,
    "region": 3,
    "entryIds": [
      "idiom-0070",
      "idiom-0003",
      "idiom-0013",
      "idiom-0014",
      "idiom-0015",
      "idiom-0016"
    ]
  },
  {
    "number": 24,
    "region": 3,
    "entryIds": [
      "idiom-0023",
      "idiom-0028",
      "idiom-0033",
      "idiom-0038",
      "idiom-0043",
      "idiom-0048",
      "idiom-0053"
    ]
  },
  {
    "number": 25,
    "region": 4,
    "entryIds": [
      "idiom-0058",
      "idiom-0063",
      "idiom-0068",
      "proverb-0024",
      "proverb-0025",
      "proverb-0033"
    ]
  },
  {
    "number": 26,
    "region": 4,
    "entryIds": [
      "proverb-0038",
      "proverb-0043",
      "proverb-0048",
      "proverb-0053",
      "proverb-0058",
      "proverb-0063"
    ]
  },
  {
    "number": 27,
    "region": 4,
    "entryIds": [
      "proverb-0068",
      "proverb-0073",
      "proverb-0078",
      "proverb-0081",
      "yoji-0016",
      "yoji-0023"
    ]
  },
  {
    "number": 28,
    "region": 4,
    "entryIds": [
      "yoji-0028",
      "yoji-0033",
      "yoji-0038",
      "yoji-0043",
      "yoji-0048",
      "yoji-0053"
    ]
  },
  {
    "number": 29,
    "region": 4,
    "entryIds": [
      "yoji-0058",
      "yoji-0063",
      "yoji-0068",
      "idiom-0004",
      "idiom-0017",
      "idiom-0018"
    ]
  },
  {
    "number": 30,
    "region": 4,
    "entryIds": [
      "idiom-0019",
      "idiom-0020",
      "idiom-0024",
      "idiom-0029",
      "idiom-0034",
      "idiom-0039",
      "idiom-0044"
    ]
  },
  {
    "number": 31,
    "region": 5,
    "entryIds": [
      "idiom-0049",
      "idiom-0054",
      "idiom-0059",
      "idiom-0064",
      "idiom-0069",
      "proverb-0004"
    ]
  },
  {
    "number": 32,
    "region": 5,
    "entryIds": [
      "proverb-0026",
      "proverb-0027",
      "proverb-0028",
      "proverb-0029",
      "proverb-0030",
      "proverb-0034"
    ]
  },
  {
    "number": 33,
    "region": 5,
    "entryIds": [
      "proverb-0039",
      "proverb-0044",
      "proverb-0049",
      "proverb-0054",
      "proverb-0059",
      "proverb-0064"
    ]
  },
  {
    "number": 34,
    "region": 5,
    "entryIds": [
      "proverb-0066",
      "proverb-0069",
      "proverb-0074",
      "proverb-0079",
      "yoji-0004",
      "yoji-0017"
    ]
  },
  {
    "number": 35,
    "region": 5,
    "entryIds": [
      "yoji-0018",
      "yoji-0019",
      "yoji-0020",
      "yoji-0024",
      "yoji-0029",
      "yoji-0034"
    ]
  },
  {
    "number": 36,
    "region": 5,
    "entryIds": [
      "yoji-0039",
      "yoji-0044",
      "yoji-0049",
      "yoji-0054",
      "yoji-0059",
      "yoji-0064",
      "yoji-0069"
    ]
  }
];

export function worldStage(number:number){
 const stage=worldStages[number-1];if(!Number.isInteger(number)||!stage||stage.number!==number)throw Error('unknown stage');return stage;
}
export function worldCleared(save:AdventureSave){let n=0;while(n<worldStages.length&&save.worldStages?.[String(n+1)]?.cleared)n++;return n}
export function worldQuestions(bank:Bank,number:number,rng:()=>number=Math.random,state?:Learning){
 const stage=worldStage(number);
 const count=(id:string)=>state?.words[id]?.attempts||0;
 const questions:Question[]=[];
 for(const exposure of [...new Set(stage.entryIds.map(count))].sort((a,b)=>a-b)){
  if(questions.length===5)break;
  questions.push(...buildSession(bank,{category:'all',level:'all',mode:'mixed',count:5-questions.length},stage.entryIds.filter(id=>count(id)===exposure),rng));
 }
 if(questions.length!==5)throw Error('このステージの出題に必要なことばが足りません。');
 return questions;
}
type SpiritRule={id:SpiritId;name:string;mark:string;description:string;minimum:number;category?:'proverb'|'yoji'|'idiom';reviewOnly?:boolean;advanced?:boolean};
export const spirits:SpiritRule[]=[
 {id:'light',name:'光の竜',mark:'🐉',description:'すべてのことばで育つ冒険の仲間',minimum:0},
 {id:'flame',name:'炎の竜',mark:'🔥',description:'ことわざの力で育つ',minimum:10,category:'proverb'},
 {id:'water',name:'水の精霊',mark:'💧',description:'慣用句の力で育つ',minimum:10,category:'idiom'},
 {id:'thunder',name:'雷の獣',mark:'⚡',description:'四字熟語の力で育つ',minimum:10,category:'yoji'},
 {id:'forest',name:'森の妖精',mark:'🌿',description:'別の日にも復習する力で育つ',minimum:5,reviewOnly:true},
 {id:'ice',name:'氷の鳥',mark:'❄',description:'難しいことばに挑む力で育つ',minimum:10,advanced:true}
];
export const spiritStages=['たまご','幼体','成長体','最終進化'] as const;
export function spiritProgress(state:Learning,bank:Bank,id:SpiritId,full=false){
 const rule=spirits.find(s=>s.id===id);if(!rule)throw Error('unknown spirit');
 const words=bank.entries.filter(e=>(!rule.category||rule.category===e.category)&&(!rule.advanced||e.level>=3));
 const known=words.filter(e=>!!state.words[e.id]?.correct&&(!rule.reviewOnly||state.words[e.id].days.length>=2));
 const reviewed=known.filter(e=>state.words[e.id].days.length>=2).length;
 const diverse=known.filter(e=>state.words[e.id].days.length>=2&&state.words[e.id].types.length>=2).length;
 const count=known.length, unlocked=id==='light'||full&&count>=rule.minimum;
 const stage=count>=25&&diverse>=8?3:count>=12&&reviewed>=3?2:count>=5?1:0;
 const next=stage===0?{words:5,reviewed:0,diverse:0}:stage===1?{words:12,reviewed:3,diverse:0}:stage===2?{words:25,reviewed:3,diverse:8}:null;
 return {rule,count,reviewed,diverse,unlocked,stage,next};
}
export function equippedSpirit(state:Learning,bank:Bank,full=false){
 const id=adventure(state).spiritId||'light';const p=spiritProgress(state,bank,id,full);return p.unlocked?p:spiritProgress(state,bank,'light',full);
}
export function equipSpirit(state:Learning,bank:Bank,id:SpiritId,full=false):Learning{
 if(!spiritProgress(state,bank,id,full).unlocked)throw Error('まだ仲間になっていない精霊です。');
 return {...state,adventure:{...adventure(state),spiritId:id}};
}

export type ComicClue={entryId:string;panels:string[][];options:string[]};
export const detectiveCasesList:{id:DetectiveId;name:string;detail:string;mark:string;type:QuizType;total:number;pass:number;free:boolean}[]=[
 {id:'comic',name:'4コマ事件簿',detail:'水彩の物語を読み、かくれたことばを見つけよう',mark:'絵',type:'context',total:6,pass:5,free:true},
 {id:'scene',name:'会話の謎',detail:'場面や会話にぴったりの表現を選ぶ',mark:'話',type:'context',total:5,pass:4,free:false},
 {id:'usage',name:'にせものを探せ',detail:'ことばの正しい使い方を見抜く',mark:'真',type:'usage',total:5,pass:4,free:false},
 {id:'fill',name:'意味の暗号',detail:'空欄に入ることばを見つける',mark:'鍵',type:'fill',total:5,pass:4,free:false}
];
export function detectiveCase(id:DetectiveId){const c=detectiveCasesList.find(c=>c.id===id);if(!c)throw Error('unknown case');return c}
export function detectiveQuestions(bank:Bank,comics:ComicClue[],id:DetectiveId,rng:()=>number=Math.random):Question[]{
 const spec=detectiveCase(id);
 if(id==='comic'){
  const byId=new Map(bank.entries.map(e=>[e.id,e]));
  const qs=shuffle(comics,rng).slice(0,spec.total).map(c=>{
   const e=byId.get(c.entryId);
   if(!e||c.panels.length!==4||c.options.length!==4||new Set(c.options).size!==4||!c.options.includes(e.id)||c.options.some(id=>!byId.has(id)))throw Error('事件簿の教材が見つかりません。');
   return {id:'detective-comic:'+e.id,entryId:e.id,type:'context' as const,mode:'choice' as const,prompt:'この物語に合うことばは？',display:'',options:shuffle(c.options.map(id=>({id,label:byId.get(id)!.word})),rng),answer:e.id,answerText:e.word,explanation:e.meaning};
  });
  if(qs.length!==spec.total)throw Error('事件簿の問題が足りません。');
  return qs;
 }
 const qs=buildSession(bank,{category:'all',level:'all',mode:spec.type,count:spec.total},undefined,rng);
 if(qs.length!==spec.total)throw Error('事件簿の問題が足りません。');
 return qs;
}

// Post-game challenge: only the highest cleared floor is stored, so the save does not
// grow with the number of floors. A new session takes a snapshot of actual questions.
export function endlessBest(save:AdventureSave){return save.endlessBest??100}
export function endlessQuestions(bank:Bank,state:Learning,floor:number,rng:()=>number=Math.random,today=localDay(new Date())):Question[]{
 const spec=floorSpec(floor);if(!spec.endless)throw Error('not an endless floor');
 const wrong=new Set(wrongIds(state)),due=new Set(dueIds(state,today));
 const selected:Question[]=[],used=new Set<string>();
 const take=(ids:string[],count:number)=>{
  if(count<=0||!ids.length)return;
  const qs=buildSession(bank,{category:'all',level:'all',mode:'mixed',count},ids.filter(id=>!used.has(id)),rng);
  for(const q of qs){selected.push(q);used.add(q.entryId)}
 };
 // Reserve up to 60% for difficult-to-remember words. Wrong answers take precedence.
 const reviewCount=Math.ceil(spec.total*.6);
 take(bank.entries.filter(e=>wrong.has(e.id)).map(e=>e.id),reviewCount);
 take(bank.entries.filter(e=>due.has(e.id)).map(e=>e.id),reviewCount-selected.length);
 take(bank.entries.filter(e=>e.level>=3).map(e=>e.id),spec.total-selected.length);
 take(bank.entries.map(e=>e.id),spec.total-selected.length);
 if(selected.length!==spec.total)throw Error('無限の塔の問題が足りません。');
 return shuffle(selected,rng);
}

export const frames:{id:FrameId;name:string;price:number;description:string;mark:string}[]=[
 {id:'classic',name:'旅人の額縁',price:0,description:'最初から使える額縁',mark:'◇'},
 {id:'copper',name:'青銅の紋章',price:20,description:'冒険のはじまりを記念して',mark:'✦'},
 {id:'azure',name:'蒼空の額縁',price:60,description:'澄みわたる空の青',mark:'◆'},
 {id:'amethyst',name:'紫晶の額縁',price:100,description:'魔法の書庫の紫',mark:'✧'},
 {id:'emerald',name:'翠緑の額縁',price:150,description:'精霊の森の輝き',mark:'❖'},
 {id:'starlight',name:'星界の額縁',price:250,description:'金色の星をまとった額縁',mark:'★'}
];
export function frameOwned(save:AdventureSave,id:FrameId){return id==='classic'||!!save.ownedFrames?.includes(id)}
export function currentFrame(save:AdventureSave){return frames.find(f=>f.id===(save.equippedFrame||'classic')&&frameOwned(save,f.id))||frames[0]}
export function unlockFrame(state:Learning,id:FrameId):Learning{
 const save=adventure(state),frame=frames.find(f=>f.id===id);
 if(!frame)throw Error('装飾が見つかりません。');
 if(frameOwned(save,id))return state;
 // Do not spend during a challenge: its reward baseline must stay intact.
 if(save.active)throw Error('冒険を終えてから装飾を解放してね。');
 if(save.crystals<frame.price)throw Error('結晶が足りません。');
 return {...state,adventure:{...save,crystals:save.crystals-frame.price,ownedFrames:[...(save.ownedFrames||[]),id],equippedFrame:id}};
}
export function equipFrame(state:Learning,id:FrameId):Learning{
 const save=adventure(state);
 if(!frames.some(f=>f.id===id)||!frameOwned(save,id))throw Error('まだ解放されていない額縁です。');
 if(save.equippedFrame===id)return state;
 return {...state,adventure:{...save,equippedFrame:id}};
}
export function adventurerTitle(save:AdventureSave){
 const n=highestFloor(save),endless=endlessBest(save);
 return endless>100?'星巡りの達人':n===100?'ことばの達人':n>=80?'天空の英雄':n>=60?'ことばの賢者':n>=40?'黄金の騎士':n>=20?'白銀の騎士':n>=10?'青銅の騎士':n>=5?'ことばの旅人':'見習い冒険者';
}

// Presentation-only: never grants rewards or changes mastery.
export function pendingEvolution(state:Learning,bank:Bank,full=false){
 const companion=equippedSpirit(state,bank,full),id=companion.rule.id;
 const previous=adventure(state).celebratedSpirits?.[id]??0;
 return companion.stage>previous?{id,name:companion.rule.name,mark:companion.rule.mark,from:previous,to:companion.stage}:null;
}
export function acknowledgeEvolution(state:Learning,bank:Bank,id:SpiritId,stage:number,full=false):Learning{
 const p=spiritProgress(state,bank,id,full),s=adventure(state);
 if(!p.unlocked||!Number.isInteger(stage)||stage<1||stage>p.stage)throw Error('まだ到達していない進化段階です。');
 if((s.celebratedSpirits?.[id]??0)>=stage)return state;
 return {...state,adventure:{...s,celebratedSpirits:{...s.celebratedSpirits,[id]:stage}}};
}
export function towerVictory(save:AdventureSave,session:AdventureSession){
 if((session.kind!=='tower'&&session.kind!=='endless')||session.floor===null||session.cursor!==session.questions.length||session.answers.length!==session.questions.length)return null;
 const spec=floorSpec(session.floor);if(!spec.boss||score(session)<spec.pass)return null;
 const crystals=sessionReward(save,session).crystals;
 return {floor:spec.floor,boss:spec.zone.boss,final:spec.floor===100,endless:spec.endless,firstClear:crystals===null?null:crystals>0};
}

// All achievements are derived from the existing save, never a new reward currency.
// Count lifetime discovery and successful multi-day practice, not transient streaks.
export function adventureProfile(state:Learning,bank:Bank,full=false){
 const save=adventure(state),known=bank.entries.filter(e=>!!state.words[e.id]?.correct);
 const reviewed=known.filter(e=>state.words[e.id].days.length>=2).length;
 const masteredCount=known.filter(e=>mastered(state.words[e.id])).length;
 const highest=highestFloor(save),world=worldCleared(save),endless=highest===100?endlessBest(save):0;
 const cases=detectiveCasesList.filter(c=>save.detectiveCases?.[c.id]?.cleared).length;
 const companion=equippedSpirit(state,bank,full);
 const evolved=spirits.filter(s=>{const p=spiritProgress(state,bank,s.id,full);return p.unlocked&&p.stage===3}).length;
 const categories=(['proverb','yoji','idiom'] as const).map(id=>({id,total:bank.entries.filter(e=>e.category===id).length,known:known.filter(e=>e.category===id).length}));
 const medals=[
  {id:'first-word',name:'最初のことば',mark:'✦',value:known.length,target:1,unit:'語'},
  {id:'word-25',name:'ことばの旅人',mark:'書',value:known.length,target:25,unit:'語'},
  {id:'word-100',name:'知恵の収集家',mark:'冊',value:known.length,target:100,unit:'語'},
  {id:'all-words',name:'図書館の達人',mark:'冠',value:known.length,target:bank.entries.length,unit:'語'},
  {id:'review-5',name:'復習の名人',mark:'日',value:reviewed,target:5,unit:'語'},
  {id:'review-25',name:'記憶の賢者',mark:'知',value:reviewed,target:25,unit:'語'},
  {id:'tower-10',name:'城の守護者',mark:'城',value:highest,target:10,unit:'階'},
  {id:'tower-50',name:'塔の探求者',mark:'氷',value:highest,target:50,unit:'階'},
  {id:'tower-100',name:'星界の英雄',mark:'星',value:highest,target:100,unit:'階'},
  {id:'world-6',name:'草原の冒険者',mark:'草',value:world,target:6,unit:'面'},
  {id:'world-36',name:'世界の探検家',mark:'地',value:world,target:36,unit:'面'},
  {id:'detective',name:'ことば探偵',mark:'謎',value:save.detectiveCases?.comic?.cleared?1:0,target:1,unit:'事件簿'},
  {id:'spirit-final',name:'精霊の親友',mark:'竜',value:evolved,target:1,unit:'体'},
  {id:'frame',name:'装飾の職人',mark:'飾',value:save.ownedFrames?.length||0,target:1,unit:'個'},
  {id:'endless-110',name:'星巡りの勇者',mark:'∞',value:endless,target:110,unit:'階'}
 ].map(m=>({...m,earned:m.value>=m.target}));
 return {known:known.length,mastered:masteredCount,reviewed,highest,world,endless,cases,companion,categories,medals,earned:medals.filter(m=>m.earned).length,sessions:state.sessions};
}
