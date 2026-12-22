import { ICON_SVG, ICON_192_PNG_BASE64, ICON_512_PNG_BASE64, OG_IMAGE_JPG_BASE64, base64ToBytes } from './assets';
import { ROBOTS_TXT, SITEMAP_XML, LLMS_TXT, LLMS_FULL_TXT, SCHEMA_JSON_LD } from './seo';

const CLOUD_RUN_ORIGIN = 'https://mosque-stream-orchestrator-259167398353.europe-west1.run.app';
const SUPABASE_PROJECT_URL = 'https://uqxlgyhmbhzeyfcgxxji.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVxeGxneWhtYmh6ZXlmY2d4eGppIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ2ODYxNzgsImV4cCI6MjExMDI2MjE3OH0.nr6UxjL7D_EhSfzHir_O4602yEE8aks-S6Wj2b7hR8Q';

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname.toLowerCase().replace(/\/+$/, '');

    const headers = {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    };

    const noCacheHeaders = {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
      'Pragma': 'no-cache',
      'Expires': '0',
    };

    // SEO, Machine Discovery & Static Brand Icons
    if (pathname === '/robots.txt') {
      return new Response(ROBOTS_TXT, {
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'public, max-age=86400',
        },
      });
    }

    if (pathname === '/sitemap.xml') {
      return new Response(SITEMAP_XML, {
        headers: {
          'Content-Type': 'application/xml; charset=utf-8',
          'Cache-Control': 'public, max-age=86400',
        },
      });
    }

    if (pathname === '/llms.txt') {
      return new Response(LLMS_TXT, {
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'public, max-age=86400',
        },
      });
    }

    if (pathname === '/llms-full.txt') {
      return new Response(LLMS_FULL_TXT, {
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'public, max-age=86400',
        },
      });
    }

    if (pathname === '/icon.svg' || pathname === '/favicon.svg') {
      return new Response(ICON_SVG, {
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Cache-Control': 'public, max-age=604800, immutable',
        },
      });
    }

    if (pathname === '/favicon.ico') {
      return new Response(ICON_SVG, {
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Cache-Control': 'public, max-age=604800, immutable',
        },
      });
    }

    if (pathname === '/og-image.jpg') {
      return new Response(base64ToBytes(OG_IMAGE_JPG_BASE64), {
        headers: {
          'Content-Type': 'image/jpeg',
          'Cache-Control': 'public, max-age=604800, immutable',
        },
      });
    }

    if (pathname === '/icon.png' || pathname === '/icon-512.png') {
      return new Response(base64ToBytes(ICON_512_PNG_BASE64), {
        headers: {
          'Content-Type': 'image/png',
          'Cache-Control': 'public, max-age=604800, immutable',
        },
      });
    }

    if (
      pathname === '/icon-192.png' ||
      pathname === '/apple-touch-icon.png' ||
      pathname === '/apple-touch-icon-precomposed.png'
    ) {
      return new Response(base64ToBytes(ICON_192_PNG_BASE64), {
        headers: {
          'Content-Type': 'image/png',
          'Cache-Control': 'public, max-age=604800, immutable',
        },
      });
    }

    // User Portal: Auth & Device Management
    if (pathname === '/login' || pathname === '/auth/login') {
      return new Response(loginHtml(), { headers: noCacheHeaders });
    }

    if (pathname === '/setup' || pathname === '/activate') {
      return new Response(setupHtml(), { headers: noCacheHeaders });
    }

    if (pathname === '/account' || pathname === '/dashboard') {
      return new Response(accountHtml(), { headers: noCacheHeaders });
    }

    if (pathname === '/privacy' || pathname === '/privacy-policy') {
      return new Response(privacyPolicyHtml(), { headers });
    }

    if (pathname === '/terms' || pathname === '/terms-of-service') {
      return new Response(termsHtml(), { headers });
    }

    if (pathname === '/data-deletion' || pathname === '/data-deletion-instructions' || pathname === '/deletion') {
      return new Response(dataDeletionHtml(), { headers });
    }

    if (pathname === '/api/founding-slots') {
      try {
        const resp = await fetch(`${SUPABASE_PROJECT_URL}/rest/v1/rpc/get_founding_slots_remaining`, {
          method: 'POST',
          headers: {
            'apikey': SUPABASE_ANON_KEY,
            'Content-Type': 'application/json',
          },
        });
        const data = await resp.json();
        return new Response(JSON.stringify(data), {
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
            'Access-Control-Allow-Origin': '*',
          },
        });
      } catch (e: any) {
        return new Response(JSON.stringify({ total_slots: 100, claimed_slots: 1, remaining_slots: 99 }), {
          headers: {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store, max-age=0',
            'Access-Control-Allow-Origin': '*',
          },
        });
      }
    }

    const isExplicitDock = pathname === '/dock' || pathname === '/app' || url.searchParams.has('dock');
    const isObsUserAgent = (request.headers.get('user-agent') || '').includes('OBS/');

    // Public Product Home Page (Accessible to all public users and Google reviewers without login)
    if ((pathname === '' || pathname === '/' || pathname === '/about' || pathname === '/home') && !isExplicitDock && !isObsUserAgent) {
      return new Response(homeHtml(), { headers });
    }

    // Proxy to Cloud Run backend (OBS Dock, Setup Wizard, API endpoints)
    let targetPath = url.pathname + url.search;
    if (pathname === '/dock' || pathname === '/app') {
      targetPath = '/index.html' + (url.search ? url.search : '');
    } else if (pathname === '/remote') {
      targetPath = '/remote.html' + (url.search ? url.search : '');
    }
    const targetUrl = new URL(targetPath, CLOUD_RUN_ORIGIN);
    const proxyHeaders = new Headers(request.headers);
    proxyHeaders.set('host', new URL(CLOUD_RUN_ORIGIN).host);
    proxyHeaders.set('x-forwarded-host', url.host);
    proxyHeaders.set('x-forwarded-proto', 'https');

    const proxyInit: RequestInit & { cf?: any } = {
      method: request.method,
      headers: proxyHeaders,
      redirect: 'manual',
      cf: { cacheTtl: 0, cacheEverything: false },
    };

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      proxyInit.body = request.body;
    }

    const upstreamResponse = await fetch(targetUrl.toString(), proxyInit);
    const respHeaders = new Headers(upstreamResponse.headers);

    // Ensure API, auth, and dock routes are NEVER cached by Cloudflare edge or client browsers
    if (
      pathname.startsWith('/api') ||
      pathname.startsWith('/auth') ||
      pathname === '' ||
      pathname === '/' ||
      pathname === '/dock' ||
      pathname === '/app' ||
      pathname === '/index.html' ||
      pathname.endsWith('.js') ||
      pathname.endsWith('.css') ||
      pathname === '/remote' ||
      pathname === '/remote.html' ||
      pathname === '/broadcast-status' ||
      pathname === '/end-live' ||
      pathname === '/orchestrate-live'
    ) {
      respHeaders.set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      respHeaders.set('Pragma', 'no-cache');
      respHeaders.set('Expires', '0');
    }

    return new Response(upstreamResponse.body, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers: respHeaders,
    });
  },
};

function escapeAttr(str: string): string {
  return str.replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function layout(
  title: string,
  bodyContent: string,
  extraHead: string = '',
  description?: string,
  canonicalPath: string = '/'
): string {
  const pageTitle = title.includes('Simple Streamer') ? title : `${title} — Simple Streamer`;
  const pageDesc = description || 'Stream to YouTube, Facebook, Twitch & Kick simultaneously from OBS Studio with 0% extra CPU lag. Free, open-source multi-streaming with phone remote control.';
  const canonicalUrl = `https://simple-streamer.bdjlmn.com${canonicalPath.replace(/\/+$/, '') || '/'}`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />

  <!-- Primary Tab & Search Metadata -->
  <title>${escapeAttr(pageTitle)}</title>
  <meta name="title" content="${escapeAttr(pageTitle)}" />
  <meta name="description" content="${escapeAttr(pageDesc)}" />
  <link rel="canonical" href="${canonicalUrl}" />
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
  <meta name="googlebot" content="index, follow" />
  <meta name="theme-color" content="#090a0f" />

  <!-- Browser Favicon & Mobile Icons -->
  <link rel="icon" type="image/svg+xml" href="/icon.svg" />
  <link rel="alternate icon" href="/favicon.ico" />
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />

  <!-- Open Graph / Social Sharing -->
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${canonicalUrl}" />
  <meta property="og:site_name" content="Simple Streamer" />
  <meta property="og:title" content="${escapeAttr(pageTitle)}" />
  <meta property="og:description" content="${escapeAttr(pageDesc)}" />
  <meta property="og:image" content="https://simple-streamer.bdjlmn.com/og-image.jpg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="Simple Streamer — Stream to Every Platform From OBS With One Click" />

  <!-- Twitter Card -->
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:url" content="${canonicalUrl}" />
  <meta name="twitter:title" content="${escapeAttr(pageTitle)}" />
  <meta name="twitter:description" content="${escapeAttr(pageDesc)}" />
  <meta name="twitter:image" content="https://simple-streamer.bdjlmn.com/og-image.jpg" />

  <!-- Google Search Structured Data (JSON-LD) -->
  <script type="application/ld+json">
${JSON.stringify(SCHEMA_JSON_LD, null, 2)}
  </script>

  <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
  <script>
    (function () {
      window.dataLayer = window.dataLayer || [];
      function gtag() { window.dataLayer.push(arguments); }
      window.gtag = gtag;
      window.ssTrack = function (eventName, params) {
        var payload = Object.assign({ product: 'simple_streamer', page_host: location.hostname }, params || {});
        try {
          window.dataLayer.push(Object.assign({ event: eventName }, payload));
          gtag('event', eventName, payload);
          if (typeof window.clarity === 'function') window.clarity('event', eventName);
        } catch (e) {}
      };

      var isProd = location.hostname === 'simple-streamer.bdjlmn.com';
      var isBot = !!(
        navigator.webdriver ||
        /HeadlessChrome|Puppeteer|Playwright|PhantomJS|Selenium|bot|crawl|spider|slurp/i.test(navigator.userAgent || '') ||
        (Array.isArray(navigator.languages) && navigator.languages.length === 0)
      );
      var isIgnored = false;
      try { isIgnored = localStorage.getItem('ga_ignore') === '1'; } catch (e) {}
      if (!isProd || isBot || isIgnored) return;

      window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
      gtag('js', new Date());
      var g = document.createElement('script');
      g.async = true;
      g.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-K4SGL33N';
      document.head.appendChild(g);

      (function (c, l, a, r, i, t, y) {
        c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
        t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i;
        y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
      })(window, document, 'clarity', 'script', 'zoht13dcrk');
      try { window.clarity('set', 'site', 'simple-streamer'); } catch (e) {}
    })();
  </script>
  ${extraHead}
  <style>
    :root {
      --bg: #090a0f;
      --card-bg: #12141c;
      --text: #f0f2f5;
      --muted: #9aa0a6;
      --accent: #3b82f6;
      --border: #232734;
      --green: #10b981;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
    body { background-color: var(--bg); color: var(--text); line-height: 1.6; padding: 0 20px; }
    .container { max-width: 860px; margin: 0 auto; padding: 60px 0 100px; }
    header { border-bottom: 1px solid var(--border); padding-bottom: 24px; margin-bottom: 48px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px; }
    .logo { font-size: 20px; font-weight: 800; letter-spacing: -0.5px; color: #fff; text-decoration: none; display: flex; align-items: center; gap: 8px; }
    .logo span { background: var(--accent); color: #fff; padding: 2px 8px; border-radius: 4px; font-size: 12px; }
    nav { display: flex; gap: 20px; flex-wrap: wrap; align-items: center; }
    nav a { color: var(--muted); text-decoration: none; font-size: 14px; font-weight: 600; transition: color 0.2s; }
    nav a:hover { color: #fff; }
    nav a.highlight-nav { color: #60a5fa; }
    nav a.highlight-nav:hover { color: #93c5fd; }
    h1 { font-size: 38px; font-weight: 800; letter-spacing: -1px; margin-bottom: 16px; color: #fff; line-height: 1.2; }
    h2 { font-size: 22px; font-weight: 700; margin: 32px 0 12px; color: #fff; }
    h3 { font-size: 18px; font-weight: 600; margin: 20px 0 8px; color: #93c5fd; }
    p { margin-bottom: 16px; color: #d1d5db; font-size: 16px; }
    ul, ol { margin: 16px 0 24px 24px; color: #d1d5db; }
    li { margin-bottom: 8px; }
    .card { background: var(--card-bg); border: 1px solid var(--border); border-radius: 12px; padding: 32px; margin-bottom: 32px; }
    .card-highlight { border-left: 4px solid var(--accent); }
    .badge { display: inline-block; background: #1e293b; color: #93c5fd; border: 1px solid #3b82f6; padding: 4px 12px; border-radius: 20px; font-size: 13px; font-weight: 700; margin-bottom: 16px; }
    .platform-badge {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      background: #161c28;
      border: 1px solid #334155;
      padding: 3px 11px;
      border-radius: 8px;
      vertical-align: middle;
      color: #fff;
      font-size: 0.72em;
      font-weight: 700;
      white-space: nowrap;
      margin: 3px 2px;
      line-height: 1.4;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.25);
    }
    .platform-badge svg {
      flex-shrink: 0;
    }
    footer { border-top: 1px solid #1b202e; padding: 28px 0 8px; margin-top: 64px; font-size: 13.5px; color: var(--muted); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px; }
    .footer-links { display: flex; align-items: center; gap: 20px; flex-wrap: wrap; }
    footer a { color: var(--muted); text-decoration: none; transition: color 0.15s; }
    footer a:hover { color: #fff; }
    code { background: #1e222f; padding: 2px 6px; border-radius: 4px; font-family: monospace; font-size: 14px; color: #93c5fd; }
    
    .btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 14px 28px; border-radius: 8px; font-weight: 700; font-size: 16px; text-decoration: none; transition: all 0.2s; cursor: pointer; border: none; }
    .btn-primary { background: #2563eb; color: #fff; box-shadow: 0 4px 14px rgba(37, 99, 235, 0.4); }
    .btn-primary:hover { background: #1d4ed8; transform: translateY(-1px); }
    .btn-secondary { background: #1e2433; color: #d1d5db; border: 1px solid var(--border); }
    .btn-secondary:hover { background: #283044; color: #fff; }
    .btn-danger { background: #dc2626; color: #fff; box-shadow: 0 4px 12px rgba(220, 38, 38, 0.3); }
    .btn-danger:hover { background: #b91c1c; transform: translateY(-1px); }
    .btn-gold { background: linear-gradient(135deg, #f59e0b, #d97706); color: #000; font-weight: 800; box-shadow: 0 4px 14px rgba(245, 158, 11, 0.3); }
    .btn-gold:hover { background: linear-gradient(135deg, #fbbf24, #f59e0b); transform: translateY(-1px); }
    .btn-sm { padding: 8px 16px; font-size: 13px; border-radius: 6px; }
    
    .form-group { margin-bottom: 20px; text-align: left; }
    .form-label { display: block; font-size: 14px; font-weight: 600; margin-bottom: 8px; color: #e2e8f0; }
    .input-text { width: 100%; background: #161a26; border: 1px solid var(--border); border-radius: 8px; padding: 12px 16px; color: #fff; font-size: 15px; outline: none; transition: border-color 0.2s, box-shadow 0.2s; }
    .input-text:focus { border-color: var(--accent); box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.25); }

    .badge-founding { background: linear-gradient(135deg, rgba(245, 158, 11, 0.2), rgba(217, 119, 6, 0.15)); border: 1px solid #f59e0b; color: #fbbf24; font-weight: 800; font-size: 13px; padding: 4px 12px; border-radius: 20px; display: inline-flex; align-items: center; gap: 6px; }
    .badge-pro { background: rgba(16, 185, 129, 0.15); border: 1px solid #10b981; color: #34d399; font-weight: 700; font-size: 13px; padding: 4px 12px; border-radius: 20px; display: inline-flex; align-items: center; gap: 6px; }
    .badge-free { background: #1e222f; border: 1px solid var(--border); color: #94a3b8; font-weight: 600; font-size: 13px; padding: 4px 12px; border-radius: 20px; display: inline-flex; align-items: center; gap: 6px; }

    .alert { padding: 14px 18px; border-radius: 8px; font-size: 14px; margin-bottom: 20px; line-height: 1.5; }
    .alert-success { background: rgba(16, 185, 129, 0.12); border: 1px solid #10b981; color: #a7f3d0; }
    .alert-error { background: rgba(239, 68, 68, 0.12); border: 1px solid #ef4444; color: #fca5a5; }
    .alert-info { background: rgba(59, 130, 246, 0.12); border: 1px solid #3b82f6; color: #bfdbfe; }

    .divider-text { display: flex; align-items: center; margin: 24px 0; color: var(--muted); font-size: 13px; text-transform: uppercase; letter-spacing: 0.5px; }
    .divider-text::before, .divider-text::after { content: ""; flex: 1; border-bottom: 1px solid var(--border); }
    .divider-text span { padding: 0 14px; }

    .device-item { background: #161a26; border: 1px solid var(--border); border-radius: 10px; padding: 18px 22px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; transition: border-color 0.2s; }
    .device-item:hover { border-color: #374151; }
    .device-info { display: flex; align-items: center; gap: 16px; }
    .device-icon { width: 44px; height: 44px; border-radius: 8px; background: #232734; display: flex; align-items: center; justify-content: center; font-size: 22px; flex-shrink: 0; }

    .hero-ctas { display: flex; flex-direction: column; align-items: center; gap: 12px; margin: 32px 0; }
    .cta-row { display: flex; gap: 16px; flex-wrap: wrap; justify-content: center; }
    .sub-download { font-size: 13px; color: var(--muted); }
    .sub-download a { color: #60a5fa; text-decoration: none; }
    .sub-download a:hover { text-decoration: underline; }
    .feature-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 20px; margin-bottom: 36px; }
    .feature-card { background: var(--card-bg); border: 1px solid var(--border); border-radius: 12px; padding: 24px; }
    .feature-card h3 { color: #fff; margin-top: 0; font-size: 18px; margin-bottom: 8px; }
    .feature-card p { font-size: 14px; margin-bottom: 0; }
    .compare-table { width: 100%; border-collapse: collapse; margin-top: 16px; }
    .compare-table th, .compare-table td { padding: 12px 16px; text-align: left; border-bottom: 1px solid var(--border); font-size: 14px; }
    .compare-table th { background: #161a26; color: #fff; font-weight: 700; }
    .compare-table td.highlight { color: #34d399; font-weight: 700; }
    .founding-banner { background: linear-gradient(135deg, rgba(245, 158, 11, 0.1), rgba(217, 119, 6, 0.05)); border: 1px solid rgba(245, 158, 11, 0.4); border-radius: 12px; padding: 28px; margin-bottom: 36px; text-align: center; }
    .founding-banner h2 { color: #fbbf24; margin-top: 0; font-size: 24px; margin-bottom: 8px; }
    .founding-banner p { color: #fde68a; font-size: 15px; margin-bottom: 20px; }
    .instruction-header {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 18px;
      padding-bottom: 14px;
      border-bottom: 1px solid var(--border);
    }
    .instruction-header h3 {
      font-size: 18px;
      font-weight: 700;
      color: #fff;
      margin: 0;
    }
    .platform-tag {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      padding: 3px 8px;
      border-radius: 4px;
      display: inline-block;
    }
    .tag-facebook { background: #1877f2; color: #fff; }
    .tag-youtube { background: #ef4444; color: #fff; }
    .tag-twitch { background: #9146ff; color: #fff; }
    .tag-kick { background: #53fc18; color: #000; font-weight: 800; }
    .tag-obs { background: #3b82f6; color: #fff; }

    ol.step-list {
      list-style: decimal outside;
      margin: 0 0 0 0;
      padding-left: 22px;
    }
    ol.step-list li {
      margin-bottom: 12px;
      padding-left: 8px;
      color: #d1d5db;
      font-size: 15px;
      line-height: 1.6;
    }
    ol.step-list li:last-child {
      margin-bottom: 0;
    }
    ol.step-list li strong {
      color: #fff;
    }
    .faq-item { border-bottom: 1px solid var(--border); padding: 18px 0; }
    .faq-item:last-child { border-bottom: none; padding-bottom: 0; }
    .faq-question { font-weight: 700; font-size: 16px; color: #fff; margin-bottom: 8px; }
    .faq-answer { font-size: 14px; color: #94a3b8; line-height: 1.6; }
    @keyframes spin { 100% { transform: rotate(360deg); } }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <a href="/" class="logo">
        <img src="/icon.svg" width="28" height="28" alt="Simple Streamer Logo" style="border-radius: 6px; display: block;" />
        SimpleStreamer
      </a>
      <nav>
        <a href="/">Home</a>
        <a href="/login" id="navAccountLink" class="highlight-nav">Login</a>
      </nav>
    </header>
    <main>
      ${bodyContent}
    </main>
    <footer>
      <div>© ${new Date().getFullYear()} Mahdi Badjelmane · Simple Streamer</div>
      <div class="footer-links">
        <a href="/privacy">Privacy</a>
        <a href="/terms">Terms</a>
        <a href="/data-deletion">Data Deletion</a>
        <a href="https://github.com/midimahdi/simple-streamer" target="_blank" rel="noopener">GitHub</a>
      </div>
    </footer>
  </div>
  <script>
    (function() {
      try {
        var token = localStorage.getItem('sb-uqxlgyhmbhzeyfcgxxji-auth-token');
        var navLink = document.getElementById('navAccountLink');
        var heroBtn = document.getElementById('heroAccountBtn');
        var isLoggedIn = false;
        if (token) {
          try {
            var parsed = JSON.parse(token);
            if (parsed && (parsed.access_token || parsed.user)) {
              isLoggedIn = true;
            }
          } catch (_) {
            if (token.length > 20) isLoggedIn = true;
          }
        }
        if (isLoggedIn) {
          if (navLink) {
            navLink.innerText = 'My Account';
            navLink.href = '/account';
          }
          if (heroBtn) {
            heroBtn.innerHTML = '👤 My Account';
            heroBtn.href = '/account';
          }
        } else {
          if (navLink) {
            navLink.innerText = 'Login';
            navLink.href = '/login';
          }
          if (heroBtn) {
            heroBtn.innerHTML = '👤 Login';
            heroBtn.href = '/login';
          }
        }
      } catch(e) {}
    })();
  </script>
</body>
</html>`;
}

function setupHtml(): string {
  return layout(
    'Activate Founding Pass',
    `<div style="max-width: 480px; margin: 40px auto 80px;">
      <div class="card" style="padding: 36px 32px; border-top: 4px solid #fbbf24;">
        <div style="text-align: center; margin-bottom: 24px;">
          <div style="display: inline-block; background: rgba(245, 158, 11, 0.15); border: 1px solid rgba(245, 158, 11, 0.4); color: #fbbf24; padding: 4px 14px; border-radius: 999px; font-size: 13px; font-weight: 700; margin-bottom: 12px;">
            🎉 Payment Confirmed
          </div>
          <h1 style="font-size: 24px; margin-bottom: 6px; color: #fff;">Activate Simple Streamer</h1>
          <p style="color: var(--muted); font-size: 14px; margin-bottom: 0; line-height: 1.5;">
            Your Lifetime Founding Pass is ready.
          </p>
        </div>

        <div id="setupAlert" style="display: none;" class="alert"></div>

        <!-- Step 1: Direct OBS Dock Activation -->
        <div id="obsDirectActivationCard" style="background: #141824; border: 1px solid #334155; border-radius: 10px; padding: 18px 20px; margin-bottom: 24px; text-align: left;">
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 8px;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <span id="obsStatusIcon" style="font-size: 18px;">⚡</span>
              <strong id="obsStatusTitle" style="color: #fff; font-size: 14px;">Activating OBS Studio Dock...</strong>
            </div>
            <span id="obsStatusBadge" style="background: rgba(245, 158, 11, 0.2); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.4); padding: 2px 10px; border-radius: 6px; font-size: 11px; font-weight: 700;">CONNECTING</span>
          </div>
          <p id="obsStatusDesc" style="color: var(--muted); font-size: 12px; margin: 0 0 10px; line-height: 1.4;">
            Connecting to Simple Streamer on this machine to automatically unlock your Pro license.
          </p>
          <div id="obsManualKeyRow" style="display: flex; align-items: center; gap: 8px; margin-top: 6px;">
            <input type="text" id="licenseTokenInput" readonly style="flex: 1; background: #0b0e14; border: 1px solid #334155; color: #94a3b8; font-family: monospace; font-size: 12px; padding: 6px 10px; border-radius: 6px;" value="" />
            <button type="button" id="btnCopyLicense" onclick="copyLicenseToken()" class="btn btn-secondary btn-sm" style="white-space: nowrap; font-size: 12px; padding: 6px 14px;">
              📋 Copy Key
            </button>
          </div>
        </div>

        <div style="border-top: 1px solid var(--border); margin: 24px 0 20px;"></div>

        <!-- Step 2: Save Account -->
        <div style="text-align: center; margin-bottom: 18px;">
          <div style="color: var(--muted); font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px;">STEP 2</div>
          <h2 style="font-size: 18px; margin: 0 0 6px; color: #fff;">Save Your Account</h2>
          <p style="color: var(--muted); font-size: 13px; margin: 0;">
            Sign in with Google to protect your license and sync presets across your 2 computers.
          </p>
        </div>

        <!-- Google OAuth Sign In -->
        <button id="googleSignInBtn" type="button" class="btn btn-secondary" style="width: 100%; display: flex; align-items: center; justify-content: center; gap: 10px; font-size: 15px; padding: 13px 20px; font-weight: 600;" onclick="handleGoogleSignIn()">
          <svg width="18" height="18" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"/>
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"/>
            <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.17 0 9.97 0 12s.45 3.83 1.25 5.42l4.03-3.15z"/>
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"/>
          </svg>
          <span>Sign In with Google</span>
        </button>

        <div class="divider-text">
          <span>or email magic link</span>
        </div>

        <!-- Email Magic Link Form -->
        <form id="magicLinkForm" onsubmit="handleMagicLink(event)">
          <div class="form-group">
            <label for="emailInput" class="form-label">Email address</label>
            <input 
              type="email" 
              id="emailInput" 
              class="input-text" 
              placeholder="name@example.com" 
              required 
              autocomplete="email" 
            />
          </div>
          <button type="submit" id="magicLinkBtn" class="btn btn-primary" style="width: 100%;">
            ✉️ Send Email Magic Link
          </button>
          <p style="color: var(--muted); font-size: 12px; margin-top: 12px; text-align: center; margin-bottom: 0;">
            No password required. We will send a secure one-click sign in link to your email.
          </p>
        </form>
      </div>
    </div>

    <script>
      (function() {
        var supabase = window.supabase.createClient(
          '${SUPABASE_PROJECT_URL}',
          '${SUPABASE_ANON_KEY}'
        );

        function showAlert(msg, isSuccess) {
          var el = document.getElementById('setupAlert');
          if (!el) return;
          el.className = 'alert ' + (isSuccess ? 'alert-success' : 'alert-error');
          el.innerHTML = msg;
          el.style.display = 'block';
        }

        function hideAlert() {
          var el = document.getElementById('setupAlert');
          if (el) el.style.display = 'none';
        }

        var urlParams = new URLSearchParams(window.location.search);
        var sessionId = urlParams.get('session_id') || urlParams.get('sessionId');
        if (sessionId) {
          try { sessionStorage.setItem('simple_streamer_stripe_session', sessionId); } catch(e) {}
        } else {
          try { sessionId = sessionStorage.getItem('simple_streamer_stripe_session'); } catch(e) {}
        }

        var dockSession = urlParams.get('session');
        if (dockSession) {
          try { sessionStorage.setItem('simple_streamer_dock_session', dockSession); } catch(e) {}
        } else {
          try { dockSession = sessionStorage.getItem('simple_streamer_dock_session'); } catch(e) {}
        }

        // --- STEP 1: IMMEDIATELY ACTIVATE OBS DOCK ON LOAD ---
        if (sessionId) {
          var tokenInput = document.getElementById('licenseTokenInput');
          if (tokenInput) tokenInput.value = sessionId;

          var obsIcon = document.getElementById('obsStatusIcon');
          var obsTitle = document.getElementById('obsStatusTitle');
          var obsBadge = document.getElementById('obsStatusBadge');
          var obsDesc = document.getElementById('obsStatusDesc');

          // Attempt local bridge activation
          fetch('http://127.0.0.1:45455/save-auth?token=' + encodeURIComponent(sessionId), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: sessionId })
          }).then(function(r) { return r.json(); }).then(function(res) {
            if (obsIcon) obsIcon.innerText = '✅';
            if (obsTitle) obsTitle.innerText = 'OBS Studio Dock Activated!';
            if (obsBadge) {
              obsBadge.innerText = 'PRO UNLOCKED';
              obsBadge.style.background = 'rgba(52, 211, 153, 0.2)';
              obsBadge.style.color = '#34d399';
              obsBadge.style.border = '1px solid rgba(52, 211, 153, 0.4)';
            }
            if (obsDesc) obsDesc.innerText = 'Simple Streamer on this PC is now active on Pro. Switch back to OBS Studio to stream.';
            fetch('http://127.0.0.1:45455/focus-obs', { mode: 'no-cors' }).catch(function() {});
          }).catch(function() {
            if (obsIcon) obsIcon.innerText = '🔑';
            if (obsTitle) obsTitle.innerText = 'Instant OBS License Key';
            if (obsBadge) {
              obsBadge.innerText = 'READY';
              obsBadge.style.background = 'rgba(59, 130, 246, 0.2)';
              obsBadge.style.color = '#60a5fa';
              obsBadge.style.border = '1px solid rgba(59, 130, 246, 0.4)';
            }
            if (obsDesc) obsDesc.innerText = 'Paste this key into OBS Dock Settings [⚙] -> [Paste Token], or sign in below to link your account.';
          });
        }

        window.copyLicenseToken = function() {
          var input = document.getElementById('licenseTokenInput');
          var btn = document.getElementById('btnCopyLicense');
          if (!input || !input.value) return;
          if (navigator.clipboard) {
            navigator.clipboard.writeText(input.value).then(function() {
              if (btn) {
                var orig = btn.innerText;
                btn.innerText = '✓ Copied!';
                setTimeout(function() { btn.innerText = orig; }, 2500);
              }
              showAlert('License key copied! In your OBS Studio dock, click Settings [⚙] -> [Paste Token] to activate.', true);
            }).catch(function() {
              input.select();
            });
          } else {
            input.select();
          }
        };

        // --- STEP 2: LINK PERMANENT ACCOUNT ---
        async function handleAuthenticated(session) {
          if (!session || !session.user) return;
          var user = session.user;

          showAlert('Linking your license to your account...', true);

          if (sessionId) {
            try {
              await supabase.rpc('claim_prepaid_session', {
                p_session_id: sessionId,
                p_user_id: user.id,
                p_user_email: user.email
              });
            } catch (err) {
              console.warn('claim_prepaid_session error:', err);
            }
          }

          if (dockSession && session.access_token) {
            try {
              await fetch('/api/auth-session', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  sessionId: dockSession,
                  token: session.access_token,
                  user: { id: user.id, email: user.email }
                })
              });
            } catch(e) {}
          }

          try {
            fetch('http://127.0.0.1:45455/save-auth', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ token: session.access_token })
            }).catch(function() {});
            fetch('http://127.0.0.1:45455/focus-obs', { mode: 'no-cors' }).catch(function() {});
          } catch(e) {}

          window.location.replace('/account?upgraded=true');
        }

        supabase.auth.getSession().then(function(res) {
          if (res && res.data && res.data.session) {
            handleAuthenticated(res.data.session);
          }
        });

        supabase.auth.onAuthStateChange(function(event, session) {
          if (session) {
            handleAuthenticated(session);
          }
        });

        function getSetupRedirectUrl() {
          var target = window.location.origin + '/setup';
          var params = [];
          if (sessionId) params.push('session_id=' + encodeURIComponent(sessionId));
          if (dockSession) params.push('session=' + encodeURIComponent(dockSession));
          if (params.length > 0) target += '?' + params.join('&');
          return target;
        }

        window.handleGoogleSignIn = async function() {
          hideAlert();
          var btn = document.getElementById('googleSignInBtn');
          if (btn) {
            btn.style.opacity = '0.6';
            btn.style.pointerEvents = 'none';
          }
          try {
            var res = await supabase.auth.signInWithOAuth({
              provider: 'google',
              options: {
                redirectTo: getSetupRedirectUrl()
              }
            });
            if (res.error) {
              showAlert('Google Sign In error: ' + res.error.message, false);
              if (btn) {
                btn.style.opacity = '1';
                btn.style.pointerEvents = 'auto';
              }
            }
          } catch(err) {
            showAlert('Sign in failed. Please try again.', false);
            if (btn) {
              btn.style.opacity = '1';
              btn.style.pointerEvents = 'auto';
            }
          }
        };

        window.handleMagicLink = async function(e) {
          e.preventDefault();
          hideAlert();
          var input = document.getElementById('emailInput');
          var btn = document.getElementById('magicLinkBtn');
          if (!input || !input.value) return;

          var email = input.value.trim();
          if (btn) {
            btn.disabled = true;
            btn.innerText = 'Sending link...';
          }

          try {
            var res = await supabase.auth.signInWithOtp({
              email: email,
              options: {
                emailRedirectTo: getSetupRedirectUrl()
              }
            });
            if (res.error) {
              showAlert(res.error.message, false);
              if (btn) {
                btn.disabled = false;
                btn.innerText = '✉️ Send Email Magic Link';
              }
            } else {
              showAlert('✨ Magic link sent to <strong>' + email + '</strong>! Open the link in your email to activate your account.', true);
              if (btn) {
                btn.innerText = '✓ Link Sent';
              }
            }
          } catch(err) {
            showAlert('Failed to send magic link. Please try again.', false);
            if (btn) {
              btn.disabled = false;
              btn.innerText = '✉️ Send Email Magic Link';
            }
          }
        };
      })();
    </script>`,
    '',
    'Activate your Simple Streamer Pro founding lifetime license and connect your OBS dock.',
    '/setup'
  );
}

function loginHtml(): string {
  return layout(
    'Login',
    `<div style="max-width: 440px; margin: 40px auto 80px;">
      <div class="card" style="padding: 36px 32px; border-top: 4px solid var(--accent);">
        <div style="text-align: center; margin-bottom: 24px;">
          <h1 style="font-size: 24px; margin-bottom: 6px;">Sign In to Simple Streamer</h1>
          <p style="color: var(--muted); font-size: 14px; margin-bottom: 0;">
            Sign in to manage your active broadcasting machines and access Pro features.
          </p>
        </div>

        <div id="loginAlert" style="display: none;" class="alert"></div>

        <!-- Google OAuth Sign In -->
        <button id="googleSignInBtn" type="button" class="btn btn-secondary" style="width: 100%; display: flex; align-items: center; justify-content: center; gap: 10px; font-size: 15px; padding: 13px 20px; font-weight: 600;" onclick="handleGoogleSignIn()">
          <svg width="18" height="18" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"/>
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"/>
            <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.17 0 9.97 0 12s.45 3.83 1.25 5.42l4.03-3.15z"/>
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"/>
          </svg>
          <span>Sign In with Google</span>
        </button>

        <div class="divider-text">
          <span>or email magic link</span>
        </div>

        <!-- Email Magic Link Form -->
        <form id="magicLinkForm" onsubmit="handleMagicLink(event)">
          <div class="form-group">
            <label for="emailInput" class="form-label">Email address</label>
            <input 
              type="email" 
              id="emailInput" 
              class="input-text" 
              placeholder="streamer@example.com" 
              required 
              autocomplete="email" 
            />
          </div>
          <button type="submit" id="magicLinkBtn" class="btn btn-primary" style="width: 100%;">
            ✉️ Send Email Magic Link
          </button>
          <p style="color: var(--muted); font-size: 12px; margin-top: 12px; text-align: center; margin-bottom: 0;">
            No password required. We will send a secure one-click sign in link to your email.
          </p>
        </form>
      </div>
    </div>

    <script>
      (function() {
        var supabase = window.supabase.createClient(
          '${SUPABASE_PROJECT_URL}',
          '${SUPABASE_ANON_KEY}'
        );

        function showAlert(msg, isSuccess) {
          var el = document.getElementById('loginAlert');
          if (!el) return;
          el.className = 'alert ' + (isSuccess ? 'alert-success' : 'alert-error');
          el.innerHTML = msg;
          el.style.display = 'block';
        }

        function hideAlert() {
          var el = document.getElementById('loginAlert');
          if (el) el.style.display = 'none';
        }

        var urlParams = new URLSearchParams(window.location.search);
        var dockSession = urlParams.get('session');
        if (dockSession) {
          try { sessionStorage.setItem('simple_streamer_dock_session', dockSession); } catch(e) {}
        }

        function getAccountRedirectUrl() {
          var target = window.location.origin + '/account';
          if (dockSession) {
            target += '?session=' + encodeURIComponent(dockSession);
          }
          return target;
        }

        // Auto-redirect if already authenticated
        supabase.auth.getSession().then(function(res) {
          if (res && res.data && res.data.session) {
            window.location.replace(getAccountRedirectUrl());
          }
        });

        supabase.auth.onAuthStateChange(function(event, session) {
          if (session) {
            window.location.replace(getAccountRedirectUrl());
          }
        });

        window.handleGoogleSignIn = async function() {
          hideAlert();
          var btn = document.getElementById('googleSignInBtn');
          if (btn) {
            btn.style.opacity = '0.6';
            btn.style.pointerEvents = 'none';
          }
          try {
            var res = await supabase.auth.signInWithOAuth({
              provider: 'google',
              options: {
                redirectTo: getAccountRedirectUrl()
              }
            });
            if (res.error) {
              showAlert(res.error.message, false);
              if (btn) {
                btn.style.opacity = '1';
                btn.style.pointerEvents = 'auto';
              }
            }
          } catch (err) {
            showAlert('Sign in failed: ' + (err.message || err), false);
            if (btn) {
              btn.style.opacity = '1';
              btn.style.pointerEvents = 'auto';
            }
          }
        };

        window.handleMagicLink = async function(e) {
          e.preventDefault();
          hideAlert();
          var emailInput = document.getElementById('emailInput');
          var btn = document.getElementById('magicLinkBtn');
          var email = emailInput ? emailInput.value.trim() : '';

          if (!email) return;

          if (btn) {
            btn.disabled = true;
            btn.innerText = 'Sending Link...';
          }

          try {
            var res = await supabase.auth.signInWithOtp({
              email: email,
              options: {
                emailRedirectTo: window.location.origin + '/account'
              }
            });

            if (res.error) {
              showAlert(res.error.message, false);
            } else {
              showAlert('✨ Magic link sent! Please check your inbox at <strong>' + email + '</strong> and click the link to sign in.', true);
              if (emailInput) emailInput.value = '';
            }
          } catch (err) {
            showAlert('Failed to send magic link: ' + (err.message || err), false);
          } finally {
            if (btn) {
              btn.disabled = false;
              btn.innerText = '✉️ Send Email Magic Link';
            }
          }
        };
      })();
    </script>`,
    '',
    'Log in to your Simple Streamer broadcaster account to manage paired devices and stream credentials.',
    '/login'
  );
}

function accountHtml(): string {
  return layout(
    'Broadcaster Account',
    `<!-- Loading Overlay -->
    <div id="accountLoading" style="text-align: center; padding: 80px 20px;">
      <div style="font-size: 36px; margin-bottom: 16px; animation: spin 1s linear infinite; display: inline-block;">⏳</div>
      <h2 style="margin: 0; color: #fff;">Verifying Session...</h2>
      <p style="color: var(--muted); margin-top: 8px;">Connecting to your Simple Streamer account...</p>
    </div>

    <!-- Main Account Dashboard -->
    <div id="accountContent" style="display: none;">
      <!-- Profile Header -->
      <div class="card" style="margin-bottom: 24px; padding: 24px 32px;">
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px;">
          <div style="display: flex; align-items: center; gap: 16px;">
            <div id="userAvatar" style="width: 52px; height: 52px; border-radius: 50%; background: #1e293b; border: 2px solid var(--border); display: flex; align-items: center; justify-content: center; font-size: 24px; color: #fff; flex-shrink: 0; overflow: hidden;">
              👤
            </div>
            <div>
              <div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap;">
                <h1 id="userDisplayName" style="font-size: 20px; margin-bottom: 0; color: #fff; font-weight: 700;">user@example.com</h1>
                <span id="userBadge" class="badge-free">Checking...</span>
              </div>
              <div style="color: var(--muted); font-size: 13px; margin-top: 4px; display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                <span id="userEmailSub">user@example.com</span>
                <span>·</span>
                <span style="display: inline-flex; align-items: center; gap: 6px;">
                  Support ID: <code id="userIdShort" style="font-size: 12px; cursor: pointer; background: #1e2434; padding: 2px 6px; border-radius: 4px; border: 1px solid #334155; color: #93c5fd;" title="Click to copy support reference" onclick="copyAccountId()">...</code>
                  <button type="button" onclick="copyAccountId()" style="background: none; border: none; color: #60a5fa; cursor: pointer; font-size: 13px; padding: 0;" title="Copy Support Reference">📋</button>
                </span>
              </div>
            </div>
          </div>
          <div>
            <button onclick="handleSignOut()" class="btn btn-secondary btn-sm" style="display: flex; align-items: center; gap: 6px;">
              🚪 Sign Out
            </button>
          </div>
        </div>
      </div>

      <div id="accountAlert" style="display: none;" class="alert"></div>

      <!-- Plan & Slot Highlights -->
      <div class="feature-grid" style="margin-bottom: 24px;">
        <div class="feature-card">
          <div style="color: var(--muted); font-size: 12px; text-transform: uppercase; font-weight: 700; margin-bottom: 6px;">Subscription Status</div>
          <h3 id="planTitle" style="color: #fbbf24; margin: 0 0 6px;">Lifetime Founding Pro</h3>
          <p id="planDesc" style="font-size: 13px; color: #d1d5db; margin: 0;">Lifetime Pro access with unified title & description automation, multi-platform streaming, and cloud remote control.</p>
          <div id="planActionArea" style="margin-top: 14px;"></div>
        </div>
        <div class="feature-card">
          <div style="color: var(--muted); font-size: 12px; text-transform: uppercase; font-weight: 700; margin-bottom: 6px;">Broadcasting Slots</div>
          <h3 id="deviceSlotCount" style="color: #fff; margin: 0 0 6px;">Active Devices</h3>
          <p style="font-size: 13px; color: #d1d5db; margin: 0;">Simple Streamer supports up to 2 active workstations. Revoke any machine below to instantly free its slot.</p>
        </div>
      </div>

      <!-- Broadcaster Profile & Account Details Card -->
      <div class="card" style="margin-bottom: 24px; padding: 24px 32px;">
        <div style="margin-bottom: 18px;">
          <h2 style="margin: 0 0 4px; font-size: 18px; color: #fff;">Profile & Broadcaster Details</h2>
          <p style="color: var(--muted); font-size: 13px; margin: 0;">
            Manage your broadcaster display name and login credentials.
          </p>
        </div>

        <form id="profileForm" onsubmit="handleUpdateProfile(event)">
          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-bottom: 16px;">
            <div class="form-group" style="margin-bottom: 0;">
              <label for="firstNameInput" class="form-label" style="font-size: 13px; color: #94a3b8; margin-bottom: 6px; display: block;">First Name</label>
              <input type="text" id="firstNameInput" class="input-text" placeholder="First Name" />
            </div>
            <div class="form-group" style="margin-bottom: 0;">
              <label for="lastNameInput" class="form-label" style="font-size: 13px; color: #94a3b8; margin-bottom: 6px; display: block;">Last Name</label>
              <input type="text" id="lastNameInput" class="input-text" placeholder="Last Name" />
            </div>
          </div>
          <div style="display: flex; justify-content: flex-end; margin-bottom: 20px;">
            <button type="submit" id="btnSaveProfile" class="btn btn-primary btn-sm">
              💾 Save Profile
            </button>
          </div>
        </form>

        <div style="border-top: 1px solid var(--border); padding-top: 20px;">
          <h3 style="margin: 0 0 4px; font-size: 15px; color: #fff;">Change Account Email</h3>
          <p style="color: var(--muted); font-size: 13px; margin: 0 0 14px;">
            Enter your new email address. A confirmation link will be sent to verify the update.
          </p>

          <form id="emailForm" onsubmit="handleUpdateEmail(event)" style="display: flex; gap: 12px; flex-wrap: wrap; align-items: flex-end;">
            <div class="form-group" style="flex: 1; min-width: 240px; margin-bottom: 0;">
              <label for="newEmailInput" class="form-label" style="font-size: 13px; color: #94a3b8; margin-bottom: 6px; display: block;">New Email Address</label>
              <input type="email" id="newEmailInput" class="input-text" placeholder="new-email@example.com" required />
            </div>
            <button type="submit" id="btnUpdateEmail" class="btn btn-secondary btn-sm" style="height: 44px; white-space: nowrap;">
              ✉️ Update Email
            </button>
          </form>
        </div>
      </div>

      <!-- OBS Studio Connection Token Card -->
      <div class="card" style="border: 1px solid rgba(59, 130, 246, 0.4); background: #0c1322; margin-bottom: 24px; padding: 20px 24px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; flex-wrap: wrap; gap: 12px;">
          <div>
            <h3 style="margin: 0; color: #60a5fa; font-size: 16px;">🔑 OBS Studio Dock License Token</h3>
            <p style="font-size: 13px; color: #94a3b8; margin: 4px 0 0;">
              Copy this token and click <strong>[Paste Token]</strong> inside your Simple Streamer OBS dock (under <strong>Settings [⚙] -> Account & Pass</strong>) to link this workstation.
            </p>
          </div>
          <button class="btn btn-primary btn-sm" id="btnCopyDockToken" onclick="copyDockToken()" style="white-space: nowrap;">
            📋 Copy Dock Token
          </button>
        </div>
        <div style="margin-top: 10px;">
          <input type="password" id="dockTokenInput" readonly style="width: 100%; font-family: monospace; font-size: 11px; padding: 8px 10px; background: #070b14; border: 1px solid #1e293b; color: #93c5fd; border-radius: 6px; box-sizing: border-box;" />
        </div>
      </div>

      <!-- Registered Devices Card -->
      <div class="card">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 12px;">
          <div>
            <h2 style="margin: 0; font-size: 20px; color: #fff;">Registered Devices & Workstations</h2>
            <p style="color: var(--muted); font-size: 14px; margin: 4px 0 0;">
              Hardware machines currently authorized to broadcast through your Simple Streamer license.
            </p>
          </div>
          <div>
            <button onclick="loadDevices()" class="btn btn-secondary btn-sm" style="display: flex; align-items: center; gap: 6px;">
              🔄 Refresh List
            </button>
          </div>
        </div>

        <div id="deviceList">
          <div style="color: var(--muted); text-align: center; padding: 24px;">Loading devices...</div>
        </div>
      </div>

      <!-- Help / Instructions Card -->
      <div class="card" style="border-left: 4px solid var(--accent); background: #121520;">
        <h3 style="margin-top: 0; font-size: 16px; color: #fff;">💡 Linking a New Broadcasting Computer</h3>
        <ol class="step-list" style="margin-top: 12px;">
          <li>Install and launch <strong>Simple Streamer</strong> inside OBS Studio on your machine.</li>
          <li>Click the <strong>Settings [⚙]</strong> icon in the Simple Streamer OBS dock.</li>
          <li>Log in with your account credentials. Your workstation hardware ID will register automatically in one of your available slots.</li>
        </ol>
      </div>
    </div>

    <script>
      (function() {
        var supabase = window.supabase.createClient(
          '${SUPABASE_PROJECT_URL}',
          '${SUPABASE_ANON_KEY}'
        );

        var currentUser = null;
        var initialized = false;

        function escapeHtml(str) {
          if (!str) return '';
          return String(str).replace(/[&<>"']/g, function(m) {
            switch (m) {
              case '&': return '&amp;';
              case '<': return '&lt;';
              case '>': return '&gt;';
              case '"': return '&quot;';
              case "'": return '&#039;';
              default: return m;
            }
          });
        }

        function escapeJs(str) {
          if (!str) return '';
          return JSON.stringify(String(str)).slice(1, -1);
        }

        window.showAccountAlert = function(msg, type) {
          var el = document.getElementById('accountAlert');
          if (!el) return;
          el.className = 'alert ' + (type === 'success' ? 'alert-success' : 'alert-error');
          el.innerHTML = msg;
          el.style.display = 'block';
          setTimeout(function() {
            if (el) el.style.display = 'none';
          }, 6000);
        };

        async function initDashboard(session) {
          if (!session || !session.user) return;
          currentUser = session.user;
          initialized = true;

          // Instantly reveal dashboard
          var loadingEl = document.getElementById('accountLoading');
          var contentEl = document.getElementById('accountContent');
          if (loadingEl) loadingEl.style.display = 'none';
          if (contentEl) contentEl.style.display = 'block';

          var meta = currentUser.user_metadata || {};
          var avatarEl = document.getElementById('userAvatar');
          if (avatarEl && (meta.avatar_url || meta.picture)) {
            var picUrl = meta.avatar_url || meta.picture;
            avatarEl.innerHTML = '<img src="' + escapeHtml(picUrl) + '" style="width: 100%; height: 100%; object-fit: cover;" alt="Avatar" />';
          }

          var supportRef = 'SS-' + (currentUser.id ? (currentUser.id.slice(0, 4) + '-' + currentUser.id.slice(-4)).toUpperCase() : 'UNKNOWN');
          var idEl = document.getElementById('userIdShort');
          if (idEl) {
            idEl.innerText = supportRef;
          }

          window.copyAccountId = function() {
            if (navigator.clipboard) {
              navigator.clipboard.writeText(supportRef).then(function() {
                window.showAccountAlert('Support Reference ID copied: ' + supportRef, 'success');
              }).catch(function() {
                window.showAccountAlert('Support ID: ' + supportRef, 'success');
              });
            } else {
              window.showAccountAlert('Support ID: ' + supportRef, 'success');
            }
          };

          // Fetch profile for subscription status & founding member badge
          try {
            var profRes = await supabase
              .from('profiles')
              .select('*')
              .eq('id', currentUser.id)
              .single();

            var profile = profRes ? profRes.data : null;
            var isFounding = Boolean(profile && (profile.is_founding_member || profile.subscription_status === 'lifetime_founding'));
            var isPro = isFounding || Boolean(profile && profile.subscription_status === 'pro');

            var badgeEl = document.getElementById('userBadge');
            var planTitleEl = document.getElementById('planTitle');
            var planDescEl = document.getElementById('planDesc');
            var actionArea = document.getElementById('planActionArea');

            if (badgeEl && planTitleEl && planDescEl) {
              if (isFounding) {
                badgeEl.className = 'badge-founding';
                badgeEl.innerHTML = '🔥 Founding Member · Lifetime Pro';
                planTitleEl.innerHTML = '🔥 Founding Member · Lifetime Pro';
                planTitleEl.style.color = '#fbbf24';
                planDescEl.innerText = 'Founding Member Pass active. Lifetime Pro access with zero recurring subscription fees.';
                if (actionArea) actionArea.innerHTML = '<span style="color: #fbbf24; font-size: 13px; font-weight: 700;">✓ Lifetime Pro Pass (No renewal fees)</span>';
              } else if (isPro) {
                badgeEl.className = 'badge-pro';
                badgeEl.innerHTML = '⭐ Pro Active';
                planTitleEl.innerHTML = '⭐ Pro Active';
                planTitleEl.style.color = '#34d399';
                planDescEl.innerText = 'Active Pro subscriber with multi-platform automated broadcast orchestration and remote control.';
                if (actionArea) actionArea.innerHTML = '<span style="color: #34d399; font-size: 13px; font-weight: 700;">✓ Pro Subscription Active ($24/yr)</span>';
              } else {
                badgeEl.className = 'badge-free';
                badgeEl.innerHTML = 'Free Tier';
                planTitleEl.innerHTML = 'Free Tier';
                planTitleEl.style.color = '#94a3b8';
                planDescEl.innerText = 'Community edition. Stream to multiple platforms with 0% extra CPU directly from OBS.';
                if (actionArea) {
                  var lifetimeUrl = 'https://buy.stripe.com/9B6cN59bg8tVcQI1XS5EY03?client_reference_id=' + encodeURIComponent(currentUser.id) + '&prefilled_email=' + encodeURIComponent(currentUser.email || '');
                  var annualUrl = 'https://buy.stripe.com/28E5kD9bg11t9Ewbys5EY05?client_reference_id=' + encodeURIComponent(currentUser.id) + '&prefilled_email=' + encodeURIComponent(currentUser.email || '');
                  actionArea.innerHTML = '<div style="display: flex; gap: 10px; flex-wrap: wrap; align-items: center;"><a href="' + lifetimeUrl + '" class="btn btn-gold btn-sm" style="display: inline-flex; align-items: center; gap: 6px;">🔥 Claim Lifetime Deal — $10 Once</a><a href="' + annualUrl + '" class="btn btn-secondary btn-sm" style="display: inline-flex; align-items: center; gap: 6px;">Annual $24/yr</a></div>';
                }
              }
            }

            var fName = (profile && profile.first_name) || meta.first_name || '';
            var lName = (profile && profile.last_name) || meta.last_name || '';
            if (!fName && (meta.full_name || meta.name)) {
              var rawName = (meta.full_name || meta.name || '').trim();
              var nameParts = rawName.split(' ');
              fName = nameParts[0] || '';
              lName = nameParts.slice(1).join(' ') || '';
            }

            var fInput = document.getElementById('firstNameInput');
            var lInput = document.getElementById('lastNameInput');
            if (fInput) fInput.value = fName;
            if (lInput) lInput.value = lName;

            var displayName = (fName + ' ' + lName).trim() || meta.full_name || meta.name || currentUser.email || 'Broadcaster';
            var nameEl = document.getElementById('userDisplayName');
            var emailSubEl = document.getElementById('userEmailSub');
            if (nameEl) nameEl.innerText = displayName;
            if (emailSubEl) emailSubEl.innerText = currentUser.email || '';
          } catch (e) {
            console.error('Error fetching profile:', e);
          }

          window.handleUpdateProfile = async function(e) {
            e.preventDefault();
            var btn = document.getElementById('btnSaveProfile');
            var fIn = document.getElementById('firstNameInput');
            var lIn = document.getElementById('lastNameInput');
            var fVal = fIn ? fIn.value.trim() : '';
            var lVal = lIn ? lIn.value.trim() : '';

            if (btn) {
              btn.disabled = true;
              btn.innerText = 'Saving...';
            }

            try {
              var updateRes = await supabase
                .from('profiles')
                .update({
                  first_name: fVal,
                  last_name: lVal,
                  updated_at: new Date().toISOString()
                })
                .eq('id', currentUser.id);

              if (updateRes.error) {
                window.showAccountAlert('Failed to update profile: ' + updateRes.error.message, 'error');
              } else {
                await supabase.auth.updateUser({
                  data: {
                    first_name: fVal,
                    last_name: lVal,
                    full_name: (fVal + ' ' + lVal).trim()
                  }
                });
                var newDisplay = (fVal + ' ' + lVal).trim() || currentUser.email || 'Broadcaster';
                var dEl = document.getElementById('userDisplayName');
                if (dEl) dEl.innerText = newDisplay;
                window.showAccountAlert('✓ Profile details saved successfully!', 'success');
              }
            } catch (err) {
              window.showAccountAlert('Error saving profile: ' + (err.message || err), 'error');
            } finally {
              if (btn) {
                btn.disabled = false;
                btn.innerText = '💾 Save Profile';
              }
            }
          };

          window.handleUpdateEmail = async function(e) {
            e.preventDefault();
            var emailIn = document.getElementById('newEmailInput');
            var newEmail = emailIn ? emailIn.value.trim() : '';
            var btn = document.getElementById('btnUpdateEmail');

            if (!newEmail) return;
            if (newEmail.toLowerCase() === (currentUser.email || '').toLowerCase()) {
              window.showAccountAlert('Please enter a new email address different from your current one.', 'error');
              return;
            }

            if (btn) {
              btn.disabled = true;
              btn.innerText = 'Sending Link...';
            }

            try {
              var res = await supabase.auth.updateUser({ email: newEmail });
              if (res.error) {
                window.showAccountAlert('Error updating email: ' + res.error.message, 'error');
              } else {
                window.showAccountAlert('✉️ Confirmation link sent to <strong>' + escapeHtml(newEmail) + '</strong>. Please check your inbox and click the link to confirm the change.', 'success');
                if (emailIn) emailIn.value = '';
              }
            } catch (err) {
              window.showAccountAlert('Unexpected error updating email: ' + (err.message || err), 'error');
            } finally {
              if (btn) {
                btn.disabled = false;
                btn.innerText = '✉️ Update Email';
              }
            }
          };

          window.startStripeCheckout = async function() {
            var btn = document.getElementById('btnUpgradePro');
            if (btn) {
              btn.disabled = true;
              btn.innerText = 'Redirecting to Stripe...';
            }
            try {
              var sessRes = await supabase.auth.getSession();
              var user = sessRes.data.session ? sessRes.data.session.user : null;
              if (!user) {
                window.location.href = '/login';
                return;
              }
              var basePaymentUrl = 'https://buy.stripe.com/28E5kD9bg11t9Ewbys5EY05';
              var checkoutUrl = basePaymentUrl + '?client_reference_id=' + encodeURIComponent(user.id) + '&prefilled_email=' + encodeURIComponent(user.email || '');
              window.location.href = checkoutUrl;
            } catch (err) {
              window.showAccountAlert('Error redirecting to Stripe: ' + err.message, 'error');
              if (btn) {
                btn.disabled = false;
                btn.innerText = '⭐ Upgrade to Pro — $24/yr';
              }
            }
          };

          // Handle post-checkout notifications
          var urlQuery = new URLSearchParams(window.location.search);
          if (urlQuery.get('upgraded') === 'true') {
            window.showAccountAlert('🎉 Upgrade successful! Your Simple Streamer Pro license is now active.', 'success');
          } else if (urlQuery.get('canceled') === 'true') {
            window.showAccountAlert('Stripe checkout was canceled. Your account remains on the Free tier.', 'info');
          }

          // Auto-link to OBS Studio if launched from dock session
          var urlParams = new URLSearchParams(window.location.search);
          var dockSession = urlParams.get('session');
          if (!dockSession) {
            try { dockSession = sessionStorage.getItem('simple_streamer_dock_session'); } catch(e) {}
          }
          if (dockSession && session.access_token) {
            fetch('/api/auth-session', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                sessionId: dockSession,
                token: session.access_token,
                user: { id: session.user?.id, email: session.user?.email }
              })
            }).then(function(res) {
              if (res.ok) {
                try { sessionStorage.removeItem('simple_streamer_dock_session'); } catch(e) {}
                window.showAccountAlert('✨ OBS Studio Linked Automatically! You can switch back to OBS.', 'success');
                fetch('http://127.0.0.1:45455/focus-obs', { mode: 'no-cors' }).catch(function() {});
              }
            }).catch(function(err) {
              console.warn('Auto-link notice:', err);
            });
          }

          // Populate OBS Dock token
          var tokenInput = document.getElementById('dockTokenInput');
          if (tokenInput && session.access_token) {
            tokenInput.value = session.access_token;
          }

          // Automatically sync license token to local desktop OBS bridge if running on broadcaster's PC
          if (session && session.access_token) {
            fetch('http://127.0.0.1:45455/save-auth', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ token: session.access_token }),
            }).catch(function() {});
          }

          window.copyDockToken = function() {
            if (session && session.access_token) {
              navigator.clipboard.writeText(session.access_token).then(function() {
                var btn = document.getElementById('btnCopyDockToken');
                if (btn) {
                  var orig = btn.innerText;
                  btn.innerText = '✓ Copied!';
                  setTimeout(function() { btn.innerText = orig; }, 2500);
                }
                window.showAccountAlert('License token copied! In your OBS Studio dock, click [⚙] Settings -> [Paste Token] to activate.', 'success');
              }).catch(function() {
                if (tokenInput) {
                  tokenInput.type = 'text';
                  tokenInput.select();
                  document.execCommand('copy');
                  tokenInput.type = 'password';
                  window.showAccountAlert('License token copied! In your OBS Studio dock, click [⚙] Settings -> [Paste Token] to activate.', 'success');
                }
              });
            }
          };

          await window.loadDevices();
        }

        window.loadDevices = async function() {
          var deviceListEl = document.getElementById('deviceList');
          if (!deviceListEl) return;
          deviceListEl.innerHTML = '<div style="color: var(--muted); text-align: center; padding: 24px;">Loading registered devices...</div>';

          try {
            var res = await supabase
              .from('user_devices')
              .select('*')
              .order('last_active_at', { ascending: false });

            if (res.error) {
              deviceListEl.innerHTML = '<div class="alert alert-error">Error loading devices: ' + escapeHtml(res.error.message) + '</div>';
              return;
            }

            var devices = (res.data || []).filter(function(d) {
              if (d && d.hwid && d.hwid.indexOf('obs_dock_') === 0) {
                // Auto-purge legacy synthetic dock entry
                supabase.from('user_devices').delete().eq('id', d.id).then(function() {});
                return false;
              }
              return true;
            });
            var countEl = document.getElementById('deviceSlotCount');
            if (countEl) {
              countEl.innerText = devices.length + ' of 2 Devices Active';
            }

            if (devices.length === 0) {
              deviceListEl.innerHTML = [
                '<div style="text-align: center; padding: 36px 20px; background: #161a26; border-radius: 10px; border: 1px dashed var(--border);">',
                '  <div style="font-size: 36px; margin-bottom: 12px;">💻</div>',
                '  <h3 style="color: #fff; margin-bottom: 6px; font-size: 17px;">No Devices Registered</h3>',
                '  <p style="color: var(--muted); font-size: 14px; max-width: 480px; margin: 0 auto;">',
                '    You do not have any streaming computers linked to this account yet. Launch the Simple Streamer OBS dock or sign in on Windows/Mac to register this machine.',
                '  </p>',
                '</div>'
              ].join('');
              return;
            }

            var html = '';
            for (var i = 0; i < devices.length; i++) {
              var dev = devices[i];
              var rawHwid = dev.hwid || '';
              var hwidSnippet = rawHwid.length > 18 
                ? rawHwid.slice(0, 8) + '...' + rawHwid.slice(-6)
                : (rawHwid || 'Unknown HWID');
              var lastActive = dev.last_active_at 
                ? new Date(dev.last_active_at).toLocaleString() 
                : 'Recently active';
              var devName = dev.device_name || 'Broadcasting Workstation';

              html += [
                '<div class="device-item" id="device-' + escapeHtml(dev.id) + '">',
                '  <div class="device-info">',
                '    <div class="device-icon">🖥️</div>',
                '    <div>',
                '      <div style="font-weight: 700; color: #fff; font-size: 16px; margin-bottom: 4px;">' + escapeHtml(devName) + '</div>',
                '      <div style="font-size: 13px; color: var(--muted); display: flex; gap: 16px; flex-wrap: wrap;">',
                '        <span>HWID: <code style="font-size: 12px;">' + escapeHtml(hwidSnippet) + '</code></span>',
                '        <span>Last Active: <strong style="color: #e2e8f0;">' + escapeHtml(lastActive) + '</strong></span>',
                '      </div>',
                '    </div>',
                '  </div>',
                '  <div>',
                '    <button class="btn btn-danger btn-sm btn-revoke-device" data-id="' + escapeHtml(dev.id) + '" data-name="' + escapeHtml(devName) + '">',
                '      🗑️ Revoke Device',
                '    </button>',
                '  </div>',
                '</div>'
              ].join('');
            }
            deviceListEl.innerHTML = html;

            deviceListEl.onclick = function(e) {
              var btn = e.target.closest('.btn-revoke-device');
              if (btn) {
                var dId = btn.getAttribute('data-id');
                var dName = btn.getAttribute('data-name');
                if (dId) revokeDevice(dId, dName || 'Broadcasting Workstation');
              }
            };
          } catch (err) {
            deviceListEl.innerHTML = '<div class="alert alert-error">Failed to load devices: ' + escapeHtml(err.message || err) + '</div>';
          }
        };

        window.revokeDevice = async function(deviceId, deviceName) {
          if (!confirm('Are you sure you want to revoke \"' + deviceName + '\"?\\n\\nThis will disconnect the workstation and immediately free up an activation slot.')) {
            return;
          }

          var devEl = document.getElementById('device-' + deviceId);
          if (devEl) {
            devEl.style.opacity = '0.4';
            devEl.style.pointerEvents = 'none';
          }

          try {
            var delRes = await supabase
              .from('user_devices')
              .delete()
              .eq('id', deviceId);

            if (delRes.error) {
              alert('Error revoking device: ' + delRes.error.message);
              if (devEl) {
                devEl.style.opacity = '1';
                devEl.style.pointerEvents = 'auto';
              }
            } else {
              window.showAccountAlert('Device revoked successfully. Activation slot freed immediately.', 'success');
              await window.loadDevices();
            }
          } catch (err) {
            alert('Unexpected error revoking device: ' + (err.message || err));
            if (devEl) {
              devEl.style.opacity = '1';
              devEl.style.pointerEvents = 'auto';
            }
          }
        };

        window.handleSignOut = async function() {
          try {
            await supabase.auth.signOut();
          } catch (e) {}
          window.location.replace('/login');
        };

        var urlParams = new URLSearchParams(window.location.search);
        var authCode = urlParams.get('code');
        var hasHashToken = window.location.hash && (window.location.hash.includes('access_token') || window.location.hash.includes('error'));

        function showSessionTimeout() {
          var loadingEl = document.getElementById('accountLoading');
          if (loadingEl && !initialized) {
            loadingEl.innerHTML = [
              '<div style="font-size: 36px; margin-bottom: 16px;">⚠️</div>',
              '<h2 style="margin: 0; color: #fff;">Session Verification Timed Out</h2>',
              '<p style="color: var(--muted); margin-top: 8px; margin-bottom: 20px;">Could not verify your sign in session. Please try signing in again.</p>',
              '<a href="/login" class="btn btn-primary btn-sm">Return to Sign In</a>'
            ].join('');
          }
        }

        async function resolveSession() {
          // 1. Explicitly exchange PKCE authorization code if present
          if (authCode) {
            try {
              var exRes = await supabase.auth.exchangeCodeForSession(authCode);
              if (exRes && exRes.data && exRes.data.session) {
                initDashboard(exRes.data.session);
                return;
              }
            } catch (err) {
              console.warn('PKCE exchange error:', err);
            }
          }

          // 2. Check getSession()
          try {
            var res = await supabase.auth.getSession();
            if (res && res.data && res.data.session) {
              initDashboard(res.data.session);
              return;
            }
          } catch (err) {
            console.warn('getSession error:', err);
          }

          // 3. If there is a hash or auth code in flight, wait up to 4s for auth state change
          if (hasHashToken || authCode) {
            setTimeout(async function() {
              if (!initialized) {
                var retryRes = await supabase.auth.getSession();
                if (retryRes && retryRes.data && retryRes.data.session) {
                  initDashboard(retryRes.data.session);
                } else {
                  showSessionTimeout();
                }
              }
            }, 4000);
            return;
          }

          // 4. No session and no auth params -> redirect to login
          window.location.replace('/login');
        }

        supabase.auth.onAuthStateChange(function(event, session) {
          if (event === 'SIGNED_OUT') {
            window.location.replace('/login');
          } else if (session) {
            initDashboard(session);
          }
        });

        resolveSession();
      })();
    </script>`,
    '',
    'Manage paired OBS Studio instances, Pro licenses, and cloud remote connections.',
    '/account'
  );
}

function homeHtml(): string {
  const homeExtraHead = `<style>
    .container { max-width: 960px !important; padding: 36px 0 88px !important; }
    header { margin-bottom: 36px; padding-bottom: 18px; }

    /* Hero */
    .ss-hero { text-align: center; margin-bottom: 72px; }
    .ss-hero-title {
      font-size: clamp(28px, 4.4vw, 48px);
      font-weight: 800;
      letter-spacing: -0.03em;
      line-height: 1.15;
      color: #ffffff;
      margin: 0 auto 28px;
    }
    .ss-hero-line {
      display: block;
      white-space: nowrap;
    }
    .ss-obs-inline-ico {
      display: inline-block;
      width: 0.82em;
      height: 0.82em;
      vertical-align: -0.1em;
      margin: 0 0.08em 0 0.04em;
    }
    .ss-hero-accent {
      background: linear-gradient(135deg, #60a5fa 0%, #3b82f6 55%, #34d399 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
    }
    .ss-hero-sub {
      font-size: 17px;
      color: #9ca3af;
      max-width: 560px;
      margin: 28px auto 24px;
      line-height: 1.55;
    }
    .ss-hero-cta {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
    }
    .ss-hero-cta .btn-primary {
      padding: 15px 32px;
      font-size: 16px;
      border-radius: 10px;
    }

    /* Realistic OBS Yami Showcase (Plays once smoothly -> stays live -> interactive on Stop/Edit) */
    .ss-stage-wrap {
      padding: 4px 0;
      text-align: left;
      position: relative;
    }
    .ss-stage-flex {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
    }

    /* Authentic OBS Studio Window (Official Yami.obt palette, stays complete when Live) */
    .ss-obs-win {
      background: #1D1F26;
      border: 1px solid #3C404D;
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.62);
      position: relative;
      width: 100%;
      max-width: 790px;
      flex: 0 0 auto;
      transition: max-width 1.15s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .ss-stage-wrap.streaming .ss-obs-win {
      max-width: 590px;
      flex: 1 1 0;
      min-width: 0;
    }
    .ss-obs-titlebar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 6px 11px;
      background: #272A33;
      border-bottom: 1px solid #13141A;
      font-size: 11px;
      color: #E1E1E1;
      font-weight: 700;
    }
    .ss-win-dots { display: flex; gap: 6px; }
    .ss-win-dots i { width: 9px; height: 9px; border-radius: 50%; display: block; }
    .ss-win-dots i:nth-child(1) { background: #ff5f57; }
    .ss-win-dots i:nth-child(2) { background: #febc2e; }
    .ss-win-dots i:nth-child(3) { background: #28c840; }

    .ss-obs-workspace {
      display: grid;
      grid-template-columns: 1.52fr 0.88fr;
      gap: 4px;
      padding: 4px;
      background: #1D1F26;
      transition: grid-template-columns 1.15s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .ss-stage-wrap.streaming .ss-obs-workspace {
      grid-template-columns: 1.32fr 0.98fr;
    }

    /* Left OBS Area: Official #13141A Preview + Full Yami Bottom Docks (never hidden) */
    .ss-obs-left {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
    }
    .ss-obs-canvas-area {
      background: #13141A;
      border-radius: 4px;
      padding: 10px 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex: 1;
    }
    .ss-preview-screen {
      width: 100%;
      aspect-ratio: 16 / 9;
      border-radius: 3px;
      background: #0c0f1a;
      border: 1px solid #323540;
      position: relative;
      overflow: hidden;
    }
    .ss-creator-svg {
      width: 100%;
      height: 100%;
      display: block;
    }
    .ss-creator-head {
      transform-origin: 160px 84px;
      animation: ssHeadTalk 4.2s ease-in-out infinite;
    }
    .ss-creator-mouth {
      transform-origin: 160px 93px;
      animation: ssMouthTalk 0.9s ease-in-out infinite;
    }
    .ss-mic-led {
      animation: ssMicGlow 2.4s ease-in-out infinite;
    }
    @keyframes ssHeadTalk {
      0%, 100% { transform: translateY(0) rotate(0deg); }
      30% { transform: translateY(-1.2px) rotate(-1.2deg); }
      65% { transform: translateY(-0.6px) rotate(1.1deg); }
    }
    @keyframes ssMouthTalk {
      0%, 100% { transform: scaleY(0.5); }
      25% { transform: scaleY(1.3); }
      50% { transform: scaleY(0.7); }
      75% { transform: scaleY(1.15); }
    }
    @keyframes ssMicGlow {
      0%, 100% { opacity: 0.65; }
      50% { opacity: 1; }
    }

    /* Authentic Yami Bottom Docks (Scenes / Sources / Audio Mixer / Controls) */
    .ss-obs-bottom-docks {
      display: grid;
      grid-template-columns: 0.88fr 1fr 1.25fr 0.92fr;
      gap: 4px;
    }
    .ss-yami-dock {
      background: #272A33;
      border: 1px solid #323540;
      border-radius: 4px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .ss-yami-dock-title {
      background: #323540;
      color: #E1E1E1;
      font-size: 8.5px;
      font-weight: 700;
      padding: 3px 5px;
      border-bottom: 1px solid #1D1F26;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .ss-yami-dock-body {
      padding: 4px;
      font-size: 8.5px;
      color: #D2D2D2;
      display: flex;
      flex-direction: column;
      gap: 2px;
      flex: 1;
      min-width: 0;
    }
    .ss-yami-row {
      padding: 2px 4px;
      border-radius: 2px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .ss-yami-row.sel { background: #284CB8; color: #FFFFFF; }
    .ss-yami-meter-label {
      font-size: 8px;
      color: #D2D2D2;
      display: flex;
      justify-content: space-between;
      white-space: nowrap;
      margin-bottom: 2px;
    }
    .ss-yami-stereo {
      display: flex;
      flex-direction: column;
      gap: 1.5px;
      margin-bottom: 3px;
    }
    .ss-yami-meter {
      height: 3px;
      border-radius: 1px;
      background: #13141A;
      position: relative;
      overflow: hidden;
    }
    .ss-yami-meter-fill {
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, #37D247 0%, #37D247 68%, #E5AF24 84%, #E33B57 100%);
      transition: width 0.08s linear;
    }
    .ss-yami-meter-peak {
      position: absolute;
      top: 0;
      bottom: 0;
      width: 2px;
      background: #59D966;
      left: 0%;
      transition: left 0.12s linear;
    }
    .ss-yami-slider {
      height: 3px;
      background: #13141A;
      border-radius: 2px;
      position: relative;
      margin-bottom: 5px;
    }
    .ss-yami-slider-fill {
      position: absolute;
      left: 0;
      top: 0;
      bottom: 0;
      background: #476BD7;
      border-radius: 2px;
    }
    .ss-yami-slider-thumb {
      position: absolute;
      top: 50%;
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #E1E1E1;
      transform: translate(-50%, -50%);
    }
    .ss-yami-btn {
      background: #3C404D;
      border-radius: 3px;
      padding: 2.5px 4px;
      text-align: center;
      font-size: 8px;
      color: #FFFFFF;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    /* Official OBS Bottom Status Bar (LIVE timer on bottom-left, CPU on bottom-right) */
    .ss-obs-statusbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 4px 10px;
      background: #272A33;
      border-top: 1px solid #13141A;
      font-size: 10px;
      color: #969696;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    }
    .ss-status-live {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-weight: 700;
      transition: color 0.3s ease;
    }
    .ss-status-live i {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #5B6273;
      display: block;
      transition: background 0.3s ease, box-shadow 0.3s ease;
    }
    .ss-status-live.is-live { color: #E85E75; }
    .ss-status-live.is-live i {
      background: #E33B57;
      box-shadow: 0 0 8px #E33B57;
    }

    /* Right OBS Dock: Exact Simple Streamer Dock */
    .ss-dock-shell {
      background: #141518;
      border: 1px solid #323540;
      border-radius: 4px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .ss-dock-winbar {
      background: #323540;
      color: #E1E1E1;
      font-size: 8.5px;
      font-weight: 700;
      padding: 3px 7px;
      border-bottom: 1px solid #1D1F26;
    }
    .ss-dock-panel {
      background: #141518;
      padding: 11px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      position: relative;
      flex: 1;
    }
    .ss-dock-hdr {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 11px;
      font-weight: 700;
      color: #f2f3f5;
      padding-bottom: 7px;
      border-bottom: 1px solid #252830;
    }
    .ss-dock-hdr-left { display: flex; align-items: center; gap: 6px; }
    .ss-dock-field-label {
      font-size: 9px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #828998;
      font-weight: 700;
      margin-bottom: 3px;
    }
    .ss-dock-input {
      width: 100%;
      background: #101114;
      border: 1px solid #2c303a;
      border-radius: 6px;
      padding: 6px 8px;
      font-size: 11px;
      color: #f2f3f5;
      outline: none;
      transition: border-color 0.2s, box-shadow 0.2s;
    }
    .ss-dock-input:focus,
    .ss-dock-input.typing {
      border-color: #4f86f7;
      box-shadow: 0 0 0 2px rgba(79, 134, 247, 0.18);
    }
    .ss-dock-input.muted-text {
      font-size: 10.5px;
      color: #cbd5e1;
      resize: none;
      line-height: 1.4;
      min-height: 52px;
      font-family: inherit;
    }
    .ss-dock-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    .ss-dock-pill {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 3px 6px;
      border-radius: 5px;
      background: #1b1d22;
      border: 1px solid rgba(34, 197, 94, 0.4);
      font-size: 9.5px;
      font-weight: 600;
      color: #e2e8f0;
      cursor: pointer;
      transition: opacity 0.2s ease, border-color 0.2s ease;
    }
    .ss-dock-pill i {
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: #4ade80;
    }
    .ss-dock-pill.off {
      opacity: 0.42;
      border-color: #2c303a;
    }
    .ss-dock-pill.off i { background: #64748b; }
    .ss-dock-go {
      margin-top: auto;
      width: 100%;
      padding: 8px 10px;
      border: none;
      border-radius: 6px;
      background: #2563eb;
      color: #fff;
      font-size: 11.5px;
      font-weight: 700;
      text-align: center;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      cursor: pointer;
      transition: background 0.25s ease, transform 0.12s ease;
    }
    .ss-dock-go:hover { background: #1d4ed8; }
    .ss-dock-go.pressing { transform: scale(0.96); }
    .ss-dock-go.is-live { background: #dc2626; }
    .ss-dock-go.is-live:hover { background: #b91c1c; }

    /* Animated Cursor */
    .ss-cursor {
      position: absolute;
      width: 18px;
      height: 18px;
      pointer-events: none;
      z-index: 10;
      opacity: 0;
      transform: translate(150px, 120px);
      transition: transform 0.75s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.3s ease;
      filter: drop-shadow(0 2px 4px rgba(0,0,0,0.65));
    }

    /* Revealed Right Side on Go Live: Steady Lines + Compact Platforms (smooth 1.15s reveal) */
    .ss-outputs-reveal {
      display: flex;
      align-items: center;
      width: 0;
      opacity: 0;
      overflow: hidden;
      pointer-events: none;
      transition: width 1.15s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.65s ease 0.2s;
    }
    .ss-stage-wrap.streaming .ss-outputs-reveal {
      width: 248px;
      opacity: 1;
      pointer-events: auto;
    }
    .ss-flow-col {
      width: 76px;
      height: 204px;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .ss-flow-svg { width: 100%; height: 100%; overflow: visible; }
    .ss-flow-solid {
      fill: none;
      stroke-width: 2.25;
      stroke-linecap: round;
      stroke-dasharray: 220;
      stroke-dashoffset: 220;
      opacity: 0;
      transition: stroke-dashoffset 0.95s cubic-bezier(0.22, 1, 0.36, 1) 0.25s, opacity 0.35s ease 0.25s;
    }
    .ss-stage-wrap.streaming .ss-flow-solid.enabled {
      stroke-dashoffset: 0;
      opacity: 0.95;
    }
    .ss-flow-solid.b2 { transition-delay: 0.35s; }
    .ss-flow-solid.b3 { transition-delay: 0.45s; }
    .ss-flow-solid.b4 { transition-delay: 0.55s; }

    .ss-targets-col {
      width: 156px;
      flex-shrink: 0;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .ss-target-card {
      background: #141720;
      border: 1px solid #242938;
      border-radius: 9px;
      padding: 9px 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      position: relative;
      transition: border-color 0.35s ease, background 0.35s ease, box-shadow 0.35s ease, opacity 0.3s ease;
    }
    .ss-target-card.is-live {
      background: #18141c;
      border-color: rgba(239, 68, 68, 0.75);
      box-shadow: 0 0 0 1px rgba(239, 68, 68, 0.25), 0 0 16px rgba(239, 68, 68, 0.18);
    }
    .ss-target-card.is-hidden {
      opacity: 0.24;
      filter: grayscale(1);
    }
    .ss-target-left { display: flex; align-items: center; gap: 9px; min-width: 0; }
    .ss-target-icon {
      width: 24px;
      height: 24px;
      border-radius: 6px;
      background: #1c202c;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .ss-target-name { font-size: 13px; font-weight: 700; color: #f1f5f9; white-space: nowrap; }
    .ss-target-live-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #475569;
      flex-shrink: 0;
      transition: background 0.3s ease, box-shadow 0.3s ease;
    }
    .ss-target-card.is-live .ss-target-live-dot {
      background: #ef4444;
      box-shadow: 0 0 8px #ef4444;
    }
    .ss-flow-mobile {
      display: none;
    }

    /* Section Headings & Standard 8px-Grid Spacing */
    .ss-section {
      margin-bottom: 64px;
      padding-top: 64px;
      border-top: 1px solid #1b202e;
    }
    .ss-sec-head { text-align: center; margin-bottom: 32px; }
    .ss-sec-head h2 {
      font-size: clamp(24px, 3.2vw, 32px);
      font-weight: 800;
      letter-spacing: -0.02em;
      margin: 0 0 8px;
      color: #fff;
    }
    .ss-sec-head p {
      font-size: 15.5px;
      color: #94a3b8;
      max-width: 540px;
      margin: 0 auto;
    }

    /* 3-Step How It Works */
    .ss-steps-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 20px;
    }
    .ss-how-card {
      background: #12141c;
      border: 1px solid #232734;
      border-radius: 14px;
      padding: 24px;
    }
    .ss-how-num {
      width: 28px;
      height: 28px;
      border-radius: 8px;
      background: rgba(37, 99, 235, 0.16);
      border: 1px solid rgba(59, 130, 246, 0.35);
      color: #60a5fa;
      font-size: 13px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 14px;
    }
    .ss-how-card h3 { font-size: 16.5px; font-weight: 700; color: #fff; margin: 0 0 8px; line-height: 1.3; }
    .ss-how-card p { font-size: 14px; color: #94a3b8; margin: 0; line-height: 1.55; }

    /* Native Scroll-Stacking Cards */
    .ss-sticky-stack {
      max-width: 660px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 24px;
      padding-bottom: 16px;
    }
    .ss-stack-card {
      position: sticky;
      background: #141824;
      border: 1px solid #283044;
      border-radius: 16px;
      padding: 28px 32px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 24px;
      box-shadow: 0 -10px 30px rgba(0, 0, 0, 0.45), 0 18px 40px rgba(0, 0, 0, 0.45);
      opacity: 0;
      transform: translateY(34px) scale(0.96);
      transition: opacity 0.5s cubic-bezier(0.22, 1, 0.36, 1), transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .ss-stack-card.in-view {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
    .ss-stack-card:nth-child(1) { top: 84px; z-index: 1; background: #131722; }
    .ss-stack-card:nth-child(2) { top: 100px; z-index: 2; background: #151926; }
    .ss-stack-card:nth-child(3) { top: 116px; z-index: 3; background: #171c2b; }
    .ss-stack-card:nth-child(4) { top: 132px; z-index: 4; background: #191f30; border-color: rgba(59, 130, 246, 0.4); }
    .ss-stack-copy h3 {
      font-size: 20px;
      font-weight: 800;
      color: #fff;
      margin: 0 0 8px;
      line-height: 1.25;
    }
    .ss-stack-copy p {
      font-size: 14.5px;
      color: #94a3b8;
      margin: 0;
      line-height: 1.5;
    }
    .ss-stack-icon {
      width: 60px;
      height: 60px;
      border-radius: 14px;
      background: #0d1018;
      border: 1px solid #242b3d;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      font-size: 22px;
      font-weight: 800;
    }

    /* Clean, Pixel-Aligned 2-Card Pricing */
    .ss-pricing-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 20px;
      max-width: 780px;
      margin: 0 auto;
      align-items: stretch;
    }
    .ss-price-card {
      background: #12141c;
      border: 1px solid #232734;
      border-radius: 16px;
      padding: 28px;
      display: flex;
      flex-direction: column;
      height: 100%;
    }
    .ss-price-card.pro {
      background: linear-gradient(180deg, rgba(245, 158, 11, 0.08) 0%, #12141c 48%);
      border-color: rgba(245, 158, 11, 0.45);
      box-shadow: 0 16px 40px rgba(0, 0, 0, 0.35);
    }
    .ss-price-name {
      font-size: 20px;
      font-weight: 800;
      color: #fff;
      margin-bottom: 12px;
    }
    .ss-price-amount {
      font-size: 36px;
      font-weight: 800;
      color: #fff;
      line-height: 1.1;
      display: flex;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 4px;
    }
    .ss-price-old {
      font-size: 19px;
      font-weight: 700;
      color: #64748b;
      text-decoration: line-through;
    }
    .ss-price-amount small {
      font-size: 14px;
      font-weight: 600;
      color: #94a3b8;
    }
    .ss-price-plus {
      font-size: 13px;
      font-weight: 700;
      color: #fbbf24;
      margin: 18px 0 0;
    }
    .ss-price-list {
      list-style: none;
      margin: 18px 0 26px;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 12px;
      flex: 1;
    }
    .ss-price-list li {
      margin: 0;
      font-size: 14px;
      color: #d1d5db;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .ss-feat-ico {
      width: 24px;
      height: 20px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      gap: 3px;
    }
    .ss-price-btn {
      width: 100%;
      margin-top: auto;
      height: 52px;
      padding: 0 20px;
      border: 1px solid transparent;
      box-sizing: border-box;
      font-size: 15px;
    }

    /* Accordion FAQ */
    .ss-faq-list {
      max-width: 740px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .ss-faq {
      background: #12141c;
      border: 1px solid #232734;
      border-radius: 12px;
      padding: 16px 20px;
    }
    .ss-faq summary {
      font-size: 15px;
      font-weight: 700;
      color: #fff;
      cursor: pointer;
      list-style: none;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .ss-faq summary::-webkit-details-marker { display: none; }
    .ss-faq summary::after {
      content: "+";
      font-size: 18px;
      color: #60a5fa;
      font-weight: 600;
    }
    .ss-faq[open] summary::after { content: "−"; }
    .ss-faq p {
      margin: 10px 0 0;
      font-size: 14px;
      color: #94a3b8;
      line-height: 1.6;
    }

    @media (max-width: 960px) {
      .ss-obs-win { max-width: 100%; }
      .ss-stage-wrap.streaming .ss-obs-win { max-width: 500px; }
      .ss-stage-wrap.streaming .ss-outputs-reveal { width: 220px; }
      .ss-flow-col { width: 60px; }
      .ss-targets-col { width: 160px; }
    }

    @media (max-width: 768px) {
      .container { padding: 20px 0 60px !important; }
      header { margin-bottom: 24px; padding-bottom: 14px; }
      .ss-hero { margin-bottom: 48px; }
      .ss-hero-title { font-size: clamp(26px, 7.2vw, 38px); line-height: 1.18; margin-bottom: 20px; }
      .ss-hero-line { white-space: normal; }
      .ss-hero-sub { font-size: 15.5px; margin: 20px auto 20px; }
      .ss-hero-cta .btn-primary { width: 100%; max-width: 340px; padding: 14px 20px; }

      /* Mobile OBS Animation: Keep 16:9 creator preview on top + Simple Streamer dock below + smooth vertical reveal of 4 platforms */
      .ss-stage-flex { flex-direction: column; gap: 0; }
      .ss-obs-win,
      .ss-stage-wrap.streaming .ss-obs-win {
        max-width: 100%;
        width: 100%;
        flex: none;
      }
      .ss-obs-workspace,
      .ss-stage-wrap.streaming .ss-obs-workspace {
        grid-template-columns: 1fr;
        gap: 6px;
        padding: 6px;
      }
      .ss-obs-left { display: flex; }
      .ss-obs-canvas-area { padding: 8px; }
      .ss-obs-bottom-docks { display: none; }
      .ss-dock-panel { padding: 12px; gap: 9px; }
      .ss-dock-input { font-size: 12.5px; padding: 7px 9px; }
      .ss-dock-input.muted-text { font-size: 11.5px; min-height: 46px; }
      .ss-dock-pill { font-size: 10.5px; padding: 4px 8px; }
      .ss-dock-go { padding: 10px 12px; font-size: 13px; }
      .ss-obs-statusbar { font-size: 9.5px; padding: 5px 10px; }

      /* Smooth vertical signal-line + 4-platform fan-out on mobile (mirrors desktop) */
      .ss-outputs-reveal {
        width: 100%;
        max-height: 0;
        opacity: 0;
        margin-top: 0;
        flex-direction: column;
        transition: max-height 0.9s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.45s ease 0.15s;
      }
      .ss-stage-wrap.streaming .ss-outputs-reveal {
        width: 100%;
        max-height: 160px;
        opacity: 1;
      }
      .ss-flow-col { display: none; }
      .ss-flow-mobile {
        display: block;
        width: 100%;
        height: 40px;
      }
      .ss-targets-col {
        width: 100%;
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 6px;
      }
      .ss-target-card {
        flex-direction: column;
        justify-content: center;
        align-items: center;
        padding: 8px 4px;
        gap: 5px;
        text-align: center;
      }
      .ss-target-left {
        flex-direction: column;
        gap: 5px;
      }
      .ss-target-name { font-size: 10.5px; }
      .ss-target-live-dot { display: none; }

      /* Sections & Standard 8px Spacing on Mobile */
      .ss-section { margin-bottom: 48px; padding-top: 48px; }
      .ss-sec-head { margin-bottom: 24px; }
      .ss-sec-head h2 { font-size: 24px; }
      .ss-sec-head p { font-size: 14.5px; }

      /* How It Works: compact mobile cards */
      .ss-steps-grid { grid-template-columns: 1fr; gap: 16px; }
      .ss-how-card { padding: 20px; }
      .ss-how-num { margin-bottom: 12px; }
      .ss-how-card h3 { margin-bottom: 6px; }

      /* Why use Simple Streamer: clean vertical cards with proper 14px icon->title & 6px title->desc spacing */
      .ss-sticky-stack { gap: 16px; padding-bottom: 0; }
      .ss-stack-card,
      .ss-stack-card:nth-child(1),
      .ss-stack-card:nth-child(2),
      .ss-stack-card:nth-child(3),
      .ss-stack-card:nth-child(4) {
        position: static;
        top: auto;
        flex-direction: column-reverse;
        align-items: flex-start;
        gap: 14px;
        padding: 20px;
        box-shadow: 0 10px 24px rgba(0, 0, 0, 0.32);
      }
      .ss-stack-icon { width: 44px; height: 44px; border-radius: 10px; }
      .ss-stack-icon svg { width: 22px; height: 22px; }
      .ss-stack-copy h3 { font-size: 17.5px; margin-bottom: 6px; }
      .ss-stack-copy p { font-size: 14px; line-height: 1.5; }

      /* Pricing on Mobile */
      .ss-pricing-grid { grid-template-columns: 1fr; gap: 20px; }
      .ss-price-card { padding: 24px; }
      .ss-price-amount { font-size: 32px; }

      /* FAQ & Footer on Mobile */
      .ss-faq-list { gap: 12px; }
      .ss-faq { padding: 16px; }
      .ss-faq summary { font-size: 14.5px; }
      footer { flex-direction: column; text-align: center; gap: 12px; padding: 24px 0 12px; margin-top: 48px; }
      .footer-links { justify-content: center; gap: 16px; }
    }
  </style>`;

  return layout(
    'Simple Streamer — Stream to Every Platform From OBS With One Click',
    `<!-- 1. HERO: Clean 2-Line Headline -> Realistic OBS Animation -> Subheadline & CTA -->
    <section class="ss-hero">
      <h1 class="ss-hero-title">
        <span class="ss-hero-line">Stream to Every Platform</span>
        <span class="ss-hero-line">From <svg class="ss-obs-inline-ico" viewBox="0 0 24 24" fill="#ffffff" aria-hidden="true"><path d="M12,24C5.383,24,0,18.617,0,12S5.383,0,12,0s12,5.383,12,12S18.617,24,12,24z M12,1.109 C5.995,1.109,1.11,5.995,1.11,12C1.11,18.005,5.995,22.89,12,22.89S22.89,18.005,22.89,12C22.89,5.995,18.005,1.109,12,1.109z M6.182,5.99c0.352-1.698,1.503-3.229,3.05-3.996c-0.269,0.273-0.595,0.483-0.844,0.78c-1.02,1.1-1.48,2.692-1.199,4.156 c0.355,2.235,2.455,4.06,4.732,4.028c1.765,0.079,3.485-0.937,4.348-2.468c1.848,0.063,3.645,1.017,4.7,2.548 c0.54,0.799,0.962,1.736,0.991,2.711c-0.342-1.295-1.202-2.446-2.375-3.095c-1.135-0.639-2.529-0.802-3.772-0.425 c-1.56,0.448-2.849,1.723-3.293,3.293c-0.377,1.25-0.216,2.628,0.377,3.772c-0.825,1.429-2.315,2.449-3.932,2.756 c-1.244,0.261-2.551,0.059-3.709-0.464c1.036,0.302,2.161,0.355,3.191-0.011c1.381-0.457,2.522-1.567,3.024-2.935 c0.556-1.49,0.345-3.261-0.591-4.54c-0.7-1.007-1.803-1.717-3.002-1.969c-0.38-0.068-0.764-0.098-1.148-0.134 c-0.611-1.231-0.834-2.66-0.528-3.996L6.182,5.99z"/></svg>OBS <span class="ss-hero-accent">With One Click</span></span>
      </h1>

      <!-- Realistic OBS Studio + Interactive Live Fan-Out -->
      <div class="ss-stage-wrap" id="ssHeroStage" aria-label="Interactive preview of Simple Streamer inside OBS going live to YouTube, Facebook, Twitch, and Kick at once">
        <div class="ss-stage-flex">
          <!-- Realistic OBS Studio Window -->
          <div class="ss-obs-win">
            <div class="ss-obs-titlebar">
              <div class="ss-win-dots"><i></i><i></i><i></i></div>
              <span>OBS</span>
              <span style="width: 42px;"></span>
            </div>

            <div class="ss-obs-workspace">
              <!-- Left: Animated Desktop Stream Preview + Full Yami Bottom Docks -->
              <div class="ss-obs-left">
                <div class="ss-obs-canvas-area">
                  <div class="ss-preview-screen" aria-hidden="true">
                    <svg class="ss-creator-svg" viewBox="28 16 264 148.5" xmlns="http://www.w3.org/2000/svg">
                      <defs>
                        <linearGradient id="ssRoomBg" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stop-color="#141829" />
                          <stop offset="60%" stop-color="#0f1220" />
                          <stop offset="100%" stop-color="#0b0d16" />
                        </linearGradient>
                        <radialGradient id="ssKeyLight" cx="50%" cy="46%" r="50%">
                          <stop offset="0%" stop-color="#3b82f6" stop-opacity="0.22" />
                          <stop offset="100%" stop-color="#3b82f6" stop-opacity="0" />
                        </radialGradient>
                        <linearGradient id="ssLedStrip" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stop-color="#6366f1" />
                          <stop offset="50%" stop-color="#3b82f6" />
                          <stop offset="100%" stop-color="#06b6d4" />
                        </linearGradient>
                      </defs>
                      <!-- Cozy Studio Room -->
                      <rect x="0" y="0" width="320" height="180" fill="url(#ssRoomBg)" />
                      <rect x="0" y="0" width="320" height="180" fill="url(#ssKeyLight)" />
                      <!-- Wall shelf left -->
                      <rect x="34" y="46" width="58" height="4" rx="2" fill="#23293d" />
                      <rect x="42" y="28" width="11" height="18" rx="2" fill="#2b334d" />
                      <rect x="56" y="32" width="10" height="14" rx="2" fill="#3b4768" />
                      <circle cx="80" cy="38" r="6.5" fill="#1e3a2f" />
                      <!-- Acoustic panel right -->
                      <rect x="234" y="28" width="48" height="54" rx="4" fill="#171c2d" stroke="#232a40" />
                      <line x1="243" y1="38" x2="273" y2="38" stroke="#22293e" stroke-width="2" />
                      <line x1="243" y1="50" x2="273" y2="50" stroke="#22293e" stroke-width="2" />
                      <line x1="243" y1="62" x2="273" y2="62" stroke="#22293e" stroke-width="2" />
                      <!-- Subtle desk LED strip -->
                      <rect x="0" y="142" width="320" height="3" fill="url(#ssLedStrip)" opacity="0.55" />
                      <!-- Chair back -->
                      <rect x="116" y="84" width="88" height="68" rx="16" fill="#1e2436" stroke="#2d354d" />
                      <!-- Creator shoulders / hoodie (zoomed in closer) -->
                      <path d="M98 168 C104 124, 128 110, 160 110 C192 110, 216 124, 222 168 Z" fill="#2563eb" />
                      <path d="M136 112 L160 130 L184 112" fill="none" stroke="#1d4ed8" stroke-width="3" />
                      <!-- Creator animated head + headphones -->
                      <g class="ss-creator-head">
                        <path d="M134 76 C134 48, 186 48, 186 76" fill="none" stroke="#334155" stroke-width="4.5" stroke-linecap="round" />
                        <rect x="129" y="70" width="7.5" height="19" rx="3.5" fill="#475569" />
                        <rect x="183.5" y="70" width="7.5" height="19" rx="3.5" fill="#475569" />
                        <rect x="151" y="96" width="18" height="17" rx="6" fill="#d9a07b" />
                        <ellipse cx="160" cy="79" rx="22" ry="25" fill="#e5b18f" />
                        <path d="M138 74 C139 53, 181 53, 182 74 C176 64, 144 64, 138 74 Z" fill="#1e2230" />
                        <circle cx="151.5" cy="78" r="2.1" fill="#1e2230" />
                        <circle cx="168.5" cy="78" r="2.1" fill="#1e2230" />
                        <ellipse class="ss-creator-mouth" cx="160" cy="91.5" rx="5.2" ry="2.2" fill="#9a5248" />
                      </g>
                      <!-- Modern sleek thin aluminum laptop lid peeking in bottom foreground -->
                      <defs>
                        <linearGradient id="ssLaptopLid" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stop-color="#475569" />
                          <stop offset="12%" stop-color="#2c3446" />
                          <stop offset="100%" stop-color="#191e2b" />
                        </linearGradient>
                      </defs>
                      <!-- Soft screen glow cast upward -->
                      <ellipse cx="160" cy="142" rx="52" ry="9" fill="#60a5fa" opacity="0.16" />
                      <!-- Thin modern laptop lid (partially visible at bottom edge) -->
                      <rect x="104" y="143" width="112" height="30" rx="5" fill="url(#ssLaptopLid)" stroke="#64748b" stroke-opacity="0.45" stroke-width="1" />
                      <line x1="109" y1="144.2" x2="211" y2="144.2" stroke="#94a3b8" stroke-opacity="0.35" stroke-width="0.9" />
                      <circle cx="160" cy="157" r="2.8" fill="#64748b" opacity="0.55" />
                    </svg>
                  </div>
                </div>

                <div class="ss-obs-bottom-docks" aria-hidden="true">
                  <div class="ss-yami-dock">
                    <div class="ss-yami-dock-title">Scenes</div>
                    <div class="ss-yami-dock-body">
                      <div class="ss-yami-row sel">Main Camera</div>
                      <div class="ss-yami-row">Screen Share</div>
                      <div class="ss-yami-row">BRB Screen</div>
                    </div>
                  </div>
                  <div class="ss-yami-dock">
                    <div class="ss-yami-dock-title">Sources</div>
                    <div class="ss-yami-dock-body">
                      <div class="ss-yami-row sel">Camera 1080p</div>
                      <div class="ss-yami-row">Mic / Aux</div>
                      <div class="ss-yami-row">Overlay</div>
                    </div>
                  </div>
                  <div class="ss-yami-dock">
                    <div class="ss-yami-dock-title">Audio Mixer</div>
                    <div class="ss-yami-dock-body">
                      <div class="ss-yami-meter-label"><span>Desktop</span><span id="ssDbDesk">-∞ dB</span></div>
                      <div class="ss-yami-stereo">
                        <div class="ss-yami-meter"><div class="ss-yami-meter-fill" id="ssMeterDeskL" style="width: 0%;"></div></div>
                        <div class="ss-yami-meter"><div class="ss-yami-meter-fill" id="ssMeterDeskR" style="width: 0%;"></div></div>
                      </div>
                      <div class="ss-yami-slider"><div class="ss-yami-slider-fill" style="width: 62%;"></div><div class="ss-yami-slider-thumb" style="left: 62%;"></div></div>

                      <div class="ss-yami-meter-label"><span>Mic/Aux</span><span id="ssDbMic">-11.2 dB</span></div>
                      <div class="ss-yami-stereo">
                        <div class="ss-yami-meter"><div class="ss-yami-meter-fill" id="ssMeterMicL"></div><div class="ss-yami-meter-peak" id="ssPeakMicL"></div></div>
                        <div class="ss-yami-meter"><div class="ss-yami-meter-fill" id="ssMeterMicR"></div><div class="ss-yami-meter-peak" id="ssPeakMicR"></div></div>
                      </div>
                      <div class="ss-yami-slider"><div class="ss-yami-slider-fill" style="width: 84%;"></div><div class="ss-yami-slider-thumb" style="left: 84%;"></div></div>
                    </div>
                  </div>
                  <div class="ss-yami-dock">
                    <div class="ss-yami-dock-title">Controls</div>
                    <div class="ss-yami-dock-body">
                      <div class="ss-yami-btn">Start Streaming</div>
                      <div class="ss-yami-btn">Start Recording</div>
                      <div class="ss-yami-btn">Settings</div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Right: Authentic Interactive Simple Streamer Dock -->
              <div class="ss-dock-shell">
                <div class="ss-dock-winbar">Simple Streamer</div>
                <div class="ss-dock-panel">
                  <div class="ss-dock-hdr">
                    <div class="ss-dock-hdr-left">
                      <img src="/icon.svg" width="15" height="15" alt="" style="border-radius: 3px;" />
                      <span>Simple Streamer</span>
                    </div>
                  </div>

                  <div>
                    <div class="ss-dock-field-label">Stream Title</div>
                    <input type="text" class="ss-dock-input" id="ssAnimTitleInput" value="" placeholder="Type your stream title…" aria-label="Stream title" />
                  </div>

                  <div>
                    <div class="ss-dock-field-label">Description</div>
                    <textarea rows="3" class="ss-dock-input muted-text" id="ssAnimDescInput" placeholder="Write a short description for your viewers…" aria-label="Stream description"></textarea>
                  </div>

                  <div class="ss-dock-pills" id="ssDockPills">
                    <button type="button" class="ss-dock-pill" data-plat="youtube"><i></i>YouTube</button>
                    <button type="button" class="ss-dock-pill" data-plat="facebook"><i></i>Facebook</button>
                    <button type="button" class="ss-dock-pill" data-plat="twitch"><i></i>Twitch</button>
                    <button type="button" class="ss-dock-pill" data-plat="kick"><i></i>Kick</button>
                  </div>

                  <button type="button" class="ss-dock-go" id="ssAnimGoBtn">
                    <span id="ssAnimGoText">▶ Start Broadcast</span>
                  </button>

                  <svg class="ss-cursor" id="ssAnimCursor" viewBox="0 0 24 24" fill="#ffffff" stroke="#0f172a" stroke-width="1.5">
                    <path d="M4 3l7.2 17.5 2.6-6.2 6.2-2.6L4 3z"></path>
                  </svg>
                </div>
              </div>
            </div>

            <div class="ss-obs-statusbar">
              <span class="ss-status-live" id="ssObsLiveStatus"><i></i><span id="ssObsTimer">LIVE: 00:00:00</span></span>
              <span>CPU: 1.8%, 60.00 fps</span>
            </div>
          </div>

          <!-- Revealed on Go Live: Steady Signal Lines (Desktop Horizontal + Mobile Vertical) + Clean Red-Outlined Platform Cards -->
          <div class="ss-outputs-reveal">
            <div class="ss-flow-col" aria-hidden="true">
              <svg class="ss-flow-svg" viewBox="0 0 76 204" preserveAspectRatio="none">
                <path class="ss-flow-solid b1 enabled" data-flow="youtube" stroke="#ff2e2e" d="M 0 102 C 34 102, 38 22, 76 22" />
                <path class="ss-flow-solid b2 enabled" data-flow="facebook" stroke="#1877f2" d="M 0 102 C 34 102, 38 76, 76 76" />
                <path class="ss-flow-solid b3 enabled" data-flow="twitch" stroke="#9146ff" d="M 0 102 C 34 102, 38 128, 76 128" />
                <path class="ss-flow-solid b4 enabled" data-flow="kick" stroke="#53fc18" d="M 0 102 C 34 102, 38 182, 76 182" />
              </svg>
            </div>

            <div class="ss-flow-mobile" aria-hidden="true">
              <svg class="ss-flow-svg" viewBox="0 0 320 40" preserveAspectRatio="none">
                <path class="ss-flow-solid b1 enabled" data-flow="youtube" stroke="#ff2e2e" d="M 160 0 C 160 20, 40 16, 40 40" />
                <path class="ss-flow-solid b2 enabled" data-flow="facebook" stroke="#1877f2" d="M 160 0 C 160 20, 120 16, 120 40" />
                <path class="ss-flow-solid b3 enabled" data-flow="twitch" stroke="#9146ff" d="M 160 0 C 160 20, 200 16, 200 40" />
                <path class="ss-flow-solid b4 enabled" data-flow="kick" stroke="#53fc18" d="M 160 0 C 160 20, 280 16, 280 40" />
              </svg>
            </div>

            <div class="ss-targets-col">
              <div class="ss-target-card" data-ss-target="youtube">
                <div class="ss-target-left">
                  <div class="ss-target-icon">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="#ff2e2e"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
                  </div>
                  <div class="ss-target-name">YouTube</div>
                </div>
                <span class="ss-target-live-dot" aria-hidden="true"></span>
              </div>

              <div class="ss-target-card" data-ss-target="facebook">
                <div class="ss-target-left">
                  <div class="ss-target-icon">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="#1877f2"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
                  </div>
                  <div class="ss-target-name">Facebook</div>
                </div>
                <span class="ss-target-live-dot" aria-hidden="true"></span>
              </div>

              <div class="ss-target-card" data-ss-target="twitch">
                <div class="ss-target-left">
                  <div class="ss-target-icon">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="#9146ff"><path d="M2.149 0l-1.612 4.119v16.8h5.9v3.081h3.081l3.08-3.081h4.632l6.219-6.219V0H2.149zm19.231 13.638l-3.693 3.693h-5.228l-3.081 3.081v-3.081H4.632V2.149h16.748v11.489zm-4.632-6.529h-2.149v5.901h2.149V7.109zm-5.9 0H8.699v5.901h2.149V7.109z"/></svg>
                  </div>
                  <div class="ss-target-name">Twitch</div>
                </div>
                <span class="ss-target-live-dot" aria-hidden="true"></span>
              </div>

              <div class="ss-target-card" data-ss-target="kick">
                <div class="ss-target-left">
                  <div class="ss-target-icon">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="#53fc18"><path d="M1.333 0h7.62v7.619h3.809V3.81h3.81V0h7.618v11.429h-3.81v3.809h3.81V24h-7.619v-3.81h-3.81v-3.809H8.952V24H1.333V0z"/></svg>
                  </div>
                  <div class="ss-target-name">Kick</div>
                </div>
                <span class="ss-target-live-dot" aria-hidden="true"></span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <p class="ss-hero-sub">
        Go live on YouTube, Facebook, Twitch, and Kick at the same time right from OBS. Set your title once, control your stream from your phone, and skip monthly restreaming fees.
      </p>

      <div class="ss-hero-cta">
        <a id="primaryDownloadBtn" href="https://github.com/midimahdi/simple-streamer/releases/latest" class="btn btn-primary">
          Download Free for OBS
        </a>
        <div class="sub-download" id="subDownloadOptions">
          <a href="https://github.com/midimahdi/simple-streamer/releases/latest/download/SimpleStreamer-Setup.exe">Windows</a> ·
          <a href="https://github.com/midimahdi/simple-streamer/releases/latest/download/SimpleStreamer-Setup.dmg">macOS</a> ·
          OBS 28+
        </div>
      </div>
    </section>

    <!-- 2. HOW IT WORKS (3 Simple Steps) -->
    <section class="ss-section">
      <div class="ss-sec-head">
        <h2>Ready in 2 Minutes</h2>
        <p>Lives right inside the OBS Studio you already use.</p>
      </div>
      <div class="ss-steps-grid">
        <div class="ss-how-card">
          <div class="ss-how-num">1</div>
          <h3>Install in 1 Click</h3>
          <p>Run the Windows or Mac installer to add the Simple Streamer panel inside OBS.</p>
        </div>
        <div class="ss-how-card">
          <div class="ss-how-num">2</div>
          <h3>Connect Your Channels</h3>
          <p>Sign in once to YouTube, Facebook, Twitch, or Kick and your accounts stay linked.</p>
        </div>
        <div class="ss-how-card">
          <div class="ss-how-num">3</div>
          <h3>Type Once &amp; Go Live</h3>
          <p>Enter your title once, pick your platforms, and hit Start Broadcast.</p>
        </div>
      </div>
    </section>

    <!-- 3. SCROLL-STACKING FEATURE CARDS (Minimal, Integrated) -->
    <section class="ss-section" id="features">
      <div class="ss-sec-head">
        <h2>Why use Simple Streamer?</h2>
      </div>

      <div class="ss-sticky-stack">
        <div class="ss-stack-card" data-reveal-card>
          <div class="ss-stack-copy">
            <h3>Go Live Everywhere in 1 Click</h3>
            <p>Start streaming to YouTube, Facebook, Twitch, and Kick at the same time.</p>
          </div>
          <div class="ss-stack-icon" style="color: #34d399;">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"></path><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"></path><circle cx="12" cy="12" r="2"></circle><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"></path><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"></path></svg>
          </div>
        </div>

        <div class="ss-stack-card" data-reveal-card>
          <div class="ss-stack-copy">
            <h3>One Title &amp; Description</h3>
            <p>Type it once in OBS. Edit it live mid-stream without opening browser tabs.</p>
          </div>
          <div class="ss-stack-icon" style="color: #60a5fa;">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
          </div>
        </div>

        <div class="ss-stack-card" data-reveal-card>
          <div class="ss-stack-copy">
            <h3>No Extra Load on Your Computer</h3>
            <p>Adding more platforms won't slow down your PC or hurt your stream quality.</p>
          </div>
          <div class="ss-stack-icon" style="color: #4ade80;">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
          </div>
        </div>

        <div class="ss-stack-card" data-reveal-card>
          <div class="ss-stack-copy">
            <h3>Phone Remote</h3>
            <p>Switch scenes, mute your mic, and start or stop your stream from your phone.</p>
          </div>
          <div class="ss-stack-icon" style="color: #a78bfa;">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line></svg>
          </div>
        </div>
      </div>
    </section>

    <!-- 4. PIXEL-ALIGNED 2-CARD PRICING (Basic vs Pro) -->
    <section class="ss-section" id="pricing">
      <div class="ss-sec-head">
        <h2>Pricing</h2>
      </div>

      <div class="ss-pricing-grid">
        <div class="ss-price-card">
          <div class="ss-price-name">Basic</div>
          <div class="ss-price-amount">\$0 <small>/ forever</small></div>
          <ul class="ss-price-list">
            <li>
              <span class="ss-feat-ico">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"></path><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"></path><circle cx="12" cy="12" r="2"></circle><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"></path><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"></path></svg>
              </span>
              <span>1-click go live to Kick, Twitch, YouTube (key) &amp; RTMP</span>
            </li>
            <li>
              <span class="ss-feat-ico">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
              </span>
              <span>Title &amp; description sync for Kick &amp; Twitch</span>
            </li>
            <li>
              <span class="ss-feat-ico">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#a78bfa" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line></svg>
              </span>
              <span>Phone remote on Wi-Fi</span>
            </li>
            <li>
              <span class="ss-feat-ico">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
              </span>
              <span>Unlimited destinations, no watermarks</span>
            </li>
          </ul>
          <a href="https://github.com/midimahdi/simple-streamer/releases/latest" class="btn btn-secondary ss-price-btn">
            Download for Free
          </a>
        </div>

        <div class="ss-price-card pro" id="foundingBanner">
          <div class="ss-price-name">Pro</div>
          <div class="ss-price-amount" id="foundingHeadline">
            <span>\$10</span>
            <small>lifetime</small>
            <span class="ss-price-old">\$24/yr</span>
          </div>
          <div class="ss-price-plus">Everything in Basic, plus:</div>
          <ul class="ss-price-list">
            <li>
              <span class="ss-feat-ico">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="#1877f2"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
              </span>
              <span>1-click go live for Facebook Live</span>
            </li>
            <li>
              <span class="ss-feat-ico">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="#ff2e2e"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="#1877f2"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
              </span>
              <span>Title &amp; description sync for YouTube &amp; Facebook</span>
            </li>
            <li>
              <span class="ss-feat-ico">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
              </span>
              <span>Edit title &amp; description mid-stream</span>
            </li>
            <li>
              <span class="ss-feat-ico">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#a78bfa" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line></svg>
              </span>
              <span>Phone remote anywhere (Wi-Fi + 4G/5G)</span>
            </li>
            <li>
              <span class="ss-feat-ico">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#34d399" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>
              </span>
              <span>Up to 2 computers</span>
            </li>
          </ul>
          <a id="btnFoundingClaim" href="https://buy.stripe.com/9B6cN59bg8tVcQI1XS5EY03" class="btn btn-gold ss-price-btn">
            Claim Deal · Only First 50
          </a>
        </div>
      </div>
    </section>

    <!-- 5. PLAIN-ENGLISH FAQ -->
    <section class="ss-section" id="compatibility" style="margin-bottom: 24px;">
      <div class="ss-sec-head">
        <h2>Quick Questions</h2>
      </div>
      <div class="ss-faq-list">
        <details class="ss-faq">
          <summary>How does streaming to multiple platforms work?</summary>
          <p>Connect your accounts once inside OBS. When you click Start Broadcast, Simple Streamer sends your live video to YouTube, Facebook, Twitch, Kick, and custom RTMP destinations at the same time — without putting extra load on your computer.</p>
        </details>
        <details class="ss-faq">
          <summary>Can I update my stream title and description while I'm live?</summary>
          <p>Yes. Type your title and description once before going live, and you can edit them anytime mid-stream right inside OBS without opening separate browser tabs for each platform.</p>
        </details>
        <details class="ss-faq">
          <summary>How does the Phone Remote work?</summary>
          <p>Scan a QR code inside OBS to open the remote in your phone's browser — no app install needed. You can start or stop your stream, switch scenes, mute your mic, and watch a live preview.</p>
        </details>
        <details class="ss-faq">
          <summary>Does it work with my computer and OBS?</summary>
          <p>Yes. Works on Windows 10/11 and macOS (Apple Silicon &amp; Intel) with OBS Studio 28.0 or newer.</p>
        </details>
        <details class="ss-faq">
          <summary>How much internet speed do I need?</summary>
          <p>Plan for about 6 Mbps of upload speed per 1080p stream (~12 Mbps for 2 platforms, ~24 Mbps for 4 platforms).</p>
        </details>
        <details class="ss-faq">
          <summary>Why did Windows or Mac show a security warning when installing?</summary>
          <p>Because it's built by an independent creator, Windows or Mac may show a standard unrecognized-developer prompt the first time. Click <em>More info → Run anyway</em> on Windows, or right-click <em>Open</em> on Mac. Source code is public on <a href="https://github.com/midimahdi/simple-streamer" target="_blank" rel="noopener" style="color: #60a5fa;">GitHub</a>.</p>
        </details>
        <details class="ss-faq">
          <summary>Is my account safe?</summary>
          <p>Yes. Your video goes straight from OBS to each platform — never through our servers. Connected logins stay stored locally on your computer.</p>
        </details>
      </div>
    </section>

    <script>
      (function() {
        // OS-aware primary download button (clean, no file extensions)
        var btn = document.getElementById('primaryDownloadBtn');
        var isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0 || navigator.userAgent.toUpperCase().indexOf('MAC') >= 0;
        var isWin = navigator.platform.toUpperCase().indexOf('WIN') >= 0 || navigator.userAgent.toUpperCase().indexOf('WINDOWS') >= 0;
        if (btn) {
          if (isMac) {
            btn.textContent = 'Download Free for macOS';
            btn.href = 'https://github.com/midimahdi/simple-streamer/releases/latest/download/SimpleStreamer-Setup.dmg';
          } else if (isWin) {
            btn.textContent = 'Download Free for Windows';
            btn.href = 'https://github.com/midimahdi/simple-streamer/releases/latest/download/SimpleStreamer-Setup.exe';
          }
        }

        // Conversion & engagement tracking (downloads, checkout, demo, FAQ)
        function detectOsFromHref(href) {
          if (!href) return 'releases';
          if (href.indexOf('.exe') >= 0) return 'windows';
          if (href.indexOf('.dmg') >= 0) return 'macos';
          return 'releases';
        }
        if (btn) {
          btn.addEventListener('click', function() {
            if (window.ssTrack) window.ssTrack('download_click', { os: detectOsFromHref(btn.href), placement: 'hero' });
          });
        }
        document.querySelectorAll('#subDownloadOptions a').forEach(function(a) {
          a.addEventListener('click', function() {
            if (window.ssTrack) window.ssTrack('download_click', { os: detectOsFromHref(a.href), placement: 'hero_sub' });
          });
        });
        document.querySelectorAll('#pricing a.btn-secondary').forEach(function(a) {
          a.addEventListener('click', function() {
            if (window.ssTrack) window.ssTrack('download_click', { os: detectOsFromHref(a.href), placement: 'pricing_basic' });
          });
        });
        var claimBtn = document.getElementById('btnFoundingClaim');
        if (claimBtn) {
          claimBtn.addEventListener('click', function() {
            var href = claimBtn.getAttribute('href') || '';
            var tier = href.indexOf('9B6cN59bg8tVcQI1XS5EY03') >= 0 ? 'founding_10'
              : (href.indexOf('14AcN55Z48tVg2U1XS5EY04') >= 0 ? 'founding_19' : 'annual_24');
            if (window.ssTrack) window.ssTrack('checkout_click', { tier: tier, placement: 'pricing_pro' });
          });
        }
        document.querySelectorAll('.ss-faq').forEach(function(det) {
          det.addEventListener('toggle', function() {
            if (det.open && window.ssTrack) {
              var q = det.querySelector('summary');
              window.ssTrack('faq_open', { question: q ? q.textContent.trim().slice(0, 80) : '' });
            }
          });
        });

        // Live Founding 100 slot counter (Wave 1: First 50 @ $10, Wave 2: Next 50 @ $19, Standard: $24/yr)
        function updateFoundingSlots() {
          fetch('/api/founding-slots')
            .then(function(res) { return res.json(); })
            .then(function(data) {
              if (data && typeof data.claimed_slots === 'number') {
                var btnEl = document.getElementById('btnFoundingClaim');
                var headlineEl = document.getElementById('foundingHeadline');
                var claimed = data.claimed_slots;
                var total = data.total_slots || 100;
                if (claimed >= total) {
                  if (headlineEl) headlineEl.innerHTML = '<span>\$24</span><small>/ year</small>';
                  if (btnEl) {
                    btnEl.className = 'btn btn-primary ss-price-btn';
                    btnEl.textContent = 'Get Pro — \$24/yr';
                    btnEl.href = 'https://buy.stripe.com/28E5kD9bg11t9Ewbys5EY05';
                  }
                } else if (claimed >= 50) {
                  var wave2Left = total - claimed;
                  if (headlineEl) headlineEl.innerHTML = '<span>\$19</span><small>lifetime</small><span class="ss-price-old">\$24/yr</span>';
                  if (btnEl) {
                    btnEl.href = 'https://buy.stripe.com/14AcN55Z48tVg2U1XS5EY04';
                    btnEl.textContent = wave2Left <= 15 ? ('Claim Deal · Only ' + wave2Left + ' Left') : 'Claim Deal · Final 50';
                  }
                } else {
                  var wave1Left = 50 - claimed;
                  if (btnEl) {
                    btnEl.href = 'https://buy.stripe.com/9B6cN59bg8tVcQI1XS5EY03';
                    btnEl.textContent = wave1Left <= 15 ? ('Claim Deal · Only ' + wave1Left + ' Left') : 'Claim Deal · Only First 50';
                  }
                }
              }
            })
            .catch(function() {});
        }
        updateFoundingSlots();
        setInterval(updateFoundingSlots, 20000);

        // Slow, Natural Play-Once OBS Animation -> Stays Live -> Interactive on Stop/Edit
        var stage = document.getElementById('ssHeroStage');
        var titleInput = document.getElementById('ssAnimTitleInput');
        var descInput = document.getElementById('ssAnimDescInput');
        var goBtn = document.getElementById('ssAnimGoBtn');
        var goText = document.getElementById('ssAnimGoText');
        var cursor = document.getElementById('ssAnimCursor');
        var liveStatus = document.getElementById('ssObsLiveStatus');
        var obsTimer = document.getElementById('ssObsTimer');
        var pills = document.querySelectorAll('#ssDockPills .ss-dock-pill');
        var targets = document.querySelectorAll('[data-ss-target]');
        var flows = document.querySelectorAll('[data-flow]');

        var sampleTitle = 'Weekly Live Stream — Episode 12';
        var sampleDesc = 'Welcome to the stream! Drop your questions in the chat and say hi.';
        var enabledPlats = { youtube: true, facebook: true, twitch: true, kick: true };
        var liveSec = 0;
        var timerInterval = null;
        var timers = [];
        var isLiveNow = false;

        function clearTimers() {
          timers.forEach(clearTimeout);
          timers = [];
          if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
        }
        function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
        function formatTime(s) {
          var m = Math.floor(s / 60);
          var r = s % 60;
          return 'LIVE: 00:' + (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
        }
        function syncEnabledVisuals() {
          flows.forEach(function(p) {
            var key = p.getAttribute('data-flow');
            p.classList.toggle('enabled', !!enabledPlats[key]);
          });
          targets.forEach(function(card) {
            var key = card.getAttribute('data-ss-target');
            var on = !!enabledPlats[key];
            card.classList.toggle('is-hidden', !on);
            if (!on) card.classList.remove('is-live');
          });
        }
        function setLiveVisuals(live) {
          isLiveNow = live;
          syncEnabledVisuals();
          if (stage) stage.classList.toggle('streaming', live);
          if (liveStatus) liveStatus.classList.toggle('is-live', live);
          if (goBtn) { goBtn.classList.remove('pressing'); goBtn.classList.toggle('is-live', live); }
          if (goText) goText.textContent = live ? '■ Stop Broadcast' : '▶ Start Broadcast';
          if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
          if (live) {
            liveSec = 0;
            if (obsTimer) obsTimer.textContent = 'LIVE: 00:00:00';
            timerInterval = setInterval(function() {
              liveSec++;
              if (obsTimer) obsTimer.textContent = formatTime(liveSec);
            }, 1000);
          } else {
            if (obsTimer) obsTimer.textContent = 'LIVE: 00:00:00';
          }
          targets.forEach(function(card, idx) {
            var key = card.getAttribute('data-ss-target');
            if (live && enabledPlats[key]) {
              later(function() { card.classList.add('is-live'); }, 350 + idx * 140);
            } else {
              card.classList.remove('is-live');
            }
          });
        }

        function stopAutoIntro() {
          timers.forEach(clearTimeout);
          timers = [];
          if (cursor) cursor.style.opacity = '0';
          if (titleInput) titleInput.classList.remove('typing');
        }

        if (titleInput) titleInput.addEventListener('focus', stopAutoIntro);
        if (descInput) descInput.addEventListener('focus', stopAutoIntro);
        pills.forEach(function(pill) {
          pill.addEventListener('click', function() {
            stopAutoIntro();
            var key = pill.getAttribute('data-plat');
            enabledPlats[key] = !enabledPlats[key];
            pill.classList.toggle('off', !enabledPlats[key]);
            syncEnabledVisuals();
            if (window.ssTrack) window.ssTrack('demo_interact', { action: 'toggle_platform', platform: key, enabled: enabledPlats[key] });
          });
        });
        if (goBtn) {
          goBtn.addEventListener('click', function() {
            stopAutoIntro();
            if (!isLiveNow) {
              var anyOn = Object.keys(enabledPlats).some(function(k) { return enabledPlats[k]; });
              if (!anyOn) {
                enabledPlats.youtube = true;
                var ytPill = document.querySelector('#ssDockPills .ss-dock-pill[data-plat="youtube"]');
                if (ytPill) ytPill.classList.remove('off');
              }
              if (titleInput && !titleInput.value.trim()) titleInput.value = sampleTitle;
              if (descInput && !descInput.value.trim()) descInput.value = sampleDesc;
            }
            setLiveVisuals(!isLiveNow);
            if (window.ssTrack) window.ssTrack('demo_interact', { action: isLiveNow ? 'start_broadcast' : 'stop_broadcast' });
          });
        }

        function runIntroOnce() {
          clearTimers();
          setLiveVisuals(false);
          if (titleInput) { titleInput.value = ''; titleInput.classList.add('typing'); }
          if (descInput) descInput.value = '';
          if (cursor) { cursor.style.opacity = '0'; cursor.style.transform = 'translate(160px, 110px)'; }

          // 1.1s - 3.3s: Calm, readable typing of stream title
          for (var i = 1; i <= sampleTitle.length; i++) {
            (function(len) {
              later(function() {
                if (titleInput) titleInput.value = sampleTitle.slice(0, len);
              }, 1000 + len * 72);
            })(i);
          }

          // 3.6s: Description appears
          later(function() {
            if (titleInput) titleInput.classList.remove('typing');
            if (descInput) descInput.value = sampleDesc;
          }, 3600);

          // 4.6s: Cursor glides directly to Start Broadcast center (works on mobile, tablet & desktop)
          later(function() {
            if (cursor && goBtn) {
              var cx = Math.round(goBtn.offsetLeft + goBtn.offsetWidth * 0.52);
              var cy = Math.round(goBtn.offsetTop + goBtn.offsetHeight * 0.55);
              cursor.style.opacity = '1';
              cursor.style.transform = 'translate(' + cx + 'px, ' + cy + 'px)';
            }
          }, 4600);

          // 5.8s: Click press
          later(function() {
            if (goBtn) goBtn.classList.add('pressing');
          }, 5800);

          // 6.1s: Smoothly go LIVE and stay LIVE (no looping reset)
          later(function() {
            if (cursor) cursor.style.opacity = '0';
            setLiveVisuals(true);
          }, 6150);
        }

        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          if (titleInput) titleInput.value = sampleTitle;
          if (descInput) descInput.value = sampleDesc;
          setLiveVisuals(true);
        } else {
          runIntroOnce();
        }

        // Realistic Stereo OBS Audio Mixer (Desktop silent, Mic/Aux active with speech cadence)
        var mMicL = document.getElementById('ssMeterMicL');
        var mMicR = document.getElementById('ssMeterMicR');
        var pMicL = document.getElementById('ssPeakMicL');
        var pMicR = document.getElementById('ssPeakMicR');
        var dbMic = document.getElementById('ssDbMic');

        var micEnv = 45, micPeakL = 50, micPeakR = 48;
        var speechPhase = 0;

        setInterval(function() {
          speechPhase++;
          var speaking = (speechPhase % 19) < 14;
          var targetMic = speaking ? (42 + Math.random() * 38) : (6 + Math.random() * 8);
          micEnv = micEnv * 0.55 + targetMic * 0.45;
          var ml = Math.max(4, Math.min(94, micEnv + (Math.random() - 0.5) * 6));
          var mr = Math.max(4, Math.min(94, micEnv + (Math.random() - 0.5) * 6));
          micPeakL = ml > micPeakL ? ml : Math.max(ml, micPeakL - 2.2);
          micPeakR = mr > micPeakR ? mr : Math.max(mr, micPeakR - 2.2);

          if (mMicL) mMicL.style.width = ml.toFixed(1) + '%';
          if (mMicR) mMicR.style.width = mr.toFixed(1) + '%';
          if (pMicL) pMicL.style.left = Math.min(96, micPeakL).toFixed(1) + '%';
          if (pMicR) pMicR.style.left = Math.min(96, micPeakR).toFixed(1) + '%';

          if (dbMic && speechPhase % 3 === 0) {
            var mDb = (-60 + (ml / 100) * 58).toFixed(1);
            dbMic.textContent = mDb + ' dB';
          }
        }, 110);

        // Scroll-reveal stacking cards one by one as user scrolls
        var revealCards = document.querySelectorAll('[data-reveal-card]');
        if ('IntersectionObserver' in window) {
          var io = new IntersectionObserver(function(entries) {
            entries.forEach(function(entry) {
              if (entry.isIntersecting) {
                entry.target.classList.add('in-view');
              } else if (entry.boundingClientRect.top > window.innerHeight * 0.65) {
                entry.target.classList.remove('in-view');
              }
            });
          }, { threshold: 0.2, rootMargin: '0px 0px -10% 0px' });
          revealCards.forEach(function(c) { io.observe(c); });
        } else {
          revealCards.forEach(function(c) { c.classList.add('in-view'); });
        }
      })();
    </script>`,
    homeExtraHead,
    'Stream to YouTube, Facebook, Twitch & Kick simultaneously from OBS Studio with one click. Set your title once, control OBS from your phone, and skip monthly restreaming fees.',
    '/'
  );
}

function privacyPolicyHtml(): string {
  return layout(
    'Privacy Policy',
    `<h1>Privacy Policy</h1>
    <p style="color: #9ca3af; margin-bottom: 24px;">Last updated: November 4, 2026</p>

    <div class="card card-highlight">
      <p>
        <strong>Simple Streamer</strong> ("we", "our", or "the Application"), operated by <strong>MAHDI DIGITAL LLC</strong>, is an independent, open-source live broadcast orchestration tool embedded inside OBS Studio. This Privacy Policy details our strict adherence to data privacy, transparency, and minimal data access principles.
      </p>
    </div>

    <h2>1. The Stateless Data Architecture (Zero Server Storage)</h2>
    <p>
      <strong>We operate with zero centralized databases.</strong> We do not collect, store, sell, harvest, or share personal identifiable information (PII).
    </p>
    <ul>
      <li><strong>Client-Side Token Storage:</strong> All OAuth tokens (Google refresh tokens, Facebook Page access tokens, Twitch tokens, and Kick credentials) are saved exclusively on your local computer inside OBS Studio's browser dock <code>localStorage</code>.</li>
      <li><strong>Transient Handshake Only:</strong> During 1-click platform authorization, the Cloud Run backend facilitates the OAuth code-for-token exchange in memory. Handshake sessions use cryptographically secure UUIDs and enforce a <strong>strict single-use (Burn-After-Reading) policy</strong>: tokens are purged from backend memory immediately upon retrieval by the authenticated OBS dock.</li>
      <li><strong>No Server-Side Tracking:</strong> The backend does not log user names, email addresses, channel passwords, or stream viewer data.</li>
    </ul>

    <h2>2. Third-Party API Services & Requested Permissions</h2>
    <p>
      Simple Streamer connects to third-party live streaming platforms strictly upon your explicit authorization:
    </p>

    <h3>A. YouTube Data API v3 (Google)</h3>
    <p>
      Requested scope: <code>https://www.googleapis.com/auth/youtube</code> and <code>youtube.force-ssl</code>.
    </p>
    <ul>
      <li>Used strictly to query your channel title, list active live stream ingestion keys, automatically create scheduled <code>liveBroadcast</code> containers with your specified title, bind the stream, and transition the broadcast to <code>complete</code> when you stop streaming.</li>
    </ul>

    <h3>B. Meta Graph API v21.0 (Facebook Live)</h3>
    <p>
      Requested permissions: <code>pages_show_list</code>, <code>pages_read_engagement</code>, <code>pages_manage_posts</code>, <code>publish_video</code>, <code>business_management</code>.
    </p>
    <ul>
      <li><strong><code>pages_show_list</code>:</strong> Allows you to view and select the Facebook Pages you manage.</li>
      <li><strong><code>pages_read_engagement</code>:</strong> Verifies that selected Pages meet Meta's 100-follower prerequisite for live broadcasting.</li>
      <li><strong><code>pages_manage_posts</code> & <code>publish_video</code>:</strong> Creates a dynamic <code>LIVE_NOW</code> broadcast container on your Page and sends <code>end_live_video=true</code> upon stream completion.</li>
    </ul>

    <h3>C. Twitch Helix API</h3>
    <p>
      Requested scope: <code>channel:manage:broadcast</code>.
    </p>
    <ul>
      <li>Used strictly to resolve your channel name, fetch your channel's RTMP stream key, and update your live broadcast title and category.</li>
    </ul>

    <h3>D. Kick Public API</h3>
    <p>
      Requested scope: <code>streamkey:read</code>.
    </p>
    <ul>
      <li>Used strictly to retrieve your channel's RTMP ingestion address and stream key to establish the live broadcast.</li>
    </ul>

    <h2>3. Google API Limited Use Disclosure</h2>
    <div class="card" style="border-left: 4px solid var(--accent);">
      <p style="margin-bottom: 0;">
        Simple Streamer's use and transfer to any other app of information received from Google APIs adheres to the 
        <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener" style="color: #60a5fa; font-weight: 600;">Google API Services User Data Policy</a>, 
        including the <strong>Limited Use</strong> requirements. We do not use Google user data for advertising, market research, or training artificial intelligence / machine learning models.
      </p>
    </div>

    <h2>4. Data Retention & Deletion</h2>
    <p>
      Because Simple Streamer does not store user data or broadcast keys on centralized servers, you maintain 100% control over your data at all times:
    </p>
    <ul>
      <li><strong>Immediate Local Revocation:</strong> Disconnecting a destination inside the Simple Streamer OBS dock instantly purges all associated tokens and RTMP keys from your machine.</li>
      <li><strong>Third-Party Permission Revocation:</strong> You can permanently revoke Simple Streamer's access at any moment via your Google Account Permissions (<code>myaccount.google.com/permissions</code>) or Facebook Business Integrations settings.</li>
      <li>For step-by-step instructions on permanently removing all credentials, visit our <a href="/data-deletion" style="color: #60a5fa;">Data Deletion Instructions</a> page.</li>
    </ul>

    <h2>5. Security Standards</h2>
    <p>
      All communication between OBS Studio, the Cloud Run relay backend, and platform APIs is strictly encrypted using TLS 1.3 / HTTPS. Transient authorization codes are ephemeral, memory-only, and automatically expire within 10 minutes if not redeemed.
    </p>

    <h2>6. Changes to this Policy</h2>
    <p>
      We may update our Privacy Policy to reflect changes in platform APIs or regulatory requirements. Any updates will be posted to this URL with a revised "Last updated" date.
    </p>

    <h2>7. Contact & Operator Identity</h2>
    <p>
      Simple Streamer is developed and maintained by:
    </p>
    <div class="card">
      <p style="margin: 0;">
        <strong>MAHDI DIGITAL LLC</strong><br />
        Contact Email: <a href="mailto:Midimahdi6@gmail.com" style="color: #60a5fa;">Midimahdi6@gmail.com</a><br />
        Project Repository: <a href="https://github.com/midimahdi/simple-streamer" target="_blank" rel="noopener" style="color: #60a5fa;">github.com/midimahdi/simple-streamer</a>
      </p>
    </div>`,
    '',
    'Privacy Policy for Simple Streamer multi-stream plugin and cloud remote services.',
    '/privacy'
  );
}

function dataDeletionHtml(): string {
  return layout(
    'User Data Deletion Instructions',
    `<h1>User Data Deletion Instructions</h1>
    <p style="color: #9ca3af; margin-bottom: 24px;">Last updated: November 4, 2026</p>

    <div class="card card-highlight">
      <p style="margin-bottom: 0;">
        Simple Streamer is designed with a <strong>Stateless & Zero-Server-Storage Architecture</strong>. We do not store your name, email, credentials, stream keys, or broadcasting history on any cloud database or server.
      </p>
    </div>

    <p>
      In accordance with Facebook Platform Rules and Google API User Data Policies, this page provides explicit instructions on how to permanently delete or revoke Simple Streamer credentials and permissions from your third-party accounts and local OBS installation.
    </p>

    <h2>1. Google & YouTube Data Deletion / Revocation</h2>
    <p>
      To revoke Simple Streamer's access to your YouTube channel:
    </p>
    
    <div class="instruction-card">
      <div class="instruction-header">
        <span class="platform-tag tag-youtube">YouTube</span>
        <h3>Revoking Google Account Permissions</h3>
      </div>
      <ol class="step-list">
        <li>Navigate to your Google Account Security Dashboard: <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener" style="color: #60a5fa;">https://myaccount.google.com/permissions</a></li>
        <li>Scroll down to the <strong>"Third-party apps with account access"</strong> section.</li>
        <li>Select <strong>Simple Streamer</strong> from the list of authorized applications.</li>
        <li>Click <strong>"Remove Access"</strong> (or <strong>"Delete all connections"</strong>) and confirm.</li>
        <li>Google will immediately invalidate all OAuth tokens issued to Simple Streamer. The app will no longer be able to access your YouTube channel or create live streams.</li>
      </ol>
    </div>

    <h2>2. Meta & Facebook Live Data Deletion / Revocation</h2>
    <p>
      To revoke Simple Streamer's access to your Facebook Pages:
    </p>

    <div class="instruction-card">
      <div class="instruction-header">
        <span class="platform-tag tag-facebook">Facebook</span>
        <h3>Meta / Facebook Live Access Revocation</h3>
      </div>
      <ol class="step-list">
        <li>Log into your Facebook account and navigate to <strong>Settings & Privacy → Settings</strong>.</li>
        <li>In the left-hand navigation sidebar, click <strong>Business Integrations</strong> (or <strong>Apps and Websites</strong>).</li>
        <li>Locate <strong>Simple Streamer</strong> in the list of active authorized applications.</li>
        <li>Click <strong>Remove</strong> and confirm. Meta immediately revokes all Page access tokens and permissions.</li>
      </ol>
    </div>

    <h2>3. Purging Local Tokens & OBS Cache</h2>
    <p>
      All OAuth tokens retrieved by Simple Streamer are held strictly in your local computer's storage within OBS Studio:
    </p>
    
    <div class="instruction-card">
      <div class="instruction-header">
        <span class="platform-tag tag-obs">OBS Studio</span>
        <h3>Purging Local Credentials from Your Machine</h3>
      </div>
      <ol class="step-list">
        <li>Open <strong>OBS Studio</strong> and locate the <strong>Simple Streamer</strong> dock.</li>
        <li>Click the <strong>Settings <code>[⚙]</code></strong> icon in the top right header to open the Stream Destinations drawer.</li>
        <li>Click the red <strong>trash icon</strong> next to any individual platform to erase its credentials immediately from local disk.</li>
        <li>Alternatively, click <strong>"Clear All Platforms"</strong> to wipe all platform credentials from OBS storage simultaneously.</li>
      </ol>
    </div>

    <h2>4. Data Deletion Support Inquiries</h2>
    <div class="card card-highlight">
      <p style="margin-bottom: 8px;">
        If you require written verification of data deletion or assistance revoking access, please submit a request to:
      </p>
      <p style="margin: 0;">
        <strong>MAHDI DIGITAL LLC — Privacy Support</strong><br />
        Email: <a href="mailto:Midimahdi6@gmail.com" style="color: #60a5fa;">Midimahdi6@gmail.com</a><br />
        All data deletion inquiries are processed within 48 business hours.
      </p>
    </div>`,
    '',
    'Instructions on how to revoke permissions and delete data from Simple Streamer.',
    '/data-deletion'
  );
}

function termsHtml(): string {
  return layout(
    'Terms of Service',
    `<h1>Terms of Service</h1>
    <p style="color: #9ca3af; margin-bottom: 24px;">Last updated: November 4, 2026</p>

    <h2>1. Acceptance of Terms</h2>
    <p>
      By using, installing, or deploying <strong>Simple Streamer</strong> (the "Application"), provided by <strong>MAHDI DIGITAL LLC</strong> ("we", "our", "us"), you agree to be bound by these Terms of Service. If you do not agree to these terms, do not install or use the Application.
    </p>

    <h2>2. Purpose & Permitted Use</h2>
    <p>
      Simple Streamer is an open-source broadcast utility designed to assist broadcasters and community organizations in streaming video simultaneously to authorized accounts on YouTube, Facebook Live, Twitch, and Kick.
    </p>
    <p>
      You agree to use the Application strictly in compliance with applicable local laws and the terms of service of each connected third-party streaming platform:
    </p>
    <ul>
      <li><a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener" style="color: #60a5fa;">YouTube Terms of Service</a> and Community Guidelines.</li>
      <li><a href="https://www.facebook.com/terms.php" target="_blank" rel="noopener" style="color: #60a5fa;">Meta Terms of Service</a> and Community Standards.</li>
      <li><a href="https://www.twitch.tv/p/en/legal/terms-of-service/" target="_blank" rel="noopener" style="color: #60a5fa;">Twitch Terms of Service</a>.</li>
      <li><a href="https://kick.com/terms-of-service" target="_blank" rel="noopener" style="color: #60a5fa;">Kick Terms of Service</a>.</li>
    </ul>

    <h2>3. Disclaimer of Warranties</h2>
    <p>
      Simple Streamer is provided on an "AS IS" and "AS AVAILABLE" basis without warranties of any kind, whether express, implied, or statutory. We make no warranty that the Application will meet your requirements, operate without interruption, or remain error-free during live broadcasts.
    </p>

    <h2>4. Limitation of Liability</h2>
    <p>
      In no event shall MAHDI DIGITAL LLC, its maintainers, or contributors be liable for any direct, indirect, incidental, special, consequential, or punitive damages arising out of the use or inability to use the Application, including but not limited to broadcast interruption, lost viewer revenue, network failure, or API rate limitations imposed by third-party platforms.
    </p>

    <h2>5. Modifications & Governing Law</h2>
    <p>
      We reserve the right to amend these terms at any time. Changes become effective immediately upon publication to this page. These Terms are governed by the laws of the State of Delaware, United States, without regard to conflict of law principles.
    </p>

    <h2>6. Contact</h2>
    <p>
      For legal or terms inquiries: <a href="mailto:Midimahdi6@gmail.com" style="color: #60a5fa;">Midimahdi6@gmail.com</a>
    </p>`,
    '',
    'Terms of Service for Simple Streamer software and Pro cloud services.',
    '/terms'
  );
}
