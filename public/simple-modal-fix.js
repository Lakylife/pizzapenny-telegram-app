// Simple modal fix - just the essentials
(function() {
    // Fix modal buttons every 500ms
    setInterval(function() {
        // Find all buttons in modals
        document.querySelectorAll('.slideup-modal-content button').forEach(function(btn) {
            btn.style.pointerEvents = 'auto';
            btn.style.zIndex = '999999';
        });
        
        // Find claim button specifically
        document.querySelectorAll('button').forEach(function(btn) {
            if (btn.textContent && (btn.textContent.includes('CLAIM') || btn.textContent.includes('Claim'))) {
                btn.style.pointerEvents = 'auto';
                btn.style.zIndex = '999999';
                btn.onclick = function() {
                    console.log('CLAIM CLICKED!');
                };
            }
        });
    }, 500);
})();