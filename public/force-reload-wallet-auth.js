// Force reload for wallet auth changes - fixed to prevent rate limiting
console.log('Wallet auth changes deployed - timestamp: 1748681341212');

// Only reload once per session to prevent history.replaceState() rate limiting
const reloadKey = 'wallet-auth-reload-1748681341212';
if (!sessionStorage.getItem(reloadKey)) {
  sessionStorage.setItem(reloadKey, 'true');
  
  // Clear any cached data that might interfere
  try {
    localStorage.removeItem('tonconnect-state');
    localStorage.removeItem('wallet-connection');
  } catch (e) {
    // Silent fail
  }
  
  // Simple reload without hash manipulation to avoid rate limiting
  setTimeout(() => {
    window.location.reload();
  }, 100);
}