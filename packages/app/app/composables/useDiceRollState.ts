export interface DiceRollSnapshot { notation: string; results: number[]; total: number; ts: number }
export function useDiceRollState() {
 const lastRoll=useState<DiceRollSnapshot|null>('dm-dice-last-roll',()=>null)
 const publishRoll=(roll:DiceRollSnapshot)=>{lastRoll.value={...roll,results:[...roll.results]}}
 return {lastRoll,publishRoll}
}
