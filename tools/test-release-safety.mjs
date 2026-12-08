import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright';
const root=resolve('dist'),prefix='/kotoba-no-tatsujin/';
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webp':'image/webp','.png':'image/png','.ico':'image/x-icon','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(!path.startsWith(prefix)){res.writeHead(404);res.end();return}
  const file=resolve(root,decodeURIComponent(path.slice(prefix.length)||'index.html'));
  if(!file.startsWith(root+sep)){res.writeHead(403);res.end();return}
  res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(await readFile(file));
 }catch{if(!res.headersSent)res.writeHead(404);res.end()}
});

let browser;
try{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));
 browser=await chromium.launch({headless:true});
 const base='http://127.0.0.1:'+server.address().port+prefix;
 const key='manabitane:kotoba-no-tatsujin:learning:v1';
 const dbName='manabitane-kotoba-no-tatsujin-learning-v1';
 const seed={version:1,words:{},ranks:[],sessions:7};
 // Actual IndexedDB and localStorage fault injection: failure must not reset records.
 const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block',acceptDownloads:true});
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'#/games');await page.locator('.adv-hero').waitFor();
 async function writeRaw(value){await page.evaluate(({dbName,value})=>new Promise((ok,bad)=>{const r=indexedDB.open(dbName,1);r.onerror=()=>bad(r.error);r.onsuccess=()=>{const db=r.result,tx=db.transaction('state','readwrite');tx.objectStore('state').put(value,'learning');tx.oncomplete=()=>{db.close();ok()};tx.onerror=()=>{db.close();bad(tx.error)}}}),{dbName,value})}
 async function readRaw(){return page.evaluate(dbName=>new Promise((ok,bad)=>{const r=indexedDB.open(dbName,1);r.onerror=()=>bad(r.error);r.onsuccess=()=>{const db=r.result,g=db.transaction('state','readonly').objectStore('state').get('learning');g.onsuccess=()=>{db.close();ok(g.result)};g.onerror=()=>{db.close();bad(g.error)}}}),dbName)}
 await writeRaw(seed);
 await page.evaluate(key=>localStorage.setItem(key,'{broken JSON'),key);
 await page.reload();
 await page.getByText(/学習記録を読み込めませんでした/).waitFor();
 assert.equal(await page.locator('.adv-hero').count(),0);
 await page.getByRole('link',{name:'学習の記録・復旧用データへ'}).click();
 await page.getByRole('heading',{name:'学習記録を保護しています'}).waitFor();
 const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'復旧用データを書き出す'}).click();const download=await downloadPromise;
 const raw=JSON.parse(await readFile(await download.path(),'utf8'));assert.equal(raw.localRaw,'{broken JSON');assert.deepEqual(raw.databaseRaw,seed);
 assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),'{broken JSON');assert.deepEqual(await readRaw(),seed);
 await page.evaluate(key=>localStorage.removeItem(key),key);
 await writeRaw({version:99,words:{},ranks:[],sessions:7});
 await page.reload();await page.getByRole('heading',{name:'学習記録を保護しています'}).waitFor();
 assert.equal((await readRaw()).version,99);
 await writeRaw(seed);
 await page.goto(base+'#/quiz');
 await page.getByRole('button',{name:/すべてのことば/}).click();
 await page.getByRole('button',{name:/すべてのレベル/}).click();
 await page.getByRole('button',{name:/意味から言葉を選ぶ/}).click();
 await page.getByRole('button',{name:/5問/}).click();
 // Fail while saving an ordinary quiz; result remains available and can be retried.
 await page.evaluate(()=>{window.originalOpen=IDBFactory.prototype.open;IDBFactory.prototype.open=function(){throw Error('simulated read failure')}});
 for(let i=0;i<5;i++){await page.locator('.quiz-option').first().click();await page.getByRole('button',{name:i===4?'結果を見る →':'次の問題へ →'}).click()}
 await page.getByRole('button',{name:'もう一度保存する'}).waitFor();
 assert(await page.getByRole('button',{name:'同じ条件で再挑戦'}).isDisabled());
 await page.evaluate(()=>{IDBFactory.prototype.open=window.originalOpen});
 assert.deepEqual(await readRaw(),seed);
 await page.getByRole('button',{name:'もう一度保存する'}).click();
 await page.getByText('この端末に保存しました',{exact:true}).waitFor();
 const after=await readRaw();assert.equal(after.sessions,8);assert.equal(Object.values(after.words).reduce((n,w)=>n+w.attempts,0),5);
 // Valid legacy fallback survives IDB outage, then migrates back when it returns.
 await page.evaluate(({key,after})=>localStorage.setItem(key,JSON.stringify(after)),{key,after});
 await page.goto(base+'#/games');await page.locator('.adv-hero').waitFor();
 await page.evaluate(()=>{window.originalOpen=IDBFactory.prototype.open;IDBFactory.prototype.open=function(){throw Error('simulated database outage')}});
 await page.getByRole('button',{name:'冒険をはじめる'}).click();
 await page.getByRole('heading',{name:'試練の塔 1階',exact:true}).waitFor();
 const localBefore=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);assert.equal(localBefore.sessions,8);assert.equal(localBefore.adventure.active.floor,1);
 const q=localBefore.adventure.active.questions[0];await page.locator('.adv-option').nth(q.options.findIndex(o=>o.id===q.answer)).click();
 await page.locator('.adv-feedback-good').waitFor();
 await page.evaluate(()=>{IDBFactory.prototype.open=window.originalOpen});
 await page.getByRole('button',{name:'次の問題へ'}).click();await page.getByText('第2問 / 5問',{exact:true}).waitFor();
 assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),null);
 const migrated=await readRaw();assert.equal(migrated.adventure.active.cursor,1);assert.equal(migrated.adventure.active.answers[0],q.answer);assert.equal(migrated.sessions,8);
 assert.deepEqual(errors,[]);await ctx.close();
 console.log('Storage safety: corrupt originals preserved, recovery export, failed quiz retry, legacy fallback and migration verified.');
 // Exercise compact mobile, standard phone, tablet and desktop at reduced motion.
 for(const viewport of [{width:320,height:568},{width:390,height:844},{width:768,height:1024},{width:1280,height:800}]){
  const c=await browser.newContext({viewport,serviceWorkers:'block',reducedMotion:'reduce'}),p=await c.newPage(),issues=[];p.on('pageerror',e=>issues.push(e.message));
  await p.goto(base+'#/games');await p.locator('.adv-hero').waitFor();
  async function check(label){const bad=await p.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth+1,small:[...document.querySelectorAll('.adventure button:not(:disabled)')].filter(e=>e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height<43).map(e=>e.textContent)}));assert(!bad.overflow,label+' horizontal overflow '+viewport.width);assert.deepEqual(bad.small,[],label+' undersized buttons')}
  await check('home');
  const destinations=p.locator('.adv-home-destinations .adv-destination-card');
  assert.equal(await destinations.count(),9);
  for(const card of await destinations.all()){
   const bounds=await card.boundingBox();assert(bounds&&bounds.height>=96,'destination card too small');
  }
  for(const [name,heading] of [[/試練の塔.*攻略/,'試練の塔'],[/冒険の大地/,'冒険の大地'],[/精霊の森/,'精霊の森'],[/探偵ギルド/,'探偵ギルド'],[/修練場/,'修練場'],[/冒険者プロフィール/,'冒険者プロフィール'],[/装飾工房/,'装飾工房'],[/記憶の図書館/,'記憶の図書館']]){
   await p.getByRole('button',{name}).click();await p.getByRole('heading',{name:heading,exact:true}).waitFor();await check(heading);
   if(heading==='修練場'){assert(await p.getByRole('button',{name:/苦手特訓/}).isDisabled());assert(await p.getByRole('button',{name:/今日の復習/}).isDisabled())}
   await p.getByRole('button',{name:'冒険ホーム'}).click()
  }
  await p.getByRole('button',{name:'冒険をはじめる'}).click();await p.getByRole('heading',{name:'試練の塔 1階',exact:true}).waitFor();await check('battle');
  assert.deepEqual(issues,[]);await c.close();console.log('Release layout: nine adventure screens and battle, '+viewport.width+'x'+viewport.height+' passed.');
 }
}finally{await browser?.close();if(server.listening)await new Promise(ok=>server.close(ok))}
