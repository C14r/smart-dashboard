import type { ContainerItem, ServiceCheck } from '@/types/dashboard';

export const MOCK_CONTAINERS: ContainerItem[] = [
    { id: 'c1', name: 'traefik', image: 'v3.2', running: true, cpu: '0.4%' },
    { id: 'c2', name: 'homeassistant', image: '2026.11', running: true, cpu: '2.1%' },
    { id: 'c3', name: 'pihole', image: '2026.08', running: true, cpu: '0.2%' },
    { id: 'c4', name: 'paperless-ngx', image: '2.14', running: false, cpu: '0.0%' },
];

export const MOCK_SERVICES: ServiceCheck[] = [
    { name: 'Synology NAS', url: 'nas.home.arpa', online: true, latencyMs: 4 },
    { name: 'Pi-hole DNS', url: 'dns.home.arpa', online: true, latencyMs: 2 },
    { name: 'Blog Prod', url: 'c14r.de', online: true, latencyMs: 28 },
];

export const MOCK_PROXMOX_TELEMETRY = {
    status: 'Online',
    cpuLoad: '18%',
    temperatureC: 42,
    ramUsed: '11.4 GB',
    ssid: 'Home_5G',
};

export const MOCK_NETWORK_IP = {
    fallbackLocalIp: '192.168.178.42',
    publicWanIp: '84.142.19.108',
};
