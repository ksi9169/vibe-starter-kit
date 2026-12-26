// 범용 PWA 설치 가이드 및 인앱 브라우저 탈출 컴포넌트 (React + lucide-react)
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Monitor,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
  X,
} from 'lucide-react';
import {
  buildAndroidChromeIntentUrl,
  copyAppUrl,
  detectDeviceTab,
  getCurrentPwaPlatform,
  isIosDevice,
  subscribePwaInstall,
  triggerNativePwaInstall,
  type PwaDeviceTab,
  type PwaPlatform,
} from './pwaInstall';

export type NotifyTone = 'info' | 'success' | 'error';
export type NotifyHandler = (message: string, tone?: NotifyTone) => void;

export function usePwaInstall() {
  const [platform, setPlatform] = useState<PwaPlatform>(() => getCurrentPwaPlatform());
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    const sync = () => setPlatform(getCurrentPwaPlatform());
    const unsub = subscribePwaInstall(sync);
    sync();

    const mq =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;
    mq?.addEventListener?.('change', sync);

    return () => {
      unsub();
      mq?.removeEventListener?.('change', sync);
    };
  }, []);

  const installNow = useCallback(async () => {
    setInstalling(true);
    try {
      return await triggerNativePwaInstall();
    } finally {
      setInstalling(false);
    }
  }, []);

  return {
    platform,
    isInstalled: platform === 'installed',
    canNativePrompt: platform === 'native-prompt',
    isIos: isIosDevice(),
    installing,
    installNow,
  };
}

interface GuideStep {
  id: string;
  label: string;
  detail: string;
}

function buildSteps(appName: string) {
  return {
    android: [
      {
        id: 'and-1',
        label: '1. 브라우저 오른쪽 위 메뉴(⋮) 누르기',
        detail: '크롬 또는 삼성 인터넷 상단·하단 메뉴 버튼을 열어주세요.',
      },
      {
        id: 'and-2',
        label: '2. 「홈 화면에 추가」 또는 「앱 설치」 선택',
        detail: "메뉴 목록에서 '홈 화면에 추가'나 '앱 설치'를 눌러주세요.",
      },
      {
        id: 'and-3',
        label: '3. 팝업에서 「설치 / 추가」 눌러 완료',
        detail: `잠시 뒤 홈 화면에 ${appName} 아이콘이 생겨요.`,
      },
    ] as GuideStep[],
    ios: [
      {
        id: 'ios-1',
        label: '1. Safari 아래 공유 버튼(□↑) 누르기',
        detail: '화면 맨 아래 가운데(또는 주소창 옆) 네모+화살표 아이콘이에요.',
      },
      {
        id: 'ios-2',
        label: '2. 아래로 내려 「홈 화면에 추가」 누르기',
        detail: "공유 시트를 살짝 위로 밀면 '+' 모양의 메뉴가 보여요.",
      },
      {
        id: 'ios-3',
        label: '3. 오른쪽 위 「추가」 눌러 완성',
        detail: `이제 홈 화면의 ${appName} 아이콘으로 앱처럼 열 수 있어요.`,
      },
    ] as GuideStep[],
    pc: [
      {
        id: 'pc-1',
        label: '1. 주소창 오른쪽 설치 아이콘(⊕) 클릭',
        detail: 'Chrome·Edge 주소창 오른쪽 끝의 앱 설치 아이콘을 눌러주세요.',
      },
      {
        id: 'pc-2',
        label: '2. 「설치」 눌러 바탕화면 앱 완성',
        detail: '브라우저 창 없이 독립된 앱 창으로 바로 열 수 있어요.',
      },
    ] as GuideStep[],
  };
}

function getCurrentDeviceTab(): PwaDeviceTab {
  if (typeof navigator === 'undefined') return 'pc';
  return detectDeviceTab(navigator.userAgent, navigator.platform, navigator.maxTouchPoints);
}

export interface PwaInstallGuideProps {
  appName?: string;
  compact?: boolean;
  onNotify?: NotifyHandler;
}

export function PwaInstallGuide({
  appName = '웹앱',
  compact = false,
  onNotify,
}: PwaInstallGuideProps) {
  const notify: NotifyHandler = onNotify || (() => {});
  const { platform, isInstalled, canNativePrompt, installing, installNow } = usePwaInstall();
  const detectedTab = getCurrentDeviceTab();
  const stepsByTab = buildSteps(appName);

  const [tab, setTab] = useState<PwaDeviceTab>(detectedTab);
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [showManualOnNative, setShowManualOnNative] = useState(false);
  const [showStepsWhenInstalled, setShowStepsWhenInstalled] = useState(false);

  const toggleStep = (id: string) => {
    setCheckedSteps((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleNativeInstall = async () => {
    const outcome = await installNow();
    if (outcome === 'accepted') {
      notify(`홈 화면에 ${appName}을 추가하고 있어요.`, 'success');
    } else if (outcome === 'dismissed') {
      notify('설치를 취소했어요. 언제든 설정에서 다시 추가할 수 있어요.', 'info');
    } else {
      setShowManualOnNative(true);
      notify('아래 순서대로 따라 하면 홈 화면에 바로 추가할 수 있어요.', 'info');
    }
  };

  const handleCopyUrl = async () => {
    const ok = await copyAppUrl();
    notify(
      ok
        ? '앱 주소를 복사했어요! Safari나 크롬 주소창에 붙여넣어 주세요.'
        : '주소 복사에 실패했어요. 주소창 링크를 직접 복사해 주세요.',
      ok ? 'success' : 'error'
    );
  };

  const handleOpenChromeIntent = () => {
    if (typeof window === 'undefined') return;
    const intentUrl = buildAndroidChromeIntentUrl(window.location.href);
    if (intentUrl) {
      window.location.href = intentUrl;
    } else {
      void handleCopyUrl();
    }
  };

  const renderChecklist = (steps: GuideStep[]) => {
    const doneCount = steps.filter((s) => checkedSteps[s.id]).length;
    const allDone = doneCount === steps.length;
    return (
      <div className="stack-xs">
        <div className="row-between">
          <span className="pwa-guide-sublabel">순서대로 눌러보며 따라 해보세요</span>
          <span className="pwa-step-counter tabular-nums">
            {doneCount}/{steps.length} 확인
          </span>
        </div>
        {steps.map((step) => {
          const done = Boolean(checkedSteps[step.id]);
          return (
            <button
              key={step.id}
              type="button"
              className={`pwa-step-btn ${done ? 'done' : ''}`}
              aria-pressed={done}
              onClick={() => toggleStep(step.id)}
            >
              <span className="pwa-step-check" aria-hidden="true">
                {done ? <Check size={14} strokeWidth={3} /> : null}
              </span>
              <span className="pwa-step-text">
                <span className="pwa-step-title">{step.label}</span>
                <span className="pwa-step-detail">{step.detail}</span>
              </span>
            </button>
          );
        })}
        {allDone && (
          <div className="banner success">
            <CheckCircle2 size={16} />
            <span>모든 단계를 확인했어요! 홈 화면의 {appName} 아이콘으로 편하게 들어오세요.</span>
          </div>
        )}
      </div>
    );
  };

  const hideDetailsForInstalled = isInstalled && !showStepsWhenInstalled;

  return (
    <div className={`pwa-guide ${compact ? 'compact' : ''}`}>
      {isInstalled && (
        <div className="stack-xs">
          <div className="banner success">
            <CheckCircle2 size={17} />
            <span>
              <strong>이미 홈 화면 웹앱으로 실행 중이에요!</strong> 따로 설치하지 않으셔도 돼요.
            </span>
          </div>
          {!showStepsWhenInstalled && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowStepsWhenInstalled(true)}
            >
              다른 기기 설치 방법 보기
            </button>
          )}
        </div>
      )}

      {!hideDetailsForInstalled && (
        <>
          <div className="pwa-platform-tabs" role="tablist" aria-label="기기별 설치 방법 선택">
            {(
              [
                { id: 'android', label: '안드로이드', icon: Smartphone },
                { id: 'ios', label: '아이폰', icon: Share },
                { id: 'pc', label: 'PC', icon: Monitor },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = tab === id;
              const isMine = detectedTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`pwa-tab-btn ${active ? 'active' : ''}`}
                  onClick={() => setTab(id)}
                >
                  <Icon size={14} aria-hidden="true" />
                  <span>{label}</span>
                  {isMine && <span className="pwa-mine-dot">내 기기</span>}
                </button>
              );
            })}
          </div>

          {tab === 'android' && (
            <div className="stack-sm">
              {canNativePrompt && (
                <button
                  type="button"
                  className="btn btn-primary btn-full"
                  disabled={installing}
                  onClick={handleNativeInstall}
                >
                  <Download size={18} />
                  <span>{installing ? '설치 창 여는 중...' : '지금 바로 웹앱 설치하기'}</span>
                </button>
              )}

              {platform === 'android-inapp' && (
                <div className="banner warn">
                  <span>
                    지금은 <strong>카카오톡 등 앱 내 브라우저</strong>라 바로 설치가 제한돼요.
                    아래 버튼으로 <strong>크롬</strong>에서 열면 설치할 수 있어요.
                  </span>
                </div>
              )}

              {(platform === 'android-inapp' || !canNativePrompt) && (
                <div className="pwa-action-row">
                  {platform === 'android-inapp' && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={handleOpenChromeIntent}
                    >
                      <ExternalLink size={15} />
                      <span>크롬으로 열기</span>
                    </button>
                  )}
                  <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyUrl}>
                    <Copy size={15} />
                    <span>앱 주소 복사</span>
                  </button>
                </div>
              )}

              {(!canNativePrompt || showManualOnNative) && (
                <>
                  <div className="pwa-icon-hint">
                    <MoreVertical size={15} aria-hidden="true" />
                    <span>우상단 메뉴(⋮) → 「홈 화면에 추가 / 앱 설치」</span>
                  </div>
                  {renderChecklist(stepsByTab.android)}
                </>
              )}

              {canNativePrompt && !showManualOnNative && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setShowManualOnNative(true)}
                >
                  수동 설치 방법도 보기
                </button>
              )}
            </div>
          )}

          {tab === 'ios' && (
            <div className="stack-sm">
              {platform === 'ios-inapp' && (
                <div className="banner warn">
                  <span>
                    아이폰은 <strong>Safari 브라우저</strong>에서만 홈 화면에 추가할 수 있어요.
                    주소를 복사해 Safari에서 열어주세요.
                  </span>
                </div>
              )}

              <button type="button" className="btn btn-secondary btn-sm btn-full" onClick={handleCopyUrl}>
                <Copy size={15} />
                <span>앱 주소 복사하기</span>
              </button>

              <div className="pwa-icon-hint">
                <Share size={15} aria-hidden="true" />
                <span>공유(□↑)</span>
                <span aria-hidden="true">→</span>
                <PlusSquare size={15} aria-hidden="true" />
                <span>홈 화면에 추가</span>
                <span aria-hidden="true">→</span>
                <span>추가</span>
              </div>

              {renderChecklist(stepsByTab.ios)}
            </div>
          )}

          {tab === 'pc' && (
            <div className="stack-sm">
              {canNativePrompt && (
                <button
                  type="button"
                  className="btn btn-primary btn-full"
                  disabled={installing}
                  onClick={handleNativeInstall}
                >
                  <Download size={18} />
                  <span>{installing ? '설치 창 여는 중...' : 'PC에 웹앱 바로 설치하기'}</span>
                </button>
              )}
              {renderChecklist(stepsByTab.pc)}
              <button type="button" className="btn btn-secondary btn-sm btn-full" onClick={handleCopyUrl}>
                <Copy size={15} />
                <span>앱 주소 복사하기</span>
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export interface PwaInstallDialogProps {
  open: boolean;
  appName?: string;
  onClose: () => void;
  onNotify?: NotifyHandler;
}

export function PwaInstallDialog({ open, appName, onClose, onNotify }: PwaInstallDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={ref}
      className="pwa-dialog"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="stack-md">
        <div className="row-between">
          <div>
            <h2 className="dialog-title">홈 화면에 웹앱 설치하기</h2>
            <p className="muted">앱스토어 없이 홈 화면에 아이콘을 추가할 수 있어요</p>
          </div>
          <button type="button" className="icon-btn" aria-label="닫기" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <PwaInstallGuide appName={appName} compact onNotify={onNotify} />

        <button type="button" className="btn btn-secondary btn-full" onClick={onClose}>
          닫기
        </button>
      </div>
    </dialog>
  );
}
