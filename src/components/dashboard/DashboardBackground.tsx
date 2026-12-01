import React from 'react';
import { useDashboardDerived } from '@/state/useDashboardContext';

export const DashboardBackground: React.FC = () => {
    const { activeScreenConfig } = useDashboardDerived();

    if (!activeScreenConfig.backgroundImage) {
        return null;
    }

    return (
        <div
            className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden"
            aria-hidden="true"
        >
            <img
                src={activeScreenConfig.backgroundImage}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
            />
            <div
                className="absolute inset-0 bg-[#F4F6F8] dark:bg-[#090D16] transition-opacity duration-200"
                style={{
                    opacity: (activeScreenConfig.backgroundDim ?? 35) / 100,
                }}
            ></div>
        </div>
    );
};
