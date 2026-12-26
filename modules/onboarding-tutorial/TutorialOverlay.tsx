// 범용 5단계 하이브리드 온보딩 오버레이 (바텀시트 · 코치바 · 포커스 링 · 자유 둘러보기 · PWA/푸시 셋업)
// 디모데 양육 앱(7282154 · b3fafab) 실전 컴포넌트에서 도메인 문구와 백엔드 의존성을 분리한 범용 버전

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Download,
  ExternalLink,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import {
  findTourTargetRect,
  type TargetRect,
  type TutorialExploreTabDef,
  type TutorialStepDef,
} from './tutorialCore';
import {
  buildAndroidChromeIntentUrl,
  copyAppUrl,
  isIosDevice,
  isStandalonePwa,
} from '../pwa-install-escape/pwaInstall';
import {
  PwaInstallGuide,
  usePwaInstall,
  type NotifyHandler,
} from '../pwa-install-escape/PwaInstallGuide';

export interface JourneyRow {
  title: string;
  description: string;
  icon?: ReactNode;
}

export interface CelebrationConfig {
  title: string;
  description: string;
  note?: string;
  nextLabel?: string;
  icon?: ReactNode;
  metrics?: Array<{ label: string; value: string }>;
}

export interface PushPreviewConfig {
  appLabel: string;
  timeLabel?: string;
  message: string;
  icon?: ReactNode;
}

export interface TutorialOverlayProps {
  open: boolean;
  appName: string;
  steps: TutorialStepDef[];
  stepIndex: number;
  currentTabId?: string;
  exploreTabs?: TutorialExploreTabDef[];
  visitedExploreTabs?: string[];
  activeTargetOverride?: { target: string; title: string; description: string } | null;
  welcomeJourney?: JourneyRow[];
  celebration?: CelebrationConfig | null;
  showCelebration?: boolean;
  pushSupported?: boolean;
  pushPreview?: PushPreviewConfig;
  checkPushSubscribed?: () => Promise<boolean>;
  onEnablePush?: () => Promise<{ ok: boolean; error?: string }>;
  onNotify?: NotifyHandler;
  onNavigate?: (route: string) => void;
  onContinueFromCelebration?: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSkip: () => void;
  onFinish: () => void;
}

const RING_PAD = 5;

function SegmentBar({
  total,
  current,
  inverted = false,
}: {
  total: number;
  current: number;
  inverted?: boolean;
}) {
  return (
    <div
      className={`tut-segments ${inverted ? 'inverted' : ''}`}
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={current + 1}
      aria-label={`튜토리얼 ${total}단계 중 ${current + 1}단계`}
    >
      {Array.from({ length: total }).map((_, idx) => (
        <span
          key={idx}
          className={`tut-segment ${idx <= current ? 'active' : ''} ${idx === current ? 'current' : ''}`}
        />
      ))}
    </div>
  );
}

export function TutorialOverlay({
  open,
  appName,
  steps,
  stepIndex,
  currentTabId = '',
  exploreTabs = [],
  visitedExploreTabs = [],
  activeTargetOverride = null,
  welcomeJourney = [],
  celebration = null,
  showCelebration = false,
  pushSupported = false,
  pushPreview,
  checkPushSubscribed,
  onEnablePush,
  onNotify,
  onNavigate,
  onContinueFromCelebration,
  onPrev,
  onNext,
  onSkip,
  onFinish,
}: TutorialOverlayProps) {
  const notify: NotifyHandler = onNotify || (() => {});
  const { platform, isInstalled, canNativePrompt, installing, installNow } = usePwaInstall();

  const step = steps[stepIndex];
  const [rect, setRect] = useState<TargetRect | null>(null);
  const [viewport, setViewport] = useState({
    w: typeof window !== 'undefined' ? window.innerWidth : 390,
    h: typeof window !== 'undefined' ? window.innerHeight : 844,
  });

  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushChecking, setPushChecking] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [showInstallDetails, setShowInstallDetails] = useState(false);

  const ios = isIosDevice();
  const standalone = isStandalonePwa();
  const hasPushFeature = Boolean(onEnablePush);
  const needsIosInstallForPush = hasPushFeature && !pushSubscribed && ios && !standalone;

  const isCoachStep = Boolean(open && step && step.mode === 'coach' && !showCelebration);
  const activeTarget = activeTargetOverride?.target ?? step?.target ?? '';
  const activeTitle = activeTargetOverride?.title ?? step?.title ?? '';
  const activeDesc = activeTargetOverride?.description ?? step?.description ?? '';

  useEffect(() => {
    if (!open || step?.id !== 'setup') return;
    setShowInstallDetails(false);
    if (!checkPushSubscribed) return;
    let active = true;
    setPushChecking(true);
    checkPushSubscribed()
      .then((ok) => {
        if (active) setPushSubscribed(Boolean(ok));
      })
      .finally(() => {
        if (active) setPushChecking(false);
      });
    return () => {
      active = false;
    };
  }, [open, step?.id, checkPushSubscribed]);

  const measureTarget = useCallback(
    (shouldScroll = false) => {
      if (!isCoachStep || !activeTarget) {
        setRect(null);
        return;
      }
      const next = findTourTargetRect(activeTarget, { scrollIfOutOfView: shouldScroll });
      if (typeof window !== 'undefined') {
        setViewport({ w: window.innerWidth, h: window.innerHeight });
      }
      setRect(next);
    },
    [isCoachStep, activeTarget]
  );

  useEffect(() => {
    if (!isCoachStep) {
      setRect(null);
      return;
    }

    let scrolledOnce = false;
    const sync = (allowScroll = false) => {
      const hasTarget = Boolean(activeTarget && document.querySelector(`[data-tour="${activeTarget}"]`));
      if (hasTarget && allowScroll && !scrolledOnce) {
        scrolledOnce = true;
        measureTarget(true);
      } else {
        measureTarget(false);
      }
    };

    sync(true);
    const onScrollOrResize = () => sync(false);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);

    const observer = new MutationObserver(() => sync(true));
    observer.observe(document.body, { childList: true, subtree: true });

    const resizeObs =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => sync(false)) : null;
    const targetEl = activeTarget
      ? document.querySelector<HTMLElement>(`[data-tour="${activeTarget}"]`)
      : null;
    if (targetEl && resizeObs) resizeObs.observe(targetEl);

    const t1 = window.setTimeout(() => sync(true), 120);
    const t2 = window.setTimeout(() => sync(true), 360);

    return () => {
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
      observer.disconnect();
      resizeObs?.disconnect();
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [isCoachStep, activeTarget, measureTarget]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSkip();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onSkip]);

  if (!open || !step) return null;

  const total = steps.length;
  const isFirst = stepIndex === 0;

  const handleSetupNativeInstall = async () => {
    const outcome = await installNow();
    if (outcome === 'accepted') {
      notify(`홈 화면에 ${appName}을 추가하고 있어요.`, 'success');
    } else if (outcome === 'dismissed') {
      notify('설치를 취소했어요. 언제든 설정에서 다시 추가할 수 있어요.', 'info');
    } else {
      setShowInstallDetails(true);
    }
  };

  const handleOpenChrome = () => {
    if (typeof window === 'undefined') return;
    const intentUrl = buildAndroidChromeIntentUrl(window.location.href);
    if (intentUrl) {
      window.location.href = intentUrl;
    } else {
      void copyAppUrl().then((ok) => {
        notify(
          ok
            ? '앱 주소를 복사했어요! 크롬 주소창에 붙여넣어 주세요.'
            : '주소 복사에 실패했어요.',
          ok ? 'success' : 'error'
        );
      });
    }
  };

  const handleEnablePushAndFinish = async () => {
    if (!onEnablePush || pushBusy) return;
    setPushBusy(true);
    try {
      const res = await onEnablePush();
      if (!res.ok) {
        notify(res.error || '알림을 켜지 못했어요. 나중에 설정에서 다시 켤 수 있어요.', 'error');
        if (ios && !standalone) setShowInstallDetails(true);
        return;
      }
      setPushSubscribed(true);
      notify('푸시 알림이 켜졌어요.', 'success');
      onFinish();
    } finally {
      setPushBusy(false);
    }
  };

  // 1) 연습 완료 축하 바텀시트
  if (showCelebration && celebration) {
    return (
      <div className="tut-sheet-backdrop" role="dialog" aria-modal="true" aria-label={celebration.title}>
        <div className="tut-sheet">
          <div className="tut-sheet-handle" aria-hidden="true" />
          <div className="tut-sheet-top">
            <SegmentBar total={total} current={stepIndex} />
            <button type="button" className="tut-icon-close" aria-label="튜토리얼 닫기" onClick={onSkip}>
              <X size={18} />
            </button>
          </div>

          <div className="tut-sheet-hero">
            <div className="tut-emblem amber" aria-hidden="true">
              {celebration.icon || <Sparkles size={26} />}
            </div>
            <h2 className="tut-sheet-title">{celebration.title}</h2>
            <p className="tut-sheet-desc">{celebration.description}</p>
          </div>

          {celebration.metrics && celebration.metrics.length > 0 && (
            <div className="tut-reward-strip">
              {celebration.metrics.map((m) => (
                <div key={m.label} className="tut-reward-cell">
                  <span>{m.label}</span>
                  <strong>{m.value}</strong>
                </div>
              ))}
            </div>
          )}

          {celebration.note && <p className="tut-quiet-note">{celebration.note}</p>}

          <div className="tut-sheet-cta-stack">
            <button
              type="button"
              className="btn btn-primary btn-full tut-cta-lg"
              onClick={onContinueFromCelebration || onNext}
            >
              <span>{celebration.nextLabel || '다음으로'}</span>
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2) 바텀시트 단계 (welcome / setup 등)
  if (step.mode === 'sheet') {
    const isSetup = step.id === 'setup';
    return (
      <div className="tut-sheet-backdrop" role="dialog" aria-modal="true" aria-label={step.title}>
        <div className="tut-sheet">
          <div className="tut-sheet-handle" aria-hidden="true" />
          <div className="tut-sheet-top">
            <SegmentBar total={total} current={stepIndex} />
            <button type="button" className="tut-icon-close" aria-label="튜토리얼 닫기" onClick={onSkip}>
              <X size={18} />
            </button>
          </div>

          <div className="tut-sheet-hero">
            <div className="tut-emblem" aria-hidden="true">
              {isSetup ? <BellRing size={26} /> : <Compass size={26} />}
            </div>
            <h2 className="tut-sheet-title">{step.title}</h2>
            <p className="tut-sheet-desc">{step.description}</p>
          </div>

          {!isSetup && welcomeJourney.length > 0 && (
            <div className="tut-journey-list">
              {welcomeJourney.map((row) => (
                <div key={row.title} className="tut-journey-row">
                  <span className="tut-journey-icon" aria-hidden="true">
                    {row.icon || <Sparkles size={15} />}
                  </span>
                  <div className="tut-journey-text">
                    <strong>{row.title}</strong>
                    <span>{row.description}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {isSetup && (
            <>
              <div className="tut-setup-card">
                <div className="tut-setup-row">
                  <span className={`tut-setup-icon ${isInstalled ? 'done' : ''}`} aria-hidden="true">
                    {isInstalled ? <CheckCircle2 size={18} /> : <Smartphone size={18} />}
                  </span>
                  <div className="tut-setup-copy">
                    <strong>{isInstalled ? '홈 화면 웹앱으로 실행 중' : '홈 화면에 앱 추가'}</strong>
                    <span>
                      {isInstalled
                        ? '설치가 완료되어 바로 앱처럼 열 수 있어요'
                        : platform === 'android-inapp'
                          ? '크롬에서 열면 1초 만에 홈 화면에 추가해요'
                          : ios
                            ? 'Safari 공유(□↑) → 홈 화면에 추가'
                            : '앱스토어 없이 1초 만에 바로 열기'}
                    </span>
                  </div>

                  {isInstalled ? (
                    <button
                      type="button"
                      className="tut-mini-link"
                      onClick={() => setShowInstallDetails((v) => !v)}
                    >
                      <span>{showInstallDetails ? '접기' : '다른 기기'}</span>
                      {showInstallDetails ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    </button>
                  ) : canNativePrompt ? (
                    <button
                      type="button"
                      className="tut-mini-action"
                      disabled={installing}
                      onClick={handleSetupNativeInstall}
                    >
                      <Download size={13} />
                      <span>{installing ? '여는 중' : '바로 설치'}</span>
                    </button>
                  ) : platform === 'android-inapp' ? (
                    <button type="button" className="tut-mini-action" onClick={handleOpenChrome}>
                      <ExternalLink size={13} />
                      <span>크롬 열기</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="tut-mini-action secondary"
                      onClick={() => setShowInstallDetails((v) => !v)}
                    >
                      <span>{showInstallDetails ? '접기' : '방법 보기'}</span>
                      {showInstallDetails ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    </button>
                  )}
                </div>

                {showInstallDetails && (
                  <div className="tut-install-expand">
                    <PwaInstallGuide appName={appName} compact onNotify={notify} />
                  </div>
                )}
              </div>

              {hasPushFeature && (
                <div className="tut-setup-card">
                  <div className="tut-setup-row">
                    <span className={`tut-setup-icon ${pushSubscribed ? 'done' : ''}`} aria-hidden="true">
                      {pushSubscribed ? <CheckCircle2 size={18} /> : <BellRing size={18} />}
                    </span>
                    <div className="tut-setup-copy">
                      <strong>{pushSubscribed ? '푸시 알림이 켜져 있어요' : '푸시 알림 미리보기'}</strong>
                      <span>
                        {pushSubscribed
                          ? '중요한 소식을 바로 받아볼 수 있어요'
                          : needsIosInstallForPush
                            ? '아이폰은 홈 화면에 추가한 앱에서 열어야 켤 수 있어요'
                            : !pushSupported && !ios
                              ? '현재 브라우저에서는 푸시 알림을 지원하지 않아요'
                              : '필요한 소식만 조용히 알려드려요'}
                      </span>
                    </div>
                  </div>

                  {!pushSubscribed && pushPreview && (
                    <div className="tut-notif-preview" aria-label="푸시 알림 예시">
                      <span className="tut-notif-app-icon" aria-hidden="true">
                        {pushPreview.icon || <Bell size={14} />}
                      </span>
                      <div className="tut-notif-preview-body">
                        <div className="tut-notif-preview-head">
                          <strong>{pushPreview.appLabel}</strong>
                          <span>{pushPreview.timeLabel || '방금'}</span>
                        </div>
                        <p>{pushPreview.message}</p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          <div className="tut-sheet-cta-stack">
            {isSetup && hasPushFeature && !pushSubscribed && !pushChecking && pushSupported && !needsIosInstallForPush ? (
              <>
                <button
                  type="button"
                  className="btn btn-primary btn-full tut-cta-lg"
                  disabled={pushBusy}
                  onClick={handleEnablePushAndFinish}
                >
                  <Bell size={17} />
                  <span>{pushBusy ? '알림 권한 확인 중...' : '알림 켜고 시작하기'}</span>
                </button>
                <button type="button" className="tut-text-skip" onClick={onFinish}>
                  알림은 나중에 켤게요
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-primary btn-full tut-cta-lg"
                  onClick={isSetup ? onFinish : onNext}
                >
                  <span>{step.nextLabel || (isSetup ? `${appName} 시작하기` : '시작하기')}</span>
                  <ArrowRight size={17} />
                </button>
                {!isSetup && (
                  <button type="button" className="tut-text-skip" onClick={onSkip}>
                    나중에 볼게요
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // 3) 자유 둘러보기 슬림 가이드 바 (explore)
  if (step.mode === 'explore') {
    const visitedCount = exploreTabs.filter((t) => visitedExploreTabs.includes(t.id)).length;
    const activeTab = exploreTabs.find((t) => t.id === currentTabId) || exploreTabs[0];

    return (
      <div className="tutorial-spotlight-root" aria-live="polite">
        <div className="tut-coachbar explore" role="dialog" aria-label={step.title}>
          <div className="tut-coachbar-top">
            <SegmentBar total={total} current={stepIndex} inverted />
            <button type="button" className="tut-coach-icon" aria-label="튜토리얼 닫기" onClick={onSkip}>
              <X size={15} />
            </button>
          </div>

          {exploreTabs.length > 0 && (
            <div className="tut-explore-pills" role="navigation" aria-label="예시 화면 빠른 이동">
              {exploreTabs.map((item) => {
                const active = currentTabId === item.id;
                const visited = visitedExploreTabs.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`tut-explore-pill ${active ? 'active' : ''} ${visited ? 'visited' : ''}`}
                    onClick={() => onNavigate?.(item.route)}
                  >
                    {visited && <Check size={12} strokeWidth={3} aria-hidden="true" />}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          <p className="tut-coach-desc">{activeTab?.hint || step.description}</p>

          <div className="tut-coach-footer">
            <button type="button" className="tut-coach-prev" aria-label="이전 단계" onClick={onPrev}>
              <ArrowLeft size={14} />
              <span>이전</span>
            </button>
            <span className="tut-coach-meta tabular-nums">
              {exploreTabs.length > 0 ? `둘러보기 · ${visitedCount}/${exploreTabs.length}` : '자유 둘러보기'}
            </span>
            <button type="button" className="tut-coach-next" onClick={onNext}>
              <span>{step.nextLabel || '다음'}</span>
              <ArrowRight size={13} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 4) 상단 고정 슬림 코치바 + 포커스 링 (coach)
  const ringRect = rect
    ? {
        top: Math.max(0, rect.top - RING_PAD),
        left: Math.max(0, rect.left - RING_PAD),
        width: Math.min(viewport.w, rect.width + RING_PAD * 2),
        height: Math.min(viewport.h, rect.height + RING_PAD * 2),
      }
    : null;

  return (
    <div className="tutorial-spotlight-root" aria-live="polite">
      {ringRect && (
        <div
          className="tutorial-ring"
          aria-hidden="true"
          style={{
            top: ringRect.top,
            left: ringRect.left,
            width: ringRect.width,
            height: ringRect.height,
          }}
        />
      )}

      <div className="tut-coachbar" role="dialog" aria-label={activeTitle}>
        <div className="tut-coachbar-top">
          <SegmentBar total={total} current={stepIndex} inverted />
          <button type="button" className="tut-coach-icon" aria-label="튜토리얼 닫기" onClick={onSkip}>
            <X size={15} />
          </button>
        </div>

        <div className="tut-coach-body">
          <h2 className="tut-coach-title">{activeTitle}</h2>
          <p className="tut-coach-desc">{activeDesc}</p>
        </div>

        <div className="tut-coach-footer">
          <button type="button" className="tut-coach-prev" onClick={onPrev} disabled={isFirst}>
            <ArrowLeft size={14} />
            <span>이전</span>
          </button>
          <span className="tut-coach-meta">{step.metaLabel || '예시 화면 체험 중'}</span>
          <button type="button" className="tut-coach-next" onClick={onNext}>
            <span>건너뛰고 다음</span>
            <ArrowRight size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}
