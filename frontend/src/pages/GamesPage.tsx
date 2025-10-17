// /src/pages/GamesPage.tsx
import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../utils/api';
import { Gamepad2, Clock, Ticket, Info, Star, PlusCircle, Crown, ArrowRight } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import Loading from '../components/Loading';
import { useTelegramWebApp } from '../hooks/useTelegramWebApp';
import { PremiumModalStars } from '../components/PremiumModalStars';
import TicketPurchaseModal from '../components/modals/TicketPurchaseModal';

interface Game {
  id: number;
  name: string;
  description: string;
  icon: string;
  tickets_cost: number;
  token_cost: number;
  is_premium_only: boolean;
  can_play: boolean;
  requires_premium: boolean;
  tickets_needed: number;
  tickets_available: number;
}

export const GamesPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [ticketInfo, setTicketInfo] = useState<{
    tickets: number;
    max_tickets: number;
    time_until_refresh: number;
    can_refresh: boolean;
  } | null>(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [showPremiumModal, setShowPremiumModal] = useState(false);
  const [showTicketModal, setShowTicketModal] = useState(false);
  const { hapticFeedback } = useTelegramWebApp();

  const fetchGames = async () => {
    try {
      setLoading(true);
      const response = await api.get('/games');
      
      if (response.data.success) {
        setGames(response.data.data);
        setError(null);
      } else {
        setError(response.data.message || 'Failed to load games');
      }
    } catch (err) {
      console.error('Error fetching games:', err);
      setError('Could not connect to server. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  const fetchTickets = useCallback(async () => {
    try {
      const response = await api.get('/games/tickets');
      
      if (response.data.success) {
        setTicketInfo(response.data.data);
        setTimeLeft(response.data.data.time_until_refresh);
      }
    } catch (err) {
      console.error('Error fetching tickets:', err);
    }
  }, []);

  useEffect(() => {
    fetchGames();
    fetchTickets();
    
    // Refresh ticket info every 30 seconds
    const intervalId = setInterval(() => {
      fetchTickets();
    }, 30000);
    
    return () => clearInterval(intervalId);
  }, [fetchTickets]);

  useEffect(() => {
    if (timeLeft > 0) {
      const timer = setTimeout(() => {
        setTimeLeft(timeLeft - 1);
      }, 1000);
      return () => clearTimeout(timer);
    } else if (timeLeft === 0) {
      // When timer reaches 0, refresh ticket info
      fetchTickets();
    }
  }, [timeLeft, fetchTickets]);

  const handlePlayGame = (game: Game) => {
    hapticFeedback.impact('light');
    if (!game.can_play) {
      if (game.requires_premium) {
        // Show premium modal
        setShowPremiumModal(true);
      } else {
        // Not enough tickets
        alert(`Need ${game.tickets_needed} tickets to play. You have ${game.tickets_available}`);
      }
      return;
    }

    // Navigate to the specific game
    if (game.name === 'Pizza Collector') {
      navigate('/games/pizza');
    } else if (game.name === 'Pizza Runner') {
      navigate('/games/runner');
    } else if (game.name === 'Token Clicker') {
      navigate('/games/clicker');
    } else if (game.name === 'Farming Simulator') {
      navigate('/games/farming');
    } else if (game.name === 'Mining Simulator') {
      navigate('/games/mining');
    } else {
      // For completely unknown games
      navigate('/games/rocket'); // Default fallback
    }
  };

  const handleRefreshTickets = async () => {
    if (!ticketInfo?.can_refresh) return;
    
    try {
      setRefreshing(true);
      hapticFeedback.impact('medium');
      const response = await api.post('/games/tickets/refresh');
      
      if (response.data.success) {
        fetchTickets();
        fetchGames(); // Refresh games to update availability
        hapticFeedback.notification('success');
      } else {
        hapticFeedback.notification('error');
      }
    } catch (err) {
      console.error('Error refreshing tickets:', err);
      hapticFeedback.notification('error');
    } finally {
      setRefreshing(false);
    }
  };

  const handlePurchaseTickets = async () => {
    hapticFeedback.impact('light');
    setShowTicketModal(true);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' + secs : secs}`;
  };

  const getGameIcon = (iconName: string) => {
    if (iconName.includes('🍕')) return '🍕';
    if (iconName.includes('🎮')) return '🎮';
    if (iconName.includes('🎯')) return '🎯';
    if (iconName.includes('🎲')) return '🎲';
    return iconName || '🎮';
  };

  if (loading) {
    return <Loading />;
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4">
        <div className="text-center">
          <Info className="w-12 h-12 text-red-500 mx-auto mb-2" />
          <h2 className="text-2xl font-bold text-white mb-2">Error</h2>
          <p className="text-gray-300 mb-4">{error}</p>
          <button 
            onClick={fetchGames}
            className="bg-purple-600 hover:bg-purple-700 text-white font-semibold py-2 px-4 rounded-lg"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900/20 to-gray-900 text-white">
      {/* Header */}
      <div className="px-6 pt-8 pb-6 text-center">
        <h1 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent mb-2">
          Game Center
        </h1>
        <p className="text-gray-400 text-sm">miniaplikace</p>
      </div>

      {/* Stats Cards Grid - 3 cards in one row */}
      <div className="mx-6 mb-6">
        <div className="bg-purple-900/30 backdrop-blur-xl rounded-2xl p-6 border border-purple-500/20">
          <div className="grid grid-cols-3 gap-6">
            {/* Available */}
            <div className="text-center">
              <p className="text-cyan-400 text-3xl font-bold mb-1">0</p>
              <p className="text-gray-300 text-sm">Available</p>
            </div>
            
            {/* Tickets */}
            <div className="text-center">
              <p className="text-orange-400 text-3xl font-bold mb-1">{ticketInfo?.tickets || 0}</p>
              <p className="text-gray-300 text-sm">Tickets</p>
            </div>
            
            {/* Premium */}
            <div className="text-center">
              <p className="text-purple-400 text-3xl font-bold mb-1">3</p>
              <p className="text-gray-300 text-sm">Premium</p>
            </div>
          </div>
        </div>
      </div>

      {/* Premium Upgrade Card */}
      {!user?.is_premium && (
        <div className="mx-6 mb-6">
          <div 
            onClick={() => {
              hapticFeedback.impact('light');
              setShowPremiumModal(true);
            }}
            className="bg-gradient-to-r from-yellow-600 to-amber-500 rounded-2xl p-4 cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <div className="bg-yellow-500/30 p-3 rounded-xl mr-4">
                  <Crown className="w-6 h-6 text-yellow-200" />
                </div>
                <div>
                  <h3 className="text-white font-bold text-lg">Upgrade to Premium</h3>
                  <p className="text-yellow-100 text-sm">Unlock exclusive games & bonuses</p>
                </div>
              </div>
              <div className="bg-yellow-500/30 p-2 rounded-lg">
                <ArrowRight className="w-5 h-5 text-yellow-200" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Game Tickets Section */}
      <div className="mx-6 mb-6">
        <div className="bg-gray-800/50 backdrop-blur-xl rounded-2xl p-6 border border-gray-600/30">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center">
              <div className="bg-orange-600/20 p-3 rounded-xl mr-3">
                <Ticket className="w-6 h-6 text-orange-400" />
              </div>
              <div>
                <h3 className="text-white font-bold">Game Tickets</h3>
                <p className="text-gray-400 text-sm">Use to play games</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-orange-400 text-2xl font-bold">{ticketInfo?.tickets || 0}</p>
              <p className="text-gray-400 text-sm">/ {ticketInfo?.max_tickets || 4}</p>
            </div>
          </div>
          
          {/* Next Refresh Timer */}
          <div className="bg-blue-600/10 border border-blue-600/20 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-blue-200 text-sm font-medium">Next refresh in</p>
              <div className="flex items-center gap-2 mt-1">
                <Clock className="w-4 h-4 text-blue-400" />
                <span className="text-blue-400 font-bold">{formatTime(timeLeft)}</span>
              </div>
            </div>
            <button 
              onClick={handleRefreshTickets}
              disabled={!ticketInfo?.can_refresh || refreshing}
              className={`px-4 py-2 rounded-lg font-semibold transition-all ${
                ticketInfo?.can_refresh && !refreshing
                  ? 'bg-blue-600 text-white hover:bg-blue-700 cursor-pointer'
                  : 'bg-gray-600 text-gray-300 cursor-not-allowed'
              }`}
            >
              {refreshing ? (
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Refreshing...</span>
                </div>
              ) : ticketInfo?.can_refresh ? (
                <span>Refresh Now</span>
              ) : (
                <span>Wait...</span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Available Games Section */}
      <div className="mx-6">
        <h2 className="text-xl font-bold text-white mb-4">Available Games (1)</h2>
        
        {/* Pizza Collector - Main Game */}
        <div className="bg-gray-800/60 backdrop-blur-xl rounded-2xl p-6 border border-orange-500/30 mb-4">
          <div className="flex items-center gap-4 mb-4">
            <div className="text-5xl">🍕</div>
            <div className="flex-1">
              <h3 className="text-xl font-bold text-white">Pizza Collector</h3>
              <p className="text-gray-400 text-sm">Collect pizzas and earn tokens!</p>
            </div>
            <div className="bg-orange-600/20 p-3 rounded-xl text-center">
              <Ticket className="w-5 h-5 text-orange-400 mx-auto mb-1" />
              <span className="text-orange-400 font-bold">1</span>
            </div>
          </div>
          
          {/* Need Tickets Bar */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-400 text-sm">Need 1 Tickets</span>
            </div>
            <div className="h-2 bg-gray-700 rounded-full">
              <div 
                className="h-2 bg-orange-400 rounded-full transition-all duration-300" 
                style={{ width: `${Math.min(((ticketInfo?.tickets || 0) / 1) * 100, 100)}%` }}
              ></div>
            </div>
          </div>
          
          <button
            onClick={() => handlePlayGame({ 
              id: 1, 
              name: 'Pizza Collector', 
              description: 'Collect pizzas and earn tokens!',
              icon: '🍕',
              tickets_cost: 1,
              token_cost: 0,
              is_premium_only: false,
              can_play: (ticketInfo?.tickets || 0) >= 1,
              requires_premium: false,
              tickets_needed: 1,
              tickets_available: ticketInfo?.tickets || 0
            } as Game)}
            disabled={(ticketInfo?.tickets || 0) < 1}
            className={`w-full py-4 px-6 rounded-xl font-bold flex items-center justify-center gap-2 transition-all duration-200 ${
              (ticketInfo?.tickets || 0) >= 1
                ? 'bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-700 hover:to-red-700 text-white'
                : 'bg-gray-700 text-gray-400 cursor-not-allowed'
            }`}
          >
            {(ticketInfo?.tickets || 0) >= 1 ? (
              <>
                <Gamepad2 className="w-5 h-5" />
                Play Now
              </>
            ) : (
              <>
                <Ticket className="w-5 h-5" />
                Need 1 Tickets
              </>
            )}
          </button>
        </div>
      </div>
      
      {/* Premium modal */}
      <PremiumModalStars 
        isOpen={showPremiumModal} 
        onClose={() => setShowPremiumModal(false)} 
        onSuccess={() => {
          // Refresh games to update availability after premium purchase
          fetchGames();
        }}
      />
      
      {/* Ticket purchase modal */}
      {showTicketModal && (
        <TicketPurchaseModal 
          onClose={() => {
            setShowTicketModal(false);
            // Refresh tickets and games after purchase
            fetchTickets();
            fetchGames();
          }} 
        />
      )}
    </div>
  );
};