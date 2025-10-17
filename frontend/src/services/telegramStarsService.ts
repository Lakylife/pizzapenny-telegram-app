// frontend/src/services/telegramStarsService.ts

// Declare Telegram WebApp types
declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        initData: string;
        version: string;
        platform: string;
        openInvoice: (url: string, callback?: (status: string) => void) => void;
        onEvent: (event: string, callback: (data: any) => void) => void;
        offEvent: (event: string, callback: (data: any) => void) => void;
        showAlert: (message: string) => void;
      };
    };
  }
}

interface StarsInvoiceParams {
  title: string;
  description: string;
  payload: string;
  currency: 'XTR';
  prices: Array<{
    label: string;
    amount: number; // Amount in Stars
  }>;
  photoUrl?: string;
  photoSize?: number;
  photoWidth?: number;
  photoHeight?: number;
}

export class TelegramStarsService {
  private static instance: TelegramStarsService;
  
  private constructor() {}
  
  static getInstance(): TelegramStarsService {
    if (!TelegramStarsService.instance) {
      TelegramStarsService.instance = new TelegramStarsService();
    }
    return TelegramStarsService.instance;
  }
  
  /**
   * Get Telegram WebApp instance
   */
  private getWebApp() {
    return window.Telegram?.WebApp;
  }
  
  /**
   * Check if Telegram Stars payments are available
   */
  isAvailable(): boolean {
    const webApp = this.getWebApp();
    if (!webApp) {
      console.log('[STARS] Telegram WebApp not available');
      return false;
    }
    
    // Check if we're in Telegram
    const hasInitData = !!webApp.initData;
    const hasVersion = webApp.version && parseFloat(webApp.version) >= 6.10;
    
    console.log('[STARS] Availability check:', {
      hasInitData,
      hasVersion,
      version: webApp.version,
      platform: webApp.platform
    });
    
    return hasInitData;
  }
  
  /**
   * Create and open real Telegram Stars invoice
   */
  async openInvoice(params: StarsInvoiceParams): Promise<{ status: 'paid' | 'cancelled' | 'pending' | 'failed', url?: string }> {
    const webApp = this.getWebApp();
    
    if (!webApp) {
      console.error('[STARS] Telegram WebApp not available');
      return { status: 'failed' };
    }

    try {
      console.log('[STARS] Creating real Telegram Stars invoice:', params);
      
      // Create invoice via backend API
      const response = await fetch('/api/stars/create-invoice', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('authToken')}`
        },
        body: JSON.stringify({
          type: this.getPaymentTypeFromPayload(params.payload),
          plan: this.getPlanFromPayload(params.payload),
          amount: params.prices[0]?.amount
        })
      });

      const result = await response.json();

      if (!result.success) {
        console.error('[STARS] Failed to create invoice:', result.message);
        webApp.showAlert(`Failed to create payment: ${result.message}`);
        return { status: 'failed' };
      }

      console.log('[STARS] Invoice created successfully:', result.invoiceUrl);

      // Open the invoice in Telegram
      if (result.invoiceUrl) {
        // Open invoice URL - this will open the payment dialog in Telegram
        window.open(result.invoiceUrl, '_blank');
        
        // Show success message to user
        webApp.showAlert(
          `Payment invoice created! Please complete the payment of ${params.prices[0]?.amount} Stars in the opened Telegram chat.`
        );
        
        // For now, we'll return pending status
        // In a full implementation, you'd listen for webhook notifications
        return { 
          status: 'pending',
          url: result.invoiceUrl
        };
      } else {
        return { status: 'failed' };
      }
      
    } catch (error) {
      console.error('[STARS] Error creating invoice:', error);
      webApp.showAlert('Failed to create payment invoice. Please try again.');
      return { status: 'failed' };
    }
  }

  /**
   * Extract payment type from payload
   */
  private getPaymentTypeFromPayload(payload: string): string {
    try {
      const data = JSON.parse(payload);
      return data.type || 'premium';
    } catch {
      return 'premium';
    }
  }

  /**
   * Extract plan from payload
   */
  private getPlanFromPayload(payload: string): string {
    try {
      const data = JSON.parse(payload);
      return data.plan || '1month';
    } catch {
      return '1month';
    }
  }
  
  /**
   * Convert TON price to Stars (approximate conversion)
   * 1 TON ≈ 50 Stars (this rate should be fetched from API)
   */
  tonToStars(tonAmount: number): number {
    // This is a placeholder conversion rate
    // In production, fetch the actual rate from your backend
    const STARS_PER_TON = 50;
    return Math.ceil(tonAmount * STARS_PER_TON);
  }
  
  /**
   * Format Stars amount for display
   */
  formatStarsAmount(stars: number): string {
    return `⭐ ${stars.toLocaleString()}`;
  }
}

export const telegramStarsService = TelegramStarsService.getInstance();