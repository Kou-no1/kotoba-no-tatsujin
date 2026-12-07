import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve,join,extname,sep} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createServer} from 'node:http';
import {chromium} from 'playwright';
// Build an isolated, local-only full preview. Do not replace the public dist.
const dist=mkdtempSync(join(tmpdir(),'kotoba-tower-preview-'));
let server,browser;
try{
 const result=spawnSync(process.execPath,['node_modules/vite/bin/vite.js','build','--outDir',dist,'--emptyOutDir'],{stdio:'inherit',env:{...process.env,VITE_ADVENTURE_ACCESS:'full-preview'}});
 assert.equal(result.status,0,'full-preview build');
 const prefix='/kotoba-no-tatsujin/';
 const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.png':'image/png'};
 server=createServer(async(req,res)=>{
  try{
   const path=new URL(req.url,'http://localhost').pathname;
   if(!path.startsWith(prefix)){res.writeHead(404);res.end();return}
   const file=resolve(dist,decodeURIComponent(path.slice(prefix.length)||'index.html'));
   if(!file.startsWith(dist+sep)){res.writeHead(403);res.end();return}
   const body=await readFile(file);
   res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(body);
  }catch{res.writeHead(404);res.end()}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 browser=await chromium.launch({headless:true});
 for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
  const context=await browser.newContext({viewport,serviceWorkers:'block'});
  const page=await context.newPage(),errors=[];
  const base='http://127.0.0.1:'+server.address().port+prefix;
  page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))errors.push(r.status()+' '+r.url())});
  await page.goto(base+'#/games',{waitUntil:'networkidle'});
  await page.locator('.adv-hero').waitFor();
  // Synthetic test progress only, in a fresh isolated browser context.
  await page.evaluate(()=>new Promise((ok,bad)=>{
   const req=indexedDB.open('manabitane-kotoba-no-tatsujin-learning-v1',1);
   req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('state'))req.result.createObjectStore('state')};
   req.onerror=()=>bad(req.error);
   req.onsuccess=()=>{const db=req.result,tx=db.transaction('state','readwrite');
    const floors={};for(let n=1;n<=99;n++){const total=n%10===0?10:5;floors[String(n)]={best:total,total,attempts:1,cleared:true}}
    tx.objectStore('state').put({version:1,words:{},ranks:[],sessions:99,adventure:{schemaVersion:1,xp:0,crystals:0,floors,dailyXp:{},masteryRewards:[],active:null}},'learning');
    tx.oncomplete=()=>{db.close();ok()};tx.onerror=()=>{db.close();bad(tx.error)};tx.onabort=()=>{db.close();bad(tx.error)};
   };
  }));
  await page.reload();await page.getByRole('button',{name:/試練の塔.*攻略/}).click();
  await page.getByRole('heading',{name:'試練の塔',exact:true}).waitFor();
  assert.equal(await page.locator('.adv-floors .adv-floor').count(),100);
  const waitImage=async(selector,file)=>page.waitForFunction(({selector,file})=>{const img=document.querySelector(selector);return !!img&&img.complete&&img.naturalWidth>0&&img.getAttribute('src').endsWith(file)},{selector,file});
  for(const [floor,chapter] of [[1,'castle'],[10,'castle'],[11,'garden'],[20,'garden'],[21,'library'],[30,'library'],[31,'ruins'],[40,'ruins'],[41,'ice'],[50,'ice'],[51,'flame'],[60,'flame'],[61,'crystal'],[70,'crystal'],[71,'thunder'],[80,'thunder'],[81,'sky'],[90,'sky'],[91,'star'],[100,'star']]){
   await page.getByRole('button',{name:floor+'階 '+(floor===100?'挑戦':'クリア済み'),exact:true}).click();
   await page.getByRole('heading',{name:'試練の塔 '+floor+'階',exact:true}).waitFor();
   const artPrefix=chapter==='castle'?'castle':'tower-'+chapter;
   await waitImage('img.adv-scene-bg',artPrefix+'-hall.webp');
   if(floor%10===0)await waitImage('img.adv-guardian',artPrefix+'-guardian.webp');
   else assert.equal(await page.locator('img.adv-guardian').count(),0);
   if(floor===100){
    const readSave=()=>page.evaluate(()=>new Promise((ok,bad)=>{
     const req=indexedDB.open('manabitane-kotoba-no-tatsujin-learning-v1',1);req.onerror=()=>bad(req.error);
     req.onsuccess=()=>{const db=req.result,g=db.transaction('state','readonly').objectStore('state').get('learning');g.onerror=()=>{db.close();bad(g.error)};g.onsuccess=()=>{db.close();ok(g.result)}};
    }));
    for(let i=0;i<10;i++){
     await page.getByText('第'+(i+1)+'問 / 10問',{exact:true}).waitFor();
     await page.locator('.adv-feedback').waitFor({state:'hidden'});
     const session=(await readSave()).adventure.active;assert.equal(session.cursor,i);
     const q=session.questions[i];
     if(q.mode==='choice')await page.locator('.adv-option').nth(q.options.findIndex(o=>o.id===q.answer)).click();
     else if(q.mode==='input'){await page.locator('.adv-input input').fill(q.answer);await page.getByRole('button',{name:'答え合わせ'}).click()}
     else {const used=new Set();for(const char of Array.from(q.answer)){const index=q.tiles.findIndex((t,j)=>t.char===char&&!used.has(j));assert(index>=0);used.add(index);await page.locator('.adv-tiles').nth(1).getByRole('button').nth(index).click()}await page.getByRole('button',{name:'答え合わせ'}).click()}
     await page.locator('.adv-feedback-good').waitFor();
     assert.equal((await readSave()).adventure.active.answers[i],q.answer);
     await page.getByRole('button',{name:i===9?'結果を見る':'次の問題へ'}).click();
    }
    await page.getByRole('heading',{name:'ボス撃破！',exact:true}).waitFor();
    const completed=await readSave();assert.equal(completed.adventure.floors['100'].cleared,true);assert.equal(completed.adventure.crystals,50);
    await page.getByRole('heading',{name:'100階制覇！',exact:true}).waitFor();
    await waitImage('.adv-victory-final img.adv-victory-guardian','tower-star-guardian.webp');
    assert.equal(await page.locator('.adv-victory[data-victory="final"]').count(),1);
    await page.reload();await page.getByRole('button',{name:'冒険をつづける'}).click();
    await page.getByRole('heading',{name:'100階制覇！',exact:true}).waitFor();
    assert.equal((await readSave()).adventure.crystals,50,'ending reload cannot grant reward twice');
    await page.getByRole('button',{name:/次の階へ挑戦.*101F/}).click();
    await page.getByRole('heading',{name:'無限の塔 101階',exact:true}).waitFor();
    assert.equal((await readSave()).adventure.active.kind,'endless');
    assert.equal((await readSave()).adventure.active.floor,101);
    await waitImage('img.adv-scene-bg','tower-endless-hall.webp');
    assert.equal(await page.locator('img.adv-guardian').count(),0,'normal endless floor has no boss image');
    // Prepare the next ten-floor milestone without changing any production saves.
    const milestone=await readSave();milestone.adventure.active=null;milestone.adventure.endlessBest=109;
    await page.evaluate(data=>new Promise((ok,bad)=>{
     const req=indexedDB.open('manabitane-kotoba-no-tatsujin-learning-v1',1);req.onerror=()=>bad(req.error);
     req.onsuccess=()=>{const db=req.result,tx=db.transaction('state','readwrite');tx.objectStore('state').put(data,'learning');tx.oncomplete=()=>{db.close();ok()};tx.onerror=()=>{db.close();bad(tx.error)};tx.onabort=()=>{db.close();bad(tx.error)}};
    }),milestone);
    await page.reload();await page.getByRole('button',{name:/試練の塔.*攻略/}).click();
    await page.getByRole('button',{name:'無限の塔に挑戦　110F',exact:true}).click();
    await page.getByRole('heading',{name:'無限の塔 110階',exact:true}).waitFor();
    await waitImage('img.adv-scene-bg','tower-endless-hall.webp');
    await waitImage('img.adv-guardian','tower-endless-guardian.webp');
    for(let i=0;i<10;i++){
     await page.getByText('第'+(i+1)+'問 / 10問',{exact:true}).waitFor();
     await page.locator('.adv-feedback').waitFor({state:'hidden'});
     const session=(await readSave()).adventure.active;assert.equal(session.cursor,i);
     const q=session.questions[i];
     if(q.mode==='choice')await page.locator('.adv-option').nth(q.options.findIndex(o=>o.id===q.answer)).click();
     else if(q.mode==='input'){await page.locator('.adv-input input').fill(q.answer);await page.getByRole('button',{name:'答え合わせ'}).click()}
     else {const used=new Set();for(const char of Array.from(q.answer)){const index=q.tiles.findIndex((t,j)=>t.char===char&&!used.has(j));assert(index>=0);used.add(index);await page.locator('.adv-tiles').nth(1).getByRole('button').nth(index).click()}await page.getByRole('button',{name:'答え合わせ'}).click()}
     await page.locator('.adv-feedback-good').waitFor();
     await page.getByRole('button',{name:i===9?'結果を見る':'次の問題へ'}).click();
    }
    await page.getByRole('heading',{name:'110階の試練を突破！',exact:true}).waitFor();
    await waitImage('.adv-victory[data-victory="endless"] img.adv-victory-guardian','tower-endless-guardian.webp');
    const endlessCleared=await readSave();assert.equal(endlessCleared.adventure.endlessBest,110);assert.equal(endlessCleared.adventure.crystals,80);
    await page.getByRole('button',{name:/次の階へ挑戦.*111F/}).click();
    await page.getByRole('heading',{name:'無限の塔 111階',exact:true}).waitFor();
    await waitImage('img.adv-scene-bg','tower-endless-hall.webp');
   }else{
    page.once('dialog',d=>d.accept());
    await page.getByRole('button',{name:'挑戦を終える'}).click();
    await page.getByRole('heading',{name:'試練の塔',exact:true}).waitFor();
   }
  }
  assert.deepEqual(errors,[],'full-preview browser errors');await context.close();
  console.log('Tower full preview: all ten chapter arenas and guardians, 100F clear, 101F entry, 110F boss clear and 111F unlock passed at '+viewport.width+'x'+viewport.height);
 }
}finally{
 await browser?.close();
 if(server)await new Promise(resolve=>server.close(resolve));
 rmSync(dist,{recursive:true,force:true});
}
