import { useState, useEffect, useCallback } from 'react';
import DataCacheManager from '../utils/dataCache';

/**
 * Hook pro práci s DataCache v React komponentách
 * 
 * @param cacheKey Klíč pro cachovaná data
 * @param fetchFn Funkce pro načtení dat, pokud nejsou v cache nebo jsou expirovaná
 * @param dependencies Závislosti pro opětovné volání fetchFn
 */
export function useDataCache<T>(
  cacheKey: string,
  fetchFn: (forceRefresh?: boolean) => Promise<T | null>,
  dependencies: any[] = []
) {
  const [data, setData] = useState<T | null>(() => DataCacheManager.getData<T>(cacheKey));
  const [loading, setLoading] = useState<boolean>(!data);
  const [error, setError] = useState<Error | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(
    DataCacheManager.getLastRefreshTime(cacheKey)
  );

  const refetch = useCallback(async (forceRefresh = true) => {
    setLoading(true);
    setError(null);
    
    try {
      const result = await fetchFn(forceRefresh);
      if (result !== null) {
        setData(result);
        setLastUpdated(new Date());
      }
      return result;
    } catch (e) {
      setError(e as Error);
      return null;
    } finally {
      setLoading(false);
    }
  }, [fetchFn]);

  // Načtení dat při renderování komponenty
  useEffect(() => {
    // Kontrola, zda máme cachovaná data
    const cachedData = DataCacheManager.getData<T>(cacheKey);
    
    if (cachedData) {
      setData(cachedData);
      setLoading(false);
      setLastUpdated(DataCacheManager.getLastRefreshTime(cacheKey));
    } else {
      refetch(false);
    }
  }, [cacheKey, refetch, ...dependencies]);

  // Přihlášení k odběru změn v DataCache
  useEffect(() => {
    const unsubscribe = DataCacheManager.subscribe<T>(cacheKey, (updatedData) => {
      setData(updatedData);
      setLastUpdated(new Date());
    });
    
    return unsubscribe;
  }, [cacheKey]);

  return {
    data,
    loading,
    error,
    lastUpdated,
    refetch
  };
}

/**
 * Hook pro práci s uživatelským profilem
 */
export function useUserProfile() {
  return useDataCache('user', DataCacheManager.getUserProfile.bind(DataCacheManager));
}

/**
 * Hook pro práci s farming session
 */
export function useFarmingSession() {
  const { 
    data: farming, 
    loading, 
    error, 
    lastUpdated, 
    refetch: refreshFarming 
  } = useDataCache('farming', DataCacheManager.getFarmingSession.bind(DataCacheManager));

  // Funkce pro claim farmingu
  const claimFarming = useCallback(async () => {
    try {
      const reward = await DataCacheManager.claimFarming();
      if (reward !== null) {
        await refreshFarming(true);
      }
      return reward;
    } catch (error) {
      console.error('Failed to claim farming:', error);
      return null;
    }
  }, [refreshFarming]);

  return {
    farming,
    loading,
    error,
    lastUpdated,
    refreshFarming,
    claimFarming
  };
}

/**
 * Hook pro práci s úkoly
 */
export function useTasks() {
  const {
    data: tasks,
    loading,
    error,
    lastUpdated,
    refetch: refreshTasks
  } = useDataCache('tasks', DataCacheManager.getTasks.bind(DataCacheManager));

  // Funkce pro dokončení úkolu
  const completeTask = useCallback(async (taskId: number) => {
    try {
      const success = await DataCacheManager.completeTask(taskId);
      if (success) {
        await refreshTasks(true);
      }
      return success;
    } catch (error) {
      console.error('Failed to complete task:', error);
      return false;
    }
  }, [refreshTasks]);

  return {
    tasks: tasks || [],
    loading,
    error,
    lastUpdated,
    refreshTasks,
    completeTask
  };
}

/**
 * Hook pro práci s dashboard daty
 */
export function useDashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  
  const { data: user, refetch: refreshUser } = useUserProfile();
  const { farming, claimFarming, refreshFarming } = useFarmingSession();
  const { data: stats, refetch: refreshStats } = useDataCache(
    'userStats', 
    DataCacheManager.getUserStats.bind(DataCacheManager)
  );

  const refreshDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      await Promise.all([
        refreshUser(true),
        refreshFarming(true),
        refreshStats(true)
      ]);
      setLastUpdated(new Date());
    } catch (e) {
      setError(e as Error);
    } finally {
      setLoading(false);
    }
  }, [refreshUser, refreshFarming, refreshStats]);

  // Initial fetch if needed
  useEffect(() => {
    const hasAllData = user && stats;
    
    if (!hasAllData) {
      const fetchData = async () => {
        try {
          await DataCacheManager.getDashboardData();
          setLastUpdated(new Date());
        } catch (e) {
          setError(e as Error);
        } finally {
          setLoading(false);
        }
      };
      
      fetchData();
    } else {
      setLoading(false);
    }
  }, [user, stats]);

  return {
    user,
    farming,
    stats,
    loading,
    error,
    lastUpdated,
    refreshDashboard,
    claimFarming
  };
}

export default useDataCache;