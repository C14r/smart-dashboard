import { MOCK_MAILS } from '@/packages/mail/mock';
import { mutateWidgetEndpoint, requestWidgetEndpoint } from '@/services/widgetClient';
import type { MailItem } from '@/types/dashboard';

export function fetchImapInbox(
    parameters: { host: string; port: number; folder: string },
    signal?: AbortSignal,
): Promise<MailItem[]> {
    return requestWidgetEndpoint<MailItem[]>({
        endpoint: '/api/mail/inbox',
        query: {
            host: parameters.host,
            port: parameters.port,
            folder: parameters.folder,
        },
        signal,
        requiresCredentials: true,
        mockDelayMs: 920,
        mockResolver: () => MOCK_MAILS.map((m) => ({ ...m })),
    });
}

export function toggleMailReadStatus(
    parameters: { folder: string; mailId: number; unread: boolean },
    signal?: AbortSignal,
): Promise<{ id: number; unread: boolean }> {
    return mutateWidgetEndpoint<{ id: number; unread: boolean }, typeof parameters>({
        endpoint: `/api/mail/messages/${parameters.mailId}/read`,
        method: 'PATCH',
        body: parameters,
        signal,
        requiresCredentials: true,
        mockDelayMs: 140,
        mockResolver: () => ({
            id: parameters.mailId,
            unread: parameters.unread,
        }),
    });
}
