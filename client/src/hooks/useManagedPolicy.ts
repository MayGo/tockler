import { useEffect, useState } from 'react';
import { Logger } from '../logger';
import { getManagedPolicy, ManagedPolicy } from '../services/settings.api';

const NO_POLICY: ManagedPolicy = {};

/** Shown beside a setting the administrator decides. */
export const MANAGED_NOTE = 'Set by your organisation.';

/** What the administrator of this computer set. Empty until it is known, and when there is no policy. */
export const useManagedPolicy = () => {
    const [policy, setPolicy] = useState<ManagedPolicy>(NO_POLICY);

    useEffect(() => {
        getManagedPolicy()
            .then((loaded) => setPolicy(loaded ?? NO_POLICY))
            .catch((error) => Logger.error('Could not read the policy', error));
    }, []);

    return policy;
};
