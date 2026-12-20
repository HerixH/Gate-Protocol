/** Read a fetch body as JSON. Empty or broken replies throw a short message instead of a parser error. */
export async function readApiJson<T>(res: Response): Promise<T> {
    const text = await res.text();
    if (!text.trim()) {
        throw new Error('The server sent an empty reply. Try again.');
    }
    try {
        return JSON.parse(text) as T;
    } catch {
        throw new Error('The server sent a reply this page could not read. Try again.');
    }
}
