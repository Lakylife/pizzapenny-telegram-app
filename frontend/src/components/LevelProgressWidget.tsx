import React from 'react';
import { Award, Lock, ChevronRight, Gamepad2, Wallet } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

interface LevelUpFeature {
  level: number;
  name: string;
  icon: React.FC<{ className?: string }>;
  description: string;
}

const LevelProgressWidget: React.FC = () => {
  const { user } = useAuth();
  
  if (!user) return null;
  
  const userLevel = user.level || 1;
  const userXP = user.experience || 0;
  
  // Calculate XP needed for NEXT level (not current level)
  const nextLevel = userLevel + 1;
  const requiredXPForNextLevel = nextLevel * 1000;
  const currentLevelXP = userLevel * 1000;
  
  // Calculate progress towards next level
  const xpInCurrentLevel = userXP - currentLevelXP;
  const xpNeededForLevel = requiredXPForNextLevel - currentLevelXP;
  const progressPercent = Math.min(Math.floor((xpInCurrentLevel / xpNeededForLevel) * 100), 100);
  
  // Define features unlocked at each level
  const levelFeatures: LevelUpFeature[] = [
    { level: 2, name: 'Games', icon: Gamepad2, description: 'Play games and win tokens' },
    { level: 6, name: 'Wallet', icon: Wallet, description: 'Manage your PZPNY tokens' },
  ];
  
  // Get next features to unlock (max 2)
  const nextFeatures = levelFeatures
    .filter(feature => feature.level > userLevel)
    .sort((a, b) => a.level - b.level)
    .slice(0, 2);
  
  if (nextFeatures.length === 0) return null;
  
  return (
    <div className="bg-gradient-to-br from-blue-600/10 to-purple-600/10 rounded-xl p-4 border border-blue-500/20 mb-6">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center space-x-2">
          <Award className="w-5 h-5 text-yellow-400" />
          <h3 className="font-bold text-white">Level {userLevel}</h3>
        </div>
        <div className="text-xs text-gray-400 flex items-center">
          <span className="text-cyan-400 font-medium">XP: {userXP.toLocaleString()}</span>
          <span className="mx-1">/</span>
          <span>{requiredXPForNextLevel.toLocaleString()}</span>
          <span className="ml-2 text-xs text-yellow-400">→ L{nextLevel}</span>
        </div>
      </div>
      
      {/* Progress bar */}
      <div className="w-full bg-gray-800 rounded-full h-2 mb-3">
        <div 
          className="bg-gradient-to-r from-cyan-500 to-blue-500 h-2 rounded-full transition-all duration-500 ease-out"
          style={{ width: `${progressPercent}%` }}
        ></div>
      </div>
      
      {/* Next level unlock info */}
      <div className="space-y-2">
        <p className="text-sm text-gray-300 mb-2">Unlock more features by increasing your level:</p>
        
        {nextFeatures.map((feature) => (
          <div key={feature.level} className="flex items-center justify-between bg-black/30 p-2 rounded-lg border border-gray-700">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 rounded-full bg-gray-800 flex items-center justify-center relative">
                <feature.icon className="w-4 h-4 text-gray-400" />
                <Lock className="absolute -top-1 -right-1 w-3 h-3 text-yellow-500" />
              </div>
              <div>
                <div className="flex items-center">
                  <span className="text-sm text-white font-medium">{feature.name}</span>
                  <span className="ml-1 px-1.5 py-0.5 text-xs font-bold bg-yellow-500/20 text-yellow-400 rounded">L{feature.level}</span>
                </div>
                <p className="text-xs text-gray-400">{feature.description}</p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-500" />
          </div>
        ))}
      </div>
    </div>
  );
};

export default LevelProgressWidget;