// 모달 스크롤 잠금, ESC 닫기, 모바일 뒤로가기 및 백드롭 드래그 오닫힘 방지 훅
import { useEffect, useRef } from 'react';
import { BackNav } from './modalNav';

interface ModalStackEntry {
  id: symbol;
  navId: string;
  close: () => void;
}

const modalStack: ModalStackEntry[] = [];
let savedBodyOverflow = '';
let modalSeq = 0;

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
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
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
        document.body.style.overflow = savedBodyOverflow;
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
