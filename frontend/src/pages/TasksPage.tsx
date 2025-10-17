import React, { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  CheckCircle, Clock, Coins, Star, Crown,
  Twitter, Users, Send, Gamepad2,
  Sparkles, Trophy, Zap, Calendar,
  Rocket, Shield, Heart, Eye, Gift, Timer
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useAnalytics } from '../hooks/useAnalytics';
import { api } from '../utils/api';
import toast from 'react-hot-toast';
import { useTelegramWebApp } from '../hooks/useTelegramWebApp';
import { formatTokenAmount } from '../utils/numberFormat';

interface TaskCategory {
  id: string;
  name: string;
  icon: React.ReactNode;
  color: string;
}

interface Task {
  id: number;
  title: string;
  description: string;
  category: string;
  points: number;
  xp_reward: number;
  token_reward: number;
  completed: boolean;
  progress: number;
  max_progress: number;
  requirements?: {
    type: string;
    value: number;
    current: number;
  };
  premium_multiplier?: number;
  difficulty: 'Easy' | 'Medium' | 'Hard' | 'Epic';
  icon: string;
  time_limit?: string;
  repeatable: boolean;
  available: boolean;
  task_type?: string;
  target_url?: string;
  social_platform?: string;
}

interface ProgressInfo {
  tasks_completed: number;
  tasks_unlocked: number;
  user_level: number;
  is_premium: boolean;
  hours_since_reset: number;
  hours_until_reset: number;
  unlock_rate_per_hour: number;
  next_reset_utc: string;
  unlock_message: string;
}

type TaskPhase = 'start' | 'check' | 'claim' | 'completed';

const getDifficultyColor = (difficulty: string) => {
  switch (difficulty) {
    case 'Easy': return 'text-green-400 bg-green-400/10 border-green-400/30';
    case 'Medium': return 'text-yellow-400 bg-yellow-400/10 border-yellow-400/30';
    case 'Hard': return 'text-orange-400 bg-orange-400/10 border-orange-400/30';
    case 'Epic': return 'text-purple-400 bg-purple-400/10 border-purple-400/30';
    default: return 'text-gray-400 bg-gray-400/10 border-gray-400/30';
  }
};

const getDifficultyMultiplier = (difficulty: string) => {
  switch (difficulty) {
    case 'Easy': return 1;
    case 'Medium': return 1.5;
    case 'Hard': return 2;
    case 'Epic': return 3;
    default: return 1;
  }
};

const getIcon = (iconName: string) => {
  const iconProps = { className: "w-5 h-5" };
  switch (iconName) {
    case 'twitter': return <Twitter {...iconProps} />;
    case 'users': return <Users {...iconProps} />;
    case 'coins': return <Coins {...iconProps} />;
    case 'star': return <Star {...iconProps} />;
    case 'trophy': return <Trophy {...iconProps} />;
    case 'rocket': return <Rocket {...iconProps} />;
    case 'shield': return <Shield {...iconProps} />;
    case 'heart': return <Heart {...iconProps} />;
    case 'gift': return <Gift {...iconProps} />;
    case 'timer': return <Timer {...iconProps} />;
    case 'zap': return <Zap {...iconProps} />;
    default: return <CheckCircle {...iconProps} />;
  }
};

const categories: TaskCategory[] = [
  { id: 'daily', name: 'Daily Tasks', icon: <Calendar className="w-5 h-5" />, color: 'blue' },
  { id: 'social', name: 'Social', icon: <Users className="w-5 h-5" />, color: 'purple' },
  { id: 'game', name: 'Games', icon: <Gamepad2 className="w-5 h-5" />, color: 'green' },
  { id: 'referral', name: 'Referrals', icon: <Send className="w-5 h-5" />, color: 'orange' },
  { id: 'staking', name: 'Staking', icon: <Star className="w-5 h-5" />, color: 'yellow' },
  { id: 'farming', name: 'Farming', icon: <Sparkles className="w-5 h-5" />, color: 'pink' },
];

export const TasksPage: React.FC = () => {
  const { user } = useAuth();
  const { hapticFeedback, openLink, openTelegramLink } = useTelegramWebApp();
  const { trackEvent, events } = useAnalytics();
  const queryClient = useQueryClient();
  const [selectedCategory, setSelectedCategory] = useState<string>('daily');
  const [showCompleted, setShowCompleted] = useState(false);
  const [resetTime, setResetTime] = useState('');
  const [localTasks, setLocalTasks] = useState<Task[]>([]);
  const [lastTasksUpdate, setLastTasksUpdate] = useState<number>(0);
  const [shownToasts, setShownToasts] = useState<Set<string>>(new Set());
  const [lastLinkOpened, setLastLinkOpened] = useState<{url: string, time: number} | null>(null);
  const [pendingTaskId, setPendingTaskId] = useState<number | null>(null); // Nový stav pro sledování načítání konkrétního úkolu
  const [progressInfo, setProgressInfo] = useState<ProgressInfo | null>(null);

  console.log('TasksPage rendered, user:', user?.id, 'selectedCategory:', selectedCategory);
  
  // Track page view
  useEffect(() => {
    trackEvent(events.PAGE_VIEW, { 
      page: 'tasks', 
      category: selectedCategory,
      userId: user?.telegram_id 
    });
  }, [trackEvent, events, selectedCategory, user]);

  const TASKS_CACHE_KEY = `tasks_cache_${user?.id}`;
  const TASKS_TIMESTAMP_KEY = `tasks_timestamp_${user?.id}`;
  const TASK_PHASES_KEY = `task_phases_${user?.id}`;
  const CACHE_DURATION = 30 * 60 * 1000; // 30 minut

  const [taskPhases, setTaskPhases] = useState<Record<number, TaskPhase>>({});

  const saveTaskPhases = useCallback((phases: Record<number, TaskPhase>) => {
    if (!user?.id) return;
    try {
      localStorage.setItem(TASK_PHASES_KEY, JSON.stringify(phases));
      setTaskPhases(phases);
      console.log('Task phases saved to localStorage:', phases);
    } catch (error) {
      console.error('Failed to save task phases:', error);
    }
  }, [user?.id, TASK_PHASES_KEY]);

  const loadTaskPhases = useCallback((): Record<number, TaskPhase> => {
    if (!user?.id) return {};
    try {
      const saved = localStorage.getItem(TASK_PHASES_KEY);
      if (saved) {
        const phases = JSON.parse(saved) as Record<number, TaskPhase>;
        setTaskPhases(phases);
        console.log('Task phases loaded from localStorage:', phases);
        return phases;
      }
    } catch (error) {
      console.error('Failed to load task phases:', error);
    }
    return {};
  }, [user?.id, TASK_PHASES_KEY]);

  const updateTaskPhase = useCallback((taskId: number, phase: TaskPhase) => {
    const newPhases = { ...taskPhases, [taskId]: phase };
    saveTaskPhases(newPhases);
  }, [taskPhases, saveTaskPhases]);

  const getTaskPhase = useCallback((task: Task): TaskPhase => {
    if (task.completed) return 'completed';
    
    // Tasky bez linků (quick-check) jdou rovnou na claim
    if (task.target_url === 'internal://quick-check') {
      return taskPhases[task.id] || 'claim';
    }
    
    // Tasky s linky začínají na start
    return taskPhases[task.id] || 'start';
  }, [taskPhases]);

  const openSocialLink = useCallback((url: string, platform: string) => {
    console.log('🔗 Opening social link via Telegram WebApp:', { url, platform });
    console.log('🔧 Telegram WebApp state:', { 
      openLink: !!openLink,
      openTelegramLink: !!openTelegramLink,
      isAvailable: !!openLink
    });
    
    const now = Date.now();
    if (lastLinkOpened && lastLinkOpened.url === url && (now - lastLinkOpened.time) < 3000) {
      console.log('⏸️ Debouncing duplicate link opening for:', url);
      return;
    }
    
    setLastLinkOpened({ url, time: now });
    
    try {
      hapticFeedback.impact('medium');
      
      if (openLink) {
        console.log('📱 Using Telegram WebApp openLink API');
        if (platform === 'telegram' || url.includes('t.me') || url.includes('telegram.')) {
          console.log('📱 Opening Telegram link directly');
          if (openTelegramLink) {
            openTelegramLink(url);
          } else {
            openLink(url);
          }
        } else {
          console.log('🌐 Opening external link via Telegram WebApp');
          openLink(url, { try_instant_view: false });
        }
      } else {
        console.log('⚠️ Telegram WebApp API not available, using fallback');
        if (typeof window !== 'undefined') {
          const newWindow = window.open(url, '_blank', 'noopener,noreferrer');
          if (!newWindow) {
            window.location.href = url;
          }
        } else {
          location.href = url;
        }
      }
      
      let platformName = platform;
      let platformIcon = '🌐';
      
      if (platform === 'twitter' || url.includes('x.com') || url.includes('twitter.com')) {
        platformName = 'X (Twitter)';
        platformIcon = '🐦';
      } else if (platform === 'instagram' || url.includes('instagram.com')) {
        platformName = 'Instagram';
        platformIcon = '📸';
      } else if (platform === 'telegram' || url.includes('t.me') || url.includes('telegram.')) {
        platformName = 'Telegram';
        platformIcon = '💬';
      } else if (platform === 'discord' || url.includes('discord.')) {
        platformName = 'Discord';
        platformIcon = '🎮';
      } else if (platform === 'binance' || url.includes('binance.com')) {
        platformName = 'Binance Square';
        platformIcon = '💰';
      } else if (platform === 'medium' || url.includes('medium.com')) {
        platformName = 'Medium';
        platformIcon = '📖';
      } else if (platform === 'youtube' || url.includes('youtube.com') || url.includes('youtu.be')) {
        platformName = 'YouTube';
        platformIcon = '📹';
      } else if (platform === 'facebook' || url.includes('facebook.com')) {
        platformName = 'Facebook';
        platformIcon = '👥';
      }
      
      const toastKey = `social-open-${url}`;
      if (!shownToasts.has(toastKey)) {
        setShownToasts(prev => new Set(prev).add(toastKey));
        toast.success(`Opening ${platformName}`, {
          duration: 3000,
          icon: platformIcon,
          style: {
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            color: '#fff',
          }
        });
        setTimeout(() => {
          setShownToasts(prev => {
            const newSet = new Set(prev);
            newSet.delete(toastKey);
            return newSet;
          });
        }, 10000);
      }
    } catch (error) {
      console.error('❌ Error opening social link:', error);
      try {
        if (typeof window !== 'undefined') {
          window.open(url, '_blank');
        } else {
          location.href = url;
        }
      } catch (fallbackError) {
        console.error('❌ Even fallback failed:', fallbackError);
        toast.error('Unable to open link. Please copy and paste manually.');
      }
    }
  }, [shownToasts, setShownToasts, lastLinkOpened, setLastLinkOpened, hapticFeedback, openLink, openTelegramLink]);

  const completeTaskMutation = useMutation({
    mutationFn: async (taskId: number) => {
      console.log('Starting task completion for ID:', taskId);
      try {
        const response = await api.post(`/tasks/${taskId}/complete`);
        console.log('Task completion response:', response.data);
        return response.data;
      } catch (error: any) {
        console.error('Task completion API error:', error);
        console.error('Response status:', error.response?.status);
        console.error('Response data:', error.response?.data);
        throw error;
      }
    },
    onMutate: (taskId) => {
      setPendingTaskId(taskId); // Set the ID of the task being processed
      toast.loading('Claiming reward...', { id: `claim-${taskId}` });
    },
    onSuccess: (data, taskId) => {
      console.log('Task completed successfully:', data);
      // Find task details for analytics
      const task = localTasks.find(t => t.id === taskId);
      trackEvent(events.TASK_COMPLETED, {
        userId: user?.telegram_id,
        taskId: taskId,
        taskTitle: task?.title,
        category: task?.category,
        tokenReward: data.reward,
        xpReward: task?.xp_reward,
        difficulty: task?.difficulty
      });
      hapticFeedback.notification('success');
      const rewardAmount = data.reward || 0;
      toast.success(`Task completed! +${formatTokenAmount(rewardAmount)} PZPNY`, {
        id: `claim-${taskId}`,
        icon: '🎉'
      });
      updateTaskPhase(taskId, 'completed');
      setPendingTaskId(null); // Resetuje ID po dokončení
      clearTasksCache();
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['today-performance'] });
      queryClient.invalidateQueries({ queryKey: ['user'] });
      queryClient.invalidateQueries({ queryKey: ['referral-stats'] });
    },
    onError: (error: any, taskId) => {
      setPendingTaskId(null); // Resetuje ID při chybě
      hapticFeedback.notification('error');
      console.error('Task completion error:', error);
      console.error('Error details:', {
        status: error.response?.status,
        data: error.response?.data,
        message: error.message
      });
      let message = 'Failed to complete task';
      if (error.message === 'No internet connection') {
        message = 'No internet connection. Please check your connection and try again.';
      } else if (error.response?.data?.message) {
        message = error.response.data.message;
      } else if (error.message) {
        message = error.message;
      }
      toast.error(message, { id: `claim-${taskId}` });
    },
  });

  const getTaskButtonContent = (_task: Task, phase: TaskPhase, _progress: number, isPending: boolean) => {
    if (isPending) {
      return (
        <span className="flex items-center justify-center space-x-2">
          <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white"></div>
          <span>Claiming...</span>
        </span>
      );
    }
    switch (phase) {
      case 'start':
        return (
          <span className="flex items-center justify-center space-x-2">
            <Rocket className="w-4 h-4" />
            <span>Start</span>
          </span>
        );
      case 'check':
        return (
          <span className="flex items-center justify-center space-x-2">
            <Eye className="w-4 h-4" />
            <span>Check</span>
          </span>
        );
      case 'claim':
        return (
          <span className="flex items-center justify-center space-x-2">
            <Gift className="w-4 h-4" />
            <span>Claim Reward</span>
          </span>
        );
      case 'completed':
        return (
          <span className="flex items-center justify-center space-x-2">
            <CheckCircle className="w-4 h-4" />
            <span>Completed</span>
          </span>
        );
      default:
        return 'Start';
    }
  };

  const handleTaskAction = useCallback(async (task: Task, phase: TaskPhase) => {
    hapticFeedback.impact('medium');
    switch (phase) {
      case 'start':
        console.log('🎯 Task start phase - task data:', { 
          id: task.id, 
          title: task.title,
          target_url: task.target_url, 
          social_platform: task.social_platform,
          task_type: task.task_type 
        });
        if (task.target_url) {
          console.log('✅ Opening task URL for task:', task.id, task.target_url);
          openSocialLink(task.target_url, task.social_platform || 'external');
        } else {
          console.log('❌ No target_url found for task:', task.id);
        }
        
        updateTaskPhase(task.id, 'check');
        break;
      case 'check':
        console.log('Checking task completion for:', task.id);
        try {
          // Pro všechny tasky s external URL nebo social tasky zavoláme verify endpoint
          if (task.target_url && task.target_url !== 'internal://quick-check') {
            console.log('🔍 Verifying external task:', task.id);
            
            // Zobrazit loading toast pro social tasky
            const isExternalTask = task.task_type === 'social_follow' || task.task_type === 'twitter_follow' || task.task_type === 'telegram_channel';
            if (isExternalTask) {
              toast.loading('Verifying task completion... Please wait 20 seconds', {
                id: `verify-${task.id}`,
                duration: 22000
              });
            }
            
            const response = await api.get(`/tasks/${task.id}/verify`);
            
            // Dismiss loading toast
            if (isExternalTask) {
              toast.dismiss(`verify-${task.id}`);
            }
            
            if (response.data.verified || response.data.success) {
              updateTaskPhase(task.id, 'claim');
              const verifySuccessKey = `verify-success-${task.id}`;
              if (!shownToasts.has(verifySuccessKey)) {
                setShownToasts(prev => new Set(prev).add(verifySuccessKey));
                toast.success('Task verified! You can now claim your reward!', {
                  icon: '✅'
                });
              }
            } else {
              toast.error('Task not completed yet. Please complete the task first!', {
                icon: '❌'
              });
            }
          } else {
            // Quick-check tasky (tato větev by se neměla spustit díky přeskočení v start fázi)
            console.log('⚡ Quick verification for task:', task.id);
            updateTaskPhase(task.id, 'claim');
          }
        } catch (error) {
          console.error('Verification API error:', error);
          setTimeout(() => {
            updateTaskPhase(task.id, 'claim');
            const fallbackVerifyKey = `fallback-verify-${task.id}`;
            if (!shownToasts.has(fallbackVerifyKey)) {
              setShownToasts(prev => new Set(prev).add(fallbackVerifyKey));
              toast.success('Task verified! You can now claim your reward!', {
                icon: '✅'
              });
            }
          }, 1000);
        }
        break;
      case 'claim':
        console.log('Claiming reward for task:', task.id);
        completeTaskMutation.mutate(task.id);
        break;
      case 'completed':
        toast('Task already completed!', { icon: 'ℹ️' });
        break;
    }
  }, [hapticFeedback, updateTaskPhase, shownToasts, setShownToasts, completeTaskMutation, openSocialLink]);

  const saveTasksToCache = useCallback((tasks: Task[]) => {
    if (!user?.id) return;
    try {
      localStorage.setItem(TASKS_CACHE_KEY, JSON.stringify(tasks));
      localStorage.setItem(TASKS_TIMESTAMP_KEY, Date.now().toString());
      setLocalTasks(tasks);
      setLastTasksUpdate(Date.now());
      console.log('Tasks saved to localStorage cache:', tasks.length);
    } catch (error) {
      console.error('Failed to save tasks to localStorage:', error);
    }
  }, [user?.id, TASKS_CACHE_KEY, TASKS_TIMESTAMP_KEY]);

  const loadTasksFromCache = useCallback((): Task[] | null => {
    if (!user?.id) return null;
    try {
      const cachedTasks = localStorage.getItem(TASKS_CACHE_KEY);
      const timestamp = localStorage.getItem(TASKS_TIMESTAMP_KEY);
      if (!cachedTasks || !timestamp) return null;
      const age = Date.now() - parseInt(timestamp);
      if (age > CACHE_DURATION) {
        console.log('Tasks cache expired, age:', age, 'ms');
        return null;
      }
      const tasks = JSON.parse(cachedTasks) as Task[];
      console.log('Tasks loaded from localStorage cache:', tasks.length, 'age:', age, 'ms');
      setLocalTasks(tasks);
      setLastTasksUpdate(parseInt(timestamp));
      return tasks;
    } catch (error) {
      console.error('Failed to load tasks from localStorage:', error);
      return null;
    }
  }, [user?.id, TASKS_CACHE_KEY, TASKS_TIMESTAMP_KEY, CACHE_DURATION]);

  const clearTasksCache = useCallback(() => {
    if (!user?.id) return;
    try {
      localStorage.removeItem(TASKS_CACHE_KEY);
      localStorage.removeItem(TASKS_TIMESTAMP_KEY);
      setLocalTasks([]);
      setLastTasksUpdate(0);
      console.log('Tasks cache cleared');
    } catch (error) {
      console.error('Failed to clear tasks cache:', error);
    }
  }, [user?.id, TASKS_CACHE_KEY, TASKS_TIMESTAMP_KEY]);

  useEffect(() => {
    const calculateTimeToReset = () => {
      const now = new Date();
      const tomorrow = new Date(now);
      tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
      tomorrow.setUTCHours(0, 0, 0, 0);
      const diff = tomorrow.getTime() - now.getTime();
      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);
      setResetTime(`${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`);
    };
    calculateTimeToReset();
    const interval = setInterval(calculateTimeToReset, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (user?.id) {
      loadTaskPhases();
      const cacheTime = localStorage.getItem(TASKS_TIMESTAMP_KEY);
      const now = Date.now();
      if (!cacheTime || (now - parseInt(cacheTime)) > (24 * 60 * 60 * 1000)) {
        console.log('🗑️ Clearing old cache to fetch new tasks');
        localStorage.removeItem(TASKS_CACHE_KEY);
        localStorage.removeItem(TASKS_TIMESTAMP_KEY);
        queryClient.removeQueries({ queryKey: ['tasks'] });
        queryClient.removeQueries({ queryKey: ['referral-stats'] });
      } else {
        const cachedTasks = loadTasksFromCache();
        if (cachedTasks && cachedTasks.length > 0) {
          console.log('📦 Using cached tasks');
          queryClient.setQueryData(['tasks'], cachedTasks);
        }
      }
    }
  }, [user?.id, loadTasksFromCache, loadTaskPhases, queryClient, TASKS_CACHE_KEY, TASKS_TIMESTAMP_KEY]);

  const { data: tasks = [], refetch: _refetchTasks, isLoading: tasksLoading, error: tasksError } = useQuery<Task[]>({
    queryKey: ['tasks'],
    queryFn: async () => {
      const cachedTasks = loadTasksFromCache();
      const cacheTime = localStorage.getItem(TASKS_TIMESTAMP_KEY);
      const now = Date.now();
      if (cachedTasks && cachedTasks.length > 0 && cacheTime && (now - parseInt(cacheTime)) < CACHE_DURATION) {
        console.log('🔄 Using cached tasks (valid cache)');
        return cachedTasks;
      }
      if (cachedTasks && cachedTasks.length > 0) {
        console.log('⚡ Using stale cache, updating in background...');
        setTimeout(async () => {
          try {
            const response = await api.get('/tasks');
            const responseData = response.data;
            const tasksData = responseData.tasks || responseData;
            const freshTasks = tasksData.map((task: any) => ({
              id: task.id,
              title: task.title || task.name,
              description: task.description,
              category: task.category || 'daily',
              points: task.points || 0,
              xp_reward: task.xp_reward || task.reward,
              token_reward: task.token_reward || task.reward,
              completed: task.completed || false,
              progress: task.progress || 0,
              max_progress: task.max_progress || task.maxProgress || 1,
              requirements: task.requirements,
              premium_multiplier: 1.33,
              difficulty: task.difficulty || 'Easy',
              icon: task.icon || 'star',
              time_limit: task.time_limit,
              repeatable: task.repeatable || task.category === 'daily',
              available: task.available !== false,
              task_type: task.task_type || 'click',
              target_url: task.target_url || null,
              social_platform: task.social_platform || null
            }));
            saveTasksToCache(freshTasks);
            queryClient.setQueryData(['tasks'], freshTasks);
            console.log('🔥 Background update completed');
          } catch (error) {
            console.error('Background update failed:', error);
          }
        }, 100);
        return cachedTasks;
      }
      console.log('🌐 Fetching tasks from API (no cache)...');
      const response = await api.get('/tasks');
      console.log('Raw tasks response:', response.data);
      
      // Handle new progressive unlock response format
      const responseData = response.data;
      const tasksData = responseData.tasks || responseData; // Support both old and new format
      const progressInfo = responseData.progress_info || null;
      
      console.log('📋 Progressive unlock info:', progressInfo);
      
      // Store progress info in state
      if (progressInfo) {
        setProgressInfo(progressInfo);
      }
      
      const mappedTasks = tasksData.map((task: any) => {
        const mappedTask = {
          id: task.id,
          title: task.title || task.name,
          description: task.description,
          category: task.category || 'daily',
          points: task.points || 0,
          xp_reward: task.xp_reward || task.reward,
          token_reward: task.token_reward || task.reward,
          completed: task.completed || false,
          progress: task.progress || 0,
          max_progress: task.max_progress || task.maxProgress || 1,
          requirements: task.requirements,
          premium_multiplier: 1.33,
          difficulty: task.difficulty || 'Easy',
          icon: task.icon || 'star',
          time_limit: task.time_limit,
          repeatable: task.repeatable || task.category === 'daily',
          available: task.available !== false,
          task_type: task.task_type || 'click',
          target_url: task.target_url || null,
          social_platform: task.social_platform || null
        };
        if (mappedTask.task_type === 'social_follow') {
          console.log('Social task mapping:', {
            original: task,
            mapped: mappedTask,
            task_type: mappedTask.task_type,
            target_url: mappedTask.target_url,
            social_platform: mappedTask.social_platform
          });
        }
        return mappedTask;
      });
      console.log('Mapped tasks from API:', mappedTasks);
      saveTasksToCache(mappedTasks);
      return mappedTasks;
    },
    enabled: !!user,
    staleTime: CACHE_DURATION,
    gcTime: CACHE_DURATION * 3,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
    retry: 1,
    networkMode: 'offlineFirst',
  });

  const activeTasks = localTasks.length > 0 && (Date.now() - lastTasksUpdate < CACHE_DURATION) ? localTasks : tasks;
  
  const filteredTasks = activeTasks.filter(task => {
    if (task.category !== selectedCategory) return false;
    if (showCompleted) return task.completed;
    return !task.completed;
  });
  
  console.log('Tasks:', tasks.length, 'Filtered tasks:', filteredTasks.length, 'Category:', selectedCategory, 'ShowCompleted:', showCompleted);

  const getCategoryStats = (categoryId: string) => {
    const categoryTasks = activeTasks.filter(task => task.category === categoryId);
    const completed = categoryTasks.filter(task => task.completed).length;
    return {
      total: categoryTasks.length,
      completed,
      percentage: categoryTasks.length ? Math.round((completed / categoryTasks.length) * 100) : 0,
    };
  };

  const TaskCard = ({ task }: { task: Task }) => {
    const currentPhase = getTaskPhase(task);
    const baseReward = task.token_reward;
    const multiplier = user?.is_premium ? (task.premium_multiplier || 1.33) : 1;
    const finalReward = Math.floor(baseReward * multiplier * getDifficultyMultiplier(task.difficulty));
    const finalXP = Math.floor(task.xp_reward * getDifficultyMultiplier(task.difficulty));
    const isPending = pendingTaskId === task.id; // Check if this task is being processed
    
    const getPhaseProgress = (phase: TaskPhase): number => {
      switch (phase) {
        case 'start': return 0;
        case 'check': return 50;
        case 'claim': return 75;
        case 'completed': return 100;
        default: return 0;
      }
    };

    const [animatedProgress, setAnimatedProgress] = useState(getPhaseProgress(currentPhase));

    useEffect(() => {
      const targetProgress = getPhaseProgress(currentPhase);
      if (targetProgress !== animatedProgress) {
        const timer = setTimeout(() => {
          setAnimatedProgress(targetProgress);
        }, 100);
        return () => clearTimeout(timer);
      }
    }, [currentPhase, animatedProgress]);

    return (
      <div className={`bg-gradient-to-r from-gray-800/30 to-gray-700/30 backdrop-blur-md rounded-2xl p-5 border border-gray-700/20 ${
        task.completed ? 'opacity-50' : ''
      } ${!task.available ? 'cursor-not-allowed' : 'cursor-pointer hover:border-gray-700/40'} transition-all duration-300`}>
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-start space-x-3">
            <div className={`p-3 rounded-xl ${getDifficultyColor(task.difficulty)}`}>
              {getIcon(task.icon)}
            </div>
            <div className="flex-1">
              <h3 className="text-white font-bold text-lg flex items-center space-x-2">
                <span>{task.title}</span>
                {task.repeatable && (
                  <span className="text-cyan-400 text-xs px-2 py-0.5 bg-cyan-400/10 rounded-full">
                    Daily
                  </span>
                )}
              </h3>
              <p className="text-gray-400 text-sm mt-1">{task.description}</p>
              {(!task.completed && currentPhase !== 'start') && (
                <div className="mt-3">
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-400">Progress</span>
                    <span className="text-cyan-400">
                      {Math.round(animatedProgress)}%
                    </span>
                  </div>
                  <div className="w-full bg-gray-700 rounded-full h-2">
                    <div 
                      className="bg-gradient-to-r from-cyan-500 to-blue-600 h-2 rounded-full transition-all duration-100 ease-out"
                      style={{ width: `${animatedProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
          <div className="text-right">
            <span className={`px-2 py-1 rounded-lg text-xs font-medium border ${getDifficultyColor(task.difficulty)}`}>
              {task.difficulty}
            </span>
          </div>
        </div>
        {task.requirements && (
          <div className="bg-black/20 rounded-xl p-3 mb-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-400">Requirement:</span>
              <span className="text-white">
                {task.requirements.current}/{task.requirements.value} {task.requirements.type}
              </span>
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="bg-orange-500/10 rounded-xl p-3 border border-orange-500/30">
            <div className="flex items-center justify-center space-x-2">
              <Coins className="w-4 h-4 text-orange-400" />
              <span className="text-orange-400 font-bold">+{finalReward}</span>
            </div>
            <p className="text-xs text-gray-400 text-center mt-1">PZPNY</p>
          </div>
          <div className="bg-purple-500/10 rounded-xl p-3 border border-purple-500/30">
            <div className="flex items-center justify-center space-x-2">
              <Star className="w-4 h-4 text-purple-400" />
              <span className="text-purple-400 font-bold">+{finalXP}</span>
            </div>
            <p className="text-xs text-gray-400 text-center mt-1">XP</p>
          </div>
        </div>
        <button
          onClick={() => {
            console.log('Task clicked:', task.id, { 
              currentPhase,
              completed: task.completed, 
              available: task.available,
              task_type: task.task_type,
              target_url: task.target_url,
              social_platform: task.social_platform
            });
            handleTaskAction(task, currentPhase);
          }}
          disabled={currentPhase === 'completed' || (!task.available && animatedProgress < 100)}
          className={`w-full py-3 rounded-xl font-bold transition-all duration-300 ${
            currentPhase === 'completed'
              ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
              : task.available || animatedProgress >= 100
              ? 'bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white'
              : currentPhase === 'check'
              ? 'bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500 text-white'
              : currentPhase === 'start'
              ? 'bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 text-white'
              : 'bg-gray-700 text-gray-400 cursor-not-allowed'
          }`}
        >
          {getTaskButtonContent(task, currentPhase, animatedProgress, isPending)}
        </button>
        {user?.is_premium && task.premium_multiplier && (
          <div className="mt-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-2">
            <p className="text-yellow-400 text-xs text-center font-medium">
              <Crown className="w-3 h-3 inline mr-1" />
              Premium bonus: +{Math.round((task.premium_multiplier - 1) * 100)}% rewards
            </p>
          </div>
        )}
        {task.time_limit && (
          <div className="mt-3 flex items-center justify-center space-x-2 text-red-400 text-sm">
            <Clock className="w-4 h-4" />
            <span>Expires in {task.time_limit}</span>
          </div>
        )}
      </div>
    );
  };

  if (tasksError) {
    console.error('Tasks error:', tasksError);
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0F1419] to-[#1A0E2E] text-white">
      <div className="px-4 py-6">
        <div className="max-w-md mx-auto">
          {tasksLoading && (
            <div className="text-center py-4">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-purple-500 mx-auto"></div>
              <p className="mt-2 text-gray-400">Loading tasks...</p>
            </div>
          )}
          {tasksError && (
            <div className="bg-red-500/20 border border-red-500/50 rounded-lg p-4 mb-4">
              <p className="text-red-400">Error loading tasks: {tasksError.message}</p>
            </div>
          )}
          <div className="mb-6">
            <h1 className="text-3xl font-bold mb-4 bg-gradient-to-r from-cyan-400 to-blue-600 bg-clip-text text-transparent text-center">
              Daily Tasks
            </h1>
            
            
            <div className="bg-gradient-to-r from-purple-600/10 to-blue-600/10 backdrop-blur-md rounded-2xl p-4 border border-purple-600/20">
              <div className="grid grid-cols-3 gap-4">
                <div className="text-center">
                  <p className="text-2xl font-bold text-cyan-400">
                    {activeTasks.filter(t => t.completed).length}
                  </p>
                  <p className="text-sm text-gray-400">Completed</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-orange-400">
                    {activeTasks.filter(t => !t.completed && t.available !== false).length}
                  </p>
                  <p className="text-sm text-gray-400">Available</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-purple-400">
                    {activeTasks.length > 0 ? Math.round(activeTasks.filter(t => t.completed).length / activeTasks.length * 100) : 0}%
                  </p>
                  <p className="text-sm text-gray-400">Progress</p>
                </div>
              </div>
              {user?.is_premium && (
                <div className="mt-3 text-center text-yellow-400 text-sm">
                  <Crown className="w-4 h-4 inline mr-1" />
                  Premium status: 3x level rewards active!
                </div>
              )}
            </div>
          </div>
          <div className="mb-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold">Categories</h2>
              <button
                onClick={() => {
                  console.log('Toggling showCompleted from', showCompleted, 'to', !showCompleted);
                  setShowCompleted(!showCompleted);
                }}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                  showCompleted
                    ? 'bg-cyan-600 text-white'
                    : 'bg-gray-700 text-gray-400'
                }`}
              >
                {showCompleted ? 'Show Active' : 'Show Completed'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {categories.map(category => {
                const stats = getCategoryStats(category.id);
                return (
                  <button
                    key={category.id}
                    onClick={() => setSelectedCategory(category.id)}
                    className={`p-4 rounded-xl transition-all duration-300 ${
                      selectedCategory === category.id
                        ? `bg-${category.color}-600/20 border-${category.color}-600/40`
                        : 'bg-gray-800/30 border-gray-700/20 hover:border-gray-700/40'
                    } border backdrop-blur-md`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className={`p-2 rounded-lg bg-${category.color}-500/20`}>
                        {category.icon}
                      </div>
                      <span className="text-xs text-gray-400">
                        {stats.completed}/{stats.total}
                      </span>
                    </div>
                    <p className="font-semibold text-left">{category.name}</p>
                    <div className="mt-2 w-full bg-gray-700 rounded-full h-1.5">
                      <div 
                        className={`bg-${category.color}-500 h-1.5 rounded-full transition-all duration-500`}
                        style={{ width: `${stats.percentage}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="space-y-4">
            <h2 className="text-xl font-bold mb-4">
              {categories.find(c => c.id === selectedCategory)?.name || 'Tasks'} ({filteredTasks.length})
            </h2>
            {filteredTasks.length === 0 ? (
              <div className="text-center py-8">
                <div className="w-24 h-24 mx-auto mb-4 bg-gray-800/50 rounded-full flex items-center justify-center">
                  <CheckCircle className="w-12 h-12 text-gray-600" />
                </div>
                <p className="text-gray-400 text-lg font-medium">No tasks available</p>
                <p className="text-gray-500 text-sm mt-2">
                  {showCompleted ? 'No tasks in this category' : 'All tasks completed!'}
                </p>
              </div>
            ) : (
              filteredTasks.map(task => (
                <TaskCard key={task.id} task={task} />
              ))
            )}
          </div>
          <div className="mt-8 bg-gradient-to-r from-gray-800/30 to-gray-700/30 backdrop-blur-md rounded-2xl p-4 border border-gray-700/20">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <Timer className="w-5 h-5 text-cyan-400" />
                <div>
                  <p className="font-medium">Daily Reset</p>
                  <p className="text-sm text-gray-400">New tasks in {resetTime || 'Loading...'}</p>
                </div>
              </div>
              <button className="px-3 py-1.5 bg-cyan-600/20 text-cyan-400 rounded-lg text-sm font-medium border border-cyan-600/30">
                Remind Me
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};