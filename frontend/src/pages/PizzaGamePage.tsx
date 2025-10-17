// frontend/src/pages/PizzaGamePage.tsx
import React, { useState, useEffect, useCallback, useRef, memo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useThrottledNavigate } from '../components/ThrottledNavigate';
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

// Custom debounce function - removed to fix collection issues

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
      className={`absolute ${
        pizza.isCrumb ? 'crumbs' : ''
      } ${pizza.isSpecial ? 'special-pizza animate-pulse' : ''}`}
      style={{
        top: `${pizza.top}vh`,
        left: `${pizza.left}vw`,
        transition: pizza.isCrumb
          ? 'none'
          : 'top 0.5s linear',
        transform: `rotate(${pizza.rotation}deg) scale(${pizza.scale})`,
        zIndex: pizza.isSpecial ? 30 : pizza.isCrumb ? 10 : 20,
      }}
      onClick={(e) =>
        !pizza.isCrumb && handleClick(e)
      }
      onTouchStart={(e) =>
        !pizza.isCrumb && handleClick(e)
      }
    >
      <img
        src={pizza.src}
        className={`${
          pizza.isSpecial ? 'w-20 h-20' : pizza.isCrumb ? 'w-16 h-16' : 'w-16 h-16'
        } cursor-pointer ${
          pizza.isCrumb ? 'opacity-50' : ''
        } drop-shadow-lg hover:scale-110 transition-transform duration-100`}
        alt="Pizza"
        onError={handleError}
        style={{
          filter: pizza.isSpecial ? 'drop-shadow(0 0 10px rgba(255, 215, 0, 0.7))' : 'none'
        }}
      />
      {pizza.isSpecial && (
        <div className="absolute -top-3 -right-3 bg-yellow-500 text-xs text-black font-bold rounded-full w-6 h-6 flex items-center justify-center animate-bounce">
          +?
        </div>
      )}
    </div>
  );
});

Pizza.displayName = 'Pizza';

const SparkleEffect: React.FC = () => {
  useEffect(() => {
    const createSparkle = () => {
      const sparkle = document.createElement('div');
      sparkle.className = 'sparkle';
      sparkle.style.left = `${Math.random() * 100}vw`;
      sparkle.style.top = `${Math.random() * 100}vh`;
      document.querySelector('.game-container')?.appendChild(sparkle);
      setTimeout(() => sparkle.remove(), 2000);
    };

    const intervalId = setInterval(createSparkle, 500);
    return () => clearInterval(intervalId);
  }, []);

  return null;
};

export const PizzaGamePage: React.FC = () => {
  const { user } = useAuth();
  const { hapticFeedback } = useTelegramWebApp();
  const navigate = useNavigate();
  const throttledNavigate = useThrottledNavigate();
  const [imagesLoaded, setImagesLoaded] = useState(false);
  const [showGameLoading, setShowGameLoading] = useState(true);
  const [pizzaScore, setPizzaScore] = useState(0);
  const [finalScore, setFinalScore] = useState(0);
  const [sessionExperience, setSessionExperience] = useState(0);
  const [bonusExperience, setBonusExperience] = useState(0);
  const [currentGameXP, setCurrentGameXP] = useState(0);
  const [startGameRetries, setStartGameRetries] = useState(0);
  const [maxRetriesReached, setMaxRetriesReached] = useState(false);
  
  const getGameTime = useCallback(() => {
    const baseTime = 30;
    const levelBonus = Math.min((user?.level || 1) * 2, 30);
    const premiumBonus = user?.is_premium ? 20 : 0;
    return baseTime + levelBonus + premiumBonus;
  }, [user?.level, user?.is_premium]);
  
  const [timeLeft, setTimeLeft] = useState(0);
  const [pizzas, setPizzas] = useState<PizzaType[]>([]);
  const [gameOver, setGameOver] = useState(false);
  const [gameSessionId, setGameSessionId] = useState<string | null>(null);
  const [gameStarted, setGameStarted] = useState(false);
  const [isStartingGame, setIsStartingGame] = useState(false);
  const [badPizzaCount, setBadPizzaCount] = useState(0);
  const [pizzasCollected, setPizzasCollected] = useState(0);
  const [showPenalty, setShowPenalty] = useState<number | null>(null);
  const [showPointGain, setShowPointGain] = useState<{
    value: number;
    x: number;
    y: number;
  } | null>(null);
  const [comboMultiplier, setComboMultiplier] = useState(1);
  const [lastPizzaTime, setLastPizzaTime] = useState(0);
  const [startCountdown, setStartCountdown] = useState(3);
  const [showTutorial, setShowTutorial] = useState(false);

  const maxBadPizzas = user?.is_premium ? 25 : 40;
  const maxPizzasOnScreen = 120;

  const pizzaGenerationRef = useRef<NodeJS.Timeout | null>(null);
  const moveIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const comboTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const endGameCalledRef = useRef(false);
  const gameStateRef = useRef({
    pizzasCollected: 0,
    currentGameXP: 0,
    bonusExperience: 0
  });
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const endGameRef = useRef<() => void>();

  const today = new Date();
  const month = today.getMonth() + 1;
  const day = today.getDate();

  const isChristmasPeriod = month === 12 && day >= 15 && day <= 24;
  const isSilvesterPeriod = (month === 12 && day >= 30) || (month === 1 && day <= 1);

  const startGame = useCallback(async () => {
    if (gameStarted || gameSessionId || isStartingGame || maxRetriesReached) {
      console.log('[PIZZA START] Game already started, starting, or max retries reached');
      return;
    }

    setIsStartingGame(true);
    try {
      console.log('[PIZZA START] Starting new game session (attempt', startGameRetries + 1, ')');
      const response = await api.post('/games/pizza/start');

      if (response.data.success && response.data.data && response.data.data.session_id) {
        const sessionId = response.data.data.session_id.toString();
        console.log('[PIZZA START] Got session ID:', sessionId);
        
        localStorage.setItem('pizza_game_session_id', sessionId);
        setGameSessionId(sessionId);
        
        try {
          const recentSessions = JSON.parse(localStorage.getItem('recent_pizza_sessions') || '[]');
          recentSessions.push({ id: sessionId, timestamp: Date.now() });
          if (recentSessions.length > 5) {
            recentSessions.shift();
          }
          localStorage.setItem('recent_pizza_sessions', JSON.stringify(recentSessions));
        } catch (e) {
          console.warn('[PIZZA START] Failed to store recent session');
        }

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
        setShowTutorial(true);
        endGameCalledRef.current = false;
        setStartGameRetries(0); // Reset retries on success
        
        console.log('[PIZZA START] Game initialized - pizzasCollected reset to 0');
        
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
        console.error('[PIZZA START] Invalid response:', response.data);
        toast.error('Failed to start game. Please try again.');
        setStartGameRetries(prev => prev + 1);
      }
    } catch (error: any) {
      console.error('[PIZZA START] Error:', error);
      const errorMessage = error.response?.data?.message || 'Failed to start game.';
      
      // Check if it's the "already have active session" error
      if (errorMessage.includes('already have an active') && error.response?.data?.data?.session_id) {
        console.log('[PIZZA START] Active session found, closing it...');
        // Try to end the existing session
        try {
          await api.post('/games/pizza/end', {
            session_id: error.response.data.data.session_id,
            score: 0,
            pizzas_collected: 0,
            bonus_experience: 0
          });
          console.log('[PIZZA START] Closed existing session, retrying...');
          // Retry start after closing
          setTimeout(() => startGame(), 1000);
          return;
        } catch (endError) {
          console.error('[PIZZA START] Failed to close existing session:', endError);
        }
      }
      
      toast.error(errorMessage);
      setStartGameRetries(prev => prev + 1);
      
      // If we've tried too many times, stop
      if (startGameRetries >= 3) {
        setMaxRetriesReached(true);
        toast.error('Unable to start game. Please refresh the page and try again.');
      }
    } finally {
      setIsStartingGame(false);
    }
  }, [user, gameStarted, gameSessionId, isStartingGame, getGameTime, startGameRetries, maxRetriesReached]);

  useEffect(() => {
    console.log('[PIZZA GAME] useEffect check:', {
      imagesLoaded,
      userId: user?.id,
      gameStarted,
      gameSessionId,
      isStartingGame,
      gameOver,
      maxRetriesReached
    });
    if (imagesLoaded && user?.id && !gameStarted && !gameSessionId && !isStartingGame && !gameOver && !maxRetriesReached) {
      console.log('[PIZZA GAME] Calling startGame');
      startGame();
    }
  }, [imagesLoaded, user, gameStarted, gameSessionId, isStartingGame, gameOver, startGame, maxRetriesReached]);

  useEffect(() => {
    preloadImages(imageSources)
      .then(() => {
        setImagesLoaded(true);
      })
      .catch(error => {
        console.error('Error preloading images:', error);
        setImagesLoaded(true);
      });
  }, []);

  // Update game state ref when values change
  useEffect(() => {
    gameStateRef.current = {
      pizzasCollected,
      currentGameXP,
      bonusExperience
    };
  }, [pizzasCollected, currentGameXP, bonusExperience]);

  const endGame = useCallback(async () => {
    // Use ref values to get the latest state
    const currentState = gameStateRef.current;
    console.log('🍕 [PIZZA END] endGame called with ref state:', {
      endGameCalledRef: endGameCalledRef.current,
      refState: currentState
    });
    
    if (endGameCalledRef.current) {
      console.log('[PIZZA END] Already ended, skipping');
      return;
    }

    if (currentState.pizzasCollected === 0 && currentState.currentGameXP === 0) {
      console.warn('[PIZZA END] Skipping due to zero values');
      endGameCalledRef.current = true;
      setGameOver(true);
      setGameStarted(false);
      setTimeLeft(0);
      setGameSessionId(null);
      localStorage.removeItem('pizza_game_session_id');
      throttledNavigate('/games');
      return;
    }

    console.log('🍕 [PIZZA END] Starting endGame with ref values:', currentState);
    endGameCalledRef.current = true;
    setGameOver(true);
    setTimeLeft(0);

    try {
      let currentSessionId = gameSessionId;
      if (!currentSessionId) {
        currentSessionId = localStorage.getItem('pizza_game_session_id');
        console.log('[PIZZA END] Using session ID from localStorage:', currentSessionId);
      }

      if (!currentSessionId) {
        const recentSessions = JSON.parse(localStorage.getItem('recent_pizza_sessions') || '[]');
        const lastSession = recentSessions[recentSessions.length - 1];
        if (lastSession && lastSession.id) {
          currentSessionId = lastSession.id.toString();
          console.log('[PIZZA END] Using recent session ID:', currentSessionId);
        }
      }

      if (!currentSessionId) {
        console.warn('[PIZZA END] No session ID, creating new session');
        const fallbackResponse = await api.post('/games/pizza/start');
        if (fallbackResponse.data.success && fallbackResponse.data.data.session_id) {
          currentSessionId = fallbackResponse.data.data.session_id.toString();
        } else {
          throw new Error('Could not create fallback session');
        }
      }

      const totalGameXP = currentState.currentGameXP + currentState.bonusExperience;
      const gameEndData = {
        session_id: currentSessionId,
        score: totalGameXP,
        bonus_experience: currentState.bonusExperience,
        pizzas_collected: currentState.pizzasCollected
      };

      console.log('[PIZZA END] Sending to API:', gameEndData);

      const response = await api.post('/games/pizza/end', gameEndData);
      console.log('[PIZZA END] Response:', response.data);

      if (response.data.success && response.data.data) {
        const { tokens_earned, experience_earned } = response.data.data;
        setFinalScore(tokens_earned);
        setSessionExperience(experience_earned);
        toast.success(`Earned ${tokens_earned} tokens and ${experience_earned} XP!`);
        hapticFeedback.notification('success');
      } else {
        throw new Error('Invalid response from server');
      }

      setGameSessionId(null);
      setGameStarted(false);
      localStorage.removeItem('pizza_game_session_id');
    } catch (error) {
      console.error('[PIZZA END] Error:', error);
      toast.error('Failed to save game results.');
      setFinalScore(currentState.pizzasCollected * 10);
      setSessionExperience(currentState.currentGameXP + currentState.bonusExperience);
    } finally {
      setTimeout(() => throttledNavigate('/games'), 3000);
    }
  }, [gameSessionId, navigate, hapticFeedback]);

  // Update endGameRef when endGame changes
  useEffect(() => {
    endGameRef.current = endGame;
  }, [endGame]);

  // Periodic state logging during game
  useEffect(() => {
    if (gameStarted && !gameOver && !showTutorial) {
      const stateLogInterval = setInterval(() => {
        console.log('🍕 [PERIODIC STATE] Game state:', {
          timeLeft,
          pizzasCollected,
          currentGameXP,
          bonusExperience,
          gameSessionId,
          gameStarted,
          gameOver
        });
      }, 5000); // Log every 5 seconds

      return () => clearInterval(stateLogInterval);
    }
  }, [gameStarted, gameOver, showTutorial, timeLeft, pizzasCollected, currentGameXP, bonusExperience, gameSessionId]);

  // Timer effect - starts when tutorial ends
  useEffect(() => {
    console.log('[TIMER DEBUG] Timer useEffect:', {
      gameStarted,
      gameOver,
      showTutorial
    });
    
    if (gameStarted && !gameOver && !showTutorial) {
      console.log('[TIMER DEBUG] Starting game timer');
      
      // Clear any existing timer
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      
      const intervalId = setInterval(() => {
        setTimeLeft(prevTime => {
          console.log('[TIMER DEBUG] Timer tick:', prevTime, '->', prevTime - 1);
          if (prevTime <= 1) {
            console.log('[TIMER DEBUG] Time up! Ending game');
            
            // Clear all intervals immediately
            if (pizzaGenerationRef.current) {
              clearInterval(pizzaGenerationRef.current);
              pizzaGenerationRef.current = null;
            }
            if (moveIntervalRef.current) {
              clearInterval(moveIntervalRef.current);
              moveIntervalRef.current = null;
            }
            if (comboTimeoutRef.current) {
              clearTimeout(comboTimeoutRef.current);
              comboTimeoutRef.current = null;
            }
            
            // End game
            setGameOver(true);
            setPizzas([]);
            
            // Call endGame after a short delay to ensure state is updated
            setTimeout(() => {
              console.log('[TIMER DEBUG] Calling endGame');
              if (endGameRef.current) {
                endGameRef.current();
              }
            }, 100);
            
            return 0;
          }
          return prevTime - 1;
        });
      }, 1000);
      
      timerRef.current = intervalId;
      
      return () => {
        console.log('[TIMER DEBUG] Cleaning up timer');
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
      };
    }
  }, [gameStarted, gameOver, showTutorial]);

  useEffect(() => {
    if (gameStarted && !gameOver && !pizzaGenerationRef.current && !showTutorial) {
      pizzaGenerationRef.current = setInterval(() => {
        setPizzas(prevPizzas => {
          if (prevPizzas.length >= maxPizzasOnScreen) {
            return prevPizzas;
          }

          let pizzaTypes = [pizza1, pizza2, pizza3, pizza4];
          if (pizzaScore > 25 && badPizzaCount < maxBadPizzas) {
            pizzaTypes.push(badPizza);
          }

          if (isChristmasPeriod || isSilvesterPeriod) {
            const isChristmas = isChristmasPeriod;
            const specialPizza = isChristmas ? pizza1christmass : pizza1silvester;

            if (Math.random() < 0.1) {
              pizzaTypes.push(specialPizza);
            }
          }

          const newPizzas = Array.from({ length: 3 }, () => {
            const randomPizza = pizzaTypes[Math.floor(Math.random() * pizzaTypes.length)];
            const id = Math.random().toString(36).substr(2, 9);
            const leftPosition = Math.random() * 90;
            const topPosition = Math.random() * -20 - 10;
            const rotation = Math.random() * 360;
            const scale = randomPizza === badPizza ? 0.9 : 
                          (randomPizza === pizza1christmass || randomPizza === pizza1silvester) ? 1.2 : 
                          (0.9 + Math.random() * 0.4);

            let isCrumb = false;
            if (randomPizza === badPizza) {
              setBadPizzaCount(prevCount => prevCount + 1);
            }

            return {
              id,
              src: randomPizza,
              top: topPosition,
              left: leftPosition,
              speed: Math.random() * 2 + 1,
              isCrumb,
              isSpecial: randomPizza === pizza1christmass || randomPizza === pizza1silvester,
              rotation,
              scale
            };
          });

          return [...prevPizzas, ...newPizzas];
        });
      }, 200);
    }

    return () => {
      if (pizzaGenerationRef.current) {
        clearInterval(pizzaGenerationRef.current);
        pizzaGenerationRef.current = null;
      }
    };
  }, [gameStarted, gameOver, pizzaScore, badPizzaCount, maxBadPizzas, isChristmasPeriod, isSilvesterPeriod, showTutorial]);

  useEffect(() => {
    if (gameStarted && !gameOver && !moveIntervalRef.current && !showTutorial) {
      moveIntervalRef.current = setInterval(() => {
        setPizzas(prevPizzas =>
          prevPizzas
            .map(pizza => ({
              ...pizza,
              top: pizza.top + pizza.speed,
            }))
            .filter(pizza => pizza.top < 110)
        );
      }, 50);
    }

    return () => {
      if (moveIntervalRef.current) {
        clearInterval(moveIntervalRef.current);
        moveIntervalRef.current = null;
      }
    };
  }, [gameStarted, gameOver, showTutorial]);

  useEffect(() => {
    if (gameOver) {
      if (pizzaGenerationRef.current) {
        clearInterval(pizzaGenerationRef.current);
        pizzaGenerationRef.current = null;
      }
      if (moveIntervalRef.current) {
        clearInterval(moveIntervalRef.current);
        moveIntervalRef.current = null;
      }
      if (comboTimeoutRef.current) {
        clearTimeout(comboTimeoutRef.current);
        comboTimeoutRef.current = null;
      }
      setPizzas([]);
    }
  }, [gameOver]);

  const handlePizzaClick = useCallback(
    (id: string, src: string, event: React.MouseEvent | React.TouchEvent) => {
      if (gameOver) return;

      const element = event.target as HTMLElement;
      const rect = element.getBoundingClientRect();

      const viewportHeight = window.innerHeight;
      const viewportWidth = window.innerWidth;
      const topVH = (rect.top / viewportHeight) * 100;
      const leftVW = (rect.left / viewportWidth) * 100;

      setPizzas(prevPizzas => prevPizzas.filter(pizza => pizza.id !== id));

      const now = Date.now();
      const timeSinceLastPizza = now - lastPizzaTime;
      setLastPizzaTime(now);

      if (timeSinceLastPizza < 800 && src !== badPizza) {
        setComboMultiplier(prev => {
          const newMultiplier = Math.min(prev + 0.3, 6);
          return newMultiplier;
        });
      }

      if (comboTimeoutRef.current) {
        clearTimeout(comboTimeoutRef.current);
      }

      comboTimeoutRef.current = setTimeout(() => {
        setComboMultiplier(1);
      }, 2000);

      let tokenChange = 0;
      if (src === badPizza) {
        tokenChange = -25;
        setShowPenalty(-25);
        setComboMultiplier(1);
        hapticFeedback.notification('error');
        setTimeout(() => setShowPenalty(null), 1500);
      } else {
        if (src === pizza1christmass || src === pizza1silvester) {
          const minTokens = 5;
          const maxTokens = user?.is_premium ? 25 : 15;
          tokenChange = Math.floor(Math.random() * (maxTokens - minTokens + 1)) + minTokens;
          hapticFeedback.impact('heavy');
        } else {
          const levelBonus = Math.min(Math.floor((user?.level || 1) / 5), 2);
          tokenChange = 2 + levelBonus;
          hapticFeedback.impact('light');
        }

        let baseXpForPizza = 2;
        if (src === pizza1christmass || src === pizza1silvester) {
          baseXpForPizza = user?.is_premium ? 8 : 5;
        } else {
          const levelBonus = Math.min(Math.floor((user?.level || 1) / 5), 2);
          baseXpForPizza = 2 + levelBonus;
        }

        const finalXP = Math.floor(baseXpForPizza * comboMultiplier);
        
        // Update refs immediately for endGame to use
        setCurrentGameXP(prev => {
          const newXP = prev + finalXP;
          gameStateRef.current.currentGameXP = newXP;
          console.log('[PIZZA CLICK] Updated XP:', newXP);
          return newXP;
        });

        if (comboMultiplier > 1) {
          const comboXpBonus = Math.floor((comboMultiplier - 1) * 3);
          setBonusExperience(prev => {
            const newBonus = prev + comboXpBonus;
            gameStateRef.current.bonusExperience = newBonus;
            console.log('[PIZZA CLICK] Updated bonus XP:', newBonus);
            return newBonus;
          });
        }

        tokenChange = Math.floor(tokenChange * comboMultiplier);

        setShowPointGain({ value: tokenChange, x: rect.left, y: rect.top });
        setTimeout(() => setShowPointGain(null), 1000);
      }

      setPizzaScore(prevScore =>
        src === badPizza ? Math.max(0, prevScore - 25) : prevScore + tokenChange
      );

      if (src !== badPizza) {
        setPizzasCollected(prev => {
          const newCount = prev + 1;
          gameStateRef.current.pizzasCollected = newCount;
          console.log('🍕 [PIZZA CLICK] Collected pizza! Count:', newCount);
          console.log('🍕 [STATE DEBUG] Game state after collection:', {
            pizzaCount: newCount,
            gameSessionId,
            timeLeft,
            gameStarted,
            gameOver
          });
          return newCount;
        });
      }

      const numCrumbs = src === badPizza ? 8 : 4;
      const newCrumbs = Array.from({ length: numCrumbs }, () => {
        const crumbId = `crumb-${Math.random()}`;
        const crumbOffsetTop = (Math.random() * 10) - 5;
        const crumbOffsetLeft = (Math.random() * 10) - 5;
        
        return {
          id: crumbId,
          src: pizzaCrumbsLight,
          top: topVH + crumbOffsetTop,
          left: leftVW + crumbOffsetLeft,
          speed: 0,
          isCrumb: true,
          isSpecial: false,
          rotation: Math.random() * 360,
          scale: 0.5 + Math.random() * 0.5
        };
      });
      
      setPizzas(prevPizzas => [...prevPizzas, ...newCrumbs]);

      setTimeout(() => {
        setPizzas(prevPizzas =>
          prevPizzas.filter(pizza => !newCrumbs.some(crumb => crumb.id === pizza.id))
        );
      }, 500);
    },
    [user?.is_premium, user?.level, lastPizzaTime, comboMultiplier, gameOver, gameSessionId, timeLeft, gameStarted]
  );

  const formatTime = (time: number): string => {
    const minutes = Math.floor(time / 60);
    const seconds = time % 60;
    return `${minutes}:${seconds < 10 ? `0${seconds}` : seconds}`;
  };

  const getTrophy = (): string | null => {
    if (pizzaScore >= 250) return goldTrophy;
    if (pizzaScore >= 150) return silverTrophy;
    if (pizzaScore >= 70) return bronzeTrophy;
    return null;
  };

  useEffect(() => {
    if (window.Telegram?.WebApp) {
      try {
        if (!window.Telegram.WebApp.isExpanded) {
          window.Telegram.WebApp.expand();
        }
        if ((window.Telegram.WebApp as any).enableFullscreen) {
          (window.Telegram.WebApp as any).enableFullscreen();
        }
      } catch (error) {
        console.log('Could not enable fullscreen mode:', error);
      }
    }

    const hideNav = () => {
      const navElement = document.querySelector('nav');
      if (navElement) {
        (navElement as any)._originalPosition = navElement.style.position;
        (navElement as any)._originalBottom = navElement.style.bottom;
        (navElement as any)._originalDisplay = navElement.style.display;
        
        navElement.style.position = 'fixed';
        navElement.style.bottom = '-200px';
        navElement.style.display = 'none';
        navElement.style.zIndex = '-10';
        
        const style = document.createElement('style');
        style.id = 'hide-nav-style';
        style.innerHTML = `
          nav { 
            opacity: 0 !important;
            pointer-events: none !important;
            position: fixed !important; 
            bottom: -200px !important;
            z-index: -10 !important;
          }
        `;
        document.head.appendChild(style);
      }
    };
    
    hideNav();
    
    return () => {
      const navElement = document.querySelector('nav');
      if (navElement) {
        if ((navElement as any)._originalPosition !== undefined) {
          navElement.style.position = (navElement as any)._originalPosition;
        }
        if ((navElement as any)._originalBottom !== undefined) {
          navElement.style.bottom = (navElement as any)._originalBottom;
        }
        if ((navElement as any)._originalDisplay !== undefined) {
          navElement.style.display = (navElement as any)._originalDisplay;
        } else {
          navElement.style.display = 'flex';
        }
        navElement.style.zIndex = '';
        
        const style = document.getElementById('hide-nav-style');
        if (style) {
          style.remove();
        }
      }
    };
  }, []);

  if (showGameLoading) {
    return (
      <GameLoading 
        onComplete={() => setShowGameLoading(false)}
        gameName="Pizza Clicker Game"
      />
    );
  }

  if (!imagesLoaded) {
    return (
      <div className="fixed inset-0 z-[9999] bg-gradient-to-br from-pink-900 via-purple-900 to-indigo-900 flex items-center justify-center">
        <div className="text-center">
          <Loading />
          <div className="text-white mt-4 text-sm">
            Loading game assets...
          </div>
        </div>
      </div>
    );
  }

  // If max retries reached, show manual start button
  if (maxRetriesReached && !gameStarted) {
    return (
      <div className="fixed inset-0 z-[9999] bg-gradient-to-br from-gray-900 via-purple-900 to-indigo-900 flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <div className="text-6xl mb-4">🍕</div>
          <h2 className="text-2xl font-bold text-white mb-4">Unable to start game automatically</h2>
          <p className="text-gray-300 mb-6">
            There might be an active game session. Please try starting the game manually.
          </p>
          <button
            onClick={() => {
              setMaxRetriesReached(false);
              setStartGameRetries(0);
              startGame();
            }}
            className="px-6 py-3 bg-gradient-to-r from-orange-500 to-red-500 text-white font-bold rounded-xl shadow-lg hover:shadow-orange-500/30 transition-all duration-300 hover:scale-105"
          >
            Start Game
          </button>
          <button
            onClick={() => navigate('/games')}
            className="block w-full mt-4 px-6 py-3 bg-gray-800 text-white font-bold rounded-xl shadow-lg hover:shadow-gray-700/30 transition-all duration-300"
          >
            Back to Games
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="pizza-game-container fixed inset-0 z-[9999] bg-gradient-to-br from-gray-900 via-purple-900 to-indigo-900 overflow-hidden"
         style={{
           paddingTop: 'var(--tg-safe-area-inset-top, 0px)',
           paddingBottom: 'var(--tg-safe-area-inset-bottom, 0px)',
           paddingLeft: 'var(--tg-safe-area-inset-left, 0px)',
           paddingRight: 'var(--tg-safe-area-inset-right, 0px)',
           width: '100vw',
           height: '100vh',
           position: 'fixed',
           top: 0,
           left: 0,
           transform: 'scale(1)',
           transformOrigin: 'top left'
         }}>
      <SparkleEffect />
      <div className="absolute inset-0 bg-black/40"></div>
      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent"></div>
      <div className="absolute inset-0 opacity-10">
        <div className="absolute top-10 left-10 text-6xl">🍕</div>
        <div className="absolute top-32 right-16 text-4xl transform rotate-12">🍕</div>
        <div className="absolute bottom-20 left-20 text-5xl transform -rotate-12">🍕</div>
        <div className="absolute bottom-40 right-10 text-3xl">🍕</div>
        <div className="absolute top-1/2 left-1/3 text-7xl transform rotate-45">🍕</div>
      </div>
      
      <div className="relative z-[9999] h-full w-full" style={{ touchAction: 'none' }}>
        <div className="fixed left-4 right-4 z-[9999]"
             style={{ top: `calc(1rem + var(--tg-safe-area-inset-top, 0px))` }}>
          <div className="flex justify-between items-center gap-2 mb-3">
            <div
              className={`px-3 py-2 rounded-xl bg-black/80 backdrop-blur-md flex-1 ${
                timeLeft <= 10 && !gameOver ? 'border-2 border-red-500 animate-pulse' : 'border border-white/30'
              }`}
            >
              <div className="text-center">
                <div className="text-xs text-gray-300">TIME</div>
                <div className={`text-lg font-bold ${
                  timeLeft <= 10 && !gameOver ? 'text-red-400' : 'text-white'
                }`}>
                  ⏱️ {formatTime(timeLeft)}
                </div>
              </div>
            </div>
            
            <div className="px-3 py-2 rounded-xl bg-black/80 backdrop-blur-md border border-cyan-500/30 flex-1">
              <div className="text-center">
                <div className="text-xs text-gray-300">XP EARNED</div>
                <div className="text-lg font-bold text-cyan-400">
                  ⭐ {currentGameXP + bonusExperience}
                </div>
              </div>
            </div>
            
            <div className="px-3 py-2 rounded-xl bg-black/80 backdrop-blur-md border border-orange-500/30 flex-1">
              <div className="text-center">
                <div className="text-xs text-gray-300">COLLECTED</div>
                <div className="text-lg font-bold text-orange-400">
                  🍕 {pizzasCollected}
                </div>
              </div>
            </div>
          </div>
        </div>
        
        {comboMultiplier > 1 && (
          <div className="fixed top-32 left-1/2 transform -translate-x-1/2 z-[9999]">
            <div className={`px-4 py-2 rounded-xl ${
              comboMultiplier >= 5 ? 'bg-gradient-to-r from-purple-600/90 to-pink-600/90 animate-pulse' : 
              comboMultiplier >= 4 ? 'bg-gradient-to-r from-indigo-600/80 to-purple-600/80' : 
              comboMultiplier >= 3 ? 'bg-gradient-to-r from-blue-600/80 to-cyan-600/80' : 
              comboMultiplier >= 2 ? 'bg-gradient-to-r from-green-600/80 to-emerald-600/80' : 
              'bg-gradient-to-r from-yellow-600/80 to-orange-600/80'
            } backdrop-blur-md border-2 border-white/40 ${comboMultiplier >= 4 ? 'animate-bounce' : 'animate-pulse'} shadow-lg`}>
              <div className="text-center">
                <div className="text-xs text-white/80">
                  {comboMultiplier >= 5 ? 'MEGA COMBO!' : comboMultiplier >= 3 ? 'SUPER COMBO!' : 'COMBO'}
                </div>
                <div className="text-xl font-bold text-white">
                  {comboMultiplier >= 5 ? '🔥' : '⚡'} x{comboMultiplier.toFixed(1)}
                </div>
                {comboMultiplier >= 3 && (
                  <div className="text-xs text-white/70">+{Math.floor((comboMultiplier - 1) * 5)} XP</div>
                )}
              </div>
            </div>
          </div>
        )}

        {showPenalty && (
          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-red-500 text-6xl font-bold animate-bounce z-[9999]">
            {showPenalty}
          </div>
        )}

        {showPointGain && (
          <div
            className={`absolute text-3xl font-bold animate-fadeInUp z-[9999] drop-shadow-lg ${
              showPointGain.value > 5 ? 'text-yellow-300' : 'text-green-300'
            }`}
            style={{
              left: `${showPointGain.x}px`,
              top: `${showPointGain.y}px`,
            }}
          >
            <div className="bg-black/60 px-2 py-1 rounded-lg border border-white/30">
              +{showPointGain.value} 🪙
              {showPointGain.value > 3 &&
                (isChristmasPeriod ? '🎄' : isSilvesterPeriod ? '🎆' : '⭐')}
            </div>
          </div>
        )}

        <div className="relative h-full w-full">
          {showTutorial ? (
            <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center z-[9999]"
                 style={{
                   paddingTop: 'var(--tg-safe-area-inset-top, 0px)',
                   paddingBottom: 'var(--tg-safe-area-inset-bottom, 0px)',
                   paddingLeft: 'var(--tg-safe-area-inset-left, 0px)',
                   paddingRight: 'var(--tg-safe-area-inset-right, 0px)'
                 }}>
              <div className="bg-gradient-to-br from-orange-800 to-red-800 p-8 rounded-2xl text-center max-w-sm mx-4 border-4 border-yellow-400">
                <h1 className="text-white text-3xl font-bold mb-4">🍕 Pizza Collector 🍕</h1>
                {startCountdown > 0 ? (
                  <>
                    <p className="text-white text-lg mb-4">Get Ready!</p>
                    <div className="text-yellow-400 text-9xl font-bold animate-bounce mb-4">
                      {startCountdown}
                    </div>
                    <p className="text-white/80 text-sm">Game starting in {startCountdown}...</p>
                  </>
                ) : (
                  <>
                    <p className="text-white mb-6">Tap the pizzas to collect them, but avoid the burnt ones!</p>
                    <div className="text-green-400 text-6xl font-bold animate-pulse mb-4">
                      GO! 🚀
                    </div>
                  </>
                )}
                <div className="mt-6 flex items-center justify-center space-x-4">
                  <div className="flex flex-col items-center">
                    <img src={pizza1} alt="Good Pizza" className="w-16 h-16 mb-2" />
                    <span className="text-green-400">✓ Good</span>
                  </div>
                  <div className="flex flex-col items-center">
                    <img src={badPizza} alt="Bad Pizza" className="w-16 h-16 mb-2" />
                    <span className="text-red-400">✗ Avoid</span>
                  </div>
                  <div className="flex flex-col items-center">
                    <img src={pizza1christmass} alt="Special Pizza" className="w-16 h-16 mb-2" />
                    <span className="text-yellow-400">★ Bonus</span>
                  </div>
                </div>
              </div>
            </div>
          ) : gameOver ? (
            <div className="absolute inset-0 bg-black/80 flex items-center justify-center z-[9999]"
                 style={{
                   paddingTop: 'var(--tg-safe-area-inset-top, 0px)',
                   paddingBottom: 'var(--tg-safe-area-inset-bottom, 0px)',
                   paddingLeft: 'var(--tg-safe-area-inset-left, 0px)',
                   paddingRight: 'var(--tg-safe-area-inset-right, 0px)'
                 }}>
              <div className="bg-gradient-to-br from-purple-800 to-indigo-800 p-8 rounded-2xl text-center mx-4 max-w-sm">
                <h1 className="text-white text-4xl font-bold mb-4">Game Over!</h1>
                {getTrophy() && (
                  <img
                    src={getTrophy()!}
                    alt="Trophy"
                    className="w-32 h-32 mx-auto mb-4"
                  />
                )}
                <p className="text-white text-xl mb-2">
                  You collected{' '}
                  <span className="text-yellow-400 text-3xl font-bold">{pizzasCollected}</span> pizzas!
                </p>
                <p className="text-cyan-400 text-xl mb-2">
                  Earned{' '}
                  <span className="text-cyan-300 text-3xl font-bold">{sessionExperience || currentGameXP}</span> XP!
                </p>
                {bonusExperience > 0 && (
                  <p className="text-purple-400 text-lg mb-2">
                    +{bonusExperience} Combo Bonus XP!
                  </p>
                )}
                <p className="text-green-400 text-lg mb-4">
                  Bonus: +{finalScore || 0} PZPNY tokens
                </p>
                {user?.is_premium && (
                  <p className="text-green-400">(3x level rewards for Premium)</p>
                )}
                <div className="text-center mb-4">
                  <p className="text-blue-400 text-sm">Level {user?.level || 1}</p>
                  <p className="text-yellow-400 text-sm">Score: {pizzasCollected * 10} points</p>
                  <p className="text-gray-400 text-xs">Total XP: {(sessionExperience || currentGameXP) + bonusExperience}</p>
                </div>
                <button
                  onClick={() => navigate('/games')}
                  className="bg-gradient-to-r from-cyan-600 to-purple-600 hover:from-cyan-500 hover:to-purple-500 text-white font-bold py-3 px-6 rounded-xl transition-all duration-300 mt-4"
                >
                  Back to Games
                </button>
              </div>
            </div>
          ) : (
            pizzas.map((pizza) => (
              <Pizza
                key={pizza.id}
                pizza={pizza}
                onClick={handlePizzaClick}
              />
            ))
          )}
        </div>
      </div>

      <style>{`
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(-20px);
          }
        }
        
        .animate-fadeInUp {
          animation: fadeInUp 1s ease-out forwards;
        }
        
        .sparkle {
          position: absolute;
          width: 4px;
          height: 4px;
          background: white;
          border-radius: 50%;
          animation: sparkle 3s ease-in-out;
          z-index: 5;
        }
        
        :root {
          --tg-safe-area-inset-top: env(safe-area-inset-top, 0px);
          --tg-safe-area-inset-bottom: env(safe-area-inset-bottom, 0px);
          --tg-safe-area-inset-left: env(safe-area-inset-left, 0px);
          --tg-safe-area-inset-right: env(safe-area-inset-right, 0px);
        }
        
        .game-container {
          height: 100vh;
          height: 100dvh;
          width: 100vw;
          touch-action: manipulation;
          user-select: none;
        }
        
        @keyframes sparkle {
          0% {
            opacity: 0;
            transform: scale(0);
          }
          50% {
            opacity: 1;
            transform: scale(1);
          }
          100% {
            opacity: 0;
            transform: scale(0);
          }
        }
        
        .special-pizza {
          filter: drop-shadow(0 0 10px rgba(255, 215, 0, 0.7));
        }
      `}</style>
    </div>
  );
};