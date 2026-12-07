import {useEffect,useState} from 'react';
import type {CSSProperties} from 'react';
import {categories,entries,levels} from '../../data/catalog';
import {dueIds,emptyLearning,localDay,mastered,nextRank,ranks,validLearning,wrongIds} from '../../engines/learning';
import type {Learning} from '../../engines/learning';
import {downloadCurrentLearning,downloadRecovery,loadLearning,updateLearning} from '../../storage/learningStore';
import {Quiz} from '../quiz/Quiz';
import './learning.css';
function useLearning(){
 const [state,setState]=useState<Learning>(emptyLearning);
 const [loading,setLoading]=useState(true),[loadError,setLoadError]=useState('');
 function refresh(){return loadLearning().then(s=>{setState(s);setLoadError('')}).catch(()=>setLoadError('学習記録を安全に読み込めません。元の記録は上書きしていません。'))}
 useEffect(()=>{let active=true;loadLearning().then(s=>{if(active){setState(s);setLoading(false)}}).catch(()=>{if(active){setLoadError('学習記録を安全に読み込めません。元の記録は上書きしていません。');setLoading(false)}});return()=>{active=false}},[]);
 return {state,setState,loading,loadError,refresh};
}
function RecoveryPanel({message}:{message:string}){
 const [notice,setNotice]=useState('');
 return <div className="learning-panel no-print" role="alert"><h2>学習記録を保護しています</h2><p>{message}</p><p>ブラウザのデータを削除せず、再読み込みを試してください。解決しない場合は復旧用データを書き出してください（通常のバックアップとは形式が異なります）。</p><div className="learning-actions"><button className="primary" onClick={()=>location.reload()}>再読み込み</button><button className="secondary" onClick={()=>void downloadRecovery().then(()=>setNotice('復旧用ファイルの書き出しを開始しました。')).catch(()=>setNotice('復旧用データを取得できませんでした。'))}>復旧用データを書き出す</button></div><p role="status">{notice}</p></div>;
}
export function Exam(){
 const {state,loading,loadError,refresh}=useLearning();
 const [selected,setSelected]=useState<number|null>(null);
 const unlocked=nextRank(state);
 const exit=()=>{setSelected(null);void refresh()};
 if(selected!==null)return <Quiz key={selected} focusId={null} rankIndex={selected} onExit={exit}/>;
 return <section className="learning-page"><div className="chapter"><span>第四章</span><h1>ことば検定</h1></div><p className="notice">独自の練習検定。12級から名人まで、10問中9問正解で合格。現在は各レベル共通問題プールで、級ごとの細かな難度差は今後整備します。</p>{loading?<p>記録を読み込み中…</p>:loadError?<RecoveryPanel message={loadError}/>:<div className="rank-list">{ranks.map(rank=>{
 const passed=state.ranks.some(r=>r.rank===rank.index&&r.score>=9&&r.total===10);
 return <button key={rank.index} disabled={rank.index>unlocked} className={'rank-item '+(passed?'passed':'')} onClick={()=>setSelected(rank.index)}><span className="rank-seal">{rank.label}</span><span><strong>{rank.label}</strong><small>{rank.level==='all'?'総合':levels[rank.level as keyof typeof levels]} · {passed?'合格済み':rank.index===unlocked?'挑戦できます':'前の級に合格すると解放'}</small></span><span>{passed?'○':rank.index===unlocked?'→':'🔒'}</span></button>
 })}</div>}</section>
}
export function Records(){
 const {state,setState,loading,loadError,refresh}=useLearning();
 const [review,setReview]=useState<string[]|null>(null);
 const [notice,setNotice]=useState('');
 const [certificate,setCertificate]=useState<number|null>(null);
 const [name,setName]=useState('');
 const all=Object.values(state.words);
 const attempts=all.reduce((n,p)=>n+p.attempts,0),correct=all.reduce((n,p)=>n+p.correct,0);
 const done=entries.filter(e=>state.words[e.id]&&mastered(state.words[e.id])).length;
 const due=dueIds(state).filter(id=>entries.some(e=>e.id===id)),wrong=wrongIds(state).filter(id=>entries.some(e=>e.id===id));
 const passed=ranks.filter(r=>state.ranks.some(a=>a.rank===r.index&&a.score>=9&&a.total===10));
 const exit=()=>{setReview(null);void refresh()};
 async function restore(file:File|undefined){
   if(!file)return;
   try{if(file.size>5_000_000)throw Error('大きすぎるファイル');const data:unknown=JSON.parse(await file.text());if(!validLearning(data))throw Error('記録形式が違います');if(!window.confirm('現在の学習記録をこのバックアップで置き換えますか？'))return;setState(await updateLearning(()=>data));setNotice('学習記録を復元しました。')}catch{setNotice('読み込めませんでした。元の記録は変更していません。')}
 }
 if(review)return <Quiz focusId={null} reviewScope={review} onExit={exit}/>;
 return <section className="learning-page"><div className="chapter no-print"><span>第五章</span><h1>学習の記録</h1></div>
 {loading?<p>記録を読み込み中…</p>:loadError?<RecoveryPanel message={loadError}/>:<>
 <div className="learning-metrics no-print">{[['習得した語',done+' / '+entries.length],['正答率',attempts?Math.round(correct/attempts*100)+'%':'—'],['練習回数',state.sessions+'回']].map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>
 <p className="quiz-caption no-print">習得：異なる日・異なる出題形式で正解し、連続正答が2回以上。復習日は正答に応じ1・3・7・14・30日後、誤答で1日後に戻します。</p>
 <div className="learning-panel no-print"><h2>今日の復習</h2><div className="learning-actions"><button className="primary" disabled={!due.length} onClick={()=>setReview(due)}>復習予定 {due.length}語</button><button className="secondary" disabled={!wrong.length} onClick={()=>setReview(wrong)}>最後に間違えた {wrong.length}語</button><a className="secondary" href="#/print">復習プリントを作る</a></div></div>
 <div className="learning-panel no-print"><h2>ジャンル別の習得</h2>{Object.entries(categories).map(([c,label])=>{const subset=entries.filter(e=>e.category===c);const n=subset.filter(e=>state.words[e.id]&&mastered(state.words[e.id])).length;return <div key={c}><p>{label}　{n} / {subset.length}</p><progress className="quiz-progress" value={n} max={subset.length}/></div>})}</div>
 <div className="learning-panel no-print"><h2>認定証</h2><p>練習検定の合格記録 {passed.length} / {ranks.length}</p>{passed.length? <div className="learning-actions">{passed.map(r=><button className="secondary" key={r.index} onClick={()=>setCertificate(r.index)}>{r.label} 認定証</button>)}</div>:<a className="secondary" href="#/exam">練習検定に挑戦 →</a>}</div>
 {certificate!==null&&<div className="certificate-wrap"><div className="no-print learning-actions"><label>お名前 <input value={name} onChange={e=>setName(e.target.value)} maxLength={40}/></label><button className="primary" onClick={()=>window.print()}>認定証を印刷・PDF保存</button><button className="secondary" onClick={()=>setCertificate(null)}>閉じる</button></div><div className="certificate" style={{'--rank-color':['#a78346','#537c8c','#253c57','#a4473f','#775889'][Math.min(4,Math.floor(certificate/3))]} as CSSProperties}><p>まなびたね</p><h2>ことば検定 認定証</h2><div className="certificate-rank">{ranks[certificate].label}</div><h3>{name.trim()||'挑戦者'} 様</h3><p>独自の練習検定に合格したことを認定します。</p><p>{localDay(new Date(state.ranks.filter(r=>r.rank===certificate&&r.score>=9).slice(-1)[0]?.at||Date.now()))}</p><small>まなびたね　ことばの達人（公式資格ではありません）</small></div></div>}
 <div className="learning-panel no-print"><h2>学習した言葉</h2>{entries.filter(e=>state.words[e.id]).sort((a,b)=>state.words[b.id].last.localeCompare(state.words[a.id].last)).map(e=>{const p=state.words[e.id];return <div className="learning-word" key={e.id}><a href={'#/dictionary/'+e.id}>{e.word}</a><span>{p.correct}/{p.attempts} 正解・復習 {p.due}</span></div>})}{!attempts&&<p>クイズを練習すると、ここに記録されます。</p>}</div>
 <div className="learning-panel no-print"><h2>学習記録のバックアップ</h2><p>学習記録と冒険の進み具合はこのブラウザに保存します。端末を変える前にJSONを書き出してください。お気に入りは別保存です。</p><div className="learning-actions"><button className="secondary" onClick={()=>void downloadCurrentLearning().then(()=>setNotice('最新の学習記録を書き出しました。')).catch(()=>setNotice('学習記録を読み込めません。再読み込みしてください。'))}>JSONを書き出す</button><label className="secondary">JSONを読み込む<input type="file" accept=".json,application/json" onChange={e=>{restore(e.target.files?.[0]);e.target.value=''}}/></label></div><p role="status">{notice}</p></div>
 </>}
 </section>
}
