import React, {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {categories,entries,kankenUrl,levels} from './data/catalog';
import type {Category,Entry,Level} from './types';
import './styles.css';

type Route = 'home' | 'dictionary' | 'roadmap';
const routeFromHash = ():Route => {
  const name=location.hash.replace(/^#\/?/,'');
  return name==='dictionary'||name==='roadmap'?name:'home';
};
const categoryEntries=Object.entries(categories) as [Category,string][];
const levelEntries=Object.entries(levels).map(([k,v])=>[Number(k) as Level,v] as const);
const symbols:Record<Category,string>={proverb:'諺',yoji:'四',idiom:'慣'};
function App(){
  const [route,setRoute]=useState<Route>(routeFromHash);
  const [category,setCategory]=useState<Category|'all'>('all');
  const [level,setLevel]=useState<Level|'all'>('all');
  const [search,setSearch]=useState('');
  const [selected,setSelected]=useState<Entry|null>(null);
  useEffect(()=>{const handler=()=>{setRoute(routeFromHash());setSelected(null);window.scrollTo(0,0)};window.addEventListener('hashchange',handler);return()=>window.removeEventListener('hashchange',handler)},[]);
  function openCategory(value:Category|'all'){
    setCategory(value);setLevel('all');setSearch('');setSelected(null);location.hash='/dictionary';
  }
  const filtered=entries.filter(e=>(category==='all'||e.category===category)&&(level==='all'||e.level===level)&&[e.word,e.reading,e.meaning,...e.tags].join(' ').includes(search.trim())).sort((a,b)=>a.reading.localeCompare(b.reading,'ja'));
  return <><a href="#main" className="skip" onClick={event=>{event.preventDefault();document.getElementById("main")?.focus()}}>本文へ</a><header className="header"><a className="brand" href="#/home"><span className="seal">詞</span><span><small>まなびたね　国語</small><strong>ことばの達人</strong></span></a><nav aria-label="メインメニュー"><a aria-current={route==='home'?'page':undefined} href="#/home">ホーム</a><a aria-current={route==='dictionary'?'page':undefined} href="#/dictionary">図鑑</a><a aria-current={route==='roadmap'?'page':undefined} href="#/roadmap">これから</a></nav></header>
  <main id="main" tabIndex={-1}>
  {route==='home'&&<><section className="hero"><div><span className="eyebrow">絵でわかる。ことばが身につく。</span><h1>ことばを知る。<br/>世界が広がる。</h1><p>ことわざ、四字熟語、慣用句。<br/>日本語の豊かな世界を、ひとつずつ。</p><button className="primary" onClick={()=>openCategory('all')}>図鑑の試作をひらく →</button><p className="micro">開発版 0.1 / サンプル12語（教材確認前）</p></div><img src="./hero.svg" alt="猿、うさぎ、だるまを描いた、かるた風のオリジナル挿絵"/></section>
  <section><div className="chapter"><span>第一章</span><h2>ことばを学ぶ</h2></div><div className="category-grid">{categoryEntries.map(([c,name])=><button className="category" key={c} onClick={()=>openCategory(c)}><span className={'category-mark '+c}>{symbols[c]}</span><strong>{name}</strong><small>{c==='proverb'?'昔から伝わる知恵':c==='yoji'?'四つの漢字に込めた意味':'日常に息づく表現'}</small><span aria-hidden="true" className="arrow">→</span></button>)}</div></section>
  <section><div className="chapter"><span>第二章</span><h2>力を試す</h2></div><div className="planned">{['イラストクイズ','ことば検定','暗記カード','プリント工房'].map(n=><div key={n}><strong>{n}</strong><small>開発予定</small></div>)}</div></section>
  <section className="series"><div className="chapter"><span>関連教材</span><h2>漢字も、ことばも。</h2></div><a className="related" href={kankenUrl}><span className="category-mark">漢</span><span><strong>漢検まなび帖</strong><small>4〜10級の漢字を読み書き・ドリルで練習</small></span><span aria-hidden="true">→</span></a><div className="ehon"><strong>ことばのえほん</strong><p>水彩の絵でことばに出会う、幼児・親子のためのシリーズ。印刷カードとともに準備中。</p></div></section></>}
  {route==='dictionary'&&<section><div className="chapter"><span>第一章</span><h1>ことば図鑑</h1></div><p className="notice">設計検証用の12語です。教材・イラストの確認を終えた語から、正式な出題を開始します。</p>{selected?<article className="detail"><button className="secondary" onClick={()=>setSelected(null)}>← 一覧へ戻る</button><div className="eyebrow">{categories[selected.category]} / {levels[selected.level]}</div><h2>{selected.word}</h2><p className="reading">{selected.reading}</p><div className="meaning"><strong>意味</strong><p>{selected.meaning}</p></div><h3>使い方</h3><p>{selected.example}</p>{selected.synonyms.length>0&&<><h3>似た意味のことば</h3><p>{selected.synonyms.join('・')}</p></>}{selected.category==='yoji'&&<a className="secondary" href={kankenUrl}>漢字の読み書きは漢検まなび帖へ →</a>}</article>:<><label className="search">ことばを探す<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="言葉・読み方・意味・テーマ"/></label><div className="filters" aria-label="分類">{([['all','すべて'],...categoryEntries] as [Category|'all',string][]).map(([c,n])=><button aria-pressed={category===c} key={c} onClick={()=>setCategory(c)}>{n}</button>)}</div><div className="filters" aria-label="難易度">{([['all','全レベル'],...levelEntries] as [Level|'all',string][]).map(([l,n])=><button aria-pressed={level===l} key={l} onClick={()=>setLevel(l)}>{n}</button>)}</div><p className="micro" aria-live="polite">{filtered.length}語</p><div className="entry-list">{filtered.map(e=><button key={e.id} onClick={()=>setSelected(e)}><span className="entry-tag">{categories[e.category]}・{levels[e.level]}</span><strong>{e.word}</strong><small>{e.reading}</small><span>{e.meaning}</span></button>)}</div>{filtered.length===0&&<p>見つかりませんでした。条件を変えてみよう。</p>}</>}</section>}
  {route==='roadmap'&&<section><div className="chapter"><span>開発計画</span><h1>これからのことばの達人</h1></div><ol className="roadmap">{['基盤・デザイン（今回）','図鑑・初期70語・オリジナル挿絵','クイズエンジン','プリント工房','検定・学習記録・復習','ことばのえほん','note印刷教材','1,500語への拡充・応用ゲーム'].map(n=><li key={n}>{n}</li>)}</ol><p>難易度は独自の学習目安です。日本漢字能力検定の公式級・出題範囲とは別です。</p></section>}
  </main><footer><a href="https://manabitane.jp/">まなびたね</a> / ことばの達人　開発版 0.1</footer></>
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
if(import.meta.env.PROD && 'serviceWorker' in navigator){window.addEventListener('load',()=>{navigator.serviceWorker.register('./sw.js').catch(()=>{/* オフライン機能が利用できなくても学習を続けられる */})});}
