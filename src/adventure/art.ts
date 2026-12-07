import type {Picture} from '../engines/quizEngine';
// Dedicated adventure art, separate from the 431 educational illustrations.
export const adventureArt={
 tower:{path:'adventure/tower-world.webp',alt:'山々の向こうにそびえる白い試練の塔と青い星の旗。'},
 hall:{path:'adventure/castle-hall.webp',alt:'青い旗と金色の星の紋章がある、光が差し込む城の大広間。'},
 guardian:{path:'adventure/castle-guardian.webp',alt:'青いマント、星の盾と魔法の杖を持つ笑顔の守護騎士。'},
 chest:{path:'adventure/treasure-chest.webp',alt:'青と金色の星の宝箱。'}
} satisfies Record<string,Picture>;

// Only display assets actually registered in the offline catalog.
import catalog from '../../public/adventure/catalog.json';
import pack from './art-pack.json';
const registered=new Set(catalog);
const optional=(id:string):Picture|undefined=>{const p=pack.find(x=>x.id===id);return p&&registered.has(p.path)?{path:p.path,alt:p.alt}:undefined};
// Species and stage names are stable asset IDs. Unregistered species retain the fallback.
const evolutionIds=['egg','hatchling','young','final'] as const;
export const spiritArt=(id:string)=>evolutionIds.map(stage=>optional(id+'-'+stage));
export const lightArt=spiritArt('light');
export const completeSpiritArt=(id:string)=>spiritArt(id).every(p=>p!==undefined);
export const worldArt=['world-grassland','world-wisdom-forest','world-ancient-desert','world-emotion-lake','world-snow-mountains','world-sky-islands'].map(optional);
export const optionalArt={grassland:worldArt[0],forest:optional('spirit-forest'),detective:optional('detective-guild')};

// One stable asset pair per ten-floor chapter; unproduced chapters retain the emblem.
// Endless tower has a different identity and never accidentally uses a regular boss.
const towerChapterIds=['castle','garden','library','ruins','ice','flame','crystal','thunder','sky','star'] as const;
export function towerArtForFloor(floor:number):{hall?:Picture;guardian?:Picture}|undefined{
 if(!Number.isInteger(floor)||floor<1||floor>100)return undefined;
 const chapter=towerChapterIds[Math.floor((floor-1)/10)];
 if(chapter==='castle')return {hall:adventureArt.hall,guardian:adventureArt.guardian};
 return chapter?{hall:optional('tower-'+chapter+'-hall'),guardian:optional('tower-'+chapter+'-guardian')}:undefined;
}
