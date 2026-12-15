/**
 * Keeps Tab and Shift+Tab inside `panel` (modal dialogs). Elements with
 * tabindex -1 are not Tab stops, so they never count as the first or last one.
 * Call it from a keydown handler; it prevents the default only when it moves
 * the focus itself.
 *
 * From AHI, Astronaut Health Intelligence (NASA Space Apps 2026),
 * frontend/web/src/lib/focusTrap.ts,
 * https://github.com/lucaspalharesbarbosa/astronaut-health-intelligence-platform
 * (MIT License, Copyright (c) 2026 Lucas Palhares Barbosa), ported to JS.
 */
const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function trapTab(e, panel) {
  if (e.key !== 'Tab' || !panel) {
    return;
  }
  const items = Array.from(panel.querySelectorAll(FOCUSABLE)).filter(el => el.tabIndex >= 0);
  const active = document.activeElement;
  if (items.length === 0) {
    e.preventDefault();
    panel.focus();
    return;
  }
  const first = items[0];
  const last = items[items.length - 1];
  if (e.shiftKey && (active === first || active === panel)) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && (active === last || !panel.contains(active))) {
    e.preventDefault();
    first.focus();
  }
}
