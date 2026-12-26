// PWA 설치 플랫폼 감지 · 카카오톡/네이버/인스타 인앱 브라우저 탈출 순수 모듈 (의존성 0개)

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

export type PwaPlatform =
  | 'installed'
  | 'native-prompt'
  | 'ios-safari'
  | 'ios-inapp'
  | 'android-inapp'
  | 'android-manual'
  | 'desktop-manual';

export type PwaDeviceTab = 'android' | 'ios' | 'pc';

export interface DetectPwaPlatformInput {
  userAgent: string;
  platform?: string;
  maxTouchPoints?: number;
  standalone: boolean;
  hasNativePrompt: boolean;
}

const INAPP_BROWSER_RE = /KAKAOTALK|NAVER\(|Instagram|Line\/|FBAN|FBAV|DaumApps|EVERYTIME/i;
const IOS_NON_SAFARI_RE = /CriOS|FxiOS|EdgiOS|OPiOS/i;

export function isIosDevice(
  userAgent?: string,
  platform?: string,
  maxTouchPoints?: number
): boolean {
  const ua = userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const plat = platform ?? (typeof navigator !== 'undefined' ? navigator.platform : '');
  const touch = maxTouchPoints ?? (typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0);
  return /iPad|iPhone|iPod/.test(ua) || (plat === 'MacIntel' && touch > 1);
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const matchStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const navStandalone =
    typeof navigator !== 'undefined' &&
    (navigator as unknown as { standalone?: boolean }).standalone === true;
  return Boolean(matchStandalone || navStandalone);
}

export function isInAppBrowser(userAgent?: string): boolean {
  const ua = userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  return INAPP_BROWSER_RE.test(ua);
}

export function detectDeviceTab(
  userAgent: string,
  platform?: string,
  maxTouchPoints = 0
): PwaDeviceTab {
  const ua = userAgent || '';
  if (isIosDevice(ua, platform, maxTouchPoints)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'pc';
}

export function detectPwaPlatform(input: DetectPwaPlatformInput): PwaPlatform {
  if (input.standalone) return 'installed';

  const ua = input.userAgent || '';
  if (isIosDevice(ua, input.platform, input.maxTouchPoints ?? 0)) {
    if (INAPP_BROWSER_RE.test(ua) || IOS_NON_SAFARI_RE.test(ua) || !/Safari/i.test(ua)) {
      return 'ios-inapp';
    }
    return 'ios-safari';
  }

  if (/Android/i.test(ua)) {
    if (INAPP_BROWSER_RE.test(ua)) return 'android-inapp';
    return input.hasNativePrompt ? 'native-prompt' : 'android-manual';
  }

  return input.hasNativePrompt ? 'native-prompt' : 'desktop-manual';
}

export function buildAndroidChromeIntentUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const scheme = parsed.protocol.replace(':', '');
    const hostAndPath = `${parsed.host}${parsed.pathname}${parsed.search}${parsed.hash}`;
    return `intent://${hostAndPath}#Intent;scheme=${scheme};package=com.android.chrome;end`;
  } catch {
    return null;
  }
}

export async function copyAppUrl(url?: string): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const target = url || window.location.origin;

  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(target);
      return true;
    } catch {
      // Fallback below
    }
  }

  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = target;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installedViaEvent = false;
let listenerInitialized = false;
const listeners = new Set<() => void>();

function notifyListeners(): void {
  listeners.forEach((fn) => fn());
}

export function initPwaInstallListener(): void {
  if (listenerInitialized || typeof window === 'undefined') return;
  listenerInitialized = true;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    installedViaEvent = true;
    deferredPrompt = null;
    notifyListeners();
  });
}

export function subscribePwaInstall(listener: () => void): () => void {
  initPwaInstallListener();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getCurrentPwaPlatform(): PwaPlatform {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'desktop-manual';
  }
  const standalone = installedViaEvent || isStandalonePwa();
  return detectPwaPlatform({
    userAgent: navigator.userAgent,
    platform: navigator.platform,
    maxTouchPoints: navigator.maxTouchPoints,
    standalone,
    hasNativePrompt: Boolean(deferredPrompt),
  });
}

export async function triggerNativePwaInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferredPrompt) return 'unavailable';
  const promptEvent = deferredPrompt;
  try {
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    deferredPrompt = null;
    if (outcome === 'accepted') installedViaEvent = true;
    notifyListeners();
    return outcome;
  } catch {
    return 'unavailable';
  }
}
