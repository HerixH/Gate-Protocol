import { useEffect } from 'react';

export function EventMap({
    html,
    onSelectEvent,
}: {
    html: string;
    onSelectEvent?: (id: string) => void;
}) {
    useEffect(() => {
        const onMessage = (event: MessageEvent) => {
            const data = event.data as { type?: string; id?: string } | undefined;
            if (data?.type === 'gate-event' && data.id) onSelectEvent?.(data.id);
        };
        window.addEventListener('message', onMessage);
        return () => window.removeEventListener('message', onMessage);
    }, [onSelectEvent]);

    return (
        <iframe
            key={html}
            title="Events near me"
            srcDoc={html}
            style={{ width: '100%', height: 280, border: '1px solid rgba(255,255,255,0.12)', background: '#111' }}
        />
    );
}
