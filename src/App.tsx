import React, { useCallback, useEffect, useState } from 'react';
import {
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  Plus,
  Blocks,
  RefreshCw,
  BookOpen,
  Zap,
  Server,
  Activity,
  Camera,
  LayoutDashboard,
  Menu,
  X,
  Monitor,
  Store,
  ChevronDown,
  ChevronRight,
  Building2,
} from 'lucide-react';
import { Customer, DocumentRecord, Expense, NavSection, Order, Product, Purchase, Supplier, SystemPerfInfo, User } from './lib/types';
import { dbCall, getSystemPerfInfo } from './lib/api';
import { connectServerWs, getServerConfig, ServerConnStatus, subscribeServerStatus } from './lib/serverClient';
import { Lang, TRANSLATIONS } from './i18n/translations';
import { LoginScreen } from './components/LoginScreen';
import { AdminLockModal } from './components/AdminLockModal';
import { CommandPalette } from './components/CommandPalette';
import { StoreLogo } from './components/StoreLogo';
import { DashboardPage } from './pages/DashboardPage';
import { SalesPage } from './pages/SalesPage';
import { InventoryPage } from './pages/InventoryPage';
import { CustomersPage } from './pages/CustomersPage';
import { SuppliersPage } from './pages/SuppliersPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { SettingsPage } from './pages/SettingsPage';
import { LoyaltyProPage } from './pages/LoyaltyProPage';
import { StocktakeProPanel } from './pages/StocktakeProPanel';
import { ImportExportWizard } from './pages/ImportExportWizard';
import { FunnelsPage } from './pages/FunnelsPage';
import { NetworkAdminPage } from './pages/NetworkAdminPage';
import { FirstRunWizard } from './components/FirstRunWizard';
import { CameraBarcodeModal } from './components/CameraBarcodeModal';
import ukDict from './i18n/uk.json';
import enDict from './i18n/en.json';
import {
  AddOrderIcon,
  AnalyticsIcon,
  BuyersIcon,
  CategoriesIcon,
  FunnelIcon,
  ImportExportIcon,
  LoyaltyIcon,
  OrderListsIcon,
  OrdersIcon,
  PaymentLogIcon,
  PereoblikIcon,
  ProductsGridIcon,
  SettingsGearIcon,
  StockLevelsIcon,
  StockMovementIcon,
} from './components/Icons';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [needsSetup, setNeedsSetup] = useState<boolean | null>(null);
  const [section, setSection] = useState<NavSection>('sales');
  const [activeTab, setActiveTab] = useState<string>('orders');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [storesTreeOpen, setStoresTreeOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [cameraScanOpen, setCameraScanOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [newSaleOpen, setNewSaleOpen] = useState(false);
  const [newPurchaseOpen, setNewPurchaseOpen] = useState(false);
  const [hasAppUpdate, setHasAppUpdate] = useState(false);
  const [serverConn, setServerConn] = useState<{ status: ServerConnStatus; queueCount: number }>({ status: 'local', queueCount: 0 });
  const [serverModeEnabled, setServerModeEnabled] = useState(() => getServerConfig().mode === 'server');

  const [settings, setSettings] = useState<Record<string, string>>({
    store_name: 'Магазин Pro',
    currency: '₴',
    monthly_plan: '150000',
    lang: 'uk',
    perf_mode: 'auto',
    guest_enabled: '1',
    blind_stocktake_staff: '1',
    sound_enabled: '1',
    store_logo_mode: 'generated',
    store_logo_initials: 'MP',
    store_logo_color: '#2563EB',
  });
  const [perfInfo, setPerfInfo] = useState<SystemPerfInfo | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);

  const [lockState, setLockState] = useState<{ open: boolean; label: string; action: (() => void) | null }>({ open: false, label: '', action: null });

  const lang: Lang = settings.lang === 'en' ? 'en' : 'uk';
  const t = TRANSLATIONS[lang];
  const d = lang === 'en' ? enDict : ukDict;
  const isAdmin = user?.role === 'admin';
  const currency = settings.currency || '₴';
  const storeName = settings.store_name || d.appName;

  const browserWeak = (typeof navigator !== 'undefined') && (
    (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
    ((navigator as any).deviceMemory && (navigator as any).deviceMemory <= 8)
  );
  const perfModeActive = settings.perf_mode === 'performance' || (settings.perf_mode !== 'full' && Boolean(perfInfo?.isWeak || browserWeak));

  useEffect(() => {
    document.body.classList.toggle('perf-mode', perfModeActive);
    document.body.classList.toggle('low-perf-mode', perfModeActive);
  }, [perfModeActive]);
  useEffect(() => {
    getSystemPerfInfo().then(setPerfInfo);
    dbCall('settings:getAll').then((s) => { if (s && Object.keys(s).length) setSettings(prev => ({ ...prev, ...s })); });
    dbCall('users:listPublic').then((list: User[]) => {
      setNeedsSetup(!list || list.length === 0);
    });
  }, []);

  const refreshData = useCallback(async (u?: User | null) => {
    const activeUser = u ?? user;
    if (!activeUser) return;
    const role = activeUser.role;
    const [prods, ords, custs, sups, purs, exps, docs] = await Promise.all([
      dbCall('products:list', { role }),
      dbCall('orders:list', { role }),
      dbCall('customers:list'),
      dbCall('suppliers:list'),
      dbCall('purchases:list'),
      role === 'admin' ? dbCall('expenses:list', { role }) : Promise.resolve([]),
      dbCall('documents:list'),
    ]);
    setProducts(prods || []); setOrders(ords || []); setCustomers(custs || []); setSuppliers(sups || []);
    setPurchases(purs || []); setExpenses(exps || []); setDocuments(docs || []);
  }, [user]);

  useEffect(() => {
    if (user) {
      refreshData(user);
      connectServerWs({ name: user.name, role: user.role });
    }
  }, [user, refreshData]);

  useEffect(() => {
    return subscribeServerStatus((st) => {
      setServerConn({ status: st.status, queueCount: st.queueCount });
      setServerModeEnabled(getServerConfig().mode === 'server');
      if (st.lastEvent?.type === 'data_changed' || st.lastEvent?.type === 'queue_flushed') {
        refreshData();
      }
    });
  }, [refreshData]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setCmdOpen(o => !o); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const navigate = (s: NavSection, tab?: string) => {
    setSection(s);
    const defaults: Record<NavSection, string> = {
      dashboard: 'overview',
      sales: 'orders',
      inventory: 'catalog',
      customers: 'all',
      suppliers: 'list',
      analytics: 'pnl',
      documents: 'templates',
      modules: 'stocktake',
      network: 'overview',
      settings: 'branding',
    };
    setActiveTab(tab || defaults[s]);
  };

  const handleSaveSettings = async (vals: Record<string, string>) => {
    setSettings(prev => ({ ...prev, ...vals }));
    await dbCall('settings:setMany', { values: vals, __user: user });
  };

  const requireAdmin = (label: string, action: () => void) => setLockState({ open: true, label, action });

  if (needsSetup === true) {
    return (
      <FirstRunWizard
        initialLang={lang}
        onLangChange={(l) => setSettings(prev => ({ ...prev, lang: l }))}
        onComplete={(createdUser, patch) => {
          setSettings(prev => ({ ...prev, ...patch }));
          setNeedsSetup(false);
          setUser(createdUser);
          navigate('sales', 'orders');
        }}
      />
    );
  }

  if (!user) {
    return (
      <LoginScreen
        lang={lang}
        guestEnabled={settings.guest_enabled !== '0'}
        onLangChange={(l) => handleSaveSettings({ lang: l })}
        onLogin={(u) => { setUser(u); navigate(u.role === 'guest' ? 'inventory' : 'sales', u.role === 'guest' ? 'catalog' : 'orders'); }}
      />
    );
  }

  // ZONE 1: Left narrow Icon Rail with UNIQUE vector SVG icons
  const railItems: Array<{ id: NavSection; icon: React.ReactNode; label: string }> = [
    { id: 'sales', icon: <OrdersIcon />, label: d.nav.sales },
    { id: 'inventory', icon: <ProductsGridIcon />, label: d.nav.inventory },
    { id: 'analytics', icon: <AnalyticsIcon />, label: d.nav.analytics },
    { id: 'suppliers', icon: <StockMovementIcon />, label: d.nav.suppliers },
    { id: 'documents', icon: <OrderListsIcon />, label: d.nav.documents },
    { id: 'modules', icon: <Blocks className="w-[18px] h-[18px]" />, label: d.nav.modules },
    ...(isAdmin && serverModeEnabled ? [{ id: 'network' as NavSection, icon: <Activity className="w-[18px] h-[18px]" />, label: d.nav.network }] : []),
    { id: 'settings', icon: <SettingsGearIcon />, label: d.nav.settings },
  ];

  const renderContextualSidebar = () => {
    const itemBtn = (label: string, active: boolean, onClick: () => void, icon: React.ReactNode, badge?: number) => (
      <button
        key={label}
        onClick={onClick}
        className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center justify-between transition-colors ${active ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}
      >
        <span className="flex items-center gap-2.5 truncate">
          <span className={active ? 'text-blue-600' : 'text-slate-400'}>{icon}</span>
          <span>{label}</span>
        </span>
        {badge !== undefined && <span className={`text-[11px] font-semibold ${active ? 'text-blue-600' : 'text-slate-400'}`}>{badge}</span>}
      </button>
    );

    switch (section) {
      case 'sales':
        return (
          <>
            {user.role !== 'guest' && (
              <button onClick={() => { setActiveTab('orders'); setNewSaleOpen(true); }} className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 flex items-center justify-center gap-1.5 mb-3 shadow-sm">
                <AddOrderIcon className="w-4 h-4 text-indigo-600" /> {d.salesMenu.newOrder}
              </button>
            )}
            <div className="space-y-0.5 mb-4">
              {itemBtn(d.salesMenu.orders, activeTab === 'orders', () => setActiveTab('orders'), <OrdersIcon className="w-4 h-4" />, orders.length)}
              {settings.use_funnels !== '0' && itemBtn(d.salesMenu.funnels, activeTab === 'funnels', () => setActiveTab('funnels'), <FunnelIcon className="w-4 h-4" />)}
              {itemBtn(d.salesMenu.lists, activeTab === 'lists', () => setActiveTab('orders'), <OrderListsIcon className="w-4 h-4" />)}
              {itemBtn(d.salesMenu.buyers, activeTab === 'buyers', () => setActiveTab('buyers'), <BuyersIcon className="w-4 h-4" />, customers.length)}
            </div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-2 mb-1 flex items-center gap-2">
              <span>{d.salesMenu.financeGroup}</span><span className="flex-1 h-px bg-[#E5E7EB]" />
            </div>
            {itemBtn(d.salesMenu.paymentLog, activeTab === 'payments', () => setActiveTab('payments'), <PaymentLogIcon className="w-4 h-4" />)}
          </>
        );
      case 'inventory':
        return (
          <div className="space-y-0.5">
            {itemBtn(d.catalogMenu.products, activeTab === 'catalog', () => setActiveTab('catalog'), <ProductsGridIcon className="w-4 h-4" />, products.length)}
            {itemBtn(d.catalogMenu.stock, activeTab === 'low', () => setActiveTab('low'), <StockLevelsIcon className="w-4 h-4" />)}
            {itemBtn(d.catalogMenu.movements, activeTab === 'out', () => setActiveTab('out'), <StockMovementIcon className="w-4 h-4" />)}
            {itemBtn(d.catalogMenu.categories, activeTab === 'categories', () => setActiveTab('categories'), <CategoriesIcon className="w-4 h-4" />)}
            <div className="pt-3 mt-3 border-t border-[#E5E7EB]">
              {itemBtn(d.catalogMenu.stocktake, false, () => navigate('modules', 'stocktake'), <PereoblikIcon className="w-4 h-4" />)}
            </div>
          </div>
        );
      case 'analytics':
        return (
          <div className="space-y-0.5">
            {itemBtn(d.analyticsMenu.funnels, activeTab === 'funnels', () => setActiveTab('pnl'), <FunnelIcon className="w-4 h-4" />)}
            {itemBtn(d.analyticsMenu.orders, activeTab === 'pnl', () => setActiveTab('pnl'), <OrdersIcon className="w-4 h-4" />)}
            {itemBtn(d.analyticsMenu.products, activeTab === 'products', () => setActiveTab('pnl'), <ProductsGridIcon className="w-4 h-4" />)}
            {itemBtn(d.analyticsMenu.finance, activeTab === 'expenses', () => setActiveTab('expenses'), <PaymentLogIcon className="w-4 h-4" />)}
          </div>
        );
      case 'suppliers':
        return (
          <>
            {isAdmin && (
              <button onClick={() => setNewPurchaseOpen(true)} className="w-full h-9 rounded-lg border border-[#E5E7EB] bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 flex items-center justify-center gap-1.5 mb-3 shadow-sm">
                <Plus className="w-3.5 h-3.5 text-blue-600" /> Нова закупівля
              </button>
            )}
            <div className="space-y-0.5">
              {itemBtn('Список постачальників', activeTab === 'list', () => setActiveTab('list'), <BuyersIcon className="w-4 h-4" />, suppliers.length)}
              {itemBtn('Прибуткові накладні', activeTab === 'purchases', () => setActiveTab('purchases'), <OrderListsIcon className="w-4 h-4" />, purchases.length)}
            </div>
          </>
        );
      case 'modules':
        return (
          <div className="space-y-0.5">
            {itemBtn('Переоблік Pro', activeTab === 'stocktake', () => setActiveTab('stocktake'), <PereoblikIcon className="w-4 h-4" />)}
            {itemBtn('Лояльність Pro', activeTab === 'loyalty', () => setActiveTab('loyalty'), <LoyaltyIcon className="w-4 h-4 text-purple-600" />)}
            {itemBtn('Імпорт / Експорт', activeTab === 'import', () => setActiveTab('import'), <ImportExportIcon className="w-4 h-4 text-blue-500" />)}
          </div>
        );
      case 'settings':
        return (
          <>
            <div className="space-y-0.5 mb-4">
              {itemBtn(d.settingsMenu.general, activeTab === 'branding', () => setActiveTab('branding'), <SettingsGearIcon className="w-4 h-4" />)}
              {itemBtn(d.settingsMenu.sources, activeTab === 'sources', () => setActiveTab('sources'), <FunnelIcon className="w-4 h-4" />)}
              {itemBtn(d.settingsMenu.funnels, activeTab === 'funnels', () => setActiveTab('funnels'), <FunnelIcon className="w-4 h-4" />)}
              {itemBtn(d.settingsMenu.orders, activeTab === 'orders_cfg', () => setActiveTab('orders_cfg'), <OrdersIcon className="w-4 h-4" />)}
              {itemBtn(d.settingsMenu.products, activeTab === 'products_cfg', () => setActiveTab('products_cfg'), <ProductsGridIcon className="w-4 h-4" />)}
              {itemBtn(d.settingsMenu.delivery, activeTab === 'delivery', () => setActiveTab('delivery'), <StockMovementIcon className="w-4 h-4" />)}
              {itemBtn(d.settingsMenu.finance, activeTab === 'finance', () => setActiveTab('finance'), <PaymentLogIcon className="w-4 h-4" />)}
              {itemBtn(d.settingsMenu.printing, activeTab === 'printing', () => setActiveTab('printing'), <OrderListsIcon className="w-4 h-4" />)}
              {itemBtn(d.settingsMenu.advanced, activeTab === 'advanced', () => setActiveTab('advanced'), <ImportExportIcon className="w-4 h-4" />)}
              {itemBtn(d.settingsMenu.backups, activeTab === 'backups', () => setActiveTab('backups'), <ImportExportIcon className="w-4 h-4" />)}
            </div>
            {isAdmin && (
              <>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-2 mb-1 flex items-center gap-2">
                  <span>{d.settingsMenu.accessGroup}</span><span className="flex-1 h-px bg-[#E5E7EB]" />
                </div>
                <div className="space-y-0.5 mb-4">
                  {itemBtn(d.settingsMenu.users, activeTab === 'users', () => setActiveTab('users'), <BuyersIcon className="w-4 h-4" />)}
                  {itemBtn(d.settingsMenu.audit, activeTab === 'audit', () => setActiveTab('audit'), <OrderListsIcon className="w-4 h-4" />)}
                </div>
              </>
            )}
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-2 mb-1 flex items-center gap-2">
              <span>{d.settingsMenu.systemGroup}</span><span className="flex-1 h-px bg-[#E5E7EB]" />
            </div>
            <div className="space-y-0.5">
              {itemBtn(d.settingsMenu.network, activeTab === 'network', () => setActiveTab('network'), <Server className="w-4 h-4" />)}
              {itemBtn(d.settingsMenu.performance, activeTab === 'theme', () => setActiveTab('theme'), <Zap className="w-4 h-4" />)}
              <button
                onClick={() => setActiveTab('updates')}
                className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center justify-between transition-colors ${activeTab === 'updates' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <span className={activeTab === 'updates' ? 'text-blue-600' : 'text-slate-400'}><RefreshCw className="w-4 h-4" /></span>
                  <span>{d.settingsMenu.updates}</span>
                </span>
                {hasAppUpdate && <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" title="Доступне оновлення" />}
              </button>
              {itemBtn(d.settingsMenu.guide, activeTab === 'guide', () => setActiveTab('guide'), <BookOpen className="w-4 h-4" />)}
            </div>
          </>
        );
      case 'network': {
        let whList: Array<{ id: string; name: string }> = [
          { id: 'main', name: lang === 'en' ? 'Main Warehouse' : 'Основний склад' },
          { id: 'shop', name: lang === 'en' ? 'Store #1' : 'Магазин' },
        ];
        try {
          const parsed = JSON.parse(settings.warehouses_json || '[]');
          if (Array.isArray(parsed) && parsed.length > 0) whList = parsed;
        } catch {}
        const nm = d.adminMonitor.sidebar;
        return (
          <div className="space-y-1">
            {itemBtn(nm.overview, activeTab === 'overview' || activeTab === 'live', () => setActiveTab('overview'), <Activity className="w-4 h-4" />)}
            {itemBtn(nm.sessions, activeTab === 'sessions', () => setActiveTab('sessions'), <Monitor className="w-4 h-4" />)}

            <div className="pt-3 mt-2 border-t border-[#E5E7EB]">
              <button
                type="button"
                onClick={() => setStoresTreeOpen(v => !v)}
                className="w-full px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-700 flex items-center justify-between"
              >
                <span>{nm.storesGroup}</span>
                {storesTreeOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              </button>

              {storesTreeOpen && (
                <div className="mt-1 space-y-0.5">
                  {itemBtn(nm.allStores, activeTab === 'all_stores', () => setActiveTab('all_stores'), <Building2 className="w-4 h-4" />, whList.length)}
                  <div className="pl-2.5 ml-2 border-l border-slate-200 space-y-0.5 mt-1">
                    {whList.map(w => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => setActiveTab(`store:${w.id}`)}
                        className={`w-full px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors ${
                          activeTab === `store:${w.id}` ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                        }`}
                      >
                        <Store className={`w-3.5 h-3.5 shrink-0 ${activeTab === `store:${w.id}` ? 'text-indigo-600' : 'text-slate-400'}`} />
                        <span className="truncate">{w.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      }
      default:
        return (
          <div className="space-y-0.5">
            {itemBtn(d.adminMonitor.sidebar.overview, true, () => {}, <AnalyticsIcon className="w-4 h-4" />)}
          </div>
        );
    }
  };

  const sectionTitle = railItems.find(r => r.id === section)?.label || 'Воронки';

  return (
    <div className="h-screen w-screen flex bg-[#F9FAFB] overflow-hidden text-slate-900">
      {/* ZONE 1: Desktop Icon Rail (hidden on mobile < 768px) */}
      <aside className="hidden md:flex w-[60px] shrink-0 bg-[#F3F4F6] border-r border-[#E5E7EB] flex-col items-center py-3 justify-between">
        <div className="flex flex-col items-center gap-1.5">
          <button onClick={() => navigate('dashboard')} title={storeName} className="mb-2">
            <StoreLogo mode={settings.store_logo_mode} initials={settings.store_logo_initials} color={settings.store_logo_color} dataUrl={settings.store_logo_data} size={36} />
          </button>
          {railItems.map(item => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                onClick={() => navigate(item.id)}
                title={item.label}
                className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${active ? 'bg-white text-blue-600 border border-[#E5E7EB] shadow-sm' : 'text-slate-500 hover:bg-white/70 hover:text-slate-800'}`}
              >
                {item.icon}
              </button>
            );
          })}
        </div>
        <div className="flex flex-col items-center gap-2">
          <div className="w-8 h-8 rounded-full text-white text-xs font-bold flex items-center justify-center" style={{ backgroundColor: user.avatar_color }}>{user.name.charAt(0).toUpperCase()}</div>
          <button onClick={() => setUser(null)} title={t.auth.switchUser} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-white hover:text-red-600"><LogOut className="w-4 h-4" /></button>
        </div>
      </aside>

      {/* ZONE 2: Contextual Sidebar (desktop lg+) */}
      {sidebarOpen && (
        <aside className="hidden lg:flex w-[238px] shrink-0 bg-white border-r border-[#E5E7EB] flex-col p-3.5 overflow-y-auto">
          <div className="flex items-center justify-between mb-3 px-1">
            <span className="text-[15px] font-semibold text-slate-900 truncate">{sectionTitle}</span>
            <button onClick={() => setSidebarOpen(false)} className="p-1 rounded hover:bg-slate-100 text-slate-400"><PanelLeftClose className="w-3.5 h-3.5" /></button>
          </div>
          {renderContextualSidebar()}
          <div className="mt-auto pt-3 border-t border-[#E5E7EB] space-y-2 px-1">
            {serverConn.status === 'online' ? (
              <div className="flex items-center gap-1.5 text-[10px] text-emerald-600 font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span>{d.network.statusOnline}</span>
              </div>
            ) : serverConn.status === 'offline' ? (
              <div className="flex items-center gap-1.5 text-[10px] text-amber-600 font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                <span>{d.network.statusOfflineQueue} ({serverConn.queueCount})</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-[10px] text-emerald-600 font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span>{d.dbSaved}</span>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-800 truncate">{user.name}</div>
                <div className="text-[10px] text-slate-500">{d.roles[user.role]}</div>
              </div>
              <button onClick={() => handleSaveSettings({ lang: lang === 'uk' ? 'en' : 'uk' })} className="px-2 py-0.5 rounded border border-[#E5E7EB] text-[10px] font-semibold text-slate-600 hover:bg-slate-50">{lang.toUpperCase()}</button>
            </div>
          </div>
        </aside>
      )}

      {/* ZONE 3: Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="min-h-[52px] shrink-0 bg-white border-b border-[#E5E7EB] pl-3 sm:pl-5 pr-3 md:pr-[148px] flex items-center justify-between gap-2 sm:gap-4 app-drag select-none safe-top">
          <div className="flex items-center gap-2 text-xs text-slate-500 app-no-drag min-w-0">
            <button onClick={() => setMobileDrawerOpen(true)} className="lg:hidden w-10 h-10 rounded-lg hover:bg-slate-100 text-slate-600 flex items-center justify-center shrink-0" aria-label="Menu">
              <Menu className="w-5 h-5" />
            </button>
            {!sidebarOpen && <button onClick={() => setSidebarOpen(true)} className="hidden lg:flex p-1.5 rounded hover:bg-slate-100 text-slate-500"><PanelLeftOpen className="w-4 h-4" /></button>}
            <span className="font-medium text-slate-700 truncate hidden sm:inline">{storeName}</span>
            <span className="hidden sm:inline">/</span>
            <span className="text-slate-900 font-semibold truncate">{sectionTitle}</span>
            {serverConn.status === 'offline' && (
              <span className="md:hidden px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold shrink-0">
                {d.network.statusOfflineQueue} ({serverConn.queueCount})
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 app-no-drag shrink-0">
            <button
              type="button"
              onClick={() => setCameraScanOpen(true)}
              title={lang === 'en' ? 'Scan barcode with camera' : 'Сканувати штрихкод камерою'}
              className="w-10 h-9 sm:w-9 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] hover:bg-indigo-50 text-slate-600 hover:text-indigo-600 flex items-center justify-center"
            >
              <Camera className="w-4 h-4" />
            </button>
            <button onClick={() => setCmdOpen(true)} className="h-9 px-2.5 sm:px-3 rounded-lg bg-[#F9FAFB] border border-[#E5E7EB] text-xs text-slate-400 flex items-center gap-2 hover:border-slate-300 max-w-[160px] sm:max-w-xs">
              <Search className="w-3.5 h-3.5 shrink-0" /><span className="truncate hidden sm:inline">{t.searchPlaceholder}</span>
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-6 pb-24 md:pb-6">
          {section === 'dashboard' && (
            <DashboardPage lang={lang} user={user} currency={currency} monthlyPlan={Number(settings.monthly_plan || 150000)} orders={orders} products={products} expenses={expenses} onNavigate={navigate} onNewSale={() => { navigate('sales', 'orders'); setNewSaleOpen(true); }} />
          )}
          {section === 'sales' && activeTab === 'funnels' && (
            <FunnelsPage user={user} currency={currency} settings={settings} customers={customers} products={products} onSaveSettings={handleSaveSettings} onCreateOrderFromLead={() => { setActiveTab('orders'); setNewSaleOpen(true); }} />
          )}
          {section === 'sales' && activeTab === 'buyers' && (
            <CustomersPage lang={lang} user={user} currency={currency} customers={customers} orders={orders} onRefresh={() => refreshData()} />
          )}
          {section === 'sales' && activeTab !== 'buyers' && activeTab !== 'funnels' && (
            <SalesPage lang={lang} user={user} currency={currency} settings={settings} activeTab={activeTab} orders={orders} products={products} customers={customers} newSaleOpen={newSaleOpen} onOpenNewSale={() => { setActiveTab('orders'); setNewSaleOpen(true); }} onCloseNewSale={() => setNewSaleOpen(false)} onSaveSettings={handleSaveSettings} onRefresh={() => refreshData()} />
          )}
          {section === 'inventory' && (
            <InventoryPage lang={lang} user={user} currency={currency} storeName={storeName} activeTab={activeTab} products={products} soundEnabled={settings.sound_enabled !== '0'} blindForStaff={settings.blind_stocktake_staff !== '0'} onRefresh={() => refreshData()} requireAdmin={requireAdmin} />
          )}
          {section === 'suppliers' && (
            <SuppliersPage lang={lang} user={user} currency={currency} activeTab={activeTab} suppliers={suppliers} purchases={purchases} products={products} newPurchaseOpen={newPurchaseOpen} onOpenNewPurchase={() => setNewPurchaseOpen(true)} onCloseNewPurchase={() => setNewPurchaseOpen(false)} onRefresh={() => refreshData()} />
          )}
          {section === 'analytics' && (
            <AnalyticsPage lang={lang} user={user} currency={currency} activeTab={activeTab} orders={orders} products={products} expenses={expenses} onRefresh={() => refreshData()} />
          )}
          {section === 'documents' && (
            <DocumentsPage lang={lang} user={user} currency={currency} storeName={storeName} documents={documents} orders={orders} products={products} onRefresh={() => refreshData()} />
          )}
          {section === 'modules' && activeTab === 'stocktake' && (
            <StocktakeProPanel lang={lang} user={user} storeName={storeName} soundEnabled={settings.sound_enabled !== '0'} blindForStaff={settings.blind_stocktake_staff !== '0'} onApproved={() => refreshData()} requireAdmin={requireAdmin} />
          )}
          {section === 'modules' && activeTab === 'loyalty' && (
            <LoyaltyProPage lang={lang} user={user} currency={currency} customers={customers} settings={settings} onSaveSettings={handleSaveSettings} onRefresh={() => refreshData()} />
          )}
          {section === 'modules' && activeTab === 'import' && (
            <ImportExportWizard lang={lang} user={user} orders={orders} customers={customers} products={products} onImported={() => refreshData()} />
          )}
          {section === 'network' && isAdmin && (
            <NetworkAdminPage
              lang={lang}
              user={user}
              currency={currency}
              activeSection={activeTab}
              settings={settings}
              onSelectSection={(tb) => setActiveTab(tb)}
              onSaveSettings={handleSaveSettings}
              onRefreshGlobal={() => refreshData()}
            />
          )}
          {section === 'settings' && (
            <SettingsPage
              lang={lang}
              user={user}
              activeTab={activeTab}
              settings={settings}
              orders={orders}
              perfInfo={perfInfo}
              perfModeActive={perfModeActive}
              onSaveSettings={handleSaveSettings}
              onNavigateTab={(tb) => setActiveTab(tb)}
              onOpenLoyalty={() => navigate('modules', 'loyalty')}
              onUpdateBadgeChange={setHasAppUpdate}
              onServerStateChange={() => { setServerModeEnabled(getServerConfig().mode === 'server'); refreshData(); }}
              requireAdmin={requireAdmin}
            />
          )}
        </main>
      </div>

      {/* Mobile Floating Quick-Sale Button (2-tap sale!) */}
      {user.role !== 'guest' && (
        <button
          type="button"
          onClick={() => { navigate('sales', 'orders'); setNewSaleOpen(true); }}
          aria-label={d.salesMenu.newOrder}
          className="md:hidden fixed right-4 bottom-20 z-30 w-14 h-14 rounded-2xl bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white shadow-xl flex items-center justify-center"
        >
          <Plus className="w-6 h-6" />
        </button>
      )}

      {/* Mobile Bottom Navigation Bar (< 768px, Android Safe Area ready, ≥44px targets) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E5E7EB] safe-bottom">
        <div className="grid grid-cols-5 h-16 px-1">
          {[
            { id: 'dash', label: d.mobileNav.dashboard, icon: <LayoutDashboard className="w-5 h-5" />, active: section === 'dashboard', onClick: () => navigate('dashboard') },
            { id: 'orders', label: d.mobileNav.orders, icon: <OrdersIcon className="w-5 h-5" />, active: section === 'sales' && activeTab !== 'funnels', onClick: () => navigate('sales', 'orders') },
            { id: 'stock', label: d.mobileNav.stock, icon: <ProductsGridIcon className="w-5 h-5" />, active: section === 'inventory', onClick: () => navigate('inventory', 'catalog') },
            { id: 'funnels', label: d.mobileNav.funnels, icon: <FunnelIcon className="w-5 h-5" />, active: section === 'sales' && activeTab === 'funnels', onClick: () => navigate('sales', 'funnels') },
            { id: 'menu', label: d.mobileNav.menu, icon: <Menu className="w-5 h-5" />, active: mobileDrawerOpen, onClick: () => setMobileDrawerOpen(true) },
          ].map(item => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${item.active ? 'text-indigo-600' : 'text-slate-500'}`}
            >
              {item.icon}
              <span className="truncate max-w-full px-0.5">{item.label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Mobile / Tablet Slide-Over Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[280px] max-w-[85vw] bg-white h-full shadow-2xl border-r border-[#E5E7EB] flex flex-col p-4 overflow-y-auto safe-top safe-bottom">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#E5E7EB]">
              <div className="flex items-center gap-2.5">
                <StoreLogo mode={settings.store_logo_mode} initials={settings.store_logo_initials} color={settings.store_logo_color} dataUrl={settings.store_logo_data} size={34} />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate">{storeName}</div>
                  <div className="text-[11px] text-slate-500 truncate">{user.name} · {d.roles[user.role]}</div>
                </div>
              </div>
              <button type="button" onClick={() => setMobileDrawerOpen(false)} className="w-9 h-9 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1 flex-1">
              {railItems.map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => { navigate(item.id); setMobileDrawerOpen(false); }}
                  className={`w-full min-h-[44px] px-3 rounded-xl text-xs font-semibold flex items-center gap-3 ${section === item.id ? 'bg-indigo-50 text-indigo-700' : 'text-slate-700 hover:bg-slate-50'}`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
              <div className="pt-2 mt-2 border-t border-[#E5E7EB] space-y-1">
                <button type="button" onClick={() => { navigate('modules', 'stocktake'); setMobileDrawerOpen(false); }} className="w-full min-h-[44px] px-3 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-3">
                  <PereoblikIcon className="w-4 h-4" /> Переоблік Pro
                </button>
                <button type="button" onClick={() => { navigate('modules', 'loyalty'); setMobileDrawerOpen(false); }} className="w-full min-h-[44px] px-3 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-3">
                  <LoyaltyIcon className="w-4 h-4 text-purple-600" /> Лояльність Pro
                </button>
                <button type="button" onClick={() => { navigate('settings', 'network'); setMobileDrawerOpen(false); }} className="w-full min-h-[44px] px-3 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-3">
                  <Server className="w-4 h-4 text-indigo-600" /> {d.settingsMenu.network}
                </button>
              </div>
            </div>

            <div className="pt-3 mt-3 border-t border-[#E5E7EB] flex items-center justify-between gap-2">
              <button type="button" onClick={() => handleSaveSettings({ lang: lang === 'uk' ? 'en' : 'uk' })} className="h-10 px-3 rounded-lg border border-[#E5E7EB] text-xs font-bold text-slate-700">
                {lang === 'uk' ? 'UK → EN' : 'EN → UK'}
              </button>
              <button type="button" onClick={() => { setMobileDrawerOpen(false); setUser(null); }} className="h-10 px-3 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold flex items-center gap-1.5">
                <LogOut className="w-4 h-4" /> {t.auth.switchUser}
              </button>
            </div>
          </div>
          <div className="flex-1 bg-slate-900/40" onClick={() => setMobileDrawerOpen(false)} />
        </div>
      )}

      <CameraBarcodeModal
        open={cameraScanOpen}
        lang={lang}
        onClose={() => setCameraScanOpen(false)}
        onDetected={(code) => {
          const found = products.find(p => p.barcode === code || p.sku === code);
          if (found) {
            navigate('inventory', 'catalog');
          } else {
            navigate('sales', 'orders');
            setNewSaleOpen(true);
          }
        }}
      />

      <CommandPalette open={cmdOpen} lang={lang} currency={currency} products={products} orders={orders} customers={customers} onClose={() => setCmdOpen(false)} onNavigate={navigate} />
      <AdminLockModal open={lockState.open} lang={lang} actionLabel={lockState.label} onCancel={() => setLockState({ open: false, label: '', action: null })} onVerified={() => { const fn = lockState.action; setLockState({ open: false, label: '', action: null }); if (fn) fn(); }} />
    </div>
  );
}
