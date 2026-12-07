import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright';
const root=resolve('dist'),prefix='/kotoba-no-tatsujin/';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{try{
 const path=new URL(req.url,'http://localhost').pathname;if(!path.startsWith(prefix)){res.writeHead(404);res.end();return}
 const file=resolve(root,decodeURIComponent(path.slice(prefix.length)||'index.html'));if(!file.startsWith(root+sep)){res.writeHead(403);res.end();return}
 const bytes=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'});res.end(bytes);
}catch{res.writeHead(404);res.end()}});
let browser;
try{
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));browser=await chromium.launch({headless:true});
 const url='http://127.0.0.1:'+server.address().port+prefix+'#/games';
 for(const viewport of [{width:320,height:568},{width:390,height:844},{width:768,height:1024},{width:844,height:390},{width:1280,height:800}]){
  const ctx=await browser.newContext({viewport,serviceWorkers:'block',reducedMotion:'reduce'});
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const noOverflow=async(label)=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),label+' horizontal overflow');
  await page.goto(url);await page.locator('.adv-hero').waitFor();await noOverflow('home');
  await page.getByRole('button',{name:'冒険をはじめる'}).click();
  await page.getByRole('heading',{name:'試練の塔 1階',exact:true}).waitFor();
  await page.waitForFunction(()=>document.activeElement?.id==='adv-question-heading');
  await noOverflow('battle');
  const toggle=page.getByRole('button',{name:/音と振動の設定/});
  assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  assert(await page.locator('#adv-media-settings').isHidden());
  await toggle.click();assert(await page.locator('#adv-media-settings').isVisible());
  await toggle.click();assert(await page.locator('#adv-media-settings').isHidden());
  const read=()=>page.evaluate(()=>new Promise((ok,bad)=>{const r=indexedDB.open('manabitane-kotoba-no-tatsujin-learning-v1',1);r.onerror=()=>bad(r.error);r.onsuccess=()=>{const db=r.result,q=db.transaction('state','readonly').objectStore('state').get('learning');q.onsuccess=()=>{db.close();ok(q.result)};q.onerror=()=>{db.close();bad(q.error)}}}));
  const active=(await read()).adventure.active,q=active.questions[0];assert.equal(q.mode,'choice');
  const options=page.locator('.adv-option');await options.first().waitFor();
  // All answer buttons retain their dimensions when marks become visible.
  const sizes=()=>options.evaluateAll(nodes=>nodes.map(n=>{const b=n.getBoundingClientRect();return [b.width,b.height]}));
  const before=await sizes();const idx=q.options.findIndex(o=>o.id===q.answer);
  await options.nth(idx).click();await page.locator('.adv-feedback-good').waitFor();
  const after=await sizes();assert.deepEqual(after,before,'answer option size must not change');
  assert.equal((await read()).adventure.active.answers.length,1);
  assert(await page.locator('.adv-next-action').getByText('回答は保存済み').isVisible());
  await page.getByRole('button',{name:'次の問題へ'}).click();
  await page.getByText('第2問 / 5問',{exact:true}).waitFor();
  await page.waitForFunction(()=>document.activeElement?.id==='adv-question-heading');
  assert(await page.evaluate(()=>{const top=document.querySelector('.adv-battle-question-stack').getBoundingClientRect().top;return top>=-2&&top<30}),'new question resets to battle anchor');
  await noOverflow('next question');
  await page.getByRole('button',{name:'途中で休む（保存済み）'}).click();
  await page.getByRole('button',{name:/試練の塔.*攻略/}).click();await noOverflow('tower');
  await page.getByRole('button',{name:'冒険ホーム'}).click();
  await page.getByRole('button',{name:/冒険者プロフィール/}).click();await noOverflow('profile');
  await page.getByRole('button',{name:'冒険ホーム'}).click();
  await page.getByRole('button',{name:/精霊の森/}).click();await noOverflow('spirits');
  assert.deepEqual(errors,[]);await ctx.close();
  console.log('Adventure UI: compact settings, stable answer buttons, next-question anchor and no overflow at '+viewport.width+'x'+viewport.height);
 }
}finally{await browser?.close();if(server.listening)await new Promise(ok=>server.close(ok))}
