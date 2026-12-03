import { accessEngine } from './access-engine';
import { attendeeAi } from './ai/attendee';
import { organizerAi } from './ai/organizer';
import { securityAi } from './ai/security';
import { attendance } from './attendance';
import { eventDatabase } from './event-database';
import { eventEngine } from './event-engine';
import { paymentEngine } from './payment-engine';
import { sorobanContracts } from './soroban';
import { ticketEngine } from './ticket-engine';
import type { LayerStatus } from './types';

export const PROTOCOL_VERSION = '1.0.0';

const LAYERS: LayerStatus[] = [
    { id: 'event-engine', name: 'Event engine', role: 'Create and look up events', status: 'live' },
    { id: 'event-database', name: 'Event database', role: 'Persist events and registration counts', status: 'live' },
    { id: 'ticket-engine', name: 'Ticket engine', role: 'Price, rails, and ticket lifecycle', status: 'live' },
    { id: 'ticket-state', name: 'Ticket state', role: 'Free, quoted, paid, pending, rejected', status: 'live' },
    { id: 'payment-engine', name: 'Payment engine', role: 'Verify Stellar and USDC settlement', status: 'live' },
    { id: 'stellar-usdc', name: 'Stellar / USDC', role: 'Settlement asset and network', status: 'live' },
    { id: 'soroban', name: 'Soroban contracts', role: 'Non-transferable attendance proof', status: 'partial' },
    { id: 'access-engine', name: 'Access engine', role: 'QR and NFC credentials', status: 'live' },
    { id: 'attendance', name: 'Attendance', role: 'Check-in preview before mint', status: 'live' },
    { id: 'gate-ai', name: 'GATE AI layer', role: 'Organizer, attendee, and security assistants', status: 'live' },
    { id: 'organizer-ai', name: 'Organizer AI', role: 'Analytics, pricing, insights', status: 'live' },
    { id: 'attendee-ai', name: 'Attendee AI', role: 'Discovery and purchase planning', status: 'live' },
    { id: 'security-ai', name: 'Security AI', role: 'Fraud, replay, and abuse checks', status: 'live' },
    { id: 'gate-api', name: 'GATE API / SDK', role: 'HTTP surface for third-party apps', status: 'live' },
];

/** Single entry for the architecture. Third-party apps should call /api/v1. */
export const gate = {
    version: PROTOCOL_VERSION,
    layers: LAYERS,
    events: eventEngine,
    database: eventDatabase,
    tickets: ticketEngine,
    payments: paymentEngine,
    soroban: sorobanContracts,
    access: accessEngine,
    attendance,
    ai: {
        organizer: organizerAi,
        attendee: attendeeAi,
        security: securityAi,
    },
};

export type Gate = typeof gate;
