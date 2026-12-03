/**
 * Minimal client for third-party apps.
 * Point `baseUrl` at a GATE PROTOCOL deployment.
 */
export type GateClientOptions = {
    baseUrl: string;
    fetchImpl?: typeof fetch;
};

export function createGateClient(options: GateClientOptions) {
    const base = options.baseUrl.replace(/\/$/, '');
    const fetchImpl = options.fetchImpl ?? fetch;

    async function request<T>(path: string, init?: RequestInit): Promise<T> {
        const response = await fetchImpl(`${base}${path}`, {
            ...init,
            headers: { Accept: 'application/json', ...(init?.headers ?? {}) },
        });
        const body = (await response.json().catch(() => ({}))) as {
            error?: string;
            message?: string;
            security?: { message?: string };
        };
        if (!response.ok) {
            throw new Error(body.security?.message || body.error || body.message || `GATE API ${response.status}`);
        }
        return body as T;
    }

    function get<T>(path: string): Promise<T> {
        return request<T>(path);
    }

    function send<T>(path: string, payload: unknown): Promise<T> {
        return request<T>(path, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });
    }

    return {
        manifest: () => get<unknown>('/api/v1'),
        events: () => get<unknown>('/api/v1/events'),
        event: (id: string) => get<unknown>(`/api/v1/events/${encodeURIComponent(id)}`),
        discover: (query?: string) =>
            get<unknown>(`/api/v1/discover${query ? `?q=${encodeURIComponent(query)}` : ''}`),
        access: (eventId: string, medium: 'qr' | 'nfc' = 'qr') =>
            get<unknown>(`/api/v1/access?eventId=${encodeURIComponent(eventId)}&medium=${medium}`),
        insights: (organizerId?: string) =>
            get<unknown>(
                `/api/v1/insights${organizerId ? `?organizer=${encodeURIComponent(organizerId)}` : ''}`,
            ),
        attendance: (body: { code?: string; wallet?: string; email?: string; eventId?: string }) =>
            send<unknown>('/api/v1/attendance', body),
        verify: (body: { code: string; wallet?: string; email?: string; stellarAddress?: string }) =>
            send<unknown>('/api/v1/verify', body),
        /**
         * Security review, then mint. Throws when attendance blocks the guest.
         * `eventId` is only sent to the review; the mint uses `code`.
         */
        checkIn: async (body: {
            code: string;
            wallet?: string;
            email?: string;
            eventId?: string;
            stellarAddress?: string;
        }) => {
            await send('/api/v1/attendance', body);
            return send<unknown>('/api/v1/verify', {
                code: body.code,
                wallet: body.wallet,
                email: body.email,
                stellarAddress: body.stellarAddress,
            });
        },
        verifyPayment: (body: { eventId: string; rail: 'stellar' | 'usdc'; txHash: string }) =>
            send<unknown>('/api/v1/payments/verify', body),
        /**
         * Create the ticket. For a paid event, call `verifyPayment` first and pass the same hash.
         */
        register: (body: {
            eventId: string;
            email: string;
            name: string;
            wallet?: string;
            paymentTxHash?: string;
            paymentRail?: 'stellar' | 'base';
        }) => send<unknown>('/api/v1/registrations', body),
    };
}
