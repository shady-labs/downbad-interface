const root = document.documentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const visibility = '--scrollbar-visibility';
const idleMs = 700;
const fadeMs = 180;
const edgePx = 20;

type Activity = { timeout: number | null; fade: Animation | null };
const activities = new WeakMap<Element, Activity>();
let hovered: Element | null = null;
let pointer: PointerEvent | null = null;
let frame: number | null = null;

function reveal(scroller: Element) {
  let activity = activities.get(scroller);
  if (!activity) {
    activity = { timeout: null, fade: null };
    activities.set(scroller, activity);
  }
  if (activity.timeout !== null) clearTimeout(activity.timeout);
  activity.fade?.cancel();
  activity.fade = null;
  scroller.setAttribute('data-scrollbar-visible', '');
  activity.timeout =
    scroller === hovered
      ? null
      : window.setTimeout(() => hide(scroller), idleMs);
}

function hide(scroller: Element) {
  const activity = activities.get(scroller);
  if (!activity) return;
  scroller.removeAttribute('data-scrollbar-visible');
  if (reducedMotion.matches || !scroller.isConnected) {
    activities.delete(scroller);
    return;
  }
  const animation = scroller.animate(
    [{ [visibility]: 1 }, { [visibility]: 0 }],
    { duration: fadeMs, easing: 'ease-out' },
  );
  activity.timeout = null;
  activity.fade = animation;
  animation.onfinish = () => {
    if (activities.get(scroller)?.fade === animation)
      activities.delete(scroller);
  };
}

function changeHover(next: Element | null) {
  if (hovered === next) return;
  const previous = hovered;
  hovered = next;
  if (previous?.isConnected) reveal(previous);
  if (next) reveal(next);
}

function edgeScroller(event: PointerEvent): Element | null {
  const scroller = document.scrollingElement;
  const { clientX: x, clientY: y } = event;
  for (
    let element = event.target instanceof Element ? event.target : null;
    element && element !== scroller;
    element = element.parentElement
  ) {
    const vertical = element.scrollHeight > element.clientHeight;
    const horizontal = element.scrollWidth > element.clientWidth;
    if (!vertical && !horizontal) continue;
    const { left, right, bottom } = element.getBoundingClientRect();
    const nearLeft = x - left <= edgePx;
    const nearRight = right - x <= edgePx;
    const nearBottom = bottom - y <= edgePx;
    if (!nearLeft && !nearRight && !nearBottom) continue;
    const { overflowX, overflowY, direction } = getComputedStyle(element);
    if (
      (vertical &&
        (direction === 'rtl' ? nearLeft : nearRight) &&
        /^(auto|scroll|overlay)$/.test(overflowY)) ||
      (horizontal && nearBottom && /^(auto|scroll|overlay)$/.test(overflowX))
    )
      return element;
  }
  if (!scroller) return null;
  const nearRight = innerWidth - x <= edgePx;
  const nearLeft = x <= edgePx;
  const nearBottom = innerHeight - y <= edgePx;
  if (!nearRight && !nearLeft && !nearBottom) return null;
  const bodyOverflow = getComputedStyle(document.body);
  const rootOverflow = getComputedStyle(scroller);
  // When the root allows overflow, browsers use the body's overflow policy.
  const policy =
    rootOverflow.overflowX === 'visible' ? bodyOverflow : rootOverflow;
  if (
    (scroller.scrollHeight > scroller.clientHeight &&
      (rootOverflow.direction === 'rtl' ? nearLeft : nearRight) &&
      !/^(hidden|clip)$/.test(policy.overflowY)) ||
    (scroller.scrollWidth > scroller.clientWidth &&
      nearBottom &&
      !/^(hidden|clip)$/.test(policy.overflowX))
  )
    return scroller;
  return null;
}

function clearPointer() {
  pointer = null;
  changeHover(null);
}

document.addEventListener(
  'scroll',
  ({ target }) => {
    const scroller =
      target instanceof Element ? target : document.scrollingElement;
    if (scroller) reveal(scroller);
  },
  { capture: true, passive: true },
);
document.addEventListener(
  'pointermove',
  (event) => {
    if (event.pointerType === 'touch') return;
    pointer = event;
    if (frame !== null) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      if (pointer) changeHover(edgeScroller(pointer));
    });
  },
  { passive: true },
);
document.addEventListener('pointerout', (event) => {
  if (!event.relatedTarget) clearPointer();
});
window.addEventListener('blur', clearPointer);
root.setAttribute('data-scrollbars-auto', '');
