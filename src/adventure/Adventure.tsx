import {useEffect,useRef,useState} from 'react';
import type {FormEvent,ReactNode} from 'react';
import {entries,categories} from '../data/catalog';
import {practiceBank} from '../data/practice';
import {isCorrect,quizLabels} from '../engines/quizEngine';
import type {Question,Picture} from '../engines/quizEngine';
import {dueIds,wrongIds,mastered,ENDLESS_MAX_FLOOR} from '../engines/learning';
import type {Learning,AdventureSession,DetectiveId} from '../engines/learning';
import {downloadCurrentLearning,loadLearning,updateLearning} from '../storage/learningStore';
import {Games} from '../features/games/Games';
import {adventure,highestFloor,adventurerLevel,xpThreshold,floorSpec,floorQuestions,trainingQuestions,missedReviewQuestions,startSession,answerSession,advanceSession,closeSession,score,cardRank,zones,sessionReward,worldRegions,worldStages,worldStage,worldCleared,worldQuestions,spirits,spiritProgress,spiritStages,equippedSpirit,equipSpirit,detectiveCase,detectiveCasesList,detectiveQuestions,endlessBest,endlessQuestions,frames,frameOwned,currentFrame,unlockFrame,equipFrame,adventurerTitle,pendingEvolution,acknowledgeEvolution,towerVictory,adventureProfile} from './core';
import type {TrainingKind} from './core';
import {adventureAccess} from './access';
import {adventureArt,spiritArt,completeSpiritArt,optionalArt,worldArt,towerArtForFloor,endlessArt} from './art';
import comics from '../data/comics.json';
import storyArt from '../data/art.json';
import {createWebEffects} from '../platform/effects';
import type {EffectsPort} from '../platform/effects';
import {createWebMusic,musicFor} from '../platform/music';
import type {MusicPort} from '../platform/music';
import {supportsHaptics,playHaptic,stopHaptics} from '../platform/haptics';
import './adventure.css';

type View='home'|'tower'|'battle'|'training'|'collection'|'classic'|'world'|'lesson'|'spirits'|'detective'|'wardrobe'|'profile';
const byId=new Map(entries.map(e=>[e.id,e]));
const soundKey='manabitane:kotoba-no-tatsujin:adventure-sound';
function initialSound(){try{return localStorage.getItem(soundKey)==='on'}catch{return false}}
const musicKey='manabitane:kotoba-no-tatsujin:adventure-music';
const hapticsKey='manabitane:kotoba-no-tatsujin:adventure-haptics';
function initialPreference(key:string){try{return localStorage.getItem(key)==='on'}catch{return false}}
function savePreference(key:string,value:boolean){try{localStorage.setItem(key,value?'on':'off')}catch{/* optional */}}
type Pulse={key:string;correct:boolean;xp:number;level:number;levelUp:boolean};
function BattleScene({session,spec,pulse}:{session:AdventureSession;spec:ReturnType<typeof floorSpec>|null;pulse:Pulse|null}){
 const world=session.kind==='world'&&session.stage?worldRegions[worldStage(session.stage).region]:null;
 const caseSpec=session.kind==='detective'?detectiveCase(session.caseId!):null;
 const worldPicture=world&&session.stage?worldArt[worldStage(session.stage).region]:undefined;
 const castle=!!spec&&spec.floor<=10,boss=!!spec?.boss,needed=spec?.pass||(world?4:caseSpec?.pass||session.questions.length),hits=score(session),left=Math.max(0,needed-hits);
 const towerPictures=spec?towerArtForFloor(spec.floor):undefined;
 const scenePicture=towerPictures?.hall||worldPicture||(caseSpec?optionalArt.detective:undefined);
 const guardianPicture=boss?towerPictures?.guardian:undefined;
 const effect=pulse?.key===session.id+':'+session.cursor?pulse:null;
 return <div className={'adv-scene '+(castle?'adv-scene-castle':spec?.endless?'adv-scene-endless':'')} style={{borderColor:spec?.zone.color}} data-pulse={effect?(effect.correct?'hit':'retry'):'none'}>
  {scenePicture&&<img className="adv-scene-bg" src={import.meta.env.BASE_URL+scenePicture.path} alt="" aria-hidden="true"/>}
  <div className="adv-scene-shade"/>
  <div className="adv-scene-top"><span className="adv-scene-label">{boss?'BOSS ・ '+spec!.floor+'F':spec?spec.floor+'F ・ '+spec.zone.name:world?'QUEST '+session.stage:caseSpec?'CASE ・ '+caseSpec.name:'TRAINING'}</span><span className="adv-scene-label">第{session.cursor+1}問 / {session.questions.length}問</span></div>
  <div className="adv-scene-center">
   {guardianPicture?<Art key={guardianPicture.path} picture={guardianPicture} className="adv-guardian"/>:<div className="adv-magic-emblem" aria-hidden="true">{spec?.zone.mark||world?.mark||caseSpec?.mark||'詞'}</div>}
   {effect?.correct&&<div className="adv-spell" aria-hidden="true"><span>✦</span><span>✧</span><span>✦</span></div>}
   {effect&&<div className="adv-hit-label" role="status">{effect.correct?(effect.xp>0?'＋'+effect.xp+' EXP':'正解！'):'次もチャレンジ！'}</div>}
  </div>
  <div className="adv-scene-hud"><strong>{spec?(boss?spec.zone.boss:spec.zone.name):world?world.name:caseSpec?caseSpec.name:'ことばの修練'}</strong><div className="adv-hp"><span>{boss?'守護者 HP':'のこり'}</span><progress max={needed} value={left} aria-label="クリアまでの残り正解数"/><b>{left}/{needed}</b></div><small>{left===0?'クリア条件達成！ 残りの問題もがんばろう。':'クリアまで '+left+'問正解'}</small></div>
 </div>
}
function makeId(){return globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)}
function Art({picture,className=''}:{picture:Picture;className?:string}){
 const [bad,setBad]=useState(false);
 return bad?<div className={'adv-art-fallback '+className}>{picture.alt}</div>:<img className={className} src={import.meta.env.BASE_URL+picture.path} alt={picture.alt} onError={()=>setBad(true)} />;
}
function SpiritPicture({id,stage,mark,className}:{id:string;stage:number;mark:string;className:string}){
 const picture=spiritArt(id)[stage];
 return picture?<Art key={picture.path} picture={picture} className={className}/>:<span className={className} aria-hidden="true">{stage===0?'🥚':mark}</span>;
}
function CelebrationStars(){
 return <div className="adv-celebration-stars" aria-hidden="true">{Array.from({length:10},(_,i)=><span key={i} style={{left:(8+(i*37)%84)+'%',top:(8+(i*23)%84)+'%',animationDelay:(i%5)*.13+'s'}}>{i%2?'✧':'✦'}</span>)}</div>;
}
function EvolutionCelebration({event,busy,onDismiss}:{event:NonNullable<ReturnType<typeof pendingEvolution>>;busy:boolean;onDismiss:()=>void}){
 return <section className="adv-evolution-celebration" aria-label="精霊の進化" data-stage={event.to}>
  <div className="adv-celebration-heading" role="status"><p className="adv-kicker">SPIRIT EVOLUTION</p><h2>{event.to===1?'たまごがかえったよ！':event.to===3?'最終進化おめでとう！':'精霊が進化したよ！'}</h2><p>{event.name} ・ {spiritStages[event.from]} から {spiritStages[event.to]} へ</p></div>
  <div className="adv-evolution-reveal"><CelebrationStars/><div className="adv-evolution-before"><SpiritPicture id={event.id} stage={event.from} mark={event.mark} className="adv-evolution-reveal-art"/></div><span className="adv-evolution-arrow" aria-hidden="true">→</span><div className="adv-evolution-after"><SpiritPicture id={event.id} stage={event.to} mark={event.mark} className="adv-evolution-reveal-art"/></div></div>
  <p>学んだことばの力が、仲間を成長させたね。進化は学習記録に反映済みだよ。</p>
  <button type="button" className="adv-sub-button" disabled={busy} onClick={onDismiss}>進化のお祝いを閉じる</button>
 </section>;
}
function VictoryCelebration({victory,known,level}:{victory:NonNullable<ReturnType<typeof towerVictory>>;known:number;level:number}){
 const pictures=towerArtForFloor(victory.floor);
 return <section className={'adv-victory '+(victory.final?'adv-victory-final':'')} aria-label={victory.final?'100階制覇の記念':'守護者クリアの記念'} data-victory={victory.final?'final':victory.endless?'endless':'boss'}>
  <CelebrationStars/>
  <div className="adv-victory-copy"><p className="adv-kicker">{victory.final?'THE WORD MASTER':'GUARDIAN CLEAR'}</p><h2>{victory.final?'100階制覇！':victory.floor+'階の試練を突破！'}</h2><p>{victory.firstClear===true?'初めてのクリア、おめでとう！':victory.firstClear===false?'もう一度、試練を乗り越えたね！':'試練を乗り越えたね！'}</p></div>
  {pictures?.guardian&&<Art key={pictures.guardian.path} picture={pictures.guardian} className="adv-victory-guardian"/>}
  {victory.final?<><p className="adv-ending-line">ことばをひとつずつ覚え、ついに星界の頂へ。きみが集めた知恵は、これからも冒険を照らす光になる。</p><div className="adv-victory-stats"><span>到達階<strong>100F</strong></span><span>発見したことば<strong>{known}語</strong></span><span>冒険者<strong>Lv.{level}</strong></span></div><p className="adv-ending-line">そして、星巡りの新しい物語が始まる。</p></>:<p>{victory.boss}の試練を乗り越えたよ。次の冒険へ進もう。</p>}
 </section>;
}
function MenuCard({title,mark,detail,onClick,children,disabled=false,picture,purpose}:{title:string;mark:string;detail:string;onClick:()=>void;children?:ReactNode;disabled?:boolean;picture?:Picture;purpose?:string}){
 return <button type="button" className={'adv-menu-card'+(purpose?' adv-destination-card':'')} disabled={disabled} onClick={onClick}>
  {purpose?<span className="adv-destination-visual" aria-hidden="true"><span className="adv-emblem">{mark}</span>{picture&&<img className="adv-destination-image" src={import.meta.env.BASE_URL+picture.path} alt="" loading="lazy" decoding="async" onError={e=>{e.currentTarget.hidden=true}}/>}</span>:<span className="adv-emblem" aria-hidden="true">{mark}</span>}
  <span><strong>{title}</strong>{purpose&&<small className="adv-destination-purpose">{purpose}</small>}<small>{detail}</small>{children}</span><span aria-hidden="true">›</span>
 </button>;
}
function QuestionPanel({q,answer,onAnswer,busy,position}:{q:Question;answer:string|undefined;onAnswer:(v:string)=>void;busy:boolean;position:number}){
 const [tiles,setTiles]=useState<string[]>([]),[input,setInput]=useState('');
 const heading=useRef<HTMLHeadingElement>(null);
 useEffect(()=>{const el=heading.current;if(!el)return;el.focus({preventScroll:true});if(position>0){const bounds=el.getBoundingClientRect();if(bounds.top<0||bounds.bottom>window.innerHeight)el.scrollIntoView({block:'start',behavior:'auto'})}},[position]);
 const answered=answer!==undefined,correct=answered&&isCorrect(q,answer);
 const word=byId.get(q.entryId);
 const comic=q.id.startsWith('detective-comic:')?comics.find(c=>c.entryId===q.entryId):undefined;
 const built=tiles.map(id=>q.tiles?.find(t=>t.id===id)?.char||'').join('');
 const disabled=busy||answered;
 function submit(e:FormEvent){e.preventDefault();if(input.trim())onAnswer(input)}
 return <div className="adv-paper">
  <div className="adv-kicker">{word?categories[word.category]:''} ・ {quizLabels[q.type]}</div>
  <h2 ref={heading} tabIndex={-1} className="adv-question-heading">{q.prompt}</h2>
  {comic&&<div className="adv-comic-clues">{comic.panels.map(([caption],i)=>{const path=i<3?storyArt.comicPanels[comic.entryId+':'+i as keyof typeof storyArt.comicPanels]:word?.images[word.imageKind];return <article key={i}><small>手がかり {i+1}</small>{path&&(i<3||answered)&&<Art picture={{path,alt:caption}} className="adv-comic-art"/>}<p>{caption}</p></article>})}</div>}
  {q.picture&&<Art key={q.picture.path} picture={q.picture} className="adv-question-art"/>}
  {q.display&&<p className="adv-question-text">{q.display}</p>}
  {q.mode==='choice'&&<div className={'adv-options '+(q.type==='word-image'?'adv-image-options':'')} role="group" aria-label="選択肢">
    {q.options.map((o,i)=><button type="button" key={o.id} disabled={disabled} data-answered={answered?'yes':'no'} className={'adv-option '+(answered&&q.answer===o.id?'adv-correct':answered&&answer===o.id?'adv-wrong':'')} onClick={()=>onAnswer(o.id)}><span className="adv-option-number">{i+1}</span>{o.picture?<Art picture={o.picture} className="adv-option-art"/>:<span>{o.label}</span>}{answered&&q.answer===o.id&&<span aria-label="正解">○</span>}{answered&&answer===o.id&&!correct&&<span aria-label="不正解">×</span>}</button>)}
  </div>}
  {q.mode==='order'&&<><div className="adv-tiles" aria-label="選んだ漢字">{Array.from({length:4},(_,i)=><button key={i} disabled={disabled||i>=tiles.length} onClick={()=>setTiles(t=>t.filter((_,j)=>j!==i))}>{answered?Array.from(answer)[i]||'□':Array.from(built)[i]||'□'}</button>)}</div><div className="adv-tiles" aria-label="並べる漢字">{q.tiles?.map(t=><button key={t.id} disabled={disabled||tiles.includes(t.id)} onClick={()=>setTiles(v=>[...v,t.id])}>{t.char}</button>)}</div><button className="adv-main-button" disabled={disabled||tiles.length!==4} onClick={()=>onAnswer(built)}>答え合わせ</button></>}
  {q.mode==='input'&&<form onSubmit={submit} className="adv-input"><label>漢字を入力<input maxLength={12} value={answered?answer:input} onChange={e=>setInput(e.target.value)} disabled={disabled} autoComplete="off"/></label><button className="adv-main-button" disabled={disabled||!input.trim()}>答え合わせ</button></form>}
  {answered&&<div className={'adv-feedback '+(correct?'adv-feedback-good':'')} role="status"><strong>{correct?'正解！ ことばの魔法が発動！':'おぼえて次へ！'}</strong><p>答え：{q.answerText}</p>{word&&<p><ruby>{word.word}<rt>{word.reading}</rt></ruby>　{word.easyMeaning}</p>}{q.explanation!==word?.easyMeaning&&q.explanation!==word?.meaning&&<p>{q.explanation}</p>}</div>}
 </div>
}
export function Adventure(){
 const [state,setState]=useState<Learning|null>(null),[view,setView]=useState<View>('home'),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[filter,setFilter]=useState<'all'|'proverb'|'yoji'|'idiom'>('all'),[onlyOwned,setOnlyOwned]=useState(false),[selectedCard,setSelectedCard]=useState<string|null>(null);
 const pending=useRef(false),mounted=useRef(true);
 const [sound,setSound]=useState(initialSound),[pulse,setPulse]=useState<Pulse|null>(null);
 const [lesson,setLesson]=useState(1),[lessonIndex,setLessonIndex]=useState(0);
 const [music,setMusic]=useState(()=>initialPreference(musicKey)),[haptics,setHaptics]=useState(()=>initialPreference(hapticsKey));
 const effects=useRef<EffectsPort|null>(null),musicPort=useRef<MusicPort|null>(null);
 const selectedSession=state?.adventure?.active;
 const finalClear=!!selectedSession&&selectedSession.kind==='tower'&&selectedSession.floor===100&&selectedSession.cursor===selectedSession.questions.length&&score(selectedSession)>=8;
 const track=musicFor(view,selectedSession,finalClear);
 useEffect(()=>{
  if(!music){musicPort.current?.dispose();musicPort.current=null;return}
  if(!musicPort.current)musicPort.current=createWebMusic();
  musicPort.current.setTrack(track);
 },[music,track]);
 useEffect(()=>{
  if(!music)return;
  const prepare=()=>musicPort.current?.prepare();
  document.addEventListener('pointerdown',prepare);document.addEventListener('keydown',prepare);
  return()=>{document.removeEventListener('pointerdown',prepare);document.removeEventListener('keydown',prepare)};
 },[music]);
 useEffect(()=>()=>{musicPort.current?.dispose();musicPort.current=null;stopHaptics()},[]);
 function toggleMusic(){
  const value=!music;
  if(value){if(!musicPort.current)musicPort.current=createWebMusic();musicPort.current.setTrack(track);musicPort.current.prepare()}
  else{musicPort.current?.dispose();musicPort.current=null}
  setMusic(value);savePreference(musicKey,value);
 }
 function toggleHaptics(){if(!supportsHaptics())return;const value=!haptics;setHaptics(value);savePreference(hapticsKey,value);if(value)playHaptic('correct');else stopHaptics()}
 useEffect(()=>()=>effects.current?.dispose(),[]);
 function prepareSound(){if(!effects.current)effects.current=createWebEffects();effects.current.prepare()}
 function toggleSound(){const value=!sound;if(value){prepareSound();effects.current?.play('correct')}setSound(value);try{localStorage.setItem(soundKey,value?'on':'off')}catch{/* optional setting */}}

 useEffect(()=>{mounted.current=true;loadLearning().then(s=>{if(mounted.current)setState(s)}).catch(()=>{if(mounted.current)setNotice('学習記録を読み込めませんでした。再読み込みしてください。')});return()=>{mounted.current=false}},[]);
 useEffect(()=>{window.scrollTo(0,0)},[view]);
 async function change(fn:(old:Learning)=>Learning){
  if(pending.current)return false;pending.current=true;setBusy(true);setNotice('');
  try{const next=await updateLearning(fn);if(mounted.current)setState(next);return true}
  catch(e){if(mounted.current)setNotice(e instanceof Error?e.message:'保存できませんでした。もう一度お試しください。');return false}
  finally{pending.current=false;if(mounted.current)setBusy(false)}
 }
 function go(v:View){if(!pending.current){setNotice('');setView(v)}}
 async function begin(floor:number|null,kind:TrainingKind='mixed',finishedId?:string,stage?:number,caseId?:DetectiveId,reviewMissed=false){
  const id=makeId(),startedAt=new Date().toISOString();
  if(await change(old=>{
   if(finishedId&&adventure(old).active?.id!==finishedId)throw Error('冒険の記録が更新されています。もう一度開いてね。');
   const previous=adventure(old).active;
   if(reviewMissed&&(!finishedId||!previous||previous.id!==finishedId))throw Error('復習する結果が見つかりません。');
   const base=finishedId?closeSession(old,finishedId):old;
   const questions=reviewMissed&&previous?missedReviewQuestions(practiceBank,previous):caseId?detectiveQuestions(practiceBank,comics,caseId):stage!==undefined?worldQuestions(practiceBank,stage,Math.random,base):floor===null?trainingQuestions(practiceBank,base,kind):floor>100?endlessQuestions(practiceBank,base,floor):floorQuestions(practiceBank,floor,Math.random,base);
   if(!questions.length)throw Error('今は対象のことばがありません。ほかの修練を選んでね。');
   return startSession(base,{id,kind:caseId?'detective':stage!==undefined?'world':floor===null?'training':floor>100?'endless':'tower',floor,stage,caseId,questions,answers:[],cursor:0,startedAt},adventureAccess.floorLimit,adventureAccess.worldLimit,adventureAccess.hasAccess('detective.full'),adventureAccess.hasAccess('tower.endless'));
  })){setPulse(null);setView('battle');window.scrollTo(0,0)}
 }
 async function respond(session:AdventureSession,value:string){
  if(pending.current)return;
  if(sound)prepareSound();
  let earned:Pulse|null=null,complete=false,evolved=false,bossCleared=false;
  const ok=await change(old=>{
   const before=adventure(old),next=answerSession(old,session.id,session.cursor,value,new Date().toISOString());
   if(next!==old){
    const after=adventure(next),newLevel=adventurerLevel(after.xp);
    earned={key:session.id+':'+session.cursor,correct:isCorrect(session.questions[session.cursor],value),xp:after.xp-before.xp,level:newLevel,levelUp:newLevel>adventurerLevel(before.xp)};
    complete=after.active?.answers.length===session.questions.length;
    const full=adventureAccess.hasAccess('spirits.full');
    const prior=equippedSpirit(old,practiceBank,full),grown=equippedSpirit(next,practiceBank,full);
    evolved=prior.rule.id===grown.rule.id&&grown.stage>prior.stage;
    const finished=after.active;
    if(complete&&finished&&(finished.kind==='tower'||finished.kind==='endless')&&finished.floor!==null){const spec=floorSpec(finished.floor);bossCleared=spec.boss&&score(finished)>=spec.pass;}
   }
   return next;
  });
  if(ok&&earned){const event=earned as Pulse;setPulse(event);if(sound)effects.current?.play(bossCleared?'victory':evolved?'evolve':event.levelUp?'level':complete&&event.correct?'clear':event.correct?'correct':'retry');if(haptics&&(event.correct||bossCleared))playHaptic(bossCleared?'victory':evolved?'evolve':complete?'clear':'correct')}
 }

 if(!state)return <section className="adventure"><h1>ことば遊び</h1><p role="status">{notice||'冒険の記録を読み込んでいます…'}</p>{notice&&<><button className="adv-main-button" onClick={()=>location.reload()}>再読み込み</button><a className="adv-recovery-link" href="#/records">学習の記録・復旧用データへ</a></>}</section>;
 const save=adventure(state),active=save.active,highest=highestFloor(save),level=adventurerLevel(save.xp),owned=entries.filter(e=>cardRank(state,e.id)>0).length,masteredCount=entries.filter(e=>state.words[e.id]&&mastered(state.words[e.id])).length;
 const nextFloor=Math.min(highest+1,adventureAccess.floorLimit),unlocked=Math.min(highest+1,adventureAccess.floorLimit);
 const current=active&&(active.kind==='tower'||active.kind==='endless')&&active.floor?floorSpec(active.floor):null;
 const endless=endlessBest(save),canEndless=highest===100&&adventureAccess.hasAccess('tower.endless'),frame=currentFrame(save),title=adventurerTitle(save);
 const isResult=!!active&&active.cursor===active.questions.length;
 const currentWorld=active?.kind==='world'&&active.stage?worldStage(active.stage):null;
 const currentCase=active?.kind==='detective'?detectiveCase(active.caseId!):null;
 const pass=!!active&&(current?score(active)>=current.pass:currentWorld?score(active)>=4:currentCase?score(active)>=currentCase.pass:true);
 const worldDone=worldCleared(save),fullSpirits=adventureAccess.hasAccess('spirits.full'),companion=equippedSpirit(state,practiceBank,fullSpirits);
 const lessonStage=worldStage(lesson),lessonWord=byId.get(lessonStage.entryIds[lessonIndex]);
 const resultView:View=current?'tower':currentWorld?'world':currentCase?'detective':'training';
 const levelProgress=level===100?1:(save.xp-xpThreshold(level))/(xpThreshold(level+1)-xpThreshold(level));
 const card=selectedCard?byId.get(selectedCard):undefined;
 const reward=active?sessionReward(save,active):null;
 const missedCount=active&&isResult?new Set(active.questions.filter((q,i)=>!isCorrect(q,active.answers[i])).map(q=>q.entryId)).size:0;
 const wrongCount=wrongIds(state).filter(id=>byId.has(id)).length,dueCount=dueIds(state).filter(id=>byId.has(id)).length;
 const evolution=pendingEvolution(state,practiceBank,fullSpirits),victory=active?towerVictory(save,active):null;
 const showEvolution=!!evolution&&(view==='home'||view==='spirits'||(view==='battle'&&isResult));
 const resumeLabel=active?(current?(current.endless?'無限の塔':'試練の塔')+' '+current.floor+'階':currentWorld?'冒険の大地 ステージ'+currentWorld.number:currentCase?currentCase.name:'ことばの修練'):'';
 const homeTrainingDetail=dueCount||wrongCount?'復習予定 '+dueCount+'語 ・ 苦手 '+wrongCount+'語':'5問から気軽に練習';
 return <section className="adventure" data-frame={frame.id} aria-label="ことばの大冒険">
  <header className="adv-header"><div><p className="adv-kicker">まなびたね ・ ADVENTURE</p><h1>{view==='home'?'ことば遊び':view==='tower'?'試練の塔':view==='battle'?(current?(current.endless?'無限の塔 ':'試練の塔 ')+current.floor+'階':currentWorld?'冒険の大地 ステージ'+currentWorld.number:currentCase?currentCase.name:'ことばの修練'):view==='training'?'修練場':view==='collection'?'記憶の図書館':view==='world'?'冒険の大地':view==='lesson'?'ことばを見つけよう':view==='spirits'?'精霊の森':view==='detective'?'探偵ギルド':view==='wardrobe'?'装飾工房':view==='profile'?'冒険者プロフィール':'ことば遊び'}</h1></div>{view!=='home'&&<button className="adv-sub-button" disabled={busy} onClick={()=>go('home')}>冒険ホーム</button>}</header>
  {notice&&<p role="alert" className="adv-notice">{notice}</p>}
  <div className="adv-settings-line adv-media-settings" aria-label="音と振動の設定" data-music-track={music&&track?track:'off'}>
   <button className="adv-sub-button adv-sound" aria-pressed={sound} onClick={toggleSound}>効果音 {sound?'ON':'OFF'}</button>
   <button className="adv-sub-button" aria-pressed={music} onClick={toggleMusic}>BGM {music?'ON':'OFF'}</button>
   <button className="adv-sub-button" aria-pressed={haptics&&supportsHaptics()} disabled={!supportsHaptics()} onClick={toggleHaptics}>{supportsHaptics()?'振動 '+(haptics?'ON':'OFF'):'振動 非対応'}</button>
   <small>音と振動は別々に切り替えられるよ。BGMは操作後に再生されます。</small>
  </div>
  <div className="adv-profile"><div className="adv-profile-symbol" aria-hidden="true">詞</div><div className="adv-level"><strong>Lv.{level}　{title}</strong><progress max={1} value={levelProgress} aria-label="レベル経験値"/><small>{save.xp.toLocaleString()} EXP</small></div><div className="adv-crystals"><strong>◆ {save.crystals}</strong><small>結晶</small></div></div>
  {showEvolution&&evolution&&<EvolutionCelebration key={evolution.id+':'+evolution.to} event={evolution} busy={busy} onDismiss={()=>void change(old=>acknowledgeEvolution(old,practiceBank,evolution.id,evolution.to,fullSpirits))}/>}
  {view==='home'&&<>
   <button className="adv-companion" onClick={()=>go('spirits')}><SpiritPicture id={companion.rule.id} stage={companion.stage} mark={companion.rule.mark} className="adv-spirit-mark"/><span><strong>{companion.rule.name} ・ {spiritStages[companion.stage]}</strong><small>{companion.count}語発見 ・ {companion.reviewed}語を別の日に復習</small></span><span aria-hidden="true">›</span></button>
   <div className="adv-hero"><Art picture={adventureArt.tower} className="adv-world-art"/><div><p className="adv-kicker">THE WORD ADVENTURE</p><h2>ことばの大冒険</h2><p>ことばの力を集め、塔の頂上を目指そう。</p>{active&&<div className="adv-home-resume"><small>{isResult?'結果を確認できるよ':'続きから冒険できるよ'}</small><strong>{resumeLabel}</strong><span>{active.answers.length} / {active.questions.length}問 回答済み</span><progress max={active.questions.length} value={active.answers.length} aria-label="進行中の冒険の回答数"/></div>}<button className="adv-main-button" onClick={()=>active?go('battle'):highest>=adventureAccess.floorLimit?go('tower'):begin(nextFloor)} disabled={busy}>{active?'冒険をつづける':highest>=adventureAccess.floorLimit?'試練の塔を見る':highest===0?'冒険をはじめる':'次の階へ挑戦'}</button></div></div>
   <div className="adv-home-destinations">
    <section className="adv-destination-group" aria-labelledby="adv-learning-title">
     <h2 id="adv-learning-title">学ぶ・挑戦する</h2>
     <div className="adv-menu">
      <MenuCard title="試練の塔" mark="塔" purpose="問題に答えて塔を登ろう" detail={highest+' / 100階を攻略'} picture={towerArtForFloor(nextFloor)?.guardian||adventureArt.guardian} onClick={()=>go('tower')}/>
      <MenuCard title="冒険の大地" mark="地" purpose="絵と意味から新しいことばを学ぼう" detail={worldDone+' / 36ステージ'} picture={worldArt[0]} onClick={()=>go('world')}/>
      <MenuCard title="探偵ギルド" mark="謎" purpose="物語・会話から謎を解こう" detail={detectiveCasesList.filter(c=>save.detectiveCases?.[c.id]?.cleared).length+' / '+detectiveCasesList.length+'事件を解決'} picture={optionalArt.detective} onClick={()=>go('detective')}/>
      <MenuCard title="修練場" mark="修" purpose="苦手なことばを練習しよう" detail={homeTrainingDetail} picture={towerArtForFloor(60)?.hall} onClick={()=>go('training')}/>
     </div>
    </section>
    <section className="adv-destination-group" aria-labelledby="adv-collection-title">
     <h2 id="adv-collection-title">集める・育てる</h2>
     <div className="adv-menu">
      <MenuCard title="精霊の森" mark="竜" purpose="学んだことばで仲間を育てよう" detail={companion.rule.name+' ・ '+spiritStages[companion.stage]} picture={optionalArt.forest} onClick={()=>go('spirits')}/>
      <MenuCard title="記憶の図書館" mark="書" purpose="集めたことばカードを見よう" detail={owned+' / '+entries.length+'枚を発見'} picture={towerArtForFloor(30)?.hall} onClick={()=>go('collection')}/>
      <MenuCard title="冒険者プロフィール" mark="証" purpose="勲章と冒険の記録を見よう" detail={'Lv.'+level+' ・ 習得 '+masteredCount+'語'} picture={towerArtForFloor(100)?.guardian} onClick={()=>go('profile')}/>
      <MenuCard title="装飾工房" mark="飾" purpose="集めた結晶で額縁を選ぼう" detail={save.crystals+'結晶を所持'} picture={adventureArt.chest} onClick={()=>go('wardrobe')}/>
     </div>
    </section>
    <section className="adv-destination-group" aria-labelledby="adv-minigame-title">
     <h2 id="adv-minigame-title">ミニゲームで遊ぶ</h2>
     <MenuCard title="いつものことば遊び" mark="遊" purpose="好きなゲームで楽しく練習しよう" detail="かるた・神経衰弱・4コマ・暗記カード・故事成語" picture={towerArtForFloor(30)?.guardian} onClick={()=>go('classic')}/>
    </section>
   </div>
   <div className="adv-roadmap"><strong>これから広がる世界</strong><p>100階の先には無限の塔が待っているよ。</p><p>今は無料で1〜{adventureAccess.floorLimit}階、冒険の大地の最初の{adventureAccess.worldLimit}ステージ、精霊育成と既存のゲームを楽しめます。購入や会員登録は不要です。</p></div>
   <button className="adv-sub-button" disabled={busy} onClick={()=>void downloadCurrentLearning().catch(()=>setNotice('学習記録を読み込めません。再読み込みしてください。'))}>学習・冒険データをバックアップ</button>
  </>}
  {view==='profile'&&(()=>{
   const profile=adventureProfile(state,practiceBank,fullSpirits);
   return <div className="adv-records">
    <div className="adv-record-hero"><SpiritPicture id={companion.rule.id} stage={companion.stage} mark={companion.rule.mark} className="adv-record-spirit"/><div><p className="adv-kicker">ADVENTURER RECORD</p><h2>{title}</h2><p>Lv.{level} ・ {save.xp.toLocaleString()} EXP</p><p>仲間：{companion.rule.name}（{spiritStages[companion.stage]}）</p></div></div>
    <div className="adv-record-stats">{[{label:'発見したことば',value:profile.known+' / '+entries.length+'語'},{label:'現在の習得',value:profile.mastered+'語'},{label:'別の日にも正解',value:profile.reviewed+'語'},{label:'試練の塔',value:profile.highest+' / 100階'},{label:'冒険の大地',value:profile.world+' / 36面'},{label:'解決した事件簿',value:profile.cases+' / 4'},{label:'無限の塔',value:profile.endless>100?profile.endless+'階':'未到達'},{label:'学習セッション',value:profile.sessions+'回'}].map(x=><div key={x.label}><small>{x.label}</small><strong>{x.value}</strong></div>)}</div>
    <div className="adv-zone adv-category-progress"><h2>ことばの発見記録</h2>{profile.categories.map(c=><label key={c.id}><span>{categories[c.id]}　{c.known} / {c.total}語</span><progress max={c.total} value={c.known}/></label>)}</div>
    <div className="adv-zone"><h2>冒険の勲章　{profile.earned} / {profile.medals.length}</h2><p className="adv-hint">学びの記録から自動で解放されるよ。これまでの学習も対象。結晶を消費したり、新たな報酬を受け取ったりすることはないよ。</p>
     <div className="adv-medals">{profile.medals.map(m=><article className="adv-medal" key={m.id} data-earned={m.earned?'yes':'no'}><span className="adv-medal-icon" aria-hidden="true">{m.mark}</span><strong>{m.name}</strong><small>{m.earned?'獲得済み':'未獲得'} ・ {Math.min(m.value,m.target)} / {m.target}{m.unit}</small><progress max={m.target} value={Math.min(m.value,m.target)} aria-label={m.name+'の進捗'}/></article>)}</div>
    </div>
    <button className="adv-main-button" onClick={()=>go('home')}>冒険へ戻る</button>
   </div>;
  })()}
  {view==='tower'&&<>
   <div className="adv-tower-banner"><Art picture={adventureArt.tower} className="adv-world-art"/><div><p className="adv-kicker">TOWER OF WORDS</p><h2>空の果てまで、登ろう。</h2><progress max={100} value={highest} aria-label="100階までの到達度"/><small>{highest} / 100階</small></div></div>
   <div className="adv-summary"><div><small>最高到達階</small><strong>{highest} / 100階</strong></div><div><small>次の目標</small><strong>{highest>=adventureAccess.floorLimit?'公開範囲クリア':nextFloor+'階'}</strong></div></div>
   {active&&<button className="adv-main-button" onClick={()=>go('battle')}>進行中の冒険に戻る</button>}
   {highest===100&&<p className="adv-tower-complete" role="status">✦ 100階制覇の証 ・ ことばの達人</p>}
   <p className="adv-hint">5問中4問でクリア。10階ごとのボスは10問中8問。時間制限なし、何度でも挑戦できるよ。</p>
   {zones.map((z,i)=>{const chapterArt=towerArtForFloor(i*10+10);return <div className="adv-zone" key={z.name} style={{borderColor:z.color}}>
    <div className="adv-zone-header"><span className="adv-emblem" style={{color:z.color}} aria-hidden="true">{z.mark}</span><div><strong>{z.name}</strong><small>{i*10+1}〜{i*10+10}階 ・ 守護者：{z.boss}</small></div>{i*10+1>adventureAccess.floorLimit&&<span className="adv-lock">公開準備中</span>}</div>
    {chapterArt?.hall&&chapterArt.guardian&&<div className="adv-tower-zone-art" data-chapter={i+1}><Art picture={chapterArt.hall} className="adv-tower-zone-hall"/><Art picture={chapterArt.guardian} className="adv-tower-zone-guardian"/></div>}
    {i*10+1<=adventureAccess.floorLimit?<div className="adv-floors">{Array.from({length:10},(_,j)=>i*10+j+1).map(n=>{
     const result=save.floors[String(n)],locked=n>unlocked;
     return <button key={n} className={'adv-floor '+(result?.cleared?'adv-cleared':'')+(n%10===0?' adv-boss':'')+(n===unlocked&&!locked&&!result?.cleared?' adv-next-floor':'')} disabled={busy||!!active||locked} aria-label={n+'階'+(locked?' 未解放':result?.cleared?' クリア済み':' 挑戦')} onClick={()=>begin(n)}><strong>{n%10===0?'⚑ ':''}{n}F</strong><small>{result?.cleared?(result.best===result.total?'★★★':'★★'):locked?'未解放':'挑戦'}</small></button>
    })}</div>:<p className="adv-zone-preview">この先には、新しい試練と守護者が待っている。</p>}
   </div>})}
   <div className="adv-zone adv-endless-zone"><div className="adv-zone-header"><span className="adv-emblem" aria-hidden="true">∞</span><div><strong>無限の塔</strong><small>101階から ・ 苦手と復習を組み合わせた試練</small></div>{!canEndless&&<span className="adv-lock">{adventureAccess.hasAccess('tower.endless')?'100階で解放':'公開準備中'}</span>}</div>
     {endlessArt.hall&&endlessArt.guardian&&<div className="adv-tower-zone-art adv-endless-art" aria-label="星巡りの回廊と守護者"><Art picture={endlessArt.hall} className="adv-tower-zone-hall"/><Art picture={endlessArt.guardian} className="adv-tower-zone-guardian"/></div>}
    <p>100階を越えた先へ。間違えたことばや復習が必要なことばを優先して、毎回異なる問題に挑戦するよ。10階ごとに星巡りの守護者が待っている。</p>
    {canEndless&&<><div className="adv-summary"><div><small>最高到達階</small><strong>{endless}F</strong></div><div><small>次の試練</small><strong>{endless<ENDLESS_MAX_FLOOR?endless+1+'F':'最上限到達'}</strong></div></div><button className="adv-main-button" disabled={busy||!!active||endless>=ENDLESS_MAX_FLOOR} onClick={()=>begin(endless+1)}>無限の塔に挑戦　{endless+1}F</button></>}
   </div>
  </>}

  {view==='wardrobe'&&<>
   <div className="adv-summary"><div><small>所持している結晶</small><strong>◆ {save.crystals}</strong></div><div><small>解放した額縁</small><strong>{1+(save.ownedFrames?.length||0)} / {frames.length}</strong></div></div>
   <p className="adv-hint">学習で集めた結晶だけを使うよ。解放した額縁は何度でも無料で変更でき、冒険者マークとことばカードの見た目が変わる。強さや正解率には影響しないよ。</p>
   {active&&<p className="adv-hint">新しい額縁の解放は進行中の冒険が終わってからできるよ。</p>}
   <div className="adv-frame-grid">{frames.map(f=>{
    const ownedFrame=frameOwned(save,f.id),selected=frame.id===f.id;
    return <article className="adv-frame-shop-card" data-frame={f.id} key={f.id}><div className="adv-frame-preview" aria-hidden="true"><span>{f.mark}</span></div><h2>{f.name}</h2><p>{f.description}</p>
     <button className={selected?'adv-sub-button':'adv-main-button'} disabled={busy||selected||(!ownedFrame&&(!!active||save.crystals<f.price))} onClick={()=>void change(old=>ownedFrame?equipFrame(old,f.id):unlockFrame(old,f.id))}>{selected?'装備中':ownedFrame?'装備する':f.price+'結晶で解放'}</button>
    </article>
   })}</div>
   <button className="adv-sub-button" onClick={()=>go('home')}>冒険へ戻る</button>
  </>}
  {view==='world'&&<>
   <div className="adv-summary"><div><small>攻略したステージ</small><strong>{worldDone} / 36</strong></div><div><small>新しいことば</small><strong>221語</strong></div></div>
   <p className="adv-hint">まず絵と意味で6〜7語を学び、5問中4問正解で次のステージへ。再挑戦では、まだ出題されていないことばを優先するよ。各エリアの最後には特別な初回クリア報酬があるよ。</p>
   {active&&<button className="adv-main-button" onClick={()=>go('battle')}>進行中の冒険に戻る</button>}
   {worldRegions.map((region,i)=><div className="adv-zone" key={region.name} style={{borderColor:region.color}}>
    {worldArt[i]&&<Art picture={worldArt[i]!} className="adv-region-art"/>}
    <div className="adv-zone-header"><span className="adv-emblem" style={{color:region.color}} aria-hidden="true">{region.mark}</span><div><strong>{region.name}</strong><small>{region.theme}</small></div>{i*6+1>adventureAccess.worldLimit&&<span className="adv-lock">公開準備中</span>}</div>
    {i*6+1<=adventureAccess.worldLimit?<div className="adv-world-stages">{worldStages.filter(s=>s.region===i).map(s=>{
     const result=save.worldStages?.[String(s.number)],locked=s.number>worldDone+1||s.number>adventureAccess.worldLimit;
     return <button key={s.number} className={'adv-floor '+(result?.cleared?'adv-cleared':!locked?'adv-next-floor':'')} disabled={busy||!!active||locked} onClick={()=>{setLesson(s.number);setLessonIndex(0);go('lesson')}}><strong>ステージ{s.number}</strong><small>{result?.cleared?(result.best===5?'★★★':'★★☆'):locked?'未解放':'学ぶ →'}</small></button>
    })}</div>:<p className="adv-zone-preview">この先には、まだ知らないことばが待っている。</p>}
   </div>)}
  </>}
  {view==='lesson'&&lessonWord&&<>
   {worldArt[lessonStage.region]&&<Art picture={worldArt[lessonStage.region]!} className="adv-lesson-region"/>}
   <div className="adv-lesson-top"><strong>{worldRegions[lessonStage.region].name} ・ ステージ{lesson}</strong><span>{lessonIndex+1} / {lessonStage.entryIds.length}語</span><progress max={lessonStage.entryIds.length} value={lessonIndex+1} aria-label="学習したことば"/></div>
   <div className="adv-paper adv-lesson-card">
    <p className="adv-kicker">{categories[lessonWord.category]}</p><h2><ruby>{lessonWord.word}<rt>{lessonWord.reading}</rt></ruby></h2>
    {lessonWord.images[lessonWord.imageKind]&&<Art key={lessonWord.id} picture={{path:lessonWord.images[lessonWord.imageKind]!,alt:lessonWord.imageAlt}} className="adv-question-art"/>}
    <p><strong>意味</strong>　{lessonWord.easyMeaning}</p><p><strong>使い方</strong>　{lessonWord.example}</p>
   </div>
   <div className="adv-controls"><button className="adv-sub-button" disabled={lessonIndex===0} onClick={()=>setLessonIndex(n=>n-1)}>前のことば</button>{lessonIndex+1<lessonStage.entryIds.length?<button className="adv-main-button" onClick={()=>setLessonIndex(n=>n+1)}>次のことば →</button>:<button className="adv-main-button" disabled={busy||!!active} onClick={()=>begin(null,'mixed',undefined,lesson)}>5問の試練に挑戦！</button>}</div>
   <button className="adv-sub-button" onClick={()=>go('world')}>冒険の大地へ戻る</button>
  </>}
  {view==='spirits'&&<>
   {optionalArt.forest&&<Art picture={optionalArt.forest} className="adv-region-art"/>}
   <div className="adv-spirit-feature"><SpiritPicture id={companion.rule.id} stage={companion.stage} mark={companion.rule.mark} className="adv-spirit-feature-mark"/><h2>{companion.rule.name}</h2><strong>{spiritStages[companion.stage]}</strong><p>{companion.rule.description}</p><div className="adv-spirit-track">{spiritStages.map((name,i)=><span key={name} className={i<=companion.stage?'is-grown':''}>{name}</span>)}</div>
    {companion.next?<div className="adv-spirit-goal"><strong>次の進化まで</strong><label>発見したことば {Math.min(companion.count,companion.next.words)}/{companion.next.words}<progress max={companion.next.words} value={Math.min(companion.count,companion.next.words)}/></label>{companion.next.reviewed>0&&<label>別の日にも正解した語 {Math.min(companion.reviewed,companion.next.reviewed)}/{companion.next.reviewed}<progress max={companion.next.reviewed} value={Math.min(companion.reviewed,companion.next.reviewed)}/></label>}{companion.next.diverse>0&&<label>別の日・別形式でも正解した語 {Math.min(companion.diverse,companion.next.diverse)}/{companion.next.diverse}<progress max={companion.next.diverse} value={Math.min(companion.diverse,companion.next.diverse)}/></label>}</div>:<p>最終進化に到達したよ！</p>}
   </div>
   <p className="adv-hint">塔、冒険、クイズの学習記録で育つよ。遊ばない日があっても弱くならない。結晶やお金を使う必要はないよ。</p>
   <div className="adv-menu">{spirits.map(s=>{const p=spiritProgress(state,practiceBank,s.id,fullSpirits),selected=companion.rule.id===s.id;return <button className={'adv-menu-card adv-spirit-card '+(selected?'is-equipped':'')} key={s.id} disabled={busy||!p.unlocked||selected} onClick={()=>void change(old=>equipSpirit(old,practiceBank,s.id,fullSpirits))}><SpiritPicture id={s.id} stage={p.unlocked?p.stage:1} mark={s.mark} className="adv-emblem adv-spirit-roster-art"/><span><strong>{s.name}</strong><small>{selected?'冒険中 ・ '+spiritStages[p.stage]:p.unlocked?'仲間にする':!fullSpirits?'今後公開予定':p.count+' / '+s.minimum+'語で解放'}</small><small>{s.description}</small></span></button>})}</div>
   <details className="adv-evolution-gallery"><summary>精霊の進化イラストを見る（{spirits.filter(s=>completeSpiritArt(s.id)).length}種類）</summary>
    <p>たまごから最終進化まで。まだ仲間にできない精霊の姿も見ることができるよ。</p>
    {spirits.filter(s=>completeSpiritArt(s.id)).map(s=><section key={s.id} className="adv-evolution-family" aria-label={s.name+'の進化イラスト'}><h3>{s.name}</h3><div className="adv-evolution-grid">{spiritStages.map((stage,i)=><figure key={stage}><SpiritPicture id={s.id} stage={i} mark={s.mark} className="adv-evolution-picture"/><figcaption>{stage}</figcaption></figure>)}</div></section>)}
   </details>
   <button className="adv-main-button" onClick={()=>go('home')}>冒険へ戻る</button>
  </>}
  {view==='detective'&&<>
   <div className="adv-detective-banner">{optionalArt.detective?<Art picture={optionalArt.detective} className="adv-detective-art"/>:<span aria-hidden="true">🔎</span>}<div><h2>ことばの謎を解こう</h2><p>手がかりを読み、ぴったりのことばを推理しよう。</p></div></div>
   <div className="adv-summary"><div><small>解決した事件簿</small><strong>{detectiveCasesList.filter(c=>save.detectiveCases?.[c.id]?.cleared).length} / {detectiveCasesList.length}</strong></div><div><small>初回解決の報酬</small><strong>80 EXP・20結晶</strong></div></div>
   {active&&<button className="adv-main-button" onClick={()=>go('battle')}>進行中の冒険に戻る</button>}
   <div className="adv-menu">{detectiveCasesList.map(c=>{const enabled=c.free||adventureAccess.hasAccess('detective.full'),result=save.detectiveCases?.[c.id];return <button className="adv-menu-card" key={c.id} disabled={busy||!!active||!enabled} onClick={()=>begin(null,'mixed',undefined,undefined,c.id)}><span className="adv-emblem">{c.mark}</span><span><strong>{c.name}</strong><small>{c.detail}</small><small>{result?.cleared?'解決済み ・ '+result.best+'/'+c.total+'問':enabled?c.total+'問中'+c.pass+'問で解決':'公開準備中'}</small></span></button>})}</div>
   <p className="adv-hint">解決しても何度でも挑戦できるよ。正解したことばは図書館と精霊の成長に反映される。</p>
  </>}
  {view==='training'&&<>
   <p className="adv-hint">塔で間違えたことばを練習しよう。修練の正解も学習記録とカードに反映されるよ。</p>
   {active?<button className="adv-main-button" onClick={()=>go('battle')}>進行中の冒険に戻る</button>:<div className="adv-menu"><MenuCard title="苦手特訓" mark="再" detail={wrongCount?wrongCount+'語 ・ 最後に間違えたことば':'今は苦手なことばがありません'} disabled={busy||!wrongCount} onClick={()=>begin(null,'wrong')}/><MenuCard title="今日の復習" mark="日" detail={dueCount?dueCount+'語 ・ 復習時期が来たことば':'今日の復習はありません'} disabled={busy||!dueCount} onClick={()=>begin(null,'due')}/><MenuCard title="5問練習" mark="五" detail="いろいろな問題に挑戦" onClick={()=>begin(null,'mixed')}/></div>}
   <MenuCard title="いつものことば遊び" mark="遊" detail="かるたや神経衰弱で練習" onClick={()=>go('classic')}/>
  </>}
  {view==='collection'&&<>
   <div className="adv-summary"><div><small>発見したことば</small><strong>{owned} / {entries.length}</strong></div><div><small>習得したことば</small><strong>{masteredCount}語</strong></div></div>
   {card?<div className="adv-paper"><button className="adv-paper-back" onClick={()=>setSelectedCard(null)}>← カード一覧</button><h2><ruby>{card.word}<rt>{card.reading}</rt></ruby></h2>{card.images[card.imageKind]&&<Art picture={{path:card.images[card.imageKind]!,alt:card.imageAlt}} className="adv-question-art"/>}<p>{card.meaning}</p><p>{card.example}</p><a href={'#/dictionary/'+card.id}>図鑑で詳しく見る</a></div>:<>
    <div className="adv-filters" role="group" aria-label="カードの種類">{(['all','proverb','yoji','idiom'] as const).map(c=><button key={c} className="adv-sub-button" aria-pressed={filter===c} onClick={()=>setFilter(c)}>{c==='all'?'すべて':categories[c]}</button>)}<button className="adv-sub-button" aria-pressed={onlyOwned} onClick={()=>setOnlyOwned(v=>!v)}>発見済みだけ</button></div>
    <div className="adv-collection">{entries.filter(e=>(filter==='all'||e.category===filter)&&(!onlyOwned||cardRank(state,e.id)>0)).map(e=>{const rank=cardRank(state,e.id),path=e.images[e.imageKind];return <button key={e.id} className="adv-card" disabled={!rank} onClick={()=>setSelectedCard(e.id)}>{rank&&path?<img src={import.meta.env.BASE_URL+path} alt="" loading="lazy"/>:<span className="adv-card-back">?</span>}<strong>{rank?e.word:'未発見'}</strong><small aria-label={rank+'つ星'}>{'★'.repeat(rank)+'☆'.repeat(3-rank)}</small></button>})}</div>
    {onlyOwned&&owned===0&&<p>まだカードがありません。塔やクイズでことばを発見しよう。</p>}
   </>}
  </>}
  {view==='battle'&&(!active?<button className="adv-main-button" onClick={()=>go('tower')}>塔へ戻る</button>:isResult?<>
   <div className={'adv-result '+(pass?'adv-result-clear':'')}><p className="adv-kicker">{current?.boss?'BOSS RESULT':'QUEST RESULT'}</p><h2>{active.kind==='training'?'修練おつかれさま！':pass?(current?.boss?'ボス撃破！':'クリア！'):'もう少し！'}</h2><div className="adv-stars" aria-label={score(active)+'問正解'}>{score(active)===active.questions.length?'★★★':active.kind==='training'?(score(active)>=Math.ceil(active.questions.length*.8)?'★★☆':score(active)>0?'★☆☆':'☆☆☆'):pass?'★★☆':'★☆☆'}</div><p>{score(active)} / {active.questions.length} 問 正解</p><p>{current?(pass?'学習の力で塔を進んだね！':'間違えたことばを修練場で練習しよう。'):currentWorld?(pass?'新しいことばを覚えて、世界が広がったね！':'もう一度学んで挑戦しよう。'):'学習記録に反映したよ。'}</p>
    {reward&&reward.xp!==null&&<div className="adv-reward-panel">{(reward.crystals||0)>0&&<Art picture={adventureArt.chest} className="adv-chest"/>}<div className="adv-reward-stats"><span>獲得EXP <b>＋{reward.xp}</b></span>{reward.crystals!==null&&<span>ことばの結晶 <b>＋{reward.crystals}</b></span>}</div>{reward.gainedLevels>0&&<strong className="adv-level-up">LEVEL UP！　Lv.{reward.level}</strong>}<small>{(reward.crystals||0)>0?'初回クリアの宝箱を獲得！':'報酬・学習記録は保存済みだよ。'}</small></div>}
   </div>
   {victory&&<VictoryCelebration key={active.id} victory={victory} known={owned} level={level}/>}
   {current&&pass&&((!current.endless&&current.floor<adventureAccess.floorLimit)||(canEndless&&current.floor===100)||(current.endless&&canEndless&&current.floor<ENDLESS_MAX_FLOOR))&&<button className="adv-main-button" disabled={busy} onClick={()=>begin(current.floor+1,'mixed',active.id)}>次の階へ挑戦　{current.floor+1}F →</button>}
   {currentWorld&&pass&&currentWorld.number<adventureAccess.worldLimit&&<button className="adv-main-button" disabled={busy} onClick={async()=>{if(await change(s=>closeSession(s,active.id))){setLesson(currentWorld.number+1);setLessonIndex(0);go('lesson')}}}>次のステージで学ぶ →</button>}
   {currentCase&&<button className="adv-main-button" disabled={busy} onClick={()=>begin(null,'mixed',active.id,undefined,currentCase.id)}>同じ事件簿にもう一度挑戦</button>}
   {currentWorld&&!pass&&<button className="adv-main-button" disabled={busy} onClick={()=>begin(null,'mixed',active.id,currentWorld.number)}>もう一度挑戦</button>}
   {currentWorld&&pass&&currentWorld.number===adventureAccess.worldLimit&&<p className="adv-hint">公開中の冒険をクリアしたね！ 精霊を育てたり、試練の塔に挑戦したりしよう。</p>}
   {current&&!pass&&<button className="adv-main-button" disabled={busy} onClick={()=>begin(current.floor,'mixed',active.id)}>もう一度挑戦</button>}
   {current&&pass&&current.floor===adventureAccess.floorLimit&&!canEndless&&<p className="adv-hint">公開中の試練をすべてクリア！ 修練場やカード集めも楽しめるよ。</p>}
   <button className="adv-sub-button" disabled={busy} onClick={async()=>{if(await change(s=>closeSession(s,active.id)))go(resultView)}}>{current?'塔へ戻る':currentWorld?'冒険の大地へ戻る':currentCase?'探偵ギルドへ戻る':'修練場へ戻る'}</button>
   {!pass&&<button className="adv-sub-button" disabled={busy} onClick={async()=>{if(await change(s=>closeSession(s,active.id)))go('training')}}>苦手特訓へ</button>}
   {missedCount>0&&<div className="adv-paper"><h3>復習することば（{missedCount}語）</h3><p className="adv-hint">さっき間違えたことばを、別の問題で確かめよう。{missedCount>5?'一度に最大5語。残りは修練場でも練習できるよ。':''}</p><button className="adv-main-button" disabled={busy} onClick={()=>begin(null,'mixed',active.id,undefined,undefined,true)}>今回のまちがいを復習（{Math.min(5,missedCount)}問）</button>{active.questions.filter((q,i)=>!isCorrect(q,active.answers[i])).map(q=><p key={q.id}>{byId.get(q.entryId)?.word}：{q.explanation}</p>)}</div>}
  </>:<>
   <BattleScene session={active} spec={current} pulse={pulse}/>
   {pulse?.key===active.id+':'+active.cursor&&pulse.levelUp&&<p className="adv-level-flash" role="status">レベルアップ！ Lv.{pulse.level}</p>}
   <QuestionPanel key={active.id+':'+active.cursor} position={active.cursor} q={active.questions[active.cursor]} answer={active.answers[active.cursor]} busy={busy} onAnswer={v=>{void respond(active,v)}}/>
   {active.answers.length>active.cursor&&<button className="adv-main-button" disabled={busy} onClick={()=>void change(s=>advanceSession(s,active.id,active.cursor))}>{active.cursor+1===active.questions.length?'結果を見る':'次の問題へ'}</button>}
   <div className="adv-controls"><button className="adv-sub-button" disabled={busy} onClick={()=>go('home')}>途中で休む（保存済み）</button><button className="adv-sub-button" disabled={busy} onClick={async()=>{if(window.confirm('この挑戦を終了しますか？答えたことばの学習記録は残ります。')&&await change(s=>closeSession(s,active.id,true)))go(resultView)}}>挑戦を終える</button></div>
  </>)}
  {view==='classic'&&<div className="adv-classic"><Games/></div>}
 </section>
}
