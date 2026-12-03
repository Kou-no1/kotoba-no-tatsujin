import {useEffect,useMemo,useRef,useState} from 'react';
import {categories,entries,kankenUrl,levels} from '../../data/catalog';
import type {Category,Entry,Level} from '../../types';
import {findEntries,kanaGroups} from './search';

type CategoryFilter=Category|'all';
const categoryEntries=Object.entries(categories) as [Category,string][];
const levelEntries=Object.entries(levels).map(([k,v])=>[Number(k) as Level,v] as const);
const favoriteKey='manabitane:kotoba-no-tatsujin:favorites:v1';
const validIds=new Set(entries.map(e=>e.id));
function readFavorites():string[]{
  try{const value:unknown=JSON.parse(localStorage.getItem(favoriteKey)||'[]');
    return Array.isArray(value)?[...new Set(value.filter((id):id is string=>typeof id==='string'&&validIds.has(id)))]:[];
  }catch{return []}
}
function illustration(entry:Entry){return entry.images[entry.imageKind]||''}
function Art({entry,large=false}:{entry:Entry;large?:boolean}){
  if(!illustration(entry))return <div className={'dictionary-art text-only-art'+(large?' detail-art':'')}><strong>{entry.word}</strong><small>文字教材・挿絵準備中</small></div>;
  return <img className={large?'dictionary-art detail-art':'dictionary-art'} src={import.meta.env.BASE_URL+illustration(entry)} alt={entry.imageAlt} width={320} height={210} loading={large?'eager':'lazy'} decoding="async"/>;
}
function Favorite({saved,onClick,label}:{saved:boolean;onClick:()=>void;label:string}){
  return <button type="button" className="favorite-button" aria-label={label+(saved?'のお気に入りを解除':'をお気に入りに登録')} aria-pressed={saved} onClick={onClick}><span aria-hidden="true">{saved?'★':'☆'}</span><span>{saved?'登録済み':'お気に入り'}</span></button>
}
export function Dictionary({category,setCategory,entryId}:{category:CategoryFilter;setCategory:(v:CategoryFilter)=>void;entryId:string|null}){
  const [level,setLevel]=useState<Level|'all'>('all');
  const [search,setSearch]=useState('');
  const [tag,setTag]=useState('');
  const [kana,setKana]=useState('');
  const [favoritesOnly,setFavoritesOnly]=useState(false);
  const [favorites,setFavorites]=useState<string[]>(readFavorites);
  const [saveError,setSaveError]=useState(false);
  const [simple,setSimple]=useState(false);
  const listScroll=useRef(0);
  const heading=useRef<HTMLHeadingElement>(null);
  const previousEntry=useRef<string|null>(null);
  const selected=entries.find(e=>e.id===entryId);
  const allTags=useMemo(()=>[...new Set(entries.filter(e=>category==='all'||e.category===category).flatMap(e=>e.tags))].sort((a,b)=>a.localeCompare(b,'ja')),[category]);
  const filtered=useMemo(()=>findEntries(entries,{category,level,search,tag,kana,favoritesOnly},favorites),[category,level,search,tag,kana,favoritesOnly,favorites]);
  useEffect(()=>{if(tag&&!allTags.includes(tag))setTag('')},[allTags,tag]);
  useEffect(()=>{
    if(entryId){window.scrollTo(0,0);heading.current?.focus({preventScroll:true});}
    else if(previousEntry.current){requestAnimationFrame(()=>window.scrollTo(0,listScroll.current));}
    previousEntry.current=entryId;
  },[entryId]);
  function toggle(id:string){
    const next=favorites.includes(id)?favorites.filter(v=>v!==id):[...favorites,id];
    setFavorites(next);
    try{localStorage.setItem(favoriteKey,JSON.stringify(next));setSaveError(false)}catch{setSaveError(true)}
  }
  function clear(){setCategory('all');setLevel('all');setSearch('');setTag('');setKana('');setFavoritesOnly(false)}
  function rememberPosition(){listScroll.current=window.scrollY}
  function relatedWords(words:string[]){
    return <div className="related-words">{words.map(word=>{
      const match=entries.find(e=>e.word===word);
      return match?<a key={word} href={'#/dictionary/'+match.id}>{word} →</a>:<span key={word}>{word}</span>;
    })}</div>
  }
  return <section>
    <div className="chapter"><span>第一章</span><h1>ことば図鑑</h1></div>
    <p className="notice">収録 {entries.length} 語｜教材は編集中です。難易度は独自の学習目安で、受験・漢検の公式範囲ではありません。</p>
    {saveError&&<p role="status" className="notice">端末に保存できませんでした。今回の表示中のみお気に入りを保持します。</p>}
    {entryId?(selected?<article className="detail">
      <div className="dictionary-topline"><a className="secondary" href="#/dictionary">← 一覧へ戻る</a><Favorite label={selected.word} saved={favorites.includes(selected.id)} onClick={()=>toggle(selected.id)}/></div>
      <div className="eyebrow">{categories[selected.category]} / {levels[selected.level]}</div>
      <p className="reading detail-reading">{selected.reading}</p>
      <h2 ref={heading} tabIndex={-1} className="dictionary-heading">{selected.word}</h2>
      <figure className="dictionary-figure"><Art entry={selected} large/><figcaption>{!illustration(selected)?'文字教材（挿絵は準備中）':selected.imageKind==='literal'?'言葉を絵にしたイラスト':'使う場面のイラスト'}</figcaption></figure>
      <div className="meaning"><div className="dictionary-topline"><strong>意味</strong><button className="secondary easy-button" aria-pressed={simple} onClick={()=>setSimple(v=>!v)}>{simple?'ふつうの説明':'やさしい説明'}</button></div><p>{simple?selected.easyMeaning:selected.meaning}</p></div>
      <h3>使い方・例文</h3><p className="example">{selected.example}</p>
      {!!selected.origin&&<><h3>由来</h3><p>{selected.origin}</p></>}
      {selected.synonyms.length>0&&<><h3>似た意味・関連する言葉</h3>{relatedWords(selected.synonyms)}</>}
      {selected.antonyms.length>0&&<><h3>反対の意味の言葉</h3>{relatedWords(selected.antonyms)}</>}
      <h3>テーマ</h3><div className="related-words">{selected.tags.map(t=><a key={t} href="#/dictionary" onClick={()=>{clear();setTag(t)}}>{t} →</a>)}</div>
      <a className="primary dictionary-quiz-link" href={'#/quiz/'+selected.id}>この言葉を練習する →</a><a className="secondary dictionary-print-link" href={'#/print/'+selected.id}>プリントに追加 →</a>
      {selected.category==='yoji'&&<a className="secondary kanken-link" href={kankenUrl}>漢字の読み書きは漢検まなび帖へ →</a>}
    </article>:<div className="notice">その言葉は見つかりませんでした。<a href="#/dictionary">図鑑に戻る</a></div>):<>
      <label className="search">ことばを探す<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="言葉・読み方・意味・テーマ"/></label>
      <h2 className="filter-title">ジャンル</h2>
      <div className="filters" role="group" aria-label="ジャンル">{([['all','すべて'],...categoryEntries] as [CategoryFilter,string][]).map(([c,n])=><button aria-pressed={category===c} key={c} onClick={()=>setCategory(c)}>{n} <small>{c==='all'?entries.length:entries.filter(e=>e.category===c).length}</small></button>)}</div>
      <h2 className="filter-title">難易度</h2>
      <div className="filters" role="group" aria-label="難易度">{([['all','全レベル'],...levelEntries] as [Level|'all',string][]).map(([l,n])=><button aria-pressed={level===l} key={l} onClick={()=>setLevel(l)}>{n}</button>)}</div>
      <h2 className="filter-title">五十音索引</h2>
      <div className="filters kana-filters" role="group" aria-label="五十音索引"><button aria-pressed={!kana} onClick={()=>setKana('')}>全</button>{kanaGroups.map(([k])=><button key={k} aria-pressed={kana===k} onClick={()=>setKana(k)}>{k}</button>)}</div>
      <details className="theme-filter" open={tag?true:undefined}><summary>テーマから探す{tag?'：'+tag:''}</summary><div className="filters"><button aria-pressed={!tag} onClick={()=>setTag('')}>全テーマ</button>{allTags.map(t=><button key={t} aria-pressed={tag===t} onClick={()=>setTag(t)}>{t}</button>)}</div></details>
      <div className="dictionary-topline"><p className="dictionary-count" role="status">{filtered.length} 語 / {entries.length} 語</p><button className="secondary" aria-pressed={favoritesOnly} onClick={()=>setFavoritesOnly(v=>!v)}>★ お気に入り {favorites.length}</button><button className="reset-filter" onClick={clear}>条件をリセット</button></div>
      <div className="illustrated-list">{filtered.map(e=><article className="illustrated-entry" key={e.id}>
        <a className="entry-link" href={'#/dictionary/'+e.id} onClick={rememberPosition}><Art entry={e}/><span className="entry-tag">{categories[e.category]}・{levels[e.level]}</span><strong>{e.word}</strong><small className="entry-reading">{e.reading}</small><span className="entry-meaning">{e.meaning}</span></a>
        <Favorite label={e.word} saved={favorites.includes(e.id)} onClick={()=>toggle(e.id)}/>
      </article>)}</div>
      {filtered.length===0&&<p className="notice">見つかりませんでした。条件を変えてみよう。</p>}
    </>}
  </section>
}
