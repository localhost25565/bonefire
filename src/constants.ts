// All numbers that shape how the game feels. Debug controls change them live.
export const DEFAULTS = {
  gathererSpeed: 2.8, hunterSpeed: 3.0, scoutSpeed: 3.9, babySpeed: 2.2,
  gathererHp: 45, hunterHp: 75, guardHp: 95, scoutHp: 55,
  gathererDamage: 4, hunterDamage: 11, wildPower: .6,
  hunterRange: 4.6, meleeRange: 1.3,
  windUp: 0.3, attackEvery: 1.1,
  gatherFood: 1.6, gatherWood: 1.3, gatherStone: 1.0, carry: 10,
  hatchTime: 25, tameTime: 3, tameFood: 20, babyStays: 80, nestFades: 20, kinSight: 10, scaredFor: 5, teamSight: 9, blocks: 6.5, packSight: 26, haul: 60, haulFrom: 7, grassBack: 150, growTime: 20,
  firstRaid: 480, raidEvery: 200, tribeNear: 112,
  idleWork: 12, seesDanger: 6.5, runs: 1.2, guardSight: 5.5, guardChase: 15, guardSees: 20, guardReach: 18, guardWarns: 20, guardShield: .65, fireLight: 6.5,
  familyTime: 5, childChance: .08, childGrow: 25, breedTime: 6,
  shamanChance: .06, shamanGrows: .02, shamanMax: .2, shamanHeals: 2, shamanReach: 5, ritualFood: 40, ritualTime: 6, ritualWorks: .5, ritualRest: 300, calmRest: 240, calmReach: 11, calmTime: 14, spiritRest: 600, spiritReach: 14, spiritTime: 6, teaches: .08, skillMax: .2, senseSky: 20, senseRaid: 15, perTent: 4, perPen: 4, tribeTrain: 36, tribeGrow: 120, tribeEgg: 420,
  dayLength: 600, sunLasts: 240, rainLasts: 90,
  farmGrows: 1.4, farmHolds: 90, treeGrow: 300, berryGrow: 240, seedsPerTree: 2, berriesPerSeed: 60, plantTime: 1.6, farmerSpeed: 1.6, farmerSees: 6, searchTime: 2.5, fishFood: 1.1, fishCarry: 24, fishFar: 45, findChance: .12, scoutStops: 8,
  herdEvery: 120, herdWalks: 8, preySight: 3.8, meatSpeed: 5, meatCarry: 20, meatStays: 180, bodyFades: 2.3, soilHelps: 1.5, smilodonComes: .5, mammothsCome: .6, makeTime: 8, towerRange: 3, spikeHurts: 6, spikeShield: .7,
  seeFire: 15, seeTower: 19, seeBuilding: 8, seeUnit: 9, seeScout: 14, seeGuard: 12, seeFlying: 15,
};
export const K = { ...DEFAULTS };
export type Cost = { food: number; wood: number; stone: number };
export const COST: Record<string, Cost> = {
  child: { food: 30, wood: 0, stone: 0 },
  egg: { food: 40, wood: 0, stone: 0 },
  hut: { food: 0, wood: 50, stone: 0 },
  pen: { food: 0, wood: 40, stone: 20 },
  wall: { food: 0, wood: 5, stone: 0 },
  spikes: { food: 0, wood: 3, stone: 0 },
  gate: { food: 0, wood: 25, stone: 10 },
  farm: { food: 0, wood: 40, stone: 0 },
  tower: { food: 0, wood: 45, stone: 15 },
};
/** Seconds one gatherer needs to build it. */
export const BUILD: Record<string, number> = { hut: 12, pen: 12, wall: 2.2, spikes: 1.6, gate: 6, farm: 9, tower: 12 };
/** What the tribe can make from a hunt. Everything but the saddle is made once and helps everyone. */
export type Item = "spears" | "armor" | "clothes" | "tools" | "saddle";
export const MAKE: Record<Item, { name: string; does: string; hide: number; bone: number; wood: number; stone: number }> = {
  spears: { name: "Bone spears", does: "Hunters hit 30% harder", hide: 0, bone: 5, wood: 30, stone: 0 },
  tools: { name: "Bone tools", does: "People gather 25% faster", hide: 0, bone: 4, wood: 0, stone: 20 },
  armor: { name: "Hide armor", does: "People take 25% less damage", hide: 6, bone: 2, wood: 0, stone: 0 },
  clothes: { name: "Warm clothes", does: "Snow does not slow people", hide: 4, bone: 0, wood: 0, stone: 0 },
  saddle: { name: "Saddle", does: "A hunter can ride one dinosaur", hide: 3, bone: 0, wood: 10, stone: 0 },
};
export type Species = "raptor" | "trike" | "galli" | "para" | "anky" | "theri" | "ptera" | "rex" | "boa" | "wolf" | "mammoth" | "smilodon" | "stego" | "arthro" | "dryo";
/** r = body radius, long = extra reach, wall = damage to walls and gates, tall = height for labels, leg = hip height. */
export type Dino = { name: string; job: string; /** What the others nearby do when one of them is hurt. */ kin: "help" | "run"; hp: number; speed: number; power: number; r: number; long: number; wall: number; tall: number; leg: number; guards: number; eggs: number; armor?: number; flies?: boolean; steals?: boolean; swims?: boolean; boss?: boolean; /** At home in the cold. */ winter?: boolean; /** Has live young instead of eggs, and this is what they are called. */ young?: string; /** Jumps at its prey: the first hit is much harder. */ pounces?: boolean; /** Its tail hits everyone close by, half as hard as its target. */ sweeps?: boolean; /** Runs away instead of fighting. */ prey?: boolean; /** What it does for your tribe on its own: the name of the button, and what it means. */ work?: [string, string]; /** Strong enough to carry a hunter. */ rides?: boolean; /** What is left after a hunt. */ meat: number; hide: number; bone: number; gives?: "food" | "wood" };
export const DINO: Record<Species, Dino> = {
  raptor: { name: "Utahraptor", work: ["Hunt", "With hunters"], job: "fast attacker", kin: "help", hp: 100, speed: 5, power: 15, r: .7, long: 0, wall: .4, tall: 2.5, leg: 1.2, guards: 1, eggs: 2, meat: 40, hide: 2, bone: 2, rides: true },
  trike: { name: "Triceratops", work: ["Guard", "Charges raiders"], job: "breaks walls and tents", kin: "help", hp: 260, speed: 2.7, power: 17, r: 1.25, long: 1, wall: 4, tall: 3.2, leg: 1.5, guards: 1, eggs: 2, meat: 120, hide: 4, bone: 4, rides: true },
  galli: { name: "Gallimimus", job: "the fastest, and steals eggs", kin: "run", hp: 65, speed: 7, power: 5, r: .6, long: .2, wall: .3, tall: 3, leg: 1.45, guards: 2, eggs: 2, steals: true, meat: 40, hide: 2, bone: 1, rides: true },
  para: { name: "Parasaurolophus", work: ["Carry", "For gatherers"], job: "carries lots of berries and hears raiders early", kin: "run", hp: 170, speed: 3.6, power: 6, r: 1.05, long: .8, wall: .4, tall: 3.3, leg: 1.6, guards: 2, eggs: 2, gives: "food", meat: 100, hide: 4, bone: 3, rides: true },
  anky: { name: "Ankylosaurus", work: ["Block", "A living wall"], job: "armored guard", kin: "help", hp: 230, speed: 2.3, power: 22, r: 1.2, long: .9, wall: 1, tall: 2.1, leg: 1.1, guards: 1, eggs: 2, armor: .5, meat: 90, hide: 3, bone: 4, rides: true },
  theri: { name: "Therizinosaurus", work: ["Cut wood", "Near your fire"], job: "cuts lots of wood", kin: "help", hp: 210, speed: 2.8, power: 19, r: .95, long: .8, wall: .6, tall: 4.1, leg: 1.8, guards: 1, eggs: 2, gives: "wood", meat: 90, hide: 4, bone: 3, rides: true },
  ptera: { name: "Pteranodon", work: ["Explore", "From the air"], job: "flies over water and walls", kin: "run", hp: 60, speed: 6, power: 7, r: .6, long: .4, wall: .2, tall: 3.4, leg: 1, guards: 2, eggs: 2, flies: true, meat: 20, hide: 1, bone: 2 },
  rex: { name: "T. rex", job: "the strongest fighter", kin: "help", hp: 620, speed: 3.5, power: 44, r: 1.45, long: 1.7, wall: 2, tall: 4.1, leg: 2.3, guards: 1, eggs: 1, boss: true, meat: 200, hide: 8, bone: 8, rides: true },
  boa: { name: "Titanoboa", job: "a giant snake that swims, and holds its prey", kin: "help", hp: 520, speed: 3.2, power: 27, r: 1.15, long: 1.5, wall: .4, tall: 1.7, leg: 2.27, guards: 1, eggs: 1, swims: true, boss: true, meat: 160, hide: 8, bone: 4 },
  wolf: { name: "Dire wolf", job: "fast pack hunter, stronger in the snow", kin: "help", hp: 80, speed: 5, power: 11, r: .6, long: .1, wall: .2, tall: 1.9, leg: 1, guards: 0, eggs: 0, winter: true, young: "pup", meat: 25, hide: 2, bone: 1 },
  mammoth: { name: "Mammoth", work: ["Haul wood", "Near your fire"], job: "hauls wood, strong, and does not mind the snow", kin: "help", hp: 380, speed: 2.7, power: 22, r: 1.35, long: 1.2, wall: 3, tall: 3.8, leg: 1.75, guards: 0, eggs: 0, winter: true, young: "calf", gives: "wood", meat: 180, hide: 10, bone: 6, rides: true },
  smilodon: { name: "Smilodon", work: ["Hunt", "With hunters"], job: "hunts at night, and its first jump hits very hard", kin: "help", hp: 130, speed: 4.8, power: 16, r: .7, long: .2, wall: .2, tall: 2, leg: 1, guards: 0, eggs: 0, young: "cub", pounces: true, meat: 35, hide: 3, bone: 2 },
  stego: { name: "Stegosaurus", work: ["Guard", "Sweeps raiders"], job: "guards, and its tail hits everyone close to it", kin: "help", hp: 270, speed: 2.4, power: 18, r: 1.2, long: 1, wall: 1.2, tall: 3.4, leg: 1.6, guards: 1, eggs: 2, sweeps: true, meat: 110, hide: 4, bone: 5, rides: true },
  arthro: { name: "Arthropleura", work: ["Feed soil", "At your farms"], job: "a giant millipede that makes plants grow faster", kin: "run", hp: 130, speed: 2, power: 6, r: .9, long: .4, wall: .2, tall: 1.2, leg: .8, guards: 2, eggs: 2, armor: .6, meat: 40, hide: 1, bone: 0 },
  dryo: { name: "Dryosaurus", job: "runs away, good to hunt", kin: "run", hp: 30, speed: 4.6, power: 0, r: .45, long: 0, wall: 0, tall: 1.9, leg: .95, guards: 0, eggs: 0, prey: true, meat: 40, hide: 1, bone: 1 },
};
