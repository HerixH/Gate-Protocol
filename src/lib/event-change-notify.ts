import type { Event, OrganizerMutableEventPatch } from '@/lib/events';
import { sendEventUpdateEmail } from '@/lib/email';
import { createEventNotifications } from '@/lib/event-notifications';
import { getRegistrations } from '@/lib/registrations';

function when(iso?: string | null): string {
    if (!iso) return 'not set';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
}

function text(value: unknown): string {
    return String(value ?? '')
        .replace(/\s+/g, ' ')
        .trim();
}

function same(a: unknown, b: unknown): boolean {
    return text(a) === text(b);
}

function shown(value: unknown, empty = 'not set'): string {
    const clean = text(value);
    return clean ? `"${clean}"` : empty;
}

function onOff(value: unknown): string {
    return value === true ? 'on' : 'off';
}

function priceLabel(value: unknown): string {
    const n = Number(value ?? 0);
    return Number.isFinite(n) && n > 0 ? `${n} USDC` : 'free';
}

function capacityLabel(value: unknown): string {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? String(n) : 'unlimited';
}

function changed(label: string, from: string, to: string): string {
    return `${label} changed from ${from} to ${to}.`;
}

export function describeEventChanges(before: Event, after: Event, patch: OrganizerMutableEventPatch): string[] {
    const changes: string[] = [];
    if (patch.name !== undefined && !same(before.name, after.name)) {
        changes.push(changed('Name', shown(before.name), shown(after.name)));
    }
    if (patch.description !== undefined && !same(before.description, after.description)) {
        changes.push(changed('Description', shown(before.description, 'empty'), shown(after.description, 'empty')));
    }
    if (patch.date !== undefined && !same(before.date, after.date)) {
        changes.push(changed('Start time', when(before.date), when(after.date)));
    }
    if (patch.endDate !== undefined && !same(before.endDate, after.endDate)) {
        changes.push(changed('End time', when(before.endDate), when(after.endDate)));
    }
    if (patch.location !== undefined && !same(before.location, after.location)) {
        changes.push(changed('Location', shown(before.location), shown(after.location)));
    }
    if (patch.bannerUrl !== undefined && !same(before.bannerUrl, after.bannerUrl)) {
        const from = before.bannerUrl ? 'the previous image' : 'no image';
        const to = after.bannerUrl ? 'a new image' : 'no image';
        changes.push(changed('Banner', from, to));
    }
    if (patch.maxAttendees !== undefined && !same(before.maxAttendees ?? null, after.maxAttendees ?? null)) {
        changes.push(changed('Capacity', capacityLabel(before.maxAttendees), capacityLabel(after.maxAttendees)));
    }
    if (patch.ticketPriceUsdc !== undefined && !same(before.ticketPriceUsdc ?? 0, after.ticketPriceUsdc ?? 0)) {
        changes.push(changed('Ticket price', priceLabel(before.ticketPriceUsdc), priceLabel(after.ticketPriceUsdc)));
    }
    if (patch.organizerDisplayName !== undefined && !same(before.organizerDisplayName, after.organizerDisplayName)) {
        changes.push(changed('Host name', shown(before.organizerDisplayName), shown(after.organizerDisplayName)));
    }
    if (patch.mobileMoneyInstructions !== undefined && !same(before.mobileMoneyInstructions, after.mobileMoneyInstructions)) {
        changes.push(
            changed(
                'Mobile money instructions',
                shown(before.mobileMoneyInstructions, 'empty'),
                shown(after.mobileMoneyInstructions, 'empty')
            )
        );
    }
    if (patch.isBlockchain !== undefined && Boolean(before.isBlockchain !== false) !== Boolean(after.isBlockchain !== false)) {
        changes.push(
            changed(
                'Registration',
                before.isBlockchain === false ? 'email' : 'wallet',
                after.isBlockchain === false ? 'email' : 'wallet'
            )
        );
    }
    if (patch.ticketAcceptStellar !== undefined && Boolean(before.ticketAcceptStellar) !== Boolean(after.ticketAcceptStellar)) {
        changes.push(changed('Stellar payment', onOff(before.ticketAcceptStellar), onOff(after.ticketAcceptStellar)));
    }
    if (patch.ticketAcceptStepay !== undefined && Boolean(before.ticketAcceptStepay) !== Boolean(after.ticketAcceptStepay)) {
        changes.push(changed('Mobile money', onOff(before.ticketAcceptStepay), onOff(after.ticketAcceptStepay)));
    }
    if (patch.ticketAcceptUsdc !== undefined && Boolean(before.ticketAcceptUsdc !== false) !== Boolean(after.ticketAcceptUsdc !== false)) {
        changes.push(
            changed(
                'USDC payment',
                onOff(before.ticketAcceptUsdc !== false),
                onOff(after.ticketAcceptUsdc !== false)
            )
        );
    }
    if (patch.isVip !== undefined && Boolean(before.isVip) !== Boolean(after.isVip)) {
        changes.push(changed('VIP access', onOff(before.isVip), onOff(after.isVip)));
    }
    if (patch.vipTokenAddress !== undefined && !same(before.vipTokenAddress, after.vipTokenAddress)) {
        changes.push(changed('VIP token', shown(before.vipTokenAddress), shown(after.vipTokenAddress)));
    }
    if (patch.vipMinBalance !== undefined && !same(before.vipMinBalance, after.vipMinBalance)) {
        changes.push(changed('VIP minimum balance', shown(before.vipMinBalance), shown(after.vipMinBalance)));
    }
    if (patch.cancelledAt !== undefined) {
        if (after.cancelledAt && !before.cancelledAt) {
            changes.push(after.cancelReason ? `This event was cancelled: ${after.cancelReason}` : 'This event was cancelled.');
        } else if (!after.cancelledAt && before.cancelledAt) {
            changes.push('This event was restored.');
        }
    }
    return changes;
}

export async function notifyAttendeesOfEventChange(event: Event, changes: string[]): Promise<void> {
    if (!changes.length) return;
    const registrations = await getRegistrations();
    const people = new Map<string, string>();
    for (const row of registrations) {
        if (row.eventId.trim().toLowerCase() !== event.id.trim().toLowerCase()) continue;
        const email = (row.email || '').trim().toLowerCase();
        if (!email.includes('@')) continue;
        if (!people.has(email)) people.set(email, row.name || '');
    }
    if (!people.size) return;

    const title = changes[0] ? `${event.name}: ${changes[0]}` : `${event.name} was updated`;
    const body = changes.join('\n');
    await createEventNotifications(
        [...people.keys()].map((email) => ({
            eventId: event.id,
            email,
            title,
            body,
        }))
    );

    for (const [email, name] of people) {
        await sendEventUpdateEmail({
            to: email,
            attendeeName: name,
            event,
            changes,
        }).catch((error) => {
            console.error('[event-update] email failed', email, error);
        });
    }
}
