

import React from 'react';
import { GameState, Achievement } from '../types';
import { COLORS, UI_TEXT } from '../constants';

interface UIOverlayProps {
  gameState: GameState;
  setGameState: (s: GameState) => void;
  score: number;
  level: number;
  hp: number;
  maxHp: number;
  finalStats: { score: number; level: number; killed: number } | null;
  achievements: Achievement[];
  ultimateReady?: boolean; 
  lightningActive?: boolean;
}

const UIOverlay: React.FC<UIOverlayProps> = ({ 
  gameState, setGameState, score, level, hp, maxHp, finalStats, achievements, ultimateReady, lightningActive 
}) => {

  const HeartDisplay = () => (
    <div className="flex gap-2">
      {[...Array(maxHp)].map((_, i) => (
        <i 
            key={i} 
            className={`fa-solid fa-heart text-xl ${i < hp ? 'text-red-500 animate-pulse' : 'text-slate-800'}`}
            style={{ textShadow: '2px 2px 0 #000' }}
        ></i>
      ))}
    </div>
  );

  // CINEMATIC OVERLAY (Shown during Ultimate)
  if (gameState === GameState.CINEMATIC) {
      return (
        <div className="absolute inset-0 z-50 overflow-hidden pointer-events-none">
            {/* Red Alert Background */}
            <div className="absolute inset-0 bg-red-900/40 animate-pulse mix-blend-overlay"></div>
            
            {/* Text Overlay */}
            <div className="absolute bottom-20 left-0 right-0 text-center">
                 <h1 className="text-6xl md:text-8xl font-black text-yellow-400 italic tracking-tighter drop-shadow-[5px_5px_0_#000] animate-pulse">
                    SMASH!
                 </h1>
            </div>
        </div>
      );
  }

  // BREAKDANCE OVERLAY
  if (gameState === GameState.BREAKDANCE) {
      return (
        <div className="absolute inset-0 z-50 overflow-hidden pointer-events-none flex items-center justify-center">
             <div className="absolute inset-0 bg-fuchsia-900/40 animate-pulse mix-blend-overlay"></div>
             <h1 className="text-5xl md:text-7xl font-black text-cyan-300 italic tracking-tighter drop-shadow-[5px_5px_0_#d946ef] animate-bounce">
                {UI_TEXT.breakdance.en}
                <div className="text-2xl mt-4 text-white">{UI_TEXT.breakdance.cn}</div>
             </h1>
        </div>
      );
  }

  if (gameState === GameState.START) {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-50 p-6 backdrop-blur-sm">
        <h1 className="text-4xl md:text-6xl font-black text-transparent bg-clip-text bg-gradient-to-r from-red-500 to-yellow-500 mb-8 text-center drop-shadow-[4px_4px_0_#fff]" style={{ lineHeight: '1.5' }}>
          {UI_TEXT.gameTitleCN}<br/>
          <span className="text-2xl md:text-3xl text-white tracking-widest">{UI_TEXT.gameTitleEN}</span>
        </h1>
        
        <div className="bg-slate-900 p-8 border-4 border-fuchsia-500 shadow-[8px_8px_0_rgba(217,70,239,0.5)] max-w-md w-full text-center relative z-20">
            <div className="space-y-6 text-slate-300 mb-8 text-xs md:text-sm leading-loose">
                <p><i className="fa-solid fa-guitar text-fuchsia-400"></i> MOVE & SHOOT / 移动射击</p>
                <p><i className="fa-solid fa-arrow-up text-cyan-400"></i> WASD / ARROWS / 方向键</p>
                <p><i className="fa-solid fa-music text-yellow-400"></i> SPACE TO ROCK / 空格射击</p>
                <p><i className="fa-solid fa-bolt text-red-500"></i> 'R' FOR ULTIMATE / 必杀技</p>
            </div>
            <button 
                onClick={() => setGameState(GameState.PLAYING)}
                className="w-full py-4 bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-bold text-sm md:text-xl border-b-4 border-fuchsia-800 active:border-0 active:translate-y-1 transition-all uppercase"
            >
                {UI_TEXT.start.en} / {UI_TEXT.start.cn}
            </button>
        </div>
      </div>
    );
  }

  if ((gameState === GameState.GAME_OVER || gameState === GameState.VICTORY) && finalStats) {
    const isVictory = gameState === GameState.VICTORY;
    const titleColor = isVictory ? "text-yellow-400" : "text-red-600";
    const titleText = isVictory ? UI_TEXT.victory.en : UI_TEXT.gameOver.en;
    const subTitleText = isVictory ? UI_TEXT.victory.cn : UI_TEXT.gameOver.cn;

    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/90 z-50 p-4">
        <h2 className={`text-4xl md:text-6xl font-black ${titleColor} mb-4 drop-shadow-[4px_4px_0_#fff]`}>{titleText}</h2>
        <h3 className={`text-2xl ${isVictory ? 'text-yellow-200' : 'text-red-500'} mb-8`}>{subTitleText}</h3>
        
        <div className="grid grid-cols-2 gap-4 mb-8 w-full max-w-md font-mono">
            <div className="bg-slate-800 p-4 border-2 border-slate-600 text-center">
                <div className="text-xs text-slate-400 mb-2">{UI_TEXT.score.en} / {UI_TEXT.score.cn}</div>
                <div className="text-xl md:text-2xl font-bold text-yellow-400">{finalStats.score}</div>
            </div>
            <div className="bg-slate-800 p-4 border-2 border-slate-600 text-center">
                <div className="text-xs text-slate-400 mb-2">{UI_TEXT.kills.en} / {UI_TEXT.kills.cn}</div>
                <div className="text-xl md:text-2xl font-bold text-red-400">{finalStats.killed}</div>
            </div>
        </div>

        {achievements.filter(a => a.unlocked).length > 0 && (
            <div className="mb-8 w-full max-w-md text-center">
                <h3 className="text-white text-xs mb-2">UNLOCKED / 已解锁</h3>
                <div className="flex flex-wrap justify-center gap-2">
                    {achievements.filter(a => a.unlocked).map(a => (
                        <i key={a.id} className={`fa-solid ${a.icon} text-yellow-400 text-xl`} title={a.title}></i>
                    ))}
                </div>
            </div>
        )}

        <div className="flex gap-4">
             <button 
                onClick={() => setGameState(GameState.START)}
                className="px-6 py-3 bg-slate-700 hover:bg-slate-600 text-white text-xs md:text-sm font-bold border-b-4 border-slate-900 active:border-0 active:translate-y-1"
            >
                {UI_TEXT.menu.en}
            </button>
            <button 
                onClick={() => setGameState(GameState.PLAYING)}
                className={`px-6 py-3 ${isVictory ? 'bg-yellow-600 hover:bg-yellow-500 border-yellow-800' : 'bg-fuchsia-600 hover:bg-fuchsia-500 border-fuchsia-800'} text-white text-xs md:text-sm font-bold border-b-4 active:border-0 active:translate-y-1`}
            >
                {UI_TEXT.tryAgain.en}
            </button>
        </div>
      </div>
    );
  }

  if (gameState === GameState.PAUSED) {
    return (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-50">
            <h2 className="text-4xl font-bold text-white mb-8 tracking-widest glitch-effect">{UI_TEXT.paused.en}</h2>
            <button 
                onClick={() => setGameState(GameState.PLAYING)}
                className="px-8 py-4 bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xl border-b-4 border-cyan-800 active:border-0 active:translate-y-1"
            >
                <i className="fa-solid fa-play"></i>
            </button>
             <p className="mt-8 text-slate-400 text-xs animate-pulse">{UI_TEXT.resume.en} / {UI_TEXT.resume.cn}</p>
        </div>
    );
  }

  // HUD
  return (
    <div className="absolute inset-0 pointer-events-none p-4 flex flex-col justify-between">
      {/* Top Bar */}
      <div className="flex justify-between items-start">
        <div className="flex flex-col gap-2">
            <HeartDisplay />
            <div className="mt-2 flex gap-2">
                <span className="bg-fuchsia-900 text-fuchsia-200 px-2 py-1 text-xs border border-fuchsia-500 shadow-[2px_2px_0_#d946ef]">
                    {UI_TEXT.level.en} {level}
                </span>
                {lightningActive && (
                    <span className="bg-blue-900 text-blue-200 px-2 py-1 text-xs border border-blue-500 shadow-[2px_2px_0_#60a5fa] animate-pulse">
                        <i className="fa-solid fa-bolt text-yellow-300 mr-1"></i>
                        SOLO!
                    </span>
                )}
            </div>
        </div>

        {/* ULTIMATE ALERT - CENTRAL PROMPT */}
        {ultimateReady && gameState === GameState.PLAYING && (
            <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 flex flex-col items-center justify-center z-40 pointer-events-none">
                <div className="animate-pulse flex flex-col items-center">
                    <div className="bg-red-600 text-white px-8 py-4 border-4 border-yellow-400 shadow-[0_0_50px_#ef4444] text-center transform scale-150 rotate-[-5deg]">
                        <div className="text-3xl font-black uppercase whitespace-nowrap animate-bounce">
                            <i className="fa-solid fa-bolt mr-2 text-yellow-300"></i>
                            {UI_TEXT.ultimateReady.en}
                        </div>
                    </div>
                    
                    {/* KEYCAP VISUAL */}
                    <div className="mt-8 relative">
                        <div className="w-24 h-24 bg-zinc-200 rounded-lg shadow-[0_10px_0_#71717a] flex items-center justify-center border-b-8 border-zinc-400 active:border-b-0 active:translate-y-2 animate-bounce">
                            <span className="text-6xl font-black text-black">R</span>
                        </div>
                        <div className="absolute -bottom-10 left-0 right-0 text-center text-yellow-400 font-bold text-shadow-black">
                             {UI_TEXT.pressR.en} / {UI_TEXT.pressR.cn}
                        </div>
                    </div>
                </div>
            </div>
        )}

        <div className="flex flex-col items-end">
             <div className="text-2xl md:text-4xl text-yellow-400 drop-shadow-[2px_2px_0_#b45309]" style={{ fontFamily: '"Press Start 2P"' }}>
                {score.toString().padStart(6, '0')}
             </div>
             <div className="text-[10px] text-yellow-200/70 mt-1">{UI_TEXT.score.en} / {UI_TEXT.score.cn}</div>
        </div>
      </div>

      <div className="text-center text-white/20 text-[10px] mb-2 hidden md:block">
        [P] {UI_TEXT.paused.en} / {UI_TEXT.paused.cn}
      </div>
    </div>
  );
};

export default UIOverlay;
