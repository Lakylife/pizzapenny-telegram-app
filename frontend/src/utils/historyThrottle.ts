// frontend/src/utils/historyThrottle.ts
// Utility to prevent excessive history.replaceState() calls that cause rate limiting

let lastHistoryUpdate = 0;
const HISTORY_THROTTLE_MS = 500; // Minimum 500ms between history updates

export const throttledReplaceState = (data: any, title: string, url?: string | null) => {
  const now = Date.now();
  
  if (now - lastHistoryUpdate < HISTORY_THROTTLE_MS) {
    console.log('History update throttled to prevent rate limiting');
    return;
  }
  
  try {
    history.replaceState(data, title, url);
    lastHistoryUpdate = now;
  } catch (error) {
    console.error('History replaceState failed:', error);
  }
};

export const throttledPushState = (data: any, title: string, url?: string | null) => {
  const now = Date.now();
  
  if (now - lastHistoryUpdate < HISTORY_THROTTLE_MS) {
    console.log('History update throttled to prevent rate limiting');
    return;
  }
  
  try {
    history.pushState(data, title, url);
    lastHistoryUpdate = now;
  } catch (error) {
    console.error('History pushState failed:', error);
  }
};