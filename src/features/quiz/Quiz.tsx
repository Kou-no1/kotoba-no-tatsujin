import {useEffect,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {categories,entries,levels} from '../../data/catalog';
import {practiceBank} from '../../data/practice';
import {availableCount,buildSession,isCorrect,quizDescriptions,quizLabels,quizTypes,responseLabel,retryQuestions} from '../../engines/quizEngine';
import type {Picture,Question,QuizMode,QuizSettings} from '../../engines/quizEngine';
import {completeSession,ranks} from '../../engines/learning';
import {updateLearning} from '../../storage/learningStore';
import './quiz.css';

type Result={question:Question;value:string;correct:boolean};
const defaults:QuizSettings={category:'all',level:'all',mode:'mixed',count:10};
const categoryOptions=[{value:'all',label:'すべてのことば'},...Object.entries(categories).map(([value,label])=>({value,label}))] as {value:QuizSettings['category'];label:string}[];
const levelOptions=[{value:'all',label:'すべてのレベル'},...Object.entries(levels).map(([value,label])=>({value:Number(value),label}))] as {value:QuizSettings['level'];label:string}[];
const modes:QuizMode[]=['mixed',...quizTypes];

function QuizPicture({picture}:{picture:Picture}){
  const [failed,setFailed]=useState(false);
  return failed?<div className="quiz-picture-fallback" role="img" aria-label={picture.alt}>{picture.alt}</div>:<img src={import.meta.env.BASE_URL+picture.path} alt={picture.alt} onError={()=>setFailed(true)} width={320} height={210}/>;
}

function QuestionView({q,number,total,onAnswer,onNext,onQuit,exam=false}:{q:Question;number:number;total:number;onAnswer:(r:Result)=>void;onNext:()=>void;onQuit:()=>void;exam?:boolean}){
  const [value,setValue]=useState('');
  const [tileIds,setTileIds]=useState<string[]>([]);
  const [response,setResponse]=useState<Result|null>(null);
  const locked=useRef(false);
  const heading=useRef<HTMLHeadingElement>(null);
  const entry=entries.find(e=>e.id===q.entryId)!;
  useEffect(()=>{window.scrollTo(0,0);heading.current?.focus({preventScroll:true})},[]);
  function submit(raw:string){
    if(locked.current||!raw.trim())return;
    locked.current=true;
    const result={question:q,value:raw,correct:isCorrect(q,raw)};
    setResponse(result);onAnswer(result);
  }
  const built=tileIds.map(id=>q.tiles?.find(tile=>tile.id===id)?.char||'').join('');
  function onInputSubmit(event:FormEvent<HTMLFormElement>){event.preventDefault();submit(value)}
  return <section className="quiz-session">
    <div className="quiz-row"><span className="quiz-kicker">{categories[entry.category]} / {quizLabels[q.type]}</span><button type="button" className="quiz-plain" onClick={onQuit}>中止</button></div>
    <div className="quiz-row"><strong>第 {number} 問</strong><span>/ {total} 問</span></div>
    <progress className="quiz-progress" max={total} value={number} aria-label={number+'問目 / '+total+'問'}/>
    <article className="quiz-paper">
      <h2 tabIndex={-1} ref={heading} className="quiz-prompt">{q.prompt}</h2>
      {q.picture&&<figure className="quiz-question-picture"><QuizPicture picture={q.picture}/></figure>}
      {q.display&&<p className={'quiz-display '+(['meaning-word','context','order','image-word'].includes(q.type)?'is-sentence':'')}>{q.display}</p>}
      {q.mode==='choice'&&<div className={'quiz-options '+(q.type==='word-image'?'quiz-image-options':'')} role="group" aria-label="選択肢">
        {q.options.map((opt,i)=>{
          const good=!exam&&response&&opt.id===q.answer;
          const bad=!exam&&response&&!response.correct&&response.value===opt.id;
          return <button key={opt.id} type="button" disabled={!!response} className={'quiz-option'+(good?' is-correct':'')+(bad?' is-wrong':'')} onClick={()=>submit(opt.id)}>
            <span className="quiz-option-no">{i+1}</span>
            {opt.picture?<span className="quiz-option-picture"><QuizPicture key={opt.picture.path} picture={opt.picture}/><span>イラスト {i+1}</span></span>:<span>{opt.label}</span>}
            {good&&<span className="quiz-option-status" aria-label="正解">○</span>}{bad&&<span className="quiz-option-status" aria-label="不正解">×</span>}
          </button>
        })}
      </div>}
      {q.mode==='input'&&<form className="quiz-input" onSubmit={onInputSubmit}>
        <label htmlFor="kanji-answer">漢字を1字入力</label><input id="kanji-answer" value={value} onChange={e=>setValue(e.target.value)} autoComplete="off" spellCheck={false} disabled={!!response} maxLength={12} placeholder="漢字"/>
        <button className="primary" type="submit" disabled={!value.trim()||!!response}>答え合わせ</button>
      </form>}
      {q.mode==='order'&&<div className="quiz-order">
        <div className="quiz-order-answer" aria-label="選んだ漢字">{Array.from({length:4},(_,i)=><button key={i} type="button" disabled={!!response||i>=tileIds.length} aria-label={i<tileIds.length?built[i]+'を取り消す':'空欄'} onClick={()=>setTileIds(ids=>ids.filter((_,j)=>j!==i))}>{built[i]||'□'}</button>)}</div>
        <div className="quiz-order-tiles" role="group" aria-label="並べる漢字">{q.tiles?.map(tile=><button type="button" key={tile.id} disabled={!!response||tileIds.includes(tile.id)} onClick={()=>setTileIds(ids=>[...ids,tile.id])}>{tile.char}</button>)}</div>
        <div className="quiz-actions"><button type="button" className="secondary" disabled={!!response||tileIds.length===0} onClick={()=>setTileIds([])}>やり直す</button><button className="primary" type="button" disabled={!!response||tileIds.length!==4} onClick={()=>submit(built)}>答え合わせ</button></div>
      </div>}
    </article>
    {response&&exam&&<div className="quiz-feedback" role="status"><p>回答を受け付けました。</p><button className="primary quiz-next" onClick={onNext}>{number===total?'結果を見る →':'次の問題へ →'}</button></div>}
    {response&&!exam&&<div className={'quiz-feedback '+(response.correct?'feedback-correct':'feedback-wrong')} role="status">
      <h3>{response.correct?'○ 正解！':'× もう一度覚えよう'}</h3>
      {!response.correct&&<p>あなたの答え：{responseLabel(q,response.value)}</p>}
      <p className="quiz-right-answer">答え：{q.answerText}</p>
      <div className="quiz-feedback-word"><strong>{entry.word}</strong><small>{entry.reading}</small></div>
      <p>{q.explanation}</p>{q.type!=='usage'&&<p className="quiz-caption">例：{entry.example}</p>}
      <button type="button" className="primary quiz-next" onClick={onNext}>{number===total?'結果を見る →':'次の問題へ →'}</button>
    </div>}
  </section>
}

export function Quiz({focusId,reviewScope,rankIndex,onExit}:{focusId:string|null;reviewScope?:string[];rankIndex?:number;onExit?:()=>void}){
  const focus=entries.find(e=>e.id===focusId);
  const scope=focus?[focus.id]:reviewScope;
  const rank=rankIndex===undefined?undefined:ranks[rankIndex];
  const exam=!!rank;
  const [saveStatus,setSaveStatus]=useState<'idle'|'saving'|'saved'|'failed'>('idle');
  const saving=useRef(false),saveTask=useRef<(()=>Promise<unknown>)|null>(null);
  const [settings,setSettings]=useState<QuizSettings>(()=>rank?{...defaults,level:rank.level as QuizSettings['level'],mode:'meaning-word',count:10}:focus?{...defaults,category:focus.category,level:focus.level,count:1}:defaults);
  const [step,setStep]=useState(focus||reviewScope?2:0);
  const [questions,setQuestions]=useState<Question[]>([]);
  const [responses,setResponses]=useState<Result[]>([]);
  const [position,setPosition]=useState(0);
  const [screen,setScreen]=useState<'setup'|'playing'|'result'>('setup');
  const [error,setError]=useState('');
  const [run,setRun]=useState(0);
  const nextLock=useRef(false);
  const setupHeading=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{if(screen==='setup'){window.scrollTo(0,0);setupHeading.current?.focus({preventScroll:true})}},[step,screen]);
  useEffect(()=>{nextLock.current=false},[position,run]);
  const countFor=(mode:QuizMode)=>availableCount(practiceBank,{...settings,mode},scope);
  const count=countFor(settings.mode);
  function start(batch:Question[]){
    if(!batch.length){setError('この条件で出題できる問題がありません。条件を選び直そう。');return}
    setSaveStatus('idle');saveTask.current=null;setQuestions(batch);setResponses([]);setPosition(0);setError('');setRun(v=>v+1);nextLock.current=false;setScreen('playing');
  }
  function begin(requested:number){
    const config={...settings,count:requested};setSettings(config);
    start(buildSession(practiceBank,config,scope));
  }
  function retrySave(){
    if(saving.current||!saveTask.current)return;
    saving.current=true;setSaveStatus('saving');
    void saveTask.current().then(()=>{saveTask.current=null;setSaveStatus('saved')}).catch(()=>setSaveStatus('failed')).finally(()=>{saving.current=false});
  }
  function next(){
    if(nextLock.current)return;
    nextLock.current=true;
    if(position+1>=questions.length){
      setScreen('result');window.scrollTo(0,0);
      const at=new Date().toISOString();
      saveTask.current=()=>updateLearning(old=>{
        const next=completeSession(old,responses,at);
        if(rank&&responses.length===10)return {...next,ranks:[...next.ranks,{rank:rank.index,score:responses.filter(r=>r.correct).length,total:10,at}]};
        return next;
      });retrySave();
    }
    else setPosition(p=>p+1);
  }
  function changeSettings(){if(onExit){onExit();return}setScreen('setup');setStep(focus||reviewScope?2:0);setError('')}
  const wrong=responses.filter(r=>!r.correct);
  const correct=responses.length-wrong.length;
  const rate=responses.length?Math.round(correct/responses.length*100):0;
  const stepNames=['ジャンル','難易度','問題形式','問題数'];
  const titles=['何を練習する？','どのレベルにする？','どんな問題にする？','何問に挑戦する？'];
  return <section className="quiz-root">
    <div className="chapter"><span>第二章</span><h1>{exam?rank!.label+' 練習検定':'ことばクイズ'}</h1></div>
    {focusId&&!focus&&<p className="notice">指定された言葉が見つからなかったため、通常の練習を表示しています。</p>}
    {screen==='setup'&&exam&&<div className="quiz-settings"><h2>{rank!.label}に挑戦</h2><p>10問中9問以上で合格。途中では正誤を表示せず、最後に答え合わせをします。</p><p className="notice">まなびたね独自の練習検定です。公式資格ではありません。教材不足の場合は受検できません。</p><button className="primary" disabled={count<10} onClick={()=>begin(10)}>10問の検定を開始</button>{count<10&&<p>現在の出題可能数：{count}問</p>}<button className="secondary" onClick={changeSettings}>戻る</button></div>}
    {screen==='setup'&&!exam&&<>
      <p className="notice">まなびたね独自の練習クイズ（試用版）。公式検定ではありません。難易度は学習の目安です。</p>
      {reviewScope&&<p className="notice">復習対象：{reviewScope.length}語</p>}
      {focus&&<div className="quiz-focus"><strong>この言葉を練習：{focus.word}</strong><a href="#/quiz">すべての言葉から選ぶ →</a></div>}
      <ol className="quiz-steps" aria-label="設定の手順">{stepNames.map((name,i)=><li key={name} className={i===step?'current':i<step?'done':''} aria-current={i===step?'step':undefined}><span>{i+1}</span>{name}</li>)}</ol>
      <div className="quiz-settings">
        <div className="quiz-row"><h2 ref={setupHeading} tabIndex={-1}>{titles[step]}</h2>{step>(focus||reviewScope?2:0)&&<button className="quiz-plain" onClick={()=>setStep(s=>s-1)}>← 戻る</button>}</div>
        {step===0&&<div className="quiz-menu">{categoryOptions.map(opt=><button key={opt.value} onClick={()=>{setSettings(s=>({...s,category:opt.value,level:'all',mode:'mixed'}));setStep(1)}}><strong>{opt.label}</strong><small>{availableCount(practiceBank,{...defaults,category:opt.value})}語</small><span aria-hidden="true">→</span></button>)}</div>}
        {step===1&&<div className="quiz-menu">{levelOptions.map(opt=>{const n=availableCount(practiceBank,{...settings,level:opt.value,mode:'mixed'});return <button key={opt.value} disabled={!n} onClick={()=>{setSettings(s=>({...s,level:opt.value,mode:'mixed'}));setStep(2)}}><strong>{opt.label}</strong><small>{n}語</small><span aria-hidden="true">→</span></button>})}</div>}
        {step===2&&<div className="quiz-menu quiz-type-menu">{modes.map(mode=>{const n=countFor(mode);return <button key={mode} disabled={!n} onClick={()=>{setSettings(s=>({...s,mode}));setStep(3)}}><strong>{quizLabels[mode]}</strong><small>{quizDescriptions[mode]} / {n}問</small><span aria-hidden="true">{n?'→':'—'}</span></button>})}</div>}
        {step===3&&<><div className="quiz-selection-summary"><span>{settings.category==='all'?'全ジャンル':categories[settings.category]}</span><span>{settings.level==='all'?'全レベル':levels[settings.level]}</span><span>{quizLabels[settings.mode]}</span></div><p>この条件で出題できるのは <strong>{count} 問</strong> だよ。同じ言葉は1回だけ出題します。</p><div className="quiz-menu">
          {[5,10,20,30].filter(n=>n<count).map(n=><button key={n} onClick={()=>begin(n)}><strong>{n}問</strong><small>練習開始</small><span aria-hidden="true">→</span></button>)}
          <button disabled={!count} onClick={()=>begin(count)}><strong>全 {count} 問</strong><small>出題できる問題すべて</small><span aria-hidden="true">→</span></button>
        </div></>}
        {error&&<p role="alert" className="notice">{error}</p>}
      </div>
      <p className="quiz-caption">選択肢には、同ジャンル・近い難易度の言葉を使用する場合があります。問題の結果は練習用です。</p>
    </>}
    {screen==='playing'&&questions[position]&&<QuestionView key={run+':'+position} q={questions[position]} exam={exam} number={position+1} total={questions.length} onAnswer={r=>setResponses(prev=>[...prev,r])} onNext={next} onQuit={()=>{if(window.confirm('練習を中止しますか？ この回の結果は残りません。'))changeSettings()}}/>}
    {screen==='result'&&<div className="quiz-results">
      <div className="quiz-result-hero"><p className="quiz-kicker">{exam?rank!.label+' 練習検定終了':'練習終了'}</p><h2>{exam?(correct>=9&&responses.length===10?'合格！':'もう一度挑戦しよう'):rate===100?'全問正解！':rate>=80?'よくできました！':'おつかれさま！'}</h2><div className="quiz-score"><strong>{correct}</strong><span> / {responses.length} 問正解</span></div><p>正答率 {rate}%</p><progress className="quiz-progress" max={100} value={rate} aria-label={'正答率 '+rate+'%'} /></div>
      {saveStatus==='failed'&&<div className="notice" role="alert"><p>保存できませんでした。結果はこの画面に残っています。記録を消さずに、もう一度保存を試してください。</p><button className="primary" onClick={retrySave}>もう一度保存する</button></div>}
      <div className="quiz-result-actions">{!exam&&wrong.length>0&&<button className="primary" disabled={saveStatus!=='saved'} onClick={()=>start(retryQuestions(wrong.map(r=>r.question)))}>間違えた {wrong.length} 問をもう一度</button>}<button className="secondary" disabled={saveStatus!=='saved'} onClick={()=>begin(settings.count)}>同じ条件で再挑戦</button><button className="secondary" disabled={saveStatus!=='saved'} onClick={changeSettings}>条件を選び直す</button>{saveStatus==='failed'&&<button className="secondary" onClick={()=>{if(window.confirm('今回の結果を保存せず終了しますか？'))changeSettings()}}>保存せず終了する</button>}</div>
      <h3>答え合わせ</h3>
      <div className="quiz-review-list">{responses.map(r=>{
        const e=entries.find(x=>x.id===r.question.entryId)!;
        return <article className="quiz-review" key={r.question.id}><div className="quiz-review-title"><span className={r.correct?'review-good':'review-bad'}>{r.correct?'○':'×'}</span><div><small>{quizLabels[r.question.type]}</small><strong>{e.word}</strong></div><a href={'#/dictionary/'+e.id}>図鑑 →</a></div>{!r.correct&&<p>あなたの答え：{responseLabel(r.question,r.value)}</p>}<p><strong>答え：</strong>{r.question.answerText}</p><p>{r.question.explanation}</p></article>
      })}</div>
      <p className="quiz-caption" role="status">{saveStatus==='saving'?'保存中…':saveStatus==='saved'?'この端末に保存しました':saveStatus==='failed'?'保存の再試行が必要です。':''}</p>{exam&&saveStatus==='saved'&&<a className="secondary" href="#/records">記録・認定証を見る →</a>}
    </div>}
  </section>
}
