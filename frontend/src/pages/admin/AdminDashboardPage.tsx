import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Award,
  BookOpen,
  CalendarCheck,
  ExternalLink,
  FileText,
  Images,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  Sun,
  X,
} from 'lucide-react';
import { adminApi, authApi } from '../../lib/api';
import { PUBLIC_SITE_URL } from '../../lib/config';
import { useSiteData } from '../../context/SiteDataContext';
import type { AdminUser, BookingRecord, EnquiryRecord } from '../../types';
import { AcademyLogo } from '../../components/AcademyLogo';
import { LotusMark } from '../../components/OrnamentMotifs';
import { AdminLogin } from './AdminLogin';
import { AdminGalleryTab } from './AdminGalleryTab';
import { AdminSliderTab } from './AdminSliderTab';
import { AdminBookingsTab } from './AdminBookingsTab';
import { AdminProgramsTab } from './AdminProgramsTab';
import { AdminSeasonalProgramsTab } from './AdminSeasonalProgramsTab';
import { AdminFounderTab } from './AdminFounderTab';
import { AdminContentTab } from './AdminContentTab';

type AdminTab =
  | 'overview'
  | 'bookings'
  | 'slider'
  | 'gallery'
  | 'programs'
  | 'seasonal'
  | 'founder'
  | 'content';

const TABS: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'bookings', label: 'Bookings & WhatsApp', icon: CalendarCheck },
  { id: 'slider', label: 'Homepage Slider', icon: Images },
  { id: 'gallery', label: 'Gallery & Media', icon: ImageIcon },
  { id: 'programs', label: 'Regular Programs', icon: BookOpen },
  { id: 'seasonal', label: 'Seasonal Programs', icon: Sun },
  { id: 'founder', label: 'Founder & Awards', icon: Award },
  { id: 'content', label: 'Website, Logo & Enquiries', icon: FileText },
];

export function AdminDashboardPage({
  admin: authenticatedAdmin,
  onLogout: handleExternalLogout,
}: {
  admin?: AdminUser;
  onLogout?: () => Promise<void>;
} = {}) {
  const { data: siteData, refresh: refreshSiteData } = useSiteData();
  const [internalAdmin, setInternalAdmin] = useState<AdminUser | null>(authenticatedAdmin || null);
  const [authChecking, setAuthChecking] = useState(!authenticatedAdmin);
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const admin = authenticatedAdmin ?? internalAdmin;

  const [overview, setOverview] = useState<{
    stats: {
      totalBookings: number;
      pendingBookings: number;
      confirmedBookings: number;
      totalMedia: number;
    };
    recentBookings: BookingRecord[];
    recentEnquiries: EnquiryRecord[];
    recentActivity: Array<{
      id: string;
      actor_email: string;
      action: string;
      summary: string;
      created_at: string;
    }>;
    systemStatus: {
      storageProvider: 'local' | 'supabase';
      whatsappConfigured: boolean;
    };
  } | null>(null);
  const [sysHealth, setSysHealth] = useState<Awaited<ReturnType<typeof adminApi.getSystemStatus>> | null>(null);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    try {
      const [res, sysRes] = await Promise.all([
        adminApi.getOverview(),
        adminApi.getSystemStatus().catch(() => null),
      ]);
      setOverview(res);
      if (sysRes) setSysHealth(sysRes);
    } catch {
      // handled gracefully
    }
  }, []);

  const handleCreateBackup = async () => {
    setCreatingBackup(true);
    setBackupNotice(null);
    try {
      const res = await adminApi.createBackup();
      setBackupNotice(`Verified backup created: ${res.backup.filename}`);
      await loadOverview();
    } catch (err) {
      setBackupNotice(err instanceof Error ? err.message : 'Backup failed.');
    } finally {
      setCreatingBackup(false);
    }
  };

  useEffect(() => {
    if (authenticatedAdmin) {
      setInternalAdmin(authenticatedAdmin);
      setAuthChecking(false);
      void loadOverview();
      return;
    }

    authApi
      .me()
      .then((res) => {
        setInternalAdmin(res.admin);
        return loadOverview();
      })
      .catch(() => {
        setInternalAdmin(null);
      })
      .finally(() => setAuthChecking(false));
  }, [authenticatedAdmin, loadOverview]);

  const handleLogout = async () => {
    if (handleExternalLogout) {
      await handleExternalLogout();
      return;
    }
    await authApi.logout().catch(() => undefined);
    setInternalAdmin(null);
  };

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFF8E5]">
        <LotusMark className="h-10 w-10 animate-pulse text-[#00843D]" />
      </div>
    );
  }

  if (!admin) {
    return (
      <AdminLogin
        onSuccess={(loggedInAdmin) => {
          setInternalAdmin(loggedInAdmin);
          void loadOverview();
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FFF8E5] text-[#1E3A2A]">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-40 border-b border-[#FFD34E]/25 bg-[#075B32] text-[#FFF8E5]">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#00843D] lg:hidden"
              aria-label="Toggle admin menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <AcademyLogo variant="admin" subtitle={admin.email} />
          </div>

          <div className="flex items-center gap-2.5">
            <a
              href={PUBLIC_SITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#FFD34E]/50 px-3.5 py-1.5 text-xs font-medium text-[#FFD34E] hover:bg-[#00843D]"
            >
              <span>Public Site</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#00843D] px-3.5 py-1.5 text-xs font-semibold text-[#FFFFFF] hover:bg-red-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>

        {/* Mobile Tab Drawer */}
        {mobileMenuOpen && (
          <nav className="border-t border-[#FFD34E]/25 bg-[#075B32] px-4 py-3 lg:hidden">
            <div className="grid grid-cols-2 gap-2">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex min-h-10 items-center gap-2 rounded-xl px-3 text-xs font-semibold ${
                      activeTab === tab.id
                        ? 'bg-[#FFD34E] text-[#075B32]'
                        : 'text-[#FFF8E5]/90 hover:bg-[#00843D]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        )}
      </header>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-8 sm:px-6 lg:grid-cols-12">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:col-span-3 lg:block">
          <nav className="sticky top-24 space-y-1.5 rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-3 shadow-sm">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex min-h-11 w-full items-center gap-3 rounded-2xl px-4 text-left text-sm font-medium transition-colors ${
                    activeTab === tab.id
                      ? 'bg-[#00843D] text-[#FFFFFF] font-semibold'
                      : 'text-[#1E3A2A] hover:bg-[#FFD34E]/35'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Content Area */}
        <main className="lg:col-span-9">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  { label: 'Total Bookings', value: overview?.stats.totalBookings ?? 0 },
                  { label: 'Pending Bookings', value: overview?.stats.pendingBookings ?? 0 },
                  { label: 'Confirmed Bookings', value: overview?.stats.confirmedBookings ?? 0 },
                  { label: 'Gallery & Media', value: overview?.stats.totalMedia ?? 0 },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-5 shadow-sm"
                  >
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#00843D]">
                      {stat.label}
                    </p>
                    <p className="font-serif-display mt-2 text-4xl font-semibold text-[#075B32]">
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Integration Status */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-5">
                  <h2 className="font-serif-display text-xl font-semibold text-[#075B32]">
                    Media Storage Status
                  </h2>
                  <p className="mt-1.5 text-xs text-[#1E3A2A]/85">
                    Active storage mode:{' '}
                    <strong className="uppercase text-[#00843D]">
                      {overview?.systemStatus.storageProvider || 'local'}
                    </strong>
                    . Images load dynamically from backend storage. Configure Supabase env vars to
                    switch to cloud bucket storage anytime.
                  </p>
                </div>
                <div className="rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-5">
                  <h2 className="font-serif-display text-xl font-semibold text-[#075B32]">
                    WhatsApp Integration
                  </h2>
                  <p className="mt-1.5 text-xs text-[#1E3A2A]/85">
                    Primary contact mode:{' '}
                    <strong className="text-[#00843D]">Click-to-WhatsApp Active</strong> (opens the
                    academy WhatsApp number with a prefilled enquiry message).{' '}
                    {overview?.systemStatus.whatsappConfigured ? (
                      <span className="font-semibold text-[#075B32]">
                        Optional Cloud API automation is also active.
                      </span>
                    ) : (
                      <span>
                        Automated Cloud API messaging is available as an optional advanced add-on in
                        settings.
                      </span>
                    )}
                  </p>
                </div>
              </div>

              {/* Database, Backups & API Performance */}
              {sysHealth && (
                <div className="rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-serif-display text-xl font-semibold text-[#075B32]">
                        System Health, Database &amp; Backups
                      </h2>
                      <p className="text-xs text-[#1E3A2A]/80">
                        DB:{' '}
                        <strong className={sysHealth.storage.dbConnected ? 'text-[#00843D]' : 'text-red-700'}>
                          {sysHealth.storage.dbConnected ? 'Connected' : 'Error'}
                        </strong>{' '}
                        ({Math.round(sysHealth.storage.dbSizeBytes / 1024)} KB) · Uploads:{' '}
                        <strong>{sysHealth.storage.uploadsFileCount}</strong> files (
                        {(sysHealth.storage.uploadsBytes / (1024 * 1024)).toFixed(2)} MB) · Avg API:{' '}
                        <strong>{sysHealth.latency.avgMs} ms</strong> (p95: {sysHealth.latency.p95Ms} ms)
                      </p>
                      {sysHealth.storage.latestBackup && (
                        <p className="mt-1 text-[11px] text-[#00843D]">
                          Latest verified backup: <span className="font-mono">{sysHealth.storage.latestBackup.filename}</span> (
                          {sysHealth.storage.backupsCount} stored)
                        </p>
                      )}
                      {backupNotice && (
                        <p className="mt-1 text-xs font-medium text-[#075B32]">{backupNotice}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={creatingBackup}
                      onClick={() => void handleCreateBackup()}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#00843D] px-4 py-1.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#075B32] disabled:opacity-60"
                    >
                      <span>{creatingBackup ? 'Backing up...' : 'Create Backup Now'}</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div className="rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-serif-display text-xl font-semibold text-[#075B32]">
                      Recent Bookings
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('bookings')}
                      className="text-xs font-semibold text-[#00843D] underline"
                    >
                      Manage all
                    </button>
                  </div>
                  <div className="mt-3 space-y-2.5">
                    {(overview?.recentBookings || []).length === 0 ? (
                      <p className="text-xs text-[#1E3A2A]/75">No bookings submitted yet.</p>
                    ) : (
                      overview?.recentBookings.map((b) => (
                        <div
                          key={b.id}
                          className="flex items-center justify-between rounded-2xl bg-[#FFF8E5] px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-[#075B32]">{b.full_name}</p>
                            <p className="text-[#1E3A2A]/80">
                              {b.program_name} · {b.preferred_date}
                            </p>
                          </div>
                          <span className="rounded-full bg-[#FFD34E] px-2.5 py-0.5 font-semibold text-[#075B32]">
                            {b.status}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-3xl border border-[#FFD34E] bg-[#FFFFFF] p-5">
                  <div className="flex items-center gap-2">
                    <Activity className="h-4 w-4 text-[#00843D]" />
                    <h2 className="font-serif-display text-xl font-semibold text-[#075B32]">
                      Recent Activity
                    </h2>
                  </div>
                  <div className="mt-3 space-y-2">
                    {(overview?.recentActivity || []).slice(0, 6).map((act) => (
                      <div
                        key={act.id}
                        className="rounded-2xl bg-[#FFF8E5] px-3.5 py-2 text-xs text-[#1E3A2A]"
                      >
                        <p className="font-medium text-[#075B32]">{act.summary}</p>
                        <p className="text-[11px] text-[#00843D]">
                          {act.actor_email} · {act.created_at}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'bookings' && (
            <AdminBookingsTab programs={siteData?.programs || []} />
          )}

          {activeTab === 'slider' && (
            <AdminSliderTab
              onContentChanged={async () => {
                await refreshSiteData();
                await loadOverview();
              }}
            />
          )}

          {activeTab === 'gallery' && (
            <AdminGalleryTab
              onContentChanged={async () => {
                await refreshSiteData();
                await loadOverview();
              }}
            />
          )}

          {activeTab === 'programs' && (
            <AdminProgramsTab
              onContentChanged={async () => {
                await refreshSiteData();
                await loadOverview();
              }}
            />
          )}

          {activeTab === 'seasonal' && (
            <AdminSeasonalProgramsTab
              onContentChanged={async () => {
                await refreshSiteData();
                await loadOverview();
              }}
            />
          )}

          {activeTab === 'founder' && (
            <AdminFounderTab
              onContentChanged={async () => {
                await refreshSiteData();
                await loadOverview();
              }}
            />
          )}

          {activeTab === 'content' && (
            <AdminContentTab
              whatsappCloudConfigured={Boolean(overview?.systemStatus.whatsappConfigured)}
              onContentChanged={async () => {
                await refreshSiteData();
                await loadOverview();
              }}
            />
          )}
        </main>
      </div>
    </div>
  );
}
