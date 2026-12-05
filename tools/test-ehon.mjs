import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {validateArt} from './art-validation.mjs';
const json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const themes=json('../src/data/ehon.json'),manifest=json('../public/ehon/catalog.json');
const entries=json('../src/data/entries.json'),comics=json('../src/data/comics.json'),stories=json('../src/data/stories.json');
const cards=themes.flatMap(t=>t.cards);
assert.equal(themes.length,8);assert.equal(cards.length,196);assert.equal(new Set(cards.map(c=>c.id)).size,196);
for(const t of themes){assert(t.title&&t.description&&t.cards.length>0);for(const c of t.cards){assert(c.word&&c.prompt&&c.alt&&c.id.startsWith(t.id+'-'));assert(manifest.includes(c.image));validateArt(new URL('../public/'+c.image,import.meta.url),c.image);}}
assert.deepEqual(new Set(manifest),new Set(cards.map(c=>c.image)));
const ids=new Set(entries.map(e=>e.id));
assert.equal(comics.length,6);for(const c of comics){assert(ids.has(c.entryId));assert.equal(c.panels.length,4);assert.equal(new Set(c.options).size,4);assert(c.options.includes(c.entryId));assert(c.options.every(id=>ids.has(id)));}
assert.equal(stories.length,10);for(const s of stories)assert(s.word&&s.reading&&s.story&&s.meaning&&s.example&&s.source);
console.log('Ehon: 8 themes, 196 cards, 6 comics and 10 stories; asset and data integrity passed.');

// 0.8.23: reviewed first preschool illustration.
const {createHash}=await import('node:crypto');
const first=cards.find(c=>c.id==='feelings-001');
assert.equal(first.word,'うれしい');
assert.equal(first.image,'ehon/feelings-001.webp');
assert.equal(createHash('sha256').update(validateArt(new URL('../public/'+first.image,import.meta.url),first.image)).digest('hex'),"8b9d07817c84720b3e4e2f29d573379268cd77caf6dcdba62e6a5395f982512e",'first preschool illustration checksum');

// 0.8.24: validate the ten reviewed feelings cards and their exact WebP bytes.
const feelings024={
  "ehon/feelings-002.webp": "89ee9c49d6d37038bca51070425c161b5ae21018475429031745a1ca6ee3f827",
  "ehon/feelings-003.webp": "98fdd5c345282f4bdd2f30010305def984d215c235a5f83ad989b259adee5b81",
  "ehon/feelings-004.webp": "7870bf47e0955f5ebe4f90bd6889b2eb6192f4eb660348a9f31e2ce9b2aee30e",
  "ehon/feelings-005.webp": "8c8311e75e7bdd705476bba962a0fdeb5a802dc8e9bb81d3278b7b5230af3077",
  "ehon/feelings-006.webp": "265532f3f4ed0a8225ca50ee00db7fc394569747c5a31cdaec703959d3cb32ee",
  "ehon/feelings-007.webp": "9303407f6bde0f75849c62be97924a06773b9bd8736f76d61bf092771c894229",
  "ehon/feelings-008.webp": "230bb30c6e2f4552ddb203f864e9bae4c2fa463c6a4a1138d43091e42089535f",
  "ehon/feelings-009.webp": "44c3d72c55cab96446716b44753b6eca03364bbdeb7aebd5348ccd06f6a4917c",
  "ehon/feelings-010.webp": "15c369daba03d28d8ca70b3d576638aa9d45a74c7bdc27bd47dcfff457a44917",
  "ehon/feelings-011.webp": "798cd9163b1ad2e781bb44a105661bb6eae67f7c3e87704404f5f80ed416e52b"
};
for(const [p,digest] of Object.entries(feelings024)){
 const id=p.split('/').at(-1).replace('.webp','');
 const card=cards.find(c=>c.id===id);
 assert(card&&card.image===p,'missing reviewed card '+id);
 assert.equal(createHash('sha256').update(validateArt(new URL('../public/'+p,import.meta.url),p)).digest('hex'),digest,'card art checksum '+id);
}

// 0.8.25 reviewed feelings illustrations and exact WebP bytes.
const feelings025={
  "ehon/feelings-012.webp": "ac09c8abab5dfd31adea1e444663cb53b82fb619e54fd94ab11a9e031d104846",
  "ehon/feelings-013.webp": "05b29665eda638a1e391897ab71fd77034ae7be00d1e2f5217a39f8c982da4cd",
  "ehon/feelings-014.webp": "e46879b047e63ff2aa5921670f2a20f3c87ad762ce9606386d79377fa80931a5",
  "ehon/feelings-015.webp": "4807486e6450f2ea8530b01344f4e98586fc6b2b4a1cb93d37dabeeec66fbd39",
  "ehon/feelings-016.webp": "745aec06a82ea0ec22c7143ccce1a2f0ff03489ec71bffd1de2aab5158e577b2",
  "ehon/feelings-017.webp": "2838c92ef224808c819caab50df7eb82310219463b4377fd32f1f80979ec3e60",
  "ehon/feelings-018.webp": "b8eaac9e2a9c52501c8b967d68119799e9bbf181fcb2119f9da4da2bc9e4fca6",
  "ehon/feelings-019.webp": "25a015e582afcd9c4bdd81532d352c877e8860ef8d28666758cf1e60f8b8e58d",
  "ehon/feelings-020.webp": "f5c34b808105feb4471a33177d9bd12462763c9515b6b6d9d6d460f421c9fd03",
  "ehon/feelings-021.webp": "31a07e7d6b41c9d7ef820a9c662acba8ce661a7859a2c202acb278da767b766d"
};
for(const [p,digest] of Object.entries(feelings025)){
 const id=p.split('/').at(-1).replace('.webp','');
 const card=cards.find(c=>c.id===id);
 assert(card&&card.image===p,'missing reviewed card '+id);
 assert.equal(createHash('sha256').update(validateArt(new URL('../public/'+p,import.meta.url),p)).digest('hex'),digest,'card art checksum '+id);
}

// 0.8.40: verify the ten accepted shape and colour card assets.
const shapes040={
  "ehon/shapes-002.webp": "e76a0d81acd4b3fffb0a729f2c56e00839b13f26de98d88b194bea01347a6cb9",
  "ehon/shapes-003.webp": "2a7430442dc08df78cb121ff6350a5f2f646f0978e0caafd784c27084b2ecd96",
  "ehon/shapes-004.webp": "2e33a5d9aaca60a7ba4fc7ce205a9301a0e028d0a8de65efab6e344cae1078e5",
  "ehon/shapes-005.webp": "76bc377c765ea2bdad75bf7e942b1cb82d4ea429fb60f81b6cd078bc79469908",
  "ehon/shapes-006.webp": "ce781c752eb82a4b9edd48a5c95714440ffbd8ec185631e85fb9fbaff2fdcd56",
  "ehon/shapes-007.webp": "de4ead4aaf2d2a82d3fd774acdd6586d61de0ac7ab3674def6a91801c0cf9a4d",
  "ehon/shapes-008.webp": "297983a95ca945920ac6352ee145d569703c96803c11024e67471d7476b4a5c7",
  "ehon/shapes-009.webp": "c5e2efc64374e60e49e6e7590139b4ff4b2aec4faa1c8d8dd19487f0523b8140",
  "ehon/shapes-010.webp": "a0cb35787561c6db1e5da9a68823961287af3c55de87c80089b0b0b1b682349c",
  "ehon/shapes-011.webp": "36bcb1e0866ab893d8c4ecb2faae7ba911f51a403f4e40d0333db458d2a66c9d"
};
for(const [p,digest] of Object.entries(shapes040)){
 const id=p.split('/').at(-1).replace('.webp','');
 const card=cards.find(c=>c.id===id);
 assert(card&&card.image===p,'missing reviewed card '+id);
 assert.equal(createHash('sha256').update(validateArt(new URL('../public/'+p,import.meta.url),p)).digest('hex'),digest,'card art checksum '+id);
}

// 0.8.41: verify the ten accepted colour and comparison cards.
const shapes041={
  "ehon/shapes-012.webp": "d36947a369a3067eeb95e75d81539a09b96417bfa883ad265c443e77a3ba03a7",
  "ehon/shapes-013.webp": "9662111dc753779a83f3c7490adb9d18c3749fc4bb7549675ea0794f7741505d",
  "ehon/shapes-014.webp": "d9ce0206b3edc9dd95e43234bd61566e2507d60ed3abfeca8dbd71347af93a53",
  "ehon/shapes-015.webp": "28b8e866062c2387f23cef37e0c36f731cce8cf2a32fc4623e9076d9d425b1ad",
  "ehon/shapes-016.webp": "8aeb0c373949c224848183bc6daadc84576982202e5bdfd40c862bc26f4aa514",
  "ehon/shapes-017.webp": "f39cbb94643410e87df4d1e0c2a953437c1f32f3430bd91c0039949a016caee8",
  "ehon/shapes-018.webp": "12b346b7de6c9480dd4866ad28219711725d796c899ebd8fef877f32ea23dc98",
  "ehon/shapes-019.webp": "b1234df2e527120917ccd46d6a1c18cbb5fe866158b179290d697c609539c245",
  "ehon/shapes-020.webp": "2d77c9d163ddf9ac1319d7738aac857a6dcad87bb1710984de5b481d57a3c299",
  "ehon/shapes-021.webp": "0cb753feb55901b8b3e71ba4516fa9b269144f0904e3eaebefaf29b08d49a45c"
};
for(const [p,digest] of Object.entries(shapes041)){
 const id=p.split('/').at(-1).replace('.webp','');
 const card=cards.find(c=>c.id===id);
 assert(card&&card.image===p,'missing reviewed card '+id);
 assert.equal(createHash('sha256').update(validateArt(new URL('../public/'+p,import.meta.url),p)).digest('hex'),digest,'card art checksum '+id);
}

// 0.8.42: completed preschool cards and seven reviewed story illustrations.
const art042={
  "ehon/shapes-022.webp": "089807673f9412157114886db6955ff462fc713bb8f4ce286041ce3fe298bded",
  "ehon/shapes-023.webp": "30d5cfc00e0ce24e91b53f5b5bc2c32e315a1b2ad5667fa70e4654ec6de68270",
  "ehon/shapes-024.webp": "a50379854017dd917733941555a68eb257bb6da3f77977da8e169a3759cc831b",
  "stories/mujun.webp": "1df071ab2e24ac4cdb48b972d891564beef17a763f3e98c15f666e57bb430779",
  "stories/dasoku.webp": "5acf517ee7722ed7abadc2e5d75108693b3a0e4af1388130ae44183942591146",
  "stories/gojippo.webp": "fa2cde88c07fedd4efafa54fd2ceffa6a7076e9cfa7dce3a3c94479c80286b11",
  "stories/kikuu.webp": "6f6e38b6ee2e9565f98eacf00c760aaffe53d3a4dfb8cf84e54ca9de28a3dee9",
  "stories/gyofu.webp": "a5752e5ce9b6f2810996be4a7503a14174127597ff5b0bb3908d0d21aad58db2",
  "stories/suiko.webp": "75c3a2f08ca20356ce822d0ec319a89657785f7879b1d7e0f08bf504fdf51428",
  "stories/saiou.webp": "3d655aea26a34b0cdf566e2c17fc8b5fc9d4e5b2fc2da60439599831080eb7cf"
};
const storyArt042=json('../src/data/art.json'),storyCatalog042=json('../public/art-catalog.json');
for(const [p,digest] of Object.entries(art042)){
 const id=p.split('/').at(-1).replace('.webp','');
 if(p.startsWith('ehon/'))assert(cards.some(c=>c.id===id&&c.image===p),'missing reviewed card '+id);
 else{assert(stories.some(s=>s.id===id));assert.equal(storyArt042.stories[id],p);assert(storyCatalog042.includes(p));}
 assert.equal(createHash('sha256').update(validateArt(new URL('../public/'+p,import.meta.url),p)).digest('hex'),digest,'reviewed art checksum '+p);
}
assert(cards.every(c=>c.image.endsWith('.webp')),'all preschool and shared cards must use WebP');
assert.deepEqual(new Set(storyCatalog042),new Set([storyArt042.hero,...Object.values(storyArt042.stories),...Object.values(storyArt042.comicPanels)]));
assert.equal(storyCatalog042.length,new Set(storyCatalog042).size,'duplicate art catalog reference');
const allArt042=new Set([...json('../public/illustrations/catalog.json'),...manifest,...storyCatalog042]);
const digests042=new Map();
for(const p of allArt042){const digest=createHash('sha256').update(validateArt(new URL('../public/'+p,import.meta.url),p)).digest('hex');assert(!digests042.has(digest),'duplicate art bytes: '+p+' and '+digests042.get(digest));digests042.set(digest,p);}
console.log('All '+allArt042.size+' unique catalog art paths validated; exact duplicate bytes: 0.');

// 0.8.43: exact bytes and zero-based keys for the ten reviewed comic panels.
const comicArt043={
  "proverb-0001:0": {
    "path": "comics/proverb-0001-1.webp",
    "sha256": "8da36cd9d14413ad0c335941273568afa0e6f9f44254f50e294f7c4b0af468b9"
  },
  "proverb-0001:1": {
    "path": "comics/proverb-0001-2.webp",
    "sha256": "f0f1c31ec378d889b487baee62ad7423f6c884e44ac21fd4ef2825655e66296f"
  },
  "proverb-0001:2": {
    "path": "comics/proverb-0001-3.webp",
    "sha256": "e9e0dde172ee43cff97f2fd4cbef15d93e9e1066e71be9ad37a83f98c03a578a"
  },
  "proverb-0009:0": {
    "path": "comics/proverb-0009-1.webp",
    "sha256": "75b396ff9e0e1229b902d0e77c6db0cd543cee33c5f918e00a4853352aaef248"
  },
  "proverb-0009:1": {
    "path": "comics/proverb-0009-2.webp",
    "sha256": "8f69e443c32bb0c5db6374aafe9b11e2f72c966fc37264995e5d1fc6b1dd4b85"
  },
  "proverb-0009:2": {
    "path": "comics/proverb-0009-3.webp",
    "sha256": "df5277820c00669a3d0e4ec3df4691a587bc842a064761fe6c2eba6e3e443d52"
  },
  "proverb-0006:0": {
    "path": "comics/proverb-0006-1.webp",
    "sha256": "569c979805d559482c7b2a9a1ad68fcfb9721836540d5785d658794d329ce2e4"
  },
  "proverb-0006:1": {
    "path": "comics/proverb-0006-2.webp",
    "sha256": "efbb526773477a9ce6e12ff58a189d27b3bad5f2fed2746589bb7e2774cf8f68"
  },
  "proverb-0006:2": {
    "path": "comics/proverb-0006-3.webp",
    "sha256": "0105c302f300ba6d57a633a038197ab9e0382e0ef7fb4aa5c543d3fc111e0da4"
  },
  "yoji-0001:0": {
    "path": "comics/yoji-0001-1.webp",
    "sha256": "40b40e1adfee114870dbc7f62f43db1a1191f686f5b4328a844652fc744680a9"
  }
};
const comicMap043=json('../src/data/art.json'),comicCatalog043=json('../public/art-catalog.json'),comicData043=json('../src/data/comics.json');
for(const [key,asset] of Object.entries(comicArt043)){
 const [id,index]=key.split(':');
 assert(Number(index)>=0&&Number(index)<3&&comicData043.some(c=>c.entryId===id&&c.panels[Number(index)]),'unknown comic panel '+key);
 assert.equal(comicMap043.comicPanels[key],asset.path,'comic art mapping '+key);
 assert(comicCatalog043.includes(asset.path),'missing comic catalog asset '+asset.path);
 assert.equal(createHash('sha256').update(validateArt(new URL('../public/'+asset.path,import.meta.url),asset.path)).digest('hex'),asset.sha256,'comic art checksum '+key);
}
console.log('Ten reviewed comic panels: references and exact bytes passed.');

// 0.8.44: final eight reviewed panels and full artwork coverage.
const comicArt044={
  "yoji-0001:1": {
    "path": "comics/yoji-0001-2.webp",
    "sha256": "b457e10e68d5bab8a1b8357a34c159e3c7dca0ad314ffe2ea437d63a920aec0c"
  },
  "yoji-0001:2": {
    "path": "comics/yoji-0001-3.webp",
    "sha256": "2815149f1a6b7f38269e99964bc0338913500a6bc81745fed913d2a6a6b8ab94"
  },
  "idiom-0010:0": {
    "path": "comics/idiom-0010-1.webp",
    "sha256": "b5294af1836af446d363169a23028f8a3d3df470dd413830c6ae3ef71477ac50"
  },
  "idiom-0010:1": {
    "path": "comics/idiom-0010-2.webp",
    "sha256": "b12b7f1dca04813814c32fed8d031bdbdf56b7bbd144ac069b85fe3c59c71eab"
  },
  "idiom-0010:2": {
    "path": "comics/idiom-0010-3.webp",
    "sha256": "e37f574972952ec0678fdfe996f6369a91922e2f9405777da93190c581f9c1e7"
  },
  "idiom-0008:0": {
    "path": "comics/idiom-0008-1.webp",
    "sha256": "76cc035b0c8e070dce5675d57ea3b0d2146ad7e3d935703faa8b17c8803fd9bb"
  },
  "idiom-0008:1": {
    "path": "comics/idiom-0008-2.webp",
    "sha256": "23078583e6a72ccfd9a3adc77869c98303f87fb141dd0ae3e97d5d11eb4deead"
  },
  "idiom-0008:2": {
    "path": "comics/idiom-0008-3.webp",
    "sha256": "a0dfd91d0c58f78b75bbcf18034d52b6ba3cdc769e6dcb1633c9f5fc4e0498c0"
  }
};
const art044=json('../src/data/art.json'), artCatalog044=json('../public/art-catalog.json');
for(const [key,asset] of Object.entries(comicArt044)){
 assert.equal(art044.comicPanels[key],asset.path,'final comic mapping '+key);
 assert(artCatalog044.includes(asset.path),'missing final comic asset '+asset.path);
 assert.equal(createHash('sha256').update(validateArt(new URL('../public/'+asset.path,import.meta.url),asset.path)).digest('hex'),asset.sha256,'final comic checksum '+key);
}
const expectedComicKeys044=comics.flatMap(c=>c.panels.slice(0,3).map((_,i)=>c.entryId+':'+i));
assert.equal(expectedComicKeys044.length,18);
assert.deepEqual(new Set(Object.keys(art044.comicPanels)),new Set(expectedComicKeys044),'all 18 dedicated comic panels, no fourth-panel overrides');
for(const c of comics)for(let i=0;i<3;i++)assert.equal(art044.comicPanels[c.entryId+':'+i],'comics/'+c.entryId+'-'+(i+1)+'.webp');
assert.equal(Object.keys(art044.stories).length,7);
for(const [id,p] of Object.entries(art044.stories)){assert(stories.some(s=>s.id===id));assert.equal(p,'stories/'+id+'.webp');}
assert.equal(artCatalog044.length,26);
assert.deepEqual(new Set(artCatalog044),new Set([art044.hero,...Object.values(art044.stories),...Object.values(art044.comicPanels)]));
const dict044=json('../public/illustrations/catalog.json');
assert.equal(dict044.length,221);assert.equal(manifest.length,196);
assert.equal(cards.filter(c=>c.image.startsWith('ehon/')).length,184);
assert.equal(cards.filter(c=>dict044.includes(c.image)).length,12);
const all044=new Set([...dict044,...manifest,...artCatalog044]);
assert.equal(all044.size,431,'all 431 unique WebP artworks');
assert([...all044].every(p=>p.endsWith('.webp')),'all artwork references must use WebP');
console.log('Final artwork coverage: 431/431 WebP; 18 dedicated comic panels and 7 dedicated story illustrations.');
