import type {Picture} from '../engines/quizEngine';
// Dedicated adventure art, separate from the 431 educational illustrations.
export const adventureArt={
 tower:{path:'adventure/tower-world.webp',alt:'山々の向こうにそびえる白い試練の塔と青い星の旗。'},
 hall:{path:'adventure/castle-hall.webp',alt:'青い旗と金色の星の紋章がある、光が差し込む城の大広間。'},
 guardian:{path:'adventure/castle-guardian.webp',alt:'青いマント、星の盾と魔法の杖を持つ笑顔の守護騎士。'},
 chest:{path:'adventure/treasure-chest.webp',alt:'青と金色の星の宝箱。'}
} satisfies Record<string,Picture>;
