// components/PlatformRestriction.tsx
import React from 'react';
import { usePlatformDetection } from '../hooks/usePlatformDetection';
import { getPlatformDescription } from '../utils/platformDetection';

interface PlatformRestrictionProps {
  children: React.ReactNode;
}

const PlatformRestriction: React.FC<PlatformRestrictionProps> = ({ children }) => {
  const { isAllowed, platform, isDesktop, isMobile, confidence, telegramPlatform } = usePlatformDetection();

  // TEMPORARILY ALLOW ALL DEVICES FOR DEBUGGING
  // if (isAllowed) {
    return <>{children}</>;
  // }

  // Block desktop access with informative message
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-purple-900/20 to-gray-900 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background effects */}
      <div className="absolute top-0 left-0 w-96 h-96 bg-cyan-400/10 rounded-full blur-3xl animate-pulse"></div>
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-purple-400/10 rounded-full blur-3xl animate-pulse delay-1000"></div>
      
      <div className="relative bg-gradient-to-br from-gray-900/90 via-purple-900/30 to-gray-900/90 border border-red-500/30 rounded-3xl p-8 shadow-2xl backdrop-blur-xl text-center max-w-md">
        <div className="absolute inset-0 bg-gradient-to-r from-red-500/5 via-orange-500/5 to-red-500/5 rounded-3xl animate-gradient-shift"></div>
        
        <div className="relative">
          {/* Warning Icon */}
          <div className="w-20 h-20 mx-auto mb-6 bg-red-500/20 rounded-full flex items-center justify-center">
            <svg className="w-10 h-10 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>

          <img 
            src="/logotype.png" 
            alt="PizzaPenny" 
            className="w-32 h-auto mx-auto mb-6"
          />
          
          <h1 className="text-2xl font-bold bg-gradient-to-r from-red-400 to-orange-400 bg-clip-text text-transparent mb-4">
            Mobile Devices Only
          </h1>
          
          <p className="text-gray-300 mb-6 leading-relaxed">
            PizzaPenny is designed exclusively for mobile devices. Please access the app using your smartphone or tablet.
          </p>

          {/* Platform specific messages */}
          {isDesktop && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 mb-6">
              <p className="text-red-300 text-sm">
                <strong>Desktop Access Blocked</strong><br />
                Detected platform: {getPlatformDescription(platform)}
                {telegramPlatform && (
                  <>
                    <br />
                    <span className="text-red-200">Telegram platform: {telegramPlatform}</span>
                  </>
                )}
              </p>
            </div>
          )}

          {/* Instructions */}
          <div className="bg-purple-500/10 border border-purple-500/20 rounded-xl p-4 mb-6">
            <h3 className="text-purple-300 font-semibold mb-2">How to Access:</h3>
            <div className="text-gray-300 text-sm space-y-2">
              <div className="flex items-start space-x-2">
                <span className="text-purple-400 font-bold">1.</span>
                <span>Open Telegram on your mobile device</span>
              </div>
              <div className="flex items-start space-x-2">
                <span className="text-purple-400 font-bold">2.</span>
                <span>Search for @pizzapenybot</span>
              </div>
              <div className="flex items-start space-x-2">
                <span className="text-purple-400 font-bold">3.</span>
                <span>Start the bot and enjoy the mini app!</span>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="space-y-3">
            <a
              href="https://t.me/pizzapenybot"
              className="block w-full px-6 py-3 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white rounded-full font-bold transition-all duration-300 transform hover:scale-105 shadow-lg hover:shadow-purple-500/40"
            >
              Open in Telegram
            </a>
            
            <button
              onClick={() => window.location.reload()}
              className="block w-full px-6 py-3 bg-gray-600 hover:bg-gray-700 text-white rounded-full font-medium transition-all duration-300"
            >
              Refresh Page
            </button>
          </div>

          {/* Technical info for debugging */}
          {process.env.NODE_ENV === 'development' && (
            <div className="mt-6 p-3 bg-gray-800/50 rounded-lg text-xs text-gray-400">
              <p><strong>Debug Info:</strong></p>
              <p>Platform: {platform} ({getPlatformDescription(platform)})</p>
              <p>Confidence: {confidence}</p>
              <p>Mobile: {isMobile ? 'Yes' : 'No'}</p>
              <p>Desktop: {isDesktop ? 'Yes' : 'No'}</p>
              <p>Allowed: {isAllowed ? 'Yes' : 'No'}</p>
              <p>Telegram Platform: {telegramPlatform || 'Not detected'}</p>
              <p>Screen: {window.innerWidth}x{window.innerHeight}</p>
              <p>Touch: {'ontouchstart' in window ? 'Yes' : 'No'}</p>
              <p>Touch Points: {navigator.maxTouchPoints}</p>
              <p>Hover: {window.matchMedia('(hover: hover)').matches ? 'Yes' : 'No'}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PlatformRestriction;