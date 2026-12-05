const SLIDER_INTERVAL_MS = 6000;

type SliderTickSubscriber = () => void;

const subscribers = new Set<SliderTickSubscriber>();

let intervalId: number | null = null;
let scrollStopDebounceId: number | null = null;
let resumeDelayId: number | null = null;
let isScrolling = false;
let scrollListenerAttached = false;

function stopSliderClock() {
  if (intervalId !== null) {
    window.clearInterval(intervalId);
    intervalId = null;
  }
}

function startSliderClock() {
  if (
    typeof window === "undefined" ||
    subscribers.size === 0 ||
    isScrolling ||
    intervalId !== null ||
    resumeDelayId !== null
  ) {
    return;
  }

  intervalId = window.setInterval(() => {
    if (isScrolling) return;

    // Copy the set so listeners can safely unsubscribe during a tick.
    [...subscribers].forEach((subscriber) => subscriber());
  }, SLIDER_INTERVAL_MS);
}

function scheduleResumeAfterScroll() {
  if (resumeDelayId !== null) {
    window.clearTimeout(resumeDelayId);
  }

  resumeDelayId = window.setTimeout(() => {
    resumeDelayId = null;
    startSliderClock();
  }, SLIDER_INTERVAL_MS);
}

function handleWindowScroll() {
  isScrolling = true;
  stopSliderClock();

  if (resumeDelayId !== null) {
    window.clearTimeout(resumeDelayId);
    resumeDelayId = null;
  }

  if (scrollStopDebounceId !== null) {
    window.clearTimeout(scrollStopDebounceId);
  }

  // Scrolling is considered stopped after 220ms without a scroll event.
  scrollStopDebounceId = window.setTimeout(() => {
    scrollStopDebounceId = null;
    isScrolling = false;
    scheduleResumeAfterScroll();
  }, 220);
}

function attachScrollListener() {
  if (scrollListenerAttached || typeof window === "undefined") return;

  window.addEventListener("scroll", handleWindowScroll, { passive: true });
  scrollListenerAttached = true;
}

function detachScrollListener() {
  if (!scrollListenerAttached || typeof window === "undefined") return;

  window.removeEventListener("scroll", handleWindowScroll);
  scrollListenerAttached = false;

  if (scrollStopDebounceId !== null) {
    window.clearTimeout(scrollStopDebounceId);
    scrollStopDebounceId = null;
  }

  if (resumeDelayId !== null) {
    window.clearTimeout(resumeDelayId);
    resumeDelayId = null;
  }

  isScrolling = false;
}

export function subscribeToSynchronizedSliderTicks(
  subscriber: SliderTickSubscriber,
) {
  subscribers.add(subscriber);
  attachScrollListener();
  startSliderClock();

  return () => {
    subscribers.delete(subscriber);

    if (subscribers.size === 0) {
      stopSliderClock();
      detachScrollListener();
    }
  };
}