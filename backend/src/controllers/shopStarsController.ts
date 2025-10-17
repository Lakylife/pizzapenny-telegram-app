// backend/src/controllers/shopStarsController.ts
import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { getConnection } from '../config/database';
import { RowDataPacket, ResultSetHeader } from 'mysql2';
import { telegramStarsService } from '../services/telegramStarsService';

interface CreateListingRequest extends AuthRequest {
  body: {
    amount: number;
    price_stars: number;
    paymentUrl?: string;
  };
}

interface PurchaseRequest extends AuthRequest {
  body: {
    listing_id: number;
    payment_url?: string;
  };
}

export async function getMarketStatsStars(req: Request, res: Response): Promise<Response> {
  const connection = await getConnection();
  
  try {
    const [stats] = await connection.execute<RowDataPacket[]>(`
      SELECT 
        COUNT(*) as total_listings,
        SUM(amount) as total_volume,
        AVG(price_per_token) as average_price,
        MIN(price_per_token) as lowest_price,
        MAX(price_per_token) as highest_price,
        (
          SELECT AVG(price_per_token) 
          FROM token_listings_stars 
          WHERE created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)
        ) as avg_price_24h
      FROM token_listings_stars
      WHERE status = 'active'
    `);

    const currentAvg = stats[0].average_price || 0;
    const previousAvg = stats[0].avg_price_24h || currentAvg;
    const priceChange24h = previousAvg ? ((currentAvg - previousAvg) / previousAvg) * 100 : 0;

    return res.json({
      total_volume: stats[0].total_volume || 0,
      total_listings: stats[0].total_listings || 0,
      average_price: stats[0].average_price || 0,
      lowest_price: stats[0].lowest_price || 0,
      highest_price: stats[0].highest_price || 0,
      price_change_24h: priceChange24h
    });
  } catch (error) {
    console.error('Get market stats error:', error);
    return res.status(500).json({ message: 'Failed to fetch market stats' });
  }
}

export async function getListingsStars(req: Request, res: Response): Promise<Response> {
  const connection = await getConnection();
  const { sort = 'newest', search = '' } = req.query;
  
  try {
    let orderClause = 'ORDER BY l.created_at DESC';
    if (sort === 'price') {
      orderClause = 'ORDER BY l.price_per_token ASC';
    } else if (sort === 'amount') {
      orderClause = 'ORDER BY l.amount DESC';
    }

    let whereClause = 'WHERE l.status = \'active\'';
    const queryParams: any[] = [];

    if (search) {
      whereClause += ' AND u.username LIKE ?';
      queryParams.push(`%${search}%`);
    }

    const [listings] = await connection.execute<RowDataPacket[]>(`
      SELECT 
        l.id,
        l.seller_id,
        u.username as seller_username,
        u.avatar as seller_avatar,
        u.level as seller_level,
        u.is_premium as seller_is_premium,
        l.amount,
        l.price_stars,
        l.price_per_token,
        l.status,
        l.created_at,
        l.updated_at
      FROM token_listings_stars l
      JOIN users u ON l.seller_id = u.id
      ${whereClause}
      ${orderClause}
    `, queryParams);

    return res.json(listings);
  } catch (error) {
    console.error('Get listings error:', error);
    return res.status(500).json({ message: 'Failed to fetch listings' });
  }
}

export async function createListingStars(req: CreateListingRequest, res: Response): Promise<Response> {
  const connection = await getConnection();
  const { amount, price_stars, paymentUrl } = req.body;
  const userId = req.user?.id;
  
  if (!userId) {
    return res.status(401).json({ message: 'Unauthorized' });
  }

  if (amount < 100) {
    return res.status(400).json({ message: 'Minimum listing amount is 100 tokens' });
  }

  if (price_stars < 10) {
    return res.status(400).json({ message: 'Minimum price is 10 Stars' });
  }

  try {
    // Verify listing fee payment (50 Stars)
    const LISTING_FEE_STARS = 50;
    const verification = await telegramStarsService.verifyPayment(paymentUrl, LISTING_FEE_STARS);
    
    if (!verification.verified) {
      return res.status(400).json({ message: 'Listing fee payment not verified' });
    }

    await connection.beginTransaction();

    // Check user balance
    const [users] = await connection.execute<RowDataPacket[]>(
      'SELECT tokens FROM users WHERE id = ?',
      [userId]
    );

    if (users.length === 0 || users[0].tokens < amount) {
      await connection.rollback();
      return res.status(400).json({ message: 'Insufficient tokens' });
    }

    // Deduct tokens from user
    await connection.execute(
      'UPDATE users SET tokens = tokens - ? WHERE id = ?',
      [amount, userId]
    );

    // Create listing
    const pricePerToken = price_stars / amount;
    const [result] = await connection.execute<ResultSetHeader>(
      `INSERT INTO token_listings_stars (seller_id, amount, price_stars, price_per_token, status) 
       VALUES (?, ?, ?, ?, 'active')`,
      [userId, amount, price_stars, pricePerToken]
    );

    await connection.commit();

    return res.json({
      success: true,
      listing_id: result.insertId,
      message: 'Listing created successfully'
    });
  } catch (error) {
    await connection.rollback();
    console.error('Create listing error:', error);
    return res.status(500).json({ message: 'Failed to create listing' });
  }
}

export async function purchaseTokensStars(req: PurchaseRequest, res: Response): Promise<Response> {
  const connection = await getConnection();
  const { listing_id, payment_url } = req.body;
  const buyerId = req.user?.id;
  
  if (!buyerId) {
    return res.status(401).json({ message: 'Unauthorized' });
  }

  try {
    await connection.beginTransaction();

    // Get listing details
    const [listings] = await connection.execute<RowDataPacket[]>(
      'SELECT * FROM token_listings_stars WHERE id = ? AND status = \'active\'',
      [listing_id]
    );

    if (listings.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Listing not found' });
    }

    const listing = listings[0];

    if (listing.seller_id === buyerId) {
      await connection.rollback();
      return res.status(400).json({ message: 'Cannot buy your own listing' });
    }

    // Verify payment
    const verification = await telegramStarsService.verifyPayment(payment_url, listing.price_stars);
    
    if (!verification.verified) {
      await connection.rollback();
      return res.status(400).json({ message: 'Payment not verified' });
    }

    // Calculate fees
    const fee = Math.ceil(listing.price_stars * 0.05); // 5% platform fee in Stars
    const sellerReceivesStars = listing.price_stars - fee;

    // Transfer tokens to buyer
    await connection.execute(
      'UPDATE users SET tokens = tokens + ? WHERE id = ?',
      [listing.amount, buyerId]
    );

    // Record Stars credit for seller (would need a stars_balance field)
    // In production, you'd track Stars balance or convert to tokens/TON
    
    // Update listing status
    await connection.execute(
      'UPDATE token_listings_stars SET status = \'sold\', buyer_id = ?, updated_at = NOW() WHERE id = ?',
      [buyerId, listing_id]
    );

    // Create transaction record
    await connection.execute(
      `INSERT INTO token_transactions_stars (seller_id, buyer_id, listing_id, amount, price_stars, fee_stars, payment_verified, created_at) 
       VALUES (?, ?, ?, ?, ?, ?, true, NOW())`,
      [listing.seller_id, buyerId, listing_id, listing.amount, listing.price_stars, fee]
    );

    await connection.commit();

    return res.json({
      success: true,
      message: 'Purchase completed successfully'
    });
  } catch (error) {
    await connection.rollback();
    console.error('Purchase error:', error);
    return res.status(500).json({ message: 'Failed to complete purchase' });
  }
}

export async function getUserListingsStars(req: AuthRequest, res: Response): Promise<Response> {
  const connection = await getConnection();
  const userId = req.user?.id;
  
  if (!userId) {
    return res.status(401).json({ message: 'Unauthorized' });
  }

  try {
    const [listings] = await connection.execute<RowDataPacket[]>(`
      SELECT 
        l.id,
        l.seller_id,
        u.username as seller_username,
        u.avatar as seller_avatar,
        u.level as seller_level,
        u.is_premium as seller_is_premium,
        l.amount,
        l.price_stars,
        l.price_per_token,
        l.status,
        l.created_at,
        l.updated_at
      FROM token_listings_stars l
      JOIN users u ON l.seller_id = u.id
      WHERE l.seller_id = ?
      ORDER BY l.created_at DESC
    `, [userId]);

    return res.json(listings);
  } catch (error) {
    console.error('Get user listings error:', error);
    return res.status(500).json({ message: 'Failed to fetch your listings' });
  }
}

export async function cancelListingStars(req: AuthRequest, res: Response): Promise<Response> {
  const connection = await getConnection();
  const { listingId } = req.params;
  const userId = req.user?.id;
  
  if (!userId) {
    return res.status(401).json({ message: 'Unauthorized' });
  }

  try {
    await connection.beginTransaction();

    // Get listing details
    const [listings] = await connection.execute<RowDataPacket[]>(
      'SELECT * FROM token_listings_stars WHERE id = ? AND seller_id = ? AND status = \'active\'',
      [listingId, userId]
    );

    if (listings.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Listing not found' });
    }

    const listing = listings[0];

    // Return tokens to seller
    await connection.execute(
      'UPDATE users SET tokens = tokens + ? WHERE id = ?',
      [listing.amount, userId]
    );

    // Update listing status
    await connection.execute(
      'UPDATE token_listings_stars SET status = \'cancelled\', updated_at = NOW() WHERE id = ?',
      [listingId]
    );

    await connection.commit();

    return res.json({
      success: true,
      message: 'Listing cancelled successfully'
    });
  } catch (error) {
    await connection.rollback();
    console.error('Cancel listing error:', error);
    return res.status(500).json({ message: 'Failed to cancel listing' });
  }
}

// Premium purchase with Stars
export async function purchasePremiumStars(req: AuthRequest, res: Response): Promise<Response> {
  const connection = await getConnection();
  
  try {
    const userId = req.user!.id;
    const { plan, paymentUrl } = req.body;

    if (!plan || !paymentUrl) {
      return res.status(400).json({ 
        success: false, 
        message: 'Plan and payment URL required' 
      });
    }

    // Define plan pricing in Stars
    const PREMIUM_PRICING = {
      '1week': { price: 2.5, stars: 125, months: 0.25 },
      '1month': { price: 3, stars: 150, months: 1 },
      '3months': { price: 7.5, stars: 375, months: 3 },
      '6months': { price: 10, stars: 500, months: 6 },
    };

    const selectedPlan = PREMIUM_PRICING[plan as keyof typeof PREMIUM_PRICING];
    if (!selectedPlan) {
      return res.status(400).json({ 
        success: false, 
        message: 'Invalid plan selected' 
      });
    }

    console.log(`[PREMIUM STARS] User ${userId} purchasing ${plan} for ${selectedPlan.stars} Stars`);

    // Verify Stars payment
    const verification = await telegramStarsService.verifyPayment(paymentUrl, selectedPlan.stars);

    if (!verification.verified) {
      return res.status(400).json({ 
        success: false, 
        message: 'Payment verification failed'
      });
    }

    await connection.beginTransaction();

    // Check if user already has premium
    const [user] = await connection.execute<any>(
      'SELECT is_premium, premium_expires FROM users WHERE id = ?',
      [userId]
    );

    // Calculate expiration date
    const now = new Date();
    const currentExpires = user[0].premium_expires ? new Date(user[0].premium_expires) : now;
    const startDate = currentExpires > now ? currentExpires : now;
    
    const expiresAt = new Date(startDate);
    if (selectedPlan.months >= 1) {
      expiresAt.setMonth(expiresAt.getMonth() + selectedPlan.months);
    } else {
      // For 1 week plan
      expiresAt.setDate(expiresAt.getDate() + 7);
    }

    // Update user premium status
    await connection.execute(
      `UPDATE users 
       SET is_premium = true, premium_expires = ?, updated_at = NOW() 
       WHERE id = ?`,
      [expiresAt, userId]
    );

    // Record the transaction
    await connection.execute(
      `INSERT INTO premium_purchases_stars (user_id, plan, price_stars, payment_url, expires_at, payment_verified, created_at) 
       VALUES (?, ?, ?, ?, ?, true, NOW())`,
      [userId, plan, selectedPlan.stars, paymentUrl, expiresAt]
    );

    await connection.commit();

    console.log(`[PREMIUM STARS] Successfully activated premium for user ${userId} until ${expiresAt}`);

    res.json({ 
      success: true, 
      message: 'Premium activated successfully!',
      expires_at: expiresAt,
      plan: plan,
      stars_paid: selectedPlan.stars
    });
  } catch (error) {
    await connection.rollback();
    console.error('[PREMIUM STARS] Error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error during premium purchase' 
    });
  } finally {
    connection.release();
  }
}