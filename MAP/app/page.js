import fs from 'fs';
import path from 'path';
import Script from 'next/script';

export default function Home() {
  const markupPath = path.join(process.cwd(), 'app', 'body_markup.html');
  const bodyHtml = fs.readFileSync(markupPath, 'utf-8');

  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: bodyHtml }} />

      {/* Core Scripts - lazyOnload to not block critical render */}
      <Script src="/js/core/config.js" strategy="lazyOnload" />
      <Script src="/js/core/sync.js" strategy="lazyOnload" />
      <Script src="/js/core/scoring.js" strategy="lazyOnload" />
      <Script src="/js/core/nav.js" strategy="lazyOnload" />

      {/* Feature Modules */}
      <Script src="/js/features/dashboard.js" strategy="lazyOnload" />
      <Script src="/js/features/input-view.js" strategy="lazyOnload" />
      <Script src="/js/features/roster.js" strategy="lazyOnload" />
      <Script src="/js/features/assessment.js" strategy="lazyOnload" />
      <Script src="/js/features/absensi.js" strategy="lazyOnload" />
      <Script src="/js/features/cards.js" strategy="lazyOnload" />
      <Script src="/js/features/competitions.js" strategy="lazyOnload" />
      <Script src="/js/features/bulk-manager.js" strategy="lazyOnload" />
      <Script src="/js/features/profile.js" strategy="lazyOnload" />
      <Script src="/js/features/accounts.js" strategy="lazyOnload" />

      {/* Auth & Init */}
      <Script src="/js/auth/auth.js" strategy="lazyOnload" />
      <Script src="/js/core/init.js" strategy="lazyOnload" />
    </>
  );
}