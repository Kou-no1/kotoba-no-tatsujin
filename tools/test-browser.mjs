import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright';
const dist=resolve('dist');
const prefix='/kotoba-no-tatsujin/';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{
 try{
  const u=new URL(req.url,'http://localhost');
  if(!u.pathname.startsWith(prefix)){res.writeHead(404);res.end();return}
  const file=resolve(dist,decodeURIComponent(u.pathname.slice(prefix.length)||'index.html'));
  if(!file.startsWith(dist+sep)){res.writeHead(403);res.end();return}
  const body=await readFile(file);
  res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-cache'});res.end(body);
 }catch{res.writeHead(404);res.end()}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
 browser=await chromium.launch({headless:true});
 const base='http://127.0.0.1:'+server.address().port+prefix;
 for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
  const context=await browser.newContext({viewport,serviceWorkers:'block'});
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))errors.push(r.status()+' '+r.url())});
  for(const [route,heading] of [['home','ことばを知る。'],['dictionary','ことば図鑑'],['quiz','ことばクイズ'],['print','プリント工房'],['exam','ことば検定'],['records','学習の記録'],['ehon','ことばのえほん'],['cards','カード工房'],['games','ことば遊び']]){
   await page.goto(base+'#/'+route,{waitUntil:'networkidle'});
   await page.locator('main h1').filter({hasText:heading}).waitFor({state:'visible'});
   assert.equal(await page.locator('#startup').count(),0,'startup shell did not mount');
   assert.equal(await page.getByText('画面の表示中にエラーが発生しました。',{exact:false}).count(),0);
  }
  await page.goto(base+'#/games');
  await page.locator('.adv-hero img').waitFor();
  const destinations=page.locator('.adv-home-destinations .adv-destination-card');
  assert.equal(await destinations.count(),9);
  assert.equal(await page.locator('.adv-home-destinations .adv-destination-group').count(),3);
  for(const card of await destinations.all()){
   await card.scrollIntoViewIfNeeded();
   await card.locator('.adv-destination-image').waitFor({state:'visible'});
   await card.locator('.adv-destination-image').evaluate(img=>img.decode());
   assert(await card.locator('.adv-destination-image').evaluate(img=>img.naturalWidth>0&&img.alt===''));
   assert(await card.locator('.adv-destination-purpose').isVisible());
  }
  assert.equal(await page.locator('.adv-home-resume').count(),0);
  assert.equal(await page.getByRole('button',{name:'BGM OFF',exact:true}).getAttribute('aria-pressed'),'false');
  await page.getByRole('button',{name:'BGM OFF',exact:true}).click();
  assert.equal(await page.locator('.adv-media-settings').getAttribute('data-music-track'),'home');
  await page.getByRole('button',{name:/冒険者プロフィール/}).click();
  await page.getByRole('heading',{name:'冒険者プロフィール',exact:true}).waitFor();
  assert.equal(await page.locator('.adv-medal').count(),15);
  assert.equal(await page.locator('.adv-medal[data-earned="yes"]').count(),0);
  await page.getByRole('button',{name:'冒険ホーム'}).click();
  await page.getByRole('button',{name:'BGM ON',exact:true}).click();
  assert.equal(await page.locator('.adv-media-settings').getAttribute('data-music-track'),'off');
  assert(await page.locator('.adv-hero img').evaluate(img=>img.complete&&img.naturalWidth>0));
  const readActive=()=>page.evaluate(()=>new Promise((resolve,reject)=>{
   const req=indexedDB.open('manabitane-kotoba-no-tatsujin-learning-v1',1);
   req.onerror=()=>reject(req.error);
   req.onsuccess=()=>{const db=req.result;const get=db.transaction('state','readonly').objectStore('state').get('learning');get.onerror=()=>{db.close();reject(get.error)};get.onsuccess=()=>{resolve(get.result.adventure.active);db.close()}};
  }));
  const answerCorrect=async(index)=>{
   await page.getByText('第'+(index+1)+'問 / 5問',{exact:true}).waitFor();
   await page.locator('.adv-feedback').waitFor({state:'hidden'});
   const a=await readActive();assert.equal(a.cursor,index,'saved cursor');const q=a.questions[index];assert.equal(q.mode,'choice');
   await page.locator('.adv-option').nth(q.options.findIndex(o=>o.id===q.answer)).click();
   await page.locator('.adv-feedback-good').waitFor();
   assert.equal((await readActive()).answers[index],q.answer,'saved correct response');
  };
  await page.getByRole('button',{name:'冒険をはじめる'}).click();
  await page.getByRole('heading',{name:'試練の塔 1階'}).waitFor();
  const question=page.locator('.adv-paper h2');
  await question.waitFor();
  const prompt=await question.innerText();
  await answerCorrect(0);
  await page.locator('.adv-scene[data-pulse="hit"]').waitFor();
  await page.reload();
  await page.locator('.adv-home-resume').getByText('試練の塔 1階',{exact:true}).waitFor();
  assert.equal(await page.locator('.adv-home-resume progress').getAttribute('value'),'1');
  await page.getByRole('button',{name:'冒険をつづける'}).click();
  await page.locator('.adv-feedback').waitFor();
  assert.equal(await question.innerText(),prompt,'persisted question and answer');
  await page.getByRole('button',{name:'次の問題へ'}).click();
  await page.getByText('第2問 / 5問',{exact:true}).waitFor();
  for(let i=2;i<=5;i++){await answerCorrect(i-1);await page.getByRole('button',{name:i===5?'結果を見る':'次の問題へ'}).click()}
  await page.getByRole('heading',{name:'クリア！',exact:true}).waitFor();
  await page.locator('.adv-chest').waitFor();
  assert(await page.locator('.adv-chest').evaluate(img=>img.complete&&img.naturalWidth>0));
  assert.equal(await page.locator('.adv-reward-stats').getByText('＋20',{exact:true}).count(),1);
  await page.getByRole('button',{name:/次の階へ挑戦.*2F/}).click();
  await page.getByRole('heading',{name:'試練の塔 2階'}).waitFor();
  assert.equal((await readActive()).floor,2);
  await page.getByRole('button',{name:'途中で休む（保存済み）'}).click();
  await page.getByRole('button',{name:/記憶の図書館/}).click();
  await page.getByRole('heading',{name:'記憶の図書館'}).waitFor();
  assert(await page.locator('.adv-card').count()===221);
  await page.getByRole('button',{name:'冒険ホーム'}).click();
  await page.getByRole('button',{name:/装飾工房/}).click();
  const copper=page.locator('.adv-frame-shop-card[data-frame="copper"]');
  assert(await copper.getByRole('button',{name:'20結晶で解放'}).isDisabled(),'cannot spend during active floor');
  await page.getByRole('button',{name:'冒険ホーム'}).click();
  await page.getByRole('button',{name:'冒険をつづける'}).click();
  page.once('dialog',d=>d.accept());
  await page.getByRole('button',{name:'挑戦を終える'}).click();
  await page.getByRole('heading',{name:'試練の塔',exact:true}).waitFor();
  assert(await page.locator('.adv-endless-zone').getByText('公開準備中').isVisible());
  for(const kind of ['hall','guardian']){
   const file='tower-endless-'+kind+'.webp';
   await page.waitForFunction(file=>{const img=document.querySelector('.adv-endless-art img[src$="'+file+'"]');return img instanceof HTMLImageElement&&img.complete&&img.naturalWidth>0},file);
  }
  assert.equal(await page.locator('.adv-endless-zone button').count(),0,'public build cannot start endless tower');
  assert.equal(await page.locator('.adv-tower-zone-art[data-chapter]').count(),10);
  assert.equal(await page.locator('.adv-endless-art').count(),1);
  for(const [i,chapter] of ['castle','garden','library','ruins','ice','flame','crystal','thunder','sky','star'].entries()){
   const prefix=chapter==='castle'?'castle':'tower-'+chapter;
   const preview=page.locator('.adv-tower-zone-art[data-chapter="'+(i+1)+'"]');
   assert.equal(await preview.locator('img').count(),2);
   for(const kind of ['hall','guardian']){
    const file=prefix+'-'+kind+'.webp';
    await page.waitForFunction(({i,file})=>{const img=document.querySelector('.adv-tower-zone-art[data-chapter="'+i+'"] img[src$="'+file+'"]');return !!img&&img.complete&&img.naturalWidth>0},{i:i+1,file});
   }
  }
  assert.equal(await page.locator('.adv-floors .adv-floor').count(),10,'public preview does not unlock upper floors');
  await page.getByRole('button',{name:'冒険ホーム'}).click();
  await page.getByRole('button',{name:/装飾工房/}).click();
  await copper.getByRole('button',{name:'20結晶で解放'}).click();
  await copper.getByRole('button',{name:'装備中'}).waitFor();
  assert.equal(await page.locator('.adventure').getAttribute('data-frame'),'copper');
  await page.reload();
  await page.getByRole('button',{name:/装飾工房/}).click();
  await copper.getByRole('button',{name:'装備中'}).waitFor();
  await page.locator('.adv-frame-shop-card[data-frame="classic"]').getByRole('button',{name:'装備する'}).click();
  await page.locator('.adv-frame-shop-card[data-frame="classic"]').getByRole('button',{name:'装備中'}).waitFor();
  assert(await copper.getByRole('button',{name:'装備する'}).isEnabled(),'ownership survives reload');
  await page.getByRole('button',{name:'冒険ホーム'}).click();
  await page.getByRole('button',{name:/いつものことば遊び/}).click();
  await page.getByText('暗記カード',{exact:true}).first().waitFor();
  // A fresh device opens the world without an active tower session.
  const worldContext=await browser.newContext({viewport,serviceWorkers:'block'});
  const worldPage=await worldContext.newPage();
  const worldErrors=[];worldPage.on('pageerror',e=>worldErrors.push(e.message));worldPage.on('response',res=>{if(res.status()>=400&&res.url().startsWith(base))worldErrors.push(res.status()+' '+res.url())});
  await worldPage.goto(base+'#/games',{waitUntil:'networkidle'});
  await worldPage.getByRole('button',{name:/精霊の森/}).click();
  await worldPage.getByRole('heading',{name:'精霊の森'}).waitFor();
  assert.equal(await worldPage.locator('.adv-spirit-feature strong').first().innerText(),'たまご');
  const waitImage=async(selector,file)=>{
   const img=worldPage.locator(selector);await img.waitFor();
   await worldPage.waitForFunction(({selector,file})=>{const el=document.querySelector(selector);return el instanceof HTMLImageElement&&el.complete&&el.naturalWidth>0&&el.getAttribute('src').endsWith(file)},{selector,file});
  };
  await waitImage('.adv-spirit-feature img.adv-spirit-feature-mark','light-egg.webp');
  await waitImage('img.adv-region-art','spirit-forest.webp');
  await waitImage('.adv-spirit-card img[src$="flame-hatchling.webp"]','flame-hatchling.webp');
  await waitImage('.adv-spirit-card img[src$="water-hatchling.webp"]','water-hatchling.webp');
  await waitImage('.adv-spirit-card img[src$="thunder-hatchling.webp"]','thunder-hatchling.webp');
  await waitImage('.adv-spirit-card img[src$="forest-hatchling.webp"]','forest-hatchling.webp');
  await waitImage('.adv-spirit-card img[src$="ice-hatchling.webp"]','ice-hatchling.webp');
  assert(await worldPage.getByRole('button',{name:/氷の鳥/}).isDisabled(),'ice preview preserves access lock');
  assert(await worldPage.getByRole('button',{name:/雷の獣/}).isDisabled(),'preview preserves spirit access');
  assert(await worldPage.getByRole('button',{name:/森の妖精/}).isDisabled(),'preview preserves spirit access');
  assert(await worldPage.getByRole('button',{name:/炎の竜/}).isDisabled(),'preview does not unlock paid spirit');
  assert(await worldPage.getByRole('button',{name:/水の精霊/}).isDisabled(),'preview does not unlock paid spirit');
  await worldPage.locator('.adv-evolution-gallery summary').click();
  assert.equal(await worldPage.locator('.adv-evolution-gallery img').count(),24);
  for(const species of ['light','flame','water','thunder','forest','ice'])for(const stage of ['egg','hatchling','young','final']){
   const file=species+'-'+stage+'.webp';
   await waitImage('.adv-evolution-gallery img[src$="'+file+'"]',file);
  }
  await worldPage.locator('.adv-evolution-gallery summary').click();
  await worldPage.getByRole('button',{name:'冒険ホーム'}).click();
  await worldPage.getByRole('button',{name:/冒険の大地/}).click();
  const regions=['world-grassland','world-wisdom-forest','world-ancient-desert','world-emotion-lake','world-snow-mountains','world-sky-islands'];
  assert.equal(await worldPage.locator('img.adv-region-art').count(),6);
  for(const id of regions)await waitImage('img.adv-region-art[src$="'+id+'.webp"]',id+'.webp');
  await worldPage.getByRole('button',{name:/ステージ1.*学ぶ/}).click();
  await waitImage('img.adv-lesson-region','world-grassland.webp');
  for(let i=0;i<5;i++)await worldPage.getByRole('button',{name:'次のことば →'}).click();
  await worldPage.getByRole('button',{name:'5問の試練に挑戦！'}).click();
  await worldPage.getByRole('heading',{name:'冒険の大地 ステージ1'}).waitFor();
  await waitImage('img.adv-scene-bg','world-grassland.webp');
  const readWorld=()=>worldPage.evaluate(()=>new Promise((resolve,reject)=>{const req=indexedDB.open('manabitane-kotoba-no-tatsujin-learning-v1',1);req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result,g=db.transaction('state','readonly').objectStore('state').get('learning');g.onerror=()=>{db.close();reject(g.error)};g.onsuccess=()=>{resolve(g.result);db.close()}}}));
  for(let i=0;i<5;i++){
   await worldPage.getByText('第'+(i+1)+'問 / 5問',{exact:true}).waitFor();
   await worldPage.locator('.adv-feedback').waitFor({state:'hidden'});
   const a=(await readWorld()).adventure.active;assert.equal(a.cursor,i,'world saved cursor');const q=a.questions[i];
   if(q.mode==='choice')await worldPage.locator('.adv-option').nth(q.options.findIndex(o=>o.id===q.answer)).click();
   else if(q.mode==='input'){await worldPage.locator('.adv-input input').fill(q.answer);await worldPage.getByRole('button',{name:'答え合わせ'}).click()}
   else {const used=new Set();for(const char of Array.from(q.answer)){const k=q.tiles.findIndex((t,j)=>t.char===char&&!used.has(j));used.add(k);await worldPage.locator('.adv-tiles').nth(1).getByRole('button').nth(k).click()}await worldPage.getByRole('button',{name:'答え合わせ'}).click()}
   await worldPage.locator('.adv-feedback-good').waitFor();
   assert.equal((await readWorld()).adventure.active.answers[i],q.answer,'saved correct world response');
   await worldPage.getByRole('button',{name:i===4?'結果を見る':'次の問題へ'}).click();
  }
  await worldPage.getByRole('heading',{name:'クリア！',exact:true}).waitFor();
  assert.equal((await readWorld()).adventure.worldStages['1'].cleared,true);
  await worldPage.getByRole('heading',{name:'たまごがかえったよ！',exact:true}).waitFor();
  await waitImage('.adv-evolution-before img','light-egg.webp');
  await waitImage('.adv-evolution-after img','light-hatchling.webp');
  const beforeCelebrate=await readWorld();
  await worldPage.getByRole('button',{name:'進化のお祝いを閉じる'}).click();
  await worldPage.locator('.adv-evolution-celebration').waitFor({state:'hidden'});
  const afterCelebrate=await readWorld();assert.equal(afterCelebrate.adventure.celebratedSpirits.light,1);
  assert.equal(afterCelebrate.adventure.xp,beforeCelebrate.adventure.xp);assert.equal(afterCelebrate.adventure.crystals,beforeCelebrate.adventure.crystals);
  await worldPage.reload();await worldPage.getByRole('button',{name:'冒険をつづける'}).click();
  await worldPage.getByRole('heading',{name:'クリア！',exact:true}).waitFor();
  assert.equal(await worldPage.locator('.adv-evolution-celebration').count(),0,'dismissed evolution does not repeat after reload');
  await worldPage.getByRole('button',{name:'次のステージで学ぶ →'}).click();
  await worldPage.getByRole('heading',{name:'ことばを見つけよう'}).waitFor();
  await worldPage.getByRole('button',{name:'冒険ホーム'}).click();
  await worldPage.getByRole('button',{name:/精霊の森/}).click();
  assert.equal(await worldPage.locator('.adv-spirit-feature strong').first().innerText(),'幼体');
  await waitImage('.adv-spirit-feature img.adv-spirit-feature-mark','light-hatchling.webp');
  await worldPage.getByRole('button',{name:'冒険ホーム'}).click();
  await worldPage.getByRole('button',{name:/探偵ギルド/}).click();
  await worldPage.getByRole('heading',{name:'探偵ギルド'}).waitFor();
  await waitImage('img.adv-detective-art','detective-guild.webp');
  assert(await worldPage.getByRole('button',{name:/会話の謎/}).isDisabled());
  await worldPage.getByRole('button',{name:/4コマ事件簿/}).click();
  await waitImage('img.adv-scene-bg','detective-guild.webp');
  for(let i=0;i<6;i++){
   await worldPage.getByText('第'+(i+1)+'問 / 6問',{exact:true}).waitFor();
   await worldPage.locator('.adv-feedback').waitFor({state:'hidden'});
   const a=(await readWorld()).adventure.active;assert.equal(a.cursor,i);const q=a.questions[i];
   assert.equal(await worldPage.locator('.adv-comic-clues img').count(),3);
   await worldPage.locator('.adv-option').nth(q.options.findIndex(o=>o.id===q.answer)).click();
   await worldPage.locator('.adv-feedback-good').waitFor();
   assert.equal(await worldPage.locator('.adv-comic-clues img').count(),4);
   await worldPage.getByRole('button',{name:i===5?'結果を見る':'次の問題へ'}).click();
  }
  await worldPage.getByRole('heading',{name:'クリア！',exact:true}).waitFor();
  assert.equal((await readWorld()).adventure.detectiveCases.comic.cleared,true);
  await worldPage.getByRole('button',{name:'探偵ギルドへ戻る'}).click();
  await worldPage.getByRole('heading',{name:'探偵ギルド'}).waitFor();
  await worldPage.getByRole('button',{name:'冒険ホーム'}).click();
  await worldPage.getByRole('button',{name:/冒険者プロフィール/}).click();
  await worldPage.getByRole('heading',{name:'冒険者プロフィール',exact:true}).waitFor();
  assert.equal(await worldPage.locator('.adv-medal[data-earned="yes"]').filter({hasText:'ことば探偵'}).count(),1);
  assert.equal(await worldPage.locator('.adv-medal[data-earned="yes"]').filter({hasText:'最初のことば'}).count(),1);
  assert.deepEqual(worldErrors,[]);
  await worldContext.close();
  // Clear a tower floor with one mistake and directly review just that word.
  // The same hash does not reset the Adventure component's internal view.
  await page.getByRole('button',{name:'冒険ホーム',exact:true}).click();
  await page.locator('.adv-hero').getByRole('button',{name:'次の階へ挑戦',exact:true}).click();
  await page.getByRole('heading',{name:'試練の塔 2階',exact:true}).waitFor();
  let missedId;
  for(let i=0;i<5;i++){
   await page.getByText('第'+(i+1)+'問 / 5問',{exact:true}).waitFor();
   const a=await readActive(),q=a.questions[i];assert.equal(q.mode,'choice');
   if(i===0)missedId=q.entryId;
   const idx=q.options.findIndex(o=>i===0?o.id!==q.answer:o.id===q.answer);
   await page.locator('.adv-option').nth(idx).click();
   await page.locator('.adv-feedback').waitFor();
   await page.getByRole('button',{name:i===4?'結果を見る':'次の問題へ'}).click();
  }
  await page.getByRole('heading',{name:'クリア！',exact:true}).waitFor();
  await page.getByRole('button',{name:'今回のまちがいを復習（1問）',exact:true}).click();
  await page.getByRole('heading',{name:'ことばの修練',exact:true}).waitFor();
  const targeted=await readActive();assert.equal(targeted.kind,'training');assert.equal(targeted.questions.length,1);assert.equal(targeted.questions[0].entryId,missedId);
  await page.reload();
  await page.getByRole('button',{name:'冒険をつづける'}).click();
  await page.getByText('第1問 / 1問',{exact:true}).waitFor();
  const resumed=await readActive();assert.equal(resumed.id,targeted.id);
  assert.equal(resumed.questions[0].entryId,missedId);
  await page.locator('.adv-option').nth(resumed.questions[0].options.findIndex(o=>o.id===resumed.questions[0].answer)).click();
  await page.locator('.adv-feedback-good').waitFor();
  await page.getByRole('button',{name:'結果を見る'}).click();
  await page.getByRole('heading',{name:'修練おつかれさま！'}).waitFor();
  assert.equal(await page.getByRole('button',{name:/今回のまちがいを復習/}).count(),0);
  await page.getByRole('button',{name:'修練場へ戻る'}).click();
  await page.getByRole('heading',{name:'修練場',exact:true}).waitFor();
  await page.goto(base+'#/quiz');
  await page.getByRole('button',{name:/すべてのことば/}).click();
  await page.getByRole('button',{name:/すべてのレベル/}).click();
  await page.getByRole('button',{name:/意味から言葉を選ぶ/}).click();
  await page.getByRole('button',{name:/5問/}).click();
  await page.locator('.quiz-option').first().click();
  await page.locator('.quiz-feedback').waitFor({state:'visible'});
  assert.deepEqual(errors,[],'browser errors '+JSON.stringify(errors));
  await context.close();
  console.log('Browser smoke test passed at '+viewport.width+'x'+viewport.height);
 }
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve))}
