// backend/src/controllers/starsController.ts
import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { telegramStarsService } from '../services/telegramStarsService';

interface CreateInvoiceRequest extends AuthRequest {
  body: {
    plan: string;
    type: 'premium' | 'shop_listing' | 'shop_purchase';
    amount?: number;
    listingId?: number;
  };
}

export async function createStarsInvoice(req: CreateInvoiceRequest, res: Response): Promise<Response> {
  try {
    const userId = req.user!.id;
    const telegramId = req.user!.telegram_id;
    const { plan, type, amount, listingId } = req.body;

    if (!telegramId) {
      return res.status(400).json({
        success: false,
        message: 'Telegram ID not found'
      });
    }

    let title: string;
    let description: string;
    let starsAmount: number;
    let payload: any;

    // Configure invoice based on type
    switch (type) {
      case 'premium':
        const PREMIUM_PRICING = {
          '1week': { stars: 125, label: '1 Week' },
          '1month': { stars: 150, label: '1 Month' },
          '3months': { stars: 375, label: '3 Months' },
          '6months': { stars: 500, label: '6 Months' },
        };

        const selectedPlan = PREMIUM_PRICING[plan as keyof typeof PREMIUM_PRICING];
        if (!selectedPlan) {
          return res.status(400).json({
            success: false,
            message: 'Invalid premium plan'
          });
        }

        title = `PizzaPenny Premium - ${selectedPlan.label}`;
        description = `Unlock premium features for ${selectedPlan.label}. Get 3x rewards, zero fees, and exclusive tasks!`;
        starsAmount = selectedPlan.stars;
        payload = {
          type: 'premium',
          plan,
          userId,
          timestamp: Date.now()
        };
        break;

      case 'shop_listing':
        title = 'Create Shop Listing';
        description = `Create a listing for ${amount} PZPNY tokens in the marketplace`;
        starsAmount = 50; // Listing fee
        payload = {
          type: 'shop_listing',
          userId,
          amount,
          timestamp: Date.now()
        };
        break;

      case 'shop_purchase':
        if (!listingId) {
          return res.status(400).json({
            success: false,
            message: 'Listing ID required for purchase'
          });
        }
        
        title = 'Buy PZPNY Tokens';
        description = `Purchase PZPNY tokens from the marketplace`;
        starsAmount = amount || 0;
        payload = {
          type: 'shop_purchase',
          userId,
          listingId,
          timestamp: Date.now()
        };
        break;

      default:
        return res.status(400).json({
          success: false,
          message: 'Invalid payment type'
        });
    }

    // Create invoice via Telegram Bot API
    const invoiceResult = await telegramStarsService.createInvoice({
      chatId: Number(telegramId),
      title,
      description,
      payload: JSON.stringify(payload),
      currency: 'XTR',
      prices: [{
        label: title,
        amount: starsAmount
      }]
    });

    if (!invoiceResult.success) {
      return res.status(500).json({
        success: false,
        message: invoiceResult.error || 'Failed to create invoice'
      });
    }

    console.log(`[STARS INVOICE] Created for user ${userId}:`, {
      type,
      plan,
      starsAmount,
      invoiceUrl: invoiceResult.invoiceUrl
    });

    return res.json({
      success: true,
      invoiceUrl: invoiceResult.invoiceUrl,
      starsAmount,
      title,
      description
    });

  } catch (error) {
    console.error('[STARS INVOICE] Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
}