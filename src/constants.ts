// All numbers that shape how the game feels. Debug controls change them live.
export const DEFAULTS = {
  gathererSpeed: 2.8, hunterSpeed: 3.0, raptorSpeed: 5.0, babySpeed: 2.2,
  gathererHp: 45, hunterHp: 75, raptorHp: 100,
  gathererDamage: 4, hunterDamage: 11, raptorDamage: 15, wildDamage: 9,
  hunterRange: 4.6, meleeRange: 1.3,
  windUp: 0.3, attackEvery: 1.1,
  gatherFood: 1.6, gatherWood: 1.3, gatherStone: 1.0, carry: 10,
  hatchTime: 25, tameTime: 3, tameFood: 20, babyStays: 80, growTime: 20,
  firstRaid: 240, raidEvery: 140,
  guardSight: 5.5, guardChase: 15, fireLight: 6.5,
  familyTime: 5, childGrow: 25, breedTime: 6,
  perTent: 5, tribeTrain: 36, tribeGrow: 85, tribeEgg: 200,
  dayLength: 300,
};
export const K = { ...DEFAULTS };
export type Cost = { food: number; wood: number; stone: number };
export const COST: Record<string, Cost> = {
  child: { food: 30, wood: 0, stone: 0 },
  egg: { food: 40, wood: 0, stone: 0 },
  hut: { food: 0, wood: 50, stone: 0 },
  pen: { food: 0, wood: 40, stone: 20 },
};
