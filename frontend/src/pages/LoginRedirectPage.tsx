import React, { useEffect } from 'react';
import { FaTelegram, FaExternalLinkAlt } from 'react-icons/fa';

export const LoginRedirectPage: React.FC = () => {
  useEffect(() => {
    // Automaticky přesměruj po 3 sekundách
    const timer = setTimeout(() => {
      window.location.href = 'https://t.me/pizzapenybot';
    }, 3000);

    return () => clearTimeout(timer);
  }, []);

  const handleRedirect = () => {
    window.location.href = 'https://t.me/pizzapenybot';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-500 via-red-500 to-yellow-500 flex items-center justify-center p-4">
      {/* Animated background */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute inset-0 bg-black/20" />
        {/* Floating pizza emojis */}
        <div className="absolute top-10 left-10 text-6xl animate-bounce" style={{ animationDelay: '0s' }}>🍕</div>
        <div className="absolute top-20 right-20 text-4xl animate-bounce" style={{ animationDelay: '0.5s' }}>🍕</div>
        <div className="absolute bottom-20 left-20 text-5xl animate-bounce" style={{ animationDelay: '1s' }}>🍕</div>
        <div className="absolute bottom-40 right-10 text-3xl animate-bounce" style={{ animationDelay: '1.5s' }}>🍕</div>
        <div className="absolute top-1/2 left-1/3 text-7xl animate-bounce" style={{ animationDelay: '2s' }}>🍕</div>
      </div>

      <div className="relative z-10 max-w-md w-full">
        <div className="bg-white/10 backdrop-blur-lg rounded-3xl p-8 shadow-2xl border border-white/20 text-center">
          {/* Logo */}
          <div className="mb-6">
            <h1 className="text-4xl font-bold text-white mb-2">
              🍕 PizzaPenny
            </h1>
            <p className="text-white/80 text-lg">
              Earn $PZPNY Tokens
            </p>
          </div>

          {/* Message */}
          <div className="mb-8">
            <div className="bg-blue-500/20 border border-blue-500/50 rounded-xl p-4 mb-4">
              <p className="text-white font-semibold text-lg mb-2">
                🚀 Access via Telegram Only!
              </p>
              <p className="text-white/90 text-sm">
                PizzaPenny is a Telegram Mini App. Please use our official bot to access the application.
              </p>
            </div>
          </div>

          {/* Telegram Button */}
          <button
            onClick={handleRedirect}
            className="w-full bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white font-bold py-4 px-6 rounded-xl transition-all duration-300 flex items-center justify-center space-x-3 mb-4 transform hover:scale-105"
          >
            <FaTelegram className="text-2xl" />
            <span className="text-lg">Open in Telegram</span>
            <FaExternalLinkAlt className="text-sm" />
          </button>

          {/* Auto redirect notice */}
          <div className="text-white/70 text-sm">
            <p className="mb-1">🔄 Redirecting automatically in 3 seconds...</p>
            <p className="text-xs">Click above to open immediately</p>
          </div>

          {/* Features */}
          <div className="mt-8 text-left">
            <h3 className="text-white font-semibold mb-3 text-center">
              What you can do:
            </h3>
            <div className="space-y-2 text-sm text-white/80">
              <div className="flex items-center space-x-2">
                <span>🎮</span>
                <span>Play Pizza Collector game</span>
              </div>
              <div className="flex items-center space-x-2">
                <span>🌾</span>
                <span>Farm PZPNY tokens</span>
              </div>
              <div className="flex items-center space-x-2">
                <span>🤝</span>
                <span>Invite friends & earn rewards</span>
              </div>
              <div className="flex items-center space-x-2">
                <span>💎</span>
                <span>Stake tokens for rewards</span>
              </div>
              <div className="flex items-center space-x-2">
                <span>🏆</span>
                <span>Complete tasks & achievements</span>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="mt-8 pt-4 border-t border-white/20">
            <p className="text-white/60 text-xs">
              Official PizzaPenny Telegram Mini App
            </p>
          </div>
        </div>

        {/* Decorative elements */}
        <div className="absolute -top-10 -left-10 w-32 h-32 bg-white/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-white/10 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
      </div>
    </div>
  );
};