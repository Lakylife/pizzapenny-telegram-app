// pages/MiningPage.tsx - Mobile Mining interface pro Telegram
import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../hooks/useAuth';
import { formatTokenAmount } from '../utils/numberFormat';

interface MiningSession {
  id: number;
  session_type: 'TELEGRAM' | 'MOBILE_APP' | 'VALIDATOR';
  start_time: string;
  duration: number;
  mining_power: number;
  blocks_validated: number;
  transactions_verified: number;
  tokens_earned: number;
  mining_status?: 'pending' | 'active' | 'completed' | 'failed';
}

interface MiningStats {
  total_sessions: number;
  total_earned: number;
  total_blocks_validated: number;
  total_transactions_verified: number;
  avg_mining_power: number;
}

const MiningPage: React.FC = () => {
  const { user } = useAuth();
  const [activeSession, setActiveSession] = useState<MiningSession | null>(null);
  const [miningActive, setMiningActive] = useState(false);
  const [miningStatus, setMiningStatus] = useState<string>('stopped');
  const [statusExplanation, setStatusExplanation] = useState<string>('');
  const [stats, setStats] = useState<MiningStats | null>(null);
  const [miningHistory, setMiningHistory] = useState<MiningSession[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const validationIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Restore mining state from localStorage on mount (fixes navigation state loss)
  useEffect(() => {
    console.log('[MINING UI] Component mounted, restoring state from localStorage');
    
    try {
      const savedState = localStorage.getItem(`mining_state_${user?.id}`);
      if (savedState) {
        const { miningActive: savedMiningActive, activeSession: savedActiveSession } = JSON.parse(savedState);
        console.log('[MINING UI] Found saved state:', { savedMiningActive, sessionId: savedActiveSession?.id });
        
        if (savedMiningActive && savedActiveSession) {
          setMiningActive(savedMiningActive);
          setActiveSession(savedActiveSession);
          console.log('[MINING UI] Restored mining state from localStorage');
          
          // Start UI update loop if mining was active
          if (!intervalRef.current) {
            startValidationLoop();
          }
        }
      } else {
        console.log('[MINING UI] No saved state found in localStorage');
      }
    } catch (error) {
      console.error('[MINING UI] Error restoring state from localStorage:', error);
    }
    
    // Load fresh data from API (will override localStorage if different)
    loadMiningData();
    
    // Check mining status every 30 seconds
    const statusInterval = setInterval(loadMiningData, 30000);
    
    // Cleanup only the status check interval on unmount
    // Do NOT stop mining intervals - they run on backend
    return () => {
      clearInterval(statusInterval);
    };
  }, [user?.id]);

  const loadMiningData = async () => {
    try {
      console.log('[MINING UI] Loading mining data...');
      
      // Check if user has blockchain wallet for mining
      const savedWallet = localStorage.getItem(`pizzapenny_blockchain_wallet_${user?.id}`);
      if (!savedWallet) {
        console.log('[MINING UI] No blockchain wallet found');
        setError('Blockchain wallet required for mining. Create one in the Wallet section first.');
        return;
      }
      
      // Load current mining status
      console.log('[MINING UI] Calling /api/mining/status...');
      const statusResponse = await fetch('/api/mining/status', {
        headers: {
          'Authorization': `Bearer ${user?.token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (statusResponse.ok) {
        const statusData = await statusResponse.json();
        console.log('[MINING UI] Status response:', statusData);
        
        if (statusData.active_session) {
          console.log('[MINING UI] Found active session, restoring mining state');
          setActiveSession(statusData.active_session);
          setMiningActive(true);
          setMiningStatus(statusData.mining_status || 'pending');
          setStatusExplanation(statusData.status_explanation || '');
          
          // Save current state to localStorage for navigation persistence
          localStorage.setItem(`mining_state_${user?.id}`, JSON.stringify({
            miningActive: true,
            activeSession: statusData.active_session,
            miningStatus: statusData.mining_status
          }));
          console.log('[MINING UI] Saved mining state to localStorage');
          
          // Also start the UI update loop for active sessions
          if (!intervalRef.current) {
            startValidationLoop();
          }
        } else {
          console.log('[MINING UI] No active session found');
          setActiveSession(null);
          setMiningActive(false);
          setMiningStatus('stopped');
          setStatusExplanation('');
          
          // Clear localStorage when no active session
          localStorage.removeItem(`mining_state_${user?.id}`);
          console.log('[MINING UI] Cleared mining state from localStorage');
        }
      } else {
        console.error('[MINING UI] Status API error:', statusResponse.status, statusResponse.statusText);
        const errorData = await statusResponse.text();
        console.error('[MINING UI] Error response:', errorData);
      }

      // Load mining history and stats
      const historyResponse = await fetch('/api/mining/history?limit=10', {
        headers: {
          'Authorization': `Bearer ${user?.token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (historyResponse.ok) {
        const historyData = await historyResponse.json();
        setMiningHistory(historyData.sessions);
        setStats(historyData.stats);
      }

    } catch (error) {
      console.error('[MINING UI] Error loading mining data:', error);
      setError(`Failed to load mining data: ${error.message}`);
      // Reset states on error
      setActiveSession(null);
      setMiningActive(false);
    }
  };

  const startMining = async () => {
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/mining/start', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${user?.token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          session_type: 'TELEGRAM',
          device_info: {
            platform: 'telegram',
            user_agent: navigator.userAgent,
            telegram_version: (window as any).Telegram?.WebApp?.version
          }
        })
      });

      const data = await response.json();
      
      if (data.success) {
        await loadMiningData();
        startValidationLoop();
        setMiningActive(true);
        
        // Save state immediately after starting mining
        if (data.session) {
          localStorage.setItem(`mining_state_${user?.id}`, JSON.stringify({
            miningActive: true,
            activeSession: data.session
          }));
          console.log('[MINING UI] Saved new mining session to localStorage');
        }
      } else {
        setError(data.message || 'Failed to start mining');
      }

    } catch (error) {
      console.error('Error starting mining:', error);
      setError('Network error while starting mining');
    } finally {
      setLoading(false);
    }
  };

  const stopMining = async () => {
    setLoading(true);

    try {
      const response = await fetch('/api/mining/stop', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${user?.token}`,
          'Content-Type': 'application/json'
        }
      });

      const data = await response.json();
      
      if (data.success) {
        setMiningActive(false);
        setActiveSession(null);
        stopValidationLoop();
        
        // Clear localStorage when mining stops
        localStorage.removeItem(`mining_state_${user?.id}`);
        console.log('[MINING UI] Cleared mining state from localStorage after stopping');
        
        await loadMiningData();
        
        // Show completion notification
        if ((window as any).Telegram?.WebApp) {
          (window as any).Telegram.WebApp.showAlert(
            `Mining session completed! Earned ${data.session.tokens_earned.toFixed(4)} ₱`
          );
        }
      } else {
        setError(data.message || 'Failed to stop mining');
      }

    } catch (error) {
      console.error('Error stopping mining:', error);
      setError('Network error while stopping mining');
    } finally {
      setLoading(false);
    }
  };

  const startValidationLoop = () => {
    // Only start frontend UI updates - mining runs on backend!
    // Start status updates every 5 seconds (UI only)
    intervalRef.current = setInterval(async () => {
      await loadMiningData();
    }, 5000);

    // DO NOT start validation submissions - mining runs on backend
    // Frontend is only for status display, not actual mining
    console.log('[MINING UI] Started status updates - mining runs on backend');
  };

  const stopValidationLoop = () => {
    // Only stop UI updates, NOT backend mining
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    
    // Do NOT clear validation intervals - they don't exist anymore
    // Backend mining continues independently
    console.log('[MINING UI] Stopped status updates - mining continues on backend');
  };

  // Mining validation now runs entirely on backend - no frontend submission needed

  const formatDuration = (ms: number) => {
    const hours = Math.floor(ms / (1000 * 60 * 60));
    const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((ms % (1000 * 60)) / 1000);
    
    if (hours > 0) {
      return `${hours}h ${minutes}m ${seconds}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds}s`;
    } else {
      return `${seconds}s`;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-md mx-auto">
        {/* Header */}
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Mobile Mining</h1>
          <p className="text-gray-600">Earn ₱ by validating blockchain transactions</p>
        </div>

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
            {error}
          </div>
        )}

        {/* Mining Status Card */}
        <div className="bg-white rounded-xl p-6 mb-6 shadow-sm">
          {miningActive && activeSession ? (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-gray-900">Mining Active</h2>
                <div className="flex items-center">
                  <div className={`w-3 h-3 rounded-full mr-2 ${
                    miningStatus === 'active' ? 'bg-green-500 animate-pulse' : 
                    miningStatus === 'pending' ? 'bg-yellow-500 animate-pulse' : 
                    'bg-gray-500'
                  }`}></div>
                  <span className={`text-sm font-medium ${
                    miningStatus === 'active' ? 'text-green-600' : 
                    miningStatus === 'pending' ? 'text-yellow-600' : 
                    'text-gray-600'
                  }`}>
                    {miningStatus === 'active' ? 'ACTIVE' : 
                     miningStatus === 'pending' ? 'PENDING' : 
                     miningStatus.toUpperCase()}
                  </span>
                </div>
              </div>

              {/* Mining Stats */}
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="text-center p-3 bg-blue-50 rounded-lg">
                  <div className="text-2xl font-bold text-blue-600">
                    {activeSession.mining_power}
                  </div>
                  <div className="text-xs text-blue-600">Mining Power</div>
                </div>
                <div className="text-center p-3 bg-green-50 rounded-lg">
                  <div className="text-2xl font-bold text-green-600">
                    {activeSession.tokens_earned.toFixed(4)}
                  </div>
                  <div className="text-xs text-green-600">₱ Earned</div>
                </div>
                <div className="text-center p-3 bg-purple-50 rounded-lg">
                  <div className="text-2xl font-bold text-purple-600">
                    {activeSession.transactions_verified}
                  </div>
                  <div className="text-xs text-purple-600">TX Verified</div>
                </div>
                <div className="text-center p-3 bg-yellow-50 rounded-lg">
                  <div className="text-2xl font-bold text-yellow-600">
                    {activeSession.blocks_validated}
                  </div>
                  <div className="text-xs text-yellow-600">Blocks</div>
                </div>
              </div>

              {/* Session Info */}
              <div className="text-sm text-gray-600 space-y-1 mb-4">
                <div className="flex justify-between">
                  <span>Session Type:</span>
                  <span className="font-medium">{activeSession.session_type}</span>
                </div>
                <div className="flex justify-between">
                  <span>Duration:</span>
                  <span className="font-medium">{formatDuration(activeSession.duration)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Started:</span>
                  <span className="font-medium">
                    {new Date(activeSession.start_time).toLocaleTimeString()}
                  </span>
                </div>
              </div>

              {/* Status Explanation */}
              {statusExplanation && (
                <div className={`p-3 rounded-lg mb-4 text-sm ${
                  miningStatus === 'active' ? 'bg-green-50 text-green-800 border border-green-200' : 
                  miningStatus === 'pending' ? 'bg-yellow-50 text-yellow-800 border border-yellow-200' : 
                  'bg-gray-50 text-gray-800 border border-gray-200'
                }`}>
                  <div className="flex items-start">
                    <div className={`w-4 h-4 rounded-full mr-2 mt-0.5 flex-shrink-0 ${
                      miningStatus === 'active' ? 'bg-green-500' : 
                      miningStatus === 'pending' ? 'bg-yellow-500' : 
                      'bg-gray-500'
                    }`}></div>
                    <span>{statusExplanation}</span>
                  </div>
                </div>
              )}

              <button
                onClick={stopMining}
                disabled={loading}
                className="w-full bg-red-500 hover:bg-red-600 disabled:bg-gray-300 text-white font-semibold py-3 px-4 rounded-lg transition-colors"
              >
                {loading ? 'Stopping...' : 'Stop Mining'}
              </button>
            </div>
          ) : (
            <div className="text-center">
              <div className="mb-4">
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
                  <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z" />
                  </svg>
                </div>
                <h2 className="text-lg font-semibold text-gray-900 mb-2">Start Mining</h2>
                <p className="text-gray-600 text-sm mb-4">
                  Validate transactions and earn ₱ tokens directly in Telegram
                </p>
              </div>

              <button
                onClick={startMining}
                disabled={loading}
                className="w-full bg-blue-500 hover:bg-blue-600 disabled:bg-gray-300 text-white font-semibold py-3 px-4 rounded-lg transition-colors"
              >
                {loading ? 'Starting...' : 'Start Mining'}
              </button>
            </div>
          )}
        </div>

        {/* Mining Stats Summary */}
        {stats && (
          <div className="bg-white rounded-xl p-6 mb-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Mining Statistics</h2>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <div className="text-gray-500">Total Sessions</div>
                <div className="font-semibold text-lg">{stats.total_sessions}</div>
              </div>
              <div>
                <div className="text-gray-500">Total Earned</div>
                <div className="font-semibold text-lg">{formatTokenAmount(stats.total_earned)} ₱</div>
              </div>
              <div>
                <div className="text-gray-500">TX Verified</div>
                <div className="font-semibold text-lg">{stats.total_transactions_verified}</div>
              </div>
              <div>
                <div className="text-gray-500">Avg Power</div>
                <div className="font-semibold text-lg">{stats.avg_mining_power.toFixed(1)}</div>
              </div>
            </div>
          </div>
        )}

        {/* Recent Mining History */}
        {miningHistory.length > 0 && (
          <div className="bg-white rounded-xl p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent Sessions</h2>
            <div className="space-y-3">
              {miningHistory.slice(0, 5).map((session) => (
                <div key={session.id} className="border border-gray-200 rounded-lg p-3">
                  <div className="flex justify-between items-start mb-2">
                    <div className="text-sm font-medium">{session.session_type}</div>
                    <div className="text-sm text-green-600 font-semibold">
                      +{session.tokens_earned.toFixed(4)} ₱
                    </div>
                  </div>
                  <div className="text-xs text-gray-600 space-y-1">
                    <div className="flex justify-between">
                      <span>Duration:</span>
                      <span>{formatDuration(session.duration)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Validations:</span>
                      <span>{session.transactions_verified} TX, {session.blocks_validated} blocks</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Date:</span>
                      <span>{new Date(session.start_time).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Mining Info */}
        <div className="bg-blue-50 rounded-xl p-4 mt-6">
          <h3 className="font-semibold text-blue-900 mb-2">How It Works</h3>
          <ul className="text-sm text-blue-800 space-y-1">
            <li>• Validate blockchain transactions using your phone</li>
            <li>• Earn ₱ tokens based on your mining power</li>
            <li>• Premium users get 50% more mining power</li>
            <li>• Higher levels increase your mining efficiency</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default MiningPage;