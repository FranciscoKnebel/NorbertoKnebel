import { campaignFields } from './campaigns';
import { createAnalytics } from './ga4';

type Choice = 'granted' | 'denied';
type Preference = { choice: Choice; expires: number };

export function initAnalytics() {
  const canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  const banner = document.querySelector<HTMLElement>('#analytics');
  const settings = document.querySelector<HTMLButtonElement>('button[aria-controls="analytics"]');
  if (!canonicalLink || !banner || !settings) return;

  const canonical = new URL(canonicalLink.href);
  if (location.origin !== canonical.origin) return;

  const decline = banner.querySelector<HTMLButtonElement>('[data-decline]')!;
  const accept = banner.querySelector<HTMLButtonElement>('[data-accept]')!;
  const measurementId = banner.dataset.analytics!;
  const storageKey = 'nk:analytics:v1:' + measurementId;
  const preferenceLifetime = 180 * 86400 * 1000;
  // Capture allowlisted campaign params saved before page scripts (like catalog filters) rewrite the URL.
  const rawCampaignSearch = window.__nkCampaignSearch ?? location.search;
  delete window.__nkCampaignSearch;
  const initialCampaign = campaignFields(new URLSearchParams(rawCampaignSearch));
  const analytics = createAnalytics(
    measurementId,
    canonical,
    banner.dataset.page!,
    initialCampaign,
  );
  const acceptText = accept.textContent!;
  const declineText = decline.textContent!;

  function clearChoice() {
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // Storage may be unavailable; preference applies only to the current page.
    }
  }

  function readChoice(): Preference | null {
    try {
      const value = localStorage.getItem(storageKey);
      if (value === null) return null;
      const saved = JSON.parse(value);
      const now = Date.now();
      if (
        Number.isSafeInteger(saved?.expires) &&
        saved.expires > now &&
        saved.expires <= now + preferenceLifetime &&
        (saved.choice === 'granted' || saved.choice === 'denied')
      ) {
        return saved;
      }
    } catch {
      // Corrupt stored value is never treated as consent.
    }
    clearChoice();
    return null;
  }

  function choose(choice: Choice) {
    const saved: Preference = { choice, expires: Date.now() + preferenceLifetime };
    try {
      localStorage.setItem(storageKey, JSON.stringify(saved));
    } catch {
      // A failed write must not leave a saved grant active after withdrawal.
      clearChoice();
    }
    applyChoice(saved);
  }

  let openedFromSettings = false;

  function showBanner(show: boolean, reason: 'choice' | 'escape' = 'choice') {
    const hadFocus = !show && banner!.contains(document.activeElement);
    banner!.hidden = !show;
    settings!.setAttribute('aria-expanded', String(show));
    if (!show) {
      const details = banner!.querySelector('details');
      if (details) details.open = false;
      if (openedFromSettings) {
        settings!.focus();
      } else if (reason === 'escape' && hadFocus) {
        document.getElementById('main')?.focus({ preventScroll: true });
      }
      openedFromSettings = false;
    }
  }

  let expires: number | undefined;
  let timer: number | undefined;

  function checkExpiry() {
    if (expires !== undefined && Date.now() >= expires) applyChoice(readChoice());
  }

  function scheduleExpiry() {
    window.clearTimeout(timer);
    if (expires === undefined) return;
    // Clamp timer delay to signed 32-bit max.
    const remaining = expires - Date.now();
    if (remaining <= 0) checkExpiry();
    else timer = window.setTimeout(scheduleExpiry, Math.min(remaining, 2_147_483_647));
  }

  function applyChoice(saved: Preference | null) {
    expires = saved?.expires;
    const allowed = saved?.choice === 'granted';
    showBanner(saved === null);
    accept.textContent = allowed ? accept.dataset.keep! : acceptText;
    decline.textContent = allowed ? decline.dataset.revoke! : declineText;
    if (allowed) analytics.enable();
    else analytics.disable();
    scheduleExpiry();
  }

  function track(name: string, params?: Record<string, string>) {
    checkExpiry();
    return analytics.track(name, params);
  }

  settings.hidden = false;
  settings.addEventListener('click', () => {
    openedFromSettings = true;
    showBanner(true);
    decline.focus();
  });
  banner.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') showBanner(false, 'escape');
  });
  decline.addEventListener('click', () => choose('denied'));
  accept.addEventListener('click', () => choose('granted'));

  applyChoice(readChoice());

  window.addEventListener('storage', (event) => {
    if (event.key === storageKey || event.key === null) applyChoice(readChoice());
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) applyChoice(readChoice());
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkExpiry();
  });

  document.addEventListener('email-copied', () => {
    track('email_copy', { link_position: 'footer' });
  });

  document.addEventListener('citation-copied', () => {
    track('citation_copy', { link_position: 'work' });
  });

  document.addEventListener('contact-triage-action', (event) => {
    const action = (event as CustomEvent<{ action?: string }>).detail?.action;
    if (action === 'copy' || action === 'mailto') {
      track('contact_triage_action', { link_position: action });
    }
  });

  // Never send email addresses, URLs or free text; only fixed dataset identifiers.
  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest('a');
    if (!link || link.getAttribute('aria-disabled') === 'true' || !link.hasAttribute('href')) {
      return;
    }
    const { emailLink, cvDownload, topicLink } = link.dataset;
    if (emailLink) track('email_click', { link_position: emailLink });
    if (cvDownload) track('cv_download', { link_position: cvDownload });
    if (topicLink) {
      track('research_topic_click', { link_position: 'home', selected_topic: topicLink });
    }
  });
}
