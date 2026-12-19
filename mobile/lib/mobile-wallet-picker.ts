export type MobileWalletChoice = 'wallet_connect' | 'albedo' | 'xbull';

const OPTIONS: Array<{
    id: MobileWalletChoice;
    name: string;
    detail: string;
}> = [
    {
        id: 'wallet_connect',
        name: 'WalletConnect',
        detail: 'Open LOBSTR, Freighter, or another wallet app',
    },
    {
        id: 'albedo',
        name: 'Albedo',
        detail: 'Sign in with Albedo',
    },
    {
        id: 'xbull',
        name: 'xBull',
        detail: 'Connect with xBull',
    },
];

function ensurePickerStyles() {
    if (document.getElementById('gate-mobile-wallet-picker-style')) return;
    const style = document.createElement('style');
    style.id = 'gate-mobile-wallet-picker-style';
    style.textContent = `
      #gate-mobile-wallet-picker{position:fixed;inset:0;z-index:10070;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.72);padding:max(16px,env(safe-area-inset-top)) 16px max(16px,env(safe-area-inset-bottom))}
      .gate-mobile-wallet-sheet{width:min(100%,420px);background:#111;border:1px solid rgba(255,255,255,.12);color:#fff;padding:16px}
      .gate-mobile-wallet-header{display:flex;align-items:center;justify-content:space-between;gap:12px}
      .gate-mobile-wallet-header h2{margin:0;font-size:16px;letter-spacing:.16em;text-transform:uppercase}
      .gate-mobile-wallet-close{width:40px;height:40px;border:0;background:transparent;color:#fff;font-size:28px;line-height:1}
      .gate-mobile-wallet-hint{margin:10px 0 14px;color:rgba(255,255,255,.55);font-size:13px;line-height:1.4}
      .gate-mobile-wallet-list{display:grid;gap:8px}
      .gate-mobile-wallet-option{display:grid;gap:4px;width:100%;min-height:56px;padding:12px 14px;border:1px solid rgba(255,255,255,.14);background:#0a0a0a;color:#fff;text-align:left}
      .gate-mobile-wallet-option span{color:rgba(255,255,255,.5);font-size:12px}
      w3m-modal,w3m-modal.open{z-index:10080 !important}
    `;
    document.head.append(style);
}

/** Phone browsers cannot use desktop extensions. Show only wallets that can connect. */
export function pickMobileWallet(opts?: {
    includeWalletConnect?: boolean;
}): Promise<MobileWalletChoice> {
    if (typeof document === 'undefined') {
        return Promise.reject(new Error('Wallet picker is only available in the browser.'));
    }

    ensurePickerStyles();
    const includeWalletConnect = opts?.includeWalletConnect !== false;
    const choices = OPTIONS.filter((item) => includeWalletConnect || item.id !== 'wallet_connect');

    return new Promise((resolve, reject) => {
        document.getElementById('gate-mobile-wallet-picker')?.remove();

        const overlay = document.createElement('div');
        overlay.id = 'gate-mobile-wallet-picker';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'Connect Wallet');

        const sheet = document.createElement('div');
        sheet.className = 'gate-mobile-wallet-sheet';

        const header = document.createElement('div');
        header.className = 'gate-mobile-wallet-header';
        const title = document.createElement('h2');
        title.textContent = 'Connect Wallet';
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'gate-mobile-wallet-close';
        close.setAttribute('aria-label', 'Close');
        close.textContent = '×';
        header.append(title, close);

        const hint = document.createElement('p');
        hint.className = 'gate-mobile-wallet-hint';
        hint.textContent = 'Choose a wallet that can connect on this phone.';

        const list = document.createElement('div');
        list.className = 'gate-mobile-wallet-list';

        const finish = (choice?: MobileWalletChoice) => {
            overlay.remove();
            if (choice) resolve(choice);
            else reject(new Error('Wallet connection cancelled.'));
        };

        for (const item of choices) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'gate-mobile-wallet-option';
            button.innerHTML = `<strong>${item.name}</strong><span>${item.detail}</span>`;
            button.addEventListener('click', () => finish(item.id));
            list.append(button);
        }

        close.addEventListener('click', () => finish());
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) finish();
        });

        sheet.append(header, hint, list);
        overlay.append(sheet);
        document.body.append(overlay);
    });
}

export function isLikelyMobileDevice(): boolean {
    if (typeof navigator === 'undefined') return false;
    return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}
