import { useCallback, useEffect, useRef } from 'react';

const overlays = [];
let nextOverlay = 0;

export function bindOverlayHistoryClose(onClose) {
  const token = ++nextOverlay;
  const isTop = () => overlays.at(-1) === token;
  const push = () => {
    overlays.push(token);
    window.history.pushState({ ...window.history.state, overlay: token }, '');
  };
  push();

  let closing = false;
  const requestClose = () => {
    if (!isTop()) return false;
    if (!closing) {
      closing = true;
      window.history.back();
    }
    return true;
  };
  const handlePopState = (event) => {
    if (!isTop() || event.state?.overlay === token) return;
    overlays.pop();
    closing = false;
    if (onClose() === false) push();
    // Parent overlays receive this same event after the top overlay is removed.
    event.stopImmediatePropagation?.();
  };
  const handleKeyDown = (event) => {
    if (event.key === 'Escape' && requestClose()) event.preventDefault?.();
  };
  const handleAndroidBack = (event) => {
    if (requestClose()) event.preventDefault();
  };

  window.addEventListener('popstate', handlePopState);
  window.addEventListener('keydown', handleKeyDown, true);
  globalThis.document?.addEventListener('dialin-android-back', handleAndroidBack);

  const cleanup = () => {
    window.removeEventListener('popstate', handlePopState);
    window.removeEventListener('keydown', handleKeyDown, true);
    globalThis.document?.removeEventListener('dialin-android-back', handleAndroidBack);
    const index = overlays.indexOf(token);
    if (index === -1) return;
    const top = isTop();
    overlays.splice(index, 1);
    if (top && !closing) window.history.back();
  };
  cleanup.requestClose = requestClose;
  return cleanup;
}

export function useOverlayHistoryClose(isOpen, onClose) {
  const onCloseRef = useRef(onClose);
  const binding = useRef(null);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const close = bindOverlayHistoryClose(() => onCloseRef.current());
    binding.current = close;
    return () => {
      binding.current = null;
      close();
    };
  }, [isOpen]);

  return useCallback(() => binding.current?.requestClose(), []);
}
