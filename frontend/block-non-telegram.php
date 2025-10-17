<?php
// Script to block access to non-Telegram users

// Function to check if the request is coming from Telegram
function isFromTelegram() {
    // Check for Telegram's user agent
    if (isset($_SERVER['HTTP_USER_AGENT']) && strpos($_SERVER['HTTP_USER_AGENT'], 'TelegramWebApp') !== false) {
        return true;
    }
    
    // Check for Telegram's referer
    if (isset($_SERVER['HTTP_REFERER']) && strpos($_SERVER['HTTP_REFERER'], 'telegram.org') !== false) {
        return true;
    }
    
    // Check for Telegram's initData parameter (most reliable)
    if (isset($_GET['tgWebAppData']) || isset($_GET['tgWebAppStartParam'])) {
        return true;
    }
    
    // Not from Telegram
    return false;
}

// If not from Telegram, show the "Telegram only" page and exit
if (!isFromTelegram()) {
    header('Content-Type: text/html');
    echo file_get_contents('telegram-only.html');
    exit;
}

// Otherwise, continue to the requested page
// This would be handled by passing control back to the web server
// but we'll include the main index.html file directly
readfile('index.html');
?>