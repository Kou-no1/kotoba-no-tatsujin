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
    const floors={};for(let n=1;n<=69;n++){const total=n%10===0?10:5;floors[String(n)]={best:total,total,attempts:1,cleared:true}}
    tx.objectStore('state').put({version:1,words:{},ranks:[],sessions:69,adventure:{schemaVersion:1,xp:0,crystals:0,floors,dailyXp:{},masteryRewards:[],active:null}},'learning');
    tx.oncomplete=()=>{db.close();ok()};tx.onerror=()=>{db.close();bad(tx.error)};tx.onabort=()=>{db.close();bad(tx.error)};
   };
  }));
  await page.reload();await page.getByRole('button',{name:/試練の塔.*攻略/}).click();
  await page.getByRole('heading',{name:'試練の塔',exact:true}).waitFor();
  assert.equal(await page.locator('.adv-floors .adv-floor').count(),100);
  const waitImage=async(selector,file)=>page.waitForFunction(({selector,file})=>{const img=document.querySelector(selector);return !!img&&img.complete&&img.naturalWidth>0&&img.getAttribute('src').endsWith(file)},{selector,file});
  for(const [floor,chapter] of [[11,'garden'],[20,'garden'],[21,'library'],[30,'library'],[31,'ruins'],[40,'ruins'],[41,'ice'],[50,'ice'],[51,'flame'],[60,'flame'],[61,'crystal'],[70,'crystal']]){
   await page.getByRole('button',{name:floor+'階 '+(floor===70?'挑戦':'クリア済み'),exact:true}).click();
   await page.getByRole('heading',{name:'試練の塔 '+floor+'階',exact:true}).waitFor();
   await waitImage('img.adv-scene-bg','tower-'+chapter+'-hall.webp');
   if(floor%10===0)await waitImage('img.adv-guardian','tower-'+chapter+'-guardian.webp');
   else assert.equal(await page.locator('img.adv-guardian').count(),0);
   page.once('dialog',d=>d.accept());
   await page.getByRole('button',{name:'挑戦を終える'}).click();
   await page.getByRole('heading',{name:'試練の塔',exact:true}).waitFor();
  }
  assert.deepEqual(errors,[],'full-preview browser errors');await context.close();
  console.log('Tower full preview: chapter arenas and 20/30/40/50/60/70F guardians passed at '+viewport.width+'x'+viewport.height);
 }
}finally{
 await browser?.close();
 if(server)await new Promise(resolve=>server.close(resolve));
 rmSync(dist,{recursive:true,force:true});
}
