// controllers/shopController.ts
import { Request, Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { getConnection } from '../config/database';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

interface CreateListingRequest extends AuthRequest {
  body: {
    amount: number;
    price: number;
  };
}

interface PurchaseRequest extends AuthRequest {
  body: {
    listing_id: number;
  };
}

export async function getMarketStats(req: Request, res: Response): Promise<Response> {
  const connection = await getConnection();
  
  try {
    const [stats] = await connection.execute<RowDataPacket[]>(`
      SELECT 
        COUNT(*) as total_listings,
        SUM(amount * price_per_token) as total_volume,
        AVG(price_per_token) as average_price,
        MIN(price_per_token) as lowest_price,
        MAX(price_per_token) as highest_price,
        (
          SELECT AVG(price_per_token) 
          FROM token_listings 
          WHERE created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)
        ) as avg_price_24h
      FROM token_listings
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

export async function getListings(req: Request, res: Response): Promise<Response> {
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
        l.price,
        l.price_per_token,
        l.status,
        l.created_at,
        l.updated_at
      FROM token_listings l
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

export async function createListing(req: CreateListingRequest, res: Response): Promise<Response> {
  const connection = await getConnection();
  const { amount, price } = req.body;
  const userId = req.user?.id;
  
  if (!userId) {
    return res.status(401).json({ message: 'Unauthorized' });
  }

  if (amount < 100) {
    return res.status(400).json({ message: 'Minimum listing amount is 100 tokens' });
  }

  if (price < 0.01) {
    return res.status(400).json({ message: 'Price must be greater than 0' });
  }

  try {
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
    const pricePerToken = price / amount;
    const [result] = await connection.execute<ResultSetHeader>(
      `INSERT INTO token_listings (seller_id, amount, price, price_per_token, status) 
       VALUES (?, ?, ?, ?, 'active')`,
      [userId, amount, price, pricePerToken]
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

export async function purchaseTokens(req: PurchaseRequest, res: Response): Promise<Response> {
  const connection = await getConnection();
  const { listing_id } = req.body;
  const buyerId = req.user?.id;
  
  if (!buyerId) {
    return res.status(401).json({ message: 'Unauthorized' });
  }

  try {
    await connection.beginTransaction();

    // Get listing details
    const [listings] = await connection.execute<RowDataPacket[]>(
      'SELECT * FROM token_listings WHERE id = ? AND status = \'active\'',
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

    // Check buyer has enough tokens for purchase price
    const [buyers] = await connection.execute<RowDataPacket[]>(
      'SELECT tokens FROM users WHERE id = ?',
      [buyerId]
    );

    if (buyers.length === 0 || buyers[0].tokens < listing.price) {
      await connection.rollback();
      return res.status(400).json({ message: 'Insufficient tokens' });
    }

    // Transfer tokens: buyer pays seller
    const fee = listing.price * 0.05; // 5% platform fee
    const sellerReceives = listing.price - fee;

    // Deduct from buyer
    await connection.execute(
      'UPDATE users SET tokens = tokens - ? WHERE id = ?',
      [listing.price, buyerId]
    );

    // Add to seller (minus fee)
    await connection.execute(
      'UPDATE users SET tokens = tokens + ? WHERE id = ?',
      [sellerReceives, listing.seller_id]
    );

    // Transfer listed tokens to buyer
    await connection.execute(
      'UPDATE users SET tokens = tokens + ? WHERE id = ?',
      [listing.amount, buyerId]
    );

    // Update listing status
    await connection.execute(
      'UPDATE token_listings SET status = \'sold\', buyer_id = ?, updated_at = NOW() WHERE id = ?',
      [buyerId, listing_id]
    );

    // Create transaction record
    await connection.execute(
      `INSERT INTO token_transactions (seller_id, buyer_id, listing_id, amount, price, fee, created_at) 
       VALUES (?, ?, ?, ?, ?, ?, NOW())`,
      [listing.seller_id, buyerId, listing_id, listing.amount, listing.price, fee]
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

export async function getUserListings(req: AuthRequest, res: Response): Promise<Response> {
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
        l.price,
        l.price_per_token,
        l.status,
        l.created_at,
        l.updated_at
      FROM token_listings l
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

export async function cancelListing(req: AuthRequest, res: Response): Promise<Response> {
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
      'SELECT * FROM token_listings WHERE id = ? AND seller_id = ? AND status = \'active\'',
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
      'UPDATE token_listings SET status = \'cancelled\', updated_at = NOW() WHERE id = ?',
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