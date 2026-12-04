import React, { useEffect, useState } from 'react';
import { useI18n } from '@/i18n';
import { fetchFritzSmartHome, type FritzSmartHomeDevice } from '@/packages/fritzbox/api';
import { useSecretsVersion } from '@/services/secretsClient';
import type { WidgetSettingsProps } from '@/types/dashboard';

export const FritzSmartHomeSettings: React.FC<WidgetSettingsProps> = ({
    widget,
    settings,
    onUpdateWidget,
}) => {
    const { t } = useI18n();
    const secretsVersion = useSecretsVersion();
    const [devices, setDevices] = useState<FritzSmartHomeDevice[]>([]);
    const currentAin =
        typeof widget.config?.deviceAin === 'string' ? widget.config.deviceAin : '';

    useEffect(() => {
        const controller = new AbortController();
        fetchFritzSmartHome(
            { host: settings.fritz.host, username: settings.fritz.username },
            controller.signal,
        )
            .then((response) => {
                if (!controller.signal.aborted) {
                    setDevices(response.devices);
                }
            })
            .catch(() => undefined);

        return () => {
            controller.abort();
        };
    }, [settings.fritz.host, settings.fritz.username, secretsVersion]);

    return (
        <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
                <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    {t('packages.fritzbox.smartHomeDeviceSelectLabel')}
                </label>
                <select
                    value={currentAin}
                    onChange={(event) => {
                        const nextAin = event.target.value;
                        const matched = devices.find((device) => device.ain === nextAin);
                        onUpdateWidget({
                            config: {
                                ...(widget.config || {}),
                                deviceAin: nextAin,
                            },
                            ...(matched ? { title: matched.name } : {}),
                        });
                    }}
                    className="w-full px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-neutral-300 dark:border-neutral-700 text-xs focus:outline-none focus:border-neutral-950 dark:focus:border-neutral-300"
                >
                    <option value="">{t('packages.fritzbox.smartHomeAllDevices')}</option>
                    {devices.map((device) => (
                        <option key={device.ain} value={device.ain}>
                            {`${device.name} (${device.productName})`}
                        </option>
                    ))}
                </select>
            </div>
        </div>
    );
};
