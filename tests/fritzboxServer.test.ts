import { describe, expect, it } from 'vitest';
import {
    decodeXmlEntities,
    escapeXmlText,
    extractSoapFault,
    extractXmlAttribute,
    extractXmlTagBlocks,
    extractXmlTagText,
} from '../server/providers/fritzboxXml.ts';
import {
    normalizeFritzExternalIp,
    normalizeFritzTarget,
    parseFritzDslLinkRatesKbps,
    parseFritzWanConnectionCandidate,
    resolveFritzWanMaxRatesMbps,
    selectBestFritzWanConnection,
    validateMacAddress,
    validateSmartHomeAin,
} from '../server/providers/fritzbox.ts';
import { buildWifiQrPayload } from '../server/services/fritzboxService.ts';

describe('FRITZ!Box XML parser', () => {
    it('escapes and decodes XML entities safely', () => {
        const raw = 'Heimnetz & "Gast" <2.4GHz>';
        const escaped = escapeXmlText(raw);
        expect(escaped).toBe('Heimnetz &amp; &quot;Gast&quot; &lt;2.4GHz&gt;');
        expect(decodeXmlEntities(escaped)).toBe(raw);
        expect(decodeXmlEntities('Temp&#32;&#x20;21&#176;')).toBe('Temp  21°');
    });

    it('extracts namespaced XML tag text, blocks, and attributes', () => {
        const sampleXml = `
            <s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/">
                <s:Body>
                    <u:GetInfoResponse xmlns:u="urn:dslforum-org:service:DeviceInfo:1">
                        <NewModelName>FRITZ!Box 7590</NewModelName>
                        <NewSoftwareVersion><![CDATA[154.07.57]]></NewSoftwareVersion>
                    </u:GetInfoResponse>
                    <devicelist>
                        <device identifier="08761 0123456" functionbitmask="512">
                            <name>Schreibtisch</name>
                        </device>
                        <device identifier="09995 0112233" functionbitmask="64">
                            <name>Wohnzimmer</name>
                        </device>
                    </devicelist>
                </s:Body>
            </s:Envelope>
        `;

        expect(extractXmlTagText(sampleXml, 'NewModelName')).toBe('FRITZ!Box 7590');
        expect(extractXmlTagText(sampleXml, 'NewSoftwareVersion')).toBe('154.07.57');
        expect(extractXmlTagText(sampleXml, 'MissingTag')).toBeNull();

        const deviceBlocks = extractXmlTagBlocks(sampleXml, 'device');
        expect(deviceBlocks).toHaveLength(2);
        expect(extractXmlAttribute(deviceBlocks[0], 'identifier')).toBe('08761 0123456');
        expect(extractXmlAttribute(deviceBlocks[1], 'functionbitmask')).toBe('64');
        expect(extractXmlTagText(deviceBlocks[1], 'name')).toBe('Wohnzimmer');
    });

    it('parses SOAP fault details when present', () => {
        const faultXml = `
            <s:Envelope>
                <s:Body>
                    <s:Fault>
                        <faultcode>s:Client</faultcode>
                        <faultstring>UPnPError</faultstring>
                        <detail>
                            <UPnPError>
                                <errorCode>401</errorCode>
                                <errorDescription>Invalid Action</errorDescription>
                            </UPnPError>
                        </detail>
                    </s:Fault>
                </s:Body>
            </s:Envelope>
        `;

        expect(extractSoapFault(faultXml)).toEqual({
            faultCode: 's:Client',
            faultString: 'UPnPError',
            errorCode: 401,
            errorDescription: 'Invalid Action',
        });
        expect(extractSoapFault('<ok>true</ok>')).toBeNull();
    });
});

describe('FRITZ!Box target and identifier validation', () => {
    it('normalizes local router hostnames and private IPv4 targets', () => {
        const defaultTarget = normalizeFritzTarget('fritz.box');
        expect(defaultTarget.hostname).toBe('fritz.box');
        expect(defaultTarget.useHttps).toBe(false);
        expect(defaultTarget.tr64Port).toBe(49000);
        expect(defaultTarget.ahaBaseUrl).toBe('http://fritz.box');
        expect(defaultTarget.tr64BaseUrl).toBe('http://fritz.box:49000');

        const httpsTarget = normalizeFritzTarget('192.168.178.1', {
            useHttps: true,
            tr64Port: 49443,
        });
        expect(httpsTarget.ahaBaseUrl).toBe('https://192.168.178.1');
        expect(httpsTarget.tr64BaseUrl).toBe('https://192.168.178.1:49443');
    });

    it('blocks loopback, link-local metadata, multicast, and embedded URL credentials', () => {
        expect(() => normalizeFritzTarget('')).toThrow();
        expect(() => normalizeFritzTarget('localhost')).toThrow();
        expect(() => normalizeFritzTarget('127.0.0.1')).toThrow();
        expect(() => normalizeFritzTarget('169.254.169.254')).toThrow();
        expect(() => normalizeFritzTarget('224.0.0.1')).toThrow();
        expect(() => normalizeFritzTarget('[::1]')).toThrow();
        expect(() => normalizeFritzTarget('http://admin:secret@fritz.box')).toThrow();
    });

    it('validates Wake-on-LAN MAC addresses and Smart Home AINs', () => {
        expect(validateMacAddress(' aa:bb:cc:dd:ee:ff ')).toBe('AA:BB:CC:DD:EE:FF');
        expect(() => validateMacAddress('invalid-mac')).toThrow();

        expect(validateSmartHomeAin(' 08761 0123456 ')).toBe('08761 0123456');
        expect(() => validateSmartHomeAin('../etc/passwd')).toThrow();
        expect(() => validateSmartHomeAin('a')).toThrow();
    });

    it('escapes special characters in Wi-Fi QR payloads', () => {
        expect(
            buildWifiQrPayload({
                ssid: 'Guest;Home:Net',
                passphrase: 'pass,word\\123',
                encryption: 'WPA2',
            }),
        ).toBe('WIFI:T:WPA;S:Guest\\;Home\\:Net;P:pass\\,word\\\\123;;');

        expect(
            buildWifiQrPayload({
                ssid: 'OpenGuest',
                passphrase: '',
                encryption: 'nopass',
            }),
        ).toBe('WIFI:T:nopass;S:OpenGuest;;');
    });
});

describe('FRITZ!Box WAN/DSL rate resolution', () => {
    it('parses active WANDSLInterfaceConfig sync rates and ignores inactive lines', () => {
        const upXml = `
            <u:GetInfoResponse xmlns:u="urn:dslforum-org:service:WANDSLInterfaceConfig:1">
                <NewStatus>Up</NewStatus>
                <NewUpstreamCurrRate>22700</NewUpstreamCurrRate>
                <NewDownstreamCurrRate>61700</NewDownstreamCurrRate>
                <NewUpstreamMaxRate>50000</NewUpstreamMaxRate>
                <NewDownstreamMaxRate>109800</NewDownstreamMaxRate>
            </u:GetInfoResponse>
        `;
        expect(parseFritzDslLinkRatesKbps(upXml)).toEqual({
            downCurrKbps: 61700,
            upCurrKbps: 22700,
        });

        const downXml = `
            <u:GetInfoResponse xmlns:u="urn:dslforum-org:service:WANDSLInterfaceConfig:1">
                <NewStatus>NoSignal</NewStatus>
                <NewUpstreamCurrRate>22700</NewUpstreamCurrRate>
                <NewDownstreamCurrRate>61700</NewDownstreamCurrRate>
            </u:GetInfoResponse>
        `;
        expect(parseFritzDslLinkRatesKbps(downXml)).toEqual({
            downCurrKbps: 0,
            upCurrKbps: 0,
        });
    });

    it('prefers Online-Monitor usable rates and actual DSL sync over Layer-1 DSLAM ceilings', () => {
        expect(
            resolveFritzWanMaxRatesMbps({
                layer1DownMaxBits: 109_800_000,
                layer1UpMaxBits: 50_000_000,
                monitorDownMaxMbps: 61.7,
                monitorUpMaxMbps: 22.7,
                dslCurrDownKbps: 109_800,
                dslCurrUpKbps: 50_000,
            }),
        ).toEqual({
            downMaxMbps: 61.7,
            upMaxMbps: 22.7,
        });

        expect(
            resolveFritzWanMaxRatesMbps({
                layer1DownMaxBits: 109_800_000,
                layer1UpMaxBits: 50_000_000,
                monitorDownMaxMbps: 109.8,
                monitorUpMaxMbps: 50,
                dslCurrDownKbps: 61_700,
                dslCurrUpKbps: 22_700,
            }),
        ).toEqual({
            downMaxMbps: 61.7,
            upMaxMbps: 22.7,
        });

        expect(
            resolveFritzWanMaxRatesMbps({
                layer1DownMaxBits: 109_800_000,
                layer1UpMaxBits: 50_000_000,
                dslCurrDownKbps: 61_700,
                dslCurrUpKbps: 22_700,
            }),
        ).toEqual({
            downMaxMbps: 61.7,
            upMaxMbps: 22.7,
        });
    });

    it('uses Online-Monitor rates for Cable/Fiber and falls back to Layer-1 when needed', () => {
        expect(
            resolveFritzWanMaxRatesMbps({
                layer1DownMaxBits: 1_000_000_000,
                layer1UpMaxBits: 1_000_000_000,
                monitorDownMaxMbps: 250,
                monitorUpMaxMbps: 50,
            }),
        ).toEqual({
            downMaxMbps: 250,
            upMaxMbps: 50,
        });

        expect(
            resolveFritzWanMaxRatesMbps({
                layer1DownMaxBits: 109_800_000,
                layer1UpMaxBits: 50_000_000,
            }),
        ).toEqual({
            downMaxMbps: 109.8,
            upMaxMbps: 50,
        });
    });
});

describe('FRITZ!Box external IP resolution', () => {
    it('filters placeholder addresses like 0.0.0.0 and :: while keeping valid IPv4/IPv6', () => {
        expect(normalizeFritzExternalIp('')).toBe('');
        expect(normalizeFritzExternalIp('0.0.0.0')).toBe('');
        expect(normalizeFritzExternalIp('::')).toBe('');
        expect(normalizeFritzExternalIp('not-an-ip')).toBe('');
        expect(normalizeFritzExternalIp(' 87.152.114.88 ')).toBe('87.152.114.88');
        expect(normalizeFritzExternalIp('2003:d4:7f00:1234::1')).toBe('2003:d4:7f00:1234::1');
    });

    it('falls back from unconfigured/empty WANIPConnection to active WANPPPConnection', () => {
        const wanIpUnconfigured = parseFritzWanConnectionCandidate(
            `<u:GetStatusInfoResponse>
                <NewConnectionStatus>Unconfigured</NewConnectionStatus>
                <NewUptime>0</NewUptime>
            </u:GetStatusInfoResponse>`,
            `<u:GetExternalIPAddressResponse>
                <NewExternalIPAddress>0.0.0.0</NewExternalIPAddress>
            </u:GetExternalIPAddressResponse>`,
        );

        const wanPppConnected = parseFritzWanConnectionCandidate(
            `<u:GetStatusInfoResponse>
                <NewConnectionStatus>Connected</NewConnectionStatus>
                <NewUptime>84210</NewUptime>
            </u:GetStatusInfoResponse>`,
            `<u:GetExternalIPAddressResponse>
                <NewExternalIPAddress>91.42.18.77</NewExternalIPAddress>
            </u:GetExternalIPAddressResponse>`,
        );

        expect(selectBestFritzWanConnection([wanIpUnconfigured, wanPppConnected], 'Up')).toEqual({
            connectionStatus: 'Connected',
            externalIp: '91.42.18.77',
            uptimeSeconds: 84210,
        });
    });

    it('falls back to IPv6 for DS-Lite connections when IPv4 is 0.0.0.0', () => {
        const dsLiteCandidate = parseFritzWanConnectionCandidate(
            `<u:GetStatusInfoResponse>
                <NewConnectionStatus>Connected</NewConnectionStatus>
                <NewUptime>12345</NewUptime>
            </u:GetStatusInfoResponse>`,
            `<u:GetExternalIPAddressResponse>
                <NewExternalIPAddress>0.0.0.0</NewExternalIPAddress>
            </u:GetExternalIPAddressResponse>`,
            `<u:X_AVM-DE_GetExternalIPv6AddressResponse>
                <NewExternalIPv6Address>2001:db8:cafe::42</NewExternalIPv6Address>
            </u:X_AVM-DE_GetExternalIPv6AddressResponse>`,
        );

        expect(selectBestFritzWanConnection([dsLiteCandidate], 'Up')).toEqual({
            connectionStatus: 'Connected',
            externalIp: '2001:db8:cafe::42',
            uptimeSeconds: 12345,
        });
    });
});

