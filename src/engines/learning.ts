import type {Question,QuizType} from './quizEngine';
export type Attempt={entryId:string;type:QuizType;correct:boolean;at:string};
export type WordProgress={attempts:number;correct:number;streak:number;last:string;due:string;days:string[];types:QuizType[];lastCorrect:boolean};
export type RankResult={rank:number;score:number;total:number;at:string};
export type Learning={version:1;words:Record<string,WordProgress>;ranks:RankResult[];sessions:number};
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
 return Object.entries(v.words).every(([id,p])=>/^(proverb|yoji|idiom)-\d{4}$/.test(id)&&p&&Number.isSafeInteger(p.attempts)&&p.attempts>=0&&Number.isSafeInteger(p.correct)&&p.correct>=0&&p.correct<=p.attempts&&Number.isInteger(p.streak)&&p.streak>=0&&p.streak<=5&&typeof p.last==='string'&&Number.isFinite(Date.parse(p.last))&&typeof p.due==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(p.due)&&Array.isArray(p.days)&&p.days.every(d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d))&&Array.isArray(p.types)&&p.types.every(t=>['image-word','word-image','meaning-word','word-meaning','fill','reading','order','context','usage','writing','relation'].includes(t))&&typeof p.lastCorrect==='boolean')&&v.ranks.every(r=>r&&Number.isInteger(r.rank)&&r.rank>=0&&r.rank<15&&Number.isInteger(r.score)&&r.score>=0&&r.total===10&&r.score<=r.total&&typeof r.at==='string'&&Number.isFinite(Date.parse(r.at)));
}
export const ranks=Array.from({length:15},(_,i)=>({index:i,label:i<12?(12-i)+'級':i===12?'初段':i===13?'二段':'名人',level:i<3?1:i<6?2:i<9?3:i<12?4:'all',pass:9}));
export function nextRank(state:Learning):number{
 let i=0;while(i<ranks.length&&state.ranks.some(r=>r.rank===i&&r.score>=9&&r.total===10))i++;
 return i;
}
