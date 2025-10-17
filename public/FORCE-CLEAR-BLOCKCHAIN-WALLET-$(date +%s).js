// Force clear all blockchain wallet data from localStorage
console.log('Clearing all blockchain wallet data...');

// Clear all blockchain wallet related localStorage keys
for (let i = localStorage.length - 1; i >= 0; i--) {
    const key = localStorage.key(i);
    if (key && (key.includes('blockchain_wallet') || key.includes('pzpny_wallet'))) {
        console.log('Removing localStorage key:', key);
        localStorage.removeItem(key);
    }
}

console.log('All blockchain wallet data cleared!');
window.location.reload();