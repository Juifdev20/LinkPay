import { OtpPromptDialog } from '@/components/OtpPromptDialog';
import { SubscriptionPromptDialog } from '@/components/SubscriptionPromptDialog';
import { DeviceUntrustedDialog } from '@/components/DeviceUntrustedDialog';
import { SubscriptionGate } from '@/components/SubscriptionGate';
import { AppCodeConfirmDialog } from '@/components/AppCodeConfirmDialog';
import { CashUnlockDialog } from '@/components/cash/CashUnlockDialog';
import { StockPasswordGate } from '@/components/stock/StockPasswordGate';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { useAuthStore } from '@/lib/auth-store';
import { FEATURES } from '@/lib/features';
import { useOutboxRunner } from '@/hooks/useOutboxRunner';
import { RequireOnline } from '@/components/RequireOnline';
import { NeedsNetworkNotice } from '@/components/NeedsNetworkNotice';
import { useStableViewportHeight } from '@/hooks/useStableViewportHeight';
import { useEffect, Suspense } from 'react';
import { lazyPage, prefetchPages, PageFallback } from '@/lib/lazy-page';
import { startScreenProtection } from '@/lib/screen-protection';
import { runDeviceCheck } from '@/lib/device-integrity';
import { initNativePushNavigation, createStockAlertChannels } from '@/lib/native-push';

import LoginPage from '@/pages/auth/LoginPage';
const RegisterPage = lazyPage(() => import('@/pages/auth/RegisterPage'));
const ForgotPasswordPage = lazyPage(() => import('@/pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazyPage(() => import('@/pages/auth/ResetPasswordPage'));
import WelcomePage from '@/pages/WelcomePage';
import { useMediaQuery } from '@/hooks/useMediaQuery';

const PaymentLinkPage = lazyPage(() => import('@/pages/public/PaymentLinkPage'));
const PaymentResultPage = lazyPage(() => import('@/pages/public/PaymentResultPage'));
const PayByNumber = lazyPage(() => import('@/pages/public/PayByNumber'));
const CardLandingPage = lazyPage(() => import('@/pages/public/CardLanding'));
const PrivacyPolicyPage = lazyPage(() => import('@/pages/public/PrivacyPolicy'));
const DeleteAccountPage = lazyPage(() => import('@/pages/public/DeleteAccount'));

import DashboardLayout from '@/layouts/DashboardLayout';
import MerchantDashboard from '@/pages/merchant/Dashboard';
const PaymentRequestsPage = lazyPage(() => import('@/pages/merchant/PaymentRequests'));
const CreatePaymentRequestPage = lazyPage(() => import('@/pages/merchant/CreatePaymentRequest'));
const MerchantTransactionsPage = lazyPage(() => import('@/pages/merchant/Transactions'));
const TeamPage = lazyPage(() => import('@/pages/merchant/Team'));

import ClientDashboard from '@/pages/client/Dashboard';
const ClientTransactionsPage = lazyPage(() => import('@/pages/client/Transactions'));
const TopupPage = lazyPage(() => import('@/pages/wallet/Topup'));
const TopupResultPage = lazyPage(() => import('@/pages/wallet/TopupResult'));
const SendPage = lazyPage(() => import('@/pages/wallet/Send'));
const SendResultPage = lazyPage(() => import('@/pages/wallet/SendResult'));
const ReceivePage = lazyPage(() => import('@/pages/wallet/Receive'));
const SavingsPotPage = lazyPage(() => import('@/pages/wallet/SavingsPot'));
const ExpenseTrackerPage = lazyPage(() => import('@/pages/expense-tracker/ExpenseTracker'));
const ProActivationResultPage = lazyPage(() => import('@/pages/expense-tracker/ProActivationResult'));
const TontinesListPage = lazyPage(() => import('@/pages/client/tontines/TontinesList'));
const CreateTontinePage = lazyPage(() => import('@/pages/client/tontines/CreateTontine'));
const TontineDetailPage = lazyPage(() => import('@/pages/client/tontines/TontineDetail'));
const TontineSettingsPage = lazyPage(() => import('@/pages/client/tontines/TontineSettings'));
const PayInvoicePage = lazyPage(() => import('@/pages/wallet/Pay'));
const ScanQrPage = lazyPage(() => import('@/pages/wallet/ScanQr'));
const WithdrawPage = lazyPage(() => import('@/pages/wallet/Withdraw'));
const ExchangePage = lazyPage(() => import('@/pages/wallet/Exchange'));
const AdminExchangePage = lazyPage(() => import('@/pages/admin/Exchange'));
const SetPinPage = lazyPage(() => import('@/pages/wallet/SetPin'));
const WalletTransactionsPage = lazyPage(() => import('@/pages/wallet/Transactions'));
const MyCardPage = lazyPage(() => import('@/pages/wallet/MyCard'));
const ChargeCardPage = lazyPage(() => import('@/pages/merchant/ChargeCard'));
const AdminCardsPage = lazyPage(() => import('@/pages/admin/Cards'));
const AdminWithdrawalsPage = lazyPage(() => import('@/pages/admin/Withdrawals'));
const PaymentReturnPage = lazyPage(() => import('@/pages/public/PaymentReturn'));
const CardPrintPage = lazyPage(() => import('@/pages/admin/CardPrint'));

const AdminDashboard = lazyPage(() => import('@/pages/admin/Dashboard'));
const AdminMerchantsPage = lazyPage(() => import('@/pages/admin/Merchants'));
const AdminUsersPage = lazyPage(() => import('@/pages/admin/Users'));
const AdminSettlementsPage = lazyPage(() => import('@/pages/admin/Settlements'));
const AdminTransactionsPage = lazyPage(() => import('@/pages/admin/Transactions'));
const AdminWalletMovementsPage = lazyPage(() => import('@/pages/admin/WalletMovements'));
const AdminCommissionsPage = lazyPage(() => import('@/pages/admin/Commissions'));
const AdminSiteWebPage = lazyPage(() => import('@/pages/admin/SiteWeb'));
const StaffWalletPage = lazyPage(() => import('@/pages/staff/StaffWallet'));
const BusinessWalletPage = lazyPage(() => import('@/pages/organization/BusinessWallet'));
const OrgTreasuryPage = lazyPage(() => import('@/pages/organization/Treasury'));
const CaissePage = lazyPage(() => import('@/pages/staff/Caisse'));
const ReportsPage = lazyPage(() => import('@/pages/organization/Reports'));
const SellerReportPage = lazyPage(() => import('@/pages/organization/SellerReport'));
const SupplierSpacePage = lazyPage(() => import('@/pages/organization/SupplierSpace'));
const SupplierOrdersPage = lazyPage(() => import('@/pages/organization/SupplierOrders'));
const MySalesPage = lazyPage(() => import('@/pages/staff/MySales'));
const RestockPage = lazyPage(() => import('@/pages/organization/Restock'));
const AdminRiskLogsPage = lazyPage(() => import('@/pages/admin/RiskLogs'));
const AdminTwoFactorSetupPage = lazyPage(() => import('@/pages/auth/AdminTwoFactorSetup'));
const AdminWalletLimitsPage = lazyPage(() => import('@/pages/admin/WalletLimits'));
const ExpenseTrackerSettingsPage = lazyPage(() => import('@/pages/admin/ExpenseTrackerSettings'));
const AppSecurityPage = lazyPage(() => import('@/pages/admin/AppSecurity'));
const AdminBanksPage = lazyPage(() => import('@/pages/admin/Banks'));
const AdminOrganizationsPage = lazyPage(() => import('@/pages/admin/Organizations'));
import OrganizationProfilePage from '@/pages/OrganizationProfile';
const StaffPage = lazyPage(() => import('@/pages/organization/Staff'));
const SubscriptionPage = lazyPage(() => import('@/pages/organization/Subscription'));
const AdminSubscriptionsPage = lazyPage(() => import('@/pages/admin/Subscriptions'));
const AdminTreasuryPage = lazyPage(() => import('@/pages/admin/Treasury'));
const StoresPage = lazyPage(() => import('@/pages/organization/Stores'));
const StockPage = lazyPage(() => import('@/pages/organization/Stock'));
const InventoryPage = lazyPage(() => import('@/pages/organization/Inventory'));
const SalesStatsPage = lazyPage(() => import('@/pages/organization/SalesStats'));
const AuditLogPage = lazyPage(() => import('@/pages/organization/AuditLog'));
const PosPage = lazyPage(() => import('@/pages/pos/PosPage'));
const SalesPage = lazyPage(() => import('@/pages/organization/Sales'));
const SalesDashboardPage = lazyPage(() => import('@/pages/organization/SalesDashboard'));
const SalesHistoryPage = lazyPage(() => import('@/pages/organization/SalesHistory'));
const CompanyProfilePage = lazyPage(() => import('@/pages/organization/CompanyProfile'));
const FactureNormaliseePage = lazyPage(() => import('@/pages/organization/FactureNormalisee'));
const OrganizationTransactionsPage = lazyPage(() => import('@/pages/organization/Transactions'));
const OrganizationReceivePage = lazyPage(() => import('@/pages/organization/Receive'));
import StaffHome from '@/pages/staff/StaffHome';
const SettingsPage = lazyPage(() => import('@/pages/Settings'));
const NotificationsPage = lazyPage(() => import('@/pages/Notifications'));
const SyncPage = lazyPage(() => import('@/pages/Sync'));
const MorePage = lazyPage(() => import('@/pages/More'));
const ProfilePage = lazyPage(() => import('@/pages/Profile'));
import InstallPrompt from '@/components/InstallPrompt';
import { STAFF_ROLES, rolesFor } from '@/lib/permissions';
import { AppLockGate } from '@/components/AppLockGate';
import { ForcePasswordChangeGate } from '@/components/ForcePasswordChangeGate';


// No marketing landing page in this app (feature grid, nav bar, etc. — that's
// for the website, not a professional app). An authenticated visitor always
// goes straight to the dashboard. An unauthenticated one goes straight to
// /login on desktop (the reference design bakes the branding directly into
// that combined screen there); on mobile they first see WelcomePage — a
// brand splash with a short pitch and the two ways in — matching the
// reference's separate mobile "Welcome" screen.
function RootRedirect() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isDesktop = useMediaQuery('(min-width: 768px)');

  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  if (isDesktop) return <Navigate to="/login" replace />;
  return <WelcomePage />;
}

function DashboardIndex() {
  const user = useAuthStore((s) => s.user);

  if (!user) return null;
  if (user.role === 'client') return <ClientDashboard />;
  if (user.role === 'admin' || user.role === 'super_admin') return <Navigate to="/dashboard/admin" replace />;
  // Enterprise accounts land directly on their dashboard here (not a
  // redirect to /dashboard/organization) so "Tableau de bord" in the
  // sidebar — which links to plain /dashboard — highlights correctly.
  // OrganizationProfilePage itself still branches internally on org status
  // (onboarding wizard / pending / rejected / active dashboard).
  if (user.role === 'enterprise') return <OrganizationProfilePage />;
  // Enterprise-internal staff (organization-staff module) have no
  // merchant_id either — same reasoning as enterprise above.
  if (STAFF_ROLES.includes(user.role)) return <StaffHome />;
  // An org owner acting as one of their stores: "Tableau de bord" shows the
  // organization overview — also where the "Retour à l'organisation" exit
  // banner lives.
  if (user.acting_as_org_id) return <Navigate to="/dashboard/organization" replace />;
  return <MerchantDashboard />;
}

function ProtectedRoute({ children, roles }: { children: React.ReactNode; roles?: string[] }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const user = useAuthStore((s) => s.user);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Administrators without a verified second factor can only reach the setup page.
  if (user && (user.role === 'admin' || user.role === 'super_admin') && (user.two_factor_setup_required || user.mfa_verified === false)) {
    return <Navigate to="/admin-2fa" replace />;
  }

  // An org owner acting as one of their stores keeps enterprise-level
  // access to the org module (role is 'merchant' + acting_as_org_id).
  const effectiveRole = user?.acting_as_org_id ? 'enterprise' : user?.role;
  if (roles && user && effectiveRole && !roles.includes(effectiveRole)) {
    return <Navigate to="/dashboard" replace />;
  }

  return <>{children}</>;
}

export default function App() {
  const fetchProfile = useAuthStore((s) => s.fetchProfile);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated) {
      fetchProfile();
    }
  }, [fetchProfile, isAuthenticated]);

  useEffect(() => prefetchPages(), []);

  // What was done offline goes to the server as soon as it can (lib/outbox.ts).
  useOutboxRunner();

  // The bottom bar stays at the bottom when a keyboard opens: the keyboard covers it (hooks/useStableViewportHeight.ts).
  useStableViewportHeight();

  // Android app: verify the phone (Play Integrity + root checks) when the app opens with a session — at most every 6 hours.
  useEffect(() => {
    if (isAuthenticated) void runDeviceCheck();
  }, [isAuthenticated]);

  // Super admin switch: black screenshots in the Android app (FLAG_SECURE).
  useEffect(() => startScreenProtection(), []);

  // Deep-link into the app when a delivered push notification is tapped —
  // the native counterpart of sw.ts's notificationclick handler, which only
  // runs in a real service worker context. Native-only: on web/iOS the
  // service worker already owns this.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    void createStockAlertChannels();
    return initNativePushNavigation(navigate);
  }, [navigate]);

  return (
    <>
      <InstallPrompt />
      <NeedsNetworkNotice />
      <AppLockGate />
      <ForcePasswordChangeGate />
      <OtpPromptDialog />
      <SubscriptionPromptDialog />
      <DeviceUntrustedDialog />
      <AppCodeConfirmDialog />
      <CashUnlockDialog />
      <StockPasswordGate />
      <Suspense fallback={<PageFallback fullScreen />}>
      <Routes>
      <Route path="/" element={<RootRedirect />} />

      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      {/* Forgotten password (no SMS): recovery code, or the email's reset link. */}
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      <Route path="/p/:token" element={<PaymentLinkPage />} />
      <Route path="/pay/:number" element={<PayByNumber />} />
      <Route path="/c/:token" element={<CardLandingPage />} />
      {/* Public pages given to Google Play: privacy policy, account deletion. */}
      <Route path="/confidentialite" element={<PrivacyPolicyPage />} />
      <Route path="/supprimer-mon-compte" element={<DeleteAccountPage />} />
      <Route
        path="/admin/cards/:id/print"
        element={
          <ProtectedRoute roles={['admin', 'super_admin']}>
            <CardPrintPage />
          </ProtectedRoute>
        }
      />
      <Route path="/payment/result" element={<PaymentResultPage />} />
      <Route path="/payment/return" element={<PaymentReturnPage />} />

      <Route path="/admin-2fa" element={<AdminTwoFactorSetupPage />} />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardIndex />} />
        <Route path="payment-requests" element={<PaymentRequestsPage />} />
        <Route path="payment-requests/new" element={<RequireOnline what="Créer une demande de paiement"><CreatePaymentRequestPage /></RequireOnline>} />
        <Route path="transactions" element={<MerchantTransactionsPage />} />
        <Route
          path="team"
          element={
            <ProtectedRoute roles={['merchant']}>
              <TeamPage />
            </ProtectedRoute>
          }
        />
        <Route path="client" element={<ClientDashboard />} />
        <Route path="client/transactions" element={<ProtectedRoute roles={rolesFor('/dashboard/client/transactions')}><ClientTransactionsPage /></ProtectedRoute>} />
        <Route path="wallet" element={<StaffWalletPage />} />
        <Route path="wallet/topup" element={<RequireOnline what="Recharger"><TopupPage /></RequireOnline>} />
        <Route path="wallet/topup/result" element={<TopupResultPage />} />
        <Route path="wallet/send" element={<RequireOnline what="Envoyer de l'argent"><SendPage /></RequireOnline>} />
        <Route path="wallet/send/result" element={<SendResultPage />} />
        <Route path="wallet/receive" element={<ReceivePage />} />
        {FEATURES.savings && <Route path="savings" element={<SavingsPotPage />} />}
        <Route
          path="expenses"
          element={
            <ProtectedRoute roles={['client', 'merchant', 'cashier', 'admin', 'super_admin']}>
              <ExpenseTrackerPage />
            </ProtectedRoute>
          }
        />
        <Route path="expenses/pro/result" element={<ProActivationResultPage />} />
        {FEATURES.tontines && (
          <>
            <Route path="tontines" element={<TontinesListPage />} />
            <Route path="tontines/new" element={<CreateTontinePage />} />
            <Route path="tontines/:id" element={<TontineDetailPage />} />
            <Route path="tontines/:id/settings" element={<TontineSettingsPage />} />
          </>
        )}
        <Route path="wallet/pay" element={<RequireOnline what="Payer"><PayInvoicePage /></RequireOnline>} />
        <Route path="wallet/scan" element={<ScanQrPage />} />
        <Route path="wallet/withdraw" element={<RequireOnline what="Retirer de l'argent"><WithdrawPage /></RequireOnline>} />
        {/* Bureau d'échange: clients, shops and business owners (the server decides again, and hides it until the team switches it on). */}
        <Route path="exchange" element={<ProtectedRoute roles={rolesFor('/dashboard/exchange')}><RequireOnline what="Le Bureau d'échange" why="le taux est garanti 60 secondes par le serveur, et l'échange touche vos deux soldes à la fois"><ExchangePage /></RequireOnline></ProtectedRoute>} />
        <Route path="wallet/pin" element={<SetPinPage />} />
        <Route path="wallet/transactions" element={<WalletTransactionsPage />} />
        <Route path="card" element={<ProtectedRoute roles={rolesFor('/dashboard/card')}><MyCardPage /></ProtectedRoute>} />
        <Route
          path="card/charge"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/card/charge')}>
              <RequireOnline what="Encaisser par carte"><ChargeCardPage /></RequireOnline>
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/withdrawals"
          element={
            <ProtectedRoute roles={['admin', 'super_admin']}>
              <AdminWithdrawalsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/cards"
          element={
            <ProtectedRoute roles={['admin', 'super_admin']}>
              <AdminCardsPage />
            </ProtectedRoute>
          }
        />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="sync" element={<SyncPage />} />
        <Route path="more" element={<MorePage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route
          path="admin"
          element={
            <ProtectedRoute roles={['admin', 'super_admin']}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/exchange"
          element={
            <ProtectedRoute roles={['admin', 'super_admin']}>
              <AdminExchangePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/merchants"
          element={
            <ProtectedRoute roles={['admin', 'super_admin']}>
              <AdminMerchantsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/users"
          element={
            <ProtectedRoute roles={['super_admin']}>
              <AdminUsersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/settlements"
          element={
            <ProtectedRoute roles={['admin', 'super_admin']}>
              <AdminSettlementsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/transactions"
          element={
            <ProtectedRoute roles={['admin', 'super_admin']}>
              <AdminTransactionsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/wallet-movements"
          element={
            <ProtectedRoute roles={['admin', 'super_admin']}>
              <AdminWalletMovementsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/commissions"
          element={
            <ProtectedRoute roles={['super_admin']}>
              <AdminCommissionsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/site-web"
          element={
            <ProtectedRoute roles={['super_admin']}>
              <AdminSiteWebPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/security-alerts"
          element={
            <ProtectedRoute roles={['admin', 'super_admin']}>
              <AdminRiskLogsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/wallet-limits"
          element={
            <ProtectedRoute roles={['super_admin']}>
              <AdminWalletLimitsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/banks"
          element={
            <ProtectedRoute roles={['super_admin']}>
              <AdminBanksPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/app-security"
          element={
            <ProtectedRoute roles={['super_admin']}>
              <AppSecurityPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/expense-tracker-settings"
          element={
            <ProtectedRoute roles={['super_admin']}>
              <ExpenseTrackerSettingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="organization"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/organization')}>
              <OrganizationProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/stores"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/organization/stores')}>
              <StoresPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/staff"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/organization/staff')}>
              <StaffPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/sales"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/organization/sales')}>
              <SubscriptionGate><SalesPage /></SubscriptionGate>
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/sales/history"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/organization/sales/history')}>
              <SubscriptionGate><SalesHistoryPage /></SubscriptionGate>
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/sales/dashboard"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/organization/sales/dashboard')}>
              <SubscriptionGate><SalesDashboardPage /></SubscriptionGate>
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/stock"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/organization/stock')}>
              <SubscriptionGate><StockPage /></SubscriptionGate>
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/inventory"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/organization/inventory')}>
              <SubscriptionGate><InventoryPage /></SubscriptionGate>
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/profile"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/organization/profile')}>
              <CompanyProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/facture-normalisee"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/organization/facture-normalisee')}>
              <FactureNormaliseePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/stats"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/organization/stats')}>
              <SubscriptionGate><SalesStatsPage /></SubscriptionGate>
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/transactions"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/organization/transactions')}>
              <OrganizationTransactionsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/audit"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/organization/audit')}>
              <SubscriptionGate><AuditLogPage /></SubscriptionGate>
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/receive"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/organization/receive')}>
              <OrganizationReceivePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="pos"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/pos')}>
              <SubscriptionGate><PosPage /></SubscriptionGate>
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/restock"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/organization/restock')}>
              <RestockPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/my-sales"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/organization/my-sales')}>
              <MySalesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/reports"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/organization/reports')}>
              <ReportsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/cash"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/organization/cash')}>
              <CaissePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/treasury"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/organization/treasury')}>
              <OrgTreasuryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/supplier"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/organization/supplier')}>
              <SupplierSpacePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/supplier-orders"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/organization/supplier-orders')}>
              <SupplierOrdersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/reports/sellers"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/organization/reports/sellers')}>
              <SellerReportPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/wallet"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/organization/wallet')}>
              <BusinessWalletPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="organization/subscription"
          element={
            <ProtectedRoute roles={rolesFor('/dashboard/organization/subscription')}>
              <SubscriptionPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/treasury"
          element={
            <ProtectedRoute roles={['super_admin']}>
              <AdminTreasuryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/subscriptions"
          element={
            <ProtectedRoute roles={['super_admin']}>
              <AdminSubscriptionsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="admin/organizations"
          element={
            <ProtectedRoute roles={['admin', 'super_admin']}>
              <AdminOrganizationsPage />
            </ProtectedRoute>
          }
        />
      </Route>

      <Route path="*" element={<RootRedirect />} />
    </Routes>
      </Suspense>
    </>
  );
}
