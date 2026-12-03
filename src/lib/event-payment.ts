/**
 * Ticket payment rules shared by API and UI. No Node/fs — safe for client bundles.
 * Rails: Stellar USDC and Stepay (Base crypto optional for legacy; mobile money removed).
 */

export type TicketPaymentFields = {
    isBlockchain?: boolean;
    ticketPriceUsdc?: number;
    ticketAcceptUsdc?: boolean;
    /** @deprecated Mobile money removed — ignored. */
    ticketAcceptMobileMoney?: boolean;
    /** USDC on Stellar (Horizon-verified). Opt-in; default off for existing events. */
    ticketAcceptStellar?: boolean;
    /** Pay with Stepay checkout. Opt-in. */
    ticketAcceptStepay?: boolean;
};

export function eventAcceptsUsdc(ev: Pick<TicketPaymentFields, 'ticketAcceptUsdc'>): boolean {
    return ev.ticketAcceptUsdc !== false;
}

/** Always false — mobile money rail removed; use Stellar / Stepay. */
export function eventAcceptsMobileMoney(
    _ev: Pick<TicketPaymentFields, 'ticketAcceptMobileMoney'>
): boolean {
    return false;
}

export function eventAcceptsStellar(ev: Pick<TicketPaymentFields, 'ticketAcceptStellar'>): boolean {
    return ev.ticketAcceptStellar === true;
}

export function eventAcceptsStepay(ev: Pick<TicketPaymentFields, 'ticketAcceptStepay'>): boolean {
    return ev.ticketAcceptStepay === true;
}

export function validateEventPaymentConfig(
    event: Partial<TicketPaymentFields> & Pick<TicketPaymentFields, 'isBlockchain'>
):
    | { ok: true }
    | { ok: false; error: string } {
    const price = event.ticketPriceUsdc != null && event.ticketPriceUsdc > 0 ? Number(event.ticketPriceUsdc) : 0;
    if (!(Number.isFinite(price) && price > 0)) return { ok: true };

    const stellarOk = event.ticketAcceptStellar === true;
    const stepayOk = event.ticketAcceptStepay === true;
    if (!stellarOk && !stepayOk) {
        return {
            ok: false,
            error: 'Paid events must enable Stellar and/or Pay with Mobile money.',
        };
    }
    return { ok: true };
}

/** Human-readable ticket price + accepted rails (for organizer/admin UI). */
export function formatEventTicketSummary(
    ev: Pick<
        TicketPaymentFields,
        | 'ticketPriceUsdc'
        | 'isBlockchain'
        | 'ticketAcceptUsdc'
        | 'ticketAcceptMobileMoney'
        | 'ticketAcceptStellar'
        | 'ticketAcceptStepay'
    >
): string {
    const price = ev.ticketPriceUsdc ?? 0;
    if (!(Number.isFinite(price) && price > 0)) return 'Free';
    const rails: string[] = [];
    if (eventAcceptsStellar(ev)) rails.push('Stellar');
    if (eventAcceptsStepay(ev)) rails.push('Mobile money');
    return rails.length ? `Ticket ${price} · ${rails.join(' · ')}` : `Ticket ${price}`;
}

export function isPaidRegistration(status?: string | null): boolean {
    const st = (status ?? '').trim().toLowerCase();
    return st === 'paid_crypto' || st === 'paid_mobile' || st === 'paid_stellar';
}

export function isPendingMobileRegistration(status?: string | null): boolean {
    return (status ?? '').trim().toLowerCase() === 'pending_mobile';
}

export function registrationPaymentLabel(status?: string | null): string {
    const st = (status ?? '').trim().toLowerCase();
    if (st === 'paid_crypto') return 'Crypto (Base)';
    if (st === 'paid_stellar') return 'Crypto (Stellar / Mobile money)';
    if (st === 'paid_mobile') return 'Legacy payment';
    if (st === 'pending_mobile') return 'Legacy payment (unpaid)';
    if (st === 'rejected_mobile') return 'Legacy payment (rejected)';
    if (st && st !== 'none') return st;
    return 'Unpaid';
}
