// frontend/src/utils/consoleProtection.ts

export class ConsoleProtection {
  private static instance: ConsoleProtection;
  private isDevToolsOpen = false;
  private devToolsOpenCount = 0;
  private checkInterval: number | null = null;
  private threshold = 100;
  private originalConsole: any = {};

  private constructor() {
    this.init();
  }

  public static getInstance(): ConsoleProtection {
    if (!ConsoleProtection.instance) {
      ConsoleProtection.instance = new ConsoleProtection();
    }
    return ConsoleProtection.instance;
  }

  private init(): void {
    this.disableConsole();
    this.disableDevTools();
    this.preventRightClick();
    this.preventKeyboardShortcuts();
    this.detectDevTools();
    this.preventDebugger();
  }

  private disableConsole(): void {
    const methods = ['log', 'debug', 'info', 'warn', 'error', 'assert', 'dir', 'dirxml', 'group', 'groupEnd', 'time', 'timeEnd', 'count', 'trace', 'profile', 'profileEnd', 'clear'];
    
    methods.forEach(method => {
      this.originalConsole[method] = console[method];
      console[method] = () => {};
    });

    Object.defineProperty(window, 'console', {
      get: () => ({
        log: () => {},
        debug: () => {},
        info: () => {},
        warn: () => {},
        error: () => {},
        assert: () => {},
        dir: () => {},
        dirxml: () => {},
        group: () => {},
        groupEnd: () => {},
        time: () => {},
        timeEnd: () => {},
        count: () => {},
        trace: () => {},
        profile: () => {},
        profileEnd: () => {},
        clear: () => {}
      }),
      set: () => {}
    });
  }

  private disableDevTools(): void {
    setInterval(() => {
      const start = new Date().getTime();
      debugger;
      const end = new Date().getTime();
      
      if (end - start > this.threshold) {
        this.devToolsOpenCount++;
        if (!this.isDevToolsOpen) {
          this.isDevToolsOpen = true;
          this.handleDevToolsOpen();
        }
      } else {
        this.isDevToolsOpen = false;
      }
    }, 1000);
  }

  private preventRightClick(): void {
    document.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      return false;
    });

    document.addEventListener('selectstart', (e) => {
      e.preventDefault();
      return false;
    });

    document.addEventListener('dragstart', (e) => {
      e.preventDefault();
      return false;
    });
  }

  private preventKeyboardShortcuts(): void {
    document.addEventListener('keydown', (e) => {
      // F12 (DevTools)
      if (e.key === 'F12') {
        e.preventDefault();
        return false;
      }

      // Ctrl+Shift+I (DevTools)
      if (e.ctrlKey && e.shiftKey && e.key === 'I') {
        e.preventDefault();
        return false;
      }

      // Ctrl+Shift+J (Console)
      if (e.ctrlKey && e.shiftKey && e.key === 'J') {
        e.preventDefault();
        return false;
      }

      // Ctrl+U (View Source)
      if (e.ctrlKey && e.key === 'U') {
        e.preventDefault();
        return false;
      }

      // Ctrl+Shift+C (Element Inspector)
      if (e.ctrlKey && e.shiftKey && e.key === 'C') {
        e.preventDefault();
        return false;
      }

      // Ctrl+A (Select All)
      if (e.ctrlKey && e.key === 'a') {
        e.preventDefault();
        return false;
      }

      // Ctrl+S (Save)
      if (e.ctrlKey && e.key === 's') {
        e.preventDefault();
        return false;
      }

      // Ctrl+P (Print)
      if (e.ctrlKey && e.key === 'p') {
        e.preventDefault();
        return false;
      }
    });
  }

  private detectDevTools(): void {
    const element = new Image();
    Object.defineProperty(element, 'id', {
      get: () => {
        this.devToolsOpenCount++;
        this.handleDevToolsOpen();
      }
    });

    this.checkInterval = window.setInterval(() => {
      console.log(element);
    }, 1000);
  }

  private preventDebugger(): void {
    setInterval(() => {
      const before = new Date().getTime();
      debugger;
      const after = new Date().getTime();
      
      if (after - before > 100) {
        this.handleDevToolsOpen();
      }
    }, 100);

    const originalSetTimeout = window.setTimeout;
    window.setTimeout = function(callback: any, delay?: number) {
      if (typeof callback === 'string' && callback.includes('debugger')) {
        return 0;
      }
      return originalSetTimeout.call(this, callback, delay);
    };

    const originalSetInterval = window.setInterval;
    window.setInterval = function(callback: any, delay?: number) {
      if (typeof callback === 'string' && callback.includes('debugger')) {
        return 0;
      }
      return originalSetInterval.call(this, callback, delay);
    };
  }

  private handleDevToolsOpen(): void {
    document.body.innerHTML = `
      <div style="
        position: fixed;
        top: 0;
        left: 0;
        width: 100vw;
        height: 100vh;
        background: #000;
        color: #fff;
        display: flex;
        align-items: center;
        justify-content: center;
        font-family: Arial, sans-serif;
        font-size: 24px;
        z-index: 999999;
      ">
        ⚠️ Developer tools not allowed
      </div>
    `;
    
    if (window.Telegram?.WebApp) {
      window.Telegram.WebApp.close();
    }
    
    setTimeout(() => {
      window.location.reload();
    }, 2000);
  }

  public destroy(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
    
    Object.keys(this.originalConsole).forEach(method => {
      console[method] = this.originalConsole[method];
    });
  }
}

export const initConsoleProtection = () => {
  if (typeof window !== 'undefined') {
    ConsoleProtection.getInstance();
  }
};