import { supabase } from '../lib/supabase';

const visitorKey = 'earn_chat_visitor_v4';

function visitorId() {
  try {
    const current = localStorage.getItem(visitorKey);
    if (current) return current;
    const next = crypto.randomUUID?.() || `ec-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(visitorKey, next);
    return next;
  } catch {
    return `ec-${Date.now()}`;
  }
}

export async function trackEvent(eventName: string, metadata: Record<string, unknown> = {}) {
  try {
    const { data } = await supabase.auth.getSession();
    await supabase.from('analytics_events').insert({
      event_name: eventName.slice(0, 80),
      user_id: data.session?.user.id || null,
      session_id: visitorId(),
      page_id: window.location.pathname,
      source: 'web-v4',
      metadata: { ...metadata, visitor_id: visitorId(), device: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? 'mobile' : 'desktop' }
    });
  } catch {
    // Analytics must never block the product.
  }
}

function loadScript(src: string, attrs: Record<string, string> = {}) {
  if (document.querySelector(`script[src="${src}"]`)) return;
  const script = document.createElement('script');
  script.src = src;
  script.async = true;
  Object.entries(attrs).forEach(([key, value]) => script.setAttribute(key, value));
  document.head.appendChild(script);
}

type IdleWindow = Window & { requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number };

export function loadNonCriticalTracking() {
  const start = () => {
    if (!(window as unknown as { clarity?: unknown }).clarity) {
      const w = window as unknown as Record<string, unknown>;
      const clarity = function (...args: unknown[]) {
        const fn = clarity as unknown as { q?: unknown[][] };
        (fn.q ||= []).push(args);
      };
      w.clarity = clarity;
      loadScript('https://www.clarity.ms/tag/xj3vosci3x');
    }
    loadScript('https://mail-admin-six.vercel.app/mail-tracker.js', { 'data-endpoint': 'https://mail-admin-six.vercel.app/api/events', defer: 'true' });
  };
  const idle = (window as IdleWindow).requestIdleCallback;
  if (typeof idle === 'function') idle(start, { timeout: 3000 });
  else window.setTimeout(start, 1800);
}
