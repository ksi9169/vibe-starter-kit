// 초기 부팅 및 DOMContentLoaded 바인딩
  function boot() {
    state.initialized = true;
    const root = document.getElementById('app');
    if (root) {
      root.textContent = `${APP_NAME} ready`;
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  }
})();
