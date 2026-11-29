export const OPEN_GUIDE_CHAT_EVENT = "portfolio:open-guide-chat";

export function focusGuideRecovery() {
  requestAnimationFrame(() => {
    const selector = window.matchMedia("(max-width: 767px)").matches
      ? "[data-mobile-menu-trigger]"
      : "[data-quip-show]";
    document.querySelector<HTMLButtonElement>(selector)?.focus();
  });
}
