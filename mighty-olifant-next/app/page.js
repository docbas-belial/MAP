import fs from 'fs';
import path from 'path';

export default function Home() {
  const markupPath = path.join(process.cwd(), 'app', 'body_markup.html');
  const bodyHtml = fs.readFileSync(markupPath, 'utf-8');

  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: bodyHtml }} />

      {/* Modular Feature Scripts */}
      <script src="/js/config.js"></script>
      <script src="/js/sync.js"></script>
      <script src="/js/scoring.js"></script>
      <script src="/js/nav.js"></script>
      <script src="/js/dashboard.js"></script>
      <script src="/js/input-view.js"></script>
      <script src="/js/roster.js"></script>
      <script src="/js/assessment.js"></script>
      <script src="/js/absensi.js"></script>
      <script src="/js/cards.js"></script>
      <script src="/js/bulk-manager.js"></script>
      <script src="/js/auth.js"></script>
      <script src="/js/init.js"></script>
    </>
  );
}
