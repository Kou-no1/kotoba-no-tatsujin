import React, {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {categories,entries,kankenUrl} from './data/catalog';
import type {Category} from './types';
import {Dictionary} from './features/dictionary/Dictionary';
import {Quiz} from './features/quiz/Quiz';
import {PrintMaker} from './features/print/PrintMaker';
import {Exam,Records} from './features/learning/Records';
import {Ehon,Cards} from './features/ehon/Ehon';
import {Games} from './features/games/Games';
import './features/dictionary/dictionary.css';
import art from './data/art.json';
import './styles.css';

type Route = 'home' | 'dictionary' | 'quiz' | 'print' | 'exam' | 'records' | 'ehon' | 'cards' | 'games' | 'roadmap';
const routeFromHash = ():Route => {
  const name=location.hash.replace(/^#\/?/,'').split('/')[0];
  return (['dictionary','quiz','print','exam','records','ehon','cards','games','roadmap'].includes(name)?name:'home') as Route;
};
const categoryEntries=Object.entries(categories) as [Category,string][];
const symbols:Record<Category,string>={proverb:'諺',yoji:'四',idiom:'慣'};
function App(){
  const [route,setRoute]=useState<Route>(routeFromHash);
  const [category,setCategory]=useState<Category|'all'>('all');
  const [entryId,setEntryId]=useState<string|null>(()=>location.hash.match(/^#\/dictionary\/([a-z0-9-]+)$/)?.[1]||null);
  const [printFocus,setPrintFocus]=useState<string|null>(()=>location.hash.match(/^#\/print\/([a-z0-9-]+)$/)?.[1]||null);
  const [quizFocus,setQuizFocus]=useState<string|null>(()=>location.hash.match(/^#\/quiz\/([a-z0-9-]+)$/)?.[1]||null);
  useEffect(()=>{const handler=()=>{setRoute(routeFromHash());setPrintFocus(location.hash.match(/^#\/print\/([a-z0-9-]+)$/)?.[1]||null);setQuizFocus(location.hash.match(/^#\/quiz\/([a-z0-9-]+)$/)?.[1]||null);setEntryId(location.hash.match(/^#\/dictionary\/([a-z0-9-]+)$/)?.[1]||null);if(routeFromHash()!=='dictionary')window.scrollTo(0,0)};window.addEventListener('hashchange',handler);return()=>window.removeEventListener('hashchange',handler)},[]);
  function openCategory(value:Category|'all'){
    setCategory(value);location.hash='/dictionary';window.scrollTo(0,0);
  }
  return <><a href="#main" className="skip" onClick={event=>{event.preventDefault();document.getElementById("main")?.focus()}}>本文へ</a><header className="header"><a className="brand" href="#/home"><span className="seal">詞</span><span><small>まなびたね　国語</small><strong>ことばの達人</strong></span></a><nav aria-label="メインメニュー"><a aria-current={route==='home'?'page':undefined} href="#/home">ホーム</a><a aria-current={route==='dictionary'?'page':undefined} href="#/dictionary">図鑑</a><a aria-current={route==='quiz'?'page':undefined} href="#/quiz">クイズ</a><a aria-current={route==='print'?'page':undefined} href="#/print">印刷</a><a aria-current={route==='records'?'page':undefined} href="#/records">記録</a><a aria-current={route==='games'?'page':undefined} href="#/games">遊び</a></nav></header>
  <main id="main" tabIndex={-1}>
  {route==='home'&&<><section className="hero"><div><span className="eyebrow">絵でわかる。ことばが身につく。</span><h1>ことばを知る。<br/>世界が広がる。</h1><p>ことわざ、四字熟語、慣用句。<br/>日本語の豊かな世界を、ひとつずつ。</p><button className="primary" onClick={()=>openCategory('all')}>絵で覚える図鑑をひらく →</button><button type="button" className="mb-share" data-share-url="https://manabitane.jp/kotoba-no-tatsujin/" data-share-title="ことばの達人" data-share-kind="material" hidden>この教材を共有</button><p className="micro">開発版 0.8.2 / 収録 {entries.length} 語（教材編集中）</p></div><img src={import.meta.env.BASE_URL+art.hero} alt="猿、うさぎ、だるまを描いた、かるた風のオリジナル挿絵"/></section>
  <section><div className="chapter"><span>第一章</span><h2>ことばを学ぶ</h2></div><div className="category-grid">{categoryEntries.map(([c,name])=><button className="category" key={c} onClick={()=>openCategory(c)}><span className={'category-mark '+c}>{symbols[c]}</span><strong>{name}</strong><small>{c==='proverb'?'昔から伝わる知恵':c==='yoji'?'四つの漢字に込めた意味':'日常に息づく表現'}</small><span aria-hidden="true" className="arrow">→</span></button>)}</div></section>
  <section><div className="chapter"><span>第二章</span><h2>力を試す</h2></div><a className="quiz-home-link" href="#/quiz"><span><strong>ことばクイズ</strong><small>絵・意味・穴埋めなど、11形式に挑戦</small></span><span aria-hidden="true">→</span></a><div className="home-feature-grid">{[{t:'ことば検定',s:'12級から名人へ（練習検定）',r:'exam',n:'検'},{t:'プリント工房',s:'問題・解答の印刷とPDF保存',r:'print',n:'刷'},{t:'ことば遊び',s:'暗記カード・かるた・神経衰弱・物語',r:'games',n:'遊'},{t:'学習の記録',s:'復習・習得率・認定証',r:'records',n:'録'}].map(v=><a key={v.r} className="home-feature" href={'#/'+v.r}><span className="feature-mark">{v.n}</span><span><strong>{v.t}</strong><small>{v.s}</small></span><span aria-hidden="true">→</span></a>)}</div></section>
  <section className="series"><div className="chapter"><span>関連教材</span><h2>漢字も、ことばも。</h2></div><a className="related" href={kankenUrl}><span className="category-mark">漢</span><span><strong>漢検まなび帖</strong><small>4〜10級の漢字を読み書き・ドリルで練習</small></span><span aria-hidden="true">→</span></a><a className="ehon home-ehon-link" href="#/ehon"><strong>ことばのえほん →</strong><p>8テーマ、やさしい絵とことばの親子学習。読み上げ・声かけつき。</p></a><a className="secondary home-card-link" href="#/cards">保護者・先生向け：印刷カード工房 →</a></section></>}
  {route==='dictionary'&&<Dictionary category={category} setCategory={setCategory} entryId={entryId}/>}
  {route==='quiz'&&<Quiz key={quizFocus||'all'} focusId={quizFocus}/>}
  {route==='print'&&<PrintMaker key={printFocus||'all'} focusId={printFocus}/>}
  {route==='exam'&&<Exam/>}
  {route==='records'&&<Records/>}
  {route==='ehon'&&<Ehon/>}
  {route==='cards'&&<Cards/>}
  {route==='games'&&<Games/>}
  {route==='roadmap'&&<section><div className="chapter"><span>開発計画</span><h1>これからのことばの達人</h1></div><ol className="roadmap">{['基盤・デザイン','図鑑・オリジナル挿絵','クイズエンジン','プリント工房（実装）','練習検定・学習記録・復習（実装）','ことばのえほん（8テーマ196枚）','note印刷教材（カード工房・販売原稿）','語彙拡充（221語）・応用ゲーム（実装）・1,500語へ継続整備'].map(n=><li key={n}>{n}</li>)}</ol><p>難易度は独自の学習目安です。日本漢字能力検定の公式級・出題範囲とは別です。</p></section>}
  </main><footer><a href="https://manabitane.jp/">まなびたね</a> / ことばの達人　開発版 0.8.2 ／ <a href="#/roadmap">開発状況</a></footer></>
}
class AppErrorBoundary extends React.Component<React.PropsWithChildren, {failed:boolean}>{
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true}}
  componentDidCatch(error:Error,info:React.ErrorInfo){console.error('ことばの達人の起動・描画エラー',error,info.componentStack)}
  render(){
    if(this.state.failed)return <main className="notice" role="alert" style={{maxWidth:600,margin:'10vh auto',padding:24}}><h1 style={{fontSize:28}}>ことばの達人</h1><p>画面の表示中にエラーが発生しました。学習記録は削除せず、ホームに戻るか再読み込みしてください。</p><div style={{display:'flex',gap:12,flexWrap:'wrap'}}><button className="primary" onClick={()=>{location.hash='/home';location.reload()}}>ホームに戻る</button><button className="secondary" onClick={()=>location.reload()}>再読み込み</button></div></main>;
    return this.props.children;
  }
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><AppErrorBoundary><App/></AppErrorBoundary></React.StrictMode>);
if(import.meta.env.PROD && 'serviceWorker' in navigator){window.addEventListener('load',()=>{navigator.serviceWorker.register('./sw.js').catch(()=>{/* オフライン機能が利用できなくても学習を続けられる */})});}
