// components/EarningsChart.tsx
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../utils/api';

interface DailyEarning {
  date: string;
  tokens: number;
  tasks: number;
  farming: number;
  games: number;
}

export const EarningsChart: React.FC = () => {
  const { data: earningsData, isLoading, error } = useQuery<{ data: DailyEarning[] }>({
    queryKey: ['weeklyEarnings'],
    queryFn: async () => {
      const response = await api.get('/stats/weekly-earnings');
      console.log('Weekly earnings response:', response.data);
      console.log('Weekly earnings data array:', response.data?.data);
      if (response.data?.data) {
        response.data.data.forEach((day: any, index: number) => {
          console.log(`Day ${index}:`, day);
        });
      }
      return response.data;
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
    retry: 2
  });

  if (isLoading) {
    return (
      <div className="h-40 flex items-center justify-center">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-cyan-500"></div>
      </div>
    );
  }

  if (error || !earningsData?.data) {
    return (
      <div className="h-40 flex items-center justify-center">
        <div className="text-center">
          <div className="text-orange-400 text-sm mb-2">⚠️ Unable to load earnings data</div>
          <div className="text-gray-500 text-xs">Please try refreshing the page</div>
        </div>
      </div>
    );
  }

  let weekData = earningsData?.data || [];
  
  console.log('Earnings API response:', earningsData);
  console.log('Original weekData:', weekData);
  
  // Always use only real data from API - no test data fallback
  // If no real earnings exist, show empty chart with message
  
  const maxValue = Math.max(...weekData.map(d => d.tokens), 1);
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  
  console.log('Chart render - weekData:', weekData);
  console.log('Chart render - maxValue:', maxValue);

  return (
    <div className="w-full">
      {/* Legend */}
      <div className="flex items-center justify-center space-x-6 mb-4 text-xs">
        <div className="flex items-center space-x-1">
          <div className="w-3 h-3 bg-cyan-500 rounded"></div>
          <span className="text-gray-400">Tasks</span>
        </div>
        <div className="flex items-center space-x-1">
          <div className="w-3 h-3 bg-green-500 rounded"></div>
          <span className="text-gray-400">Farming</span>
        </div>
        <div className="flex items-center space-x-1">
          <div className="w-3 h-3 bg-purple-500 rounded"></div>
          <span className="text-gray-400">Games</span>
        </div>
      </div>

      {/* Chart Container */}
      <div className="h-32 w-full mb-4 flex items-end justify-between px-2 gap-2 bg-gray-800/20 rounded-lg">
        {weekData.length === 0 ? (
          <div className="w-full h-full flex items-center justify-center">
            <div className="text-center">
              <div className="text-gray-400 text-sm mb-1">No earnings yet</div>
              <div className="text-gray-500 text-xs">Complete tasks, farm tokens, or play games to see your earnings!</div>
            </div>
          </div>
        ) : (
          weekData.map((day, index) => {
            const date = new Date(day.date);
            const dayName = days[date.getDay()];
            const heightPx = maxValue > 0 ? Math.max((day.tokens / maxValue) * 120, 4) : 4;
            
            console.log(`Rendering day ${index}: ${day.date}, tokens: ${day.tokens}, height: ${heightPx}px`);
          
          return (
            <div key={index} className="flex flex-col items-center flex-1">
              {/* Bar */}
              <div 
                className="w-full max-w-8 relative group cursor-pointer mb-2"
                style={{ height: `${heightPx}px` }}
              >
                {/* Background */}
                <div className="w-full h-full bg-gray-700 rounded-t flex flex-col justify-end overflow-hidden">
                  {day.tokens > 0 ? (
                    <>
                      {/* Tasks (cyan) */}
                      {day.tasks > 0 && (
                        <div 
                          className="w-full bg-cyan-500"
                          style={{ height: `${(day.tasks / day.tokens) * 100}%` }}
                        ></div>
                      )}
                      {/* Farming (green) */}
                      {day.farming > 0 && (
                        <div 
                          className="w-full bg-green-500"
                          style={{ height: `${(day.farming / day.tokens) * 100}%` }}
                        ></div>
                      )}
                      {/* Games (purple) */}
                      {day.games > 0 && (
                        <div 
                          className="w-full bg-purple-500"
                          style={{ height: `${(day.games / day.tokens) * 100}%` }}
                        ></div>
                      )}
                    </>
                  ) : null}
                </div>
                
                {/* Tooltip */}
                <div className="absolute -top-16 left-1/2 transform -translate-x-1/2 bg-gray-900 border border-gray-600 rounded p-2 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-10 whitespace-nowrap text-xs">
                  <div className="text-white font-semibold mb-1">{date.toLocaleDateString()}</div>
                  <div className="text-gray-300">Total: {day.tokens} PZPNY</div>
                  {day.tasks > 0 && <div className="text-cyan-400">Tasks: {day.tasks}</div>}
                  {day.farming > 0 && <div className="text-green-400">Farming: {day.farming}</div>}
                  {day.games > 0 && <div className="text-purple-400">Games: {day.games}</div>}
                </div>
              </div>
              
              {/* Day label */}
              <div className="text-xs text-gray-400">{dayName}</div>
            </div>
          );
        })
        )}
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="bg-gray-700/30 rounded p-2">
          <div className="text-xs text-gray-400">Total</div>
          <div className="text-white font-bold text-sm">
            {weekData.reduce((sum, day) => sum + day.tokens, 0).toLocaleString()}
          </div>
        </div>
        <div className="bg-gray-700/30 rounded p-2">
          <div className="text-xs text-gray-400">Average</div>
          <div className="text-white font-bold text-sm">
            {Math.round(weekData.reduce((sum, day) => sum + day.tokens, 0) / 7).toLocaleString()}
          </div>
        </div>
        <div className="bg-gray-700/30 rounded p-2">
          <div className="text-xs text-gray-400">Best Day</div>
          <div className="text-white font-bold text-sm">
            {Math.max(...weekData.map(d => d.tokens)).toLocaleString()}
          </div>
        </div>
      </div>
    </div>
  );
};