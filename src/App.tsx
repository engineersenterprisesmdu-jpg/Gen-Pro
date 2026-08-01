/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { AppDatabase } from './types';
import { INITIAL_DATABASE } from './utils/seedData';
import Dashboard from './components/Dashboard';
import MasterConfig from './components/MasterConfig';
import LogBook from './components/LogBook';
import BillingSheet from './components/BillingSheet';
import Reports from './components/Reports';
import InvoicePrint from './components/InvoicePrint';
import BackupHub from './components/BackupHub';
import EmployeeManager from './components/EmployeeManager';
import ContractManager from './components/ContractManager';
import FuelMonitoring from './components/FuelMonitoring';
import ServiceHistoryModule from './components/service-history/ServiceHistoryModule';
import InventoryAndMovement from './components/inventory/InventoryAndMovement';
import { auth, db as firestoreDb } from './firebase';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { onAuthStateChanged, User, signInWithPopup, GoogleAuthProvider, signOut } from 'firebase/auth';
import { verifyPassword } from './utils/crypto';
import { recomputeAllSiteLogStockValues } from './utils/pricing';
import { migrateServiceData } from './utils/migrateServiceData';
import { migrateSiteData } from './utils/migrateSiteData';

import AmcContractTracker from './components/service-history/amc/AmcContractTracker';
import BatteryTracker from './components/service-history/battery/BatteryTracker';
import GensetComponentsTracker from './components/service-history/GensetComponentsTracker';
import VendorMaster from './components/service-history/masters/VendorMaster';
import SparePartMaster from './components/service-history/masters/SparePartMaster';
import { Vendor, SparePart } from './types';

import { 
  LayoutDashboard, 
  BookOpen, 
  Calculator, 
  Settings, 
  Database, 
  Menu, 
  X, 
  Fuel,
  Info,
  Calendar,
  Layers,
  FileText,
  Receipt,
  LogIn,
  LogOut,
  Cloud,
  AlertTriangle,
  Users,
  Lock,
  Briefcase,
  ChevronDown,
  ChevronRight,
  Building2,
  MapPin,
  Tag,
  CreditCard,
  ShieldCheck,
  PieChart,
  Printer,
  Wrench,
  Battery as BatteryIcon,
  TrendingUp,
  Clock,
  DollarSign,
  Landmark
} from 'lucide-react';

const STORAGE_KEY = 'engineers_diesel_billing_db_v2';

export default function App() {
  const [db, setDb] = useState<AppDatabase>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.company && Array.isArray(parsed.clients)) {
          // Retroactively backfill credentials for default employees in local storage cache
          let migrated = false;
          if (!parsed.contracts || parsed.contracts.length < 10) {
            parsed.contracts = INITIAL_DATABASE.contracts || [];
            migrated = true;
          }
          if (Array.isArray(parsed.employees)) {
            parsed.employees = parsed.employees.map((emp: any) => {
              if (emp.id === 'emp-1' && !emp.username) {
                migrated = true;
                return {
                  ...emp,
                  role: 'operator',
                  assignedSiteId: 'site-namakkal',
                  username: 'karthik',
                  password: 'operator123'
                };
              }
              if (emp.id === 'emp-2' && !emp.username) {
                migrated = true;
                return {
                  ...emp,
                  role: 'admin',
                  username: 'meenakshi',
                  password: 'admin123'
                };
              }
              return emp;
            });
          }
          if (!parsed.groups) {
            parsed.groups = INITIAL_DATABASE.groups || [
              { id: 'g-a', name: 'Group A' },
              { id: 'g-b', name: 'Group B' }
            ];
            migrated = true;
          }
          if (migrated) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
          }
          return parsed;
        }
      } catch (e) {
        console.error('Failed to parse cached database, seating fallback initial data.', e);
      }
    }
    return INITIAL_DATABASE;
  });

  // Role based access control and location assignment states
  const [portalUser, setPortalUser] = useState<any>(() => {
    const saved = localStorage.getItem('engineers_portal_user');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return null;
      }
    }
    return null;
  });

  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const [userRole, setUserRole] = useState<'admin' | 'operator'>(() => {
    return (localStorage.getItem('engineers_user_role') as 'admin' | 'operator') || 'admin';
  });
  const [operatorGensetId, setOperatorGensetId] = useState<string>(() => {
    return localStorage.getItem('engineers_operator_genset_id') || '';
  });

  // Automatically migrate legacy service, battery, and site hierarchy records on mount
  useEffect(() => {
    setDb(prev => migrateSiteData(migrateServiceData(prev)));
  }, []);

  const handleChangeRole = (role: 'admin' | 'operator', gensetId: string = '') => {
    // If logged in user is an operator, they are strictly forbidden from changing their role or site!
    if (portalUser && portalUser !== 'admin' && portalUser.role === 'operator') {
      return; 
    }
    setUserRole(role);
    setOperatorGensetId(gensetId);
    localStorage.setItem('engineers_user_role', role);
    localStorage.setItem('engineers_operator_genset_id', gensetId);
    if (role === 'operator') {
      setActiveTab('logs');
    } else {
      setActiveTab('dashboard');
    }
  };

  const handlePortalLogin = async (usernameInput: string, passwordInput: string): Promise<{ success: boolean; error?: string }> => {
    // 1. Check default fallback
    if (usernameInput === 'admin' && passwordInput === 'admin') {
      const adminObj = { id: 'admin', firstName: 'Admin', lastName: 'Console', role: 'admin' as const };
      setPortalUser(adminObj);
      setUserRole('admin');
      localStorage.setItem('engineers_portal_user', JSON.stringify(adminObj));
      localStorage.setItem('engineers_user_role', 'admin');
      setActiveTab('dashboard');
      return { success: true };
    }

    // 2. Check dynamic employees
    const empList = db.employees || [];
    let found = null;
    for (const e of empList) {
      if (e.username?.toLowerCase() === usernameInput.toLowerCase()) {
        const isMatch = await verifyPassword(passwordInput, e.password);
        if (isMatch) {
          found = e;
          break;
        }
      }
    }

    if (found) {
      if (found.status === 'inactive') {
        return { success: false, error: 'This employee account is inactive. Please contact the administrator.' };
      }
      setPortalUser(found);
      setUserRole(found.role || 'operator');
      localStorage.setItem('engineers_portal_user', JSON.stringify(found));
      localStorage.setItem('engineers_user_role', found.role || 'operator');
      if (found.role === 'admin') {
        setActiveTab('dashboard');
      } else {
        const assignedSite = found.assignedSiteId || (found as any).assignedGensetId || '';
        const matchingGenset = db.gensets.find(g => g.siteId === assignedSite || g.id === assignedSite);
        const resolvedGensetId = matchingGenset ? matchingGenset.id : assignedSite;
        setOperatorGensetId(resolvedGensetId);
        localStorage.setItem('engineers_operator_genset_id', resolvedGensetId);
        setActiveTab('logs');
      }
      return { success: true };
    }

    return { success: false, error: 'Invalid username or password.' };
  };

  const handlePortalLogout = () => {
    setPortalUser(null);
    setUserRole('admin');
    setOperatorGensetId('');
    localStorage.removeItem('engineers_portal_user');
    localStorage.removeItem('engineers_user_role');
    localStorage.removeItem('engineers_operator_genset_id');
  };

  // Calculate 10-day generator idle warnings (to prevent battery discharge)
  const batteryDrainWarnings = useMemo(() => {
    const today = new Date();

    return db.gensets.map(g => {
      // Fetch all site log entries for this generator across all months
      const siteLogs = db.siteLogs.filter(l => l.gensetId === g.id && !l.isNilSubmission);
      
      const datesList: Date[] = [];
      siteLogs.forEach(log => {
        if (log.entries && log.entries.length > 0) {
          log.entries.forEach(entry => {
            if (entry.date) {
              datesList.push(new Date(entry.date + 'T00:00:00'));
            }
          });
        }
      });

      if (datesList.length === 0) {
        return {
          genset: g,
          daysIdle: 0,
          neverRun: true,
          lastRunDate: 'Never',
          hasAlert: true
        };
      }

      // Sort dates descending
      datesList.sort((a, b) => b.getTime() - a.getTime());
      const lastRun = datesList[0];
      
      const diffMs = today.getTime() - lastRun.getTime();
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

      return {
        genset: g,
        daysIdle: diffDays,
        neverRun: false,
        lastRunDate: lastRun.toISOString().split('T')[0],
        hasAlert: diffDays >= 10
      };
    }).filter(w => w.hasAlert);
  }, [db.gensets, db.siteLogs]);

  // Keep track of active workspace tab
  const [activeTab, setActiveTab] = useState<string>(() => {
    const savedRole = localStorage.getItem('engineers_user_role');
    return savedRole === 'operator' ? 'logs' : 'dashboard';
  });

  // Track menu expansion states for 7 main groups
  const [isOpsExpanded, setIsOpsExpanded] = useState<boolean>(true);
  const [isMaintenanceExpanded, setIsMaintenanceExpanded] = useState<boolean>(true);
  const [isBillingExpanded, setIsBillingExpanded] = useState<boolean>(true);
  const [isPaymentsExpanded, setIsPaymentsExpanded] = useState<boolean>(true);
  const [isMasterExpanded, setIsMasterExpanded] = useState<boolean>(true);
  const [isReportsExpanded, setIsReportsExpanded] = useState<boolean>(true);
  const [isSystemExpanded, setIsSystemExpanded] = useState<boolean>(true);
  
  // Detemine if app is running inside a secure iframe preview that restricts popups
  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  
  // Track active month-year key: YYYY-MM
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });

  // Track deep linked genset ID from Dashboard for entry coordination
  const [activeGensetId, setActiveGensetId] = useState<string>('');

  const handleEnterLogs = (gensetId: string, monthKey: string) => {
    setSelectedMonth(monthKey);
    setActiveGensetId(gensetId);
    handleNavigate('logs');
  };

  // For print view: when invoiceGensetId is set, show printable invoice screen
  const [invoiceGensetId, setInvoiceGensetId] = useState<string | null>(null);
  const [invoiceType, setInvoiceType] = useState<'diesel' | 'rental'>('diesel');

  // Mobile menu visibility
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<{ code?: string; message?: string } | null>(null);

  // User sign-in warning alert banner block for first-time / guest users to protect their data
  const [dismissLoginWarning, setDismissLoginWarning] = useState(() => {
    return localStorage.getItem('dismiss_google_login_warning') === 'true';
  });

  // Firestore Database Real-time Synchronisation States
  const [syncStatus, setSyncStatus] = useState<'synced' | 'syncing' | 'error' | 'disconnected'>('disconnected');
  const [syncErrorReason, setSyncErrorReason] = useState<{ code?: string; message?: string } | null>(null);
  const [showSyncErrorDiagnosis, setShowSyncErrorDiagnosis] = useState(false);

  // Ref to hold the remote string representation of the database to block cyclic writes
  const remoteDbStringRef = useRef<string>('');

  // Ref to track if we have successfully loaded or initialized the cloud state first
  const isCloudLoadedRef = useRef<boolean>(false);

  // Ref to keep the latest db state accessible in callbacks without stale closures
  const dbRef = useRef(db);
  useEffect(() => {
    dbRef.current = db;
  }, [db]);

  // Set up auth state observer
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthLoading(false);
      if (!user) {
        setSyncStatus('disconnected');
        setSyncErrorReason(null);
        isCloudLoadedRef.current = false;
      }
    });
    return () => unsubscribe();
  }, []);

  // Listen for realtime cloud updates when logged in
  useEffect(() => {
    if (!currentUser) {
      remoteDbStringRef.current = '';
      setSyncStatus('disconnected');
      isCloudLoadedRef.current = false;
      return;
    }

    setSyncStatus('syncing');
    const docRef = doc(firestoreDb, 'backups', currentUser.uid);
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const remoteData = docSnap.data();
        if (remoteData?.database) {
          const remoteDbString = JSON.stringify(remoteData.database);
          setDb(currentLocalDb => {
            const localDbString = JSON.stringify(currentLocalDb);
            if (remoteDbString !== localDbString) {
              console.log('Firebase Realtime Sync: aligned local state with Cloud Firestore!');
              remoteDbStringRef.current = remoteDbString;
              return remoteData.database;
            }
            return currentLocalDb;
          });
        }
        setSyncStatus('synced');
        setSyncErrorReason(null);
        isCloudLoadedRef.current = true;
      } else {
        // First-time sync: if Firestore lacks a backup, save the current local database state to initialize it
        const currentDb = dbRef.current;
        const dbString = JSON.stringify(currentDb);
        remoteDbStringRef.current = dbString;
        
        setSyncStatus('syncing');
        setDoc(docRef, {
          userId: currentUser.uid,
          updatedAt: serverTimestamp(),
          database: currentDb
        }).then(() => {
          setSyncStatus('synced');
          setSyncErrorReason(null);
          isCloudLoadedRef.current = true;
        }).catch(err => {
          console.error('Failed to initialize empty Firebase database:', err);
          setSyncStatus('error');
          setSyncErrorReason({
            code: err?.code || 'unknown',
            message: err?.message || String(err)
          });
        });
      }
    }, (err) => {
      console.warn('Firebase realtime subscription sync error (offline or permissions):', err);
      setSyncStatus('error');
      setSyncErrorReason({
        code: err?.code || 'permission-denied',
        message: err?.message || String(err)
      });
    });

    return () => unsubscribe();
  }, [currentUser]);

  // Sync to localstorage and write to Firebase in real-time on local change
  useEffect(() => {
    const dbString = JSON.stringify(db);
    localStorage.setItem(STORAGE_KEY, dbString);

    if (currentUser && isCloudLoadedRef.current) {
      // Only write to Firestore if the current state is different from the last remote version we tracked
      if (dbString !== remoteDbStringRef.current) {
        setSyncStatus('syncing');
        remoteDbStringRef.current = dbString;
        const docRef = doc(firestoreDb, 'backups', currentUser.uid);
        setDoc(docRef, {
          userId: currentUser.uid,
          updatedAt: serverTimestamp(),
          database: db
        }).then(() => {
          setSyncStatus('synced');
          setSyncErrorReason(null);
        }).catch(err => {
          console.error('Failed to sync state to Cloud Firestore:', err);
          setSyncStatus('error');
          setSyncErrorReason({
            code: err?.code || 'unknown',
            message: err?.message || String(err)
          });
        });
      }
    }
  }, [db, currentUser]);

  const handleUpdateDb = (updater: AppDatabase | ((prev: AppDatabase) => AppDatabase)) => {
    setDb(prev => {
      let next = typeof updater === 'function' ? updater(prev) : updater;
      next = {
        ...next,
        siteLogs: recomputeAllSiteLogStockValues(next)
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  };

  const handleResetDb = () => {
    setDb(INITIAL_DATABASE);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_DATABASE));
  };

  const handleSignIn = async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({
      prompt: 'select_account'
    });
    setAuthError(null);
    try {
      await signInWithPopup(auth, provider);
    } catch (err: any) {
      console.error('Failed to log in with Google:', err);
      setAuthError({
        code: err?.code || 'unknown',
        message: err?.message || String(err)
      });
    }
  };

  const handleGooglePortalLogin = async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({
      prompt: 'select_account'
    });
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, provider);
      const googleUser = result.user;
      if (!googleUser || !googleUser.email) {
        throw new Error('No email returned from Google authentication.');
      }
      const emailInput = googleUser.email.trim().toLowerCase();
      
      // Look for matching employee
      const empList = db.employees || [];
      const found = empList.find(
        e => e.email?.trim().toLowerCase() === emailInput
      );

      if (found) {
        if (found.status === 'inactive') {
          alert('This employee account is inactive. Please contact the administrator.');
          return;
        }
        setPortalUser(found);
        setUserRole(found.role || 'operator');
        localStorage.setItem('engineers_portal_user', JSON.stringify(found));
        localStorage.setItem('engineers_user_role', found.role || 'operator');
        if (found.role === 'admin') {
          setActiveTab('dashboard');
        } else {
        const assignedSite = found.assignedSiteId || (found as any).assignedGensetId || '';
        const matchingGenset = db.gensets.find(g => g.siteId === assignedSite || g.id === assignedSite);
        const resolvedGensetId = matchingGenset ? matchingGenset.id : assignedSite;
        setOperatorGensetId(resolvedGensetId);
        localStorage.setItem('engineers_operator_genset_id', resolvedGensetId);
          setActiveTab('logs');
        }
        return;
      }

      // Check owner fallback
      if (emailInput === 'dhana774422@gmail.com') {
        const ownerAdmin = {
          id: 'google-owner-admin',
          firstName: 'Dhana',
          lastName: 'Owner',
          email: 'dhana774422@gmail.com',
          contactNumber: 'N/A',
          role: 'admin' as const,
          status: 'active' as const
        };
        setPortalUser(ownerAdmin);
        setUserRole('admin');
        localStorage.setItem('engineers_portal_user', JSON.stringify(ownerAdmin));
        localStorage.setItem('engineers_user_role', 'admin');
        setActiveTab('dashboard');
        return;
      }

      // Dynamic guest admin auto-fallback
      const displayName = googleUser.displayName || 'Google Specialist';
      const parts = displayName.split(' ');
      const guestAdmin = {
        id: `google-${googleUser.uid}`,
        firstName: parts[0] || 'Google',
        lastName: parts.slice(1).join(' ') || 'User',
        email: emailInput,
        contactNumber: googleUser.phoneNumber || 'N/A',
        role: 'admin' as const,
        status: 'active' as const
      };
      setPortalUser(guestAdmin);
      setUserRole('admin');
      localStorage.setItem('engineers_portal_user', JSON.stringify(guestAdmin));
      localStorage.setItem('engineers_user_role', 'admin');
      setActiveTab('dashboard');
    } catch (err: any) {
      console.error('Failed to log in with Google:', err);
      setAuthError({
        code: err?.code || 'unknown',
        message: err?.message || String(err)
      });
      alert(`Google Sign-In failed: ${err?.message || String(err)}`);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error('Failed to sign out from Google:', err);
    }
  };

  const handleNavigate = (tab: string) => {
    setInvoiceGensetId(null);
    setActiveTab(tab);
    setMobileMenuOpen(false);
    if (tab === 'logs' || tab === 'fuel-monitoring') {
      setIsOpsExpanded(true);
    }
    if (
      tab.startsWith('service') || 
      tab.startsWith('amc') || 
      tab.startsWith('battery') || 
      tab === 'genset-components' || 
      tab === 'master-vendors' || 
      tab === 'master-spareparts'
    ) {
      setIsMaintenanceExpanded(true);
    }
    if (tab.startsWith('billing') || tab.startsWith('payments')) {
      setIsBillingExpanded(true);
    }
    if (tab.startsWith('master-') || tab === 'contracts' || tab === 'inventory-movement') {
      setIsMasterExpanded(true);
    }
    if (tab.startsWith('reports')) {
      setIsReportsExpanded(true);
    }
    if (tab === 'employees' || tab === 'backup') {
      setIsSystemExpanded(true);
    }
  };

  if (portalUser === null) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4 font-sans relative overflow-hidden">
        {/* Abstract decorative ambient background bubbles */}
        <div className="absolute top-[-20%] left-[-20%] w-[60%] h-[60%] rounded-full bg-blue-500/10 blur-[120px] pointer-events-none"></div>
        <div className="absolute bottom-[-25%] right-[-25%] w-[65%] h-[65%] rounded-full bg-sky-500/10 blur-[150px] pointer-events-none"></div>

        <div className="w-full max-w-md bg-slate-950/80 backdrop-blur-md rounded-2xl border border-slate-800 p-8 shadow-2xl relative z-15">
          
          {/* Header branding */}
          <div className="text-center mb-8">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-tr from-blue-600 to-sky-400 text-white shadow-lg shadow-blue-500/20 mb-3.5">
              <Lock className="h-6 w-6" />
            </div>
            <h2 className="text-xl font-black text-white tracking-tight uppercase">
              Engineers Portal
            </h2>
            <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider mt-1">
              Generator Log Book & Billing V2.5
            </p>
          </div>

          {/* Form */}
          <form 
            onSubmit={async (e) => {
              e.preventDefault();
              setLoginError('');
              const res = await handlePortalLogin(loginUsername, loginPassword);
              if (!res.success && res.error) {
                setLoginError(res.error);
              }
            }}
            className="space-y-5"
          >
            {loginError && (
              <div className="bg-rose-950/50 border border-rose-800/85 p-3.5 rounded-xl text-rose-200 text-xs font-semibold leading-relaxed flex items-center gap-2">
                <span className="shrink-0 h-1.5 w-1.5 bg-rose-500 rounded-full animate-ping"></span>
                <span>{loginError}</span>
              </div>
            )}

            <div>
              <label className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest block mb-1.5">
                Portal Username
              </label>
              <input
                type="text"
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                placeholder="Enter username"
                className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 hover:border-slate-700 focus:border-blue-500 focus:bg-slate-900 text-slate-200 placeholder-slate-600 rounded-xl text-xs font-semibold outline-none transition"
                required
                autoFocus
              />
            </div>

            <div>
              <label className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest block mb-1.5">
                Security Password
              </label>
              <input
                type="password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-800 hover:border-slate-700 focus:border-blue-500 focus:bg-slate-900 text-slate-200 placeholder-slate-600 rounded-xl text-xs font-semibold outline-none transition"
                required
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs uppercase tracking-wider rounded-xl transition shadow-lg shadow-blue-500/10 cursor-pointer active:scale-[0.98]"
            >
              Authenticate Portal Account ➔
            </button>

            <div className="flex items-center my-4 select-none">
              <div className="flex-grow border-t border-slate-900"></div>
              <span className="mx-3 text-[9px] text-slate-500 uppercase font-black tracking-widest shrink-0">or login instantly</span>
              <div className="flex-grow border-t border-slate-900"></div>
            </div>

            <button
              type="button"
              onClick={handleGooglePortalLogin}
              className="w-full flex items-center justify-center gap-2.5 py-3 bg-slate-900 hover:bg-slate-850 hover:text-white border border-slate-800 hover:border-slate-700 text-slate-300 font-extrabold text-[11px] uppercase tracking-wider rounded-xl transition cursor-pointer active:scale-[0.98]"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.85z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.85c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              Sign In with Google
            </button>
          </form>

          {/* Hint / Instructions */}
          <div className="mt-8 pt-6 border-t border-slate-900 text-left space-y-3">
            <p className="text-[10px] text-slate-500 leading-normal font-medium">
              🔑 <strong className="text-slate-300 uppercase tracking-wider text-[9px]">Root Admin Console:</strong><br />
              Username: <strong className="text-blue-400 font-mono lower-case">admin</strong> &amp; Password: <strong className="text-blue-400 font-mono">admin</strong>
            </p>
            <p className="text-[10px] text-slate-500 leading-normal font-medium border-t border-slate-900/60 pt-2.5">
              👷 <strong className="text-slate-300 uppercase tracking-wider text-[9px]">Pre-seeded Site Operator:</strong><br />
              Username: <strong className="text-sky-400 font-mono">karthik</strong> &amp; Password: <strong className="text-sky-400 font-mono">operator123</strong><br />
              <span className="text-[9.5px] text-slate-500 italic font-normal mt-0.5 block">
                (Assigned site: Namakkal LIC Branch Office. Locks view to Namakkal logs only)
              </span>
            </p>
            <p className="text-[10px] text-slate-500 leading-normal font-medium border-t border-slate-900/60 pt-2.5">
              🌐 <strong className="text-slate-300 uppercase tracking-wider text-[9px]">Google Instant Sign-In:</strong><br />
              You can log in instantly with your Google account. Simply assign an employee their Gmail/email inside the employee director (e.g. <span className="text-indigo-400 font-mono font-bold text-[9px]">karthik.r@engineers.com</span> or <span className="text-indigo-400 font-mono font-bold text-[9px]">meenakshi.s@engineers.com</span>), and Google authentication will auto-connect their precise site access!
            </p>
            <p className="text-[9.5px] text-slate-650 leading-normal font-normal border-t border-slate-900/60 pt-2.5 bg-slate-900/30 p-2 rounded-lg">
              ℹ️ Admins can add new operator logins, customize bank info, or change assigned sites at any time by going to the <strong className="text-slate-400">Employee Directory</strong> inside the admin console.
            </p>
          </div>

        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row font-sans" id="applet-container">
      
      {/* Printable Overrides (Natively hides sidebar and dashboard structure during print) */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 0 !important;
          }
          @page landscape-sheet {
            size: A4 landscape !important;
            margin: 0 !important;
          }
          body, html, #root, #applet-container, main {
            background: white !important;
            color: black !important;
            display: block !important;
            height: auto !important;
            min-height: 0 !important;
            overflow: visible !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            border: none !important;
            box-shadow: none !important;
          }
          div, section, article, table {
            overflow: visible !important;
          }
          aside, nav, header, footer, button, select, option, .print\\:hidden, .print-hidden {
            display: none !important;
          }
          #consolidated-report-overlay {
            page: landscape-sheet !important;
            position: relative !important;
            background: white !important;
            backdrop-filter: none !important;
            inset: auto !important;
            width: 100% !important;
            height: auto !important;
            display: block !important;
            padding: 0 !important;
            margin: 0 !important;
            overflow: visible !important;
            box-sizing: border-box !important;
          }
          #billing-invoice-box, #printable-report-card, #printable-service-history-card {
            position: relative !important;
            display: block !important;
            left: auto !important;
            top: auto !important;
            width: 100% !important;
            max-width: 100% !important;
            height: auto !important;
            border: none !important;
            box-shadow: none !important;
            padding: 12mm 15mm !important;
            margin: 0 auto !important;
            background: white !important;
            color: black !important;
            page-break-after: auto !important;
            box-sizing: border-box !important;
          }
          #consolidated-auditor-card {
            page: landscape-sheet !important;
            position: relative !important;
            display: block !important;
            left: auto !important;
            top: auto !important;
            width: 100% !important;
            max-width: 100% !important;
            height: auto !important;
            border: none !important;
            box-shadow: none !important;
            padding: 12mm 15mm !important;
            margin: 0 auto !important;
            background: white !important;
            color: black !important;
            page-break-after: auto !important;
            box-sizing: border-box !important;
          }
          table {
            width: 100% !important;
            max-width: 100% !important;
            border-collapse: collapse !important;
            page-break-inside: auto !important;
            table-layout: auto !important;
          }
          th, td {
            word-break: break-word !important;
            overflow-wrap: anywhere !important;
            white-space: normal !important;
          }
          tr {
            page-break-inside: avoid !important;
          }
          .print-invoice-page {
            page-break-after: always !important;
            break-after: page !important;
          }
          .print-invoice-page:last-of-type {
            page-break-after: avoid !important;
            break-after: avoid !important;
          }
        }
      `}</style>

      {/* Sidebar for Left Navigation (Hidden on native Print) */}
      <aside className="w-full md:w-64 bg-slate-900 text-slate-300 flex-shrink-0 flex flex-col border-r border-slate-800 print:hidden z-10 font-sans">
        
        {/* Brand Banner */}
        <div className="p-4 flex items-center justify-between border-b border-slate-800 bg-slate-950">
          <div className="flex items-center gap-2.5">
            <span className="p-1.5 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg text-white font-bold shrink-0">
              <Fuel className="h-4 w-4" />
            </span>
            <div>
              <span className="text-sm font-extrabold text-white block uppercase tracking-[0.16em]">
                ENGINEERS
              </span>
              <span className="text-[9px] block font-bold text-slate-400 uppercase tracking-[0.2em] -mt-0.5">
                GEN SOLUTIONS
              </span>
            </div>
          </div>

          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden p-1.5 text-slate-400 hover:text-white hover:bg-slate-850 rounded-lg"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {/* Navigation lists (Desktop / Mobile view toggled) */}
        <nav className={`flex-1 py-4 px-3 space-y-1 ${mobileMenuOpen ? 'block' : 'hidden md:block'}`}>
          
          {/* Currently Logged In Operator Indicator (if Operator role) */}
          {portalUser && portalUser.role === 'operator' ? (
            <div className="mb-4 bg-slate-950/60 p-3.5 rounded-xl border border-slate-800 text-left space-y-2">
              <span className="text-[9px] text-slate-500 uppercase font-black tracking-wider block flex items-center justify-between">
                <span>Logged In Session</span>
                <span className="h-1.5 w-1.5 bg-sky-400 rounded-full animate-pulse"></span>
              </span>
              <div className="flex items-center gap-2">
                <div className="h-7 w-7 bg-sky-950 border border-sky-850 rounded-full flex items-center justify-center font-sans font-black text-sky-400 text-xs shrink-0 select-none">
                  {(portalUser.firstName?.[0] || 'O')}{(portalUser.lastName?.[0] || 'P')}
                </div>
                <div className="min-w-0">
                  <span className="font-extrabold text-white text-[11px] block truncate">
                    {portalUser.firstName} {portalUser.lastName}
                  </span>
                  <span className="text-[9px] text-sky-400 font-bold block uppercase tracking-wider">
                    Site Operator
                  </span>
                </div>
              </div>
              <div className="pt-2 border-t border-slate-850 space-y-1">
                <span className="text-[9px] text-slate-400 font-extrabold block uppercase tracking-wider">Assigned Site:</span>
                <span className="text-xs text-white font-extrabold block text-amber-400">
                  {(() => {
                    const g = db.gensets.find(item => item.id === operatorGensetId);
                    return g ? `📍 ${g.siteName} (${g.capacity})` : 'No site assigned!';
                  })()}
                </span>
              </div>
            </div>
          ) : (
            /* Access Control Role Switcher Panel for Admins */
            <div className="mb-4 bg-slate-950/60 p-3 rounded-xl border border-slate-800 text-left">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[9px] text-slate-500 uppercase font-black tracking-wider block">
                  Access Control Model
                </span>
                {portalUser && (
                  <span className="text-[9px] text-blue-400 font-bold truncate max-w-[100px]">
                    Admin: {portalUser.firstName}
                  </span>
                )}
              </div>
              <div className="space-y-2">
                <div className="flex rounded-lg bg-slate-900 border border-slate-800 p-0.5 animate-fade-in">
                  <button
                    type="button"
                    onClick={() => handleChangeRole('admin')}
                    className={`flex-1 py-1 text-[10px] font-black rounded-md uppercase tracking-wider transition cursor-pointer ${
                      userRole === 'admin'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Admin
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const deSite = operatorGensetId || (db.gensets[0]?.id || '');
                      handleChangeRole('operator', deSite);
                    }}
                    className={`flex-1 py-1 text-[10px] font-black rounded-md uppercase tracking-wider transition cursor-pointer ${
                      userRole === 'operator'
                        ? 'bg-sky-600 text-white shadow-xs'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Operator
                  </button>
                </div>

                {userRole === 'operator' && (
                  <div className="animate-fade-in space-y-1">
                    <label className="text-[9px] text-slate-400 font-extrabold block">Simulated View Site:</label>
                    <select
                      value={operatorGensetId}
                      onChange={(e) => handleChangeRole('operator', e.target.value)}
                      className="w-full text-[11px] p-1.5 bg-slate-900 border border-slate-755 font-bold text-slate-200 rounded-md outline-none focus:border-sky-500 cursor-pointer"
                    >
                      <option value="" disabled>-- Select Site --</option>
                      {db.gensets.map(g => {
                        const emp = db.employees?.find(e => e.role === 'operator' && (e.assignedSiteId === g.siteId || e.assignedSiteId === g.id || (e as any).assignedGensetId === g.id) && e.status === 'active');
                        const nameStr = emp ? ` (${emp.firstName})` : '';
                        return (
                          <option key={g.id} value={g.id}>
                            {g.siteName}{nameStr}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Nav Buttons */}
          {userRole === 'admin' ? (
            <div className="space-y-3">
              {/* 1. DASHBOARD */}
              <button
                onClick={() => handleNavigate('dashboard')}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg font-bold text-xs transition-all ${
                  activeTab === 'dashboard' && !invoiceGensetId
                    ? 'bg-blue-600 text-white shadow-xs' 
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                }`}
              >
                <LayoutDashboard className="h-4 w-4 text-blue-400 shrink-0" />
                <span>Dashboard</span>
              </button>

              {/* 2. OPERATIONS */}
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setIsOpsExpanded(!isOpsExpanded)}
                  className="w-full flex items-center justify-between px-3 py-1 text-[9px] font-black text-slate-500 uppercase tracking-[0.2em] select-none cursor-pointer hover:text-slate-300"
                >
                  <span>Operations</span>
                  {isOpsExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                </button>

                {isOpsExpanded && (
                  <div className="space-y-0.5 pl-2 border-l border-slate-700/50 ml-2">
                    <button
                      onClick={() => handleNavigate('logs')}
                      className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md font-medium text-[11px] transition-all ${
                        activeTab === 'logs' && !invoiceGensetId
                          ? 'bg-blue-600 text-white font-bold' 
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                      }`}
                    >
                      <BookOpen className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                      <span>Log Book</span>
                    </button>

                    <button
                      onClick={() => handleNavigate('fuel-monitoring')}
                      className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md font-medium text-[11px] transition-all ${
                        activeTab === 'fuel-monitoring' && !invoiceGensetId
                          ? 'bg-blue-600 text-white font-bold' 
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                      }`}
                    >
                      <Fuel className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                      <span>Fuel Monitoring</span>
                    </button>
                  </div>
                )}
              </div>

              {/* 3. MAINTENANCE [NEW GROUP] */}
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setIsMaintenanceExpanded(!isMaintenanceExpanded)}
                  className="w-full flex items-center justify-between px-3 py-1 text-[9px] font-black text-slate-500 uppercase tracking-[0.2em] select-none cursor-pointer hover:text-slate-300"
                >
                  <span>Maintenance</span>
                  {isMaintenanceExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                </button>

                {isMaintenanceExpanded && (
                  <div className="space-y-0.5 pl-2 border-l border-slate-700/50 ml-2">
                    <button
                      onClick={() => handleNavigate('service-records')}
                      className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md font-medium text-[11px] transition-all ${
                        (activeTab === 'service-records' || activeTab === 'service-history') && !invoiceGensetId
                          ? 'bg-blue-600 text-white font-bold' 
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                      }`}
                    >
                      <Wrench className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                      <span>Service Records</span>
                    </button>

                    <button
                      onClick={() => handleNavigate('amc-contracts')}
                      className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md font-medium text-[11px] transition-all ${
                        (activeTab === 'amc-contracts' || activeTab === 'amc') && !invoiceGensetId
                          ? 'bg-blue-600 text-white font-bold' 
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                      }`}
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                      <span>AMC</span>
                    </button>
                  </div>
                )}
              </div>

              {/* 4. BILLING */}
              <button
                onClick={() => handleNavigate('billing')}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg font-bold text-xs transition-all ${
                  (activeTab.startsWith('billing') || activeTab.startsWith('bills-submission') || activeTab.startsWith('payment')) && !invoiceGensetId
                    ? 'bg-blue-600 text-white shadow-xs' 
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                }`}
              >
                <Calculator className="h-4 w-4 text-amber-400 shrink-0" />
                <span>Billing</span>
              </button>

              {/* 5. MASTER DATA */}
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setIsMasterExpanded(!isMasterExpanded)}
                  className="w-full flex items-center justify-between px-3 py-1 text-[9px] font-black text-slate-500 uppercase tracking-[0.2em] select-none cursor-pointer hover:text-slate-300"
                >
                  <span>Master Data</span>
                  {isMasterExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                </button>

                {isMasterExpanded && (
                  <div className="space-y-0.5 pl-2 border-l border-slate-700/50 ml-2">
                    <button
                      onClick={() => handleNavigate('master-companies')}
                      className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md font-medium text-[11px] transition-all ${
                        (activeTab === 'master-companies' || activeTab === 'master-banks') && !invoiceGensetId
                          ? 'bg-blue-600 text-white font-bold' 
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                      }`}
                    >
                      <Building2 className="h-3.5 w-3.5 text-violet-400 shrink-0" />
                      <span>Companies (Legal)</span>
                    </button>

                    <button
                      onClick={() => handleNavigate('master-clients')}
                      className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md font-medium text-[11px] transition-all ${
                        activeTab === 'master-clients' && !invoiceGensetId
                          ? 'bg-blue-600 text-white font-bold' 
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                      }`}
                    >
                      <Users className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                      <span>Clients &amp; Sites</span>
                    </button>

                    <button
                      onClick={() => handleNavigate('inventory-movement')}
                      className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md font-medium text-[11px] transition-all ${
                        (activeTab === 'inventory-movement' || activeTab === 'master-inventory' || activeTab === 'master-gensets') && !invoiceGensetId
                          ? 'bg-blue-600 text-white font-bold' 
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                      }`}
                    >
                      <Database className="h-3.5 w-3.5 text-blue-400 shrink-0" />
                      <span>Inventory</span>
                    </button>

                    <button
                      onClick={() => handleNavigate('master-vendors')}
                      className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md font-medium text-[11px] transition-all ${
                        activeTab === 'master-vendors' && !invoiceGensetId
                          ? 'bg-blue-600 text-white font-bold' 
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                      }`}
                    >
                      <Building2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                      <span>Vendors</span>
                    </button>

                    <button
                      onClick={() => handleNavigate('master-spareparts')}
                      className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md font-medium text-[11px] transition-all ${
                        activeTab === 'master-spareparts' && !invoiceGensetId
                          ? 'bg-blue-600 text-white font-bold' 
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                      }`}
                    >
                      <Tag className="h-3.5 w-3.5 text-pink-400 shrink-0" />
                      <span>Spare Parts</span>
                    </button>

                    <button
                      onClick={() => handleNavigate('contracts')}
                      className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md font-medium text-[11px] transition-all ${
                        activeTab === 'contracts' && !invoiceGensetId
                          ? 'bg-blue-600 text-white font-bold' 
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                      }`}
                    >
                      <Briefcase className="h-3.5 w-3.5 text-blue-400 shrink-0" />
                      <span>Contracts</span>
                    </button>

                    <button
                      onClick={() => handleNavigate('master-zones')}
                      className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md font-medium text-[11px] transition-all ${
                        activeTab === 'master-zones' && !invoiceGensetId
                          ? 'bg-blue-600 text-white font-bold' 
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                      }`}
                    >
                      <Tag className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                      <span>Zones &amp; Rates</span>
                    </button>

                    <button
                      onClick={() => handleNavigate('master-groups')}
                      className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md font-medium text-[11px] transition-all ${
                        activeTab === 'master-groups' && !invoiceGensetId
                          ? 'bg-blue-600 text-white font-bold' 
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                      }`}
                    >
                      <Layers className="h-3.5 w-3.5 text-pink-400 shrink-0" />
                      <span>Groups (Internal Tags)</span>
                    </button>
                  </div>
                )}
              </div>

              {/* 6. REPORTS */}
              <div className="space-y-1">
                <button
                  onClick={() => handleNavigate('reports')}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg font-medium text-xs transition-all ${
                    activeTab.startsWith('reports') && !invoiceGensetId
                      ? 'bg-blue-600 text-white shadow-sm font-bold' 
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <PieChart className="h-4 w-4 text-emerald-400" />
                    <span>Reports</span>
                  </div>
                </button>
              </div>

              {/* 7. SYSTEM */}
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setIsSystemExpanded(!isSystemExpanded)}
                  className="w-full flex items-center justify-between px-3 py-1 text-[9px] font-black text-slate-500 uppercase tracking-[0.2em] select-none cursor-pointer hover:text-slate-300"
                >
                  <span>System</span>
                  {isSystemExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                </button>

                {isSystemExpanded && (
                  <div className="space-y-0.5 pl-2 border-l border-slate-700/50 ml-2">
                    <button
                      onClick={() => handleNavigate('employees')}
                      className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md font-medium text-[11px] transition-all ${
                        activeTab === 'employees' && !invoiceGensetId
                          ? 'bg-blue-600 text-white font-bold' 
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                      }`}
                    >
                      <Users className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                      <span>Employee Manager</span>
                    </button>

                    <button
                      onClick={() => handleNavigate('backup')}
                      className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md font-medium text-[11px] transition-all ${
                        activeTab === 'backup' && !invoiceGensetId
                          ? 'bg-blue-600 text-white font-bold' 
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                      }`}
                    >
                      <Database className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                      <span>Backup Hub</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-1">
                <div className="px-3 pb-1 text-[9px] font-black text-slate-500 uppercase tracking-[0.2em] select-none">
                  Operations
                </div>

                <button
                  onClick={() => handleNavigate('logs')}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg font-medium text-xs transition-all ${
                    activeTab === 'logs' && !invoiceGensetId
                      ? 'bg-sky-600 text-white shadow-sm font-bold' 
                      : 'text-slate-350 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <BookOpen className="h-4 w-4 text-sky-400" />
                  Gen Log Book
                </button>
              </div>

              <div className="space-y-1">
                <div className="px-3 pb-1 text-[9px] font-black text-slate-500 uppercase tracking-[0.2em] select-none">
                  Finance
                </div>

                <button
                  onClick={() => handleNavigate('reports')}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg font-medium text-xs transition-all ${
                    activeTab === 'reports' && !invoiceGensetId
                      ? 'bg-sky-600 text-white shadow-sm font-bold' 
                      : 'text-slate-350 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <FileText className="h-4 w-4 text-emerald-400" />
                  Financial Reports
                </button>
              </div>
            </div>
          )}

          {/* Mobile-only Logout button */}
          <div className="md:hidden pt-4 border-t border-slate-800 mt-4">
            <button
              onClick={handlePortalLogout}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg font-bold text-xs text-rose-400 hover:text-rose-350 hover:bg-slate-800 transition-all cursor-pointer"
            >
              <LogOut className="h-4 w-4 shrink-0 text-rose-500" />
              Sign Out from Portal
            </button>
          </div>

        </nav>

        {/* Dynamic Context and App Footer/ID block in sidebar (Desktop only) */}
        <div className="hidden md:block p-3 border-t border-slate-800 bg-slate-900">
          
          {/* Portal Session Control */}
          <div className="bg-slate-950/30 p-2.5 rounded-lg border border-slate-800 mb-3 text-left">
            <span className="text-[9px] text-slate-500 uppercase font-black tracking-wider block mb-1.5 flex items-center justify-between">
              <span>Active Session ID</span>
              <span className="h-1.5 w-1.5 bg-emerald-500 rounded-full animate-pulse"></span>
            </span>
            <p className="text-[11px] font-bold text-slate-200 mb-2 truncate">
              👤 {portalUser?.firstName || 'Unknown'} {portalUser?.lastName || ''}
            </p>
            <button
              type="button"
              onClick={handlePortalLogout}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 bg-slate-950 hover:bg-slate-850 hover:text-rose-450 text-slate-400 font-bold text-[10.5px] rounded-lg transition border border-slate-800 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5 text-rose-500 shrink-0" />
              Portal Session Sign Out
            </button>
          </div>

          {/* Firebase Sync Profile */}
          <div className="bg-slate-950/40 p-2.5 rounded-lg border border-slate-800 mb-3 text-left">
            <p className="text-[9px] text-slate-500 uppercase font-extrabold tracking-wider mb-1.5 flex items-center justify-between">
              <span>Cloud Sync status</span>
              <span>
                {syncStatus === 'synced' && <span className="text-[10px] font-bold text-emerald-400">Synced ✓</span>}
                {syncStatus === 'syncing' && <span className="text-[10px] font-bold text-sky-400 animate-pulse">Syncing...</span>}
                {syncStatus === 'error' && <span className="text-[10px] font-bold text-rose-400">Sync Error!</span>}
                {syncStatus === 'disconnected' && <span className="text-[10px] font-bold text-slate-500">Local Only</span>}
              </span>
            </p>
            {syncStatus === 'error' && (
              <button
                type="button"
                onClick={() => setShowSyncErrorDiagnosis(true)}
                className="w-full mb-2 bg-rose-950/60 hover:bg-rose-900 border border-rose-800/60 p-2 rounded text-left text-rose-200 cursor-pointer text-[10px] transition font-bold leading-snug animate-pulse"
              >
                ⚠️ Firestore Sync Blocked
                <span className="block text-[8px] text-rose-300 font-medium mt-0.5 font-mono truncate">
                  Error: {syncErrorReason?.code || 'permission-denied'}
                </span>
                <span className="block text-[8px] text-rose-450 hover:text-rose-250 underline mt-1 text-right">
                  Tap to resolve ➔
                </span>
              </button>
            )}
            {authLoading ? (
              <p className="text-[11px] text-slate-500">Connecting...</p>
            ) : currentUser ? (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5">
                  {currentUser.photoURL ? (
                    <img 
                      src={currentUser.photoURL} 
                      alt="Avatar" 
                      className="h-5 w-5 rounded-full border border-slate-700 font-sans"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span className="p-1 bg-slate-800 text-slate-300 rounded text-[9px] font-black uppercase font-mono">
                      User
                    </span>
                  )}
                  <div className="truncate flex-1">
                    <span className="text-[11px] font-bold text-slate-200 block truncate font-sans" title={currentUser.email || ''}>
                      {currentUser.displayName || currentUser.email}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full flex items-center justify-center gap-1 py-1 bg-slate-800/80 hover:bg-slate-850 text-slate-400 hover:text-rose-400 font-bold text-[10px] rounded-md transition cursor-pointer"
                >
                  <LogOut className="h-3 w-3" />
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="space-y-1.5 animate-fade-in" id="auth-sidebar-buttons">
                <p className="text-[10px] text-slate-400 leading-tight font-sans">
                  Sign in with Google to synchronize your logs across any device!
                </p>
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="w-full flex items-center justify-center gap-1.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-[10.5px] rounded-lg transition shadow-xs cursor-pointer"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign In with Google
                </button>
                {isInIframe && (
                  <p className="text-[9px] text-amber-450 bg-amber-950/40 p-1.5 rounded leading-normal border border-amber-900/30 font-medium">
                    ⚠️ Popups are blocked inside iframes. Please select <strong className="text-amber-300">"Open in New Tab"</strong> at the top right of your browser viewer to login smoothly!
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="bg-slate-950/40 p-2.5 rounded-lg border border-slate-800 mb-3 text-left">
            <p className="text-[9px] text-slate-500 uppercase font-extrabold tracking-wider mb-1">State Context</p>
            <p className="text-xs font-semibold text-slate-200">Standalone Billing</p>
            <p className="text-[10px] text-blue-400 mt-1 font-medium">Cycle: {selectedMonth ? new Date(selectedMonth + '-01').toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : 'April 2026'}</p>
          </div>
          <div className="text-center">
            <p className="text-[9px] text-slate-600 font-bold uppercase tracking-wider">ENGINEERS LOGS V2.5</p>
            <p className="text-[8px] text-slate-600">Standalone Portable Design</p>
          </div>
        </div>

      </aside>

       {/* Main active work layout (Hidden on native Print only if rendering printed sub-box) */}
      <main className="flex-1 p-4 sm:p-8 max-w-7xl mx-auto w-full transition-all duration-300" style={{ minWidth: 0 }}>
        
        {!currentUser && !dismissLoginWarning && (userRole === 'admin' ? activeTab === 'dashboard' : true) && (
          <div className="mb-6 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-5 shadow-xs flex flex-col md:flex-row items-start gap-4 animate-fade-in print:hidden" id="google-login-warning-banner">
            <div className="p-3 bg-amber-500/10 rounded-xl shrink-0 text-amber-700">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div className="flex-1 space-y-1.5 min-w-0">
              <h4 className="text-sm font-black text-amber-900 tracking-tight flex flex-wrap items-center gap-1.5 font-sans">
                <span>Standalone Mode: Enable Secure Cloud Database Sync</span>
                <span className="text-[9px] bg-amber-200/60 text-amber-850 px-1.5 py-0.5 rounded-md font-bold uppercase tracking-wider font-sans">Unsaved Changes Risk</span>
              </h4>
              <p className="text-xs text-amber-800 font-medium leading-relaxed font-sans">
                You are currently running in local storage mode. Your fuel logs, generator readings, payments, and generated billing invoices are stored <strong className="text-amber-950 font-extrabold">only in your local browser storage</strong>. If you clear your browser cache, change browsers, or format your device, <strong className="text-rose-700 font-extrabold">all your data will be permanently lost</strong>.
              </p>
              <p className="text-xs text-slate-600 font-medium font-sans">
                Log in with your Google account to back up and synchronize all records instantly to the secure cloud!
              </p>
              
              {isInIframe && (
                <div className="mt-2 text-xs text-amber-700 bg-amber-150/40 p-2.5 rounded-lg border border-amber-200/50 font-medium leading-relaxed font-sans">
                  <span className="font-bold">⚠️ Notice for Preview Mode:</span> Popups are restricted inside this iframe viewer by third-party browser security policies. Please click the <strong className="text-amber-900 font-bold">"Open in New Tab"</strong> button at the top-right corner of your browser view before signing in.
                </div>
              )}
            </div>
            
            <div className="flex flex-row md:flex-col gap-2 shrink-0 w-full md:w-auto pt-3 md:pt-0 border-t md:border-t-0 border-amber-200/60">
              <button
                type="button"
                onClick={handleSignIn}
                className="flex-1 md:flex-initial flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-extrabold text-xs rounded-lg shadow-sm cursor-pointer transition-all active:scale-[0.98] font-sans"
              >
                <LogIn className="h-4 w-4" />
                Connect Google Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setDismissLoginWarning(true);
                  localStorage.setItem('dismiss_google_login_warning', 'true');
                }}
                className="flex-1 md:flex-initial px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 hover:border-slate-300 font-bold text-xs rounded-lg transition-all text-center cursor-pointer font-sans"
              >
                Continue Offline
              </button>
            </div>
          </div>
        )}

        {/* Battery Drain Warnings Alert Block */}
        {batteryDrainWarnings.length > 0 && userRole === 'operator' && activeTab === 'logs' && (
          <div className="mb-6 space-y-3 print:hidden">
            {batteryDrainWarnings.map(warning => {
              // Filters warning for operators so they only see their assigned site, admins see all
              if (warning.genset.id !== operatorGensetId) {
                return null;
              }
              
              return (
                <div 
                  key={warning.genset.id}
                  className="bg-gradient-to-r from-red-50 to-amber-50 border border-red-200 hover:border-red-300 rounded-xl p-4 shadow-xs flex items-start gap-3.5"
                  id={`battery-drain-alert-${warning.genset.id}`}
                >
                  <div className="p-2.5 bg-red-100 text-red-700 rounded-lg shrink-0">
                    <AlertTriangle className="h-5 w-5 animate-bounce" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-black text-red-900 uppercase tracking-wide flex items-center gap-2">
                      <span>⚠️ Battery Drain Warning Risk</span>
                      <span className="h-1.5 w-1.5 bg-red-650 rounded-full animate-ping"></span>
                    </h4>
                    <p className="text-xs text-red-800 font-semibold leading-relaxed mt-1 font-sans">
                      The generator at site <strong className="text-red-950 font-black">"{warning.genset.siteName}"</strong> has not been run for <span className="bg-red-105 text-red-900 font-black px-1.5 py-0.5 rounded leading-none">{warning.daysIdle} days</span>! 
                    </p>
                    <p className="text-[11px] text-slate-650 font-medium mt-1">
                      {warning.lastRunDate === 'Never' 
                        ? 'No runs have ever been logged for this generator site.'
                        : `Last noted generator run date was: ${new Date(warning.lastRunDate + 'T00:00:00').toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' })}.`}
                    </p>
                    <p className="text-xs text-red-900 border-t border-red-200/50 mt-2 pt-2 font-bold leading-relaxed">
                      💡 To clear this alarm, you MUST run the generator now and log an entry in the Gen Log Book to restore battery charging.
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {invoiceGensetId ? (
          <InvoicePrint
            db={db}
            gensetId={invoiceGensetId}
            invoiceType={invoiceType}
            selectedMonth={selectedMonth}
            onBack={() => setInvoiceGensetId(null)}
          />
        ) : (
          (() => {
            switch (activeTab) {
              case 'dashboard':
                return (
                  <Dashboard
                    db={db}
                    onNavigate={handleNavigate}
                    selectedMonth={selectedMonth}
                    setSelectedMonth={setSelectedMonth}
                    onUpdateDb={handleUpdateDb}
                    onEnterLogs={handleEnterLogs}
                    batteryDrainWarnings={batteryDrainWarnings}
                  />
                );
              case 'logs':
                return (
                  <LogBook
                    db={db}
                    onUpdateDb={handleUpdateDb}
                    selectedMonth={selectedMonth}
                    activeGensetId={activeGensetId || (userRole === 'operator' ? operatorGensetId : '')}
                    setActiveGensetId={setActiveGensetId}
                    userRole={userRole}
                    operatorGensetId={userRole === 'operator' ? operatorGensetId : ''}
                  />
                );
              case 'billing':
              case 'billing-diesel':
              case 'billing-rental':
              case 'bills-submission':
              case 'payment-tracking':
              case 'payment-receipts':
              case 'payments':
              case 'payments-diesel':
              case 'payments-rental': {
                const initialSubTab = activeTab === 'bills-submission' ? 'bills_submission' :
                                      (activeTab === 'payment-tracking' || activeTab === 'payment-receipts' || activeTab.startsWith('payment')) ? 'payment_tracking' : 'invoices';
                return (
                  <BillingSheet
                    db={db}
                    onUpdateDb={handleUpdateDb}
                    selectedMonth={selectedMonth}
                    setSelectedMonth={setSelectedMonth}
                    onSelectInvoice={(gId, type = 'diesel') => {
                      setInvoiceType(type);
                      setInvoiceGensetId(gId);
                    }}
                    initialSubTab={initialSubTab}
                  />
                );
              }
              case 'reports':
              case 'reports-fuel':
              case 'reports-op':
              case 'reports-site-investment':
              case 'reports-amc-compliance':
              case 'reports-service-fleet':
              case 'reports-aging':
              case 'reports-profitability':
              case 'reports-company-pnl':
              case 'reports-bank-wise':
              case 'reports-consolidated-banks':
              case 'reports-gst':
              case 'reports-audit':
                return (
                  <Reports
                    db={db}
                    selectedMonth={selectedMonth}
                    setSelectedMonth={setSelectedMonth}
                    userRole={userRole}
                    operatorGensetId={userRole === 'operator' ? operatorGensetId : ''}
                    initialTab={activeTab.replace('reports-', '') as any}
                  />
                );
              case 'fuel-monitoring':
                return (
                  <FuelMonitoring
                    db={db}
                    onUpdateDb={handleUpdateDb}
                    selectedMonth={selectedMonth}
                    setSelectedMonth={setSelectedMonth}
                  />
                );
              case 'service-records':
              case 'service-history':
                return (
                  <ServiceHistoryModule
                    db={db}
                    onUpdateDb={handleUpdateDb}
                    userRole={userRole}
                    operatorGensetId={userRole === 'operator' ? operatorGensetId : ''}
                    initialTab="timeline"
                    onNavigate={handleNavigate}
                  />
                );
              case 'amc-contracts':
              case 'amc':
                return (
                  <AmcContractTracker
                    db={db}
                    onUpdateDb={(updater) => {
                      const nextDb = typeof updater === 'function' ? updater(db) : updater;
                      handleUpdateDb(nextDb);
                    }}
                    userRole={userRole}
                    operatorGensetId={userRole === 'operator' ? operatorGensetId : ''}
                    onOpenServiceEntry={(gId, scheduleId) => {
                      handleNavigate('service-records');
                    }}
                  />
                );
              case 'battery-tracker':
              case 'battery':
                return (
                  <BatteryTracker
                    batteries={db.batteries || []}
                    gensets={db.gensets || []}
                    serviceRecords={db.serviceRecords || []}
                    company={db.company}
                  />
                );
              case 'genset-components':
                return (
                  <GensetComponentsTracker
                    db={db}
                    onUpdateDb={handleUpdateDb}
                    userRole={userRole}
                    operatorGensetId={userRole === 'operator' ? operatorGensetId : ''}
                  />
                );
              case 'master-vendors':
                return (
                  <VendorMaster
                    vendors={db.vendors || []}
                    serviceRecords={db.serviceRecords || []}
                    onSaveVendor={(vendor: Vendor) => {
                      const updatedVendors = [...(db.vendors || [])];
                      const idx = updatedVendors.findIndex(v => v.id === vendor.id);
                      if (idx >= 0) updatedVendors[idx] = vendor;
                      else updatedVendors.push(vendor);
                      handleUpdateDb({ ...db, vendors: updatedVendors });
                    }}
                    onDeleteVendor={(vendorId: string) => {
                      handleUpdateDb({ ...db, vendors: (db.vendors || []).filter(v => v.id !== vendorId) });
                    }}
                  />
                );
              case 'master-spareparts':
                return (
                  <SparePartMaster
                    spareParts={db.spareParts || []}
                    serviceRecords={db.serviceRecords || []}
                    onSaveSparePart={(part: SparePart) => {
                      const updatedParts = [...(db.spareParts || [])];
                      const idx = updatedParts.findIndex(p => p.id === part.id);
                      if (idx >= 0) updatedParts[idx] = part;
                      else updatedParts.push(part);
                      handleUpdateDb({ ...db, spareParts: updatedParts });
                    }}
                    onDeleteSparePart={(partId: string) => {
                      handleUpdateDb({ ...db, spareParts: (db.spareParts || []).filter(p => p.id !== partId) });
                    }}
                  />
                );
              case 'inventory-movement':
              case 'master-inventory':
                return (
                  <InventoryAndMovement
                    db={db}
                    onUpdateDb={handleUpdateDb}
                    userRole={userRole}
                  />
                );
              case 'employees':
                return (
                  <EmployeeManager
                    db={db}
                    onUpdateDb={handleUpdateDb}
                  />
                );
              case 'contracts':
                return (
                  <ContractManager
                    db={db}
                    onUpdateDb={handleUpdateDb}
                  />
                );
              case 'config':
              case 'master-companies':
              case 'master-banks':
                return (
                  <MasterConfig
                    db={db}
                    onUpdateDb={handleUpdateDb}
                    initialSubTab="company"
                  />
                );
              case 'master-clients':
                return (
                  <MasterConfig
                    db={db}
                    onUpdateDb={handleUpdateDb}
                    initialSubTab="clients"
                  />
                );
              case 'master-gensets':
                return (
                  <MasterConfig
                    db={db}
                    onUpdateDb={handleUpdateDb}
                    initialSubTab="gensets"
                  />
                );
              case 'master-zones':
                return (
                  <MasterConfig
                    db={db}
                    onUpdateDb={handleUpdateDb}
                    initialSubTab="fuel-rates"
                  />
                );
              case 'master-groups':
                return (
                  <MasterConfig
                    db={db}
                    onUpdateDb={handleUpdateDb}
                    initialSubTab="groups"
                  />
                );
              case 'backup':
                return (
                  <BackupHub
                    db={db}
                    onUpdateDb={handleUpdateDb}
                    onResetDb={handleResetDb}
                    currentUser={currentUser}
                    onSignIn={handleSignIn}
                    onSignOut={handleSignOut}
                  />
                );
              default:
                return (
                  <div className="text-center text-slate-500 py-12">
                     Workspace Tab Not Found.
                  </div>
                );
            }
          })()
        )}

      </main>

      {/* Google Auth Diagnostician & Troubleshooter Modal */}
      {authError && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in" id="auth-diagnostics-modal">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="bg-gradient-to-r from-amber-500 to-orange-600 text-white p-6 flex items-start gap-4">
              <div className="p-3 bg-white/20 rounded-xl shrink-0">
                <AlertTriangle className="h-6 w-6 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-black tracking-tight">Google Sign-In Troubleshooter</h3>
                <p className="text-amber-100 text-xs mt-1 font-medium">
                  We identified an issue protecting your Google Authentication flow.
                </p>
              </div>
              <button 
                onClick={() => setAuthError(null)}
                className="p-1 hover:bg-white/10 rounded-lg text-white/85 hover:text-white transition cursor-pointer"
                title="Dismiss"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Content Area */}
            <div className="p-6 overflow-y-auto space-y-6 text-slate-750 text-sm leading-relaxed">
              
              {/* Error Codes details */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 font-sans space-y-2">
                <div className="flex justify-between items-center border-b border-slate-200/60 pb-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 font-mono">Error Code</span>
                  <span className="text-xs font-mono font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded border border-amber-200">
                    {authError.code}
                  </span>
                </div>
                <div className="pt-1.5">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 font-mono block mb-1">Details</span>
                  <p className="text-xs text-slate-650 font-mono bg-slate-900 text-slate-200 p-2.5 rounded-lg overflow-auto max-h-24 leading-normal">
                    {authError.message}
                  </p>
                </div>
              </div>

              {/* Dynamic Solution logic based on error description */}
              {authError.code === 'auth/unauthorized-domain' ? (
                <div className="space-y-4 animate-fade-in">
                  <div className="border-l-4 border-blue-500 pl-3">
                    <h4 className="font-extrabold text-blue-900 text-sm">Why did this happen?</h4>
                    <p className="text-xs text-slate-600 mt-1">
                      Firebase secure login restricts Google single sign-on requests exclusively to domains you have explicitly greenlisted (whitelisted). Currently, your AI Studio preview web address is not added in your Firebase project.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <h4 className="font-extrabold text-slate-940 text-xs uppercase tracking-wider text-slate-600">How to fix it (3 step process):</h4>
                    <ol className="list-decimal pl-5 space-y-2 text-xs text-slate-700">
                      <li>
                        Go to your <a href="https://console.firebase.google.com/" target="_blank" rel="noopener noreferrer" className="text-blue-600 font-bold hover:underline">Firebase Console</a> and open your project.
                      </li>
                      <li>
                        Navigate to <strong>Authentication</strong> (left sidebar) ➔ <strong>Settings</strong> tab ➔ <strong>Authorized Domains</strong> section.
                      </li>
                      <li>
                        Click <strong>Add domain</strong>, paste the following current domain, and click <strong>Add</strong>:
                        <div className="bg-slate-100 border border-slate-300 p-2 rounded mt-1.5 flex items-center justify-between font-mono font-bold text-slate-900">
                          <span>{window.location.host}</span>
                          <button 
                            type="button" 
                            onClick={() => {
                              navigator.clipboard.writeText(window.location.host);
                              alert('Copied domain to clipboard!');
                            }}
                            className="px-2 py-1 bg-slate-200 hover:bg-slate-300 rounded text-[10px] cursor-pointer"
                          >
                            Copy Domain
                          </button>
                        </div>
                      </li>
                    </ol>
                  </div>

                  <div className="bg-blue-50 border border-blue-150 p-3.5 rounded-xl text-xs text-blue-800 space-y-1">
                    <p className="font-bold">💡 Pro-Tip for Preview environments:</p>
                    <p className="leading-normal">
                      Instead of adding individual temporary domains, you can add <strong>asia-east1.run.app</strong> (or simply <strong>run.app</strong>) in Firebase to automatically authorize all AI Studio preview urls instantly!
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4 animate-fade-in">
                  <div className="border-l-4 border-amber-500 pl-3">
                    <h4 className="font-extrabold text-amber-900 text-sm">Why did this happen?</h4>
                    <p className="text-xs text-slate-600 mt-1">
                      This is generally caused either by browser popup-blocking policies (especially when running inside iframes) or because the domain has not been registered inside your Firebase project's <strong>Authorized Domains</strong>.
                    </p>
                  </div>

                  <div className="space-y-3 pt-2">
                    <h4 className="font-extrabold text-slate-940 text-xs uppercase tracking-wider text-slate-600">Quick troubleshooting checklist:</h4>
                    <ul className="space-y-2.5 text-xs text-slate-700">
                      <li className="flex items-start gap-2">
                        <span className="text-blue-600 font-bold">1.</span>
                        <div>
                          <strong>Check Authorized Domains (Firebase Console):</strong> Ensure that <span className="font-mono bg-slate-100 px-1 py-0.5 rounded text-blue-700 font-bold">{window.location.host}</span> is added under <strong>Firebase Console ➔ Authentication ➔ Settings ➔ Authorized Domains</strong>.
                        </div>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-blue-600 font-bold">2.</span>
                        <div>
                          <strong>Exit the iframe / Slideout Viewer:</strong> Popups inside iframes are strictly blocked by browsers. Click the <strong>"Open in New Tab"</strong> button at the top right of this browser pane and try signing in there.
                        </div>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-blue-600 font-bold">3.</span>
                        <div>
                          <strong>Disable Ad Blockers / Brave Shield:</strong> Third-party blockers might block the authentication callback scripts running inside Firebase popups. Try turning them off temporarily for this tab.
                        </div>
                      </li>
                    </ul>
                  </div>
                </div>
              )}

            </div>

            {/* Footer buttons */}
            <div className="bg-slate-50 p-4 border-t border-slate-200 flex items-center justify-between">
              <a 
                href="https://console.firebase.google.com/" 
                target="_blank" 
                rel="noopener noreferrer" 
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-705 text-xs font-bold rounded-lg transition"
              >
                Go to Firebase Console
              </a>
              <button
                type="button"
                onClick={() => setAuthError(null)}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-black rounded-lg shadow cursor-pointer transition"
              >
                Dismiss & Retry
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cloud Firestore Rules Sync troubleshooter modal */}
      {showSyncErrorDiagnosis && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in" id="firestore-sync-diagnostics-modal">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="bg-gradient-to-r from-indigo-600 to-blue-700 text-white p-6 flex items-start gap-4">
              <div className="p-3 bg-white/20 rounded-xl shrink-0">
                <Database className="h-6 w-6 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-black tracking-tight">Cloud Database Sync Troubleshooter</h3>
                <p className="text-indigo-100 text-xs mt-1 font-medium">
                  We detected that your transactions are failing to save in the cloud. Let's fix this in 2 minutes!
                </p>
              </div>
              <button 
                onClick={() => setShowSyncErrorDiagnosis(false)}
                className="p-1 hover:bg-white/10 rounded-lg text-white/85 hover:text-white transition cursor-pointer"
                title="Dismiss"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Content Area */}
            <div className="p-6 overflow-y-auto space-y-6 text-slate-750 text-sm leading-relaxed">
              
              {/* Error Details */}
              <div className="bg-rose-50 border border-rose-150 rounded-xl p-4 font-sans space-y-2">
                <div className="flex justify-between items-center border-b border-rose-200/60 pb-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-rose-700 font-mono">Error Code</span>
                  <span className="text-xs font-mono font-bold bg-rose-100 text-rose-800 px-2 py-0.5 rounded border border-rose-200">
                    {syncErrorReason?.code || 'permission-denied'}
                  </span>
                </div>
                <div className="pt-1.5">
                  <span className="text-[11px] font-black uppercase tracking-wider text-rose-700 font-mono block mb-1">Error Message</span>
                  <p className="text-xs text-rose-900 font-mono bg-rose-950 text-rose-100 p-2.5 rounded-lg overflow-auto max-h-24 leading-normal">
                    {syncErrorReason?.message || 'Missing or insufficient permissions. This occurs when the Firestore database rules block read or write operations.'}
                  </p>
                </div>
              </div>

              {/* Main troubleshooting instruction */}
              <div className="space-y-4">
                <div className="border-l-4 border-amber-500 pl-3">
                  <h4 className="font-extrabold text-amber-900 text-sm">Why did this happen?</h4>
                  <p className="text-xs text-slate-600 mt-1 leading-normal">
                    You have successfully created your Firestore database in the Firebase Console! However, by default, Firebase initializes standard databases in <strong>"Locked Mode"</strong>, which completely blocks all external reads and writes. To allow your authenticated account to backup and restore billing records, you must publish the secure security rules below.
                  </p>
                </div>

                <div className="space-y-3 pt-2">
                  <h4 className="font-extrabold text-slate-900 text-xs uppercase tracking-wider text-slate-500">Step-by-step Solution:</h4>
                  <ol className="list-decimal pl-5 space-y-3.5 text-xs text-slate-700">
                    <li>
                      Open your <a href="https://console.firebase.google.com/" target="_blank" rel="noopener noreferrer" className="text-blue-600 font-bold hover:underline">Firebase Console</a>, and navigate into your project.
                    </li>
                    <li>
                      In the left-hand menu, select <strong>Firestore Database</strong>.
                    </li>
                    <li>
                      Click on the <strong>Rules</strong> tab at the top of the Firestore screen.
                    </li>
                    <li>
                      Copy the security rules below, paste them into the code editor on that screen, and click <strong>Publish</strong>:
                      
                      <div className="mt-2.5 border border-slate-300 rounded-lg overflow-hidden bg-slate-900 text-slate-200">
                        <div className="bg-slate-800 px-3 py-1.5 border-b border-slate-700 flex justify-between items-center text-[10px] font-mono text-slate-400">
                          <span>firestore.rules</span>
                          <button 
                            type="button" 
                            onClick={() => {
                              const rules = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if false;
    }
    
    function isValidId(id) {
      return id is string && id.size() <= 128 && id.matches('^[a-zA-Z0-9_-]+$');
    }
    
    function isSignedIn() {
      return request.auth != null;
    }

    function isValidUserBackup(data) {
      return data.userId is string
        && data.userId.size() <= 128
        && data.database is map;
    }

    match /backups/{backupDocId} {
      allow read, delete: if isSignedIn() && isValidId(backupDocId);
      allow create, update: if isSignedIn() && isValidId(backupDocId) 
        && isValidUserBackup(request.resource.data);
    }
  }
}`;
                              navigator.clipboard.writeText(rules);
                              alert('Secure Security Rules copied to clipboard!');
                            }}
                            className="px-2 py-1 bg-slate-700 hover:bg-slate-600 rounded selection:bg-none cursor-pointer transition text-slate-200"
                          >
                            Copy Rules Block
                          </button>
                        </div>
                        <pre className="p-3 text-[10.5px] font-mono text-slate-300 overflow-auto max-h-56 select-all scrollbar-thin text-left leading-normal">{`rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if false;
    }
    
    function isValidId(id) {
      return id is string && id.size() <= 128 && id.matches('^[a-zA-Z0-9_-]+$');
    }
    
    function isSignedIn() {
      return request.auth != null;
    }

    function isValidUserBackup(data) {
      return data.userId is string
        && data.userId.size() <= 128
        && data.database is map;
    }

    match /backups/{backupDocId} {
      allow read, delete: if isSignedIn() && isValidId(backupDocId);
      allow create, update: if isSignedIn() && isValidId(backupDocId) 
        && isValidUserBackup(request.resource.data);
    }
  }
}`}</pre>
                      </div>
                    </li>
                  </ol>
                </div>
              </div>

            </div>

            {/* Footer */}
            <div className="bg-slate-50 p-4 border-t border-slate-200 flex items-center justify-between">
              <a 
                href="https://console.firebase.google.com/" 
                target="_blank" 
                rel="noopener noreferrer" 
                className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-705 text-xs font-bold rounded-lg transition"
              >
                Go to Firebase Console
              </a>
              <button
                type="button"
                onClick={() => setShowSyncErrorDiagnosis(false)}
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black rounded-lg shadow cursor-pointer transition"
              >
                Dismiss & Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
