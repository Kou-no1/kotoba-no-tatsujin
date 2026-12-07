import {emptyLearning,validLearning} from '../engines/learning';
import type {Learning} from '../engines/learning';
const dbName='manabitane-kotoba-no-tatsujin-learning-v1';
const key='manabitane:kotoba-no-tatsujin:learning:v1';
const dbSeenKey=key+':db-seen';
const readError='学習記録を安全に読み込めません。元のデータは上書きしていません。再読み込みするか、学習の記録から復旧用データを書き出してください。';
let pending:Promise<unknown>=Promise.resolve();
function database():Promise<IDBDatabase>{
 return new Promise((resolve,reject)=>{
  if(!('indexedDB' in window)){reject(new Error('IndexedDB unavailable'));return}
  const r=indexedDB.open(dbName,1);let blocked=false;
  r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('state'))r.result.createObjectStore('state')};
  r.onsuccess=()=>{if(blocked)r.result.close();else resolve(r.result)};r.onerror=()=>reject(r.error);
  r.onblocked=()=>{blocked=true;reject(new Error('blocked'))};
 });
}
async function getDB():Promise<unknown>{
 const db=await database();
 try{return await new Promise((resolve,reject)=>{const tx=db.transaction('state','readonly');const r=tx.objectStore('state').get('learning');let value:unknown;
 r.onsuccess=()=>{value=r.result};r.onerror=()=>reject(r.error);tx.oncomplete=()=>resolve(value);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}finally{db.close()}
}
async function setDB(value:Learning):Promise<void>{
 const db=await database();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('state','readwrite');tx.objectStore('state').put(value,'learning');tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}finally{db.close()}
}
function rememberDatabase(){try{localStorage.setItem(dbSeenKey,'1')}catch{/* storage restrictions must not turn a committed DB write into a failure */}}
type Snapshot={state:Learning;fallback:boolean};
async function read():Promise<Snapshot>{
 // A legacy local fallback is authoritative: it may contain changes not yet in IDB.
 // Invalid or inaccessible storage is NOT the same thing as an empty first-run database.
 try{
  const raw=localStorage.getItem(key);
  if(raw!==null){const v:unknown=JSON.parse(raw);if(!validLearning(v))throw Error('invalid local record');return {state:v,fallback:true}}
  const seen=localStorage.getItem(dbSeenKey)==='1';
  const value=await getDB();
  if(value===undefined){if(seen)throw Error('previous database record missing');return {state:emptyLearning(),fallback:false}}
  if(!validLearning(value))throw Error('invalid database record');
  rememberDatabase();return {state:value,fallback:false};
 }catch{throw new Error(readError)}
}
export async function loadLearning():Promise<Learning>{await pending.catch(()=>undefined);return (await read()).state}
export function updateLearning(change:(old:Learning)=>Learning):Promise<Learning>{
 const work=async()=>{
  const snapshot=await read(),next=change(snapshot.state);
  if(!validLearning(next))throw new Error('学習記録の形式が正しくありません。保存を中止しました。');
  // If a fallback exists, update it FIRST so that an uncleared fallback can never
  // shadow a newer DB write. If this write fails, leave both records untouched.
  if(snapshot.fallback)localStorage.setItem(key,JSON.stringify(next));
  try{await setDB(next)}catch{
   if(!snapshot.fallback)localStorage.setItem(key,JSON.stringify(next));
   return next;
  }
  rememberDatabase();
  try{localStorage.removeItem(key)}catch{/* an existing fallback now contains the same committed data */}
  return next;
 };
 const job:Promise<Learning>=pending.catch(()=>undefined).then(async()=>{
  if(typeof navigator!=='undefined'&&navigator.locks)return await navigator.locks.request(dbName,work);
  return await work();
 });
 pending=job;return job;
}
function downloadJson(value:unknown,filename:string){
 const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function downloadLearning(state:Learning){
 downloadJson(state,'kotoba-learning-'+new Date().toISOString().slice(0,10)+'.json');
}
export async function downloadCurrentLearning(){downloadLearning(await loadLearning())}
export async function downloadRecovery(){
 await pending.catch(()=>undefined);
 // Read-only diagnostic export. A corrupt original is preserved, not normalized
 // into an empty valid record. This is not an importable learning backup.
 const recovery:{format:string;at:string;localRaw?:string|null;databaseRaw?:unknown;localError?:string;databaseError?:string}={format:'kotoba-recovery-v1',at:new Date().toISOString()};
 try{recovery.localRaw=localStorage.getItem(key)}catch(e){recovery.localError=String(e)}
 try{recovery.databaseRaw=await getDB()??null}catch(e){recovery.databaseError=String(e)}
 downloadJson(recovery,'kotoba-recovery-'+recovery.at.slice(0,10)+'.json');
}
