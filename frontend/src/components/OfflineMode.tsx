import React from 'react';
import { WifiOff, RefreshCw } from 'lucide-react';
import { useOfflineDetection } from '../hooks/useOfflineDetection';
import { OfflineManager } from '../utils/offlineManager';

const OfflineMode: React.FC = () => {
  const { attemptReconnection, reconnecting } = useOfflineDetection();
  const lastSyncTime = OfflineManager.getLastSyncTime();

  return (
    <div className="fixed top-0 left-0 right-0 bg-red-600/90 backdrop-blur-md text-white p-3 z-50 border-b border-red-500/50">
      <div className="max-w-md mx-auto flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <WifiOff className="w-5 h-5 animate-pulse" />
          <span className="text-sm font-medium">App is offline</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="text-xs">Last sync: {lastSyncTime}</span>
          <button
            onClick={attemptReconnection}
            disabled={reconnecting}
            className="bg-red-700 hover:bg-red-800 disabled:opacity-50 px-3 py-1 rounded-lg text-xs flex items-center space-x-1 transition-colors"
          >
            <RefreshCw className={`w-3 h-3 ${reconnecting ? 'animate-spin' : ''}`} />
            <span>{reconnecting ? 'Retrying...' : 'Retry'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default OfflineMode;