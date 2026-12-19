const host = globalThis as typeof globalThis & { litIssuedWarnings?: Set<string> };
host.litIssuedWarnings ??= new Set();
host.litIssuedWarnings.add('dev-mode');

export {};

