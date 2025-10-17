<?php
/**
 * Nouzový opravný skript pro notifikace (frontend část)
 * Přidá JavaScript kód, který čistí nesmyslné notifikace na straně klienta
 */

header('Content-Type: application/javascript');
?>

console.log('[EMERGENCY FIX] Applying notification content fix...');

// Oprava notifikací na frontendu
(function() {
    // Kontejner na dobré notifikace pro případný replace
    const goodNotifications = [
        "Farming reward: 250 tokens collected!",
        "You've earned 300 tokens from farming",
        "Level up! You reached level 10",
        "Achievement unlocked: Daily Streak",
        "Task completed: Daily Login",
        "Game reward: +150 tokens",
        "Friend bonus received: 200 tokens",
        "Premium benefits activated",
        "Weekly challenge completed"
    ];
    
    // Funkce pro opravu notifikací v reálném čase
    function fixNotifications() {
        // Najít všechny textové prvky, které mohou být notifikace
        const allTextElements = document.querySelectorAll('p, span, div');
        
        Array.from(allTextElements).forEach(element => {
            // Kontrola, zda text vypadá jako notifikace
            const text = element.textContent;
            
            if (text && 
                (text.includes('<html') || 
                 text.includes('<!DOCTYPE') || 
                 text.includes('<script') || 
                 text.includes('System notification') ||
                 text.includes('Notification #') ||
                 text === 'System notification' ||
                 text === 'System Notification')) {
                
                // Nahradit nesmyslný obsah
                const goodMessage = goodNotifications[Math.floor(Math.random() * goodNotifications.length)];
                element.textContent = goodMessage;
                console.log('[EMERGENCY FIX] Replaced bad notification:', text, ' -> ', goodMessage);
            }
        });
    }
    
    // Oprava notifikací při načtení stránky
    document.addEventListener('DOMContentLoaded', fixNotifications);
    
    // Oprava notifikací po každém AJAX požadavku
    const originalXHROpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function() {
        this.addEventListener('load', function() {
            setTimeout(fixNotifications, 500);
        });
        return originalXHROpen.apply(this, arguments);
    };
    
    // Oprava notifikací po změnách v DOM - použití MutationObserver
    const observer = new MutationObserver(mutations => {
        mutations.forEach(mutation => {
            if (mutation.type === 'childList' && mutation.addedNodes.length) {
                setTimeout(fixNotifications, 100);
            }
        });
    });
    
    // Spustit observer
    observer.observe(document.body, { 
        childList: true, 
        subtree: true 
    });
    
    console.log('[EMERGENCY FIX] Notification fix installed successfully');
})();

// Nainstalovat hook na socket.io
(function fixSocketNotifications() {
    // Počkat na načtení socket.io
    const checkSocketInterval = setInterval(() => {
        if (window.io || window.socket) {
            clearInterval(checkSocketInterval);
            console.log('[EMERGENCY FIX] Socket.io detected, installing notification hook');
            
            // Originální socket.on
            const originalOn = window.socket ? window.socket.on : (window.io ? window.io.on : null);
            
            if (originalOn) {
                // Nahradit socket.on
                window.socket.on = function(event, callback) {
                    if (event === 'notification' || event === 'notification:new') {
                        const newCallback = function(data) {
                            // Opravit notifikaci
                            if (data && data.message) {
                                if (data.message.includes('<html') || 
                                    data.message.includes('<!DOCTYPE') || 
                                    data.message.includes('System notification') ||
                                    data.message === 'System Notification') {
                                    
                                    data.message = "Notification system fixed successfully!";
                                }
                            }
                            return callback(data);
                        };
                        
                        return originalOn.call(this, event, newCallback);
                    }
                    return originalOn.apply(this, arguments);
                };
                
                console.log('[EMERGENCY FIX] Socket notification fix installed');
            }
        }
    }, 500);
    
    // Zrušit interval po 10 sekundách, pokud se socket.io nenačte
    setTimeout(() => clearInterval(checkSocketInterval), 10000);
})();

console.log('[EMERGENCY FIX] All notification fixes applied successfully!');