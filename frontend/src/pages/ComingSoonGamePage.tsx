// frontend/src/pages/ComingSoonGamePage.tsx
import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { GamepadIcon, ArrowLeft, Clock, Star, Zap } from 'lucide-react';

export const ComingSoonGamePage: React.FC = () => {
  const navigate = useNavigate();
  const { gameName } = useParams<{ gameName: string }>();

  const gameInfo = {
    'pizza-runner': {
      name: 'Pizza Runner',
      icon: '🏃‍♂️🍕',
      description: 'Run through endless levels delivering pizzas while avoiding obstacles!',
      features: ['Endless running gameplay', 'Power-ups and boosters', 'Daily challenges', 'Leaderboards']
    },
    'token-clicker': {
      name: 'Token Clicker',
      icon: '👆💰',
      description: 'Click to earn tokens! Upgrade your clicking power and unlock achievements.',
      features: ['Incremental clicking gameplay', 'Multiple upgrades', 'Achievement system', 'Offline earnings']
    },
    'farming-simulator': {
      name: 'Farming Simulator',
      icon: '🚜🌾',
      description: 'Grow crops, manage your farm, and expand your pizza ingredient empire!',
      features: ['Crop management', 'Farm expansion', 'Resource trading', 'Seasonal events']
    },
    'rocket-runner': {
      name: 'Rocket Runner',
      icon: '🚀🌟',
      description: 'Pilot your rocket through space, collecting tokens and avoiding asteroids!',
      features: ['Space exploration', 'Rocket upgrades', 'Cosmic challenges', 'Galaxy leaderboards']
    },
    'treasure-hunt': {
      name: 'Treasure Hunt',
      icon: '🗺️💎',
      description: 'Explore mysterious locations and discover hidden treasures!',
      features: ['Adventure gameplay', 'Treasure maps', 'Hidden secrets', 'Artifact collection']
    },
    'memory-master': {
      name: 'Memory Master',
      icon: '🧠💡',
      description: 'Test your memory skills with increasingly challenging patterns!',
      features: ['Memory challenges', 'Pattern recognition', 'Brain training', 'Skill progression']
    },
    'speed-clicker': {
      name: 'Speed Clicker',
      icon: '⚡👆',
      description: 'How fast can you click? Challenge your reflexes in timed rounds!',
      features: ['Speed challenges', 'Reflex training', 'Time trials', 'Speed records']
    }
  };

  const game = gameInfo[gameName as keyof typeof gameInfo] || {
    name: 'Game',
    icon: '🎮',
    description: 'An exciting new game is coming soon!',
    features: ['Fun gameplay', 'Great rewards', 'Social features', 'Regular updates']
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 p-4">
      {/* Header */}
      <div className="flex items-center mb-6">
        <button
          onClick={() => navigate('/games')}
          className="p-2 rounded-lg bg-white/10 backdrop-blur-md text-white hover:bg-white/20 transition-colors mr-4"
        >
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-2xl font-bold text-white">Games</h1>
      </div>

      {/* Coming Soon Card */}
      <div className="max-w-md mx-auto">
        <div className="bg-gradient-to-br from-gray-800/80 to-gray-900/80 backdrop-blur-md rounded-2xl p-6 border border-white/10 shadow-2xl">
          {/* Game Icon */}
          <div className="text-center mb-6">
            <div className="text-8xl mb-4">{game.icon}</div>
            <h2 className="text-3xl font-bold text-white mb-2">{game.name}</h2>
            <p className="text-gray-300 text-lg">{game.description}</p>
          </div>

          {/* Coming Soon Badge */}
          <div className="bg-gradient-to-r from-yellow-500 to-orange-500 rounded-xl p-4 mb-6 text-center">
            <div className="flex items-center justify-center mb-2">
              <Clock className="w-6 h-6 text-white mr-2" />
              <span className="text-white font-bold text-xl">Coming Soon!</span>
            </div>
            <p className="text-white/90 text-sm">
              We're working hard to bring you this amazing game experience
            </p>
          </div>

          {/* Features List */}
          <div className="mb-6">
            <h3 className="text-white font-semibold mb-3 flex items-center">
              <Star className="w-5 h-5 mr-2 text-yellow-400" />
              Upcoming Features
            </h3>
            <div className="space-y-2">
              {game.features.map((feature, index) => (
                <div key={index} className="flex items-center text-gray-300">
                  <Zap className="w-4 h-4 mr-2 text-blue-400" />
                  <span className="text-sm">{feature}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-3">
            <button
              onClick={() => navigate('/games')}
              className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-bold py-3 px-6 rounded-xl transition-all duration-200 flex items-center justify-center"
            >
              <GamepadIcon className="w-5 h-5 mr-2" />
              Back to Games
            </button>
            
            <div className="text-center">
              <p className="text-gray-400 text-sm">
                Stay tuned for updates! 🚀
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Hint */}
        <div className="mt-6 text-center">
          <p className="text-gray-400 text-sm">
            💡 Meanwhile, try <span className="text-yellow-400 font-semibold">Pizza Collector</span> - it's fully playable!
          </p>
        </div>
      </div>
    </div>
  );
};