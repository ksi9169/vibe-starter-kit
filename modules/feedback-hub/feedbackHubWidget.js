// 통합 건의사항 허브(FeedbackHub) A안 — 공식 widget.js 임베드 래퍼 (킵타임 v1.8.2.77~82 패턴)
// 주의: 실제 앱 키(fbk_...)는 모듈에 하드코딩하지 않고 createFeedbackHubWidget({ appKey })로 주입합니다.

export function createFeedbackHubWidget(options) {
  const {
    appKey,
    appName = 'Web App',
    getUser = () => null,
    isAuthenticated = () => Boolean(getUser()),
    getPalette = () => ({ dark: false, accent: '#2563eb', surface: '#ffffff', text: '#111827' }),
    getDeviceModel = () => '',
    buildThemeCss = null,
    onUnreadChange = () => {},
    onOpenChange = () => {},
    onAuthStateChange = () => {},
    onNotify = () => {},
    backNav = null,
  } = options || {};

  let initialized = false;
  let isOpen = false;
  let unreadCount = 0;
  let lastUserJson = '';
  const navId = `feedback-hub-${appName}`;

  function syncTheme() {
    if (typeof document === 'undefined') return;
    const palette = getPalette();
    const host = document.querySelector('[data-feedback-hub-widget="1"]');
    if (!host || !host.shadowRoot) return;
    if (typeof buildThemeCss !== 'function') return;
    let styleEl = host.shadowRoot.getElementById('vibe-feedback-hub-theme');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'vibe-feedback-hub-theme';
      host.shadowRoot.appendChild(styleEl);
    }
    const css = String(buildThemeCss(palette) || '');
    if (styleEl.textContent !== css) styleEl.textContent = css;
  }

  function ensureInitialized() {
    if (!isAuthenticated()) return false;
    if (initialized) return true;
    if (typeof window === 'undefined' || !window.FeedbackHub || typeof window.FeedbackHub.init !== 'function') {
      return false;
    }
    if (!appKey) {
      throw new Error('[feedback-hub] appKey가 설정되지 않았습니다.');
    }
    initialized = true;
    const palette = getPalette();
    const initialUser = getUser() || {};
    lastUserJson = JSON.stringify(initialUser);

    window.FeedbackHub.init({
      appKey,
      appName,
      launcher: false,
      theme: palette.dark ? 'dark' : 'light',
      accentColor: palette.accent,
      surfaceColor: palette.surface,
      textColor: palette.text,
      user: initialUser,
      initialDeviceModel: getDeviceModel() || undefined,
      onUnreadChange: (count) => {
        unreadCount = Math.max(0, Number(count) || 0);
        onUnreadChange(unreadCount);
      },
      onOpenChange: (nextOpen) => {
        isOpen = Boolean(nextOpen);
        if (isOpen) {
          syncTheme();
          backNav?.pushOverlay?.(navId, () => close());
        } else {
          backNav?.popOverlay?.(navId);
        }
        onOpenChange(isOpen);
      },
    });
    syncTheme();
    return true;
  }

  function close() {
    if (typeof window !== 'undefined' && window.FeedbackHub && typeof window.FeedbackHub.close === 'function') {
      window.FeedbackHub.close();
    }
    isOpen = false;
  }

  function syncUser() {
    const authed = Boolean(isAuthenticated());
    onAuthStateChange(authed);
    if (!authed) {
      unreadCount = 0;
      onUnreadChange(0);
      close();
      if (initialized && typeof window !== 'undefined' && window.FeedbackHub?.destroy) {
        try {
          window.FeedbackHub.destroy();
        } catch (_) {}
      }
      initialized = false;
      lastUserJson = '';
      return;
    }
    if (!ensureInitialized()) return;
    if (typeof window !== 'undefined' && window.FeedbackHub && typeof window.FeedbackHub.setUser === 'function') {
      const nextUser = getUser() || {};
      const nextJson = JSON.stringify(nextUser);
      if (nextJson !== lastUserJson) {
        lastUserJson = nextJson;
        window.FeedbackHub.setUser(nextUser);
      }
    }
  }

  function open(initialTab = '') {
    if (!isAuthenticated()) {
      onNotify('로그인 후 건의사항을 이용할 수 있어요.');
      return false;
    }
    if (!ensureInitialized()) {
      onNotify('건의사항 창을 불러오는 중입니다. 잠시 후 다시 시도해 주세요.');
      return false;
    }
    syncTheme();
    syncUser();
    const tab = initialTab || (unreadCount > 0 ? 'list' : 'write');
    window.FeedbackHub.open(tab);
    return true;
  }

  return {
    open,
    close,
    syncUser,
    syncTheme,
    isOpen: () => isOpen,
    getUnreadCount: () => unreadCount,
  };
}
