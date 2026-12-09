import { dockerCommands, dockerSuggestionProviders } from '@/packages/docker/commands';
import { dockerSearchProvider } from '@/packages/docker/searchProvider';
import { DockerPackageSettings } from '@/packages/docker/PackageSettings';
import { DockerContainers } from '@/packages/docker/widgets/DockerContainers/DockerContainers';
import { DockerContainersSettings } from '@/packages/docker/widgets/DockerContainers/DockerContainersSettings';
import { DockerHost } from '@/packages/docker/widgets/DockerHost/DockerHost';
import { DockerHostSettings } from '@/packages/docker/widgets/DockerHost/DockerHostSettings';
import { DockerStacks } from '@/packages/docker/widgets/DockerStacks/DockerStacks';
import { DockerStacksSettings } from '@/packages/docker/widgets/DockerStacks/DockerStacksSettings';
import { CARD_SIZES, MONITOR_SIZES } from '@/services/constants';
import type { DashboardPackageManifest } from '@/types/dashboard';

export const dockerPackageManifest: DashboardPackageManifest = {
    slug: 'docker',
    name: 'Docker & Portainer',
    icon: 'ph ph-cube',
    description: 'Docker-Container, Compose/Swarm-Stacks und Host-Metriken über Portainer.',
    origin: 'builtin',
    defaultSettings: {
        docker: {
            portainerUrl: 'https://192.168.178.105:9000',
            portainerAuthMode: 'apiKey',
            portainerUsername: '',
            portainerEndpointId: '1',
            portainerConfirmActions: true,
            portainerAllowSelfSigned: false,
            pollSec: 15,
        },
    },
    customDetailUiTypes: ['docker:containers', 'docker:stacks', 'docker:host'],
    commands: dockerCommands,
    searchProvider: dockerSearchProvider,
    suggestionProviders: dockerSuggestionProviders,
    widgets: [
        {
            key: 'cat-docker-containers',
            type: 'docker:containers',
            pkg: 'docker',
            title: 'Docker Container',
            description: 'Docker-Container mit Start/Stopp/Neustart, Filter und Logs',
            keywords: 'docker portainer container logs restart server',
            icon: 'ph-duotone ph-cube',
            iconColor: 'text-sky-500',
            defaultSize: '2x2',
            availableSizes: CARD_SIZES,
            detailLabel: 'Endpoint-ID',
            detailValue: '1',
            prodReady: true,
        },
        {
            key: 'cat-docker-stacks',
            type: 'docker:stacks',
            pkg: 'docker',
            title: 'Docker Stacks',
            description: 'Compose- und Swarm-Stacks mit Service-Status starten und stoppen',
            keywords: 'docker portainer compose swarm stacks services',
            icon: 'ph-duotone ph-stack',
            iconColor: 'text-sky-500',
            defaultSize: '2x2',
            availableSizes: CARD_SIZES,
            detailLabel: 'Endpoint-ID',
            detailValue: '1',
            prodReady: true,
        },
        {
            key: 'cat-docker-host',
            type: 'docker:host',
            pkg: 'docker',
            title: 'Docker Host-Metriken',
            description: 'CPU, RAM, Container-Status, Images und Volumes des Docker-Hosts',
            keywords: 'docker portainer host cpu ram metrics system',
            icon: 'ph-duotone ph-hard-drives',
            iconColor: 'text-sky-500',
            defaultSize: '3x2',
            availableSizes: MONITOR_SIZES,
            detailLabel: 'Endpoint-ID',
            detailValue: '1',
            prodReady: true,
        },
    ],
    PackageSettings: DockerPackageSettings,
    widgetComponents: {
        'docker:containers': DockerContainers,
        'docker:stacks': DockerStacks,
        'docker:host': DockerHost,
    },
    widgetSettingsComponents: {
        'docker:containers': DockerContainersSettings,
        'docker:stacks': DockerStacksSettings,
        'docker:host': DockerHostSettings,
    },
};
