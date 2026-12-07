import type {Question,QuizType} from './quizEngine';
export type Attempt={entryId:string;type:QuizType;correct:boolean;at:string};
export type WordProgress={attempts:number;correct:number;streak:number;last:string;due:string;days:string[];types:QuizType[];lastCorrect:boolean};
export type RankResult={rank:number;score:number;total:number;at:string};
export type FloorResult={best:number;attempts:number;total:number;cleared:boolean};
export type DetectiveId='comic'|'scene'|'usage'|'fill';
export type AdventureSession={id:string;kind:'tower'|'training'|'world'|'detective'|'endless';floor:number|null;stage?:number;caseId?:DetectiveId;questions:Question[];answers:string[];cursor:number;startedAt:string;startXp?:number;startCrystals?:number};
export type SpiritId='light'|'flame'|'water'|'thunder'|'forest'|'ice';
export const ENDLESS_MAX_FLOOR=999999;
export const frameIds=['classic','copper','azure','amethyst','emerald','starlight'] as const;
export type FrameId=typeof frameIds[number];
export type AdventureSave={schemaVersion:1;celebratedSpirits?:Partial<Record<SpiritId,number>>;endlessBest?:number;ownedFrames?:FrameId[];equippedFrame?:FrameId;worldStages?:Record<string,FloorResult>;detectiveCases?:Partial<Record<DetectiveId,FloorResult>>;spiritId?:SpiritId;xp:number;crystals:number;floors:Record<string,FloorResult>;dailyXp:Record<string,string>;masteryRewards:string[];active:AdventureSession|null};
export type Learning={version:1;words:Record<string,WordProgress>;ranks:RankResult[];sessions:number;adventure?:AdventureSave};
export const intervals=[1,3,7,14,30];
export const emptyLearning=():Learning=>({version:1,words:{},ranks:[],sessions:0});
export function localDay(date:Date):string{return date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0')}
export function applyAttempt(state:Learning,attempt:Attempt):Learning{
 const old=state.words[attempt.entryId];
 const day=localDay(new Date(attempt.at));
 const streak=attempt.correct?Math.min((old?.streak||0)+1,intervals.length):0;
 const due=new Date(attempt.at);due.setDate(due.getDate()+intervals[Math.max(0,streak-1)]);
 const progress:WordProgress={
   attempts:(old?.attempts||0)+1,correct:(old?.correct||0)+(attempt.correct?1:0),
   streak,last:attempt.at,due:localDay(due),
   days:[...new Set([...(old?.days||[]),...(attempt.correct?[day]:[])])].slice(-60),
   types:[...new Set([...(old?.types||[]),...(attempt.correct?[attempt.type]:[])])],
   lastCorrect:attempt.correct
 };
 return {...state,words:{...state.words,[attempt.entryId]:progress}};
}
export function mastered(p:WordProgress):boolean{return p.streak>=2&&p.days.length>=2&&p.types.length>=2}
export function dueIds(state:Learning,today=localDay(new Date())):string[]{return Object.entries(state.words).filter(([,p])=>p.due<=today).map(([id])=>id)}
export function wrongIds(state:Learning):string[]{return Object.entries(state.words).filter(([,p])=>!p.lastCorrect).map(([id])=>id)}
export function completeSession(state:Learning,responses:{question:Question;correct:boolean}[],at=new Date().toISOString()):Learning{
 if(!responses.length)return state;
 const next=responses.reduce((s,r)=>applyAttempt(s,{entryId:r.question.entryId,type:r.question.type,correct:r.correct,at}),state);
 return {...next,sessions:state.sessions+1};
}
export function validLearning(value:unknown):value is Learning{
 if(!value||typeof value!=='object')return false;
 const v=value as Learning;
 if(v.version!==1||!v.words||typeof v.words!=='object'||Array.isArray(v.words)||!Array.isArray(v.ranks)||!Number.isSafeInteger(v.sessions)||v.sessions<0)return false;
 if(v.adventure!==undefined&&!validAdventure(v.adventure))return false;
 return Object.entries(v.words).every(([id,p])=>/^(proverb|yoji|idiom)-\d{4}$/.test(id)&&p&&Number.isSafeInteger(p.attempts)&&p.attempts>=0&&Number.isSafeInteger(p.correct)&&p.correct>=0&&p.correct<=p.attempts&&Number.isInteger(p.streak)&&p.streak>=0&&p.streak<=5&&typeof p.last==='string'&&Number.isFinite(Date.parse(p.last))&&typeof p.due==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(p.due)&&Array.isArray(p.days)&&p.days.every(d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d))&&Array.isArray(p.types)&&p.types.every(t=>['image-word','word-image','meaning-word','word-meaning','fill','reading','order','context','usage','writing','relation'].includes(t))&&typeof p.lastCorrect==='boolean')&&v.ranks.every(r=>r&&Number.isInteger(r.rank)&&r.rank>=0&&r.rank<15&&Number.isInteger(r.score)&&r.score>=0&&r.total===10&&r.score<=r.total&&typeof r.at==='string'&&Number.isFinite(Date.parse(r.at)));
}
export const ranks=Array.from({length:15},(_,i)=>({index:i,label:i<12?(12-i)+'級':i===12?'初段':i===13?'二段':'名人',level:i<3?1:i<6?2:i<9?3:i<12?4:'all',pass:9}));
export function nextRank(state:Learning):number{
 let i=0;while(i<ranks.length&&state.ranks.some(r=>r.rank===i&&r.score>=9&&r.total===10))i++;
 return i;
}

// Kept in the common version-1 envelope so old saves and JSON exports remain compatible.
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const natural=(x:unknown,max=Number.MAX_SAFE_INTEGER):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0&&x<=max;
const entryId=(x:unknown):x is string=>typeof x==='string'&&/^(proverb|yoji|idiom)-\d{4}$/.test(x);
const dayString=(x:unknown):x is string=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x);
const dateString=(x:unknown):x is string=>typeof x==='string'&&Number.isFinite(Date.parse(x));
const questionTypes=['image-word','word-image','meaning-word','word-meaning','fill','reading','order','context','usage','writing','relation'];
const str=(x:unknown,max=2000):x is string=>typeof x==='string'&&x.length<=max;
function validPicture(x:unknown):boolean{
 return record(x)&&str(x.path,200)&&/^illustrations\/(?:proverb|yoji|idiom)-\d{4}\.(?:webp|svg)$/.test(x.path)&&str(x.alt);
}
function validQuestion(x:unknown):x is Question{
 if(!record(x)||!entryId(x.entryId)||!str(x.id,100)||!str(x.type,30)||!questionTypes.includes(x.type)||!['choice','input','order'].includes(String(x.mode))||!str(x.prompt)||!str(x.display)||!str(x.answer,100)||!x.answer||!str(x.answerText)||!str(x.explanation))return false;
 if(x.picture!==undefined&&!validPicture(x.picture))return false;
 if(!Array.isArray(x.options)||x.options.length>4||!x.options.every(o=>record(o)&&str(o.id,100)&&str(o.label)&& (o.picture===undefined||validPicture(o.picture))))return false;
 if(x.mode==='choice')return x.options.length>=2&&new Set(x.options.map(o=>o.id)).size===x.options.length&&x.options.some(o=>o.id===x.answer);
 if(x.mode==='order')return Array.isArray(x.tiles)&&x.tiles.length===4&&x.tiles.every(t=>record(t)&&str(t.id,100)&&str(t.char,4))&&new Set(x.tiles.map(t=>t.id)).size===4;
 return true;
}
export function validAdventure(x:unknown):x is AdventureSave{
 if(!record(x)||x.schemaVersion!==1||!natural(x.xp)||!natural(x.crystals)||!record(x.floors)||!record(x.dailyXp)||!Array.isArray(x.masteryRewards))return false;
 if(Object.keys(x.floors).length>100||!Object.entries(x.floors).every(([k,f])=>{
  const n=Number(k),total=n%10===0?10:5;
  return String(n)===k&&Number.isInteger(n)&&n>=1&&n<=100&&record(f)&&f.total===total&&natural(f.best,total)&&natural(f.attempts)&&f.attempts>0&&f.cleared===(f.best>=(total===10?8:4));
 }))return false;
 if(Object.keys(x.dailyXp).length>20000||!Object.entries(x.dailyXp).every(([k,v])=>{const [id,type,...rest]=k.split(':');return !rest.length&&entryId(id)&&questionTypes.includes(type)&&dayString(v)}))return false;
 if(x.masteryRewards.length>10000||!x.masteryRewards.every(entryId)||new Set(x.masteryRewards).size!==x.masteryRewards.length)return false;
 if(x.worldStages!==undefined&&(!record(x.worldStages)||Object.keys(x.worldStages).length>36||!Object.entries(x.worldStages).every(([k,f])=>{const n=Number(k);return Number.isInteger(n)&&String(n)===k&&n>=1&&n<=36&&record(f)&&f.total===5&&natural(f.best,5)&&natural(f.attempts)&&f.attempts>0&&f.cleared===(f.best>=4)})))return false;
 if(x.detectiveCases!==undefined&&(!record(x.detectiveCases)||!Object.entries(x.detectiveCases).every(([k,f])=>['comic','scene','usage','fill'].includes(k)&&record(f)&&f.total===(k==='comic'?6:5)&&natural(f.best,k==='comic'?6:5)&&natural(f.attempts)&&f.attempts>0&&f.cleared===(f.best>=(k==='comic'?5:4)))))return false;
 if(x.spiritId!==undefined&&!['light','flame','water','thunder','forest','ice'].includes(String(x.spiritId)))return false;
 if(x.endlessBest!==undefined&&(!natural(x.endlessBest,ENDLESS_MAX_FLOOR)||x.endlessBest<100))return false;
 if(typeof x.endlessBest==='number'&&x.endlessBest>100&&!Array.from({length:100},(_,i)=>String(i+1)).every(k=>record(x.floors)&&record(x.floors[k])&&x.floors[k].cleared===true))return false;
 const owned=x.ownedFrames;
 if(owned!==undefined&&(!Array.isArray(owned)||owned.length>frameIds.length-1||!owned.every(id=>id!=='classic'&&frameIds.includes(id))||new Set(owned).size!==owned.length))return false;
 if(x.equippedFrame!==undefined&&(!frameIds.includes(x.equippedFrame as FrameId)||(x.equippedFrame!=='classic'&&(!Array.isArray(owned)||!owned.includes(x.equippedFrame)))))return false;
 if(x.celebratedSpirits!==undefined&&(!record(x.celebratedSpirits)||!Object.entries(x.celebratedSpirits).every(([id,stage])=>['light','flame','water','thunder','forest','ice'].includes(id)&&natural(stage,3))))return false;
 const a=x.active;
 if(a===null)return true;
 if(!record(a)||!str(a.id,100)||!a.id||!dateString(a.startedAt)||!Array.isArray(a.questions)||a.questions.length<1||a.questions.length>10||!a.questions.every(validQuestion)||new Set(a.questions.map(q=>q.entryId)).size!==a.questions.length||!Array.isArray(a.answers)||!natural(a.cursor,a.questions.length)||a.answers.length<a.cursor||a.answers.length>a.cursor+1||a.answers.length>a.questions.length)return false;
 if(a.startXp!==undefined&&!natural(a.startXp,x.xp))return false;
 if(a.startCrystals!==undefined&&!natural(a.startCrystals,x.crystals))return false;
 const questions=a.questions as Question[];
 if(!a.answers.every((v,i)=>str(v,100)&&!!v.trim()&&(questions[i].mode!=='choice'||questions[i].options.some(o=>o.id===v))))return false;
 if(a.kind==='detective')return a.floor===null&&a.stage===undefined&&typeof a.caseId==='string'&&['comic','scene','usage','fill'].includes(a.caseId)&&a.questions.length===(a.caseId==='comic'?6:5);
 if(a.caseId!==undefined)return false;
 if(a.kind==='world')return a.floor===null&&natural(a.stage,36)&&a.stage>0&&a.questions.length===5;
 if(a.stage!==undefined)return false;
 if(a.kind==='endless'){
  const best=typeof x.endlessBest==='number'?x.endlessBest:100;
  if(!natural(a.floor,ENDLESS_MAX_FLOOR)||a.floor<=100||a.questions.length!==(a.floor%10===0?10:5)||!Array.from({length:100},(_,i)=>String(i+1)).every(k=>record(x.floors)&&record(x.floors[k])&&x.floors[k].cleared===true))return false;
  return a.floor===best+1||(a.floor===best&&a.answers.length===a.questions.length);
 }
 if(a.kind==='tower')return natural(a.floor,100)&&a.floor>0&&a.questions.length===(a.floor%10===0?10:5);
 return a.kind==='training'&&a.floor===null&&a.questions.length<=5;
}
