export const ABOUT = {
    kicker: 'Introduction to GATE PROTOCOL',
    title: 'What is\nGATE PROTOCOL?',
    lead: 'Decentralized attendance verification, ticketing, and event management on the Stellar blockchain.',
    paragraphs: [
        'GATE Protocol is a decentralised attendance verification system built on Stellar. Organisers run events, check-ins, and ticketing in one place, with Stellar and Pay with Mobile money.',
        'Unlike traditional ticketing systems that rely on centralised databases, GATE Protocol uses cryptographic QR codes and smart contracts so every check-in is verifiable, immutable, and owned by the attendee, not the platform.',
    ],
    stats: [
        { label: 'Proof', value: 'On-chain' },
        { label: 'Tickets', value: 'Paid & free' },
        { label: 'Status', value: 'Prototype' },
        { label: 'Available', value: 'Web' },
    ],
    steps: [
        'An organiser creates an event and receives a unique QR verification code.',
        'Attendees connect their wallet and scan the QR code at the event.',
        'The protocol verifies the code on-chain and mints a non-transferable POAP-style token.',
        "The token lives in the attendee's wallet as permanent proof of presence.",
    ],
    payments:
        'One ticket price. Hosts enable Stellar and Pay with Mobile money, and guests pay with Freighter or Mobile money during sign-up.',
    benefits: [
        'Tamper-proof attendance records',
        'On-chain verification',
        'Attendee-owned credentials',
        'Integrated ticketing',
        'Streamlined event management',
        'Blockchain-based trust',
    ],
    architecture: [
        'GATE PROTOCOL',
        'Event engine',
        'Event database',
        'Ticket engine',
        'Ticket state',
        'Payment engine',
        'Stellar / USDC',
        'Soroban contracts',
        'Access engine',
        'QR / NFC',
        'Attendance',
        'Check-in',
        'GATE AI layer',
        'Organizer AI: Event creation, Analytics, Pricing, Insights',
        'Attendee AI: Discovery, Recommendations, Purchasing, Planning',
        'Security AI: Fraud, Risk, Abuse, Detection',
        'GATE API / SDK',
        'Third-party apps',
    ],
};

export const PRIVACY = {
    kicker: 'Legal',
    title: 'Privacy\nPolicy',
    effective: 'Effective: August 1, 2026',
    sections: [
        {
            title: '1. What We Collect',
            body: 'We collect data needed to run event hosting and check-in: public wallet addresses when connected or verified, host email addresses when you request a sign-in code, attendee names and emails you submit at registration, event details you create as a host (including banners and payment instructions), registration and payment status records, and attendance / check-in records. We do not sell personal data.',
        },
        {
            title: '2. On-chain data',
            body: 'Some activity (for example verified crypto ticket payments or on-chain attendance proofs) is recorded on public blockchains. That data is public and may be permanent. By paying or verifying on-chain, you acknowledge that wallet addresses and transaction details can be visible to anyone.',
        },
        {
            title: '3. Off-chain storage',
            body: 'Event metadata, registrations, host session verification state, and related operational data are stored in secure off-chain databases and application infrastructure. Host sign-in uses short-lived codes and signed session cookies so we can confirm you control an email or wallet without storing passwords.',
        },
        {
            title: '4. Cookies and local storage',
            body: 'We use essential cookies for verified host sessions and may use local or session storage for UI state. We do not use advertising pixels or third-party ad analytics as part of the core Protocol product.',
        },
        {
            title: '5. Third-party services',
            body: 'The Protocol may use wallet providers, email delivery services, and cloud infrastructure. Those providers process data under their own terms. On-chain transfers are settled by the relevant networks, not by GATE PROTOCOL as a payment intermediary.',
        },
        {
            title: '6. Data retention',
            body: 'On-chain records generally cannot be deleted. Off-chain event and registration data is retained to operate the product and for host history. You may request deletion of off-chain personal data that is not required to keep the service honest (for example payment uniqueness) by contacting the team via the Developer page.',
        },
        {
            title: '7. Your rights',
            body: 'Depending on your jurisdiction, you may have rights to access, correct, or request deletion of personal data we hold off-chain. Our ability to change or erase public blockchain data is limited or nonexistent.',
        },
    ],
    footer: '© 2026 GATE PROTOCOL. Built on Stellar.',
};

export const TERMS = {
    kicker: 'Legal',
    title: 'Terms of\nService',
    effective: 'Effective: August 1, 2026',
    sections: [
        {
            title: '1. Acceptance of Terms',
            body: 'By accessing or using GATE PROTOCOL (the "Protocol", "we", "us"), including the website and any related app surfaces, you agree to these Terms of Service. If you do not agree, do not use the Protocol. These terms apply to organisers (hosts), attendees, and any other visitor who creates events, registers, pays for tickets, checks in, or otherwise uses the service.',
        },
        {
            title: '2. The Service',
            body: 'GATE PROTOCOL is an event hosting and attendance verification product. Hosts can create events, set capacity, issue check-in codes, manage rosters, and optionally sell tickets. Attendees can register, pay where required, and receive verified proof of presence. Features may include free or paid tickets, Stellar and Pay with Mobile money, QR check-in, and host dashboards. The Protocol is provided for lawful event and community use only.',
        },
        {
            title: '3. Host accounts and verification',
            body: 'To create or manage events as a host, you must verify control of a wallet (by signing a challenge message) and/or an email address (by entering a one-time code we send). Knowing or typing an email alone is not enough. You are responsible for keeping access to that wallet or inbox secure. Anyone who completes verification for your host identity may manage events tied to it.',
        },
        {
            title: '4. Tickets and payments',
            body: 'Hosts may offer free events or paid tickets. For paid tickets, hosts enable Stellar and/or Pay with Mobile money. On-chain payments are verified against the configured treasury and network rules. Crypto transfers that are confirmed on-chain are final and irreversible. GATE PROTOCOL is not a bank, remittance provider, or escrow agent for host payouts unless expressly stated for a specific product feature.',
        },
        {
            title: '5. Organiser responsibilities',
            body: 'Hosts are responsible for accurate event details, lawful ticketing, clear payment options (Stellar), capacity limits, cancelling only upcoming events when appropriate, and handling disputes with their attendees. Soft-cancelled events stop new signups; historical roster data may be retained. Hosts must not use the Protocol for fraud, scams, unlicensed lottery activity, or other illegal events.',
        },
        {
            title: '6. Attendee registration and check-in',
            body: 'Attendees must provide accurate registration details. Registration may be refused when an event is sold out, cancelled, or misconfigured. Check-in uses the event verification flow (for example a QR or code). Proof-of-attendance records, where issued, are designed as non-transferable presence records and do not by themselves grant ownership, equity, or refund rights.',
        },
        {
            title: '7. Wallets and keys',
            body: 'If you use a cryptocurrency wallet with the Protocol, you alone control your private keys. We cannot reverse on-chain transfers, recover lost keys, or undo a signed transaction. You are responsible for network fees, correct destination addresses, and confirming you are on the intended network before paying.',
        },
        {
            title: '8. VIP and optional paid features',
            body: 'Optional paid features (such as VIP imprint flows) may require on-chain payment confirmation. Payments that settle on-chain are final. We are not responsible for failed payments caused by insufficient funds, wrong network, congestion, or user error.',
        },
        {
            title: '9. Acceptable use',
            body: 'You may not abuse the Protocol, attempt to bypass host verification, reuse payment proofs fraudulently, scrape or attack our systems, impersonate another host or attendee, or interfere with other users. We may suspend access to off-chain interfaces where we reasonably believe these terms are violated.',
        },
        {
            title: '10. Disclaimer',
            body: 'The Protocol is provided "as is" without warranties of any kind, express or implied. We do not guarantee uninterrupted uptime, perfect data accuracy, delivery of every email, or permanence of records beyond what the underlying networks and our infrastructure reasonably allow.',
        },
        {
            title: '11. Limitation of liability',
            body: 'To the fullest extent permitted by law, GATE PROTOCOL and its contributors are not liable for indirect, incidental, special, or consequential damages, lost profits, lost tickets, failed check-ins, or losses arising from blockchain network behaviour, third-party wallets, or host-attendee disputes. Your sole remedy for dissatisfaction with the service is to stop using it.',
        },
        {
            title: '12. Changes',
            body: 'We may update these terms from time to time. The effective date at the top of this page will change when we do. Continued use of the Protocol after an update means you accept the revised terms.',
        },
        {
            title: '13. Contact',
            body: 'Questions about these terms can be directed through the channels listed on the Developer page of the Protocol website.',
        },
    ],
};

export const DEVELOPER = {
    title: 'THE DEVELOPER',
    role: 'Protocol Architect',
    version: '1.0.2_STABLE',
    bio: "I'm Herix — a Web3 platform developer specialising in decentralised infrastructure, on-chain identity systems, and blockchain-native user experiences. I build products that don't ask you to trust a database.",
    philosophy:
        '"The best Web3 products feel like magic to the user and read like philosophy to the auditor. I build at both ends of that spectrum."',
    apiLead:
        'Third-party apps talk to the protocol stack at /api/v1. The client lives in src/sdk/gate-client.ts. checkIn reviews the guest, then mints. verifyPayment checks the USDC hash, then register saves the ticket.',
    endpoints: [
        'GET /api/v1',
        'GET /api/v1/events',
        'GET /api/v1/events/:id',
        'GET /api/v1/discover?q=',
        'GET /api/v1/insights',
        'GET /api/v1/access?eventId=&medium=qr|nfc',
        'POST /api/v1/attendance',
        'POST /api/v1/verify',
        'POST /api/v1/payments/verify',
        'POST /api/v1/registrations',
    ],
    support:
        'If my work has brought value to you, consider supporting the build. Every contribution — big or small — helps push the onchain world forward.',
    links: [
        { label: 'X / Twitter', href: 'https://x.com/gatefyprotocol' },
        { label: 'GitHub', href: 'https://github.com/HerixH' },
    ],
};
