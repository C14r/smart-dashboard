import { useCallback, useState } from 'react';

export interface ExecuteOptimisticActionOptions<TData, TResult> {
    data: TData | null;
    setData: React.Dispatch<React.SetStateAction<TData | null>>;
    applyOptimistic: (previous: TData) => TData;
    performMutation: () => Promise<TResult>;
    applyResult?: (previous: TData, result: TResult) => TData;
    onSuccess?: (result: TResult) => void;
    onError?: (error: unknown) => void;
}

export function useOptimisticWidgetAction() {
    const [pendingActionKey, setPendingActionKey] = useState<string | null>(null);

    const runAction = useCallback(
        async <TData, TResult>(
            actionKey: string,
            options: ExecuteOptimisticActionOptions<TData, TResult>,
        ): Promise<boolean> => {
            if (!options.data) {
                return false;
            }

            const snapshot = options.data;
            setPendingActionKey(actionKey);
            options.setData((previous) => {
                if (!previous) {
                    return previous;
                }
                return options.applyOptimistic(previous);
            });

            try {
                const result = await options.performMutation();
                if (options.applyResult) {
                    const applyResult = options.applyResult;
                    options.setData((previous) => {
                        if (!previous) {
                            return previous;
                        }
                        return applyResult(previous, result);
                    });
                }
                if (options.onSuccess) {
                    options.onSuccess(result);
                }
                return true;
            } catch (error: unknown) {
                options.setData(snapshot);
                if (options.onError) {
                    options.onError(error);
                }
                return false;
            } finally {
                setPendingActionKey((currentKey) =>
                    currentKey === actionKey ? null : currentKey,
                );
            }
        },
        [],
    );

    return {
        pendingActionKey,
        runAction,
    };
}
