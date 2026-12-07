// Optional platform feedback. Unsupported devices simply remain silent.
export type HapticEffect='correct'|'clear'|'evolve'|'victory';
const patterns:Record<HapticEffect,number|number[]>={correct:18,clear:[24,35,35],evolve:[18,40,18,40,35],victory:[30,40,30,40,50]};
export function supportsHaptics(){return typeof navigator!=='undefined'&&typeof navigator.vibrate==='function'}
export function playHaptic(effect:HapticEffect){try{if(supportsHaptics()&&typeof document!=='undefined'&&document.visibilityState!=='hidden')navigator.vibrate(patterns[effect])}catch{}}
export function stopHaptics(){try{if(supportsHaptics())navigator.vibrate(0)}catch{}}
