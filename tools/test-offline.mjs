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
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'allow',reducedMotion:'reduce'});
 const page=await context.newPage(),base='http://127.0.0.1:'+server.address().port+prefix,errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'#/games');
 await page.locator('.adv-hero').waitFor();
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:90000});
 const check=await page.evaluate(async()=>{
  const registration=await navigator.serviceWorker.ready;
  const scope=registration.scope,keys=await caches.keys();
  const name=keys.find(k=>k.startsWith('kotoba-tatsujin-')&&k.endsWith('-v68'));
  if(!name)throw Error('expected installed cache not found');
  const cache=await caches.open(name);
  const get=async path=>(await (await cache.match(new URL(path,scope).href)).json());
  const images=[...new Set((await Promise.all(['illustrations/catalog.json','ehon/catalog.json','art-catalog.json','adventure/catalog.json'].map(get))).flat())];
  const missing=(await Promise.all(images.map(async path=>(await cache.match(new URL(path,scope).href))?null:path))).filter(Boolean);
  return {count:images.length,missing};
 });
 assert.equal(check.count,487);assert.deepEqual(check.missing,[]);
 await context.setOffline(true);
 await page.reload();
 await page.getByRole('button',{name:'冒険をはじめる'}).click();
 await page.getByRole('heading',{name:'試練の塔 1階',exact:true}).waitFor();
 const readActive=()=>page.evaluate(()=>new Promise((ok,bad)=>{
  const req=indexedDB.open('manabitane-kotoba-no-tatsujin-learning-v1',1);req.onerror=()=>bad(req.error);
  req.onsuccess=()=>{const db=req.result,request=db.transaction('state','readonly').objectStore('state').get('learning');request.onerror=()=>{db.close();bad(request.error)};request.onsuccess=()=>{db.close();ok(request.result.adventure.active)}};
 }));
 const active=await readActive(),q=active.questions[0];assert.equal(q.mode,'choice');
 await page.locator('.adv-option').nth(q.options.findIndex(o=>o.id===q.answer)).click();
 await page.locator('.adv-feedback-good').waitFor();
 await page.reload();
 await page.getByRole('button',{name:'冒険をつづける'}).click();
 await page.locator('.adv-feedback-good').waitFor();
 const saved=await readActive();assert.equal(saved.id,active.id);assert.equal(saved.answers[0],q.answer);assert.equal(saved.cursor,0);
 await page.getByRole('button',{name:'次の問題へ'}).click();
 await page.getByText('第2問 / 5問',{exact:true}).waitFor();
 await page.getByRole('button',{name:'途中で休む（保存済み）'}).click();
 await page.getByRole('button',{name:/試練の塔.*攻略/}).click();
 for(const kind of ['hall','guardian'])await page.waitForFunction(kind=>{const i=document.querySelector('.adv-endless-art img[src$="tower-endless-'+kind+'.webp"]');return i instanceof HTMLImageElement&&i.complete&&i.naturalWidth>0},kind);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'mobile horizontal overflow');
 assert.deepEqual(errors,[]);
 await context.close();
 console.log('Offline: activated service worker; all 487 catalog images cached; offline reload, correct answer, persisted resume and endless preview at 390px verified.');
}finally{await browser?.close();if(server.listening)await new Promise(ok=>server.close(ok))}
