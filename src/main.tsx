import React, {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {categories,entries,kankenUrl} from './data/catalog';
import type {Category} from './types';
import {Dictionary} from './features/dictionary/Dictionary';
import {Quiz} from './features/quiz/Quiz';
import './features/dictionary/dictionary.css';
import './styles.css';

type Route = 'home' | 'dictionary' | 'quiz' | 'roadmap';
const routeFromHash = ():Route => {
  const name=location.hash.replace(/^#\/?/,'').split('/')[0];
  return name==='dictionary'||name==='quiz'||name==='roadmap'?name:'home';
};
const categoryEntries=Object.entries(categories) as [Category,string][];
const symbols:Record<Category,string>={proverb:'諺',yoji:'四',idiom:'慣'};
function App(){
  const [route,setRoute]=useState<Route>(routeFromHash);
  const [category,setCategory]=useState<Category|'all'>('all');
  const [entryId,setEntryId]=useState<string|null>(()=>location.hash.match(/^#\/dictionary\/([a-z0-9-]+)$/)?.[1]||null);
  const [quizFocus,setQuizFocus]=useState<string|null>(()=>location.hash.match(/^#\/quiz\/([a-z0-9-]+)$/)?.[1]||null);
  useEffect(()=>{const handler=()=>{setRoute(routeFromHash());setQuizFocus(location.hash.match(/^#\/quiz\/([a-z0-9-]+)$/)?.[1]||null);setEntryId(location.hash.match(/^#\/dictionary\/([a-z0-9-]+)$/)?.[1]||null);if(routeFromHash()!=='dictionary')window.scrollTo(0,0)};window.addEventListener('hashchange',handler);return()=>window.removeEventListener('hashchange',handler)},[]);
  function openCategory(value:Category|'all'){
    setCategory(value);location.hash='/dictionary';window.scrollTo(0,0);
  }
  return <><a href="#main" className="skip" onClick={event=>{event.preventDefault();document.getElementById("main")?.focus()}}>本文へ</a><header className="header"><a className="brand" href="#/home"><span className="seal">詞</span><span><small>まなびたね　国語</small><strong>ことばの達人</strong></span></a><nav aria-label="メインメニュー"><a aria-current={route==='home'?'page':undefined} href="#/home">ホーム</a><a aria-current={route==='dictionary'?'page':undefined} href="#/dictionary">図鑑</a><a aria-current={route==='quiz'?'page':undefined} href="#/quiz">クイズ</a><a aria-current={route==='roadmap'?'page':undefined} href="#/roadmap">これから</a></nav></header>
  <main id="main" tabIndex={-1}>
  {route==='home'&&<><section className="hero"><div><span className="eyebrow">絵でわかる。ことばが身につく。</span><h1>ことばを知る。<br/>世界が広がる。</h1><p>ことわざ、四字熟語、慣用句。<br/>日本語の豊かな世界を、ひとつずつ。</p><button className="primary" onClick={()=>openCategory('all')}>絵で覚える図鑑をひらく →</button><p className="micro">開発版 0.3 / 収録 {entries.length} 語（教材編集中）</p></div><img src="./hero.svg" alt="猿、うさぎ、だるまを描いた、かるた風のオリジナル挿絵"/></section>
  <section><div className="chapter"><span>第一章</span><h2>ことばを学ぶ</h2></div><div className="category-grid">{categoryEntries.map(([c,name])=><button className="category" key={c} onClick={()=>openCategory(c)}><span className={'category-mark '+c}>{symbols[c]}</span><strong>{name}</strong><small>{c==='proverb'?'昔から伝わる知恵':c==='yoji'?'四つの漢字に込めた意味':'日常に息づく表現'}</small><span aria-hidden="true" className="arrow">→</span></button>)}</div></section>
  <section><div className="chapter"><span>第二章</span><h2>力を試す</h2></div><a className="quiz-home-link" href="#/quiz"><span><strong>ことばクイズ</strong><small>絵・意味・穴埋めなど、11形式に挑戦</small></span><span aria-hidden="true">→</span></a><div className="planned">{['ことば検定','暗記カード','プリント工房'].map(n=><div key={n}><strong>{n}</strong><small>開発予定</small></div>)}</div></section>
  <section className="series"><div className="chapter"><span>関連教材</span><h2>漢字も、ことばも。</h2></div><a className="related" href={kankenUrl}><span className="category-mark">漢</span><span><strong>漢検まなび帖</strong><small>4〜10級の漢字を読み書き・ドリルで練習</small></span><span aria-hidden="true">→</span></a><div className="ehon"><strong>ことばのえほん</strong><p>水彩の絵でことばに出会う、幼児・親子のためのシリーズ。印刷カードとともに準備中。</p></div></section></>}
  {route==='dictionary'&&<Dictionary category={category} setCategory={setCategory} entryId={entryId}/>}
  {route==='quiz'&&<Quiz key={quizFocus||'all'} focusId={quizFocus}/>}
  {route==='roadmap'&&<section><div className="chapter"><span>開発計画</span><h1>これからのことばの達人</h1></div><ol className="roadmap">{['基盤・デザイン（実装済み）','図鑑・初期70語・オリジナル挿絵（実装済み）','クイズエンジン（今回）','プリント工房','検定・学習記録・復習','ことばのえほん','note印刷教材','1,500語への拡充・応用ゲーム'].map(n=><li key={n}>{n}</li>)}</ol><p>難易度は独自の学習目安です。日本漢字能力検定の公式級・出題範囲とは別です。</p></section>}
  </main><footer><a href="https://manabitane.jp/">まなびたね</a> / ことばの達人　開発版 0.3</footer></>
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
if(import.meta.env.PROD && 'serviceWorker' in navigator){window.addEventListener('load',()=>{navigator.serviceWorker.register('./sw.js').catch(()=>{/* オフライン機能が利用できなくても学習を続けられる */})});}
