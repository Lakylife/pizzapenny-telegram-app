-- Add presale achievements
INSERT INTO achievements (name, description, icon, reward, category, requirements, max_progress, is_special, is_premium_only) VALUES 
-- Presale achievements
('Early Investor', 'Purchase tokens in the presale', '💸', 1000, 'presale', '{"presale_purchases": 1}', 1, 0, 0),
('Presale Supporter', 'Invest 10 TON in the presale', '🏦', 2500, 'presale', '{"presale_ton": 10}', 10, 0, 0),
('Presale Believer', 'Invest 50 TON in the presale', '🎯', 10000, 'presale', '{"presale_ton": 50}', 50, 0, 0),
('Presale Champion', 'Invest 100 TON in the presale', '🏆', 25000, 'presale', '{"presale_ton": 100}', 100, 0, 0),
('Presale Whale', 'Invest 500 TON in the presale', '🐋', 100000, 'presale', '{"presale_ton": 500}', 500, 1, 0),
('Diamond Hands', 'Invest 1000 TON in the presale', '💎', 250000, 'presale', '{"presale_ton": 1000}', 1000, 1, 0),
('Presale Maximalist', 'Make 5 presale purchases', '🔄', 5000, 'presale', '{"presale_purchases": 5}', 5, 0, 0),
('Round 1 Veteran', 'Participate in presale round 1', '1️⃣', 3000, 'presale', '{"presale_round": 1}', 1, 0, 0),
('Multi-Round Investor', 'Participate in multiple presale rounds', '🎪', 7500, 'presale', '{"presale_rounds": 2}', 2, 0, 0),
('Full Presale Journey', 'Participate in all presale rounds', '🌟', 20000, 'presale', '{"presale_rounds": 4}', 4, 1, 0);