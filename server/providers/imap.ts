import dns from 'node:dns/promises';
import net from 'node:net';
import {
    AuthenticationFailure,
    ImapFlow,
    type FetchMessageObject,
    type ListResponse,
    type MessageAddressObject,
    type MessageStructureObject,
} from 'imapflow';
import { simpleParser, type AddressObject, type EmailAddress } from 'mailparser';
import type {
    MailAccountSecurity,
    MailAttachmentSummary,
    MailFilterMode,
    MailItem,
    MailMessageDetail,
} from '../../src/types/dashboard.ts';
import { assertSafeTargetIp } from '../security.ts';
import { sanitizeEmailHtmlToNodes } from '../services/mailHtmlSanitizer.ts';
import { HttpApiError } from './http.ts';

export interface ImapCredentials {
    host: string;
    port: number;
    security: MailAccountSecurity;
    username: string;
    password: string;
    allowSelfSigned: boolean;
}

export interface ImapAccountMeta {
    accountId: string;
    accountName: string;
    accountColor: string;
}

export interface ImapTestResult {
    connected: boolean;
    folders: string[];
    unreadCount: number;
    totalCount: number;
}

export interface ImapFolderMessagesResult {
    folder: string;
    uidValidity: string;
    unreadCount: number;
    totalCount: number;
    messages: MailItem[];
}

const BLOCKED_IMAP_HOSTS = new Set([
    'metadata.google.internal',
    'metadata.goog',
    '169.254.169.254',
    'fd00:ec2::254',
    '0.0.0.0',
]);

const MAX_IMAP_SOURCE_BYTES = 8 * 1024 * 1024;
const MAX_IMAP_HTML_PARSE_BYTES = 512 * 1024;

function normalizeImapHost(rawHost: string): string {
    return rawHost.trim().replace(/^\[|\]$/g, '').replace(/\.+$/, '').toLowerCase();
}

export async function assertSafeImapHost(rawHost: string): Promise<string> {
    if (typeof rawHost !== 'string') {
        throw new HttpApiError(400, 'IMAP-Hostname fehlt.');
    }
    const trimmedHost = rawHost.trim();
    if (!trimmedHost || trimmedHost.length > 255) {
        throw new HttpApiError(400, 'Ungültiger IMAP-Hostname.');
    }
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u0020\u007f/\\@?]/.test(trimmedHost)) {
        throw new HttpApiError(400, 'IMAP-Hostname enthält unzulässige Zeichen.');
    }

    const normalizedHost = normalizeImapHost(trimmedHost);
    if (!normalizedHost || BLOCKED_IMAP_HOSTS.has(normalizedHost)) {
        throw new HttpApiError(403, 'Dieser IMAP-Host ist aus Sicherheitsgründen blockiert.');
    }

    if (net.isIP(normalizedHost) !== 0) {
        try {
            assertSafeTargetIp(normalizedHost);
        } catch (error) {
            throw new HttpApiError(
                403,
                error instanceof Error ? error.message : 'IMAP-Zieladresse ist nicht zulässig.',
            );
        }
        return normalizedHost;
    }

    let resolvedAddresses: Array<{ address: string; family: number }>;
    try {
        resolvedAddresses = await dns.lookup(normalizedHost, { all: true, verbatim: true });
    } catch {
        throw new HttpApiError(502, `IMAP-Host „${normalizedHost}“ konnte nicht aufgelöst werden.`);
    }

    if (!resolvedAddresses || resolvedAddresses.length === 0) {
        throw new HttpApiError(502, `IMAP-Host „${normalizedHost}“ konnte nicht aufgelöst werden.`);
    }

    for (const entry of resolvedAddresses) {
        try {
            assertSafeTargetIp(entry.address);
        } catch (error) {
            throw new HttpApiError(
                403,
                error instanceof Error ? error.message : 'IMAP-Zieladresse ist nicht zulässig.',
            );
        }
    }

    return normalizedHost;
}

function validateFolderName(rawFolder: string | undefined): string {
    const folder = typeof rawFolder === 'string' ? rawFolder.trim() : '';
    if (!folder) {
        return 'INBOX';
    }
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u001f\u007f]/.test(folder) || folder.length > 128) {
        throw new HttpApiError(400, 'Ungültiger IMAP-Ordnername.');
    }
    return folder;
}

function mapImapError(error: unknown, fallbackMessage: string): HttpApiError {
    if (error instanceof HttpApiError) {
        return error;
    }

    if (error instanceof AuthenticationFailure) {
        return new HttpApiError(
            401,
            'IMAP-Anmeldung fehlgeschlagen. Bitte Benutzername und Passwort prüfen.',
        );
    }

    const errorRecord =
        error && typeof error === 'object' ? (error as Record<string, unknown>) : {};
    const code = typeof errorRecord.code === 'string' ? errorRecord.code : '';
    const responseText =
        typeof errorRecord.responseText === 'string' ? errorRecord.responseText : '';
    const rawMessage = error instanceof Error ? error.message : String(error || '');
    const combinedMessage = `${code} ${responseText} ${rawMessage}`.toLowerCase();

    if (
        combinedMessage.includes('authenticationfailed') ||
        combinedMessage.includes('invalid credentials') ||
        combinedMessage.includes('auth') && combinedMessage.includes('fail') ||
        code === 'EAUTH'
    ) {
        return new HttpApiError(
            401,
            'IMAP-Anmeldung fehlgeschlagen. Bitte Benutzername und Passwort prüfen.',
        );
    }

    if (
        code === 'CONNECT_TIMEOUT' ||
        code === 'ETIMEDOUT' ||
        combinedMessage.includes('timeout') ||
        combinedMessage.includes('timed out')
    ) {
        return new HttpApiError(504, 'Zeitüberschreitung bei der Verbindung zum IMAP-Server.');
    }

    if (
        code === 'DEPTH_ZERO_SELF_SIGNED_CERT' ||
        code === 'SELF_SIGNED_CERT_IN_CHAIN' ||
        code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' ||
        code === 'CERT_HAS_EXPIRED' ||
        code === 'ERR_TLS_CERT_ALTNAME_INVALID' ||
        combinedMessage.includes('certificate') ||
        combinedMessage.includes('self signed')
    ) {
        return new HttpApiError(
            502,
            'TLS-Zertifikatsprüfung fehlgeschlagen. Bei selbstsignierten Zertifikaten die Option in den Kontoeinstellungen aktivieren.',
        );
    }

    if (
        combinedMessage.includes('trycreate') ||
        combinedMessage.includes('nonexistent') ||
        combinedMessage.includes("doesn't exist") ||
        combinedMessage.includes('no such mailbox')
    ) {
        return new HttpApiError(404, 'Der angegebene IMAP-Ordner wurde nicht gefunden.');
    }

    if (code === 'ECONNREFUSED' || code === 'ENOTFOUND' || code === 'EHOSTUNREACH') {
        return new HttpApiError(502, 'IMAP-Server ist unter diesem Host/Port nicht erreichbar.');
    }

    return new HttpApiError(502, rawMessage || fallbackMessage);
}

async function withImapClient<T>(
    credentials: ImapCredentials,
    operation: (client: ImapFlow) => Promise<T>,
    fallbackMessage: string,
): Promise<T> {
    const safeHost = await assertSafeImapHost(credentials.host);
    const port = Math.max(1, Math.min(65535, Math.round(credentials.port || 993)));
    const useDirectTls =
        credentials.security === 'tls' || (credentials.security === 'auto' && port === 993);

    const client = new ImapFlow({
        host: safeHost,
        port,
        secure: useDirectTls,
        doSTARTTLS: credentials.security === 'starttls' ? true : undefined,
        tls: {
            rejectUnauthorized: !credentials.allowSelfSigned,
            minVersion: 'TLSv1.2',
        },
        auth: {
            user: credentials.username,
            pass: credentials.password,
        },
        logger: false,
        disableAutoIdle: true,
        connectionTimeout: 10_000,
        greetingTimeout: 8_000,
        socketTimeout: 15_000,
    });

    client.on('error', () => {
        // Errors on active connections reject awaited commands; suppress unhandled EventEmitter crashes.
    });

    try {
        await client.connect();
        return await operation(client);
    } catch (error) {
        throw mapImapError(error, fallbackMessage);
    } finally {
        try {
            if (client.usable) {
                await client.logout();
            } else if (!client.isClosed) {
                client.close();
            }
        } catch {
            try {
                if (!client.isClosed) {
                    client.close();
                }
            } catch {
                // Ignore socket cleanup errors
            }
        }
    }
}

function sortAndDeduplicateFolders(rawList: ListResponse[]): string[] {
    const uniquePaths = new Set<string>();
    for (const entry of rawList) {
        if (entry && typeof entry.path === 'string' && entry.path.trim()) {
            uniquePaths.add(entry.path.trim());
        }
    }
    return Array.from(uniquePaths).sort((left, right) => {
        if (left.toUpperCase() === 'INBOX' && right.toUpperCase() !== 'INBOX') {
            return -1;
        }
        if (right.toUpperCase() === 'INBOX' && left.toUpperCase() !== 'INBOX') {
            return 1;
        }
        return left.localeCompare(right, 'de');
    });
}

function formatEnvelopeSender(
    addresses: MessageAddressObject[] | undefined,
): { sender: string; senderEmail?: string } {
    if (!addresses || addresses.length === 0) {
        return { sender: 'Unbekannter Absender' };
    }
    const primary = addresses[0];
    const displayName = typeof primary.name === 'string' ? primary.name.trim() : '';
    const emailAddress = typeof primary.address === 'string' ? primary.address.trim() : '';
    if (displayName) {
        return {
            sender: displayName,
            ...(emailAddress ? { senderEmail: emailAddress } : {}),
        };
    }
    if (emailAddress) {
        return {
            sender: emailAddress,
            senderEmail: emailAddress,
        };
    }
    return { sender: 'Unbekannter Absender' };
}

function formatMessageTimeLabel(dateValue: Date): string {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const yesterdayStart = todayStart - 24 * 60 * 60 * 1000;
    const messageTimestamp = dateValue.getTime();

    if (messageTimestamp >= todayStart) {
        const hours = String(dateValue.getHours()).padStart(2, '0');
        const minutes = String(dateValue.getMinutes()).padStart(2, '0');
        return `${hours}:${minutes}`;
    }
    if (messageTimestamp >= yesterdayStart) {
        return 'Gestern';
    }
    const day = String(dateValue.getDate()).padStart(2, '0');
    const month = String(dateValue.getMonth() + 1).padStart(2, '0');
    return `${day}.${month}.`;
}

function parseMessageDate(rawDate: Date | string | undefined): Date {
    if (rawDate instanceof Date && !Number.isNaN(rawDate.getTime())) {
        return rawDate;
    }
    if (typeof rawDate === 'string') {
        const parsed = new Date(rawDate);
        if (!Number.isNaN(parsed.getTime())) {
            return parsed;
        }
    }
    return new Date();
}

function bodyStructureHasAttachment(node: MessageStructureObject | undefined): boolean {
    if (!node) {
        return false;
    }

    const contentType = typeof node.type === 'string' ? node.type.toLowerCase() : '';
    const disposition = typeof node.disposition === 'string' ? node.disposition.toLowerCase() : '';
    const filename =
        node.dispositionParameters?.filename ||
        node.parameters?.name ||
        '';

    if (disposition === 'attachment') {
        return true;
    }
    if (
        filename &&
        !contentType.startsWith('multipart/') &&
        contentType !== 'text/plain' &&
        contentType !== 'text/html' &&
        disposition !== 'inline'
    ) {
        return true;
    }

    if (Array.isArray(node.childNodes)) {
        for (const child of node.childNodes) {
            if (bodyStructureHasAttachment(child)) {
                return true;
            }
        }
    }

    return false;
}

function flattenAddressList(
    input: AddressObject | AddressObject[] | undefined,
): string[] {
    if (!input) {
        return [];
    }
    const addressObjects = Array.isArray(input) ? input : [input];
    const formatted: string[] = [];

    const visitAddresses = (entries: EmailAddress[] | undefined) => {
        if (!entries) {
            return;
        }
        for (const entry of entries) {
            if (entry.group && entry.group.length > 0) {
                visitAddresses(entry.group);
                continue;
            }
            const name = entry.name?.trim();
            const address = entry.address?.trim();
            if (name && address) {
                formatted.push(`${name} <${address}>`);
            } else if (address) {
                formatted.push(address);
            } else if (name) {
                formatted.push(name);
            }
        }
    };

    for (const object of addressObjects) {
        visitAddresses(object.value);
    }

    return formatted;
}

export async function testImapConnection(credentials: ImapCredentials): Promise<ImapTestResult> {
    return withImapClient(
        credentials,
        async (client) => {
            const listedFolders = await client.list();
            const folders = sortAndDeduplicateFolders(listedFolders);

            let unreadCount = 0;
            let totalCount = 0;
            try {
                const inboxStatus = await client.status('INBOX', {
                    messages: true,
                    unseen: true,
                });
                if (inboxStatus) {
                    unreadCount =
                        typeof inboxStatus.unseen === 'number' ? inboxStatus.unseen : 0;
                    totalCount =
                        typeof inboxStatus.messages === 'number' ? inboxStatus.messages : 0;
                }
            } catch {
                // Some servers expose localized root folder names; folder list is already verified.
            }

            return {
                connected: true,
                folders,
                unreadCount,
                totalCount,
            };
        },
        'IMAP-Verbindungstest fehlgeschlagen.',
    );
}

export async function listImapFolders(credentials: ImapCredentials): Promise<string[]> {
    return withImapClient(
        credentials,
        async (client) => {
            const listedFolders = await client.list();
            return sortAndDeduplicateFolders(listedFolders);
        },
        'IMAP-Ordner konnten nicht geladen werden.',
    );
}

export async function fetchImapFolderMessages(
    credentials: ImapCredentials,
    accountMeta: ImapAccountMeta,
    options: {
        folder?: string;
        limit: number;
        filterMode: MailFilterMode;
    },
): Promise<ImapFolderMessagesResult> {
    const folder = validateFolderName(options.folder);
    const limit = Math.max(1, Math.min(50, Math.round(options.limit || 10)));

    return withImapClient(
        credentials,
        async (client) => {
            const lock = await client.getMailboxLock(folder, { readOnly: true });
            try {
                const mailbox = client.mailbox;
                const uidValidity = mailbox ? mailbox.uidValidity.toString() : '';
                const totalCount = mailbox ? mailbox.exists : 0;

                const unseenSearchResult = await client.search({ seen: false }, { uid: true });
                const unseenUids = Array.isArray(unseenSearchResult) ? unseenSearchResult : [];
                const unreadCount = unseenUids.length;

                if (totalCount === 0) {
                    return {
                        folder,
                        uidValidity,
                        unreadCount: 0,
                        totalCount: 0,
                        messages: [],
                    };
                }

                const fetchedMessages: FetchMessageObject[] = [];

                if (options.filterMode === 'unread') {
                    if (unseenUids.length === 0) {
                        return {
                            folder,
                            uidValidity,
                            unreadCount: 0,
                            totalCount,
                            messages: [],
                        };
                    }
                    const targetUids = unseenUids.slice(-limit);
                    for await (const message of client.fetch(
                        targetUids,
                        {
                            uid: true,
                            flags: true,
                            envelope: true,
                            internalDate: true,
                            bodyStructure: true,
                        },
                        { uid: true },
                    )) {
                        fetchedMessages.push(message);
                    }
                } else {
                    const startSequence = Math.max(1, totalCount - limit + 1);
                    const sequenceRange = `${startSequence}:${totalCount}`;
                    for await (const message of client.fetch(sequenceRange, {
                        uid: true,
                        flags: true,
                        envelope: true,
                        internalDate: true,
                        bodyStructure: true,
                    })) {
                        fetchedMessages.push(message);
                    }
                }

                const items: MailItem[] = fetchedMessages
                    .map((message) => {
                        const dateValue = parseMessageDate(
                            message.envelope?.date ?? message.internalDate,
                        );
                        const senderInfo = formatEnvelopeSender(message.envelope?.from);
                        const subject =
                            typeof message.envelope?.subject === 'string' &&
                            message.envelope.subject.trim()
                                ? message.envelope.subject.trim()
                                : '(Kein Betreff)';
                        const unread = !(message.flags?.has('\\Seen') ?? false);

                        return {
                            id: message.uid,
                            uid: message.uid,
                            uidValidity,
                            accountId: accountMeta.accountId,
                            accountName: accountMeta.accountName,
                            accountColor: accountMeta.accountColor,
                            folder,
                            sender: senderInfo.sender,
                            ...(senderInfo.senderEmail
                                ? { senderEmail: senderInfo.senderEmail }
                                : {}),
                            subject,
                            time: formatMessageTimeLabel(dateValue),
                            dateIso: dateValue.toISOString(),
                            unread,
                            hasAttachments: bodyStructureHasAttachment(message.bodyStructure),
                        };
                    })
                    .sort((left, right) => {
                        const rightTimestamp = right.dateIso ? Date.parse(right.dateIso) : 0;
                        const leftTimestamp = left.dateIso ? Date.parse(left.dateIso) : 0;
                        if (rightTimestamp !== leftTimestamp) {
                            return rightTimestamp - leftTimestamp;
                        }
                        return (right.uid ?? right.id) - (left.uid ?? left.id);
                    });

                return {
                    folder,
                    uidValidity,
                    unreadCount,
                    totalCount,
                    messages: items,
                };
            } finally {
                lock.release();
            }
        },
        'IMAP-Postfach konnte nicht abgerufen werden.',
    );
}

export async function fetchImapMessageDetail(
    credentials: ImapCredentials,
    accountMeta: ImapAccountMeta,
    options: {
        folder?: string;
        uid: number;
    },
): Promise<MailMessageDetail> {
    const folder = validateFolderName(options.folder);
    const uid = Math.round(options.uid);
    if (!Number.isInteger(uid) || uid <= 0) {
        throw new HttpApiError(400, 'Ungültige E-Mail-UID.');
    }

    return withImapClient(
        credentials,
        async (client) => {
            const lock = await client.getMailboxLock(folder, { readOnly: true });
            try {
                const mailbox = client.mailbox;
                const uidValidity = mailbox ? mailbox.uidValidity.toString() : '';

                let fetchedMessage: FetchMessageObject | null = null;
                for await (const message of client.fetch(
                    [uid],
                    {
                        uid: true,
                        flags: true,
                        envelope: true,
                        internalDate: true,
                        bodyStructure: true,
                        source: { maxLength: MAX_IMAP_SOURCE_BYTES },
                    },
                    { uid: true },
                )) {
                    fetchedMessage = message;
                    break;
                }

                if (!fetchedMessage) {
                    throw new HttpApiError(404, 'E-Mail wurde im Postfach nicht gefunden.');
                }

                const envelopeDate = parseMessageDate(
                    fetchedMessage.envelope?.date ?? fetchedMessage.internalDate,
                );
                const envelopeSender = formatEnvelopeSender(fetchedMessage.envelope?.from);
                const unread = !(fetchedMessage.flags?.has('\\Seen') ?? false);

                if (!fetchedMessage.source || fetchedMessage.source.length === 0) {
                    return {
                        id: fetchedMessage.uid,
                        uid: fetchedMessage.uid,
                        uidValidity,
                        accountId: accountMeta.accountId,
                        accountName: accountMeta.accountName,
                        accountColor: accountMeta.accountColor,
                        folder,
                        sender: envelopeSender.sender,
                        ...(envelopeSender.senderEmail
                            ? { senderEmail: envelopeSender.senderEmail }
                            : {}),
                        subject: fetchedMessage.envelope?.subject?.trim() || '(Kein Betreff)',
                        time: formatMessageTimeLabel(envelopeDate),
                        dateIso: envelopeDate.toISOString(),
                        unread,
                        hasAttachments: bodyStructureHasAttachment(fetchedMessage.bodyStructure),
                        to: [],
                        cc: [],
                        textBody: '',
                        contentNodes: [],
                        hasRemoteImages: false,
                        attachments: [],
                    };
                }

                const parsed = await simpleParser(fetchedMessage.source, {
                    maxHtmlLengthToParse: MAX_IMAP_HTML_PARSE_BYTES,
                    maxHeadSize: MAX_IMAP_HTML_PARSE_BYTES,
                });

                const parsedDate = parseMessageDate(parsed.date ?? envelopeDate);
                const parsedFromList = parsed.from?.value ?? [];
                const primaryFrom = parsedFromList[0];
                const senderName =
                    primaryFrom?.name?.trim() ||
                    primaryFrom?.address?.trim() ||
                    envelopeSender.sender;
                const senderEmail = primaryFrom?.address?.trim() || envelopeSender.senderEmail;

                const htmlContent = typeof parsed.html === 'string' ? parsed.html : '';
                const sanitizedHtml = sanitizeEmailHtmlToNodes(htmlContent);
                const textBody = (parsed.text || '').trim();

                const attachments: MailAttachmentSummary[] = (parsed.attachments || [])
                    .filter(
                        (attachment) =>
                            !attachment.related || attachment.contentDisposition === 'attachment',
                    )
                    .slice(0, 40)
                    .map((attachment) => ({
                        filename: attachment.filename?.trim() || 'Anhang',
                        contentType: attachment.contentType || 'application/octet-stream',
                        size: typeof attachment.size === 'number' ? attachment.size : 0,
                    }));

                const snippet = (sanitizedHtml.plainTextExcerpt || textBody)
                    .replace(/\s+/g, ' ')
                    .trim()
                    .slice(0, 180);

                return {
                    id: fetchedMessage.uid,
                    uid: fetchedMessage.uid,
                    uidValidity,
                    accountId: accountMeta.accountId,
                    accountName: accountMeta.accountName,
                    accountColor: accountMeta.accountColor,
                    folder,
                    sender: senderName,
                    ...(senderEmail ? { senderEmail } : {}),
                    subject:
                        parsed.subject?.trim() ||
                        fetchedMessage.envelope?.subject?.trim() ||
                        '(Kein Betreff)',
                    time: formatMessageTimeLabel(parsedDate),
                    dateIso: parsedDate.toISOString(),
                    unread,
                    hasAttachments:
                        attachments.length > 0 ||
                        bodyStructureHasAttachment(fetchedMessage.bodyStructure),
                    ...(snippet ? { snippet } : {}),
                    to: flattenAddressList(parsed.to),
                    cc: flattenAddressList(parsed.cc),
                    textBody,
                    contentNodes: sanitizedHtml.contentNodes,
                    hasRemoteImages: sanitizedHtml.hasRemoteImages,
                    attachments,
                };
            } finally {
                lock.release();
            }
        },
        'E-Mail-Inhalt konnte nicht geladen werden.',
    );
}

export async function setImapMessageReadFlag(
    credentials: ImapCredentials,
    options: {
        folder?: string;
        uid: number;
        uidValidity?: string;
        unread: boolean;
    },
): Promise<{ id: number; uid: number; uidValidity: string; unread: boolean }> {
    const folder = validateFolderName(options.folder);
    const uid = Math.round(options.uid);
    if (!Number.isInteger(uid) || uid <= 0) {
        throw new HttpApiError(400, 'Ungültige E-Mail-UID.');
    }

    return withImapClient(
        credentials,
        async (client) => {
            const lock = await client.getMailboxLock(folder, { readOnly: false });
            try {
                const mailbox = client.mailbox;
                const currentUidValidity = mailbox ? mailbox.uidValidity.toString() : '';

                if (
                    options.uidValidity &&
                    currentUidValidity &&
                    options.uidValidity !== currentUidValidity
                ) {
                    throw new HttpApiError(
                        409,
                        'Das Postfach wurde zwischenzeitlich aktualisiert. Bitte Posteingang neu laden.',
                    );
                }

                if (options.unread) {
                    await client.messageFlagsRemove(String(uid), ['\\Seen'], { uid: true });
                } else {
                    await client.messageFlagsAdd(String(uid), ['\\Seen'], { uid: true });
                }

                return {
                    id: uid,
                    uid,
                    uidValidity: currentUidValidity,
                    unread: options.unread,
                };
            } finally {
                lock.release();
            }
        },
        'Gelesen-Status konnte nicht aktualisiert werden.',
    );
}
