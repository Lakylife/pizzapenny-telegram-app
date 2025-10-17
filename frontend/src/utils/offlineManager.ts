import { User, Task, Friend, LeaderboardEntry } from '../types';

interface CachedData {
  [key: string]: {
    data: any;
    expiresAt: number;
  };
}

interface PendingAction {
  id: string;
  type: string;
  data: any;
  timestamp: number;
}

export class OfflineManager {
  private static readonly CACHE_KEY = 'pizza_penny_offline_cache';
  private static readonly PENDING_ACTIONS_KEY = 'pizza_penny_pending_actions';
  private static readonly CACHE_DURATION = 30 * 60 * 1000; // 30 minut

  // Přepnutí do offline režimu
  static switchToOfflineMode(): void {
    console.log('[OfflineManager] Switching to offline mode');
    this.saveToCache('offline_mode', true);
  }

  // Synchronizace s serverem
  static syncWithServer(): void {
    console.log('[OfflineManager] Starting server sync');
    
    if (!navigator.onLine) {
      console.log('[OfflineManager] Cannot sync - device is offline');
      return;
    }
    
    // Aktualizace času synchronizace
    this.updateLastSyncTime();
  }

  // Uložení dat do cache
  static saveToCache(key: string, data: any, duration?: number): void {
    const cache = this.getCache();
    const expiry = duration || this.CACHE_DURATION;
    
    cache[key] = {
      data,
      expiresAt: Date.now() + expiry,
    };
    
    localStorage.setItem(this.CACHE_KEY, JSON.stringify(cache));
    console.log(`[OfflineManager] Saved to cache: ${key}`);
  }

  // Získání dat z cache
  static getCachedData(key: string): any | null {
    const cache = this.getCache();
    const cached = cache[key];
    
    if (!cached) return null;
    
    if (Date.now() > cached.expiresAt) {
      delete cache[key];
      localStorage.setItem(this.CACHE_KEY, JSON.stringify(cache));
      console.log(`[OfflineManager] Cache expired: ${key}`);
      return null;
    }
    
    return cached.data;
  }

  // Získání celé cache
  static getCache(): CachedData {
    const cacheStr = localStorage.getItem(this.CACHE_KEY);
    return cacheStr ? JSON.parse(cacheStr) : {};
  }

  // Speciální metody pro častá data
  static getCachedUserProfile(): User | null {
    return this.getCachedData('user_profile');
  }

  static getCachedTasks(): Task[] {
    return this.getCachedData('tasks') || [];
  }

  static getCachedFriends(): Friend[] {
    return this.getCachedData('friends') || [];
  }

  static getCachedLeaderboard(): LeaderboardEntry[] {
    return this.getCachedData('leaderboard') || [];
  }

  // Ukládání akcí pro zpracování v offline režimu
  static savePendingAction(action: { type: string; data: any }): string {
    const actions = this.getPendingActions();
    const id = this.generateActionId();
    
    const newAction: PendingAction = {
      id,
      ...action,
      timestamp: Date.now(),
    };
    
    actions.push(newAction);
    localStorage.setItem(this.PENDING_ACTIONS_KEY, JSON.stringify(actions));
    console.log(`[OfflineManager] Saved pending action: ${action.type}, ID: ${id}`);
    
    return id;
  }

  // Generování unikátního ID pro akci
  private static generateActionId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substring(2, 5);
  }

  // Získání všech čekajících akcí
  static getPendingActions(): PendingAction[] {
    const actionsStr = localStorage.getItem(this.PENDING_ACTIONS_KEY);
    return actionsStr ? JSON.parse(actionsStr) : [];
  }

  // Odstranění konkrétní akce
  static removePendingAction(actionId: string): void {
    const actions = this.getPendingActions();
    const filteredActions = actions.filter(action => action.id !== actionId);
    
    if (actions.length !== filteredActions.length) {
      localStorage.setItem(this.PENDING_ACTIONS_KEY, JSON.stringify(filteredActions));
      console.log(`[OfflineManager] Removed pending action: ${actionId}`);
    }
  }

  // Vyčištění všech čekajících akcí
  static clearPendingActions(): void {
    localStorage.removeItem(this.PENDING_ACTIONS_KEY);
    console.log('[OfflineManager] Cleared all pending actions');
  }

  // Kontrola, zda je zařízení v offline režimu
  static isOffline(): boolean {
    return !navigator.onLine || this.getCachedData('offline_mode') === true;
  }

  // Formátování času poslední synchronizace pro zobrazení
  static getLastSyncTime(): string {
    const lastSync = this.getCachedData('last_sync_time');
    if (!lastSync) return 'Never';
    
    const now = Date.now();
    const diff = now - lastSync;
    
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)} minutes ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)} hours ago`;
    return `${Math.floor(diff / 86400000)} days ago`;
  }

  // Aktualizace času poslední synchronizace
  static updateLastSyncTime(): void {
    this.saveToCache('last_sync_time', Date.now());
    console.log('[OfflineManager] Updated last sync time');
  }

  // Kontrola, zda může být akce provedena v offline režimu
  static canPerformAction(actionType: string): boolean {
    const offlineAllowedActions = ['farming', 'claim', 'game', 'task'];
    return offlineAllowedActions.includes(actionType);
  }

  // Zařazení akce do fronty
  static queueAction(action: { type: string; action: string; data: any }): string {
    const fullType = `${action.type}_${action.action}`;
    console.log(`[OfflineManager] Queueing action: ${fullType}`);
    
    return this.savePendingAction({
      type: fullType,
      data: action.data,
    });
  }
  
  // Vyčištění expirovych cache položek
  static cleanExpiredCache(): void {
    const cache = this.getCache();
    const now = Date.now();
    let changed = false;
    
    Object.keys(cache).forEach(key => {
      if (cache[key].expiresAt < now) {
        delete cache[key];
        changed = true;
      }
    });
    
    if (changed) {
      localStorage.setItem(this.CACHE_KEY, JSON.stringify(cache));
      console.log('[OfflineManager] Cleaned expired cache items');
    }
  }
  
  // Získání čas expirace cache položky
  static getCacheExpiryTime(key: string): Date | null {
    const cache = this.getCache();
    const item = cache[key];
    
    if (!item) return null;
    
    return new Date(item.expiresAt);
  }
  
  // Kontrola, zda key existuje v cache
  static hasCacheItem(key: string): boolean {
    const cache = this.getCache();
    const item = cache[key];
    
    if (!item) return false;
    
    // Kontrola expirace
    if (Date.now() > item.expiresAt) {
      delete cache[key];
      localStorage.setItem(this.CACHE_KEY, JSON.stringify(cache));
      return false;
    }
    
    return true;
  }
}