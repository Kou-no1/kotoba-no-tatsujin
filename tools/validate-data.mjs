import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {validateArt} from './art-validation.mjs';
const json=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
const entries=json('../src/data/entries.json'),manifest=json('../public/illustrations/catalog.json');
assert.equal(entries.length,221);assert(manifest.length>=70&&manifest.length<=entries.length);
const ids=new Set(),words=new Set(),paths=new Set(),drawings=new Set();
const counts={proverb:0,yoji:0,idiom:0};
for(const e of entries){
 for(const k of ['id','word','reading','meaning','easyMeaning','example'])assert(typeof e[k]==='string'&&e[k].trim(),e.id+': '+k);
 assert.match(e.id,/^(proverb|yoji|idiom)-\d{4}$/);assert(e.id.startsWith(e.category+'-'));
 assert(!ids.has(e.id));ids.add(e.id);assert(!words.has(e.word));words.add(e.word);
 assert(Object.hasOwn(counts,e.category));counts[e.category]++;
 assert([1,2,3,4].includes(e.level));assert(['draft','verified'].includes(e.reviewStatus));
 for(const k of ['synonyms','antonyms','tags','quizTypes'])assert(Array.isArray(e[k])&&e[k].every(x=>typeof x==='string'&&x.trim()));
 assert(['literal','situation'].includes(e.imageKind));
 const p=e.images[e.imageKind];
 if(p!==null){
  assert(['illustrations/'+e.id+'.svg','illustrations/'+e.id+'.webp'].includes(p));assert(!paths.has(p));paths.add(p);assert(e.imageAlt.trim());
  const bytes=validateArt(new URL('../public/'+p,import.meta.url),p);
  if(p.endsWith('.svg')){
    const svg=bytes.toString('utf8');assert(svg.includes('viewBox="0 0 320 210"')&&svg.includes('<title>'));
    assert(!/<(?:text|script|image|foreignObject)\b/i.test(svg));
  }
  const digest=createHash('sha256').update(bytes).digest('hex');assert(!drawings.has(digest));drawings.add(digest);
 }else{assert.equal(e.images.literal,null);assert.equal(e.images.situation,null)}
 assert(e.images[e.imageKind==='literal'?'situation':'literal']===null);
 if(e.reviewStatus==='draft')assert(e.quizTypes.length===0);
}
assert.deepEqual(counts,{proverb:81,yoji:70,idiom:70});
assert.deepEqual(new Set(manifest),paths);assert.equal(manifest.length,paths.size);
for(const e of entries)for(const w of [...e.synonyms,...e.antonyms])assert(words.has(w)&&w!==e.word,'related word '+w);
console.log(entries.length+' entries and '+paths.size+' unique dictionary illustrations: structural validation passed; semantic review pending.');

// 0.8.11: verify the imported bytes for the nine reviewed WebP images.
const art011={
  "illustrations/yoji-0014.webp": "867633a01bdfa3dbbdc714cd92db30397d3e048f98fc10ace392f8fb7e43e934",
  "illustrations/yoji-0015.webp": "96f96f165a28e783248e2cc7f90520c65456290de9b759a1cdd483d5545e21ef",
  "illustrations/yoji-0016.webp": "9fa0148f541484036c1209c81d9487ef0c82c39b24e2b777d864f6a3e376de0d",
  "illustrations/yoji-0017.webp": "be13d5b44e9d72ec65490e653a347d87fe46c7caf5fd57d28961f7ca8e7c77d2",
  "illustrations/yoji-0018.webp": "fe43e1edef84a4aba1c5f046b1bff71b7b328a4aa5a0b9327ff94e0cb6ac43fb",
  "illustrations/yoji-0020.webp": "9cdbf88ad1a9bb936cc5345637628b6bcbe03521537ea48f0779859ac9a18e55",
  "illustrations/yoji-0021.webp": "4c81bd9dc6327e304295583d624b64a4b6647660cc8a0e8699bac41cbe7c6ce6",
  "illustrations/yoji-0022.webp": "ffe0770fd3102bbe4fed0c06540aceed0148cb46c853636deacf18a614ebcc80",
  "illustrations/yoji-0023.webp": "57d15c6a05392eb75f20045b6029db2614dd97a16eade1a6a271b0e25c3f66a4"
};
for(const [p,digest] of Object.entries(art011)){
 assert(paths.has(p),'missing imported image '+p);
 assert.equal(createHash('sha256').update(readFileSync(new URL('../public/'+p,import.meta.url))).digest('hex'),digest,'art checksum '+p);
}

// 0.8.12: verify imported WebP files against their reviewed patch hashes.
const art012={
  "illustrations/yoji-0019.webp": "003a47f92c80d5c610ccdd496eac7713ae34b752d7c7bf957b13884befb06ff7",
  "illustrations/yoji-0024.webp": "2d36dbdfe3dc115a29f6b9f62e7b93981ddc53c58681d85d6ca9a9e9040410c0",
  "illustrations/yoji-0025.webp": "1004862ef06f250362c3920cd1f013790a2d05393042285a4014569561b2b407",
  "illustrations/yoji-0026.webp": "4202ab5ed63a7801f0a48670873bb7c29acf6ff50d6523a889c2084cbe603f0e",
  "illustrations/yoji-0027.webp": "f7f457761bc3e4c77ec4303998029442ed4fd220171c7b65d4847449217dbd3c",
  "illustrations/yoji-0028.webp": "ee1d955694dd992230a2480877c72acd30b0d26bf893be2becd1331c83d13259",
  "illustrations/yoji-0030.webp": "dac2c4b8efac30d075ceeefff9d45d334e5c62e3322be7755e9efe1ad4208088",
  "illustrations/yoji-0031.webp": "c06801be40272850637e6f034acc8cf55feef6489a110b83ddecb41cceb4cf7b",
  "illustrations/yoji-0032.webp": "0c2b3b21b1bfd35f0f8181c033131c9efdc9b6b68cbc3f7efc47ffcc425df8b0"
};
for(const [p,digest] of Object.entries(art012)){
 assert(paths.has(p),'missing imported image '+p);
 assert.equal(createHash('sha256').update(readFileSync(new URL('../public/'+p,import.meta.url))).digest('hex'),digest,'art checksum '+p);
}

// 0.8.13 reviewed image hashes.
const art013={
  "illustrations/yoji-0029.webp": "1e08f2342ac7559b7f50028928659e5f6dce1a653c78412559059d9eeb0d616c",
  "illustrations/yoji-0033.webp": "2cec93cc05a3b7f1d27ade1c1001bbbeaef917ebc62fe44438d55125f7a6cdd5",
  "illustrations/yoji-0034.webp": "f8ff2f64371953f73109d87768170df55daa75936e308d5f7df3d5b89daf30e4",
  "illustrations/yoji-0035.webp": "eb3cb49b34d5a216f5bb8145475cf61f6851e53426769d7bf045a85e5b825f51",
  "illustrations/yoji-0036.webp": "872e2612a27846c6ad45328f38ff2382ee7c8f4cdd809ddab9d59594b3ef485c",
  "illustrations/yoji-0037.webp": "8903e06b8d5e88d21de54e2eaaea4865598298b5300504ddd04372a89538de4a",
  "illustrations/yoji-0038.webp": "ddd1f37b130a4b8cdbfbeede6c895bd42bb3c7bc80171a4e90ccc837c640ddf1",
  "illustrations/yoji-0039.webp": "a203429d64c3af32df9d34fab35b7e59effd0823a446326f32dba25468f1d351",
  "illustrations/yoji-0040.webp": "c4ce7e5eff520fe712e4bf8d815abfe48ca212ab2fdb306a6f42d37af1edcc3a",
  "illustrations/yoji-0041.webp": "e9d0d93391e21a9366dcde0f5d7c8e676f21d9e7e23ef491dba7c08784279788"
};
for(const [p,digest] of Object.entries(art013)){
 assert(paths.has(p),'missing imported image '+p);
 assert.equal(createHash('sha256').update(readFileSync(new URL('../public/'+p,import.meta.url))).digest('hex'),digest,'art checksum '+p);
}

// 0.8.14: exact hashes for the reviewed 42–51 images.
const art014={
  "illustrations/yoji-0042.webp": "872884d8785188f162b855d97ad30a53df2e1c742509b1ba039d393d3e929c10",
  "illustrations/yoji-0043.webp": "1daff49d1939ecabab52a35d54c36638706c928362236260c4f170bbde298971",
  "illustrations/yoji-0044.webp": "cd3492f77aac2303dc6854170de492ae672ce67d42f431354b9c7fa6cacf4f96",
  "illustrations/yoji-0045.webp": "54312344703039b1232e54790390d99b8d79efb4a044c0d6da270bee582d23d9",
  "illustrations/yoji-0046.webp": "cefadc992c634f1ac8511090bc5a4f9271ef4433022ebce04901e1248e975083",
  "illustrations/yoji-0047.webp": "f9af405a8734877dbf9a794ac875c2fc626d395e9ce06ca4a7ab1d34b15e8375",
  "illustrations/yoji-0048.webp": "3fcc6167b7fdf155158fe46289ab20997ab8632da5b27a9ae62b0d58d969f132",
  "illustrations/yoji-0049.webp": "e7ca21a1878634db90c13101c23a224c7983f54a6f75a42f1af1c5010854ddac",
  "illustrations/yoji-0050.webp": "2370942d2d3f519e68c85c89a9b93ac139e3dc6cdcea24d77050a61906a66271",
  "illustrations/yoji-0051.webp": "9bcf656f2f8827aeba73041628abbec42e0455b07e2d267ef6ede10f417a88e5"
};
for(const [p,digest] of Object.entries(art014)){
 assert(paths.has(p),'missing imported image '+p);
 assert.equal(createHash('sha256').update(readFileSync(new URL('../public/'+p,import.meta.url))).digest('hex'),digest,'art checksum '+p);
}

// 0.8.15 reviewed image hashes; verify the deployed bytes without changing quiz eligibility.
const art015={
  "illustrations/yoji-0052.webp": "f7904a015a00efc01bc3ceaa0303a5931e7b3efe604922af7ecd8c81b5f2476f",
  "illustrations/yoji-0053.webp": "995c8d3426b6524b07dadc49487bc454c7c442f75d495ce3eeb9c3380537ed72",
  "illustrations/yoji-0054.webp": "bc07fdd4a0b0ab42830e0b75c9be57041c061ae7449800c0a32f56e0d231d069",
  "illustrations/yoji-0055.webp": "e3949b5e0ac8e93914cf36518a6bd7ca8acec75577fdb0b82dc39d33fac3787e",
  "illustrations/yoji-0056.webp": "e969cd22491f645271feed1b8ce7b57934edabfaf6dd36c34876f46ee6d3f97b",
  "illustrations/yoji-0057.webp": "f517d1f3c4165f192785baee2a621427b88454195cb71d3e2cf8a7ef03525d2b",
  "illustrations/yoji-0058.webp": "04050725533563247101cead5abd27f8b497f8519b6798c5109ad87e84a0266c",
  "illustrations/yoji-0059.webp": "03fda5ceb4b923d212920684852c819b4b7ff7e4aa6b84a67865d56a3119ddf4",
  "illustrations/yoji-0060.webp": "445a86a26fd7661be8eaa93b08f043c744f55bafa1c2dc58b61aede108e2fc90",
  "illustrations/yoji-0061.webp": "dfe80f1a5caca5c01c250082050b4c268693faab5e28ae418e7fb35f68805e94"
};
for(const [p,digest] of Object.entries(art015)){
 assert(paths.has(p),'missing imported image '+p);
 assert.equal(createHash('sha256').update(readFileSync(new URL('../public/'+p,import.meta.url))).digest('hex'),digest,'art checksum '+p);
}

// 0.8.16 reviewed image hashes.
const art016={
  "illustrations/yoji-0062.webp": "ee4f113b67d2dd56e5b41bbe01324d2d694272f140c8820dcbf0f435bb4b6e87",
  "illustrations/yoji-0063.webp": "c803d596195e0f988fd5aa251710faeec8d1df018508675cad4f7279db39c403",
  "illustrations/yoji-0064.webp": "eaf7523c7898f12edbfdeaec4e4fbd0e996e1790076950b4ab7583594d85fb70",
  "illustrations/yoji-0065.webp": "54e4f5e91578cce437e02dccb54c68d7efa3a518ae09bdbe99b27be9ea38c233",
  "illustrations/yoji-0066.webp": "e145784951e9155fba7895f9602add2422aa8558852a30ff064816211c76f805",
  "illustrations/yoji-0067.webp": "c9239262a9b924e1e8c4f70438a683c899de38e9e0d3e59f876dafa8b5aec179",
  "illustrations/yoji-0068.webp": "ac8e1d6b570520da26c52742eda7792d63eb34fdab334d1722b1618480604c37",
  "illustrations/yoji-0069.webp": "e13cafb13eaa65ba8c507bbfd5366d906f3dc507a808379fdbe31e6f5c12d320",
  "illustrations/yoji-0070.webp": "baf919879fb0e593bb743b080633444f781defbd0ddb880c06ad57c69485b7f2",
  "illustrations/idiom-0001.webp": "cade9af15c504a0fdd97bbf7b9f2b57fccb972c2b195d06c9dadbacf58d054f8"
};
for(const [p,digest] of Object.entries(art016)){
 assert(paths.has(p),'missing imported image '+p);
 assert.equal(createHash('sha256').update(readFileSync(new URL('../public/'+p,import.meta.url))).digest('hex'),digest,'art checksum '+p);
}

// 0.8.17 reviewed image hashes; verify the deployed bytes without changing quiz eligibility.
const art017={
  "illustrations/idiom-0002.webp": "db7d7e37765f3f12de0fa8487231372b597652cc4b0fc17ed3dcd4225c912979",
  "illustrations/idiom-0003.webp": "bb7e41fc94aadd1adcf423f2e95e36fbb112d27cec1894035a7b7894d01a7cf4",
  "illustrations/idiom-0004.webp": "82372e8790e221bb4f7c9b868736fb0e4aef584cdfa351db0ed3a18217f81465",
  "illustrations/idiom-0005.webp": "dce6258a4ef85445f23e389214fc7f00cd8beb5218073ebe6f7c313de7d2155e",
  "illustrations/idiom-0006.webp": "715a57bfc4e2954c00a8317798252c68db88676143fda7332588e028fe00ed7f",
  "illustrations/idiom-0007.webp": "73bd001084a3895029b1fdd290650fc6d5f3c4bd07ca2939819a6b8e8bafd2f9",
  "illustrations/idiom-0008.webp": "126fed109021c194a91d0fe419ab615ad00ae7b2b639ccce7c20eecf9a85e8e3",
  "illustrations/idiom-0009.webp": "5a0bba7c4145309395d27e2e69e7dd577b3674633e0cbb7b36fa73a4052fff3a",
  "illustrations/idiom-0010.webp": "c56a8b981189723788740b83d2c7ef2e01b19ea73b47d7b9169a7e42ecb48d28",
  "illustrations/idiom-0011.webp": "6f2761aae841ec94d28537a003157e7c4412da2f58721879e6ed914d6b5f3e93"
};
for(const [p,digest] of Object.entries(art017)){
 assert(paths.has(p),'missing imported image '+p);
 assert.equal(createHash('sha256').update(readFileSync(new URL('../public/'+p,import.meta.url))).digest('hex'),digest,'art checksum '+p);
}

// 0.8.18 reviewed idiom image checksums.
const art018={
  "illustrations/idiom-0012.webp": "8781887c294828f42228107db85331ffcd2fbf2e37b7a19fcbe1a88bbbbc54ee",
  "illustrations/idiom-0013.webp": "5a67b7f818c3dc871cfc729a073de370e177301c2cb9a5af1a88b6f6f579175d",
  "illustrations/idiom-0014.webp": "056bcb3a5838b8270d45ab2b5e67b6f1d87b730968b95d213e3e18ce8984a09f",
  "illustrations/idiom-0015.webp": "1ba72e4fe47790ba64c4445c7f2ac3e236dfbaaffd4d7a11efbc562e1053bb9f",
  "illustrations/idiom-0016.webp": "0491490471ca0e7165090a79128dbb1d6b357d8d9cff8e23cdfb7712387699d4",
  "illustrations/idiom-0017.webp": "b0b0291b6bd2b183983037ab9f0b802f7126a01c2fc895e908579c7687d3de21",
  "illustrations/idiom-0018.webp": "6b900b1347bf132b08054c7f40a54a5e27864171c7e28bca01cc10bd4a71a4a8",
  "illustrations/idiom-0019.webp": "6848a3132071e8f68faba98ad8f2f83433f6b4476f8af18d54f04dcc398cae05",
  "illustrations/idiom-0020.webp": "715f9fea6a234d3e11a1714305f44308e34473b1c45fda601f0b3ddf32c4274f",
  "illustrations/idiom-0021.webp": "a6278ec06f7608a9289f9409755c255e66929cb2edb34b7d8a5044e566b4a109"
};
for(const [p,digest] of Object.entries(art018)){
 assert(paths.has(p),'missing imported image '+p);
 assert.equal(createHash('sha256').update(readFileSync(new URL('../public/'+p,import.meta.url))).digest('hex'),digest,'art checksum '+p);
}

// 0.8.19 reviewed idiom image checksums.
const art019={
  "illustrations/idiom-0022.webp": "f7aab01f0bc6e4e257b42f3d849db313d2b169c2e5100c3719499a87ad03a6bf",
  "illustrations/idiom-0023.webp": "bec6b26ee7f5662cb64c472bfac25e580cd9bb88e31fae76cdac77b03f79ebb4",
  "illustrations/idiom-0024.webp": "9037ca61198c88d16092f187236fbe650f955037fac05d503d7b3fdd359e5256",
  "illustrations/idiom-0025.webp": "3bf93b10f91e43e3cf6e13bf25d01b60507ac07d4a83286ed1f95d9c0a2830e7",
  "illustrations/idiom-0026.webp": "0319c6388b3783d69676c61f47ca37b621761c0806dbdfc638660ab8da2245fa",
  "illustrations/idiom-0027.webp": "8f82990a2c747fe0767e51f79535970bc86369dfa44660e205839ef9441f32e6",
  "illustrations/idiom-0028.webp": "c45708c90a7d145a0b56034ac6b95482d5861b7e133ca795eb09150eb1d90544",
  "illustrations/idiom-0029.webp": "a16d72b02fc96f798b188fef250e6dbaf86df2d7fb8f8db8a3743dd8381f5b82",
  "illustrations/idiom-0030.webp": "06f5a2b3c525c078f8a9f57822e8436d9069bafa7071242a6de28fc579ece08f",
  "illustrations/idiom-0031.webp": "d20cfcdf805cf57ca6fb423169e10fbfa2dc2201faef2c95fd1b7de0216c24bb"
};
for(const [p,digest] of Object.entries(art019)){
 assert(paths.has(p),'missing imported image '+p);
 assert.equal(createHash('sha256').update(readFileSync(new URL('../public/'+p,import.meta.url))).digest('hex'),digest,'art checksum '+p);
}

// 0.8.20 reviewed idiom image checksums.
const art020={
  "illustrations/idiom-0032.webp": "598c00fc6d89523854e5b23950c28de021c7d46bd2fa82939669beab2943cff0",
  "illustrations/idiom-0033.webp": "90491dc61a580eaa56cc53ea909ff3cff922bb45d019efa1b971fbbe874a58fa",
  "illustrations/idiom-0034.webp": "4aba18618cbe804c84ca4867d904a5f5831a85a40b4d334ebceb34d57c5ea94a",
  "illustrations/idiom-0035.webp": "7974884cc46a61a993a945a835903d3520c46c9936e9175cfbbe2e0d15bcc617",
  "illustrations/idiom-0036.webp": "8cb6f63baea03c10644c3e07eb63288612b1c0a9a36db4a06e75f1b64ef83757",
  "illustrations/idiom-0037.webp": "ce4f3f6f83d9898d9124145a3afd102d0c2b63de671a850fb33e2e3bd5d9391a",
  "illustrations/idiom-0038.webp": "b55527a53716557d9cfa19958a207c8ccc515d87dafe3d516ed50962e39daa5a",
  "illustrations/idiom-0039.webp": "f63d772d7caf69fe2ea3eb4d7f9ecf364a3a95097dc876fa5e5226a8f704cbe9",
  "illustrations/idiom-0040.webp": "42bc59dac13177f48dc2c1353f23c0f37c81cb172e78aafeaf8cd1b983cee1d3",
  "illustrations/idiom-0041.webp": "cbf3edb33f900f882163dc2f12b45f680a5d94f5904421ca9478b84460c0737d"
};
for(const [p,digest] of Object.entries(art020)){
 assert(paths.has(p),'missing imported image '+p);
 assert.equal(createHash('sha256').update(readFileSync(new URL('../public/'+p,import.meta.url))).digest('hex'),digest,'art checksum '+p);
}

// 0.8.21 reviewed idiom image hashes.
const art021={
  "illustrations/idiom-0042.webp": "cda770694bb2e5386a2de7ee34267c6d481d199f6604ab404a6b5ebfb776b6b8",
  "illustrations/idiom-0043.webp": "d1ca51cc1912deb72a78101019252745c317ae6887619acd52472c2c4cf53278",
  "illustrations/idiom-0044.webp": "8bc4aa340798e3b727aecd71e421ab19a5461e354c5a837c6cc2d56febe7044c",
  "illustrations/idiom-0045.webp": "7540190c60245a4e4043118a85a5c334243adedb83a395ac0379d875efd1a778",
  "illustrations/idiom-0046.webp": "6fe1102a62c4396f223d54bc9aa794d39df23306838ad25327359ec03b2ae1ca",
  "illustrations/idiom-0047.webp": "c95ab8e1a9153585e2598382b4700bcbd48eb494e0aa69cc89277e08a1c2040c",
  "illustrations/idiom-0048.webp": "d0bcffff65720669e8428dba97f79a96c399a8ac0c1f7bfb0fcd77bc54b22e0d",
  "illustrations/idiom-0049.webp": "62763b8d34cb4f1498cb431a6db28c384d11bca7162a722d6a0e95bc8fc7253c",
  "illustrations/idiom-0050.webp": "80eb8279ebe91c758c5177358c5131b0c27cda35ab1fea609ea8ded1f70523f3",
  "illustrations/idiom-0051.webp": "d58121594a5873628b01699149af215726108f5715e6e63529b01ae98f990c0a"
};
for(const [p,digest] of Object.entries(art021)){
 assert(paths.has(p),'missing imported image '+p);
 assert.equal(createHash('sha256').update(readFileSync(new URL('../public/'+p,import.meta.url))).digest('hex'),digest,'art checksum '+p);
}

// 0.8.22 reviewed idiom image hashes.
const art022={
  "illustrations/idiom-0052.webp": "e2d8ad0cb558a9fda50a01922e8999d84f81309a9a05e7e5181950a7ef6226be",
  "illustrations/idiom-0053.webp": "b42e7928b7c41e798e28fff4bf3b221202f64c9ceb982542a25052e2f2699f65",
  "illustrations/idiom-0054.webp": "21513802ec38b03af11fbdcc9b5dd50265012cd6da00500e05a0a470e9d0fe3d",
  "illustrations/idiom-0055.webp": "7049c96661796616dbc0af735be41a234f9983addfcc8ed73fea4257025c92ee",
  "illustrations/idiom-0056.webp": "82d1c8e586116d6ef1b0d1db6ccd115a9e7dc197bbacaf78b54c0123b4b96a44",
  "illustrations/idiom-0057.webp": "c28a543655e3167f5fdcc963f5bd76f8734b6218f57065ef2b476f12bc5b1bd7",
  "illustrations/idiom-0058.webp": "e6508d0c952099d09f2ca442db6d14a170e1239e76e8b9d0df3f5e2439f822c5",
  "illustrations/idiom-0059.webp": "5e595f01720de150535f39b550b61727810bf1c0ee454bc56b4aaee065457e02",
  "illustrations/idiom-0060.webp": "5dc9436a7bc0692493ff826b86406f7d0351d1e16cd61c1da71cb86f45f82cd2",
  "illustrations/idiom-0061.webp": "346e20e895687a986495f5875c9824214e1d2e53d6ba18c1d793aba11ac7fd8e"
};
for(const [p,digest] of Object.entries(art022)){
 assert(paths.has(p),'missing imported image '+p);
 assert.equal(createHash('sha256').update(readFileSync(new URL('../public/'+p,import.meta.url))).digest('hex'),digest,'art checksum '+p);
}

// 0.8.23: reviewed dictionary image bytes and full dictionary illustration coverage.
const art023={
  "illustrations/idiom-0062.webp": "406db2a2b7d75af5b1885b2cda4cd324b10b480517d7dcd3fbcf8352908b73fc",
  "illustrations/idiom-0063.webp": "28ddd671abdb5da3a39fbf5b15f8f4391084a8e5bbc2cce01e446f426181320d",
  "illustrations/idiom-0064.webp": "5b4c64ab207ac581b8d0c321c5bfb4efb2eae1b4a3871294865b98dea1bfa850",
  "illustrations/idiom-0065.webp": "ae692a692e5df3101316a3e38aeeb2ba466d280805031305a14e5bb9c3c47a9a",
  "illustrations/idiom-0066.webp": "344cabb24ef3df2a0d07a2b7133e80d2a4327bd52e62763c8e2d3d4187d7b1e3",
  "illustrations/idiom-0067.webp": "6a22a7e16160b5dc8433302a0a88ece11bbb8508c1c6bf00f43ae84f9ba0ab4e",
  "illustrations/idiom-0068.webp": "b9cfb5a1beb7818c098476820130c1d5b8df04252a2a79e674c1fffce954420d",
  "illustrations/idiom-0069.webp": "4fc679cabe95ac4a95f260644c1386bee244ab9302df60d54889433717d48f40",
  "illustrations/idiom-0070.webp": "c7fcaf361037e3b50e0d710bc6619b6f78dd4323cbc5449b94c9b538928b9d77"
};
for(const [p,digest] of Object.entries(art023)){
 assert(paths.has(p),'missing imported image '+p);
 assert.equal(createHash('sha256').update(readFileSync(new URL('../public/'+p,import.meta.url))).digest('hex'),digest,'art checksum '+p);
}
assert.equal(paths.size,221,'dictionary image coverage');
assert([...paths].every(p=>p.endsWith('.webp')),'dictionary images must reference WebP');
