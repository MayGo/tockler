import { pageView, sendEvent, setUserProperty } from './ga-measurement-protocol';

export function setAppParams() {
    void setUserProperty('app_version', import.meta.env.VITE_VERSION || '1.0.0');
}

export function sendPageEvent(path: string) {
    setAppParams();
    void pageView({ location: path, title: path });
}

export function sendOpenTrayEvent() {
    void sendEvent({ name: 'open_tray', params: {} });
}

export function sendSupportLinkClickedEvent() {
    void sendEvent({ name: 'support_store', params: {} });
}
