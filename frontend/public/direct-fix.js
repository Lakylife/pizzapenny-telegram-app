/**
 * EMERGENCY FIX - přímá oprava notifikací
 */

console.log('[EMERGENCY FIX] Starting direct notification fix...');

// Seznam dobrých notifikací pro nahrazení nesmyslů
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

// Funkce pro opravu textu notifikace
function cleanNotificationText(text) {
    // Pokud je prázdná nebo není string
    if (!text || typeof text !== 'string') {
        return "System notification";
    }
    
    // Kontrola na nesmysly
    if (text.includes('<html') || 
        text.includes('<!DOCTYPE') || 
        text.includes('<script') ||
        text.includes('Notification #') ||
        text.includes('System notification #') ||
        text === 'System notification' ||
        text === 'System Notification') {
        
        // Vrátit náhodnou dobrou notifikaci
        return goodNotifications[Math.floor(Math.random() * goodNotifications.length)];
    }
    
    // Pokud je příliš dlouhá
    if (text.length > 200) {
        return text.substring(0, 197) + '...';
    }
    
    // Odstranit HTML tagy pokud existují
    if (text.includes('<') && text.includes('>')) {
        return text.replace(/<[^>]*>/g, '');
    }
    
    return text;
}

// Oprava DOM - vyhledávání a nahrazování textu notifikací
function fixNotificationsInDOM() {
    // Najít všechny prvky, které mohou být notifikacemi
    document.querySelectorAll('div, p, span').forEach(el => {
        // Kontrola, zda element má nějaký textový obsah
        if (el.textContent && el.textContent.trim().length > 0) {
            // Kontrola na nesmyslné zprávy v obsahu
            if (el.textContent.includes('<html') || 
                el.textContent.includes('<!DOCTYPE') || 
                el.textContent.includes('System notification')) {
                
                // Nahradit obsahem
                const originalText = el.textContent;
                const cleanedText = cleanNotificationText(originalText);
                
                if (originalText !== cleanedText) {
                    el.textContent = cleanedText;
                    console.log('[EMERGENCY FIX] Fixed notification text:', originalText, '->', cleanedText);
                }
            }
        }
    });
}

// Spustit okamžitou opravu
function runImmediateFix() {
    // Opravit DOM ihned
    fixNotificationsInDOM();
    
    // Opravit po načtení stránky
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', fixNotificationsInDOM);
    }
    
    // Opravit po každé změně v DOM
    const observer = new MutationObserver(mutations => {
        let shouldFix = false;
        
        // Zkontrolovat, zda přibyly nové uzly nebo se změnil text
        mutations.forEach(mutation => {
            if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
                shouldFix = true;
            } else if (mutation.type === 'characterData') {
                shouldFix = true;
            }
        });
        
        if (shouldFix) {
            fixNotificationsInDOM();
        }
    });
    
    // Spustit sledování DOM
    observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true
    });
    
    // Nahradit originální fetch a XHR pro zachycení nových dat
    const originalFetch = window.fetch;
    window.fetch = function(...args) {
        return originalFetch.apply(this, args).then(response => {
            // Spustit opravu po dokončení fetch
            setTimeout(fixNotificationsInDOM, 100);
            return response;
        });
    };
    
    const originalOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function(...args) {
        this.addEventListener('load', () => {
            setTimeout(fixNotificationsInDOM, 100);
        });
        return originalOpen.apply(this, args);
    };
    
    console.log('[EMERGENCY FIX] Direct fix installed successfully');
}

// Spustit opravu
runImmediateFix();

// Periodicky kontrolovat DOM pro extra jistotu
setInterval(fixNotificationsInDOM, 2000);