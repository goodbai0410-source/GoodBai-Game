

import React, { useState, useEffect } from 'react';
import GameCanvas from './components/GameCanvas';
import UIOverlay from './components/UIOverlay';
import AchievementPopup from './components/AchievementPopup';
import { GameState, Achievement } from './types';
import { ACHIEVEMENTS_DATA, UI_TEXT } from './constants';

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>(GameState.START);
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [hp, setHp] = useState(5);
  const [maxHp, setMaxHp] = useState(5);
  const [finalStats, setFinalStats] = useState<{ score: number; level: number; killed: number } | null>(null);
  const [unlockedAchievements, setUnlockedAchievements] = useState<Achievement[]>([]);
  const [achievementQueue, setAchievementQueue] = useState<Achievement[]>([]);
  const [ultimateReady, setUltimateReady] = useState(false);

  const handleScoreUpdate = (newScore: number, newLevel: number, newHp: number, newMaxHp: number, isUltimateReady: boolean) => {
    setScore(prev => prev !== newScore ? newScore : prev);
    setLevel(prev => prev !== newLevel ? newLevel : prev);
    setHp(prev => prev !== newHp ? newHp : prev);
    setMaxHp(prev => prev !== newMaxHp ? newMaxHp : prev);
    setUltimateReady(isUltimateReady);
  };

  const handleAchievementUnlock = (achievement: Achievement) => {
     setUnlockedAchievements(prev => {
         if (prev.find(a => a.id === achievement.id)) return prev;
         const newArray = [...prev, achievement];
         setAchievementQueue(q => [...q, achievement]);
         setTimeout(() => {
             setAchievementQueue(q => q.filter(a => a.id !== achievement.id));
         }, 4000);
         return newArray;
     });
  };

  return (
    <div className="min-h-screen w-full bg-[#050505] flex flex-col md:flex-row items-stretch overflow-hidden font-sans">
      {/* Game Area */}
      <div className="relative flex-grow h-screen max-h-screen flex items-center justify-center p-2 md:p-8 bg-black">
        {/* Retro TV Container */}
        <div className="relative w-full h-full max-w-[800px] max-h-[600px] aspect-[4/3] bg-[#000] border-8 border-[#333] rounded-xl shadow-[0_0_50px_rgba(0,0,0,0.8)] crt-container overflow-hidden">
            
            {/* Screen Effects */}
            <div className="scanlines crt-flicker pointer-events-none"></div>
            <div className="vignette pointer-events-none"></div>
            
            <GameCanvas 
                gameState={gameState} 
                setGameState={setGameState}
                onScoreUpdate={handleScoreUpdate}
                onAchievementUnlock={handleAchievementUnlock}
                setFinalStats={setFinalStats}
            />
            <UIOverlay 
                gameState={gameState}
                setGameState={setGameState}
                score={score}
                level={level}
                hp={hp}
                maxHp={maxHp}
                finalStats={finalStats}
                achievements={unlockedAchievements}
                ultimateReady={ultimateReady}
            />
            <AchievementPopup queue={achievementQueue} />
        </div>
      </div>

      {/* Sidebar (Desktop Only) */}
      <div className="hidden lg:flex flex-col w-80 bg-zinc-900 border-l-4 border-zinc-800 p-6 shadow-2xl z-10 font-mono text-sm">
        <h2 className="text-xl font-bold text-fuchsia-500 mb-6 border-b-2 border-zinc-700 pb-2 retro-glow">
            GIG GUIDE / 指南
        </h2>

        <div className="space-y-6">
            <div>
                <h3 className="text-cyan-400 font-bold mb-2 uppercase">{UI_TEXT.guide.en} / {UI_TEXT.guide.cn}</h3>
                <ul className="text-zinc-400 space-y-2">
                    <li className="flex items-center gap-2">
                        <span className="bg-zinc-800 px-2 py-1 border border-zinc-600 text-xs text-white">WASD</span> 
                        <span>Move / 移动</span>
                    </li>
                    <li className="flex items-center gap-2">
                        <span className="bg-zinc-800 px-2 py-1 border border-zinc-600 text-xs text-white">SPACE</span> 
                        <span>Shred / 演奏攻击</span>
                    </li>
                    <li className="flex items-center gap-2">
                        <span className="bg-zinc-800 px-2 py-1 border border-zinc-600 text-xs text-white">Y</span> 
                        <span>Melee / 近战</span>
                    </li>
                    <li className="flex items-center gap-2">
                        <span className="bg-zinc-800 px-2 py-1 border border-zinc-600 text-xs text-white">R</span> 
                        <span className="text-yellow-400 font-bold">Ultimate / 必杀技</span>
                    </li>
                </ul>
            </div>
            
            <div className="bg-slate-800 p-3 text-xs border border-yellow-600 text-yellow-200">
                <i className="fa-solid fa-bolt mr-2"></i>
                Every 250 PTS: Press 'R' to summon the Horde and SMASH them!
                <br/>
                每250分：按'R'召唤尸潮并粉碎它们！
            </div>

            <div>
                <h3 className="text-rose-400 font-bold mb-2 uppercase">ENEMIES / 敌人</h3>
                <ul className="space-y-3">
                    <li className="flex items-center gap-3">
                        <div className="w-4 h-4 bg-green-400 border border-black"></div>
                        <div className="text-xs text-zinc-400">
                            <span className="block font-bold text-white">Casual / 路人粉</span>
                            Standard Zombie
                        </div>
                    </li>
                    <li className="flex items-center gap-3">
                        <div className="w-4 h-4 bg-red-400 border border-black"></div>
                        <div className="text-xs text-zinc-400">
                            <span className="block font-bold text-white">Superfan / 狂热粉</span>
                            Fast Zombie
                        </div>
                    </li>
                    <li className="flex items-center gap-3">
                        <div className="w-6 h-6 bg-slate-400 border border-black"></div>
                        <div className="text-xs text-zinc-400">
                            <span className="block font-bold text-white">Security / 安保</span>
                            Tank Zombie
                        </div>
                    </li>
                </ul>
            </div>
        </div>

        <div className="mt-auto pt-6 border-t-2 border-zinc-700">
             <div className="text-[10px] text-zinc-600 text-center uppercase">
                RETRO 16-BIT AUDIO/VIDEO<br/>
                STEREO SOUND ENABLED
             </div>
        </div>
      </div>
    </div>
  );
};

export default App;
