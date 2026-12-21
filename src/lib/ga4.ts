import { campaignFields } from './campaigns';

export type CampaignFields = ReturnType<typeof campaignFields>;

declare global {
  interface Window {
    dataLayer: IArguments[];
    gtag: (...args: unknown[]) => void;
    __nkCampaignSearch?: string;
    [key: `ga-disable-${string}`]: boolean;
  }
}

export function createAnalytics(
  measurementId: string,
  canonical: URL,
  page: string,
  initialCampaign?: CampaignFields,
) {
  let started = false;
  let enabled = false;
  const disabledKey = `ga-disable-${measurementId}` as const;

  function gtag(..._args: unknown[]) {
    window.dataLayer.push(arguments);
  }

  function siteLanguage() {
    return document.documentElement.lang === 'pt' ? 'pt-BR' : 'en';
  }

  function track(name: string, params: Record<string, string> = {}) {
    if (!enabled) return false;
    gtag('event', name, {
      send_to: measurementId,
      site_language: siteLanguage(),
      content_group: page,
      ...params,
    });
    return true;
  }

  function safeReferrerOrigin() {
    if (!document.referrer) return '';
    try {
      const ref = new URL(document.referrer);
      if ((ref.protocol === 'http:' || ref.protocol === 'https:') && ref.origin !== 'null') {
        return ref.origin;
      }
    } catch {
      // Ignore malformed or opaque referrers (e.g. android-app://).
    }
    return '';
  }

  function enable() {
    if (enabled || location.origin !== canonical.origin) return;
    enabled = true;
    window[disabledKey] = false;

    if (started) {
      gtag('consent', 'update', { analytics_storage: 'granted' });
      return;
    }
    started = true;
    window.dataLayer ??= [];
    window.gtag = gtag;
    gtag('consent', 'default', {
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });
    gtag('consent', 'update', { analytics_storage: 'granted' });

    const config = {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_domain: location.hostname,
      cookie_expires: 90 * 86400,
      cookie_update: false,
      cookie_flags: 'SameSite=Lax;Secure',
      page_location: canonical.href,
      page_referrer: safeReferrerOrigin(),
      ...(initialCampaign ?? campaignFields(new URLSearchParams(location.search))),
    };

    // Disable history-based page views in the web stream too. send_page_view controls the initial load only.
    gtag('set', config);
    gtag('js', new Date());
    gtag('config', measurementId, config);
    track('page_view');

    const script = document.createElement('script');
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
    document.head.append(script);
  }

  function disable() {
    if (enabled) {
      enabled = false;
      window[disabledKey] = true;
      gtag('consent', 'update', { analytics_storage: 'denied' });
    }

    try {
      const cookies = document.cookie.split(';').map((cookie) => cookie.trim().split('=')[0]);
      for (const name of ['_ga', '_ga_' + measurementId.slice(2)]) {
        if (!cookies.includes(name)) continue;
        const secure = location.protocol === 'https:' ? '; Secure' : '';
        const expiry = `${name}=; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/; SameSite=Lax${secure}`;
        document.cookie = expiry;
        document.cookie = expiry + '; Domain=' + location.hostname;
      }
    } catch {
      // Cookie access may be blocked independently of localStorage.
    }
  }

  return { enable, disable, track };
}
