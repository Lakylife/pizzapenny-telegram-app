#!/bin/bash
# Reset and rebuild frontend

echo "=== Resetting PizzaPenny Frontend ==="

# 1. Remove script duplication from index.html
echo "1. Fixing index.html issues..."
sed -i 's/<script src="\/ultra-fix\.js"><\/script><script src="\/ultra-fix\.js"><\/script>/<script src="\/ultra-fix\.js"><\/script>/g' /var/www/pizzapenny.com/new_app/frontend/index.html

# 2. Build frontend
echo "2. Rebuilding frontend..."
cd /var/www/pizzapenny.com/new_app/frontend
npm run build

# 3. Fix scripts in build index.html
echo "3. Fixing build/index.html..."
sed -i 's/<script src="\/ultra-fix\.js"><\/script><script src="\/ultra-fix\.js"><\/script>/<script src="\/ultra-fix\.js"><\/script>/g' /var/www/pizzapenny.com/new_app/frontend/build/index.html

# 4. Copy key fix scripts into build directory
echo "4. Copying fix scripts to build..."
cp -f public/ultra-fix.js build/
cp -f public/notification-fix.js build/
cp -f public/direct-fix.js build/

echo "=== Frontend Reset Complete ==="