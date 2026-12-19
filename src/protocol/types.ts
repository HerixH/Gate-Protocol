/** Shared contracts for the GATE PROTOCOL stack. */

export type PaymentRail = 'stellar' | 'usdc' | 'stepay' | 'free';

export type TicketLifecycle =
    | 'free'
    | 'quoted'
    | 'paid_stellar'
    | 'paid_crypto'
    | 'pending'
    | 'rejected';

export type AccessMedium = 'qr' | 'nfc';

export type ProtocolLayerId =
    | 'event-engine'
    | 'event-database'
    | 'ticket-engine'
    | 'ticket-state'
    | 'payment-engine'
    | 'stellar-usdc'
    | 'soroban'
    | 'access-engine'
    | 'attendance'
    | 'gate-ai'
    | 'organizer-ai'
    | 'attendee-ai'
    | 'security-ai'
    | 'gate-api';

export type LayerStatus = {
    id: ProtocolLayerId;
    name: string;
    role: string;
    status: 'live' | 'partial';
};

export type PublicEvent = {
    id: string;
    name: string;
    description: string;
    date: string;
    endDate?: string;
    location: string;
    organizer: string;
    organizerDisplayName?: string;
    verificationCode: string;
    attendeeCount: number;
    registrationCount: number;
    maxAttendees?: number;
    ticketPriceUsdc?: number;
    ticketAcceptStellar?: boolean;
    ticketAcceptStepay?: boolean;
    ticketAcceptUsdc?: boolean;
    /** False when guests register with email instead of a wallet. */
    isBlockchain?: boolean;
    bannerUrl?: string;
    isVip?: boolean;
    vipTokenAddress?: string;
    cancelledAt?: string;
};

export type TicketState = {
    eventId: string;
    lifecycle: TicketLifecycle;
    priceUsdc: number;
    rails: PaymentRail[];
    registered: number;
    remaining: number | null;
};

export type AccessCredential = {
    eventId: string;
    medium: AccessMedium;
    code: string;
    payload: string;
};

export type SecurityFinding = {
    code: 'ok' | 'missing_code' | 'unknown_code' | 'cancelled' | 'unregistered' | 'duplicate_payment';
    severity: 'allow' | 'review' | 'block';
    message: string;
};
