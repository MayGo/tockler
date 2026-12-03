import { getAnalyticsClientId } from './services/settings.api';

const trackingId: string = import.meta.env.VITE_TRACKING_ID || '';
const secretKey: string = import.meta.env.VITE_SECRET_KEY || '';

const config: {
    measurementId: string;
    measurementSecret: string;
    measurementUrl: string;
    measurementUrlDebug: string;
    clientId: string | null;
} = {
    measurementId: trackingId,
    measurementSecret: secretKey,

    measurementUrl: 'https://www.google-analytics.com/mp/collect',
    measurementUrlDebug: 'https://www.google-analytics.com/debug/mp/collect',
    clientId: null,
};

/** Builds without a measurement id send nothing at all. */
const isConfigured = () => Boolean(config.measurementId && config.measurementSecret);

/** A random id the app made for itself. It is not derived from the computer or the account. */
const getClientId = async () => {
    config.clientId ??= await getAnalyticsClientId();
    return config.clientId;
};

const getUrl = () => {
    const params = new URLSearchParams({
        measurement_id: config.measurementId,
        api_secret: config.measurementSecret,
    });
    return new URL(`${config.measurementUrl}?${params}`);
};

/**
 * Tracks an analytics event via measurement protocol,
 * i.e. via API.
 *
 * @param name the event name.
 *
 * @param params the event parameters.
 *
 * @param clientId the clientId for this event. Generated if not supplied.
 */
export const sendEvent = async ({ name, params }: { name: string; params }) => {
    if (!isConfigured()) {
        return undefined;
    }
    const url = getUrl();
    const clientId = await getClientId();

    return fetch(url.toString(), {
        // Ensure url is a string
        method: 'POST',
        body: JSON.stringify({
            client_id: clientId,
            non_personalized_ads: true,

            events: [
                {
                    name,
                    params,
                },
            ],
        }),
    });
};

export const setUserProperty = async (name, value) => {
    if (!isConfigured()) {
        return undefined;
    }
    const url = getUrl();
    const clientId = await getClientId();

    return fetch(url, {
        method: 'POST',
        body: JSON.stringify({
            client_id: clientId,
            user_properties: {
                [name]: {
                    value,
                },
            },
        }),
    });
};

export const pageView = ({ location, title }) => {
    return sendEvent({
        name: 'page_view',
        params: {
            page_title: title,
            page_location: location,
        },
    });
};
