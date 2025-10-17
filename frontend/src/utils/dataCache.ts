import { User, Task, FarmingSession, Achievement, UserStats, Stake, ApiResponse } from '../types';
import { api } from './api';

// Typy cachovaných dat
interface CacheItem<T> {
  data: T;
  timestamp: number;
  expiresAt: number;
}

interface DataCache {
  user?: CacheItem<User>;
  userStats?: CacheItem<UserStats>;
  farming?: CacheItem<FarmingSession>;
  tasks?: CacheItem<Task[]>;
  achievements?: CacheItem<Achievement[]>;
  stakes?: CacheItem<Stake[]>;
  [key: string]: CacheItem<any> | undefined;
}

class DataCacheManager {
  private static CACHE_KEY = 'pizza_penny_data_cache';
  private static cache: DataCache = {};
  private static listeners: Map<string, Set<(data: any) => void>> = new Map();
  private static initialized = false;
  
  // Časové limity expirace v milisekundách
  private static readonly EXPIRATION_TIMES: Record<string, number> = {
    user: 5 * 60 * 1000, // 5 minut
    userStats: 15 * 60 * 1000, // 15 minut
    farming: 30 * 1000, // 30 sekund
    tasks: 10 * 60 * 1000, // 10 minut
    achievements: 60 * 60 * 1000, // 1 hodina
    stakes: 30 * 60 * 1000, // 30 minut
    default: 15 * 60 * 1000, // 15 minut výchozí hodnota
  };

  /**
   * Inicializace cache z localStorage
   */
  static init(): void {
    if (this.initialized) return;
    
    try {
      const storedCache = localStorage.getItem(this.CACHE_KEY);
      if (storedCache) {
        this.cache = JSON.parse(storedCache);
      }
      
      // Vyčištění expirovaných dat
      this.cleanExpiredData();
      
      this.initialized = true;
      console.log('DataCache initialized', { cacheSize: Object.keys(this.cache).length });
    } catch (error) {
      console.error('Failed to initialize data cache:', error);
      this.cache = {};
    }
  }

  /**
   * Uložení dat do cache
   */
  static setData<T>(key: string, data: T): void {
    const now = Date.now();
    const expiration = this.EXPIRATION_TIMES[key] || this.EXPIRATION_TIMES.default;
    
    this.cache[key] = {
      data,
      timestamp: now,
      expiresAt: now + expiration
    };
    
    this.persistCache();
    this.notifyListeners(key, data);
  }

  /**
   * Získání dat z cache
   */
  static getData<T>(key: string): T | null {
    if (!this.initialized) {
      this.init();
    }
    
    const item = this.cache[key];
    if (!item) return null;
    
    // Kontrola expirace
    if (Date.now() > item.expiresAt) {
      delete this.cache[key];
      this.persistCache();
      return null;
    }
    
    return item.data as T;
  }

  /**
   * Aktualizace konkrétního pole v objektu cache
   */
  static updateData<T>(key: string, updateFn: (data: T) => T): void {
    const currentData = this.getData<T>(key);
    if (currentData) {
      const updatedData = updateFn(currentData);
      this.setData(key, updatedData);
    }
  }

  /**
   * Odstranění dat z cache
   */
  static removeData(key: string): void {
    delete this.cache[key];
    this.persistCache();
  }

  /**
   * Vyčištění celé cache
   */
  static clearCache(): void {
    this.cache = {};
    this.persistCache();
  }

  /**
   * Uložení cache do localStorage
   */
  private static persistCache(): void {
    try {
      localStorage.setItem(this.CACHE_KEY, JSON.stringify(this.cache));
    } catch (error) {
      console.error('Failed to persist cache:', error);
    }
  }

  /**
   * Vyčištění expirovaných dat
   */
  private static cleanExpiredData(): void {
    const now = Date.now();
    let changed = false;
    
    Object.keys(this.cache).forEach(key => {
      const item = this.cache[key];
      if (item && now > item.expiresAt) {
        delete this.cache[key];
        changed = true;
      }
    });
    
    if (changed) {
      this.persistCache();
    }
  }

  /**
   * Přidání listeneru pro aktualizace
   */
  static subscribe<T>(key: string, callback: (data: T) => void): () => void {
    if (!this.listeners.has(key)) {
      this.listeners.set(key, new Set());
    }
    
    this.listeners.get(key)!.add(callback as any);
    
    // Vrátí funkci pro zrušení listeneru
    return () => {
      const listeners = this.listeners.get(key);
      if (listeners) {
        listeners.delete(callback as any);
      }
    };
  }

  /**
   * Notifikace listenerů o změně dat
   */
  private static notifyListeners(key: string, data: any): void {
    const listeners = this.listeners.get(key);
    if (listeners) {
      listeners.forEach(callback => callback(data));
    }
  }

  // ------------- Specifické metody pro práci s daty -------------

  /**
   * Získání profilu uživatele - pokud neexistuje v cache nebo je expirován, 
   * provede api požadavek a uloží data do cache
   */
  static async getUserProfile(forceRefresh = false): Promise<User | null> {
    if (!forceRefresh) {
      const cachedUser = this.getData<User>('user');
      if (cachedUser) return cachedUser;
    }
    
    try {
      console.log('Fetching user profile from API');
      const response = await api.get<ApiResponse<User>>('/user/profile');
      
      if (response.data.success && response.data.data) {
        this.setData('user', response.data.data);
        return response.data.data;
      }
      
      return null;
    } catch (error) {
      console.error('Failed to fetch user profile:', error);
      return this.getData<User>('user'); // Vracíme cachedData i když jsou expirovaná, pokud nastal error
    }
  }

  /**
   * Aktualizace polí v profilu uživatele
   */
  static updateUserProfile(updates: Partial<User>): void {
    this.updateData<User>('user', (user) => ({
      ...user,
      ...updates,
    }));
  }

  /**
   * Získání statistik uživatele
   */
  static async getUserStats(forceRefresh = false): Promise<UserStats | null> {
    if (!forceRefresh) {
      const cachedStats = this.getData<UserStats>('userStats');
      if (cachedStats) return cachedStats;
    }
    
    try {
      console.log('Fetching user stats from API');
      const response = await api.get<ApiResponse<UserStats>>('/stats/user');
      
      if (response.data.success && response.data.data) {
        this.setData('userStats', response.data.data);
        return response.data.data;
      }
      
      return null;
    } catch (error) {
      console.error('Failed to fetch user stats:', error);
      return this.getData<UserStats>('userStats'); 
    }
  }

  /**
   * Získání aktivní farming session
   */
  static async getFarmingSession(forceRefresh = false): Promise<FarmingSession | null> {
    if (!forceRefresh) {
      const cachedFarming = this.getData<FarmingSession>('farming');
      if (cachedFarming) return cachedFarming;
    }
    
    try {
      console.log('Fetching farming session from API');
      const response = await api.get<ApiResponse<FarmingSession>>('/farming/active');
      
      if (response.data.success && response.data.data) {
        this.setData('farming', response.data.data);
        return response.data.data;
      } else {
        // Žádná aktivní session, ukládáme null s krátkou expirací
        this.setData('farming', null);
      }
      
      return null;
    } catch (error) {
      console.error('Failed to fetch farming session:', error);
      return this.getData<FarmingSession>('farming'); 
    }
  }

  /**
   * Zpracování claimu farming odměny s okamžitou aktualizací UI
   */
  static async claimFarming(): Promise<number | null> {
    try {
      console.log('Claiming farming rewards');
      const response = await api.post<ApiResponse<{ tokens_earned: number; new_balance: number }>>('/farming/claim');
      
      if (response.data.success && response.data.data) {
        // Aktualizace user balance
        const user = this.getData<User>('user');
        if (user) {
          user.tokens = response.data.data.new_balance;
          this.setData('user', user);
        }
        
        // Reset farming cache
        this.removeData('farming');
        
        return response.data.data.tokens_earned;
      }
      
      return null;
    } catch (error) {
      console.error('Failed to claim farming:', error);
      return null;
    }
  }

  /**
   * Získání úkolů
   */
  static async getTasks(forceRefresh = false): Promise<Task[] | null> {
    if (!forceRefresh) {
      const cachedTasks = this.getData<Task[]>('tasks');
      if (cachedTasks) return cachedTasks;
    }
    
    try {
      console.log('Fetching tasks from API');
      const response = await api.get<ApiResponse<Task[]>>('/tasks');
      
      if (response.data.success && response.data.data) {
        this.setData('tasks', response.data.data);
        return response.data.data;
      }
      
      return null;
    } catch (error) {
      console.error('Failed to fetch tasks:', error);
      return this.getData<Task[]>('tasks'); 
    }
  }

  /**
   * Aktualizace úkolu
   */
  static updateTask(taskId: number, updates: Partial<Task>): void {
    this.updateData<Task[]>('tasks', (tasks) => {
      return tasks.map(task => 
        task.id === taskId ? { ...task, ...updates } : task
      );
    });
  }

  /**
   * Zpracování splnění úkolu s okamžitou aktualizací UI
   */
  static async completeTask(taskId: number): Promise<boolean> {
    try {
      console.log('Completing task', taskId);
      const response = await api.post<ApiResponse<{ reward: number; new_balance: number }>>(`/tasks/${taskId}/complete`);
      
      if (response.data.success && response.data.data) {
        // Aktualizace user balance
        const user = this.getData<User>('user');
        if (user) {
          user.tokens = response.data.data.new_balance;
          this.setData('user', user);
        }
        
        // Aktualizace stavu úkolu
        this.updateTask(taskId, { completed: true, progress: 1 });
        
        return true;
      }
      
      return false;
    } catch (error) {
      console.error('Failed to complete task:', error);
      return false;
    }
  }

  /**
   * Získání všech dat pro dashboard/homepage
   */
  static async getDashboardData(): Promise<{
    user: User | null;
    farming: FarmingSession | null;
    stats: UserStats | null;
  }> {
    try {
      // Použijeme paralelní requesty pro zrychlení
      const [user, farming, stats] = await Promise.all([
        this.getUserProfile(),
        this.getFarmingSession(),
        this.getUserStats()
      ]);
      
      return { user, farming, stats };
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
      
      // Vracíme cachované hodnoty, pokud jsou k dispozici
      return {
        user: this.getData<User>('user'),
        farming: this.getData<FarmingSession>('farming'),
        stats: this.getData<UserStats>('userStats')
      };
    }
  }

  /**
   * Kontrola, zda jsou k dispozici data v cache
   */
  static hasCachedData(key: string): boolean {
    if (!this.initialized) {
      this.init();
    }
    
    const item = this.cache[key];
    if (!item) return false;
    
    return Date.now() <= item.expiresAt;
  }

  /**
   * Získání času posledního obnovení dat
   */
  static getLastRefreshTime(key: string): Date | null {
    if (!this.initialized) {
      this.init();
    }
    
    const item = this.cache[key];
    if (!item) return null;
    
    return new Date(item.timestamp);
  }
}

// Inicializace při importu
DataCacheManager.init();

export default DataCacheManager;