import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const ALLOWED_ORIGINS = new Set(
    [
        'http://localhost:3000',
        'http://localhost:8081',
        'http://127.0.0.1:3000',
        'http://127.0.0.1:8081',
        'https://gatefy.vercel.app',
        'https://www.gateprotocol.xyz',
        'https://gateprotocol.xyz',
        process.env.NEXT_PUBLIC_SITE_URL,
        process.env.NEXT_PUBLIC_APP_URL,
    ]
        .filter((value): value is string => !!value)
        .map((value) => value.replace(/\/$/, ''))
);

/** Lets the Expo web app on the laptop call the same APIs as the phone. */
export function middleware(request: NextRequest) {
    const headers = corsHeaders(request.headers.get('origin'));
    if (request.method === 'OPTIONS') {
        return new NextResponse(null, { status: 204, headers });
    }
    const res = NextResponse.next();
    for (const [key, value] of Object.entries(headers)) {
        res.headers.set(key, value);
    }
    return res;
}

function corsHeaders(origin: string | null): Record<string, string> {
    const allowed = origin && ALLOWED_ORIGINS.has(origin.replace(/\/$/, '')) ? origin : '';
    return {
        ...(allowed
            ? {
                  'Access-Control-Allow-Origin': allowed,
                  'Access-Control-Allow-Credentials': 'true',
              }
            : {}),
        'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Accept',
        Vary: 'Origin',
    };
}

export const config = {
    matcher: '/api/:path*',
};
