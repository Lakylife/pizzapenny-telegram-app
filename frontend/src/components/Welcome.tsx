// components/Welcome.tsx
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface WelcomeProps {
  onComplete: () => void;
}

const Welcome: React.FC<WelcomeProps> = ({ onComplete }) => {
  const [showText, setShowText] = useState(false);
  const [progress, setProgress] = useState(0);
  const [logoSrc, setLogoSrc] = useState('/logotype.png');

  useEffect(() => {
    // Set seasonal logo based on current date
    const today = new Date();
    const month = today.getMonth() + 1;
    const day = today.getDate();

    if (month === 12 && day >= 15 && day <= 26) {
      // Christmas season
      setLogoSrc('/logotype.png'); // You can add Christmas variant
    } else if ((month === 12 && day >= 30) || (month === 1 && day <= 1)) {
      // New Year season
      setLogoSrc('/logotype.png'); // You can add New Year variant
    } else if (month >= 6 && month <= 8) {
      // Summer season
      setLogoSrc('/logotype.png'); // You can add Summer variant
    }

    // Progress bar animation
    const progressInterval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          clearInterval(progressInterval);
          return 100;
        }
        return prev + 2;
      });
    }, 60);

    // Show text after 0.5 seconds
    const textTimer = setTimeout(() => {
      setShowText(true);
    }, 500);

    // Complete welcome after 2 seconds (reduced from 4)
    const completeTimer = setTimeout(() => {
      onComplete();
    }, 2000);

    return () => {
      clearInterval(progressInterval);
      clearTimeout(textTimer);
      clearTimeout(completeTimer);
    };
  }, [onComplete]);

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[999999] flex items-center justify-center bg-gradient-to-br from-gray-900 via-black to-gray-800"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.5 }}
      >
        {/* Background decoration */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -top-40 -right-40 w-80 h-80 bg-yellow-500/10 rounded-full blur-3xl"></div>
          <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-orange-500/10 rounded-full blur-3xl"></div>
        </div>

        <div className="relative z-10 text-center px-8">
          {/* Logo with bounce animation */}
          <motion.div
            className="mb-8"
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ 
              scale: 1, 
              opacity: 1,
              y: [0, -20, 0, -10, 0]
            }}
            transition={{ 
              scale: { duration: 1 },
              opacity: { duration: 1 },
              y: { 
                duration: 2,
                repeat: Infinity,
                ease: "easeInOut"
              }
            }}
          >
            <img
              src={logoSrc}
              alt="Pizza Penny Logo"
              className="w-64 h-auto mx-auto md:w-80 lg:w-96"
              onError={() => setLogoSrc('/logotype.png')}
            />
          </motion.div>

          {/* Welcome text */}
          <AnimatePresence>
            {showText && (
              <motion.div
                initial={{ opacity: 0, y: 50 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 1, ease: "easeOut" }}
                className="mb-8"
              >
                <motion.h1 
                  className="text-4xl md:text-5xl lg:text-6xl font-bold mb-2"
                  style={{
                    fontFamily: '"Press Start 2P", monospace',
                    background: 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 50%, #d97706 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    backgroundClip: 'text',
                    textShadow: '0 0 30px rgba(251, 191, 36, 0.5)'
                  }}
                >
                  <motion.span 
                    className="block"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.2, duration: 0.8 }}
                  >
                    PIZZA
                  </motion.span>
                  <motion.span 
                    className="block pl-8"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.4, duration: 0.8 }}
                  >
                    PENNY
                  </motion.span>
                </motion.h1>
                
                <motion.p 
                  className="text-gray-400 text-sm md:text-base"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.8, duration: 0.5 }}
                >
                  Earn tokens while having fun!
                </motion.p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Progress bar */}
          <motion.div 
            className="w-64 mx-auto"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 1, duration: 0.5 }}
          >
            <div className="bg-gray-700 rounded-full h-2 mb-4 overflow-hidden">
              <motion.div
                className="bg-gradient-to-r from-yellow-400 to-orange-500 h-full rounded-full relative"
                style={{ width: `${progress}%` }}
                transition={{ duration: 0.1 }}
              >
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent animate-pulse"></div>
              </motion.div>
            </div>
            <motion.div 
              className="text-gray-400 text-xs font-mono"
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            >
              Loading... {Math.round(progress)}%
            </motion.div>
          </motion.div>

        </div>
      </motion.div>
    </AnimatePresence>
  );
};

export default Welcome;