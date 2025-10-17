-- Enlarge avatar column to accommodate base64 image data
ALTER TABLE users MODIFY COLUMN avatar LONGTEXT;