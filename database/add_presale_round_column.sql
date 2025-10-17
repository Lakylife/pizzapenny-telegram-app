-- Add presale_round column to presale_purchases table
ALTER TABLE presale_purchases 
ADD COLUMN presale_round INT DEFAULT 1 AFTER status,
ADD INDEX idx_presale_round (presale_round);

-- Update existing records to round 1 if not set
UPDATE presale_purchases 
SET presale_round = 1 
WHERE presale_round IS NULL;