// The same page is the big screen, or a phone controller when opened from the QR code (#CODE).
const code = location.hash.slice(1).toUpperCase();
const isPhone = /^[A-Z2-9]{5}$/.test(code);
const onPhone = code.startsWith('VS-') && matchMedia('(pointer: coarse) and (max-width: 620px)').matches; // a friend's link needs a laptop
document.getElementById(isPhone ? 'phone' : onPhone ? 'laptop' : 'screen').hidden = false;
if (isPhone) (await import('./phone.js')).start(code);
else if (!onPhone) (await import('./screen.js')).start();
addEventListener('hashchange', () => location.reload());
