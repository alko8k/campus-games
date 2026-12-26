// The same page is the big screen, or a phone controller when opened from the QR code (#CODE).
const code = location.hash.slice(1).toUpperCase();
const isPhone = /^[A-Z2-9]{5}$/.test(code);
document.getElementById(isPhone ? 'phone' : 'screen').hidden = false;
if (isPhone) (await import('./phone.js')).start(code);
else (await import('./screen.js')).start();
addEventListener('hashchange', () => location.reload());
