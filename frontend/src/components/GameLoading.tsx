// components/GameLoading.tsx
import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';

interface GameLoadingProps {
  onComplete: () => void;
  gameName?: string;
}

const GameLoading: React.FC<GameLoadingProps> = ({ onComplete, gameName = "Pizza Game" }) => {
  const [progress, setProgress] = useState(0);
  const [loadingStage, setLoadingStage] = useState(0);

  const loadingStages = [
    "Heating up the oven...",
    "Preparing ingredients...",
    "Rolling the dough...",
    "Adding toppings...",
    "Checking recipe...",
    "Almost ready!"
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setProgress(prev => {
        const newProgress = prev + Math.random() * 8 + 2;
        
        // Update loading stage based on progress
        const stageIndex = Math.floor((newProgress / 100) * loadingStages.length);
        setLoadingStage(Math.min(stageIndex, loadingStages.length - 1));
        
        if (newProgress >= 100) {
          clearInterval(interval);
          setTimeout(onComplete, 500);
          return 100;
        }
        return newProgress;
      });
    }, 100);

    return () => clearInterval(interval);
  }, [onComplete, loadingStages.length]);

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-orange-900 via-red-900 to-yellow-900"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {/* Background patterns */}
      <div className="absolute inset-0 overflow-hidden">
        <motion.div 
          className="absolute inset-0 bg-pizza-pattern opacity-10"
          animate={{ 
            backgroundPosition: ['0% 0%', '100% 100%'],
          }}
          transition={{ 
            duration: 20,
            repeat: Infinity,
            ease: "linear"
          }}
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='0.1'%3E%3Ccircle cx='30' cy='30' r='4'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
          }}
        />
      </div>

      <div className="relative z-10 text-center px-8 max-w-md">
        {/* Game icon */}
        <motion.div
          className="mb-8"
          animate={{ 
            rotate: [0, 5, -5, 0],
            scale: [1, 1.05, 1]
          }}
          transition={{ 
            duration: 2,
            repeat: Infinity,
            ease: "easeInOut"
          }}
        >
          <div className="w-24 h-24 mx-auto bg-gradient-to-br from-yellow-400 to-orange-500 rounded-full flex items-center justify-center text-4xl shadow-2xl">
            🍕
          </div>
        </motion.div>

        {/* Game title */}
        <motion.h2
          className="text-3xl font-bold text-white mb-2"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          {gameName}
        </motion.h2>

        {/* Loading stage text */}
        <motion.p
          className="text-orange-200 mb-8 text-lg"
          key={loadingStage}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.3 }}
        >
          {loadingStages[loadingStage]}
        </motion.p>

        {/* Progress bar container */}
        <div className="mb-6">
          <div className="bg-black/30 rounded-full h-4 mb-3 overflow-hidden border border-orange-300/30">
            <motion.div
              className="h-full bg-gradient-to-r from-yellow-400 via-orange-500 to-red-500 rounded-full relative"
              style={{ width: `${progress}%` }}
              transition={{ duration: 0.2, ease: "easeOut" }}
            >
              {/* Animated shine effect */}
              <motion.div
                className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent"
                animate={{ x: ['-100%', '200%'] }}
                transition={{ 
                  duration: 1.5,
                  repeat: Infinity,
                  ease: "linear"
                }}
              />
              
              {/* Pulsing glow */}
              <div className="absolute inset-0 bg-gradient-to-r from-yellow-400/50 to-orange-500/50 rounded-full blur-sm animate-pulse" />
            </motion.div>
          </div>
          
          {/* Progress percentage */}
          <div className="flex justify-between items-center text-sm text-orange-200">
            <span>Progress</span>
            <motion.span 
              className="font-mono"
              animate={{ scale: [1, 1.1, 1] }}
              transition={{ 
                duration: 0.5,
                repeat: Infinity,
                repeatType: "reverse"
              }}
            >
              {Math.round(progress)}%
            </motion.span>
          </div>
        </div>

        {/* Loading dots */}
        <div className="flex justify-center space-x-2">
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              className="w-3 h-3 bg-orange-400 rounded-full"
              animate={{
                scale: [1, 1.5, 1],
                opacity: [0.5, 1, 0.5],
              }}
              transition={{
                duration: 1,
                repeat: Infinity,
                delay: i * 0.2,
              }}
            />
          ))}
        </div>

        {/* Fun fact or tip */}
        <motion.div
          className="mt-8 p-4 bg-black/20 rounded-lg border border-orange-300/20"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1 }}
        >
          <p className="text-yellow-200 text-sm">
            💡 <strong>Tip:</strong> Tap pizzas quickly to maximize your score and earn more PZPNY tokens!
          </p>
        </motion.div>
      </div>

    </motion.div>
  );
};

export default GameLoading;