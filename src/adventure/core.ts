import type {Bank, Question, QuizType} from '../engines/quizEngine';
import {buildQuestion, buildSession, isCorrect, shuffle} from '../engines/quizEngine';
import {applyAttempt, localDay, mastered, dueIds, wrongIds} from '../engines/learning';
import type {Learning, AdventureSave, AdventureSession} from '../engines/learning';
import type {Level} from '../types';

export const MAX_FLOOR=100;
export const zones=[
 {name:'はじまりの城',boss:'城の守護騎士',mark:'城',color:'#b89a67',levels:[1],types:['image-word','meaning-word','word-meaning']},
 {name:'精霊の庭園',boss:'庭園の精霊',mark:'花',color:'#b18caa',levels:[1,2],types:['meaning-word','reading','word-meaning']},
 {name:'魔法の書庫',boss:'書庫の賢者',mark:'書',color:'#8f7ab7',levels:[2],types:['fill','order','meaning-word']},
 {name:'古代の遺跡',boss:'遺跡の番人',mark:'石',color:'#b19b76',levels:[2],types:['context','fill','word-meaning']},
 {name:'氷雪の宮殿',boss:'氷の守護鳥',mark:'氷',color:'#81a9c3',levels:[1,2],types:['context','reading','order','meaning-word']},
 {name:'炎の鍛錬場',boss:'炎の獅子',mark:'炎',color:'#d48b6f',levels:[2,3],types:['usage','relation','context','fill']},
 {name:'水晶の迷宮',boss:'水晶の魔導士',mark:'晶',color:'#71b3bb',levels:[3],types:['relation','context','usage','order']},
 {name:'雷鳴の回廊',boss:'雷の巨人',mark:'雷',color:'#a6a0cd',levels:[3],types:['context','fill','reading','order']},
 {name:'天空の城',boss:'天空の騎士',mark:'空',color:'#85a9d0',levels:[4],types:['context','relation','usage','word-meaning']},
 {name:'星界の神殿',boss:'星界の守護竜',mark:'星',color:'#ba9be0',levels:[2,3,4],types:['context','fill','order','relation','usage','meaning-word']}
] as {name:string;boss:string;mark:string;color:string;levels:Level[];types:QuizType[]}[];
export function floorSpec(floor:number){
 if(!Number.isInteger(floor)||floor<1||floor>MAX_FLOOR)throw Error('unknown floor');
 const zone=zones[Math.floor((floor-1)/10)],boss=floor%10===0,total=boss?10:5;
 return {floor,zone,boss,total,pass:boss?8:4};
}
export function emptyAdventure():AdventureSave{return {schemaVersion:1,xp:0,crystals:0,floors:{},dailyXp:{},masteryRewards:[],active:null}}
export function adventure(state:Learning):AdventureSave{return state.adventure||emptyAdventure()}
export function highestFloor(save:AdventureSave):number{
 let n=0;while(n<MAX_FLOOR&&save.floors[String(n+1)]?.cleared)n++;return n;
}
export function xpThreshold(level:number){return 100*(level-1)+25*(level-1)*(level-2)}
export function adventurerLevel(xp:number){let n=1;while(n<100&&xp>=xpThreshold(n+1))n++;return n}
export function floorQuestions(bank:Bank,floor:number,rng:()=>number=Math.random):Question[]{
 const spec=floorSpec(floor),pool=shuffle(bank.entries.filter(e=>spec.zone.levels.includes(e.level)),rng);
 const cards=new Map(bank.cards.map(c=>[c.entryId,c]));
 const used=new Set<string>(),out:Question[]=[];
 // Prefer the intended format, then use only genuinely supported formats.
 const preferred=spec.zone.types;
 for(let i=0;i<spec.total;i++){
  const primary=preferred[(i+floor-1)%preferred.length];
  const modes=[...new Set<QuizType>([primary,...preferred,'meaning-word','word-meaning','reading'])];
  let q:Question|null=null;
  for(const mode of modes){
   for(const e of pool){const c=cards.get(e.id);if(!c||used.has(e.id))continue;
    q=buildQuestion(bank,e,c,mode,rng);if(q)break;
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
export function startSession(state:Learning,session:AdventureSession,limit:number):Learning{
 const s=adventure(state);
 if(s.active)throw Error('先に進行中の冒険を終えてね。');
 if(session.cursor!==0||session.answers.length!==0||!session.questions.length)throw Error('invalid session');
 if(session.kind==='tower'){
  const spec=floorSpec(session.floor!);
  if(spec.floor>limit||spec.floor>highestFloor(s)+1||session.questions.length!==spec.total)throw Error('まだ挑戦できない階です。');
 }else if(session.floor!==null||session.questions.length>5)throw Error('invalid training');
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
 let xp=s.xp,crystals=s.crystals,dailyXp={...s.dailyXp},masteryRewards=[...s.masteryRewards],floors={...s.floors};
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
  }
 }
 return {...next,adventure:{...s,xp,crystals,dailyXp,masteryRewards,floors,active}};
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
