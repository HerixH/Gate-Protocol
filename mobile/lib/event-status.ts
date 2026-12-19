export type EventStatus = 'upcoming' | 'ongoing' | 'past';

export function getEventStatus(date: string, endDate?: string): EventStatus {
    if (!date) return 'upcoming';
    const now = new Date();
    const isoTrim = String(date).trim();

    if (/^\d{4}-\d{2}-\d{2}$/.test(isoTrim)) {
        const [y, m, d] = isoTrim.split('-').map(Number);
        const eventDayStart = new Date(y, m - 1, d).getTime();
        const eventDayEnd = new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
        if (now.getTime() < eventDayStart) return 'upcoming';
        if (now.getTime() <= eventDayEnd) return 'ongoing';
        return 'past';
    }

    const start = new Date(date);
    if (Number.isNaN(start.getTime())) return 'upcoming';

    if (endDate) {
        const end = new Date(endDate);
        if (now < start) return 'upcoming';
        if (now <= end) return 'ongoing';
        return 'past';
    }

    const startDayEnd = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 23, 59, 59, 999);
    if (now < start) return 'upcoming';
    if (now <= startDayEnd) return 'ongoing';
    return 'past';
}

export function isPast(date: string, endDate?: string) {
    return getEventStatus(date, endDate) === 'past';
}
