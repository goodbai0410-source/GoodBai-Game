

export const CANVAS_WIDTH = 800;
export const CANVAS_HEIGHT = 600;

export const PLAYER_SPEED = 5;
export const PLAYER_RADIUS = 35; 
export const PLAYER_MAX_HP = 5;
export const PLAYER_FIRE_RATE = 200;

export const MELEE_COOLDOWN = 500;
export const MELEE_RANGE = 70;
export const MELEE_DAMAGE = 3;

export const ENEMY_SPAWN_RATE_BASE = 1200; // ms - faster for more intensity
export const LEVEL_UP_SCORE = 500; // Level up difficulty
export const ULTIMATE_THRESHOLD = 250; // Points needed for ultimate

export const VICTORY_SCORE = 10000; // Game Clear Score
export const BREAKDANCE_THRESHOLD = 2000; // Trigger dance every 2000 pts
export const BREAKDANCE_DURATION = 4000; // ms

export const OBSTACLE_COUNT = 5;
export const OBSTACLE_SIZE = 40;

// Lightning Solo Config
export const LIGHTNING_THRESHOLD = 320;
export const LIGHTNING_DURATION = 5000; // 5 seconds

export const COLORS = {
  background: '#111111',
  playerSkin: '#ffdbac',
  playerHair: '#000000',
  playerJacket: '#1a1a1a',
  playerPants: '#222222',
  playerBelt: '#dc2626',
  guitarBody: '#f59e0b',
  guitarNeck: '#3e2723',
  playerShield: '#22d3ee',
  
  projectileGuitar: '#facc15', // Sunflower Yellow
  projectileSoundwave: '#ec4899', // Heart Pink
  projectileSunflowerCenter: '#451a03', // Dark Brown for sunflower center
  
  lightningBlue: '#60a5fa',
  lightningCore: '#e0f2fe',
  
  enemyBasicSkin: '#4ade80',
  enemyFastSkin: '#f87171',
  enemyTankSkin: '#94a3b8',
  enemyClothes: '#475569',
  
  obstacleAmp: '#334155',
  obstacleGuitar: '#b45309',

  particleFire: '#facc15',
  particleBlood: '#166534',
  text: '#ffffff',
  uiPrimary: '#d946ef',
  
  ultimateFlash: '#fff1f2', // Flash color for smash
};

export const UI_TEXT = {
  gameTitleCN: "愤怒的老谢",
  gameTitleEN: "ANGRY XIE",
  score: { en: "SCORE", cn: "分数" },
  level: { en: "LEVEL", cn: "关卡" },
  kills: { en: "KILLS", cn: "击杀" },
  start: { en: "START GIG", cn: "开始演出" },
  gameOver: { en: "GIG CANCELLED", cn: "演出中断" },
  victory: { en: "LEGENDARY!", cn: "演出完美 (通关)" },
  paused: { en: "TUNING...", cn: "调音中..." },
  resume: { en: "PRESS 'P' TO ROCK", cn: "按 'P' 继续摇滚" },
  guide: { en: "CONTROLS", cn: "操作指南" },
  tryAgain: { en: "ENCORE", cn: "安可 (再来一次)" },
  menu: { en: "BACKSTAGE", cn: "后台 (主菜单)" },
  ultimateReady: { en: "ULTIMATE READY!", cn: "必杀技就绪！" },
  pressR: { en: "PRESS 'R'", cn: "按 'R' 键" },
  soloMode: { en: "LIGHTNING SOLO!", cn: "闪电 SOLO!" },
  breakdance: { en: "DANCE BREAK!", cn: "斗舞时刻!" },
};

export const ACHIEVEMENTS_DATA = [
  { id: 'first_blood', title: 'First Note / 第一音符', description: 'Kill your first zombie', icon: 'fa-skull' },
  { id: 'survivor', title: 'Headliner / 压轴巨星', description: 'Reach Level 3', icon: 'fa-star' },
  { id: 'guitar_god', title: 'Shred God / 速弹之神', description: 'Get the Soundwave upgrade', icon: 'fa-guitar' },
  { id: 'impenetrable', title: 'Stage Dive / 舞台跳水', description: 'Block a hit with a shield', icon: 'fa-shield-halved' },
  { id: 'horde_slayer', title: 'Mosh Pit / 冲撞区', description: 'Kill 50 zombies', icon: 'fa-users-slash' },
];