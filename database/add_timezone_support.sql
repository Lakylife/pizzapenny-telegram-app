-- Přidání timezone sloupce do uživatelů
-- backend/database/add_timezone_support.sql

-- Přidej timezone sloupec do users tabulky
ALTER TABLE users 
ADD COLUMN timezone VARCHAR(50) DEFAULT 'Europe/Prague' AFTER last_sync_at;

-- Aktualizuj existující uživatele s defaultní timezone
UPDATE users 
SET timezone = 'Europe/Prague' 
WHERE timezone IS NULL;