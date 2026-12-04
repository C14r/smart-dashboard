import { describe, expect, it } from 'vitest';
import {
    computeThroughputPercent,
    filterFritzCallEntries,
    filterFritzHostDevices,
    formatFritzBytes,
    formatFritzCallDuration,
    formatFritzIpAddress,
    formatFritzUptime,
    getNextFritzCallFilter,
    getNextFritzDeviceFilter,
} from '../src/packages/fritzbox/fritzHelpers.ts';
import { buildQrSvgPath, generateQrMatrix } from '../src/packages/fritzbox/qrCode.ts';

describe('FRITZ!Box helpers and offline QR matrix generator', () => {
    it('formats uptime, duration, bytes, IPs, and throughput utilization', () => {
        expect(formatFritzUptime(0)).toBe('—');
        expect(formatFritzUptime(90061)).toBe('1d 1h');
        expect(formatFritzCallDuration(425)).toBe('7:05');
        expect(formatFritzCallDuration(3720)).toBe('1:02h');
        expect(formatFritzBytes(1_500_000_000)).toBe('1.5 GB');
        expect(formatFritzIpAddress('84.132.45.99', true)).toBe('84.132.•••.•••');
        expect(formatFritzIpAddress('84.132.45.99', false)).toBe('84.132.45.99');
        expect(computeThroughputPercent(50, 250)).toBe(20);
        expect(computeThroughputPercent(300, 250)).toBe(100);
    });

    it('cycles and filters devices and call entries', () => {
        expect(getNextFritzDeviceFilter('online')).toBe('wlan');
        expect(getNextFritzDeviceFilter('guest')).toBe('all');
        expect(getNextFritzCallFilter('all')).toBe('missed');
        expect(getNextFritzCallFilter('outgoing')).toBe('all');

        const filteredDevices = filterFritzHostDevices(
            [
                {
                    identifier: '1',
                    name: 'NAS',
                    ipAddress: '192.168.178.10',
                    macAddress: '00:11:22:33:44:55',
                    active: true,
                    interfaceType: 'LAN',
                    speedMbps: 1000,
                    guest: false,
                    modelName: 'Synology',
                    wakeOnLanSupported: true,
                },
                {
                    identifier: '2',
                    name: 'GuestPhone',
                    ipAddress: '192.168.179.20',
                    macAddress: '00:11:22:33:44:66',
                    active: true,
                    interfaceType: 'Guest',
                    speedMbps: 300,
                    guest: true,
                    modelName: '',
                    wakeOnLanSupported: false,
                },
            ],
            'guest',
        );
        expect(filteredDevices).toHaveLength(1);
        expect(filteredDevices[0].name).toBe('GuestPhone');

        const filteredCalls = filterFritzCallEntries(
            [
                { direction: 'incoming' },
                { direction: 'missed' },
                { direction: 'rejected' },
                { direction: 'outgoing' },
            ],
            'missed',
        );
        expect(filteredCalls).toHaveLength(2);
    });

    it('generates a valid QR matrix with finder patterns and SVG path', () => {
        const matrix = generateQrMatrix('WIFI:T:WPA;S:Heimnetz-Gast;P:SmartDashboard-Guest;;');
        expect(matrix).not.toBeNull();
        expect(matrix?.length).toBeGreaterThanOrEqual(25);
        expect(matrix?.[0][0]).toBe(true);
        expect(matrix?.[0][6]).toBe(true);
        expect(matrix?.[6][0]).toBe(true);
        expect(matrix?.[1][1]).toBe(false);
        expect(matrix?.[3][3]).toBe(true);

        const svgPath = matrix ? buildQrSvgPath(matrix) : '';
        expect(svgPath.startsWith('M0,0h1v1h-1z')).toBe(true);
    });
});
