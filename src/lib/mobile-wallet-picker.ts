'use client';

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

/** Phone browsers cannot use desktop extensions. Show only wallets that can connect. */
export function pickMobileWallet(opts?: {
    includeWalletConnect?: boolean;
}): Promise<MobileWalletChoice> {
    if (typeof document === 'undefined') {
        return Promise.reject(new Error('Wallet picker is only available in the browser.'));
    }

    const includeWalletConnect = opts?.includeWalletConnect !== false;
    const choices = OPTIONS.filter((item) => includeWalletConnect || item.id !== 'wallet_connect');

    return new Promise((resolve, reject) => {
        const existing = document.getElementById('gate-mobile-wallet-picker');
        existing?.remove();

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
