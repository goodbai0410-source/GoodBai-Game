
import React, { useRef, useEffect, useState, useCallback } from 'react';
import { 
  GameState, Player, Projectile, Enemy, EnemyType, 
  PowerUp, PowerUpType, Particle, Achievement, Obstacle, ObstacleType 
} from '../types';
import { 
  CANVAS_WIDTH, CANVAS_HEIGHT, PLAYER_SPEED, PLAYER_RADIUS, 
  COLORS, ENEMY_SPAWN_RATE_BASE, LEVEL_UP_SCORE, ULTIMATE_THRESHOLD,
  ACHIEVEMENTS_DATA, PLAYER_MAX_HP, PLAYER_FIRE_RATE,
  OBSTACLE_COUNT, OBSTACLE_SIZE, LIGHTNING_THRESHOLD, LIGHTNING_DURATION,
  MELEE_COOLDOWN, MELEE_DAMAGE, MELEE_RANGE, VICTORY_SCORE, BREAKDANCE_THRESHOLD, BREAKDANCE_DURATION
} from '../constants';

interface GameCanvasProps {
  gameState: GameState;
  setGameState: (state: GameState) => void;
  onScoreUpdate: (score: number, level: number, hp: number, maxHp: number, ultimateReady: boolean, lightningActive: boolean) => void;
  onAchievementUnlock: (achievement: Achievement) => void;
  setFinalStats: (stats: { score: number; level: number; killed: number }) => void;
}

// --- Audio System ---
class SoundManager {
  ctx: AudioContext | null = null;
  masterGain: GainNode | null = null; // For retro SFX (Distorted)
  cleanGain: GainNode | null = null; // For music (Clean)
  distortionCurve: Float32Array | null = null;

  constructor() {
    // No external audio files
  }

  init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      
      // 1. Retro Path (SFX)
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.3; 
      this.distortionCurve = this.makeDistortionCurve(400);
      this.masterGain.connect(this.ctx.destination);

      // 2. Clean Path (Music)
      this.cleanGain = this.ctx.createGain();
      this.cleanGain.gain.value = 0.8;
      this.cleanGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  makeDistortionCurve(amount: number) {
    const k = typeof amount === 'number' ? amount : 50;
    const n_samples = 44100;
    const curve = new Float32Array(n_samples);
    const deg = Math.PI / 180;
    for (let i = 0; i < n_samples; ++i) {
      const x = i * 2 / n_samples - 1;
      curve[i] = (3 + k) * x * 20 * deg / (Math.PI + k * Math.abs(x));
    }
    return curve;
  }

  playShoot(weaponLevel: number, isLightning: boolean) {
    if (!this.ctx || !this.masterGain || !this.distortionCurve) return;
    const now = this.ctx.currentTime;
    
    if (isLightning) {
        // ZAP SOUND
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.exponentialRampToValueAtTime(100, now + 0.1);
        
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        
        osc.connect(gain);
        gain.connect(this.cleanGain!); // Use clean path for crisp zap
        osc.start();
        osc.stop(now + 0.1);
        return;
    }

    const duration = 0.2;
    
    if (weaponLevel > 1) {
        // Magical Heart Sound
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
        gain.connect(this.cleanGain!);

        [440, 554, 659].forEach((freq, i) => { // A Major
            const osc = this.ctx!.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + i * 0.05);
            osc.connect(gain);
            osc.start(now + i * 0.05);
            osc.stop(now + 0.3 + i * 0.05);
        });
    } else {
        // Distorted Guitar Pluck
        const shaper = this.ctx.createWaveShaper();
        shaper.curve = this.distortionCurve;
        shaper.oversample = '4x';
        const volume = this.ctx.createGain();
        volume.gain.setValueAtTime(0.5, now);
        volume.gain.exponentialRampToValueAtTime(0.01, now + duration);
        shaper.connect(volume);
        volume.connect(this.masterGain);

        const rootFreq = 110; 
        [rootFreq, rootFreq * 1.5].forEach((freq) => {
            const osc = this.ctx!.createOscillator();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq, now);
            osc.connect(shaper);
            osc.start();
            osc.stop(now + duration);
        });
    }
  }

  playMelee() {
    if (!this.ctx || !this.masterGain || !this.distortionCurve) return;
    const now = this.ctx.currentTime;
    
    // Whoosh / Thud
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(40, now + 0.15);
    
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
    
    osc.connect(gain);
    // Slight distortion for impact
    const shaper = this.ctx.createWaveShaper();
    shaper.curve = this.distortionCurve;
    gain.connect(shaper);
    shaper.connect(this.masterGain);
    
    osc.start();
    osc.stop(now + 0.15);
  }

  playExplosion(volumeMod = 1.0) {
    if (!this.ctx || !this.masterGain || !this.distortionCurve) return;
    const now = this.ctx.currentTime;
    const duration = 0.4 * volumeMod;

    const shaper = this.ctx.createWaveShaper();
    shaper.curve = this.distortionCurve;
    const volume = this.ctx.createGain();
    volume.gain.setValueAtTime(0.8 * volumeMod, now);
    volume.gain.exponentialRampToValueAtTime(0.01, now + duration);
    shaper.connect(volume);
    volume.connect(this.masterGain);

    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.connect(shaper);
    noise.start();
  }

  playPowerUp() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.setValueAtTime(880, now + 0.3); 
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.linearRampToValueAtTime(0, now + 0.5);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();
    osc.stop(now + 0.5);
  }

  playBreakdanceTrack() {
      // Funky Beat
      if (!this.ctx || !this.cleanGain) return;
      const now = this.ctx.currentTime;
      
      const loopDuration = 0.5;
      const totalTime = BREAKDANCE_DURATION / 1000;
      
      for(let t = 0; t < totalTime; t += loopDuration) {
          const time = now + t;
          // Kick
          const kick = this.ctx.createOscillator();
          kick.frequency.setValueAtTime(150, time);
          kick.frequency.exponentialRampToValueAtTime(0.01, time + 0.1);
          const kGain = this.ctx.createGain();
          kGain.gain.setValueAtTime(0.8, time);
          kGain.gain.exponentialRampToValueAtTime(0.01, time + 0.1);
          kick.connect(kGain);
          kGain.connect(this.cleanGain);
          kick.start(time);
          kick.stop(time + 0.1);

          // Snare
          const snareTime = time + 0.25;
          const noise = this.ctx.createBufferSource();
          const buffer = this.ctx.createBuffer(1, 44100 * 0.1, 44100);
          const data = buffer.getChannelData(0);
          for(let i=0; i<data.length; i++) data[i] = Math.random() * 2 - 1;
          noise.buffer = buffer;
          const sGain = this.ctx.createGain();
          sGain.gain.setValueAtTime(0.5, snareTime);
          sGain.gain.exponentialRampToValueAtTime(0.01, snareTime + 0.1);
          noise.connect(sGain);
          sGain.connect(this.cleanGain);
          noise.start(snareTime);

          // Bass
          const bass = this.ctx.createOscillator();
          bass.type = 'square';
          bass.frequency.setValueAtTime(110, time); // A
          bass.frequency.setValueAtTime(130, time + 0.12); // C
          bass.frequency.setValueAtTime(146, time + 0.25); // D
          const bGain = this.ctx.createGain();
          bGain.gain.setValueAtTime(0.2, time);
          bGain.gain.linearRampToValueAtTime(0, time + 0.5);
          bass.connect(bGain);
          bGain.connect(this.cleanGain);
          bass.start(time);
          bass.stop(time + 0.5);
      }
  }

  playVictoryTrack() {
      // Triumphant Fanfare
      if (!this.ctx || !this.cleanGain) return;
      const now = this.ctx.currentTime;
      
      // Major Chord Stabs
      const chord = [261.63, 329.63, 392.00, 523.25]; // C Major
      
      const playStab = (time: number) => {
          chord.forEach(freq => {
              const osc = this.ctx!.createOscillator();
              osc.type = 'sawtooth';
              osc.frequency.value = freq;
              const gain = this.ctx!.createGain();
              gain.gain.setValueAtTime(0.2, time);
              gain.gain.exponentialRampToValueAtTime(0.01, time + 0.5);
              osc.connect(gain);
              gain.connect(this.cleanGain!);
              osc.start(time);
              osc.stop(time + 0.5);
          });
      };

      playStab(now);
      playStab(now + 0.2);
      playStab(now + 0.4);
      playStab(now + 0.8);
  }

  playCinematicTrack() {
      // Use internal synth since we removed the external file
      this.playHighDefSynthBuildUp();
  }

  stopCinematicTrack() {
     // No-op for synth fallback as it auto-stops
  }

  playHighDefSynthBuildUp() {
      if (!this.ctx || !this.cleanGain || !this.masterGain || !this.distortionCurve) return;
      const now = this.ctx.currentTime;
      
      // 1. RISING SYNTH (Clean)
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(50, now);
      osc.frequency.exponentialRampToValueAtTime(600, now + 8);
      
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.5, now + 8);
      
      osc.connect(gain);
      gain.connect(this.cleanGain);
      osc.start(now);
      osc.stop(now + 9);

      // 2. GUITAR SOLO (Distorted)
      const scale = [329.63, 392.00, 440.00, 493.88, 587.33, 659.25, 783.99, 880.00]; 
      const soloShaper = this.ctx.createWaveShaper();
      soloShaper.curve = this.distortionCurve;
      
      const soloMasterGain = this.ctx.createGain();
      soloMasterGain.gain.value = 0.4;
      soloShaper.connect(soloMasterGain);
      soloMasterGain.connect(this.masterGain);

      // Play rapid random notes for 8 seconds
      const noteDuration = 0.15; // Fast picking
      for(let t = 0; t < 8; t += noteDuration) {
          const noteTime = now + t;
          const freq = scale[Math.floor(Math.random() * scale.length)] * (Math.random() > 0.8 ? 2 : 1);
          
          const soloOsc = this.ctx.createOscillator();
          soloOsc.type = 'sawtooth';
          soloOsc.frequency.setValueAtTime(freq, noteTime);
          soloOsc.frequency.linearRampToValueAtTime(freq * 1.02, noteTime + noteDuration);

          const soloGain = this.ctx.createGain();
          soloGain.gain.setValueAtTime(0.3, noteTime);
          soloGain.gain.exponentialRampToValueAtTime(0.01, noteTime + noteDuration);

          soloOsc.connect(soloGain);
          soloGain.connect(soloShaper);
          soloOsc.start(noteTime);
          soloOsc.stop(noteTime + noteDuration);
      }

      // 3. DRUMS
      for(let i=0; i<32; i++) {
          const t = now + (i * 0.25);
          if (t > now + 8) break;
          const drum = this.ctx.createOscillator();
          drum.frequency.setValueAtTime(100, t);
          drum.frequency.exponentialRampToValueAtTime(0.01, t + 0.1);
          const dGain = this.ctx.createGain();
          dGain.gain.setValueAtTime(0.5, t);
          dGain.gain.exponentialRampToValueAtTime(0.01, t + 0.1);
          drum.connect(dGain);
          dGain.connect(this.cleanGain);
          drum.start(t);
          drum.stop(t+0.1);
      }
  }

  playSmashSound() {
      if (!this.ctx || !this.cleanGain) return;
      const now = this.ctx.currentTime;
      
      // Impact
      const osc = this.ctx.createOscillator();
      osc.frequency.setValueAtTime(100, now);
      osc.frequency.exponentialRampToValueAtTime(10, now + 1);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(1, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 2);
      osc.connect(gain);
      gain.connect(this.cleanGain);
      osc.start(now);
      osc.stop(now + 2);
  }
}
const soundManager = new SoundManager();

const GameCanvas: React.FC<GameCanvasProps> = ({ 
  gameState, 
  setGameState, 
  onScoreUpdate, 
  onAchievementUnlock,
  setFinalStats
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(0);
  
  const playerRef = useRef<Player>({
    id: 0,
    pos: { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT / 2 },
    radius: PLAYER_RADIUS,
    color: COLORS.playerSkin,
    speed: PLAYER_SPEED,
    hp: PLAYER_MAX_HP,
    maxHp: PLAYER_MAX_HP,
    weaponLevel: 1,
    hasShield: false,
    invincibleUntil: 0,
    lastShotTime: 0,
    lastMeleeTime: 0,
    ultimateReady: false,
    lightningEndTime: 0
  });

  const cinematicTimerRef = useRef<number>(0); // Tracks 0-9s
  const breakdanceTimerRef = useRef<number>(0); // Tracks breakdance
  
  const lastUltimateScoreRef = useRef<number>(0);
  const lastLightningScoreRef = useRef<number>(0);
  const lastBreakdanceScoreRef = useRef<number>(0);
  
  const facingRef = useRef<number>(1); 
  const frameRef = useRef<number>(0);

  // Shake and Visual Refs
  const shakeEndTimeRef = useRef<number>(0);
  const shakeIntensityRef = useRef<number>(0);
  const meleeSwipeRef = useRef<{active: boolean, startTime: number, x: number, y: number, direction: number}>({
      active: false, startTime: 0, x: 0, y: 0, direction: 1
  });

  const projectilesRef = useRef<Projectile[]>([]);
  const enemiesRef = useRef<Enemy[]>([]);
  const powerUpsRef = useRef<PowerUp[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const obstaclesRef = useRef<Obstacle[]>([]);
  
  const keysPressed = useRef<Set<string>>(new Set());
  const touchPos = useRef<{x: number, y: number} | null>(null);
  
  const lastTimeRef = useRef<number>(0);
  const enemySpawnTimerRef = useRef<number>(0);
  const scoreRef = useRef<number>(0);
  const levelRef = useRef<number>(1);
  const enemiesKilledRef = useRef<number>(0);
  const achievementsRef = useRef<Set<string>>(new Set());
  
  const initGame = useCallback(() => {
    playerRef.current = {
      id: 0,
      pos: { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT - 100 },
      radius: PLAYER_RADIUS,
      color: COLORS.playerSkin,
      speed: PLAYER_SPEED,
      hp: PLAYER_MAX_HP,
      maxHp: PLAYER_MAX_HP,
      weaponLevel: 1,
      hasShield: false,
      invincibleUntil: 0,
      lastShotTime: 0,
      lastMeleeTime: 0,
      ultimateReady: false,
      lightningEndTime: 0
    };
    projectilesRef.current = [];
    enemiesRef.current = [];
    powerUpsRef.current = [];
    particlesRef.current = [];
    scoreRef.current = 0;
    levelRef.current = 1;
    lastUltimateScoreRef.current = 0;
    lastLightningScoreRef.current = 0;
    lastBreakdanceScoreRef.current = 0;
    enemiesKilledRef.current = 0;
    achievementsRef.current = new Set();
    lastTimeRef.current = performance.now();
    shakeEndTimeRef.current = 0;

    // Init Obstacles
    obstaclesRef.current = [];
    for(let i=0; i<OBSTACLE_COUNT; i++) {
        obstaclesRef.current.push({
            id: i,
            pos: {
                x: Math.random() * (CANVAS_WIDTH - 100) + 50,
                y: Math.random() * (CANVAS_HEIGHT - 200) + 100
            },
            radius: OBSTACLE_SIZE,
            type: Math.random() > 0.5 ? ObstacleType.AMP : ObstacleType.GUITAR_STAND
        });
    }

  }, []);

  const tryUnlockAchievement = useCallback((id: string) => {
    if (!achievementsRef.current.has(id)) {
      const achievement = ACHIEVEMENTS_DATA.find(a => a.id === id);
      if (achievement) {
        achievementsRef.current.add(id);
        onAchievementUnlock({ ...achievement, unlocked: true });
        soundManager.playPowerUp(); 
      }
    }
  }, [onAchievementUnlock]);

  const triggerUltimateCinematic = () => {
      setGameState(GameState.CINEMATIC);
      playerRef.current.ultimateReady = false;
      playerRef.current.invincibleUntil = performance.now() + 10000; 
      cinematicTimerRef.current = performance.now();
      soundManager.playCinematicTrack();
  };
  
  const triggerBreakdance = () => {
      setGameState(GameState.BREAKDANCE);
      playerRef.current.invincibleUntil = performance.now() + BREAKDANCE_DURATION;
      breakdanceTimerRef.current = performance.now();
      lastBreakdanceScoreRef.current = scoreRef.current;
      soundManager.playBreakdanceTrack();
  };

  const triggerGuitarSmash = () => {
      // KILL ALL ENEMIES
      const count = enemiesRef.current.length;
      enemiesRef.current.forEach(e => {
          createExplosion(e.pos.x, e.pos.y, e.color, 10);
      });
      enemiesRef.current = [];
      scoreRef.current += count * 50; 
      
      createExplosion(CANVAS_WIDTH/2, CANVAS_HEIGHT/2, '#ffffff', 50);

      setGameState(GameState.PLAYING);
      lastUltimateScoreRef.current = scoreRef.current; 
      projectilesRef.current = []; 
      
      soundManager.playSmashSound();
  };

  const triggerMeleeAttack = () => {
      const player = playerRef.current;
      const now = performance.now();

      if (now - player.lastMeleeTime < MELEE_COOLDOWN) return;

      player.lastMeleeTime = now;
      soundManager.playMelee();

      // Visual: Particles for sweep
      const angleStep = Math.PI / 8;
      const startAngle = facingRef.current === 1 ? -Math.PI/2 : Math.PI/2;
      for(let i=0; i<16; i++) {
          const a = startAngle + (facingRef.current * (i * angleStep));
          particlesRef.current.push({
              id: Math.random(),
              pos: { 
                  x: player.pos.x + Math.cos(a) * MELEE_RANGE * 0.5, 
                  y: player.pos.y + Math.sin(a) * MELEE_RANGE * 0.5 
              },
              vel: { x: Math.cos(a) * 5, y: Math.sin(a) * 5 },
              radius: 2,
              color: '#fff',
              life: 0.3,
              maxLife: 0.3,
              decay: 0.05
          });
      }

      // Damage Logic
      enemiesRef.current.forEach(e => {
          const dist = Math.hypot(e.pos.x - player.pos.x, e.pos.y - player.pos.y);
          if (dist < MELEE_RANGE + e.radius) {
              e.hp -= MELEE_DAMAGE;
              // Knockback
              const angle = Math.atan2(e.pos.y - player.pos.y, e.pos.x - player.pos.x);
              e.pos.x += Math.cos(angle) * 80;
              e.pos.y += Math.sin(angle) * 80;
              createExplosion(e.pos.x, e.pos.y, COLORS.particleBlood, 5);
          }
      });
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      soundManager.init(); 
      keysPressed.current.add(e.code);
      
      if (e.code === 'KeyP' && gameState === GameState.PLAYING) {
        setGameState(GameState.PAUSED);
      } else if (e.code === 'KeyP' && gameState === GameState.PAUSED) {
        setGameState(GameState.PLAYING);
      }

      // ULTIMATE TRIGGER
      if (e.code === 'KeyR' && gameState === GameState.PLAYING && playerRef.current.ultimateReady) {
          triggerUltimateCinematic();
      }

      // MELEE TRIGGER (Y Key)
      if (e.code === 'KeyY' && gameState === GameState.PLAYING) {
          triggerMeleeAttack();
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed.current.delete(e.code);
    };

    const handleTouchStart = (e: TouchEvent) => {
        soundManager.init();
        const touch = e.touches[0];
        const rect = canvasRef.current?.getBoundingClientRect();
        if (rect) {
            touchPos.current = {
                x: (touch.clientX - rect.left) * (CANVAS_WIDTH / rect.width),
                y: (touch.clientY - rect.top) * (CANVAS_HEIGHT / rect.height)
            };
        }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    const canvas = canvasRef.current;
    if (canvas) {
        canvas.addEventListener('touchstart', handleTouchStart);
        canvas.addEventListener('touchmove', handleTouchStart);
        canvas.addEventListener('touchend', () => { touchPos.current = null; });
    }
    
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      if (canvas) {
        canvas.removeEventListener('touchstart', handleTouchStart);
        canvas.removeEventListener('touchmove', handleTouchStart);
        canvas.removeEventListener('touchend', () => { touchPos.current = null; });
      }
    };
  }, [gameState, setGameState]);

  useEffect(() => {
    if (gameState === GameState.START) {
      initGame();
      soundManager.stopCinematicTrack();
    }
    if (gameState === GameState.GAME_OVER || gameState === GameState.VICTORY) {
      soundManager.stopCinematicTrack();
    }
    if (gameState === GameState.VICTORY) {
        soundManager.playVictoryTrack();
    }
  }, [gameState, initGame]);


  const createExplosion = (x: number, y: number, color: string, count: number = 10) => {
    if (gameState === GameState.PLAYING) soundManager.playExplosion(0.5); 
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 4 + 2;
      particlesRef.current.push({
        id: Math.random(),
        pos: { x, y },
        radius: Math.random() * 5 + 3,
        color: color,
        vel: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        life: 1.0,
        maxLife: 1.0,
        decay: 0.03 + Math.random() * 0.03
      });
    }
  };

  const spawnEnemy = (force: boolean = false) => {
    const edge = Math.floor(Math.random() * 4);
    let x = 0, y = 0;
    
    switch(edge) {
      case 0: x = Math.random() * CANVAS_WIDTH; y = -50; break;
      case 1: x = CANVAS_WIDTH + 50; y = Math.random() * CANVAS_HEIGHT; break;
      case 2: x = Math.random() * CANVAS_WIDTH; y = CANVAS_HEIGHT + 50; break;
      case 3: x = -50; y = Math.random() * CANVAS_HEIGHT; break;
    }

    const rand = Math.random();
    let type = EnemyType.BASIC;
    let hp = 1;
    let speed = 1.0 + (levelRef.current * 0.1);
    let color = COLORS.enemyBasicSkin;
    let radius = 24;
    let damage = 1;
    let scoreVal = 10;

    // Difficulty Scaling
    if (!force) {
        // High Score Scaling
        if (scoreRef.current > 500 && rand > 0.7) {
             type = EnemyType.FAST;
             hp = 1;
             speed *= 3.0;
             color = COLORS.enemyFastSkin;
             radius = 20;
             scoreVal = 20;
        }
        if (scoreRef.current > 1000 && rand > 0.85) {
             type = EnemyType.TANK;
             hp = 5;
             speed *= 0.6;
             color = COLORS.enemyTankSkin;
             radius = 35;
             scoreVal = 50;
        }
    }

    enemiesRef.current.push({
      id: Date.now() + Math.random(),
      pos: { x, y },
      vel: { x: 0, y: 0 },
      hp,
      maxHp: hp,
      type,
      color,
      radius,
      damage,
      scoreValue: scoreVal
    });
  };

  const update = (deltaTime: number, now: number) => {
    const player = playerRef.current;
    
    if (gameState === GameState.PLAYING) {
        // Victory Check
        if (scoreRef.current >= VICTORY_SCORE) {
            setFinalStats({
                score: scoreRef.current,
                level: levelRef.current,
                killed: enemiesKilledRef.current
            });
            setGameState(GameState.VICTORY);
            return;
        }

        // Breakdance Check
        if (Math.floor(scoreRef.current / BREAKDANCE_THRESHOLD) > Math.floor(lastBreakdanceScoreRef.current / BREAKDANCE_THRESHOLD)) {
            triggerBreakdance();
            return; 
        }

        // Ultimate Ready Check
        if (scoreRef.current >= lastUltimateScoreRef.current + ULTIMATE_THRESHOLD) {
            if (!player.ultimateReady) {
                player.ultimateReady = true;
                soundManager.playPowerUp();
            }
        }
        
        // Lightning Solo Check
        if (scoreRef.current >= lastLightningScoreRef.current + LIGHTNING_THRESHOLD) {
            lastLightningScoreRef.current += LIGHTNING_THRESHOLD;
            player.lightningEndTime = now + LIGHTNING_DURATION;
            player.weaponLevel = 3; // Trigger lightning mode
            soundManager.playPowerUp();
        }
        
        if (player.lightningEndTime > 0 && now > player.lightningEndTime && player.weaponLevel === 3) {
            player.weaponLevel = 1; // Revert
            player.lightningEndTime = 0;
        }
    }

    // --- BREAKDANCE UPDATE LOOP ---
    if (gameState === GameState.BREAKDANCE) {
        const timeElapsed = now - breakdanceTimerRef.current;
        if (timeElapsed > BREAKDANCE_DURATION) {
            setGameState(GameState.PLAYING);
        }
        
        // Enemies stop but vibrate slightly to music
        enemiesRef.current.forEach(e => {
            e.pos.x += (Math.random() - 0.5) * 2;
            e.pos.y += (Math.random() - 0.5) * 2;
        });

        // Disco Lights (Particles)
        if (Math.random() < 0.2) {
            particlesRef.current.push({
                id: Math.random(),
                pos: { x: Math.random() * CANVAS_WIDTH, y: Math.random() * CANVAS_HEIGHT },
                vel: { x: 0, y: 1 },
                radius: Math.random() * 4 + 2,
                color: `hsl(${Math.random() * 360}, 100%, 50%)`,
                life: 1.0,
                maxLife: 1.0,
                decay: 0.02
            });
        }
        
        // Update particles only
        particlesRef.current.forEach(p => {
            p.pos.y += p.vel.y;
            p.life -= p.decay;
        });
        particlesRef.current = particlesRef.current.filter(p => p.life > 0);
        
        onScoreUpdate(scoreRef.current, levelRef.current, player.hp, player.maxHp, player.ultimateReady, false);
        return;
    }

    // --- CINEMATIC UPDATE LOOP ---
    if (gameState === GameState.CINEMATIC) {
        const timeElapsed = (now - cinematicTimerRef.current) / 1000; 
        
        // 1. Spawn Massive Horde (0-8s)
        if (timeElapsed < 8) {
            enemySpawnTimerRef.current += deltaTime;
            if (enemySpawnTimerRef.current > 100) { 
                spawnEnemy(true);
                enemySpawnTimerRef.current = 0;
            }
        }

        // 2. Swarm Behavior (Mosh Pit)
        enemiesRef.current.forEach(e => {
            const angle = Math.atan2(player.pos.y - e.pos.y, player.pos.x - e.pos.x);
            const dist = Math.hypot(player.pos.x - e.pos.x, player.pos.y - e.pos.y);
            const moshPitRadius = 120; // Will be obscured by giant player

            const tremble = (Math.random() - 0.5) * 5; 

            if (dist > moshPitRadius) {
                e.pos.x += Math.cos(angle) * 8; 
                e.pos.y += Math.sin(angle) * 8;
            } else {
                e.pos.x += tremble;
                e.pos.y += tremble;
            }
        });

        // 3. Trigger Smash at 9s (Syncs with music drop)
        if (timeElapsed >= 9.0) {
            triggerGuitarSmash();
        }
        
        onScoreUpdate(scoreRef.current, levelRef.current, player.hp, player.maxHp, player.ultimateReady, false);
        return;
    }

    if (gameState !== GameState.PLAYING) return;

    // Movement
    let dx = 0;
    let dy = 0;

    if (keysPressed.current.has('ArrowUp') || keysPressed.current.has('KeyW')) dy -= 1;
    if (keysPressed.current.has('ArrowDown') || keysPressed.current.has('KeyS')) dy += 1;
    if (keysPressed.current.has('ArrowLeft') || keysPressed.current.has('KeyA')) { dx -= 1; facingRef.current = -1; }
    if (keysPressed.current.has('ArrowRight') || keysPressed.current.has('KeyD')) { dx += 1; facingRef.current = 1; }

    if (dx !== 0 || dy !== 0) {
      const length = Math.sqrt(dx * dx + dy * dy);
      dx /= length;
      dy /= length;
      frameRef.current += 0.2; 
    } else {
        frameRef.current = 0;
    }

    if (touchPos.current) {
        const tx = touchPos.current.x - player.pos.x;
        const ty = touchPos.current.y - player.pos.y;
        const dist = Math.sqrt(tx*tx + ty*ty);
        if (dist > 5) {
            dx = tx / dist;
            dy = ty / dist;
            facingRef.current = dx > 0 ? 1 : -1;
            frameRef.current += 0.2;
        } else {
            dx = 0; dy = 0;
        }
    }

    // Predict new pos
    const newX = player.pos.x + dx * player.speed;
    const newY = player.pos.y + dy * player.speed;

    // Obstacle Collision (Player)
    let canMoveX = true;
    let canMoveY = true;
    obstaclesRef.current.forEach(obs => {
        // X Check
        const distX = Math.hypot(newX - obs.pos.x, player.pos.y - obs.pos.y);
        if (distX < player.radius + obs.radius) canMoveX = false;
        // Y Check
        const distY = Math.hypot(player.pos.x - obs.pos.x, newY - obs.pos.y);
        if (distY < player.radius + obs.radius) canMoveY = false;
    });

    if (canMoveX) player.pos.x = newX;
    if (canMoveY) player.pos.y = newY;

    player.pos.x = Math.max(player.radius, Math.min(CANVAS_WIDTH - player.radius, player.pos.x));
    player.pos.y = Math.max(player.radius, Math.min(CANVAS_HEIGHT - player.radius, player.pos.y));

    // Shooting
    if ((keysPressed.current.has('Space') || touchPos.current) && now - player.lastShotTime > PLAYER_FIRE_RATE) {
        let targetAngle = facingRef.current === 1 ? 0 : Math.PI; 
        let minDist = Infinity;
        let nearestEnemy: Enemy | null = null;
        
        enemiesRef.current.forEach(e => {
            const dist = Math.hypot(e.pos.x - player.pos.x, e.pos.y - player.pos.y);
            if (dist < 300 && dist < minDist) {
                minDist = dist;
                nearestEnemy = e;
            }
        });

        if (nearestEnemy) {
             targetAngle = Math.atan2((nearestEnemy as Enemy).pos.y - player.pos.y, (nearestEnemy as Enemy).pos.x - player.pos.x);
             if (Math.abs(targetAngle) > Math.PI / 2) facingRef.current = -1;
             else facingRef.current = 1;
        }

        const isLightning = player.weaponLevel === 3;
        const isSoundwave = player.weaponLevel === 2;
        
        projectilesRef.current.push({
            id: Date.now(),
            pos: { x: player.pos.x, y: player.pos.y - 15 }, 
            vel: { x: Math.cos(targetAngle) * (isLightning ? 25 : 12), y: Math.sin(targetAngle) * (isLightning ? 25 : 12) },
            radius: isSoundwave ? 30 : 15, 
            color: isLightning ? COLORS.lightningBlue : (isSoundwave ? COLORS.projectileSoundwave : COLORS.projectileGuitar),
            damage: isLightning ? 5 : (isSoundwave ? 2 : 1),
            rotation: Math.random() * Math.PI,
            type: isLightning ? 'LIGHTNING' : (isSoundwave ? 'SOUNDWAVE' : 'GUITAR')
        });
        player.lastShotTime = now;
        soundManager.playShoot(player.weaponLevel, isLightning);
    }

    // Projectiles
    projectilesRef.current.forEach(p => {
        p.pos.x += p.vel.x;
        p.pos.y += p.vel.y;
        p.rotation += 0.2;
    });
    projectilesRef.current = projectilesRef.current.filter(p => 
        p.pos.x > -50 && p.pos.x < CANVAS_WIDTH + 50 && 
        p.pos.y > -50 && p.pos.y < CANVAS_HEIGHT + 50
    );

    // Enemies
    enemiesRef.current.forEach(e => {
        const angle = Math.atan2(player.pos.y - e.pos.y, player.pos.x - e.pos.x);
        let moveSpeed = 1;
        if(e.type === EnemyType.FAST) moveSpeed = 3;
        if(e.type === EnemyType.TANK) moveSpeed = 0.8;
        if(e.type === EnemyType.BASIC) moveSpeed = 1.5;

        const newEX = e.pos.x + Math.cos(angle) * moveSpeed;
        const newEY = e.pos.y + Math.sin(angle) * moveSpeed;
        
        // Simple obstacle avoidance for enemies
        let hitObstacle = false;
        obstaclesRef.current.forEach(obs => {
            if (Math.hypot(newEX - obs.pos.x, newEY - obs.pos.y) < e.radius + obs.radius) hitObstacle = true;
        });

        if (!hitObstacle) {
            e.pos.x = newEX + (Math.sin(now * 0.01 + e.id) * 0.5);
            e.pos.y = newEY;
        }
    });

    // Collisions
    projectilesRef.current.forEach(p => {
        enemiesRef.current.forEach(e => {
            const dist = Math.hypot(p.pos.x - e.pos.x, p.pos.y - e.pos.y);
            if (dist < p.radius + e.radius) {
                e.hp -= p.damage;
                createExplosion(e.pos.x, e.pos.y, COLORS.particleBlood, 3);
                if (p.type !== 'SOUNDWAVE' && p.type !== 'LIGHTNING') {
                     p.pos.x = -9999; 
                }
            }
        });
    });

    enemiesRef.current = enemiesRef.current.filter(e => {
        if (e.hp <= 0) {
            scoreRef.current += e.scoreValue;
            enemiesKilledRef.current += 1;
            tryUnlockAchievement('first_blood');
            if (enemiesKilledRef.current >= 50) tryUnlockAchievement('horde_slayer');

            createExplosion(e.pos.x, e.pos.y, e.color, 8);

            if (Math.random() < 0.1) {
                powerUpsRef.current.push({
                    id: Date.now(),
                    pos: { ...e.pos },
                    radius: 15,
                    color: Math.random() > 0.5 ? '#facc15' : '#22d3ee',
                    type: Math.random() > 0.7 ? PowerUpType.SHIELD : PowerUpType.WEAPON_BOOST,
                    vel: { x: (Math.random() - 0.5), y: (Math.random() - 0.5) }
                });
            }
            return false;
        }
        return true;
    });

    if (now > player.invincibleUntil) {
        enemiesRef.current.forEach(e => {
            const dist = Math.hypot(player.pos.x - e.pos.x, player.pos.y - e.pos.y);
            if (dist < player.radius + e.radius - 10) { 
                if (player.hasShield) {
                    player.hasShield = false;
                    tryUnlockAchievement('impenetrable');
                    player.invincibleUntil = now + 1000;
                    createExplosion(player.pos.x, player.pos.y, COLORS.playerShield, 15);
                } else {
                    player.hp -= 1;
                    player.invincibleUntil = now + 1500;
                    if (player.weaponLevel < 3) player.weaponLevel = 1; 
                    createExplosion(player.pos.x, player.pos.y, '#ef4444', 10);
                    
                    if (player.hp <= 0) {
                        setFinalStats({
                            score: scoreRef.current,
                            level: levelRef.current,
                            killed: enemiesKilledRef.current
                        });
                        setGameState(GameState.GAME_OVER);
                    }
                }
            }
        });
    }

    powerUpsRef.current = powerUpsRef.current.filter(p => {
        const dist = Math.hypot(player.pos.x - p.pos.x, player.pos.y - p.pos.y);
        if (dist < player.radius + p.radius) {
            if (p.type === PowerUpType.WEAPON_BOOST) {
                player.weaponLevel = 2; // Soundwave
                tryUnlockAchievement('guitar_god');
            } else if (p.type === PowerUpType.SHIELD) {
                player.hasShield = true;
            }
            createExplosion(p.pos.x, p.pos.y, '#ffffff', 5);
            soundManager.playPowerUp();
            return false; 
        }
        p.pos.x += p.vel.x;
        p.pos.y += p.vel.y;
        return true;
    });

    particlesRef.current.forEach(p => {
        p.pos.x += p.vel.x;
        p.pos.y += p.vel.y;
        p.life -= p.decay;
    });
    particlesRef.current = particlesRef.current.filter(p => p.life > 0);

    enemySpawnTimerRef.current += deltaTime;
    // Dynamic Spawn Rate based on Score
    let currentSpawnRate = Math.max(500, ENEMY_SPAWN_RATE_BASE - (levelRef.current * 100));
    if (scoreRef.current > 1000) currentSpawnRate = 400; // Cap at 400ms

    if (enemySpawnTimerRef.current > currentSpawnRate) {
        spawnEnemy();
        enemySpawnTimerRef.current = 0;
    }

    const targetScore = levelRef.current * LEVEL_UP_SCORE + (levelRef.current > 1 ? (levelRef.current - 1) * 500 : 0);
    if (scoreRef.current >= targetScore) {
        levelRef.current += 1;
        soundManager.playPowerUp();
        enemiesRef.current.forEach(e => createExplosion(e.pos.x, e.pos.y, e.color, 5));
        enemiesRef.current = []; 
        if (levelRef.current === 3) tryUnlockAchievement('survivor');
    }

    onScoreUpdate(scoreRef.current, levelRef.current, player.hp, player.maxHp, player.ultimateReady, player.weaponLevel === 3);
  };

  // --- Pixel Art Helpers ---
  const drawPixelRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.floor(x), Math.floor(y), w, h);
  };

  const drawPlayerSprite = (ctx: CanvasRenderingContext2D, player: Player) => {
      const { x, y } = player.pos;
      const facing = facingRef.current; 
      
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(facing, 1); 

      // SCALE ADJUSTED (Slightly Smaller)
      let scale = 3.5; 
      if (gameState === GameState.CINEMATIC) {
          const t = (performance.now() - cinematicTimerRef.current) / 1000;
          if (t < 8) {
              scale = 3.5 + (t * 1.5); 
          } else {
              scale = 16; 
          }
      }
      ctx.scale(scale, scale);

      // Animation vars
      let yOffset = 0;
      let guitarAngle = -0.4;
      let guitarX = -2;
      let guitarY = 5; 
      let rightArmY = 0;
      let torsoRot = 0;

      const isMelee = (performance.now() - player.lastMeleeTime < 200);

      if (gameState === GameState.CINEMATIC) {
          const t = (performance.now() - cinematicTimerRef.current) / 1000;
          if (t < 8) {
              yOffset = Math.sin(t * 30) * 0.5; 
          } else if (t < 9) {
              guitarAngle = -1.5; 
              guitarX = -2;
              guitarY = -14; 
          }
      }

      // BREAKDANCE ANIMATION
      if (gameState === GameState.BREAKDANCE) {
          const t = performance.now();
          // Spin
          torsoRot = Math.sin(t * 0.01);
          yOffset = Math.abs(Math.sin(t * 0.01)) * 5; // Hop
          if (Math.floor(t / 200) % 2 === 0) {
               ctx.scale(-1, 1); // Flip horizontally for spin effect
          }
          // Legs kick out
          if (Math.floor(t / 100) % 2 === 0) {
              drawPixelRect(ctx, -8, 12, 4, 4, COLORS.playerPants);
              drawPixelRect(ctx, 4, 12, 4, 4, COLORS.playerPants);
              return; // Override standard draw for unique spin
          }
      }

      if (gameState === GameState.PLAYING) {
          // Strum
          if (performance.now() - player.lastShotTime < 150) {
              rightArmY = Math.sin(performance.now() * 0.5) * 2;
          }
          // Melee Swing Animation override
          if (isMelee) {
              guitarAngle = -1.5 + (Math.sin(performance.now() * 0.1) * 2); // Swing
              guitarX = 4;
              guitarY = 2;
          }
      }

      // Invincibility
      if (gameState === GameState.PLAYING && player.invincibleUntil > performance.now() && Math.floor(performance.now() / 100) % 2 === 0) {
          ctx.restore();
          return;
      }

      if (player.hasShield) {
          ctx.strokeStyle = COLORS.playerShield;
          ctx.lineWidth = 1;
          ctx.globalAlpha = 0.5;
          ctx.beginPath();
          ctx.arc(0, -5, 18, 0, Math.PI * 2); 
          ctx.stroke();
          ctx.globalAlpha = 1.0;
      }

      // --- 16-BIT CHARACTER SPRITE ---
      ctx.rotate(torsoRot);

      // 1. LEGS 
      drawPixelRect(ctx, -5, 6 + yOffset, 4, 8 + (frameRef.current % 2), COLORS.playerPants); 
      drawPixelRect(ctx, 1, 6 + yOffset, 4, 8 - (frameRef.current % 2), COLORS.playerPants); 
      drawPixelRect(ctx, -6, 13 + yOffset + (frameRef.current % 2), 5, 3, '#111'); // Boots
      drawPixelRect(ctx, 1, 13 + yOffset - (frameRef.current % 2), 5, 3, '#111');

      // 2. TORSO 
      drawPixelRect(ctx, -6, -6 + yOffset, 12, 12, COLORS.playerJacket);
      drawPixelRect(ctx, -2, -6 + yOffset, 4, 12, '#e2e8f0'); // T-Shirt
      drawPixelRect(ctx, -2, -2 + yOffset, 4, 3, '#111'); // Logo
      drawPixelRect(ctx, -6, 5 + yOffset, 12, 2, COLORS.playerBelt); // Belt
      drawPixelRect(ctx, -1, 5 + yOffset, 2, 2, '#fbbf24'); // Buckle

      // 3. HEAD 
      drawPixelRect(ctx, -9, -16 + yOffset, 18, 14, COLORS.playerHair); 
      drawPixelRect(ctx, -5, -13 + yOffset, 10, 9, COLORS.playerSkin);
      drawPixelRect(ctx, -9, -13 + yOffset, 4, 10, COLORS.playerHair); // Sideburns
      drawPixelRect(ctx, 5, -13 + yOffset, 4, 10, COLORS.playerHair);
      drawPixelRect(ctx, -5, -18 + yOffset, 10, 5, COLORS.playerHair); // Top

      drawPixelRect(ctx, -5, -10 + yOffset, 4, 3, '#000'); // Glasses L
      drawPixelRect(ctx, 1, -10 + yOffset, 4, 3, '#000'); // Glasses R
      drawPixelRect(ctx, -1, -9 + yOffset, 2, 1, '#000');
      drawPixelRect(ctx, -4, -10 + yOffset, 1, 1, '#666'); // Reflection
      drawPixelRect(ctx, 2, -10 + yOffset, 1, 1, '#666'); 

      drawPixelRect(ctx, -1, -7 + yOffset, 2, 2, '#d4a373'); // Nose
      drawPixelRect(ctx, -3, -5 + yOffset, 6, 1, '#000'); // Moustache
      drawPixelRect(ctx, -2, -4 + yOffset, 4, 2, '#000'); // Beard
      
      // 4. ARMS
      if (gameState === GameState.CINEMATIC && (performance.now() - cinematicTimerRef.current) / 1000 >= 8) {
           drawPixelRect(ctx, -9, -14, 4, 10, COLORS.playerJacket);
           drawPixelRect(ctx, 5, -14, 4, 10, COLORS.playerJacket);
           drawPixelRect(ctx, -9, -17, 4, 3, COLORS.playerSkin);
           drawPixelRect(ctx, 5, -17, 4, 3, COLORS.playerSkin);
      } else if (gameState === GameState.BREAKDANCE) {
          // Waving Arms
           drawPixelRect(ctx, -12, -8, 4, 10, COLORS.playerJacket);
           drawPixelRect(ctx, 8, -8, 4, 10, COLORS.playerJacket);
      } else {
           // Playing Stance
           drawPixelRect(ctx, -10, -4 + yOffset, 4, 4, COLORS.playerJacket);
           drawPixelRect(ctx, -12, 0 + yOffset, 4, 6, COLORS.playerJacket);
           drawPixelRect(ctx, -12, 6 + yOffset, 3, 3, COLORS.playerSkin);

           drawPixelRect(ctx, 6, -4 + yOffset, 4, 4, COLORS.playerJacket);
           drawPixelRect(ctx, 7, -1 + yOffset + rightArmY, 3, 6, COLORS.playerJacket);
           drawPixelRect(ctx, 8, 5 + yOffset + rightArmY, 3, 3, COLORS.playerSkin);
      }

      // 5. GUITAR
      if (gameState !== GameState.BREAKDANCE) {
        ctx.save();
        ctx.translate(guitarX, guitarY + yOffset);
        ctx.rotate(guitarAngle);
        
        drawPixelRect(ctx, -5, -4, 12, 10, COLORS.guitarBody);
        drawPixelRect(ctx, -1, -3, 2, 4, '#000'); 
        drawPixelRect(ctx, 2, -3, 2, 4, '#000');
        drawPixelRect(ctx, -16, -2, 12, 4, COLORS.guitarNeck);
        drawPixelRect(ctx, -20, -3, 5, 6, COLORS.guitarBody);
        
        ctx.restore();
      }

      ctx.restore();
  };

  const drawEnemySprite = (ctx: CanvasRenderingContext2D, enemy: Enemy, time: number) => {
      const { x, y } = enemy.pos;
      ctx.save();
      ctx.translate(x, y);
      
      const scale = 2.5;
      ctx.scale(scale, scale);

      const bob = Math.sin(time * 0.01 + enemy.id) * 2;
      
      drawPixelRect(ctx, -3, -4, 6, 8, COLORS.enemyClothes);
      drawPixelRect(ctx, -3, 4, 2, 4 + bob, '#1e293b');
      drawPixelRect(ctx, 1, 4, 2, 4 - bob, '#1e293b');
      drawPixelRect(ctx, -3, -10 + bob, 6, 6, enemy.color);
      drawPixelRect(ctx, -2, -4 + bob, 4, 1, '#3f6212');
      drawPixelRect(ctx, -2, -8 + bob, 1, 1, '#ffffff');
      drawPixelRect(ctx, 1, -8 + bob, 1, 1, '#ffffff');
      drawPixelRect(ctx, -6, -3 + bob, 4, 2, enemy.color);
      drawPixelRect(ctx, 2, -3 + bob, 4, 2, enemy.color);

      ctx.restore();
  };

  const drawObstacle = (ctx: CanvasRenderingContext2D, obs: Obstacle) => {
      const { x, y } = obs.pos;
      ctx.save();
      ctx.translate(x, y);
      const scale = 3;
      ctx.scale(scale, scale);

      if (obs.type === ObstacleType.AMP) {
          drawPixelRect(ctx, -5, -6, 10, 12, COLORS.obstacleAmp);
          drawPixelRect(ctx, -4, -5, 8, 8, '#1e293b'); 
          drawPixelRect(ctx, -2, -4, 4, 4, '#0f172a');
      } else {
          drawPixelRect(ctx, -2, 0, 4, 8, '#52525b');
          ctx.rotate(-0.2);
          drawPixelRect(ctx, -3, -6, 6, 8, COLORS.obstacleGuitar);
          drawPixelRect(ctx, -1, -8, 2, 12, '#3f2723'); 
      }
      ctx.restore();
  };

  const drawProjectile = (ctx: CanvasRenderingContext2D, p: Projectile) => {
    ctx.save();
    ctx.translate(p.pos.x, p.pos.y);
    ctx.rotate(p.rotation);

    if (p.type === 'LIGHTNING') {
         ctx.strokeStyle = COLORS.lightningBlue;
         ctx.lineWidth = 4;
         ctx.shadowColor = COLORS.lightningCore;
         ctx.shadowBlur = 15;
         ctx.beginPath();
         ctx.moveTo(-15, 0);
         ctx.lineTo(-5, -10);
         ctx.lineTo(0, 5);
         ctx.lineTo(15, 0);
         ctx.stroke();
    } else if (p.type === 'SOUNDWAVE') {
         // Heart
         ctx.fillStyle = COLORS.projectileSoundwave;
         const size = 10;
         drawPixelRect(ctx, -size, -size, size*2, size*2, p.color);
         drawPixelRect(ctx, -size-2, -size/2, 2, size, p.color);
         drawPixelRect(ctx, size, -size/2, 2, size, p.color);
         drawPixelRect(ctx, 0, size, 2, 2, p.color);
    } else {
        // SUNFLOWER (DEFAULT)
        ctx.fillStyle = COLORS.projectileSunflowerCenter;
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = COLORS.projectileGuitar;
        for(let i=0; i<8; i++) {
            const angle = (i / 8) * Math.PI * 2;
            const px = Math.cos(angle) * 8;
            const py = Math.sin(angle) * 8;
            ctx.beginPath();
            ctx.arc(px, py, 4, 0, Math.PI*2);
            ctx.fill();
        }
    }
    ctx.restore();
  };

  const draw = (ctx: CanvasRenderingContext2D) => {
    // Flash white on SMASH
    if (gameState === GameState.PLAYING && lastTimeRef.current - cinematicTimerRef.current < 9200 && lastTimeRef.current - cinematicTimerRef.current > 8800) {
         ctx.fillStyle = '#ffffff';
         ctx.fillRect(0,0,CANVAS_WIDTH, CANVAS_HEIGHT);
         return;
    }

    ctx.fillStyle = COLORS.background;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Retro Floor
    ctx.lineWidth = 2;
    const tileSize = 80;
    const time = performance.now();
    const offset = (time * 0.1) % tileSize;
    for (let y = 0; y < CANVAS_HEIGHT; y += tileSize) {
        ctx.strokeStyle = `rgba(50, 50, 80, 0.3)`;
        ctx.beginPath();
        ctx.moveTo(0, y + offset - tileSize);
        ctx.lineTo(CANVAS_WIDTH, y + offset - tileSize);
        ctx.stroke();
    }
    for (let x = 0; x < CANVAS_WIDTH; x += tileSize) {
        ctx.strokeStyle = `rgba(50, 50, 80, 0.3)`;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, CANVAS_HEIGHT);
        ctx.stroke();
    }

    ctx.save();
    // SCREEN SHAKE
    if (performance.now() < shakeEndTimeRef.current) {
        const intensity = shakeIntensityRef.current;
        const sx = (Math.random() - 0.5) * intensity;
        const sy = (Math.random() - 0.5) * intensity;
        ctx.translate(sx, sy);
    }

    // Draw Obstacles
    obstaclesRef.current.forEach(obs => drawObstacle(ctx, obs));

    // Draw Powerups
    powerUpsRef.current.forEach(p => {
        ctx.save();
        ctx.translate(p.pos.x, p.pos.y);
        ctx.fillStyle = p.type === PowerUpType.SHIELD ? '#22d3ee' : '#d946ef';
        ctx.font = '24px "Press Start 2P"';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.type === PowerUpType.SHIELD ? 'SHIELD' : 'AMP', 0, -20);
        drawPixelRect(ctx, -10, -10, 20, 20, p.color);
        ctx.fillStyle = '#000';
        ctx.fillText(p.type === PowerUpType.SHIELD ? 'S' : '⚡', 0, 2);
        ctx.restore();
    });

    // Particles (Petals)
    particlesRef.current.forEach(p => {
        ctx.save();
        ctx.fillStyle = p.color;
        const size = p.radius;
        // Sunflower petal shape roughly
        ctx.translate(p.pos.x, p.pos.y);
        ctx.rotate(p.life * 10);
        ctx.fillRect(-size/2, -size/2, size, size);
        ctx.restore();
    });

    // Enemies
    enemiesRef.current.forEach(e => {
        drawEnemySprite(ctx, e, time);
    });
    
    // Player
    drawPlayerSprite(ctx, playerRef.current);

    // Melee Swipe Visual
    if (meleeSwipeRef.current.active) {
        const elapsed = performance.now() - meleeSwipeRef.current.startTime;
        const duration = 150;
        if (elapsed < duration) {
            ctx.save();
            ctx.translate(meleeSwipeRef.current.x, meleeSwipeRef.current.y);
            // Flip if facing left
            ctx.scale(meleeSwipeRef.current.direction, 1);
            
            ctx.beginPath();
            ctx.arc(0, 0, MELEE_RANGE, -Math.PI/3, Math.PI/3);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 40 * (1 - elapsed/duration); 
            ctx.lineCap = 'round';
            ctx.globalAlpha = 0.6 * (1 - elapsed/duration);
            ctx.stroke();

            // Inner flash
            ctx.beginPath();
            ctx.arc(0, 0, MELEE_RANGE * 0.8, -Math.PI/3, Math.PI/3);
            ctx.strokeStyle = COLORS.playerBelt; // Red flash
            ctx.lineWidth = 10 * (1 - elapsed/duration);
            ctx.stroke();

            ctx.restore();
        } else {
            meleeSwipeRef.current.active = false;
        }
    }

    // Projectiles
    projectilesRef.current.forEach(p => {
        drawProjectile(ctx, p);
    });

    ctx.restore(); // Restore from Screen Shake
  };

  const tick = useCallback((time: number) => {
    if (gameState === GameState.PLAYING || gameState === GameState.CINEMATIC || gameState === GameState.BREAKDANCE) {
        const deltaTime = time - lastTimeRef.current;
        update(deltaTime, time);
    }
    lastTimeRef.current = time;
    
    const canvas = canvasRef.current;
    if (canvas) {
        const ctx = canvas.getContext('2d', { alpha: false }); 
        if (ctx) {
            ctx.imageSmoothingEnabled = false; 
            draw(ctx);
        }
    }
    requestRef.current = requestAnimationFrame(tick);
  }, [gameState]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(tick);
    return () => {
        if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [tick]);

  return (
    <canvas 
        ref={canvasRef}
        width={CANVAS_WIDTH} 
        height={CANVAS_HEIGHT}
        className="w-full h-full object-contain bg-[#111] shadow-2xl rounded-lg cursor-crosshair touch-none"
    />
  );
};

export default GameCanvas;
