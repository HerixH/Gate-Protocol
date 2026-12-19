import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.join(root, '..');
const targets = [
    path.join(projectRoot, 'node_modules/@creit.tech/stellar-wallets-kit/esm/components/shared/button.js'),
    path.join(projectRoot, 'node_modules/@creit.tech/stellar-wallets-kit/script/components/shared/button.js'),
    path.join(projectRoot, 'mobile/node_modules/@creit.tech/stellar-wallets-kit/esm/components/shared/button.js'),
    path.join(projectRoot, 'mobile/node_modules/@creit.tech/stellar-wallets-kit/script/components/shared/button.js'),
];

let patched = 0;
for (const file of targets) {
    if (!fs.existsSync(file)) continue;
    const before = fs.readFileSync(file, 'utf8');
    if (!before.includes('easy-in-out')) continue;
    fs.writeFileSync(file, before.replaceAll('easy-in-out', 'ease-in-out'));
    patched += 1;
}

if (patched) {
    console.log(`Patched stellar-wallets-kit button class in ${patched} file(s).`);
}
