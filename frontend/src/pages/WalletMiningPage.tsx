// new_app/frontend/src/pages/WalletMiningPage.tsx
import React, { useState, useEffect } from 'react';
import { Cpu, Zap, AlertCircle, Play, Pause, TrendingUp, Plus, Loader2 } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useBlockchainWallet } from '../hooks/useBlockchainWallet';
import { api } from '../utils/api';
import toast from 'react-hot-toast';

export const WalletMiningPage: React.FC = () => {
  const { user } = useAuth();
  const { hasBlockchainWallet, loading: walletLoading } = useBlockchainWallet();
  const [isMining, setIsMining] = useState(false);
  const [hashRate, setHashRate] = useState(0);
  const [minedToday, setMinedToday] = useState(0);
  const [totalMined, setTotalMined] = useState(0);
  const [activeSession, setActiveSession] = useState<any>(null);
  const [miningStatus, setMiningStatus] = useState<string>('stopped');
  const [statusExplanation, setStatusExplanation] = useState<string>('');
  
  // Load mining data from backend and localStorage (fixes navigation state loss)
  const loadMiningData = async () => {
    try {
      console.log('[WALLET MINING] Loading mining data...');
      const response = await api.get('/mining/status');
      const statusData = response.data;
      
      console.log('[WALLET MINING] Status response:', statusData);
      
      if (statusData.active_session) {
        console.log('[WALLET MINING] Found active session, restoring mining state');
        setActiveSession(statusData.active_session);
        setIsMining(true);
        setHashRate(Math.random() * 100 + 50); // Simulate hash rate
        setMinedToday(statusData.active_session.tokens_earned || 0);
        setMiningStatus(statusData.mining_status || 'pending');
        setStatusExplanation(statusData.status_explanation || '');
        
        // Save state to localStorage for navigation persistence
        localStorage.setItem(`wallet_mining_state_${user?.id}`, JSON.stringify({
          isMining: true,
          activeSession: statusData.active_session,
          miningStatus: statusData.mining_status
        }));
        console.log('[WALLET MINING] Saved mining state to localStorage');
      } else {
        console.log('[WALLET MINING] No active session found');
        setActiveSession(null);
        setIsMining(false);
        setHashRate(0);
        setMiningStatus('stopped');
        setStatusExplanation('');
        
        // Clear localStorage when no active session
        localStorage.removeItem(`wallet_mining_state_${user?.id}`);
        console.log('[WALLET MINING] Cleared mining state from localStorage');
      }
    } catch (error) {
      console.error('[WALLET MINING] Error loading mining data:', error);
    }
  };
  
  // Restore mining state on component mount (fixes navigation state loss)
  useEffect(() => {
    if (!hasBlockchainWallet || walletLoading || !user?.id) {
      return;
    }
    
    console.log('[WALLET MINING] Component mounted, restoring state');
    
    // First restore from localStorage for immediate UI feedback
    try {
      const savedState = localStorage.getItem(`wallet_mining_state_${user.id}`);
      if (savedState) {
        const { isMining: savedMining, activeSession: savedSession } = JSON.parse(savedState);
        console.log('[WALLET MINING] Found saved state:', { savedMining, sessionId: savedSession?.id });
        
        if (savedMining && savedSession) {
          setIsMining(savedMining);
          setActiveSession(savedSession);
          setHashRate(Math.random() * 100 + 50);
          setMinedToday(savedSession.tokens_earned || 0);
          console.log('[WALLET MINING] Restored state from localStorage');
        }
      } else {
        console.log('[WALLET MINING] No saved state found in localStorage');
      }
    } catch (error) {
      console.error('[WALLET MINING] Error restoring state from localStorage:', error);
    }
    
    // Then load fresh data from backend
    loadMiningData();
    
    // Update mining stats periodically if mining is active
    const interval = setInterval(() => {
      if (isMining) {
        setHashRate(Math.random() * 100 + 50);
        setMinedToday(prev => prev + Math.random() * 0.1);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [hasBlockchainWallet, walletLoading, user?.id]);

  // Show loading state while checking blockchain wallet
  if (walletLoading) {
    return (
      <div className="p-4 text-center">
        <div className="max-w-md mx-auto">
          <div className="bg-gray-800/50 border border-gray-600/30 rounded-2xl p-6">
            <Loader2 className="w-12 h-12 text-blue-400 mx-auto mb-4 animate-spin" />
            <h2 className="text-xl font-bold text-white mb-2">Loading Wallet</h2>
            <p className="text-gray-400">
              Checking your blockchain wallet status...
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!hasBlockchainWallet) {
    return (
      <div className="p-4 text-center">
        <div className="max-w-md mx-auto">
          <div className="bg-red-600/10 border border-red-600/20 rounded-2xl p-6">
            <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
            <h2 className="text-xl font-bold text-white mb-2">Blockchain Wallet Required</h2>
            <p className="text-gray-400 mb-4">
              You need to create or import a ₱ blockchain wallet first to start mining ₱ tokens.
            </p>
            <button
              onClick={() => window.location.href = '/wallet'}
              className="bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-500 hover:to-orange-500 text-white font-bold py-3 px-6 rounded-xl transition-colors flex items-center justify-center mx-auto"
            >
              <Plus className="w-5 h-5 mr-2" />
              Create Blockchain Wallet
            </button>
          </div>
        </div>
      </div>
    );
  }

  const toggleMining = async () => {
    try {
      if (!isMining) {
        // Start mining
        const response = await api.post('/mining/start', {
          session_type: 'MOBILE_APP',
          device_info: {
            platform: navigator.platform,
            userAgent: navigator.userAgent
          }
        });

        if (response.data.success) {
          setIsMining(true);
          toast.success('Mining started successfully!');
          
          // Save state immediately after starting mining
          if (response.data.session) {
            setActiveSession(response.data.session);
            localStorage.setItem(`wallet_mining_state_${user?.id}`, JSON.stringify({
              isMining: true,
              activeSession: response.data.session
            }));
            console.log('[WALLET MINING] Saved new mining session to localStorage');
          }
          
          // Reload data to get fresh session info
          await loadMiningData();
        } else {
          throw new Error(response.data.message || 'Failed to start mining');
        }
      } else {
        // Stop mining
        const response = await api.post('/mining/stop', {});

        if (response.data.success) {
          setIsMining(false);
          setHashRate(0);
          setActiveSession(null);
          toast.success('Mining stopped');
          
          // Clear localStorage when mining stops
          localStorage.removeItem(`wallet_mining_state_${user?.id}`);
          console.log('[WALLET MINING] Cleared mining state from localStorage after stopping');
          
          // Reload data to confirm session ended
          await loadMiningData();
        } else {
          throw new Error(response.data.message || 'Failed to stop mining');
        }
      }
    } catch (error: any) {
      console.error('Mining toggle error:', error);
      const errorMessage = error.response?.data?.message || error.message || 'Failed to toggle mining. Please try again.';
      toast.error(errorMessage);
    }
  };

  return (
    <div className="p-4">
      <div className="max-w-md mx-auto relative">
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-10 left-10 w-72 h-72 rounded-full blur-3xl opacity-20" />
          <div className="absolute bottom-10 right-10 w-96 h-96 rounded-full blur-3xl opacity-20" />
        </div>

        <div className="relative z-10">
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-purple-600 bg-clip-text text-transparent mb-2">
              ₱ Mining
            </h1>
            <p className="text-gray-400">Mine blockchain tokens with your device</p>
          </div>

          {/* Mining Status Card */}
          <div className={`bg-gradient-to-r ${isMining ? 'from-green-600/10 to-emerald-600/10 border-green-600/20' : 'from-gray-600/10 to-gray-700/10 border-gray-600/20'} backdrop-blur-md rounded-2xl p-6 border mb-6`}>
            <div className="text-center">
              <div className={`w-20 h-20 ${isMining ? 'bg-green-600/20' : 'bg-gray-600/20'} rounded-full flex items-center justify-center mx-auto mb-4`}>
                <Cpu className={`w-10 h-10 ${isMining ? 'text-green-400 animate-pulse' : 'text-gray-400'}`} />
              </div>
              
              <h3 className={`text-xl font-bold mb-2 ${isMining ? 'text-green-400' : 'text-gray-400'}`}>
                {isMining ? 
                  `Mining ${miningStatus === 'active' ? 'Active' : miningStatus === 'pending' ? 'Pending' : 'Running'}` : 
                  'Mining Stopped'}
              </h3>
              
              {/* Status explanation */}
              {isMining && statusExplanation && (
                <div className={`text-sm p-2 rounded-lg mb-4 ${
                  miningStatus === 'active' ? 'bg-green-600/20 text-green-200' : 
                  miningStatus === 'pending' ? 'bg-yellow-600/20 text-yellow-200' : 
                  'bg-gray-600/20 text-gray-200'
                }`}>
                  {statusExplanation}
                </div>
              )}
              
              <div className="grid grid-cols-2 gap-4 mt-6">
                <div className="bg-black/20 rounded-xl p-3">
                  <p className="text-sm text-gray-400">Hash Rate</p>
                  <p className="text-lg font-bold text-white">
                    {hashRate.toFixed(1)} H/s
                  </p>
                </div>
                <div className="bg-black/20 rounded-xl p-3">
                  <p className="text-sm text-gray-400">Status</p>
                  <p className={`text-lg font-bold ${
                    miningStatus === 'active' ? 'text-green-400' : 
                    miningStatus === 'pending' ? 'text-yellow-400' : 
                    'text-gray-400'
                  }`}>
                    {isMining ? (miningStatus === 'active' ? 'Active' : 
                                miningStatus === 'pending' ? 'Pending' : 'Running') : 'Idle'}
                  </p>
                </div>
              </div>

              <button
                onClick={toggleMining}
                className={`w-full mt-6 ${
                  isMining 
                    ? 'bg-gradient-to-r from-red-600 to-pink-600 hover:from-red-500 hover:to-pink-500' 
                    : 'bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500'
                } text-white font-bold py-3 rounded-xl transition-colors`}
              >
                {isMining ? (
                  <>
                    <Pause className="w-5 h-5 inline mr-2" />
                    Stop Mining
                  </>
                ) : (
                  <>
                    <Play className="w-5 h-5 inline mr-2" />
                    Start Mining
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Mining Stats */}
          <div className="bg-gradient-to-r from-blue-600/10 to-cyan-600/10 backdrop-blur-md rounded-2xl p-6 border border-blue-600/20 mb-6">
            <h3 className="text-lg font-bold mb-4 flex items-center space-x-2">
              <TrendingUp className="w-5 h-5 text-cyan-400" />
              <span>Mining Statistics</span>
            </h3>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-black/20 rounded-xl p-4 text-center">
                <p className="text-2xl font-bold text-green-400">
                  {minedToday.toFixed(4)}
                </p>
                <p className="text-sm text-gray-400">₱ Mined Today</p>
              </div>
              <div className="bg-black/20 rounded-xl p-4 text-center">
                <p className="text-2xl font-bold text-blue-400">
                  {totalMined.toFixed(4)}
                </p>
                <p className="text-sm text-gray-400">Total ₱ Mined</p>
              </div>
            </div>
          </div>

          {/* Mining Info */}
          <div className="bg-gradient-to-r from-purple-600/10 to-pink-600/10 backdrop-blur-md rounded-2xl p-4 border border-purple-600/20">
            <div className="flex items-start space-x-3">
              <div className="w-6 h-6 bg-purple-600/20 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                <Zap className="w-4 h-4 text-purple-400" />
              </div>
              <div className="text-sm text-purple-200">
                <p className="font-semibold mb-1">Mining Information</p>
                <ul className="text-xs space-y-1 text-purple-300">
                  <li>• CPU-based mining algorithm</li>
                  <li>• Rewards paid directly to blockchain wallet</li>
                  <li>• Mining difficulty adjusts automatically</li>
                  <li>• Energy-efficient proof-of-work</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WalletMiningPage;