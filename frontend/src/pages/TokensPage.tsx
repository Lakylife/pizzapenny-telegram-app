import React, { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { 
  Info, Crown, TrendingUp, Shield, Calendar,
  CheckCircle, PieChart, Gift, Users, Rocket
} from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../utils/api';
import { useAuth } from '../hooks/useAuth';

interface TokenStats {
  totalSupply: number;
  circulatingSupply: number;
  marketCap: number;
  price: number;
  priceChange24h: number;
  holdersCount: number;
  burnedTokens: number;
  stakingApy: number;
}

interface Tokenomics {
  category: string;
  percentage: number;
  amount: number;
  color: string;
  description: string;
}

interface TokenEvent {
  id: number;
  title: string;
  date: string;
  description: string;
  type: 'launch' | 'milestone' | 'update';
  completed: boolean;
}

interface DistributionCampaign {
  id: number;
  name: string;
  type: 'airdrop' | 'reward_pool' | 'bonus';
  total_tokens: number;
  tokens_distributed: number;
  start_date: string;
  end_date: string;
  criteria: any;
  user_claimed: boolean;
  user_claim_amount: number;
  tokens_remaining: number;
  status: 'active' | 'scheduled' | 'completed';
}

const TokensPage: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('overview');
  const isPremium = user?.is_premium || false;

  const { data: tokenStats } = useQuery<TokenStats>({
    queryKey: ['tokenStats'],
    queryFn: async () => {
      const response = await api.get('/tokens/stats');
      return response.data;
    },
  });

  const tokenomics: Tokenomics[] = [
    {
      category: 'Launch',
      percentage: 35,
      amount: 126000000000,
      color: 'from-blue-400 to-blue-500',
      description: 'Initial distribution for community launch'
    },
    {
      category: 'Community Mining',
      percentage: 25,
      amount: 90000000000,
      color: 'from-purple-400 to-purple-500',
      description: 'Mining rewards for community members'
    },
    {
      category: 'Marketing & Promotion',
      percentage: 15,
      amount: 54000000000,
      color: 'from-green-400 to-green-500',
      description: 'For partnerships, marketing campaigns, and ecosystem growth'
    },
    {
      category: 'Team',
      percentage: 10,
      amount: 36000000000,
      color: 'from-yellow-400 to-orange-500',
      description: 'Locked for 24 months with gradual vesting'
    },
    {
      category: 'Staking',
      percentage: 10,
      amount: 36000000000,
      color: 'from-red-400 to-red-500',
      description: 'Staking rewards for long-term holders'
    },
    {
      category: 'Free Game Rewards',
      percentage: 5,
      amount: 18000000000,
      color: 'from-pink-400 to-pink-500',
      description: 'Rewards for game participation and achievements'
    }
  ];

  const roadmapEvents: TokenEvent[] = [
    {
      id: 1,
      title: 'Token Launch',
      date: 'Q1 2024',
      description: 'Official PZPNY token launch on mainnet',
      type: 'launch',
      completed: true
    },
    {
      id: 2,
      title: 'DEX Listing',
      date: 'Q2 2024',
      description: 'Listed on major decentralized exchanges',
      type: 'milestone',
      completed: true
    },
    {
      id: 3,
      title: 'Staking Platform',
      date: 'Q3 2024',
      description: 'Advanced staking features with high APY',
      type: 'update',
      completed: true
    },
    {
      id: 4,
      title: 'Gaming Platform',
      date: 'Q4 2024',
      description: 'Launch of play-to-earn gaming ecosystem',
      type: 'milestone',
      completed: false
    },
    {
      id: 5,
      title: 'NFT Collection',
      date: 'Q1 2025',
      description: 'Exclusive NFT collection for premium users',
      type: 'update',
      completed: false
    },
    {
      id: 6,
      title: 'CEX Listing',
      date: 'Q2 2025',
      description: 'Listing on major centralized exchanges',
      type: 'milestone',
      completed: false
    }
  ];


  return (
    <div className="space-y-6">
      {/* Token Stats Overview */}
      {tokenStats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-gradient-to-br from-orange-500/20 to-red-500/20 border border-orange-500/30 p-4 rounded-2xl backdrop-blur-md">
            <div className="text-center">
              <h3 className="text-orange-400 font-semibold text-sm">Price</h3>
              <p className="text-white text-xl font-bold mt-1">${tokenStats.price.toFixed(4)}</p>
              <p className={`text-sm mt-1 ${tokenStats.priceChange24h >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                {tokenStats.priceChange24h >= 0 ? '+' : ''}{tokenStats.priceChange24h}%
              </p>
            </div>
          </div>
          <div className="bg-gradient-to-br from-purple-500/20 to-pink-500/20 border border-purple-500/30 p-4 rounded-2xl backdrop-blur-md">
            <div className="text-center">
              <h3 className="text-purple-400 font-semibold text-sm">Market Cap</h3>
              <p className="text-white text-xl font-bold mt-1">${(tokenStats.marketCap / 1000000).toFixed(2)}M</p>
            </div>
          </div>
          <div className="bg-gradient-to-br from-green-500/20 to-emerald-500/20 border border-green-500/30 p-4 rounded-2xl backdrop-blur-md">
            <div className="text-center">
              <h3 className="text-green-400 font-semibold text-sm">Holders</h3>
              <p className="text-white text-xl font-bold mt-1">{tokenStats.holdersCount.toLocaleString()}</p>
            </div>
          </div>
          <div className="bg-gradient-to-br from-blue-500/20 to-cyan-500/20 border border-blue-500/30 p-4 rounded-2xl backdrop-blur-md">
            <div className="text-center">
              <h3 className="text-blue-400 font-semibold text-sm">Staking APY</h3>
              <p className="text-white text-xl font-bold mt-1">{tokenStats.stakingApy}%</p>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex space-x-2 overflow-x-auto pb-2">
        {[
          { key: 'overview', label: 'Overview', icon: Info },
          { key: 'tokenomics', label: 'Tokenomics', icon: PieChart },
          { key: 'roadmap', label: 'Roadmap', icon: Calendar },
          { key: 'staking', label: 'Staking', icon: TrendingUp },
          { key: 'distribution', label: 'Distribution', icon: Gift }
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center space-x-2 px-4 py-2 rounded-full whitespace-nowrap transition-all duration-300 ${
              activeTab === tab.key
                ? 'bg-gradient-to-r from-orange-600 to-red-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
          >
            <tab.icon className="w-4 h-4" />
            <span className="font-medium">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="bg-gradient-to-br from-gray-800/50 to-gray-900/50 backdrop-blur-md p-6 rounded-2xl border border-gray-700/50">
            <h3 className="text-white font-bold text-xl mb-4">About PZPNY Token</h3>
            <div className="space-y-4 text-gray-300">
              <p>
                PZPNY is the native utility token of the PizzaPenny ecosystem, designed to reward active community members
                and power our decentralized gaming and DeFi platform.
              </p>
              <p>
                Built on blockchain technology, PZPNY offers transparent, secure, and efficient transactions
                with multiple use cases within our ecosystem.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-gradient-to-br from-orange-500/20 to-red-500/20 border border-orange-500/30 p-4 rounded-2xl">
              <h4 className="text-orange-400 font-semibold mb-3">Token Utility</h4>
              <ul className="space-y-2 text-gray-300 text-sm">
                <li>• Gaming: Entry fees and rewards in play-to-earn games</li>
                <li>• Staking: Earn passive income through staking</li>
                <li>• Governance: Vote on platform decisions</li>
                <li>• Premium Access: Unlock exclusive features</li>
              </ul>
            </div>
            <div className="bg-gradient-to-br from-purple-500/20 to-pink-500/20 border border-purple-500/30 p-4 rounded-2xl">
              <h4 className="text-purple-400 font-semibold mb-3">Token Features</h4>
              <ul className="space-y-2 text-gray-300 text-sm">
                <li>• Fixed Total Supply: 360,000,000,000 PZPNY</li>
                <li>• Deflationary: Regular token burns</li>
                <li>• Anti-whale Protection: Transaction limits</li>
                <li>• Community-Driven: DAO governance</li>
              </ul>
            </div>
          </div>

          {/* Token Distribution */}
          <div className="bg-gradient-to-br from-gray-800/50 to-gray-900/50 backdrop-blur-md p-6 rounded-2xl border border-gray-700/50">
            <h3 className="text-white font-bold text-xl mb-4 flex items-center">
              <Shield className="w-5 h-5 mr-2 text-cyan-400" />
              Security & Audits
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center">
                <CheckCircle className="w-8 h-8 text-green-400 mx-auto mb-2" />
                <p className="text-white font-semibold">Contract Audited</p>
                <p className="text-gray-400 text-sm">By CertiK</p>
              </div>
              <div className="text-center">
                <Shield className="w-8 h-8 text-blue-400 mx-auto mb-2" />
                <p className="text-white font-semibold">Liquidity Locked</p>
                <p className="text-gray-400 text-sm">For 2 years</p>
              </div>
              <div className="text-center">
                <TrendingUp className="w-8 h-8 text-purple-400 mx-auto mb-2" />
                <p className="text-white font-semibold">Team Tokens Vested</p>
                <p className="text-gray-400 text-sm">24-month cliff</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tokenomics Tab */}
      {activeTab === 'tokenomics' && (
        <div className="space-y-6">
          <div className="bg-gradient-to-br from-gray-800/50 to-gray-900/50 backdrop-blur-md p-6 rounded-2xl border border-gray-700/50">
            <h3 className="text-white font-bold text-xl mb-6">Token Distribution</h3>
            
            {/* Visual representation */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                {tokenomics.map((item, index) => (
                  <div key={index} className="relative">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-white font-medium">{item.category}</span>
                      <span className="text-gray-400">{item.percentage}%</span>
                    </div>
                    <div className="w-full bg-gray-700 rounded-full h-3">
                      <div 
                        className={`h-3 rounded-full bg-gradient-to-r ${item.color}`}
                        style={{width: `${item.percentage}%`}}
                      ></div>
                    </div>
                    <p className="text-gray-400 text-xs mt-1">{item.amount.toLocaleString()} PZPNY</p>
                  </div>
                ))}
              </div>
              
              <div className="space-y-4">
                {tokenomics.map((item, index) => (
                  <div key={index} className={`p-4 rounded-xl border bg-gradient-to-br ${item.color}/10 border-white/10`}>
                    <h4 className="text-white font-semibold mb-2">{item.category}</h4>
                    <p className="text-gray-300 text-sm">{item.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Burn Mechanism */}
          <div className="bg-gradient-to-br from-red-500/20 to-orange-500/20 border border-red-500/30 p-6 rounded-2xl">
            <h3 className="text-red-400 font-bold text-xl mb-4">🔥 Burn Mechanism</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-gray-300 mb-4">
                  A portion of tokens from various activities are burned regularly to reduce supply and increase value.
                </p>
                <ul className="space-y-2 text-gray-400 text-sm">
                  <li>• 2% of gaming fees</li>
                  <li>• 1% of transfer fees</li>
                  <li>• Quarterly manual burns</li>
                </ul>
              </div>
              <div className="text-center">
                <p className="text-gray-400 text-sm">Total Burned</p>
                <p className="text-red-400 text-3xl font-bold mt-1">
                  {tokenStats?.burnedTokens.toLocaleString() || '0'}
                </p>
                <p className="text-gray-400 text-sm mt-1">PZPNY</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Roadmap Tab */}
      {activeTab === 'roadmap' && (
        <div className="space-y-4">
          <div className="bg-gradient-to-br from-gray-800/50 to-gray-900/50 backdrop-blur-md p-6 rounded-2xl border border-gray-700/50">
            <h3 className="text-white font-bold text-xl mb-6">Development Roadmap</h3>
            
            <div className="space-y-4">
              {roadmapEvents.map((event, index) => (
                <div key={event.id} className="relative pl-8">
                  {index < roadmapEvents.length - 1 && (
                    <div className="absolute left-2 top-8 bottom-0 w-0.5 bg-gray-700"></div>
                  )}
                  
                  <div className={`absolute left-0 top-2 w-4 h-4 rounded-full ${
                    event.completed ? 'bg-green-500' : 'bg-gray-600'
                  }`}>
                    {event.completed && (
                      <CheckCircle className="w-4 h-4 text-white" />
                    )}
                  </div>
                  
                  <div className={`bg-gradient-to-br ${
                    event.completed 
                      ? 'from-green-900/20 to-emerald-900/20 border-green-500/30' 
                      : 'from-gray-800/30 to-gray-900/30 border-gray-700/30'
                  } border p-4 rounded-xl`}>
                    <div className="flex items-center justify-between mb-2">
                      <h4 className={`font-semibold ${
                        event.completed ? 'text-green-400' : 'text-white'
                      }`}>
                        {event.title}
                      </h4>
                      <span className="text-gray-400 text-sm">{event.date}</span>
                    </div>
                    <p className="text-gray-300 text-sm">{event.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Future Plans */}
          <div className="bg-gradient-to-br from-purple-500/20 to-pink-500/20 border border-purple-500/30 p-6 rounded-2xl">
            <h3 className="text-purple-400 font-bold text-xl mb-4">Future Vision</h3>
            <div className="space-y-3 text-gray-300">
              <p>
                Our long-term vision is to create a comprehensive Web3 ecosystem where gaming, DeFi, and NFTs
                seamlessly integrate to provide the best user experience.
              </p>
              <p>
                We're committed to continuous development and community growth, with plans for cross-chain
                expansion and real-world utility partnerships.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Staking Tab */}
      {activeTab === 'staking' && (
        <div className="space-y-6">
          <div className="bg-gradient-to-br from-gray-800/50 to-gray-900/50 backdrop-blur-md p-6 rounded-2xl border border-gray-700/50">
            <h3 className="text-white font-bold text-xl mb-4">Staking Information</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div className="text-center bg-blue-500/10 rounded-xl p-4 border border-blue-500/30">
                <h4 className="text-blue-400 font-semibold">3 Months</h4>
                <p className="text-white text-2xl font-bold mt-1">
                  {isPremium ? '55%' : '45%'} APY
                </p>
                {isPremium && <p className="text-yellow-400 text-sm">+10% Premium</p>}
              </div>
              <div className="text-center bg-purple-500/10 rounded-xl p-4 border border-purple-500/30">
                <h4 className="text-purple-400 font-semibold">6 Months</h4>
                <p className="text-white text-2xl font-bold mt-1">
                  {isPremium ? '104%' : '94%'} APY
                </p>
                {isPremium && <p className="text-yellow-400 text-sm">+10% Premium</p>}
              </div>
              <div className="text-center bg-yellow-500/10 rounded-xl p-4 border border-yellow-500/30">
                <h4 className="text-yellow-400 font-semibold">12 Months</h4>
                <p className="text-white text-2xl font-bold mt-1">
                  {isPremium ? '180%' : '150%'} APY
                </p>
                {isPremium && <p className="text-yellow-400 text-sm">+30% Premium</p>}
              </div>
            </div>

            <div className="text-center">
              <button 
                onClick={() => window.location.href = '/stake'}
                className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-bold py-3 px-8 rounded-xl transition-all duration-300 transform hover:scale-105"
              >
                Go to Staking Page
              </button>
            </div>
          </div>

          {/* Staking Benefits */}
          <div className="bg-gradient-to-br from-green-500/20 to-emerald-500/20 border border-green-500/30 p-6 rounded-2xl">
            <h3 className="text-green-400 font-bold text-xl mb-4">Staking Benefits</h3>
            <ul className="space-y-3 text-gray-300">
              <li className="flex items-center space-x-2">
                <CheckCircle className="w-5 h-5 text-green-400" />
                <span>Earn passive income with competitive APY rates</span>
              </li>
              <li className="flex items-center space-x-2">
                <CheckCircle className="w-5 h-5 text-green-400" />
                <span>Participate in governance decisions</span>
              </li>
              <li className="flex items-center space-x-2">
                <CheckCircle className="w-5 h-5 text-green-400" />
                <span>Exclusive NFT rewards for long-term stakers</span>
              </li>
              <li className="flex items-center space-x-2">
                <CheckCircle className="w-5 h-5 text-green-400" />
                <span>Priority access to new features and games</span>
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* Distribution Tab */}
      {activeTab === 'distribution' && (
        <div className="space-y-6">
          <div className="bg-gradient-to-br from-gray-800/50 to-gray-900/50 backdrop-blur-md p-6 rounded-2xl border border-gray-700/50">
            <h3 className="text-white font-bold text-xl mb-6 flex items-center">
              <Gift className="w-6 h-6 mr-2 text-cyan-400" />
              Token Distribution Campaigns
            </h3>
            
            <DistributionCampaigns />
          </div>
        </div>
      )}

      {/* Premium Benefits */}
      {!isPremium && (
        <div className="bg-gradient-to-r from-yellow-500/20 to-orange-500/20 border border-yellow-500/30 p-6 rounded-2xl backdrop-blur-md">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-yellow-400 font-bold text-xl mb-2">
                <Crown className="w-6 h-6 inline mr-2" />
                Premium Token Benefits
              </h3>
              <p className="text-gray-300">Get maximum returns with premium membership!</p>
            </div>
            <button className="bg-gradient-to-r from-yellow-600 to-orange-600 hover:from-yellow-500 hover:to-orange-500 text-white font-bold py-3 px-6 rounded-xl transition-all duration-300">
              Upgrade Now
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// Distribution Campaigns Component
const DistributionCampaigns: React.FC = () => {
  const { data: campaigns, isLoading, refetch } = useQuery<{ success: boolean; data: DistributionCampaign[] }>({ 
    queryKey: ['distributionCampaigns'],
    queryFn: async () => {
      const response = await api.get('/tokens/distribution/campaigns');
      return response.data;
    },
  });

  const claimTokensMutation = useMutation({
    mutationFn: async (campaignId: number) => {
      const response = await api.post(`/tokens/distribution/claim/${campaignId}`);
      return response.data;
    },
    onSuccess: (data) => {
      toast.success(`Claimed ${data.data.claimed_amount} tokens!`);
      refetch();
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to claim tokens');
    },
  });

  const getCampaignIcon = (type: string) => {
    switch(type) {
      case 'airdrop':
        return <Rocket className="w-5 h-5" />;
      case 'reward_pool':
        return <Gift className="w-5 h-5" />;
      case 'bonus':
        return <Users className="w-5 h-5" />;
      default:
        return <Gift className="w-5 h-5" />;
    }
  };

  const getCampaignColor = (type: string) => {
    switch(type) {
      case 'airdrop':
        return 'from-purple-500/20 to-pink-500/20 border-purple-500/30';
      case 'reward_pool':
        return 'from-green-500/20 to-emerald-500/20 border-green-500/30';
      case 'bonus':
        return 'from-blue-500/20 to-cyan-500/20 border-blue-500/30';
      default:
        return 'from-gray-500/20 to-gray-600/20 border-gray-500/30';
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cyan-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {campaigns?.data && campaigns.data.length > 0 ? (
        campaigns.data.map((campaign) => (
          <div key={campaign.id} className={`bg-gradient-to-br ${getCampaignColor(campaign.type)} backdrop-blur-md p-6 rounded-2xl border`}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-3">
                {getCampaignIcon(campaign.type)}
                <div>
                  <h4 className="text-white font-semibold text-lg">{campaign.name}</h4>
                  <p className="text-gray-400 text-sm capitalize">{campaign.type.replace('_', ' ')}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-white font-bold text-lg">{campaign.tokens_remaining.toLocaleString()}</p>
                <p className="text-gray-400 text-sm">tokens remaining</p>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="mb-4">
              <div className="flex justify-between text-sm mb-1">
                <span className="text-gray-400">Distribution Progress</span>
                <span className="text-gray-400">
                  {Math.round((campaign.tokens_distributed / campaign.total_tokens) * 100)}%
                </span>
              </div>
              <div className="w-full bg-gray-700 rounded-full h-2">
                <div 
                  className="bg-gradient-to-r from-cyan-500 to-purple-500 h-2 rounded-full transition-all duration-500"
                  style={{width: `${(campaign.tokens_distributed / campaign.total_tokens) * 100}%`}}
                ></div>
              </div>
            </div>

            {/* Campaign Details */}
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <p className="text-gray-400 text-sm">Start Date</p>
                <p className="text-white">{new Date(campaign.start_date).toLocaleDateString()}</p>
              </div>
              <div>
                <p className="text-gray-400 text-sm">End Date</p>
                <p className="text-white">{new Date(campaign.end_date).toLocaleDateString()}</p>
              </div>
            </div>

            {/* Criteria */}
            {campaign.criteria && (
              <div className="mb-4 p-3 bg-gray-800/50 rounded-lg">
                <p className="text-gray-400 text-sm mb-2">Eligibility Criteria:</p>
                <ul className="text-gray-300 text-sm space-y-1">
                  {campaign.criteria.min_level && (
                    <li>• Minimum Level: {campaign.criteria.min_level}</li>
                  )}
                  {campaign.criteria.min_tokens && (
                    <li>• Minimum Tokens: {campaign.criteria.min_tokens}</li>
                  )}
                  {campaign.criteria.must_be_premium && (
                    <li>• Premium members only</li>
                  )}
                  {campaign.criteria.joined_before && (
                    <li>• Joined before: {new Date(campaign.criteria.joined_before).toLocaleDateString()}</li>
                  )}
                </ul>
              </div>
            )}

            {/* Action Button */}
            {campaign.status === 'active' && (
              <div className="text-center">
                {campaign.user_claimed ? (
                  <div className="bg-green-500/20 border border-green-500/30 py-3 px-6 rounded-lg">
                    <CheckCircle className="w-5 h-5 text-green-400 inline mr-2" />
                    <span className="text-green-400">Claimed {campaign.user_claim_amount} tokens</span>
                  </div>
                ) : (
                  <button
                    onClick={() => claimTokensMutation.mutate(campaign.id)}
                    disabled={claimTokensMutation.isPending}
                    className="bg-gradient-to-r from-cyan-600 to-purple-600 hover:from-cyan-500 hover:to-purple-500 text-white font-bold py-3 px-6 rounded-lg transition-all duration-300 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {claimTokensMutation.isPending ? 'Claiming...' : 'Claim Tokens'}
                  </button>
                )}
              </div>
            )}

            {campaign.status === 'scheduled' && (
              <div className="text-center">
                <div className="bg-gray-700/50 py-3 px-6 rounded-lg">
                  <Calendar className="w-5 h-5 text-gray-400 inline mr-2" />
                  <span className="text-gray-400">Coming Soon</span>
                </div>
              </div>
            )}
          </div>
        ))
      ) : (
        <div className="text-center py-8">
          <Gift className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-400">No active distribution campaigns at the moment</p>
        </div>
      )}
    </div>
  );
};

export default TokensPage;