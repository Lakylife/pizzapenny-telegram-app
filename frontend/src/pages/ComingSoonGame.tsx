import React, { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FaRocket, FaMap, FaBrain, FaBolt, FaArrowLeft, FaHammer } from 'react-icons/fa';
import { useTelegramWebApp } from '../hooks/useTelegramWebApp';

const gameInfo = {
  'runner': {
    name: 'Pizza Runner',
    icon: <FaRocket className="text-6xl text-orange-400" />,
    description: 'Run through endless levels delivering pizzas while avoiding obstacles!',
    color: 'from-orange-600 to-red-600',
    features: [
      'Endless running gameplay',
      'Power-ups and boosters',
      'Daily challenges',
      'Leaderboards'
    ]
  },
  'clicker': {
    name: 'Token Clicker',
    icon: <FaBolt className="text-6xl text-yellow-400" />,
    description: 'Click to earn tokens! Upgrade your clicking power and unlock achievements.',
    color: 'from-yellow-600 to-orange-600',
    features: [
      'Incremental clicking gameplay',
      'Multiple upgrades',
      'Achievement system',
      'Offline earnings'
    ]
  },
  'farming': {
    name: 'Farming Simulator',
    icon: <FaMap className="text-6xl text-green-400" />,
    description: 'Grow crops, manage your farm, and expand your pizza ingredient empire!',
    color: 'from-green-600 to-emerald-600',
    features: [
      'Crop management',
      'Farm expansion',
      'Resource trading',
      'Seasonal events'
    ]
  },
  'rocket': {
    name: 'Rocket Runner',
    icon: <FaRocket className="text-6xl text-blue-400" />,
    description: 'Navigate through space obstacles and collect stars!',
    color: 'from-blue-600 to-purple-600',
    features: [
      'Dodge asteroids and space debris',
      'Collect power-ups and stars',
      'Unlock new rockets',
      'Compete for the highest score'
    ]
  },
  'treasure': {
    name: 'Treasure Hunt',
    icon: <FaMap className="text-6xl text-yellow-400" />,
    description: 'Find hidden treasures and avoid traps!',
    color: 'from-yellow-600 to-orange-600',
    features: [
      'Explore mysterious dungeons',
      'Solve puzzles to unlock treasures',
      'Avoid deadly traps',
      'Discover rare artifacts'
    ]
  },
  'memory': {
    name: 'Memory Master',
    icon: <FaBrain className="text-6xl text-pink-400" />,
    description: 'Test your memory with increasingly difficult patterns!',
    color: 'from-pink-600 to-purple-600',
    features: [
      'Match patterns and sequences',
      'Progressive difficulty levels',
      'Train your brain',
      'Unlock achievements'
    ]
  },
  'speed': {
    name: 'Speed Clicker',
    icon: <FaBolt className="text-6xl text-green-400" />,
    description: 'Click as fast as you can before time runs out!',
    color: 'from-green-600 to-teal-600',
    features: [
      'Test your reaction speed',
      'Combo multipliers',
      'Special click zones',
      'Global leaderboards'
    ]
  },
  'mining': {
    name: 'Mining Simulator',
    icon: <FaHammer className="text-6xl text-gray-400" />,
    description: 'Mine PZPNY tokens and manage your mining operations! 🔒 Coming Soon',
    color: 'from-gray-600 to-slate-600',
    features: [
      'Mine PZPNY cryptocurrency',
      'Upgrade mining equipment',
      'Manage power consumption',
      'Trade and earn tokens'
    ]
  }
};

export const ComingSoonGame: React.FC = () => {
  const navigate = useNavigate();
  const { gameType } = useParams<{ gameType: string }>();
  const { hapticFeedback } = useTelegramWebApp();
  
  const game = gameInfo[gameType as keyof typeof gameInfo] || gameInfo.runner;

  useEffect(() => {
    // Auto redirect after 10 seconds
    const timer = setTimeout(() => {
      navigate('/games');
    }, 10000);

    return () => clearTimeout(timer);
  }, [navigate]);

  const handleBack = () => {
    hapticFeedback.impact('light');
    navigate('/games');
  };

  return (
    <div className={`min-h-screen bg-gradient-to-br ${game.color} flex items-center justify-center p-4`}>
      <div className="absolute inset-0 bg-black/30" />
      
      <div className="relative z-10 max-w-md w-full">
        <div className="bg-white/10 backdrop-blur-lg rounded-3xl p-8 shadow-2xl border border-white/20">
          {/* Icon */}
          <div className="flex justify-center mb-6">
            <div className="p-6 bg-white/10 rounded-full backdrop-blur-sm animate-pulse relative">
              {game.icon}
              {(gameType === 'mining' || gameType === 'farming') && (
                <div className="absolute -top-2 -right-2 bg-yellow-500 rounded-full p-2 border-2 border-white">
                  🔒
                </div>
              )}
            </div>
          </div>

          {/* Title */}
          <h1 className="text-3xl font-bold text-white text-center mb-4">
            {game.name}
          </h1>

          {/* Status */}
          <div className={`${
            (gameType === 'mining' || gameType === 'farming') 
              ? 'bg-orange-500/20 border border-orange-500/50' 
              : 'bg-yellow-500/20 border border-yellow-500/50'
          } rounded-xl p-4 mb-6`}>
            <p className={`${
              (gameType === 'mining' || gameType === 'farming') 
                ? 'text-orange-300' 
                : 'text-yellow-300'
            } text-center font-semibold`}>
              {(gameType === 'mining' || gameType === 'farming') 
                ? '🔒 Feature Locked - Under Development 🔒' 
                : '🚧 Coming Soon! 🚧'}
            </p>
          </div>

          {/* Description */}
          <p className="text-white/80 text-center mb-6">
            {game.description}
          </p>

          {/* Features */}
          <div className="space-y-2 mb-8">
            <h3 className="text-white/70 text-sm font-semibold uppercase tracking-wider text-center mb-3">
              What to expect:
            </h3>
            {game.features.map((feature, index) => (
              <div key={index} className="flex items-center space-x-2 text-white/70">
                <span className="text-xs">•</span>
                <span className="text-sm">{feature}</span>
              </div>
            ))}
          </div>

          {/* Development Status */}
          <div className="bg-white/10 rounded-xl p-4 mb-6">
            <div className="flex justify-between items-center mb-2">
              <span className="text-white/70 text-sm">Development Progress</span>
              <span className="text-white font-semibold">75%</span>
            </div>
            <div className="w-full bg-black/30 rounded-full h-2 overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-green-400 to-green-600 rounded-full transition-all duration-500"
                style={{ width: '75%' }}
              />
            </div>
          </div>

          {/* Back Button */}
          <button
            onClick={handleBack}
            className="w-full bg-white/20 hover:bg-white/30 backdrop-blur-sm text-white font-semibold py-3 px-6 rounded-xl transition-all duration-200 flex items-center justify-center space-x-2"
          >
            <FaArrowLeft />
            <span>Back to Games</span>
          </button>

          {/* Auto redirect notice */}
          <p className="text-white/50 text-xs text-center mt-4">
            Redirecting to games in 10 seconds...
          </p>
        </div>

        {/* Decorative elements */}
        <div className="absolute -top-10 -left-10 w-32 h-32 bg-white/10 rounded-full blur-3xl" />
        <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-white/10 rounded-full blur-3xl" />
      </div>
    </div>
  );
};