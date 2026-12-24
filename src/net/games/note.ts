export const toast2 = (s: string) => { const e = document.querySelector('#ui .toast'); if (!e) return; e.textContent = s; e.classList.add('on'); setTimeout(() => e.classList.remove('on'), 2600); };
