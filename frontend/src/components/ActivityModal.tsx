import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { keepPreviousData } from '@tanstack/react-query';
import { Clock, ChevronLeft, ChevronRight, Flame, Trophy, Award, Star, Gamepad2, Users } from 'lucide-react';
import { api } from '../utils/api';
import { SlideUpModal } from './modals/SlideUpModal';
import { useUserTime } from '../hooks/useUserTime';

interface ActivityItem {
  id: number;
  type: string;
  description: string;
  amount: number;
  isXP: boolean;
  timestamp: string;
}

interface ActivityResponse {
  success: boolean;
  data: ActivityItem[];
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  error?: string;
}

interface ActivityModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ActivityModal: React.FC<ActivityModalProps> = ({ isOpen, onClose }) => {
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 15;
  const { formatDateTime } = useUserTime();

  // Reset to first page when modal opens
  useEffect(() => {
    if (isOpen) setCurrentPage(1);
  }, [isOpen]);

  const { data: activityData, isLoading, refetch } = useQuery<ActivityResponse>({
    queryKey: ['allActivity', currentPage],
    queryFn: async () => {
      const response = await api.get(`/activity/all?page=${currentPage}&limit=${pageSize}`);
      console.log('All activity response:', response.data);
      return response.data;
    },
    enabled: isOpen,
    placeholderData: keepPreviousData,
  });

  // Refetch data when modal opens
  useEffect(() => {
    if (isOpen) {
      refetch();
    }
  }, [isOpen, refetch]);

  const activities = activityData?.data || [];
  const totalPages = activityData?.pagination?.totalPages || 1;

  const getIcon = (type: string) => {
    switch (type) {
      case 'farming': return <Flame className="w-4 h-4 text-green-400" />;
      case 'task': return <Trophy className="w-4 h-4 text-blue-400" />;
      case 'achievement': return <Award className="w-4 h-4 text-yellow-400" />;
      case 'level': return <Star className="w-4 h-4 text-purple-400" />;
      case 'game': return <Gamepad2 className="w-4 h-4 text-pink-400" />;
      case 'referral': return <Users className="w-4 h-4 text-orange-400" />;
      default: return <Star className="w-4 h-4 text-gray-400" />;
    }
  };
  
  const getColor = (type: string) => {
    switch (type) {
      case 'farming': return 'bg-green-500/20';
      case 'task': return 'bg-blue-500/20';
      case 'achievement': return 'bg-yellow-500/20';
      case 'level': return 'bg-purple-500/20';
      case 'game': return 'bg-pink-500/20';
      case 'referral': return 'bg-orange-500/20';
      default: return 'bg-gray-500/20';
    }
  };
  
  const getAmountColor = (type: string) => {
    switch (type) {
      case 'farming': return 'text-green-400';
      case 'task': return 'text-blue-400';
      case 'achievement': return 'text-yellow-400';
      case 'level': return 'text-purple-400';
      case 'game': return 'text-pink-400';
      case 'referral': return 'text-orange-400';
      default: return 'text-gray-400';
    }
  };
  
  const formatTime = (timestamp: string): string => {
    if (!timestamp) return '';
    
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);
    
    if (days > 30) {
      return formatDateTime(timestamp);
    } else if (days > 0) {
      return `${days}d ago`;
    } else if (hours > 0) {
      return `${hours}h ago`;
    } else {
      const minutes = Math.floor(diff / (1000 * 60));
      if (minutes > 0) return `${minutes}m ago`;
      return 'Just now';
    }
  };

  return (
    <SlideUpModal isOpen={isOpen} onClose={onClose} title="Activity History" size="lg">
      <div className="flex items-end justify-end mb-4 mr-2">
        <button 
          onClick={() => refetch()}
          disabled={isLoading}
          className="text-cyan-400 hover:text-cyan-300 p-2 rounded-full bg-gray-800/50 hover:bg-gray-700/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          title="Refresh activity data"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className={`${isLoading ? 'animate-spin' : ''}`} width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        </button>
      </div>
        
      <div>
        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyan-500 mb-4"></div>
            <p className="text-gray-400">Loading your activity history...</p>
          </div>
        ) : activityData?.error ? (
          <div className="flex flex-col items-center justify-center h-64">
            <div className="text-orange-400 mb-4">
              <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <p className="text-gray-400 mb-2">Couldn't load activity history</p>
            <button 
              onClick={() => refetch()} 
              className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 text-white rounded-lg transition-colors"
            >
              Try Again
            </button>
          </div>
        ) : activities.length === 0 ? (
          <div className="text-center py-12">
            <Clock className="w-16 h-16 text-gray-600 mx-auto mb-4" />
            <p className="text-gray-400 mb-2">No activity yet</p>
            <p className="text-gray-500 text-sm">Complete tasks, claim farming rewards, or unlock achievements to see your activity here!</p>
          </div>
        ) : (
          <div className="space-y-3">
            {activities.map((activity: ActivityItem) => (
              <div key={activity.id} className="flex items-center justify-between">
                <div className="flex items-center space-x-3 flex-1">
                  <div className={`w-8 h-8 ${getColor(activity.type)} rounded-full flex items-center justify-center`}>
                    {getIcon(activity.type)}
                  </div>
                  <div className="flex-1">
                    <span className="text-gray-300 block text-sm">{activity.description}</span>
                    <span className="text-gray-500 text-xs">{formatTime(activity.timestamp)}</span>
                  </div>
                </div>
                <span className={`${getAmountColor(activity.type)} text-sm font-medium whitespace-nowrap ml-2`}>
                  +{activity.amount.toLocaleString()} {activity.isXP ? 'XP' : 'PZPNY'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
        
      {totalPages > 1 && (
        <div className="p-4 border-t border-gray-800 flex items-center justify-between">
          <button
            disabled={currentPage === 1}
            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
            className={`flex items-center space-x-1 px-3 py-2 rounded-lg ${
              currentPage === 1 
                ? 'bg-gray-800 text-gray-500 cursor-not-allowed'
                : 'bg-cyan-600 text-white hover:bg-cyan-700'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Previous</span>
          </button>
          
          <span className="text-gray-400">
            Page {currentPage} of {totalPages}
          </span>
          
          <button
            disabled={currentPage === totalPages}
            onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
            className={`flex items-center space-x-1 px-3 py-2 rounded-lg ${
              currentPage === totalPages
                ? 'bg-gray-800 text-gray-500 cursor-not-allowed'
                : 'bg-cyan-600 text-white hover:bg-cyan-700'
            }`}
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </SlideUpModal>
  );
};