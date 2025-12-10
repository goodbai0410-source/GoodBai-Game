import React, { useEffect, useState } from 'react';
import { Achievement } from '../types';

interface AchievementPopupProps {
  queue: Achievement[];
}

const AchievementPopup: React.FC<AchievementPopupProps> = ({ queue }) => {
  const [current, setCurrent] = useState<Achievement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (queue.length > 0 && !visible) {
      setCurrent(queue[0]);
      setVisible(true);
      
      const timer = setTimeout(() => {
        setVisible(false);
      }, 3000);

      const cleanupTimer = setTimeout(() => {
          // Parent needs to handle queue shifting, but for now we just visualize nicely
          // In a real app, we'd use a context or callback to remove from queue
      }, 3500);
      
      return () => clearTimeout(timer);
    }
  }, [queue, visible]);

  // Since we don't have a callback to shift the queue in the parent in this simple version,
  // we will just display the latest one.
  // A robust system would dequeue. For this demo, let's just show the last one added.
  const latest = queue.length > 0 ? queue[queue.length - 1] : null;

  if (!latest) return null;

  return (
    <div 
        key={latest.id}
        className={`fixed top-20 left-1/2 transform -translate-x-1/2 bg-slate-800/90 border border-yellow-500 text-white px-6 py-4 rounded-lg shadow-[0_0_20px_rgba(234,179,8,0.3)] flex items-center gap-4 transition-all duration-500 z-[60] ${visible ? 'opacity-0 translate-y-[-20px]' : 'opacity-100 translate-y-0 animate-bounce-in'}`}
        style={{ animation: 'slideDown 0.5s ease-out forwards' }}
    >
      <div className="w-12 h-12 bg-yellow-500 rounded-full flex items-center justify-center text-slate-900 text-xl">
        <i className={`fa-solid ${latest.icon}`}></i>
      </div>
      <div>
        <div className="text-yellow-400 text-xs font-bold uppercase tracking-wider">Achievement Unlocked</div>
        <div className="font-bold text-lg">{latest.title}</div>
        <div className="text-slate-400 text-sm">{latest.description}</div>
      </div>
    </div>
  );
};

export default AchievementPopup;