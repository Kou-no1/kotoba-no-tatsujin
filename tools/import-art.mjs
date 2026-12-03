import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,dirname,relative} from 'node:path';

const root=resolve(new URL('..',import.meta.url).pathname);
const pathOf=p=>resolve(root,p);
const json=p=>JSON.parse(readFileSync(pathOf(p),'utf8'));
const jsonWrite=(p,v)=>writeFileSync(pathOf(p),JSON.stringify(v,null,2)+'\n');
const packs=process.argv.slice(2);
assert(packs.length,'usage: npm run art:import -- /path/to/kotoba-art-patch.json');
const entries=json('src/data/entries.json'),themes=json('src/data/ehon.json'),stories=json('src/data/stories.json'),comics=json('src/data/comics.json');
const art=json('src/data/art.json');
const allowed=new Map();
allowed.set('public/hero.webp',{kind:'hero'});
for(const e of entries)allowed.set('public/illustrations/'+e.id+'.webp',{kind:'entry',entry:e});
for(const theme of themes)for(const c of theme.cards)if(c.image.startsWith('ehon/'))allowed.set('public/ehon/'+c.id+'.webp',{kind:'card',card:c});
for(const s of stories)allowed.set('public/stories/'+s.id+'.webp',{kind:'story',story:s});
for(const c of comics)for(let i=0;i<c.panels.length;i++)allowed.set('public/comics/'+c.entryId+'-'+(i+1)+'.webp',{kind:'comic',key:c.entryId+':'+i});
const staged=new Map();
for(const p of packs){
 const pack=JSON.parse(readFileSync(p,'utf8'));assert(pack.format==='kotoba-art-patch-v1'&&Array.isArray(pack.assets)&&pack.assets.length>0,'invalid patch');
 for(const asset of pack.assets){
  assert(allowed.has(asset.path),'unknown target: '+asset.path);assert(!staged.has(asset.path),'duplicate target: '+asset.path);assert(asset.mime==='image/webp','invalid type');
  assert(typeof asset.base64==='string'&&asset.base64.length<16000000&&/^[A-Za-z0-9+/]+={0,2}$/.test(asset.base64),'invalid base64');
  const bytes=Buffer.from(asset.base64,'base64');assert(bytes.length>20&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP','bad WebP');
  assert.equal(bytes.readUInt32LE(4)+8,bytes.length);assert.equal(createHash('sha256').update(bytes).digest('hex'),asset.sha256,'checksum mismatch');
  if(asset.alt!==undefined)assert(typeof asset.alt==='string'&&asset.alt.trim().length>0&&asset.alt.length<=200);
  staged.set(asset.path,{asset,bytes,target:allowed.get(asset.path)});
 }
}
// Validate every asset before writing. IDs and learning storage keys are preserved.
for(const [p,{asset,bytes,target}] of staged){
 const rel=p.slice('public/'.length);mkdirSync(dirname(pathOf(p)),{recursive:true});writeFileSync(pathOf(p),bytes);
 if(target.kind==='hero')art.hero=rel;
 else if(target.kind==='entry'){
  const e=target.entry;const previous=e.images[e.imageKind];e.images[e.imageKind]=rel;
  if(asset.alt)e.imageAlt=asset.alt;
  if(!e.imageAlt)e.imageAlt=e.word+'のイラスト';
  if(previous){
   for(const theme of themes)for(const c of theme.cards)if(c.image===previous)c.image=rel;
   for(const s of stories)if(s.art===previous)s.art=rel;
  }
 }else if(target.kind==='card'){target.card.image=rel;if(asset.alt)target.card.alt=asset.alt}
 else if(target.kind==='story')art.stories[target.story.id]=rel;
 else if(target.kind==='comic')art.comicPanels[target.key]=rel;
}
jsonWrite('src/data/entries.json',entries);
jsonWrite('src/data/ehon.json',themes);
jsonWrite('src/data/stories.json',stories);
jsonWrite('src/data/art.json',art);
jsonWrite('public/illustrations/catalog.json',[...new Set(entries.map(e=>e.images[e.imageKind]).filter(Boolean))]);
jsonWrite('public/ehon/catalog.json',[...new Set(themes.flatMap(t=>t.cards.map(c=>c.image)))]);
jsonWrite('public/art-catalog.json',[...new Set([art.hero,...Object.values(art.stories),...Object.values(art.comicPanels)])]);
let sw=readFileSync(pathOf('public/sw.js'),'utf8');
const revision=/prefix \+ 'v(\d+)'/;assert(revision.test(sw),'SW revision not found');
sw=sw.replace(revision,(_,n)=>"prefix + 'v"+(Number(n)+1)+"'");writeFileSync(pathOf('public/sw.js'),sw);
console.log('Imported '+staged.size+' reviewed artwork assets. Run npm test and npm run build before pushing.');
