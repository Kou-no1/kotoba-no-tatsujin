// Release policy only, not a receipt or a payment/security boundary.
export type AdventureFeature='tower.full'|'tower.endless'|'world.full'|'spirits.full'|'detective.full';
export interface AdventureAccess {floorLimit:number;worldLimit:number;hasAccess(feature:AdventureFeature):boolean}
export function accessPolicy(fullPreview:boolean):AdventureAccess{
 return {floorLimit:fullPreview?100:10,worldLimit:fullPreview?36:6,hasAccess:feature=>fullPreview&&['tower.full','tower.endless','world.full','spirits.full','detective.full'].includes(feature)};
}
// Full preview is a build option; the public build deliberately has no purchase UI.
export const adventureAccess=accessPolicy(import.meta.env.DEV||import.meta.env.VITE_ADVENTURE_ACCESS==='full-preview');
