import {useEffect,useMemo,useState} from 'react';
import {categories,entries,levels} from '../../data/catalog';
import {practiceBank} from '../../data/practice';
import {availableCount,buildSession,quizLabels,quizTypes} from '../../engines/quizEngine';
import type {Question,QuizMode,QuizSettings} from '../../engines/quizEngine';
import {wrongIds,dueIds} from '../../engines/learning';
import {loadLearning} from '../../storage/learningStore';
import './print.css';

type Source='all'|'selected'|'favorite'|'wrong'|'due';
type Layout='A4 portrait'|'A4 landscape'|'B4 landscape';
function favorites():string[]{try{const v:unknown=JSON.parse(localStorage.getItem('manabitane:kotoba-no-tatsujin:favorites:v1')||'[]');return Array.isArray(v)?v.filter(x=>typeof x==='string'):[]}catch{return []}}
function PImage({path,alt}:{path:string;alt:string}){return <img className="worksheet-image" src={import.meta.env.BASE_URL+path} alt={alt} width={320} height={210}/>}
function PrintQuestion({q,index,ruby}:{q:Question;index:number;ruby:boolean}){
 const entry=entries.find(e=>e.id===q.entryId);
 return <article className="worksheet-question"><p className="worksheet-prompt"><b>{index+1}.</b> {q.prompt}</p>{q.picture&&<PImage {...q.picture}/>}
 {q.display&&<p className="worksheet-display">{ruby&&entry&&q.display===entry.word&&q.type!=='reading'?<ruby>{entry.word}<rt>{entry.reading}</rt></ruby>:q.display}</p>}
 {q.mode==='choice'&&<div className={'worksheet-options '+(q.type==='word-image'?'worksheet-pictures':'')}>{q.options.map((o,i)=><div key={o.id}><b>{i+1}.</b> {o.picture?<PImage {...o.picture}/>:o.label}</div>)}</div>}
 {q.mode==='order'&&<p className="worksheet-tiles">{q.tiles?.map(t=>t.char).join('　')}</p>}
 <p className="worksheet-answer">答え <span/></p></article>;
}
export function PrintMaker({focusId}:{focusId:string|null}){
 const [settings,setSettings]=useState<QuizSettings>({category:'all',level:'all',mode:'mixed',count:10});
 const [source,setSource]=useState<Source>(focusId?'selected':'all');
 const [selected,setSelected]=useState<string[]>(focusId?[focusId]:[]);
 const [saved,setSaved]=useState({favorite:favorites(),wrong:[] as string[],due:[] as string[]});
 const [layout,setLayout]=useState<Layout>('A4 portrait');
 const [vertical,setVertical]=useState(false);
 const [mono,setMono]=useState(true);
 const [ruby,setRuby]=useState(false);
 const [answers,setAnswers]=useState(true);
 const [name,setName]=useState(true);
 const [title,setTitle]=useState('ことばの練習プリント');
 const [search,setSearch]=useState('');
 const [questions,setQuestions]=useState<Question[]>([]);
 const [error,setError]=useState('');
 const [ready,setReady]=useState(false);
 useEffect(()=>{let active=true;loadLearning().then(s=>{if(active)setSaved(v=>({...v,wrong:wrongIds(s),due:dueIds(s)}))});return()=>{active=false}},[]);
 const scope=source==='all'?undefined:source==='selected'?selected:saved[source];
 const count=availableCount(practiceBank,settings,scope);
 const filtered=useMemo(()=>entries.filter(e=>(settings.category==='all'||e.category===settings.category)&&(settings.level==='all'||e.level===settings.level)&&[e.word,e.reading,e.meaning].some(s=>s.includes(search.trim()))),[settings.category,settings.level,search]);
 function generate(){const batch=buildSession(practiceBank,{...settings,count:Math.min(settings.count,count)},scope);setQuestions(batch);setError(batch.length?'':'出題できる問題がありません。条件を変更してください。');setReady(!!batch.length)}
 const perPage=layout==='A4 portrait'?4:6;
 const pages=Array.from({length:Math.ceil(questions.length/perPage)},(_,i)=>questions.slice(i*perPage,(i+1)*perPage));
 async function print(){await Promise.all(Array.from(document.querySelectorAll<HTMLImageElement>('.print-output img')).map(img=>img.decode().catch(()=>undefined)));window.print()}
 const update=(change:Partial<QuizSettings>)=>{setSettings(s=>({...s,...change}));setReady(false)};
 return <section className="print-maker">
 <div className="chapter no-print"><span>第三章</span><h1>プリント工房</h1></div>
 <div className="print-controls no-print">
 <p className="notice">練習教材を作り、ブラウザの印刷画面からPDF保存できます。難易度は独自目安です。</p>
 <div className="workbench-grid">
 <label>ジャンル<select value={settings.category} onChange={e=>update({category:e.target.value as QuizSettings['category']})}><option value="all">すべて</option>{Object.entries(categories).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 <label>難易度<select value={settings.level} onChange={e=>update({level:e.target.value==='all'?'all':Number(e.target.value) as QuizSettings['level']})}><option value="all">すべて</option>{Object.entries(levels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 <label>問題形式<select value={settings.mode} onChange={e=>update({mode:e.target.value as QuizMode})}>{(['mixed',...quizTypes] as QuizMode[]).map(m=><option key={m} value={m}>{quizLabels[m]}</option>)}</select></label>
 <label>出題範囲<select value={source} onChange={e=>{setSource(e.target.value as Source);setReady(false)}}><option value="all">条件に合う全語</option><option value="selected">言葉を指定 ({selected.length})</option><option value="favorite">お気に入り ({saved.favorite.length})</option><option value="wrong">前回間違えた言葉 ({saved.wrong.length})</option><option value="due">復習予定 ({saved.due.length})</option></select></label>
 <label>問題数<select value={settings.count} onChange={e=>update({count:Number(e.target.value)})}>{[5,10,20,30,50,100].map(n=><option key={n}>{n}</option>)}</select></label>
 <label>用紙<select value={layout} onChange={e=>setLayout(e.target.value as Layout)}><option value="A4 portrait">A4縦</option><option value="A4 landscape">A4横</option><option value="B4 landscape">B4横</option></select></label>
 <label className="workbench-wide">タイトル<input value={title} maxLength={60} onChange={e=>setTitle(e.target.value)}/></label>
 </div>
 <div className="workbench-checks"><label><input type="checkbox" checked={mono} onChange={e=>setMono(e.target.checked)}/> 白黒印刷</label><label><input type="checkbox" checked={ruby} onChange={e=>setRuby(e.target.checked)}/> ふりがな（問題に表示する言葉・読み問題を除く）</label><label><input type="checkbox" checked={vertical} onChange={e=>setVertical(e.target.checked)}/> 問題文を縦書き</label><label><input type="checkbox" checked={answers} onChange={e=>setAnswers(e.target.checked)}/> 解答付き</label><label><input type="checkbox" checked={name} onChange={e=>setName(e.target.checked)}/> 名前欄</label></div>
 {source==='selected'&&<div className="print-word-picker"><label>言葉を検索<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="読み・意味でも検索"/></label><div className="quiz-actions"><button className="secondary" onClick={()=>{setSelected([...new Set([...selected,...filtered.map(e=>e.id)])]);setReady(false)}}>表示中をすべて追加</button><button className="secondary" onClick={()=>{setSelected([]);setReady(false)}}>選択解除</button></div><div className="print-word-list">{filtered.map(e=><label key={e.id}><input type="checkbox" checked={selected.includes(e.id)} onChange={()=>{setSelected(old=>old.includes(e.id)?old.filter(v=>v!==e.id):[...old,e.id]);setReady(false)}}/>{e.word}</label>)}</div></div>}
 <p>出題可能：{count}問 ／ 作成予定：{Math.min(count,settings.count)}問</p><div className="quiz-actions"><button className="primary" disabled={!count} onClick={generate}>{ready?'問題を作り直す':'プレビューを作る'}</button><button className="secondary" disabled={!ready} onClick={print}>印刷・PDF保存</button></div>{error&&<p role="alert">{error}</p>}
 </div>
 {ready&&<div className={'print-output '+(mono?'monochrome ':'')+(vertical?'vertical-questions ':'')+(layout==='A4 portrait'?'portrait':'landscape')}>
 <style media="print">{'@page { size: '+(layout.startsWith('B4')?'B4 landscape':layout)+'; margin: 10mm; }'}</style>
 {pages.map((page,i)=><section className="worksheet-page" key={i}><header><h2>{title||'ことばの練習プリント'}</h2><p>まなびたね｜練習教材　{ i+1 } / {pages.length}</p>{name&&<p>名前：＿＿＿＿＿＿＿＿＿＿　日付：＿＿月＿＿日</p>}</header><div className="worksheet-grid">{page.map((q,j)=><PrintQuestion key={q.id} q={q} index={i*perPage+j} ruby={ruby}/>)}</div></section>)}
 {answers&&Array.from({length:Math.ceil(questions.length/15)},(_,p)=><section className="worksheet-page answer-sheet" key={'a'+p}><h2>{title}　解答</h2>{questions.slice(p*15,p*15+15).map((q,i)=><p key={q.id}><b>{p*15+i+1}.</b> {q.mode==='choice'?String(q.options.findIndex(o=>o.id===q.answer)+1)+'　':''}{q.answerText} — {q.explanation}</p>)}</section>)}
 </div>}
 </section>;
}
