import fs from 'fs';
import path from 'path';
import Script from 'next/script';

export default function Home() {
  const markupPath = path.join(process.cwd(), 'app', 'body_markup.html');
  const bodyHtml = fs.readFileSync(markupPath, 'utf-8');

  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: bodyHtml }} />

      {/* Critical Scripts - beforeInteractive for auth/session check */}
      <Script src="/js/core/config.js" key="config" strategy="beforeInteractive" />
      <Script src="/js/auth/session-check.js" key="session-check" strategy="beforeInteractive" />
      <Script src="/js/auth/auth.js" key="auth" strategy="beforeInteractive" />
      <Script src="/js/core/sync.js" key="sync" strategy="beforeInteractive" />

      {/* Feature Modules - lazyOnload to not block first paint */}
      <Script src="/js/core/scoring.js" key="scoring" strategy="lazyOnload" />
      <Script src="/js/core/nav.js" key="nav" strategy="lazyOnload" />

      {/* Dashboard & Input - lazyOnload */}
      <Script src="/js/features/dashboard.js" key="dashboard" strategy="lazyOnload" />
      <Script src="/js/features/input-view.js" key="input-view" strategy="lazyOnload" />
      <Script src="/js/features/assessment.js" key="assessment" strategy="lazyOnload" />
      <Script src="/js/features/absensi.js" key="absensi" strategy="lazyOnload" />

      {/* Other Features - lazyOnload */}
      <Script src="/js/features/roster.js" key="roster" strategy="lazyOnload" />
      <Script src="/js/features/cards.js" key="cards" strategy="lazyOnload" />
      <Script src="/js/features/competitions.js" key="competitions" strategy="lazyOnload" />
      <Script src="/js/features/bulk-manager.js" key="bulk-manager" strategy="lazyOnload" />
      <Script src="/js/features/profile.js" key="profile" strategy="lazyOnload" />
      <Script src="/js/features/accounts.js" key="accounts" strategy="lazyOnload" />

      {/* Init - afterInteractive but before page shows */}
      <Script src="/js/core/init.js" key="init" strategy="afterInteractive" />
    </>
  );
}