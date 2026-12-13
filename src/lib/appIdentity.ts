import { StudentId } from '../types';

export type AppIdentityMode = 'shared' | 'riman' | 'annu';

export interface AppIdentityMeta {
  mode: AppIdentityMode;
  name: string;
  shortName: string;
  manifestHref: string;
  themeColor: string;
  backgroundColor: string;
  iconSvg: string;
  appleTouchIcon: string;
  startUrl: string;
  storagePrefix: string;
}

export const APP_IDENTITIES: Record<AppIdentityMode, AppIdentityMeta> = {
  shared: {
    mode: 'shared',
    name: 'JEE STUDY 2027',
    shortName: 'JEE 2027',
    manifestHref: '/manifest.webmanifest',
    themeColor: '#2b50ec',
    backgroundColor: '#f8fafc',
    iconSvg: '/icon.svg',
    appleTouchIcon: '/apple-touch-icon.png',
    startUrl: '/',
    storagePrefix: 'jee2027_shared',
  },
  riman: {
    mode: 'riman',
    name: 'JEE STUDY 2027 · Riman',
    shortName: 'JEE Riman',
    manifestHref: '/manifest-riman.webmanifest',
    themeColor: '#2b50ec',
    backgroundColor: '#f4f7ff',
    iconSvg: '/icon-riman.svg',
    appleTouchIcon: '/apple-touch-icon-riman.png',
    startUrl: '/?app=riman',
    storagePrefix: 'jee2027_riman_app',
  },
  annu: {
    mode: 'annu',
    name: 'JEE STUDY 2027 · Annu',
    shortName: 'JEE Annu',
    manifestHref: '/manifest-annu.webmanifest',
    themeColor: '#0f766e',
    backgroundColor: '#f0fdf9',
    iconSvg: '/icon-annu.svg',
    appleTouchIcon: '/apple-touch-icon-annu.png',
    startUrl: '/?app=annu',
    storagePrefix: 'jee2027_annu_app',
  },
};

export function detectUrlAppIdentity(): AppIdentityMode {
  if (typeof window === 'undefined') return 'shared';
  const params = new URLSearchParams(window.location.search);
  const appParam = params.get('app')?.toLowerCase();
  if (appParam === 'riman') return 'riman';
  if (appParam === 'annu') return 'annu';
  return 'shared';
}

export function getLockedStudentFromUrl(): StudentId | null {
  const mode = detectUrlAppIdentity();
  return mode === 'riman' || mode === 'annu' ? mode : null;
}

export function applyAppIdentityToDocument(mode: AppIdentityMode): AppIdentityMeta {
  const meta = APP_IDENTITIES[mode] || APP_IDENTITIES.shared;
  if (typeof document === 'undefined') return meta;

  document.title = meta.mode === 'shared'
    ? 'JEE STUDY 2027 — Riman × Annu IIT Preparation Workspace'
    : `${meta.name} — IIT-JEE Preparation`;

  let manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (!manifestLink) {
    manifestLink = document.createElement('link');
    manifestLink.rel = 'manifest';
    document.head.appendChild(manifestLink);
  }
  if (manifestLink.getAttribute('href') !== meta.manifestHref) {
    manifestLink.setAttribute('href', meta.manifestHref);
  }

  const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeMeta) themeMeta.content = meta.themeColor;

  const appleTitle = document.querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-title"]');
  if (appleTitle) appleTitle.content = meta.shortName;

  const appleIcon = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
  if (appleIcon) appleIcon.href = meta.appleTouchIcon;

  const favIcon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (favIcon) favIcon.href = meta.iconSvg;

  return meta;
}

export async function requestPersistentBrowserStorage(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      const already = await navigator.storage.persisted();
      if (already) return true;
      return await navigator.storage.persist();
    }
  } catch {
    // Ignore unsupported environments
  }
  return false;
}

export function getNotificationPermissionState(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function requestDeviceNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function sendDeviceNotification(
  title: string,
  body: string,
  options?: { tag?: string; identity?: AppIdentityMode }
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;
  const meta = APP_IDENTITIES[options?.identity || detectUrlAppIdentity()];

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: meta.appleTouchIcon,
          badge: meta.appleTouchIcon,
          tag: options?.tag || `jee2027_${meta.mode}`,
        });
        return true;
      }
    }
  } catch {
    // Fallback to window Notification API below
  }

  try {
    new Notification(title, {
      body,
      icon: meta.appleTouchIcon,
      tag: options?.tag || `jee2027_${meta.mode}`,
    });
    return true;
  } catch {
    return false;
  }
}
