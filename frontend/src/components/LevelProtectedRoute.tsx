import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { Lock, Crown, Star } from 'lucide-react';

interface LevelProtectedRouteProps {
  children: React.ReactNode;
  requiredLevel: number;
  fallbackPath?: string;
  featureName: string;
}

export const LevelProtectedRoute: React.FC<LevelProtectedRouteProps> = ({ 
  children, 
  requiredLevel, 
  fallbackPath = '/', 
  featureName 
}) => {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.level < requiredLevel) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full bg-gray-800/80 backdrop-blur-md rounded-3xl border border-gray-700 p-8 text-center">
          <div className="w-20 h-20 mx-auto bg-gradient-to-br from-purple-600 to-pink-600 rounded-full flex items-center justify-center mb-6">
            <Lock className="w-10 h-10 text-white" />
          </div>
          
          <h2 className="text-2xl font-bold text-white mb-3">Level {requiredLevel} Required</h2>
          <p className="text-gray-300 mb-6">
            You need to reach Level {requiredLevel} to access {featureName}. 
            Keep playing to earn XP and level up!
          </p>
          
          <div className="bg-gray-900/80 rounded-xl p-4 mb-6 border border-gray-700">
            <div className="flex justify-between items-center mb-2">
              <span className="text-gray-400">Your Level</span>
              <span className="text-xl font-bold text-white">{user.level}</span>
            </div>
            <div className="flex justify-between items-center mb-2">
              <span className="text-gray-400">Required Level</span>
              <span className="text-xl font-bold text-purple-400">{requiredLevel}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-400">Level Gap</span>
              <span className="text-xl font-bold text-orange-400">{requiredLevel - user.level}</span>
            </div>
          </div>
          
          {user.is_premium ? (
            <div className="bg-yellow-500/10 rounded-xl p-4 mb-6 border border-yellow-500/30">
              <div className="flex items-center">
                <Crown className="w-6 h-6 text-yellow-400 mr-3" />
                <div className="text-left">
                  <p className="text-yellow-400 font-medium">Premium Bonus</p>
                  <p className="text-sm text-gray-300">As a Premium user, you earn 40% more XP to level up faster!</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-gray-900/80 rounded-xl p-4 mb-6 border border-gray-700">
              <div className="flex items-center">
                <Crown className="w-6 h-6 text-yellow-400 mr-3" />
                <div className="text-left">
                  <p className="text-gray-200 font-medium">Need to level up faster?</p>
                  <p className="text-sm text-gray-400">Premium users earn 40% more XP to level up faster!</p>
                </div>
              </div>
            </div>
          )}
          
          <button
            onClick={() => window.location.href = fallbackPath}
            className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-bold py-3 rounded-xl transition-all duration-300 flex items-center justify-center"
          >
            <Star className="w-5 h-5 mr-2" />
            <span>Continue Earning XP</span>
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};