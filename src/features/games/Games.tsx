import {useEffect,useRef,useState} from 'react';
import {categories,entries,levels} from '../../data/catalog';
import type {Entry,Category,Level} from '../../types';
import {practiceBank} from '../../data/practice';
import {buildSession,shuffle} from '../../engines/quizEngine';
import type {Question} from '../../engines/quizEngine';
import storiesRaw from '../../data/stories.json';
import comicsRaw from '../../data/comics.json';
import artRaw from '../../data/art.json';
const replacementArt=artRaw as {hero:string;stories:Record<string,string>;comicPanels:Record<string,string>};
import './games.css';

type Game='flash'|'karuta'|'memory'|'comic'|'story';
type Story={id:string;word:string;reading:string;source:string;story:string;meaning:string;example:string;art:string};
type Comic={entryId:string;panels:string[][];options:string[]};
const stories=storiesRaw as Story[],comics=comicsRaw as Comic[];
const byId=new Map(entries.map(e=>[e.id,e]));
const menu: {id:Game;name:string;detail:string}[]=[
 {id:'flash',name:'暗記カード',detail:'言葉と意味をめくって覚える'},
 {id:'karuta',name:'ことばかるた',detail:'意味に合う言葉をすばやく選ぶ'},
 {id:'memory',name:'ことば神経衰弱',detail:'言葉と意味のペアを見つける'},
 {id:'comic',name:'4コマものがたり',detail:'イラストと場面から言葉を考える'},
 {id:'story',name:'故事成語の物語',detail:'昔の物語と言葉の由来を知る'}
];
function EntryArt({entry}:{entry:Entry}){
 const path=entry.images[entry.imageKind];
 return path?<img src={import.meta.env.BASE_URL+path} alt={entry.imageAlt}/>:null
}
function Flash({pool}:{pool:Entry[]}){
 const [list,setList]=useState(()=>shuffle(pool));const [index,setIndex]=useState(0);const [flipped,setFlipped]=useState(false);const [known,setKnown]=useState<string[]>([]);
 const e=list[index];
 if(!e)return <div className="game-board"><h2>おつかれさま！</h2><p>覚えた {known.length} / {list.length} 語</p><button className="primary" onClick={()=>{setList(shuffle(list.filter(x=>!known.includes(x.id))));setIndex(0);setKnown([]);setFlipped(false)}} disabled={known.length===list.length}>まだの言葉だけ復習</button><button className="secondary" onClick={()=>{setList(shuffle(pool));setIndex(0);setKnown([]);setFlipped(false)}}>最初から</button></div>;
 return <div className="game-board"><div className="quiz-row"><span>{index+1} / {list.length}</span><span>覚えた {known.length} 語</span></div><button className="flash-card" onClick={()=>setFlipped(v=>!v)}>{!flipped?<><small>{categories[e.category]}</small><strong>{e.word}</strong><span>{e.reading}</span><small>タップして意味を見る</small></>:<><EntryArt entry={e}/><strong>{e.meaning}</strong><p>{e.example}</p><small>タップして表に戻る</small></>}</button><div className="quiz-actions"><button className="secondary" disabled={!flipped} onClick={()=>{setIndex(i=>i+1);setFlipped(false)}}>まだ覚えていない</button><button className="primary" disabled={!flipped} onClick={()=>{setKnown(v=>[...v,e.id]);setIndex(i=>i+1);setFlipped(false)}}>覚えた！</button></div></div>
}
function Karuta({pool}:{pool:Entry[]}){
 const make=()=>buildSession(practiceBank,{category:'all',level:'all',mode:'meaning-word',count:10},pool.map(e=>e.id));
 const [batch,setBatch]=useState<Question[]>(make),[i,setI]=useState(0),[answer,setAnswer]=useState<string|null>(null),[score,setScore]=useState(0);
 const q=batch[i];
 if(!q)return <div className="game-board"><h2>{batch.length?'結果':'出題できる言葉がありません'}</h2><p>{score} / {batch.length} 問正解</p><button className="primary" onClick={()=>{setBatch(make());setI(0);setAnswer(null);setScore(0)}}>もう一度</button></div>;
 return <div className="game-board"><div className="quiz-row"><strong>第{i+1}問 / {batch.length}</strong><span>正解 {score}</span></div><p className="game-meaning">{q.display}</p><div className="karuta-grid">{q.options.map(o=><button key={o.id} disabled={answer!==null} className={answer!==null&&o.id===q.answer?'game-good':answer===o.id?'game-bad':''} onClick={()=>{setAnswer(o.id);if(o.id===q.answer)setScore(s=>s+1)}}><strong>{o.label}</strong></button>)}</div>{answer!==null&&<><p role="status">{answer===q.answer?'正解！':'正解は '+q.answerText}</p><button className="primary" onClick={()=>{setI(v=>v+1);setAnswer(null)}}>次へ</button></>}</div>
}
type MemoryTile={id:string;entryId:string;face:string;kind:'word'|'meaning'};
function Memory({pool}:{pool:Entry[]}){
 const make=()=>shuffle(shuffle(pool).slice(0,6).flatMap(e=>[{id:e.id+'-w',entryId:e.id,face:e.word,kind:'word' as const},{id:e.id+'-m',entryId:e.id,face:e.meaning,kind:'meaning' as const}]));
 const [tiles,setTiles]=useState<MemoryTile[]>(make),[open,setOpen]=useState<string[]>([]),[matched,setMatched]=useState<string[]>([]),[moves,setMoves]=useState(0);
 const timer=useRef<number|null>(null);
 useEffect(()=>()=>{if(timer.current!==null)window.clearTimeout(timer.current)},[]);
 function pick(t:MemoryTile){
  if(open.length===2||open.includes(t.id)||matched.includes(t.id))return;
  const next=[...open,t.id];setOpen(next);
  if(next.length===2){setMoves(v=>v+1);const first=tiles.find(x=>x.id===next[0])!;if(first.entryId===t.entryId&&first.kind!==t.kind){setMatched(v=>[...v,...next]);setOpen([])}else timer.current=window.setTimeout(()=>{setOpen([]);timer.current=null},1000)}
 }
 function restart(){if(timer.current!==null)window.clearTimeout(timer.current);timer.current=null;setTiles(make());setOpen([]);setMatched([]);setMoves(0)}
 return <div className="game-board"><div className="quiz-row"><strong>{matched.length/2} / {tiles.length/2} 組</strong><span>{moves} 回</span></div><p>言葉と意味を1枚ずつめくろう。</p><div className="memory-grid">{tiles.map((t,i)=>{const face=open.includes(t.id)||matched.includes(t.id);return <button key={t.id} className={(face?'memory-face':'memory-back')+(matched.includes(t.id)?' game-good':'')} disabled={matched.includes(t.id)||open.includes(t.id)||open.length===2} aria-label={face?t.face:'カード '+(i+1)} onClick={()=>pick(t)}>{face?<><small>{t.kind==='word'?'言葉':'意味'}</small><span>{t.face}</span></>:<span>詞</span>}</button>})}</div>{matched.length===tiles.length&&<p role="status">全部のペアが見つかったね！</p>}<button className="secondary" onClick={restart}>カードを配り直す</button></div>
}
function StoryArt({kind}:{kind:string}){
 if(kind.startsWith('illustrations/')||kind.startsWith('stories/'))return <img className="story-art" src={import.meta.env.BASE_URL+kind} alt="故事成語の場面"/>;
 return <svg className="story-art" viewBox="0 0 320 180" role="img" aria-label="物語のイメージ"><rect width="320" height="180" rx="6" fill="#f1e5ca"/>
 {kind==='shield'?<><path d="M54 32L127 32L127 104Q90 146 54 104Z" fill="#a8b2ad" stroke="#253c57" strokeWidth="3"/><path d="M168 142L270 42" stroke="#775b43" strokeWidth="7"/><path d="M264 29L285 26L282 47L270 57L254 42Z" fill="#899ba2" stroke="#253c57" strokeWidth="2"/></>:kind==='snake'?<><path d="M54 112Q70 42 138 90T231 87Q264 74 263 55" fill="none" stroke="#6d8671" strokeWidth="17" strokeLinecap="round"/><ellipse cx="264" cy="48" rx="19" ry="15" fill="#6d8671"/><circle cx="272" cy="44" r="2" fill="#253c57"/><path d="M110 76L99 48M161 109L154 141M214 100L231 125" stroke="#b94a40" strokeWidth="5" strokeLinecap="round"/></>:kind==='steps'?<>{[0,1,2,3,4,5,6].map(i=><g key={i} transform={'translate('+(39+i*37)+' '+(68+(i%2)*30)+') rotate(30)'}><ellipse cy="8" rx="9" ry="14" fill="#936846"/><circle cy="-10" r="4" fill="#936846"/></g>)}<path d="M40 148H286" stroke="#253c57" strokeWidth="3"/><path d="M272 138L287 148L272 158" fill="none" stroke="#253c57" strokeWidth="3"/></>:kind==='sky'?<><ellipse cx="160" cy="58" rx="104" ry="30" fill="#9bb3bd"/><path d="M36 110Q160 77 284 110L284 153H36Z" fill="#9da98b"/><circle cx="160" cy="118" r="19" fill="#efc49c" stroke="#253c57"/><path d="M154 137H166L184 167H136Z" fill="#253c57"/><path d="M153 124Q160 118 167 124" fill="none" stroke="#253c57" strokeWidth="2"/></>:kind==='clam'?<><path d="M75 125Q70 74 133 68Q177 70 192 120Z" fill="#caa78d" stroke="#253c57" strokeWidth="3"/><path d="M78 126H192" stroke="#253c57" strokeWidth="4"/><ellipse cx="230" cy="52" rx="31" ry="19" fill="#a4b5bc" stroke="#253c57"/><path d="M205 58L162 102L222 66Z" fill="#d9ab50" stroke="#253c57"/><path d="M18 132Q60 112 106 132T194 132T302 132" fill="none" stroke="#87a5b5" strokeWidth="7"/></>:kind==='horse'?<><ellipse cx="160" cy="92" rx="59" ry="30" fill="#936846" stroke="#253c57"/><path d="M107 103L92 144M151 113L151 153M195 111L211 147M114 81L98 38L67 28L55 54L88 71L103 110" fill="none" stroke="#936846" strokeWidth="15" strokeLinecap="round"/><path d="M216 86Q249 70 252 107" fill="none" stroke="#253c57" strokeWidth="6"/></>:<><rect x="87" y="26" width="143" height="128" fill="#fff8e8" stroke="#a68e69" strokeWidth="2"/>{[0,1,2,3].map(i=><path key={i} d={'M110 '+(49+i*23)+'H210'} stroke="#a6a4a0" strokeWidth="3"/>)}<path d="M210 131L266 44" stroke="#936846" strokeWidth="9" strokeLinecap="round"/><path d="M205 145L212 130L218 135Z" fill="#253c57"/></>}
 </svg>
}
function Stories(){
 const [selected,setSelected]=useState<string|null>(null);
 const s=stories.find(x=>x.id===selected);
 return s?<article className="game-board story-detail"><button className="secondary" onClick={()=>setSelected(null)}>← 物語一覧</button><h2>{s.word}</h2><p className="reading">{s.reading}</p><StoryArt kind={replacementArt.stories[s.id]||s.art}/><h3>むかしの物語</h3><p>{s.story}</p><h3>意味</h3><p>{s.meaning}</p><h3>使い方</h3><p>{s.example}</p><p className="quiz-caption">典拠：{s.source}（原典・伝承をもとにした独自の要約）</p></article>:<div className="story-grid">{stories.map(s=><button key={s.id} onClick={()=>setSelected(s.id)}><StoryArt kind={replacementArt.stories[s.id]||s.art}/><strong>{s.word}</strong><small>{s.reading}</small></button>)}</div>
}
function Panel({kind,entry}:{kind:string;entry:Entry}){
 if(kind==='answer')return <EntryArt entry={entry}/>;
 const tree=<><path d="M85 138V60" stroke="#936846" strokeWidth="15"/><circle cx="84" cy="53" r="33" fill="#6d8671"/><path d="M85 75H139" stroke="#936846" strokeWidth="10"/></>;
 const human=(x:number,y:number,rotate=0)=><g transform={'translate('+x+' '+y+') rotate('+rotate+')'}><circle cy="-22" r="17" fill="#efc49c" stroke="#343c43"/><rect x="-17" y="-4" width="34" height="28" rx="8" fill="#253c57"/><path d="M-12 24L-16 45M12 24L16 45M-17 3L-27 17M17 3L27 17" stroke="#343c43" strokeWidth="5" strokeLinecap="round"/><circle cx="-5" cy="-24" r="2" fill="#343c43"/><circle cx="5" cy="-24" r="2" fill="#343c43"/></g>;
 const rabbit=(x:number,y:number)=><g transform={'translate('+x+' '+y+')'}><ellipse cy="16" rx="20" ry="15" fill="#fff8e8" stroke="#343c43"/><ellipse cx="-8" cy="-22" rx="6" ry="18" fill="#fff8e8" stroke="#343c43"/><ellipse cx="8" cy="-22" rx="6" ry="18" fill="#fff8e8" stroke="#343c43"/><circle r="17" fill="#fff8e8" stroke="#343c43"/><circle cx="-6" cy="-2" r="2" fill="#343c43"/><circle cx="6" cy="-2" r="2" fill="#343c43"/></g>;
 const monkey=(x:number,y:number,r=0)=><g transform={'translate('+x+' '+y+') rotate('+r+')'}><ellipse cy="17" rx="20" ry="17" fill="#936846"/><circle cx="-19" cy="-6" r="9" fill="#936846"/><circle cx="19" cy="-6" r="9" fill="#936846"/><circle r="20" fill="#936846"/><ellipse cy="1" rx="14" ry="13" fill="#efc49c"/><circle cx="-5" cy="-3" r="2" fill="#343c43"/><circle cx="5" cy="-3" r="2" fill="#343c43"/><path d="M15 22Q48 32 45 4" fill="none" stroke="#936846" strokeWidth="5"/></g>;
 const bag=<><rect x="125" y="69" width="65" height="61" rx="5" fill="#d9ab50" stroke="#343c43" strokeWidth="2"/><path d="M142 69V54Q158 34 174 54V69" fill="none" stroke="#343c43" strokeWidth="4"/></>;
 return <svg viewBox="0 0 240 150" role="img" aria-label="場面イラスト"><rect width="240" height="150" fill="#f4e8d0" rx="4"/><path d="M12 137H228" stroke="#b9aa8e" strokeWidth="2"/>
 {kind==='tree'||kind==='climb'||kind==='fall'?<>{tree}{monkey(kind==='fall'?172:126,kind==='tree'?105:kind==='climb'?55:98,kind==='fall'?38:0)}</>:kind==='rabbits'?<>{rabbit(75,90)}{rabbit(174,90)}</>:kind==='chase'||kind==='split'?<>{rabbit(38,91)}{rabbit(205,91)}{human(120,92)}<path d="M100 49L65 49M140 49L175 49" stroke="#b94a40" strokeWidth="4"/></>:['coin','coins','pile','price'].includes(kind)?<>{Array.from({length:kind==='coin'?1:kind==='coins'?4:kind==='price'?6:12},(_,i)=><ellipse key={i} cx={kind==='coin'?120:46+(i%6)*30} cy={kind==='pile'?60+Math.floor(i/6)*34:85} rx="12" ry="19" fill="#d9ab50" stroke="#936846" strokeWidth="2"/>)}{kind==='price'&&<text x="120" y="35" textAnchor="middle" fontSize="18" fill="#253c57">1,500円</text>}</>:kind==='bag'||kind==='bagwalk'?<>{human(69,89)}{bag}</>:kind==='walk'?<>{human(120,91,-10)}<path d="M37 127H75M165 127H210" stroke="#6d8671" strokeWidth="3"/></>:kind==='done'?<>{human(75,92)}{human(165,92)}<path d="M100 42L114 55L145 25" fill="none" stroke="#6d8671" strokeWidth="7"/></>:<>{human(120,93)}<path d="M163 35Q196 15 214 37" fill="none" stroke="#b94a40" strokeWidth="3"/></>}
 </svg>
}
function Comics(){
 const [index,setIndex]=useState(0),[response,setResponse]=useState<string|null>(null);
 const c=comics[index],entry=byId.get(c.entryId)!;
 return <div className="game-board"><div className="quiz-row"><strong>{index+1} / {comics.length}</strong><span>4コマものがたり</span></div><div className="comic-grid">{c.panels.map(([caption,kind],i)=><article key={i}><small>{i+1}</small>{replacementArt.comicPanels[c.entryId+':'+i]?<img src={import.meta.env.BASE_URL+replacementArt.comicPanels[c.entryId+':'+i]} alt={caption}/>:<Panel kind={kind} entry={entry}/>}<p>{caption}</p></article>)}</div><h3>この物語に合う言葉は？</h3><div className="karuta-grid">{c.options.map(id=><button key={id} disabled={response!==null} className={response!==null&&id===c.entryId?'game-good':response===id?'game-bad':''} onClick={()=>setResponse(id)}>{byId.get(id)?.word}</button>)}</div>{response!==null&&<><p role="status">{response===entry.id?'正解！':'正解は '+entry.word}　{entry.meaning}</p><button className="primary" onClick={()=>{setIndex(i=>(i+1)%comics.length);setResponse(null)}}>次の物語 →</button></>}</div>
}
export function Games(){
 const [game,setGame]=useState<Game|null>(null),[category,setCategory]=useState<Category|'all'>('all'),[level,setLevel]=useState<Level|'all'>('all');
 const pool=entries.filter(e=>(category==='all'||e.category===category)&&(level==='all'||e.level===level));
 return <section className="games-page"><div className="chapter"><span>第六章</span><h1>ことば遊び</h1></div>
 {!game?<><div className="workbench-grid"><label>ジャンル<select value={category} onChange={e=>setCategory(e.target.value as Category|'all')}><option value="all">すべて</option>{Object.entries(categories).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>難易度<select value={level} onChange={e=>setLevel(e.target.value==='all'?'all':Number(e.target.value) as Level)}><option value="all">すべて</option>{Object.entries(levels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label></div><p>{pool.length}語から練習します。物語は固定教材です。</p><div className="quiz-menu">{menu.map(m=><button key={m.id} disabled={!pool.length&&!['comic','story'].includes(m.id)} onClick={()=>setGame(m.id)}><strong>{m.name}</strong><small>{m.detail}</small><span>→</span></button>)}</div></>:<><div className="quiz-row"><button className="secondary" onClick={()=>setGame(null)}>← 遊びを選ぶ</button><h2>{menu.find(m=>m.id===game)?.name}</h2></div>{game==='flash'?<Flash pool={pool}/>:game==='karuta'?<Karuta pool={pool}/>:game==='memory'?<Memory pool={pool}/>:game==='comic'?<Comics/>:<Stories/>}</>}
 </section>
}
