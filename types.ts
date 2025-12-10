

export enum GameState {
  START = 'START',
  PLAYING = 'PLAYING',
  PAUSED = 'PAUSED',
  GAME_OVER = 'GAME_OVER',
  CINEMATIC = 'CINEMATIC', // For Ultimate
  BREAKDANCE = 'BREAKDANCE', // For 2000pt Dance Off
  VICTORY = 'VICTORY', // For 10000pt Clear
}

export enum EnemyType {
  BASIC = 'BASIC',
  FAST = 'FAST',
  TANK = 'TANK',
}

export enum PowerUpType {
  WEAPON_BOOST = 'WEAPON_BOOST',
  SHIELD = 'SHIELD',
}

export enum ObstacleType {
  AMP = 'AMP',
  GUITAR_STAND = 'GUITAR_STAND',
}

export interface Position {
  x: number;
  y: number;
}

export interface Vector {
  x: number;
  y: number;
}

export interface Entity {
  id: number;
  pos: Position;
  radius: number;
  color: string;
}

export interface Player extends Entity {
  speed: number;
  hp: number;
  maxHp: number;
  weaponLevel: number;
  hasShield: boolean;
  invincibleUntil: number;
  lastShotTime: number;
  lastMeleeTime: number; // For 'Y' key attack
  ultimateReady: boolean; // Flag to show UI prompt
  lightningEndTime: number;
}

export interface Projectile extends Entity {
  vel: Vector;
  damage: number;
  rotation: number;
  type: 'GUITAR' | 'SOUNDWAVE' | 'LIGHTNING';
}

export interface Enemy extends Entity {
  type: EnemyType;
  vel: Vector;
  hp: number;
  maxHp: number;
  scoreValue: number;
  damage: number;
}

export interface PowerUp extends Entity {
  type: PowerUpType;
  vel: Vector; 
}

export interface Obstacle {
  id: number;
  pos: Position;
  radius: number;
  type: ObstacleType;
}

export interface Particle extends Entity {
  vel: Vector;
  life: number;
  maxLife: number;
  decay: number;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlocked: boolean;
}

export interface GameStats {
  score: number;
  level: number;
  enemiesKilled: number;
  timeSurvived: number;
}