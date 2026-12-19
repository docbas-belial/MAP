import fs from 'fs';
import path from 'path';
import RosterView from '../components/roster/RosterView';
import AbsensiView from '../components/absensi/AbsensiView';
import AssessmentView from '../components/assessment/AssessmentView';
import DashboardView from '../components/dashboard/DashboardView';
import RankingsView from '../components/rankings/RankingsView';
import CardsView from '../components/cards/CardsView';
import InputView from '../components/input/InputView';
import CompetitionsView from '../components/competitions/CompetitionsView';
import AccountsView from '../components/accounts/AccountsView';
import BulkMonthModal from '../components/modals/BulkMonthModal';
import DownloadJpgModal from '../components/modals/DownloadJpgModal';
import QuickAddModal from '../components/modals/QuickAddModal';

export default function Home() {
  const markupPath = path.join(process.cwd(), 'app', 'body_markup.html');
  const bodyHtml = fs.readFileSync(markupPath, 'utf-8');

  return (
    <>

      <div suppressHydrationWarning dangerouslySetInnerHTML={{ __html: bodyHtml }} />

      {/* React Views */}
      <RosterView />
      <AbsensiView />
      <AssessmentView />
      <DashboardView />
      <RankingsView />
      <CardsView />
      <InputView />
      <CompetitionsView />
      <AccountsView />
      <BulkMonthModal />
      <DownloadJpgModal />
      <QuickAddModal />

      {/* Core Scripts */}
      <script src="/js/core/config.js"></script>
      <script src="/js/core/sync.js"></script>
      <script src="/js/core/scoring.js"></script>
      <script src="/js/core/nav.js"></script>

      {/* Feature Modules */}
      <script src="/js/features/dashboard.js"></script>
      <script src="/js/features/input-view.js"></script>
      <script src="/js/features/roster.js"></script>
      <script src="/js/features/assessment.js"></script>
      <script src="/js/features/absensi.js"></script>
      <script src="/js/features/cards.js"></script>
      <script src="/js/features/competitions.js"></script>
      <script src="/js/features/bulk-manager.js"></script>
      <script src="/js/features/profile.js"></script>
      <script src="/js/features/accounts.js"></script>

      {/* Auth & Init */}
      <script src="/js/auth/auth.js"></script>
      <script src="/js/core/init.js"></script>
    </>
  );
}
