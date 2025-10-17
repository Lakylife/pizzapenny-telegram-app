import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';

export const TokenomicsSection: React.FC = () => {
  const data = [
    { name: 'Launch', value: 35, color: '#3B82F6' },
    { name: 'Presale', value: 25, color: '#8B5CF6' },
    { name: 'Marketing & Promotion', value: 15, color: '#10B981' },
    { name: 'Team', value: 10, color: '#F59E0B' },
    { name: 'Staking', value: 10, color: '#EF4444' },
    { name: 'Free Game Rewards', value: 5, color: '#EC4899' },
  ];

  return (
    <div className="bg-gradient-to-br from-gray-800/30 to-gray-700/30 backdrop-blur-md rounded-3xl p-6 border border-gray-700/20">
      <h2 className="text-2xl font-bold text-white mb-6 text-center">
        PZPNY Tokenomics
      </h2>
      <div className="text-center mb-4">
        <p className="text-gray-400">Total Supply</p>
        <p className="text-3xl font-bold text-white">360,000,000,000 PZPNY</p>
      </div>
      
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={80}
              paddingAngle={5}
              dataKey="value"
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip 
              contentStyle={{ 
                backgroundColor: '#1f2937', 
                border: '1px solid #374151',
                borderRadius: '8px'
              }}
              formatter={(value: number) => `${value}%`}
            />
            <Legend 
              verticalAlign="bottom" 
              height={36}
              formatter={(value: any, entry: any) => `${value}: ${entry.value}%`}
              wrapperStyle={{ paddingTop: '10px' }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-6 space-y-3">
        {data.map((item, index) => (
          <div key={index} className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className={`w-3 h-3 rounded-full`} style={{ backgroundColor: item.color }}></div>
              <span className="text-gray-300">{item.name}</span>
            </div>
            <span className="text-white font-semibold">{item.value}%</span>
          </div>
        ))}
      </div>

      <div className="mt-6 pt-6 border-t border-gray-700">
        <h3 className="text-lg font-semibold text-white mb-3">Token Utility</h3>
        <ul className="space-y-2 text-gray-300">
          <li>• Earn PZPNY through Telegram mini-games</li>
          <li>• Stake tokens for passive income</li>
          <li>• Access premium features and benefits</li>
          <li>• Participate in governance decisions</li>
          <li>• Trade on decentralized exchanges</li>
        </ul>
      </div>
    </div>
  );
};