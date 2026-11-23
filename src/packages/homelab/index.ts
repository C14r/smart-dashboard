import { WIDGET_CATALOG } from '@/services/api';
import type { DashboardPackageManifest } from '@/types/dashboard';
import { HomelabPackageSettings } from '@/packages/homelab/PackageSettings';
import { HomelabIp } from '@/packages/homelab/widgets/HomelabIp/HomelabIp';
import { HomelabIpSettings } from '@/packages/homelab/widgets/HomelabIp/HomelabIpSettings';
import { HomelabPortainer } from '@/packages/homelab/widgets/HomelabPortainer/HomelabPortainer';
import { HomelabPortainerSettings } from '@/packages/homelab/widgets/HomelabPortainer/HomelabPortainerSettings';
import { HomelabProxmox } from '@/packages/homelab/widgets/HomelabProxmox/HomelabProxmox';
import { HomelabProxmoxSettings } from '@/packages/homelab/widgets/HomelabProxmox/HomelabProxmoxSettings';
import { HomelabUptime } from '@/packages/homelab/widgets/HomelabUptime/HomelabUptime';
import { HomelabUptimeSettings } from '@/packages/homelab/widgets/HomelabUptime/HomelabUptimeSettings';

export const homelabPackageManifest: DashboardPackageManifest = {
    slug: 'homelab',
    name: 'Homelab & Netzwerk',
    icon: 'ph ph-cube',
    description: 'Proxmox-Host-Metriken, Portainer-Container, Dienst-Checks und IP-Anzeige.',
    defaultSettings: {
        network: {
            portainerUrl: 'https://192.168.178.105:9000',
            pingSec: 15,
            maskPublicIp: true,
        },
    },
    widgets: WIDGET_CATALOG.filter((item) => item.pkg === 'homelab'),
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
