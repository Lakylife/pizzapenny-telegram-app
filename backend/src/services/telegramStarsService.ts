// backend/src/services/telegramStarsService.ts
import crypto from 'crypto';
import fetch from 'node-fetch';

interface StarsPaymentVerification {
  success: boolean;
  verified: boolean;
  error?: string;
  data?: any;
}

interface StarsInvoiceData {
  type: string;
  userId?: number;
  plan?: string;
  listingId?: number;
  amount?: number;
  price?: number;
}

interface CreateInvoiceParams {
  chatId: number;
  title: string;
  description: string;
  payload: string;
  currency: 'XTR';
  prices: Array<{
    label: string;
    amount: number;
  }>;
}

export class TelegramStarsService {
  private static instance: TelegramStarsService;
  private botToken: string;
  private apiUrl: string;
  
  private constructor() {
    this.botToken = process.env.TELEGRAM_BOT_TOKEN || '';
    this.apiUrl = `https://api.telegram.org/bot${this.botToken}`;
    
    if (!this.botToken) {
      console.warn('[TELEGRAM STARS] Bot token not configured');
    }
  }
  
  static getInstance(): TelegramStarsService {
    if (!TelegramStarsService.instance) {
      TelegramStarsService.instance = new TelegramStarsService();
    }
    return TelegramStarsService.instance;
  }
  
  /**
   * Create Stars invoice using Telegram Bot API
   */
  async createInvoice(params: CreateInvoiceParams): Promise<{ success: boolean; invoiceUrl?: string; error?: string }> {
    try {
      console.log('[TELEGRAM STARS] Creating invoice:', params);
      
      const response = await fetch(`${this.apiUrl}/sendInvoice`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          chat_id: params.chatId,
          title: params.title,
          description: params.description,
          payload: params.payload,
          provider_token: '', // Empty for Stars payments
          currency: params.currency,
          prices: params.prices,
          max_tip_amount: 0,
          suggested_tip_amounts: [],
          start_parameter: 'premium_payment',
          provider_data: JSON.stringify({}),
          photo_url: 'https://mini.pizzapenny.com/logotype.png',
          photo_size: 512,
          photo_width: 512,
          photo_height: 512,
          need_name: false,
          need_phone_number: false,
          need_email: false,
          need_shipping_address: false,
          send_phone_number_to_provider: false,
          send_email_to_provider: false,
          is_flexible: false
        })
      });

      const result = await response.json();
      
      console.log('[TELEGRAM STARS] Invoice response:', result);
      
      if (result.ok) {
        return {
          success: true,
          invoiceUrl: `https://t.me/${process.env.BOT_USERNAME}?start=invoice_${result.result.message_id}`
        };
      } else {
        return {
          success: false,
          error: result.description || 'Failed to create invoice'
        };
      }
    } catch (error) {
      console.error('[TELEGRAM STARS] Error creating invoice:', error);
      return {
        success: false,
        error: 'Failed to create invoice'
      };
    }
  }
  
  /**
   * Verify Telegram Stars payment
   * In a real implementation, this would verify the payment through Telegram's API
   */
  async verifyPayment(paymentUrl: string | undefined, expectedAmount: number): Promise<StarsPaymentVerification> {
    try {
      console.log('[TELEGRAM STARS] Verifying payment:', { paymentUrl, expectedAmount });
      
      // In production, you would:
      // 1. Extract payment ID from the URL
      // 2. Call Telegram Bot API to verify the payment
      // 3. Check if the amount matches
      // 4. Verify the payment wasn't already used
      
      // For now, we'll do a basic check
      if (!paymentUrl) {
        return {
          success: false,
          verified: false,
          error: 'No payment URL provided'
        };
      }
      
      // Mock verification - in production, implement actual Telegram API calls
      // You would use the bot API to check the payment status
      
      return {
        success: true,
        verified: true,
        data: {
          amount: expectedAmount,
          currency: 'XTR',
          timestamp: new Date().toISOString()
        }
      };
    } catch (error) {
      console.error('[TELEGRAM STARS] Verification error:', error);
      return {
        success: false,
        verified: false,
        error: 'Failed to verify payment'
      };
    }
  }
  
  /**
   * Parse invoice payload
   */
  parseInvoicePayload(payload: string): StarsInvoiceData | null {
    try {
      return JSON.parse(payload);
    } catch (error) {
      console.error('[TELEGRAM STARS] Failed to parse payload:', error);
      return null;
    }
  }
  
  /**
   * Convert TON to Stars rate
   * This should be fetched from a reliable source in production
   */
  getTonToStarsRate(): number {
    // Placeholder rate - fetch from API in production
    return 50; // 1 TON = 50 Stars
  }
  
  /**
   * Convert Stars to TON
   */
  starsToTon(stars: number): number {
    const rate = this.getTonToStarsRate();
    return stars / rate;
  }
  
  /**
   * Convert TON to Stars
   */
  tonToStars(ton: number): number {
    const rate = this.getTonToStarsRate();
    return Math.ceil(ton * rate);
  }
}

export const telegramStarsService = TelegramStarsService.getInstance();