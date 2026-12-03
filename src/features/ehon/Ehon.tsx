import {useEffect,useState} from 'react';
import raw from '../../data/ehon.json';
import './ehon.css';
export type EhonCard={id:string;word:string;prompt:string;image:string;alt:string};
export type Theme={id:string;title:string;description:string;cards:EhonCard[]};
export const themes=raw as Theme[];
function say(text:string){
 if(!('speechSynthesis' in window))return false;
 try{window.speechSynthesis.cancel();const speech=new SpeechSynthesisUtterance(text);speech.lang='ja-JP';speech.rate=.85;window.speechSynthesis.speak(speech);return true}catch{return false}
}
function CardArt({card}:{card:EhonCard}){return <img src={import.meta.env.BASE_URL+card.image} alt={card.alt} width={320} height={200}/>}
export function Ehon(){
 const [themeId,setThemeId]=useState<string|null>(null);
 const [index,setIndex]=useState(0);
 const [notice,setNotice]=useState('');
 const theme=themes.find(t=>t.id===themeId);
 const card=theme?.cards[index];
 useEffect(()=>()=>{if('speechSynthesis' in window)window.speechSynthesis.cancel()},[]);
 function move(i:number){if(!theme)return;if('speechSynthesis' in window)window.speechSynthesis.cancel();setIndex(Math.max(0,Math.min(i,theme.cards.length-1)));setNotice('')}
 return <section className="ehon-world">
 <header className="ehon-heading"><span>まなびたね　はじめてのことば</span><h1>ことばのえほん</h1><p>みて、はなして、ことばがそだつ。</p></header>
 {!theme?<><h2>どの えほんを よむ？</h2><div className="ehon-themes">{themes.map(t=><button key={t.id} onClick={()=>{setThemeId(t.id);setIndex(0);setNotice('')}}><CardArt card={t.cards[0]}/><strong>{t.title}</strong><small>{t.cards.length} の ことば</small></button>)}</div><details className="ehon-parent"><summary>おうちの方・先生へ</summary><p>カードを見ながら、お子さんと身近なものや体験を話してみてください。読み上げは端末の日本語音声を使います。音声がない端末では読み上げられないことがあります。</p><a className="secondary" href="#/cards">印刷カード・使い方（保護者向け）</a></details></>:card&&<div className="ehon-reader">
 <div className="ehon-reader-top"><button className="secondary" onClick={()=>{setThemeId(null);setNotice('')}}>← えほんを えらぶ</button><span>{index+1} / {theme.cards.length}</span></div>
 <p className="ehon-theme-title">{theme.title}</p><div className="ehon-page"><CardArt card={card}/><h2>{card.word}</h2><button className="ehon-voice" onClick={()=>setNotice(say(card.word)?'':'この端末では読み上げを利用できません。')}>♪ きいてみる</button></div>
 <div className="ehon-reader-nav"><button disabled={index===0} onClick={()=>move(index-1)}>← まえ</button><button disabled={index===theme.cards.length-1} onClick={()=>move(index+1)}>つぎ →</button></div><p className="ehon-progress"><progress value={index+1} max={theme.cards.length}/></p>{notice&&<p role="status">{notice}</p>}
 <details className="ehon-parent"><summary>おうちの方へ・声かけ</summary><p>{card.prompt}</p><p>答えを決めつけず、お子さんの言葉を待ってみましょう。</p></details>
 </div>}</section>
}
export function Cards(){
 const [themeId,setThemeId]=useState(themes[0].id);
 const [sample,setSample]=useState(true);
 const [prompt,setPrompt]=useState(false);
 const [perPage,setPerPage]=useState(4);
 const theme=themes.find(t=>t.id===themeId)!;
 const cards=sample?theme.cards.slice(0,6):theme.cards;
 const pages=Array.from({length:Math.ceil(cards.length/perPage)},(_,i)=>cards.slice(i*perPage,(i+1)*perPage));
 async function print(){await Promise.all(Array.from(document.querySelectorAll<HTMLImageElement>('.ehon-print-output img')).map(img=>img.decode().catch(()=>undefined)));window.print()}
 return <section className="ehon-world cards-world">
 <header className="ehon-heading no-print"><span>保護者・教員向け</span><h1>ことばのえほん　カード工房</h1><p>おうちや教室で、切って遊べるカードを作ろう。</p></header>
 <div className="learning-panel no-print"><div className="workbench-grid"><label>テーマ<select value={themeId} onChange={e=>setThemeId(e.target.value)}>{themes.map(t=><option key={t.id} value={t.id}>{t.title}（{t.cards.length}枚）</option>)}</select></label><label>A4縦・1ページ<select value={perPage} onChange={e=>setPerPage(Number(e.target.value))}><option value={4}>4枚</option><option value={6}>6枚</option></select></label><label>収録範囲<select value={sample?'sample':'full'} onChange={e=>setSample(e.target.value==='sample')}><option value="sample">おためし6枚</option><option value="full">テーマ全カード</option></select></label></div>
 <div className="workbench-checks"><label><input type="checkbox" checked={prompt} onChange={e=>setPrompt(e.target.checked)}/> 保護者向け声かけを載せる</label></div><p>全{cards.length}枚・{pages.length}ページ。印刷画面でA4・倍率100%・背景のグラフィックを選び、PDF保存できます。</p><button className="primary" onClick={print}>印刷・PDF保存</button><p className="quiz-caption">使い方：絵を見て言葉を言う、同じテーマのカードを並べる、反対の言葉を組にする。幼児の誤飲を防ぐため、切り取りは大人が行い、保護者と一緒に遊びましょう。</p></div>
 <div className="ehon-print-output"><style media="print">{'@page { size: A4 portrait; margin: 9mm; }'}</style>
 {pages.map((page,i)=><section className={'ehon-card-page cards-'+perPage} key={i}><div className="ehon-card-grid">{page.map(card=><article key={card.id} className="ehon-print-card"><small>{theme.title}　{card.id.split('-').slice(-1)[0]}</small><CardArt card={card}/><h2>{card.word}</h2>{prompt&&<p>{card.prompt}</p>}<small>まなびたね</small></article>)}</div><p className="ehon-page-number">{theme.title}　{i+1} / {pages.length}</p></section>)}
 </div></section>
}
