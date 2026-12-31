// 모달 스크롤 완전 잠금(iOS/Android 스크롤 체이닝 방지), ESC 닫기, 모바일 뒤로가기 및 백드롭 드래그 오닫힘 방지 훅
import { useEffect, useRef } from 'react';
import { BackNav } from './modalNav';

interface ModalStackEntry {
  id: symbol;
  navId: string;
  close: () => void;
}

const modalStack: ModalStackEntry[] = [];
let modalSeq = 0;
let savedScrollY = 0;
let savedBodyStyles: {
  overflow: string;
  position: string;
  top: string;
  left: string;
  right: string;
  width: string;
} | null = null;
let savedHtmlOverscroll = '';

function lockBackgroundScroll() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  savedScrollY = window.scrollY || document.documentElement.scrollTop || 0;
  const body = document.body;
  const html = document.documentElement;
  savedBodyStyles = {
    overflow: body.style.overflow,
    position: body.style.position,
    top: body.style.top,
    left: body.style.left,
    right: body.style.right,
    width: body.style.width,
  };
  savedHtmlOverscroll = html.style.overscrollBehavior;
  html.style.overscrollBehavior = 'none';
  body.style.overflow = 'hidden';
  body.style.position = 'fixed';
  body.style.top = `-${savedScrollY}px`;
  body.style.left = '0';
  body.style.right = '0';
  body.style.width = '100%';
}

function unlockBackgroundScroll() {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !savedBodyStyles) return;
  const body = document.body;
  const html = document.documentElement;
  html.style.overscrollBehavior = savedHtmlOverscroll;
  body.style.overflow = savedBodyStyles.overflow;
  body.style.position = savedBodyStyles.position;
  body.style.top = savedBodyStyles.top;
  body.style.left = savedBodyStyles.left;
  body.style.right = savedBodyStyles.right;
  body.style.width = savedBodyStyles.width;
  savedBodyStyles = null;
  window.scrollTo({ top: savedScrollY, behavior: 'instant' as ScrollBehavior });
}

function ensureGlobalKeyListener() {
  if (typeof window === 'undefined') return;
  const win = window as unknown as { __appEscBound?: boolean };
  if (win.__appEscBound) return;
  win.__appEscBound = true;

  window.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key === 'Escape' && modalStack.length > 0) {
      const top = modalStack[modalStack.length - 1];
      top.close();
    }
  });
}

export function useModalEffects(isOpen: boolean, onClose?: () => void) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    ensureGlobalKeyListener();

    const id = Symbol('modal');
    const navId = `app-modal-${++modalSeq}`;
    if (modalStack.length === 0) {
      lockBackgroundScroll();
    }

    const closeTop = () => onCloseRef.current?.();
    modalStack.push({ id, navId, close: closeTop });
    BackNav.pushOverlay(navId, closeTop);

    return () => {
      const idx = modalStack.findIndex((item) => item.id === id);
      if (idx !== -1) {
        modalStack.splice(idx, 1);
      }
      BackNav.popOverlay(navId);
      if (modalStack.length === 0) {
        unlockBackgroundScroll();
      }
    };
  }, [isOpen]);
}

export function useBackStep(isActive: boolean, onBack?: () => void) {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!isActive) return;
    ensureGlobalKeyListener();

    const id = Symbol('step');
    const navId = `app-step-${++modalSeq}`;
    const stepBack = () => onBackRef.current?.();

    modalStack.push({ id, navId, close: stepBack });
    BackNav.pushView(navId, stepBack);

    return () => {
      const idx = modalStack.findIndex((item) => item.id === id);
      if (idx !== -1) {
        modalStack.splice(idx, 1);
      }
      BackNav.popView(navId);
    };
  }, [isActive]);
}

export function useBackdropClose(onClose?: () => void) {
  const startedOnBackdropRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  return {
    onPointerDown(e: { target: unknown; currentTarget: unknown }) {
      startedOnBackdropRef.current = e.target === e.currentTarget;
    },
    onClick(e: { target: unknown; currentTarget: unknown }) {
      const shouldClose = startedOnBackdropRef.current && e.target === e.currentTarget;
      startedOnBackdropRef.current = false;
      if (shouldClose) onCloseRef.current?.();
    },
  };
}
