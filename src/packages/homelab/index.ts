import { homelabSearchProvider } from '@/packages/homelab/searchProvider';
import { HomelabPackageSettings } from '@/packages/homelab/PackageSettings';
import { HomelabIp } from '@/packages/homelab/widgets/HomelabIp/HomelabIp';
import { HomelabIpSettings } from '@/packages/homelab/widgets/HomelabIp/HomelabIpSettings';
import { HomelabPortainer } from '@/packages/homelab/widgets/HomelabPortainer/HomelabPortainer';
import { HomelabPortainerSettings } from '@/packages/homelab/widgets/HomelabPortainer/HomelabPortainerSettings';
import { HomelabProxmox } from '@/packages/homelab/widgets/HomelabProxmox/HomelabProxmox';
import { HomelabProxmoxSettings } from '@/packages/homelab/widgets/HomelabProxmox/HomelabProxmoxSettings';
import { HomelabUptime } from '@/packages/homelab/widgets/HomelabUptime/HomelabUptime';
import { HomelabUptimeSettings } from '@/packages/homelab/widgets/HomelabUptime/HomelabUptimeSettings';
import { BAR_SIZES, CARD_SIZES, MONITOR_SIZES } from '@/services/constants';
import type { DashboardPackageManifest } from '@/types/dashboard';

export const homelabPackageManifest: DashboardPackageManifest = {
    slug: 'homelab',
    name: 'Homelab & Netzwerk',
    icon: 'ph ph-cube',
    description: 'Proxmox-Host-Metriken, Portainer-Container, Dienst-Checks und IP-Anzeige.',
    origin: 'builtin',
    defaultSettings: {
        network: {
            portainerUrl: 'https://192.168.178.105:9000',
            pingSec: 15,
            maskPublicIp: true,
        },
    },
    customDetailUiTypes: ['homelab:uptime'],
    searchProvider: homelabSearchProvider,
    widgets: [
        {
            key: 'cat-proxmox',
            type: 'homelab:proxmox',
            pkg: 'homelab',
            title: 'Proxmox Host-Monitor',
            description: 'CPU, Arbeitsspeicher und Speicherbelegung des Hosts',
            keywords: 'homelab proxmox server cpu ram monitor system',
            icon: 'ph-duotone ph-cpu',
            iconColor: 'text-emerald-500',
            defaultSize: '3x2',
            availableSizes: MONITOR_SIZES,
            detailLabel: 'Host-IP',
            detailValue: '192.168.178.105',
            prodReady: false,
        },
        {
            key: 'cat-portainer',
            type: 'homelab:portainer',
            pkg: 'homelab',
            title: 'Portainer Container',
            description: 'Docker-Container-Status und Schnellsteuerung',
            keywords: 'homelab portainer docker container server',
            icon: 'ph-duotone ph-cube',
            iconColor: 'text-sky-500',
            defaultSize: '2x2',
            availableSizes: CARD_SIZES,
            detailLabel: 'Endpoint-ID',
            detailValue: 'local-docker',
            prodReady: false,
        },
        {
            key: 'cat-services',
            type: 'homelab:uptime',
            pkg: 'homelab',
            title: 'Dienst-Checks',
            description: 'Online-Status und Antwortzeiten überwachter Dienste',
            keywords: 'homelab ping uptime online dienste check monitor',
            icon: 'ph-duotone ph-globe',
            iconColor: 'text-emerald-500',
            defaultSize: '2x1',
            availableSizes: CARD_SIZES,
            detailLabel: 'Timeout (ms)',
            detailValue: '2500',
            prodReady: true,
        },
        {
            key: 'cat-ip',
            type: 'homelab:ip',
            pkg: 'homelab',
            title: 'IP & Standort',
            description: 'Lokale IP-Adresse mit Ein-Klick-Kopierfunktion',
            keywords: 'homelab ip adresse lan netzwerk standort',
            icon: 'ph-duotone ph-map-pin',
            iconColor: 'text-blue-500',
            defaultSize: '2x1',
            availableSizes: BAR_SIZES,
            detailLabel: 'Lokale IP',
            detailValue: '192.168.178.42',
            prodReady: true,
        },
    ],
    PackageSettings: HomelabPackageSettings,
    widgetComponents: {
        'homelab:proxmox': HomelabProxmox,
        'homelab:portainer': HomelabPortainer,
        'homelab:uptime': HomelabUptime,
        'homelab:ip': HomelabIp,
    },
    widgetSettingsComponents: {
        'homelab:proxmox': HomelabProxmoxSettings,
        'homelab:portainer': HomelabPortainerSettings,
        'homelab:uptime': HomelabUptimeSettings,
        'homelab:ip': HomelabIpSettings,
    },
};
