-- Add pizzas_collected field to game_sessions table
-- This field will store the number of pizzas collected during Pizza Collector game

ALTER TABLE game_sessions 
ADD COLUMN pizzas_collected INT DEFAULT 0 
AFTER tokens_earned;

-- Update existing records to have 0 pizzas collected (default)
UPDATE game_sessions 
SET pizzas_collected = 0 
WHERE pizzas_collected IS NULL;