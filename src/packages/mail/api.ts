import { MOCK_MAILS } from '@/packages/mail/mock';
import { mutateWidgetEndpoint, requestWidgetEndpoint } from '@/services/widgetClient';
import type { MailItem } from '@/types/dashboard';

export function fetchImapInbox(
    params: { host: string; port: number; folder: string },
    signal?: AbortSignal,
): Promise<MailItem[]> {
    return requestWidgetEndpoint<MailItem[]>({
        endpoint: '/api/mail/inbox',
        query: {
            host: params.host,
            port: params.port,
            folder: params.folder,
        },
        signal,
        requiresCredentials: true,
        mockDelayMs: 920,
        mockResolver: () => MOCK_MAILS.map((m) => ({ ...m })),
    });
}

export function toggleMailReadStatus(
    params: { folder: string; mailId: number; unread: boolean },
    signal?: AbortSignal,
): Promise<{ id: number; unread: boolean }> {
    return mutateWidgetEndpoint<{ id: number; unread: boolean }, typeof params>({
        endpoint: `/api/mail/messages/${params.mailId}/read`,
        method: 'PATCH',
        body: params,
        signal,
        requiresCredentials: true,
        mockDelayMs: 140,
        mockResolver: () => ({
            id: params.mailId,
            unread: params.unread,
        }),
    });
}
