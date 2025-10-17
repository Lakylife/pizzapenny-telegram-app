// frontend/src/pages/PizzaGamePageNew.tsx
import React, { useState, useEffect, useCallback, useRef, memo } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../utils/api';
import pizza1 from '../assets/pizza1.png';
import pizza2 from '../assets/pizza2.png';
import pizza3 from '../assets/pizza3.png';
import pizza4 from '../assets/pizza4.png';
import badPizza from '../assets/badPizza.png';
import pizzaCrumbsLight from '../assets/pizzaCrumbsLight.png';
import bronzeTrophy from '../assets/bronzeTrophy.png';
import silverTrophy from '../assets/silverTrophy.png';
import goldTrophy from '../assets/goldTrophy.png';
import pizza1christmass from '../assets/pizza1christmass.png';
import pizza1silvester from '../assets/pizza1silvester.png';
import fallbackPizza from '../assets/pizza1.png';
import { useAuth } from '../hooks/useAuth';
import Loading from '../components/Loading';
import GameLoading from '../components/GameLoading';
import { useTelegramWebApp } from '../hooks/useTelegramWebApp';
import toast from 'react-hot-toast';
import { FaTrophy, FaClock, FaTicketAlt, FaStar, FaHeart, FaFireAlt } from 'react-icons/fa';
import confetti from 'canvas-confetti';

const imageSources = [
  pizza1,
  pizza2,
  pizza3,
  pizza4,
  badPizza,
  pizzaCrumbsLight,
  bronzeTrophy,
  silverTrophy,
  goldTrophy,
  pizza1christmass,
  pizza1silvester,
  fallbackPizza,
];

const preloadImages = (sources: string[]): Promise<void> => {
  return Promise.all(
    sources.map(
      src =>
        new Promise<void>((resolve, reject) => {
          const img = new Image();
          img.src = src;
          img.onload = () => resolve();
          img.onerror = () => reject(`Error loading image: ${src}`);
        })
    )
  ).then(() => {}).catch(error => {
    console.error(error);
  });
};

interface PizzaType {
  id: string;
  src: string;
  top: number;
  left: number;
  speed: number;
  isCrumb: boolean;
  isSpecial: boolean;
  rotation: number;
  scale: number;
  points?: number;
}

interface PizzaProps {
  pizza: PizzaType;
  onClick: (id: string, src: string, event: React.MouseEvent | React.TouchEvent) => void;
}

const Pizza: React.FC<PizzaProps> = memo(({ pizza, onClick }) => {
  const handleClick = (e: React.MouseEvent | React.TouchEvent) => {
    onClick(pizza.id, pizza.src, e);
  };

  const handleError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
    const target = e.target as HTMLImageElement;
    target.src = fallbackPizza;
  };

  return (
    <div
      className={`absolute cursor-pointer transform-gpu ${
        pizza.isCrumb ? 'pointer-events-none' : ''
      }`}
      style={{
        top: `${pizza.top}px`,
        left: `${pizza.left}px`,
        transform: `rotate(${pizza.rotation}deg) scale(${pizza.scale})`,
        zIndex: pizza.isSpecial ? 30 : pizza.isCrumb ? 10 : 20,
      }}
      onClick={(e) => !pizza.isCrumb && handleClick(e)}
      onTouchStart={(e) => !pizza.isCrumb && handleClick(e)}
    >
      <div className={`relative ${pizza.isSpecial ? 'animate-bounce' : ''}`}>
        <img
          src={pizza.src}
          className={`${
            pizza.isSpecial ? 'w-24 h-24' : pizza.isCrumb ? 'w-12 h-12' : 'w-20 h-20'
          } ${
            pizza.isCrumb ? 'opacity-40' : ''
          } drop-shadow-xl hover:scale-110 transition-transform duration-100`}
          alt="Pizza"
          onError={handleError}
          style={{
            filter: pizza.isSpecial 
              ? 'drop-shadow(0 0 20px rgba(255, 215, 0, 0.8))' 
              : pizza.src === badPizza 
                ? 'drop-shadow(0 0 15px rgba(255, 0, 0, 0.6))' 
                : 'drop-shadow(0 4px 6px rgba(0, 0, 0, 0.3))'
          }}
        />
        {pizza.isSpecial && (
          <div className="absolute -top-2 -right-2 bg-gradient-to-r from-yellow-400 to-yellow-600 text-xs text-black font-bold rounded-full w-8 h-8 flex items-center justify-center animate-pulse shadow-lg">
            <FaStar className="w-4 h-4" />
          </div>
        )}
        {pizza.points && pizza.points > 0 && (
          <div className="absolute -top-1 left-1/2 transform -translate-x-1/2 animate-float-up text-green-400 font-bold text-lg">
            +{pizza.points}
          </div>
        )}
      </div>
    </div>
  );
});

Pizza.displayName = 'Pizza';

export const PizzaGamePage: React.FC = () => {
  const { user } = useAuth();
  const { hapticFeedback } = useTelegramWebApp();
  const navigate = useNavigate();
  const gameContainerRef = useRef<HTMLDivElement>(null);
  
  const [imagesLoaded, setImagesLoaded] = useState(false);
  const [showGameLoading, setShowGameLoading] = useState(true);
  const [pizzaScore, setPizzaScore] = useState(0);
  const [finalScore, setFinalScore] = useState(0);
  const [sessionExperience, setSessionExperience] = useState(0);
  const [bonusExperience, setBonusExperience] = useState(0);
  const [currentGameXP, setCurrentGameXP] = useState(0);
  
  // Game time based on level and premium status
  const getGameTime = () => {
    const baseTime = 30; // Base game time
    const levelBonus = Math.min((user?.level || 1) * 2, 30); // +2 seconds per level, max +30s
    const premiumBonus = user?.is_premium ? 20 : 0; // +20s for premium
    return baseTime + levelBonus + premiumBonus;
  };
  
  const [timeLeft, setTimeLeft] = useState(getGameTime());
  const [pizzas, setPizzas] = useState<PizzaType[]>([]);
  const [gameOver, setGameOver] = useState(false);
  const [gameSessionId, setGameSessionId] = useState<string | null>(null);
  const [gameStarted, setGameStarted] = useState(false);
  const [isStartingGame, setIsStartingGame] = useState(false);
  const [badPizzaCount, setBadPizzaCount] = useState(0);
  const [pizzasCollected, setPizzasCollected] = useState(0);
  const [showPenalty, setShowPenalty] = useState<{ x: number; y: number } | null>(null);
  const [showPointGain, setShowPointGain] = useState<{
    value: number;
    x: number;
    y: number;
    id: string;
  } | null>(null);
  const [comboMultiplier, setComboMultiplier] = useState(1);
  const [lastPizzaTime, setLastPizzaTime] = useState(0);
  const [startCountdown, setStartCountdown] = useState(3);
  const [showTutorial, setShowTutorial] = useState(true);
  const [highScore, setHighScore] = useState(0);
  const [showNewHighScore, setShowNewHighScore] = useState(false);

  const maxBadPizzas = user?.is_premium ? 25 : 40;
  const maxPizzasOnScreen = 100;

  const pizzaGenerationRef = useRef<NodeJS.Timeout | null>(null);
  const moveIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const comboTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const endGameCalledRef = useRef(false);

  const today = new Date();
  const month = today.getMonth() + 1;
  const day = today.getDate();

  const isChristmasPeriod = month === 12 && day >= 15 && day <= 24;
  const isSilvesterPeriod = (month === 12 && day >= 30) || (month === 1 && day <= 1);

  // Load high score from localStorage
  useEffect(() => {
    const savedHighScore = localStorage.getItem('pizza_high_score');
    if (savedHighScore) {
      setHighScore(parseInt(savedHighScore));
    }
  }, []);

  const startGame = useCallback(async () => {
    if (gameStarted || gameSessionId || isStartingGame) return;

    setIsStartingGame(true);
    try {
      const response = await api.post('/games/pizza/start');

      if (response.data.success && response.data.data && response.data.data.session_id) {
        const sessionId = response.data.data.session_id;
        const sessionIdStr = sessionId.toString();
        localStorage.setItem('pizza_game_session_id', sessionIdStr);
        setGameSessionId(sessionIdStr);
        
        setTimeLeft(getGameTime());
        setPizzaScore(0);
        setBadPizzaCount(0);
        setPizzasCollected(0);
        setComboMultiplier(1);
        setBonusExperience(0);
        setSessionExperience(0);
        setCurrentGameXP(0);
        setGameStarted(true);
        setGameOver(false);
        endGameCalledRef.current = false;
        
        // Start the countdown
        let count = 3;
        setStartCountdown(count);
        const countdownInterval = setInterval(() => {
          count -= 1;
          setStartCountdown(count);
          if (count <= 0) {
            clearInterval(countdownInterval);
            setShowTutorial(false);
          }
        }, 1000);
      } else {
        toast.error('Failed to start game. Please try again.');
      }
    } catch (error: any) {
      if (error.response?.status === 401) {
        toast.error('Authentication error. Please refresh the page.');
      } else if (error.response?.data?.message) {
        toast.error(error.response.data.message);
      } else {
        toast.error('Failed to start game. Please try again.');
      }
    } finally {
      setIsStartingGame(false);
    }
  }, [user, gameStarted, gameSessionId, isStartingGame, getGameTime]);

  // Generate pizzas
  const generatePizza = useCallback(() => {
    if (!gameStarted || gameOver || pizzas.length >= maxPizzasOnScreen) return;

    const container = gameContainerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const pizzaTypes = [pizza1, pizza2, pizza3, pizza4];
    
    // Special themed pizzas
    if (isChristmasPeriod) pizzaTypes.push(pizza1christmass);
    if (isSilvesterPeriod) pizzaTypes.push(pizza1silvester);
    
    const isSpecial = Math.random() < 0.05; // 5% chance for special pizza
    const isBad = !isSpecial && Math.random() < 0.15; // 15% chance for bad pizza
    
    const newPizza: PizzaType = {
      id: Date.now().toString() + Math.random(),
      src: isBad ? badPizza : pizzaTypes[Math.floor(Math.random() * pizzaTypes.length)],
      top: -100,
      left: Math.random() * (rect.width - 80),
      speed: 2 + Math.random() * 2,
      isCrumb: false,
      isSpecial,
      rotation: Math.random() * 360,
      scale: isSpecial ? 1.2 : 0.9 + Math.random() * 0.3,
    };

    setPizzas(prev => [...prev, newPizza]);
  }, [gameStarted, gameOver, pizzas.length, isChristmasPeriod, isSilvesterPeriod]);

  // Move pizzas
  const movePizzas = useCallback(() => {
    if (!gameStarted || gameOver) return;

    const container = gameContainerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();

    setPizzas(prev => prev
      .map(pizza => ({
        ...pizza,
        top: pizza.top + pizza.speed,
        rotation: pizza.rotation + (pizza.isSpecial ? 3 : 1),
      }))
      .filter(pizza => pizza.top < rect.height + 100 && !pizza.isCrumb)
    );
  }, [gameStarted, gameOver]);

  // Handle pizza click
  const handlePizzaClick = useCallback((id: string, src: string, event: React.MouseEvent | React.TouchEvent) => {
    if (gameOver) return;

    hapticFeedback.impact('light');

    const clientX = 'clientX' in event ? event.clientX : event.touches[0].clientX;
    const clientY = 'clientY' in event ? event.clientY : event.touches[0].clientY;

    const container = gameContainerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    const pizza = pizzas.find(p => p.id === id);
    if (!pizza) return;

    if (src === badPizza) {
      // Bad pizza clicked
      setBadPizzaCount(prev => prev + 1);
      setShowPenalty({ x, y });
      setTimeout(() => setShowPenalty(null), 1000);
      
      // Reset combo
      setComboMultiplier(1);
      
      // Vibrate on bad pizza
      hapticFeedback.impact('heavy');
      
      // Create crumbs
      const crumb: PizzaType = {
        id: `crumb-${Date.now()}`,
        src: pizzaCrumbsLight,
        top: y,
        left: x - 30,
        speed: 0,
        isCrumb: true,
        isSpecial: false,
        rotation: Math.random() * 360,
        scale: 0.8,
      };
      setPizzas(prev => prev.filter(p => p.id !== id).concat(crumb));
      
      // Remove crumb after animation
      setTimeout(() => {
        setPizzas(prev => prev.filter(p => p.id !== crumb.id));
      }, 1500);
    } else {
      // Good pizza clicked
      const now = Date.now();
      const timeSinceLastPizza = now - lastPizzaTime;
      
      // Update combo if clicked within 1 second
      if (timeSinceLastPizza < 1000) {
        setComboMultiplier(prev => Math.min(prev + 0.5, 5));
        clearTimeout(comboTimeoutRef.current!);
      }
      
      // Reset combo after 1.5 seconds
      comboTimeoutRef.current = setTimeout(() => {
        setComboMultiplier(1);
      }, 1500);
      
      setLastPizzaTime(now);
      
      const basePoints = pizza.isSpecial ? 50 : 10;
      const points = Math.floor(basePoints * comboMultiplier);
      
      setPizzaScore(prev => prev + points);
      setPizzasCollected(prev => prev + 1);
      
      // Calculate XP
      const baseXP = pizza.isSpecial ? 10 : 2;
      const xpGained = Math.floor(baseXP * comboMultiplier);
      setSessionExperience(prev => prev + xpGained);
      setCurrentGameXP(prev => prev + xpGained);
      
      if (comboMultiplier > 1) {
        setBonusExperience(prev => prev + Math.floor(xpGained * 0.5));
      }
      
      // Show points animation
      setShowPointGain({ value: points, x, y, id: pizza.id });
      setTimeout(() => setShowPointGain(null), 1000);
      
      // Remove pizza
      setPizzas(prev => prev.filter(p => p.id !== id));
      
      // Special effects for special pizzas
      if (pizza.isSpecial) {
        confetti({
          particleCount: 30,
          spread: 50,
          origin: { x: clientX / window.innerWidth, y: clientY / window.innerHeight },
          colors: ['#FFD700', '#FFA500', '#FF6347'],
          ticks: 30,
        });
      }
    }
  }, [pizzas, gameOver, lastPizzaTime, comboMultiplier, hapticFeedback]);

  // End game
  const endGame = useCallback(async () => {
    if (!gameSessionId || endGameCalledRef.current) return;
    
    endGameCalledRef.current = true;
    setGameOver(true);
    setGameStarted(false);

    // Clear all intervals
    if (pizzaGenerationRef.current) clearInterval(pizzaGenerationRef.current);
    if (moveIntervalRef.current) clearInterval(moveIntervalRef.current);
    if (comboTimeoutRef.current) clearTimeout(comboTimeoutRef.current);

    try {
      const response = await api.post('/games/pizza/end', {
        session_id: gameSessionId,
        score: pizzaScore,
        bonus_experience: bonusExperience,
        pizzas_collected: pizzasCollected,
      });

      if (response.data.success) {
        const { tokens_earned, experience_earned, is_new_high_score, new_level } = response.data.data;
        
        setFinalScore(pizzaScore);
        
        // Check and update high score
        if (pizzaScore > highScore) {
          setHighScore(pizzaScore);
          setShowNewHighScore(true);
          localStorage.setItem('pizza_high_score', pizzaScore.toString());
          
          // Celebration confetti
          confetti({
            particleCount: 100,
            spread: 70,
            origin: { y: 0.6 }
          });
        }
        
        toast.success(
          <div>
            <p className="font-bold">Game Complete! 🍕</p>
            <p>Score: {pizzaScore}</p>
            <p>Earned: {tokens_earned} PZPNY + {experience_earned} XP</p>
            {new_level && <p className="text-yellow-400">Level Up! Now level {new_level}!</p>}
          </div>,
          { duration: 5000 }
        );
        
        // Navigate after delay
        setTimeout(() => {
          navigate('/games');
        }, 3000);
      }
    } catch (error) {
      console.error('Error ending game:', error);
      toast.error('Failed to submit score. Please try again.');
    }
  }, [gameSessionId, pizzaScore, bonusExperience, pizzasCollected, highScore, navigate]);

  // Game timer
  useEffect(() => {
    if (gameStarted && !showTutorial && timeLeft > 0) {
      const timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
      return () => clearTimeout(timer);
    } else if (timeLeft === 0 && gameStarted && !gameOver) {
      endGame();
    }
  }, [timeLeft, gameStarted, showTutorial, gameOver, endGame]);

  // Pizza generation interval
  useEffect(() => {
    if (gameStarted && !showTutorial && !gameOver) {
      pizzaGenerationRef.current = setInterval(generatePizza, 800);
      return () => {
        if (pizzaGenerationRef.current) clearInterval(pizzaGenerationRef.current);
      };
    }
  }, [gameStarted, showTutorial, gameOver, generatePizza]);

  // Pizza movement interval
  useEffect(() => {
    if (gameStarted && !showTutorial && !gameOver) {
      moveIntervalRef.current = setInterval(movePizzas, 50);
      return () => {
        if (moveIntervalRef.current) clearInterval(moveIntervalRef.current);
      };
    }
  }, [gameStarted, showTutorial, gameOver, movePizzas]);

  // Load images
  useEffect(() => {
    preloadImages(imageSources)
      .then(() => {
        setImagesLoaded(true);
        setTimeout(() => setShowGameLoading(false), 1000);
      })
      .catch(err => {
        console.error('Failed to load images:', err);
        setShowGameLoading(false);
      });
  }, []);

  // Start game when ready
  useEffect(() => {
    if (imagesLoaded && user?.id && !gameStarted && !gameSessionId && !isStartingGame) {
      startGame();
    }
  }, [imagesLoaded, user, gameStarted, gameSessionId, isStartingGame, startGame]);

  if (showGameLoading) {
    return <GameLoading />;
  }

  if (!imagesLoaded) {
    return <Loading />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-900 via-red-900 to-yellow-900 relative overflow-hidden">
      {/* Animated background */}
      <div className="absolute inset-0">
        <div className="absolute inset-0 bg-black/30" />
        <div className="stars" />
        <div className="twinkling" />
      </div>

      {/* Game UI */}
      <div className="relative z-10 h-screen flex flex-col">
        {/* Header */}
        <div className="bg-black/50 backdrop-blur-md p-4">
          <div className="max-w-md mx-auto">
            <div className="grid grid-cols-3 gap-4">
              {/* Score */}
              <div className="bg-white/10 rounded-lg p-3 backdrop-blur-sm">
                <div className="flex items-center justify-center space-x-2">
                  <FaTrophy className="text-yellow-400" />
                  <div>
                    <p className="text-xs text-gray-300">Score</p>
                    <p className="text-xl font-bold text-white">{pizzaScore}</p>
                  </div>
                </div>
              </div>

              {/* Time */}
              <div className={`bg-white/10 rounded-lg p-3 backdrop-blur-sm ${timeLeft <= 10 ? 'animate-pulse' : ''}`}>
                <div className="flex items-center justify-center space-x-2">
                  <FaClock className={`${timeLeft <= 10 ? 'text-red-400' : 'text-blue-400'}`} />
                  <div>
                    <p className="text-xs text-gray-300">Time</p>
                    <p className="text-xl font-bold text-white">{timeLeft}s</p>
                  </div>
                </div>
              </div>

              {/* Combo */}
              <div className="bg-white/10 rounded-lg p-3 backdrop-blur-sm">
                <div className="flex items-center justify-center space-x-2">
                  <FaFireAlt className={`${comboMultiplier > 1 ? 'text-orange-400 animate-pulse' : 'text-gray-400'}`} />
                  <div>
                    <p className="text-xs text-gray-300">Combo</p>
                    <p className="text-xl font-bold text-white">x{comboMultiplier.toFixed(1)}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Progress bars */}
            <div className="mt-3 space-y-2">
              {/* Pizzas collected */}
              <div className="bg-white/10 rounded-full p-1 backdrop-blur-sm">
                <div className="flex items-center space-x-2 px-2">
                  <span className="text-xs text-gray-300">🍕 {pizzasCollected} collected</span>
                  <div className="flex-1 bg-black/30 rounded-full h-2 overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-green-400 to-green-600 transition-all duration-300"
                      style={{ width: `${Math.min((pizzasCollected / 50) * 100, 100)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Bad pizzas */}
              <div className="bg-white/10 rounded-full p-1 backdrop-blur-sm">
                <div className="flex items-center space-x-2 px-2">
                  <span className="text-xs text-gray-300">❌ {badPizzaCount}/{maxBadPizzas}</span>
                  <div className="flex-1 bg-black/30 rounded-full h-2 overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-red-400 to-red-600 transition-all duration-300"
                      style={{ width: `${(badPizzaCount / maxBadPizzas) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Game Area */}
        <div 
          ref={gameContainerRef}
          className="flex-1 relative overflow-hidden cursor-crosshair"
          style={{ touchAction: 'none' }}
        >
          {/* Pizzas */}
          {pizzas.map(pizza => (
            <Pizza key={pizza.id} pizza={pizza} onClick={handlePizzaClick} />
          ))}

          {/* Point animations */}
          {showPointGain && (
            <div
              className="absolute text-2xl font-bold animate-float-up pointer-events-none"
              style={{
                left: showPointGain.x - 20,
                top: showPointGain.y - 20,
                color: showPointGain.value > 30 ? '#FFD700' : '#4ADE80',
                textShadow: '0 0 10px rgba(0,0,0,0.5)',
              }}
            >
              +{showPointGain.value}
              {showPointGain.value > 30 && ' 🌟'}
            </div>
          )}

          {/* Penalty animation */}
          {showPenalty && (
            <div
              className="absolute text-2xl font-bold animate-shake pointer-events-none"
              style={{
                left: showPenalty.x - 20,
                top: showPenalty.y - 20,
                color: '#EF4444',
                textShadow: '0 0 10px rgba(0,0,0,0.5)',
              }}
            >
              -1 ❌
            </div>
          )}

          {/* Tutorial/Countdown */}
          {showTutorial && (
            <div className="absolute inset-0 bg-black/70 flex items-center justify-center backdrop-blur-sm">
              <div className="text-center text-white">
                {startCountdown > 0 ? (
                  <div className="animate-bounce">
                    <p className="text-6xl font-bold mb-4">{startCountdown}</p>
                    <p className="text-xl">Get Ready!</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <h2 className="text-3xl font-bold">Pizza Collector</h2>
                    <div className="space-y-2 max-w-xs mx-auto">
                      <p className="flex items-center justify-center space-x-2">
                        <span className="text-2xl">🍕</span>
                        <span>Tap good pizzas = +10 points</span>
                      </p>
                      <p className="flex items-center justify-center space-x-2">
                        <span className="text-2xl">⭐</span>
                        <span>Special pizzas = +50 points</span>
                      </p>
                      <p className="flex items-center justify-center space-x-2">
                        <span className="text-2xl">❌</span>
                        <span>Avoid bad pizzas!</span>
                      </p>
                      <p className="flex items-center justify-center space-x-2">
                        <span className="text-2xl">🔥</span>
                        <span>Quick taps = Combo bonus!</span>
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Game Over */}
          {gameOver && (
            <div className="absolute inset-0 bg-black/80 flex items-center justify-center backdrop-blur-sm">
              <div className="bg-gradient-to-br from-orange-600 to-red-600 p-8 rounded-2xl text-white text-center max-w-sm mx-4 shadow-2xl">
                <h2 className="text-3xl font-bold mb-4">Game Over! 🍕</h2>
                
                {showNewHighScore && (
                  <div className="mb-4 animate-bounce">
                    <p className="text-xl text-yellow-300 font-bold">🏆 NEW HIGH SCORE! 🏆</p>
                  </div>
                )}
                
                <div className="space-y-3 mb-6">
                  <div className="bg-black/30 rounded-lg p-3">
                    <p className="text-sm text-gray-300">Final Score</p>
                    <p className="text-3xl font-bold">{finalScore}</p>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-black/30 rounded-lg p-3">
                      <p className="text-sm text-gray-300">Pizzas</p>
                      <p className="text-xl font-semibold">{pizzasCollected} 🍕</p>
                    </div>
                    <div className="bg-black/30 rounded-lg p-3">
                      <p className="text-sm text-gray-300">XP Earned</p>
                      <p className="text-xl font-semibold">{currentGameXP} ✨</p>
                    </div>
                  </div>
                  
                  {highScore > 0 && (
                    <div className="bg-black/30 rounded-lg p-3">
                      <p className="text-sm text-gray-300">High Score</p>
                      <p className="text-xl font-semibold">{highScore} 🏆</p>
                    </div>
                  )}
                </div>
                
                <p className="text-sm text-gray-300 animate-pulse">Returning to games...</p>
              </div>
            </div>
          )}

          {/* Bad pizza warning */}
          {badPizzaCount >= maxBadPizzas - 5 && badPizzaCount < maxBadPizzas && !gameOver && (
            <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 pointer-events-none">
              <div className="bg-red-600/90 text-white px-4 py-2 rounded-lg animate-pulse text-center">
                <p className="text-sm font-bold">⚠️ Warning!</p>
                <p className="text-xs">Only {maxBadPizzas - badPizzaCount} bad pizzas left!</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* CSS for animations */}
      <style jsx>{`
        @keyframes float-up {
          0% {
            opacity: 1;
            transform: translateY(0);
          }
          100% {
            opacity: 0;
            transform: translateY(-50px);
          }
        }

        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          10%, 30%, 50%, 70%, 90% { transform: translateX(-5px); }
          20%, 40%, 60%, 80% { transform: translateX(5px); }
        }

        .animate-float-up {
          animation: float-up 1s ease-out forwards;
        }

        .animate-shake {
          animation: shake 0.5s ease-in-out;
        }

        .stars {
          position: absolute;
          width: 100%;
          height: 100%;
          background: transparent url('data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="100" height="100"%3E%3Ccircle cx="50" cy="50" r="1" fill="white" /%3E%3C/svg%3E') repeat;
          animation: move-stars 100s linear infinite;
        }

        .twinkling {
          position: absolute;
          width: 100%;
          height: 100%;
          background: transparent url('data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="100" height="100"%3E%3Ccircle cx="50" cy="50" r="0.5" fill="white" opacity="0.5" /%3E%3C/svg%3E') repeat;
          animation: move-twink 200s linear infinite;
        }

        @keyframes move-stars {
          from { transform: translateY(0px); }
          to { transform: translateY(-1000px); }
        }

        @keyframes move-twink {
          from { transform: translateX(0px); }
          to { transform: translateX(-1000px); }
        }
      `}</style>
    </div>
  );
};