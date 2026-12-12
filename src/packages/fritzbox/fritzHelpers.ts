import type { FritzCallDirection, FritzHostDevice } from '@/packages/fritzbox/api';
import type { TileSize } from '@/types/dashboard';

export type FritzDeviceFilterMode = 'all' | 'online' | 'wlan' | 'lan' | 'guest';
export type FritzCallFilterMode = 'all' | 'missed' | 'incoming' | 'outgoing';

export function parseFritzTileDimensions(tileSize: TileSize): {
    columns: number;
    rows: number;
} {
    const [columnsRaw, rowsRaw] = tileSize.split('x');
    return {
        columns: Number.parseInt(columnsRaw || '2', 10) || 2,
        rows: Number.parseInt(rowsRaw || '2', 10) || 2,
    };
}

export function formatFritzUptime(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds <= 0) {
        return '—';
    }
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (days > 0) {
        return `${days}d ${hours}h`;
    }
    if (hours > 0) {
        return `${hours}h ${minutes}m`;
    }
    return `${Math.max(1, minutes)}m`;
}

export function formatFritzCallDuration(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds <= 0) {
        return '—';
    }
    const totalMinutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    if (totalMinutes >= 60) {
        const hours = Math.floor(totalMinutes / 60);
        const minutes = totalMinutes % 60;
        return `${hours}:${String(minutes).padStart(2, '0')}h`;
    }
    return `${totalMinutes}:${String(remainingSeconds).padStart(2, '0')}`;
}

export function formatFritzBytes(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0) {
        return '0 GB';
    }
    const terabytes = bytes / 1_000_000_000_000;
    if (terabytes >= 1) {
        return `${terabytes.toFixed(2)} TB`;
    }
    const gigabytes = bytes / 1_000_000_000;
    if (gigabytes >= 1) {
        return `${gigabytes.toFixed(1)} GB`;
    }
    const megabytes = bytes / 1_000_000;
    return `${megabytes.toFixed(0)} MB`;
}

export function formatFritzIpAddress(ipAddress: string, maskPublicIp: boolean): string {
    const trimmed = ipAddress.trim();
    if (!trimmed) {
        return '—';
    }
    if (!maskPublicIp) {
        return trimmed;
    }
    const octets = trimmed.split('.');
    if (octets.length === 4) {
        return `${octets[0]}.${octets[1]}.•••.•••`;
    }
    return trimmed.slice(0, 12) + '•••';
}

export function computeThroughputPercent(currentMbps: number, maximumMbps: number): number {
    if (!Number.isFinite(currentMbps) || !Number.isFinite(maximumMbps) || maximumMbps <= 0) {
        return 0;
    }
    return Math.max(0, Math.min(100, Math.round((currentMbps / maximumMbps) * 100)));
}

export function getNextFritzDeviceFilter(current: FritzDeviceFilterMode): FritzDeviceFilterMode {
    const order: FritzDeviceFilterMode[] = ['all', 'online', 'wlan', 'lan', 'guest'];
    const currentIndex = order.indexOf(current);
    return order[(currentIndex + 1) % order.length];
}

export function filterFritzHostDevices(
    devices: FritzHostDevice[],
    filterMode: FritzDeviceFilterMode,
): FritzHostDevice[] {
    switch (filterMode) {
        case 'online':
            return devices.filter((device) => device.active);
        case 'wlan':
            return devices.filter((device) => device.interfaceType === 'WLAN');
        case 'lan':
            return devices.filter((device) => device.interfaceType === 'LAN');
        case 'guest':
            return devices.filter((device) => device.guest || device.interfaceType === 'Guest');
        default:
            return devices;
    }
}

export function getNextFritzCallFilter(current: FritzCallFilterMode): FritzCallFilterMode {
    const order: FritzCallFilterMode[] = ['all', 'missed', 'incoming', 'outgoing'];
    const currentIndex = order.indexOf(current);
    return order[(currentIndex + 1) % order.length];
}

export function filterFritzCallEntries<T extends { direction: FritzCallDirection }>(
    calls: T[],
    filterMode: FritzCallFilterMode,
): T[] {
    switch (filterMode) {
        case 'missed':
            return calls.filter(
                (entry) => entry.direction === 'missed' || entry.direction === 'rejected',
            );
        case 'incoming':
            return calls.filter((entry) => entry.direction === 'incoming');
        case 'outgoing':
            return calls.filter((entry) => entry.direction === 'outgoing');
        default:
            return calls;
    }
}
