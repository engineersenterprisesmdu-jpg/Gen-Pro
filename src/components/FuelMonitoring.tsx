/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer 
} from 'recharts';
import { AppDatabase, SiteLog, FuelPurchase, Genset } from '../types';
import { 
  Fuel, 
  Plus, 
  Trash2, 
  Edit,
  Calendar, 
  TrendingUp, 
  TrendingDown, 
  AlertTriangle, 
  CheckCircle, 
  Info, 
  Coins, 
  BarChart3, 
  ChevronRight, 
  Database,
  Printer,
  Sliders,
  Filter,
  DollarSign,
  Globe,
  Users,
  Compass,
  MapPin,
  Layers
} from 'lucide-react';
import { formatCurrency, formatMinutesToTime } from '../utils/time';
import { computeGensetFuelHistory, calculateDieselBilledAmount } from '../utils/pricing';

const formatMonthLabel = (monthKey: string) => {
  if (!monthKey) return '';
  const [year, month] = monthKey.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthIdx = parseInt(month, 10) - 1;
  return `${months[monthIdx] || month} ${year}`;
};

const getPreviousMonthKey = (monthKey: string): string => {
  const [yearStr, monthStr] = monthKey.split('-');
  let y = parseInt(yearStr, 10);
  let m = parseInt(monthStr, 10);
  m -= 1;
  if (m < 1) {
    m = 12;
    y -= 1;
  }
  return `${y}-${m.toString().padStart(2, '0')}`;
};

interface FuelCascadingSelectorProps {
  db: AppDatabase;
  isReportMode: boolean;

  // Single-select props (logbook mode)
  selectedDo?: string;
  setSelectedDo?: (val: string) => void;
  selectedClientId?: string;
  setSelectedClientId?: (val: string) => void;
  selectedGensetId?: string;
  setSelectedGensetId?: (val: string) => void;

  // Multi-select/Report props (report mode)
  reportZone?: string;
  setReportZone?: (val: string) => void;
  reportClientId?: string;
  setReportClientId?: (val: string) => void;
  reportGensetIds?: string[];
  setReportGensetIds?: (val: string[]) => void;

  getClientDisplayName: (client: any) => string;
}

function FuelCascadingSelector({
  db,
  isReportMode,
  selectedDo,
  setSelectedDo,
  selectedClientId,
  setSelectedClientId,
  selectedGensetId,
  setSelectedGensetId,
  reportZone,
  setReportZone,
  reportClientId,
  setReportClientId,
  reportGensetIds,
  setReportGensetIds,
  getClientDisplayName,
}: FuelCascadingSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  // Click outside handler for multi-select dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Compute list of unique DO (zones) from all gensets and client records
  const dosList = useMemo(() => {
    const zonesSet = new Set<string>();
    db.gensets.forEach(g => {
      if (g.zoneName) zonesSet.add(g.zoneName);
    });
    db.clients.forEach(c => {
      if (c.zone) zonesSet.add(c.zone);
    });
    return Array.from(zonesSet).sort();
  }, [db.gensets, db.clients]);

  // Handle cascading logic in logbook mode
  const handleLogbookDoChange = (doValue: string) => {
    if (setSelectedDo && setSelectedClientId && setSelectedGensetId) {
      setSelectedDo(doValue);
      const matchingClients = db.clients.filter(c => c.zone === doValue);
      if (matchingClients.length > 0) {
        const firstClient = matchingClients[0];
        setSelectedClientId(firstClient.id);
        const matchingGensets = db.gensets.filter(g => g.clientId === firstClient.id);
        if (matchingGensets.length > 0) {
          setSelectedGensetId(matchingGensets[0].id);
        }
      }
    }
  };

  const handleLogbookClientChange = (clientIdValue: string) => {
    if (setSelectedClientId && setSelectedGensetId) {
      setSelectedClientId(clientIdValue);
      const matchingGensets = db.gensets.filter(g => g.clientId === clientIdValue);
      if (matchingGensets.length > 0) {
        setSelectedGensetId(matchingGensets[0].id);
      }
    }
  };

  // Handle cascading logic in report mode
  const handleReportDoChange = (doValue: string) => {
    if (setReportZone && setReportClientId && setReportGensetIds) {
      setReportZone(doValue);
      // Auto-narrow client selection
      if (doValue === 'all') {
        setReportClientId('all');
      } else {
        const matchingClients = db.clients.filter(c => c.zone === doValue);
        // If the current client doesn't belong to the selected division, reset client filter to 'all'
        const currentClientBelongs = matchingClients.some(c => c.id === reportClientId);
        if (!currentClientBelongs) {
          setReportClientId('all');
        }
      }
      // Always reset sites to 'all' on higher level change to ensure safety
      setReportGensetIds(['all']);
    }
  };

  const handleReportClientChange = (clientIdValue: string) => {
    if (setReportClientId && setReportGensetIds) {
      setReportClientId(clientIdValue);
      // Always reset sites to 'all' on client change to prevent mismatched views
      setReportGensetIds(['all']);
    }
  };

  // Filter clients based on selected DO / Division
  const filteredClients = useMemo(() => {
    if (isReportMode) {
      if (reportZone === 'all') return db.clients;
      return db.clients.filter(c => c.zone === reportZone);
    } else {
      if (!selectedDo) return db.clients;
      return db.clients.filter(c => c.zone === selectedDo);
    }
  }, [db.clients, isReportMode, reportZone, selectedDo]);

  // Filter gensets based on selected Client / DO
  const filteredGensets = useMemo(() => {
    if (isReportMode) {
      let gensets = db.gensets;
      if (reportZone !== 'all') {
        gensets = gensets.filter(g => {
          const client = db.clients.find(c => c.id === g.clientId);
          return g.zoneName === reportZone || client?.zone === reportZone;
        });
      }
      if (reportClientId !== 'all') {
        gensets = gensets.filter(g => g.clientId === reportClientId);
      }
      return gensets;
    } else {
      if (!selectedClientId) {
        const clientIds = filteredClients.map(c => c.id);
        return db.gensets.filter(g => clientIds.includes(g.clientId));
      }
      return db.gensets.filter(g => g.clientId === selectedClientId);
    }
  }, [db.gensets, isReportMode, reportZone, reportClientId, selectedClientId, filteredClients]);

  // Filtered list of gensets for search in Report site dropdown
  const searchedGensets = useMemo(() => {
    if (!searchQuery) return filteredGensets;
    return filteredGensets.filter(g => {
      const site = (db.sites || []).find(s => s.id === g.siteId);
      const siteNameStr = site?.name || (g as any).siteName || g.name || '';
      return siteNameStr.toLowerCase().includes(searchQuery.toLowerCase());
    });
  }, [filteredGensets, searchQuery]);

  // Group searched gensets by Division Office (zoneName) for display
  const groupedGensets = useMemo(() => {
    const zonesMap: { [zone: string]: typeof db.gensets } = {};
    searchedGensets.forEach(g => {
      const z = g.zoneName || db.clients.find(c => c.id === g.clientId)?.zone || 'Other / General';
      if (!zonesMap[z]) zonesMap[z] = [];
      zonesMap[z].push(g);
    });
    return zonesMap;
  }, [searchedGensets, db.clients]);

  // Client display names for the dropdown list, disambiguated if necessary
  const clientOptions = useMemo(() => {
    return filteredClients.map(c => ({
      id: c.id,
      displayName: getClientDisplayName(c),
    })).sort((a, b) => a.displayName.localeCompare(b.displayName));
  }, [filteredClients, getClientDisplayName]);

  return (
    <>
      {/* 1. Division Selector */}
      <div className="space-y-1">
        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
          {isReportMode ? 'Division Office (D.O)' : '1. Division Office (D.O)'}
        </label>
        <div className="relative">
          <Compass className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
          <select
            value={isReportMode ? reportZone : selectedDo}
            onChange={(e) => isReportMode ? handleReportDoChange(e.target.value) : handleLogbookDoChange(e.target.value)}
            className="w-full text-xs font-extrabold rounded-lg border border-slate-200 pl-8 pr-2.5 py-2.5 text-slate-800 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer shadow-xxs h-[40px]"
          >
            {isReportMode && <option value="all">All Divisions Consolidated</option>}
            {dosList.map(d => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
      </div>

      {/* 2. Client Selector */}
      <div className="space-y-1">
        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
          {isReportMode ? 'Client Particulars' : '2. Client Particulars'}
        </label>
        <div className="relative">
          <Users className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
          <select
            value={isReportMode ? reportClientId : selectedClientId}
            onChange={(e) => isReportMode ? handleReportClientChange(e.target.value) : handleLogbookClientChange(e.target.value)}
            className="w-full text-xs font-extrabold rounded-lg border border-slate-200 pl-8 pr-2.5 py-2.5 text-slate-800 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer shadow-xxs h-[40px]"
          >
            {isReportMode && <option value="all">All Clients</option>}
            {clientOptions.map(c => (
              <option key={c.id} value={c.id}>{c.displayName}</option>
            ))}
          </select>
        </div>
      </div>

      {/* 3. Site Selector */}
      <div className="space-y-1">
        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
          {isReportMode ? 'Generator Site' : '3. Active Generator Site'}
        </label>
        {isReportMode ? (
          <div ref={dropdownRef} className="relative">
            <button
              type="button"
              onClick={() => setIsOpen(!isOpen)}
              className="w-full text-left text-xs font-extrabold pl-8 pr-2.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 cursor-pointer flex justify-between items-center h-[40px] focus:outline-none focus:ring-1 focus:ring-amber-500 shadow-xxs relative"
            >
              <MapPin className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-amber-500 pointer-events-none" />
              <span className="truncate flex items-center gap-1.5">
                {!reportGensetIds || reportGensetIds.includes('all') ? (
                  <span>All Sites Consolidated</span>
                ) : reportGensetIds.length === 1 ? (
                  <span>{db.gensets.find(g => g.id === reportGensetIds[0])?.siteName || reportGensetIds[0]}</span>
                ) : (
                  <span>{reportGensetIds.length} Sites Selected</span>
                )}
              </span>
              <span className="text-slate-400 text-[10px]">▼</span>
            </button>

            {isOpen && (
              <div className="absolute left-0 mt-1 w-80 bg-white border border-slate-200 rounded-lg shadow-lg z-50 p-2.5 space-y-2">
                <input
                  type="text"
                  placeholder="Search sites..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full text-xs p-1.5 border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
                <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                  <label className="flex items-center gap-2 p-1.5 hover:bg-slate-50 rounded cursor-pointer text-xs font-bold text-slate-700 border-b border-slate-100 pb-2">
                    <input
                      type="checkbox"
                      checked={!reportGensetIds || reportGensetIds.includes('all')}
                      onChange={() => {
                        if (setReportGensetIds) {
                          setReportGensetIds(['all']);
                        }
                      }}
                      className="rounded border-slate-300 text-amber-500 focus:ring-amber-500 h-3.5 w-3.5"
                    />
                    <Globe className="h-3.5 w-3.5 text-slate-400" />
                    <span>All Sites Consolidated</span>
                  </label>

                  {(Object.entries(groupedGensets) as [string, Genset[]][]).map(([zName, gensets]) => (
                    <div key={zName} className="space-y-1">
                      <div className="text-[9px] font-black uppercase text-slate-400 px-1 flex items-center gap-1 border-b border-slate-100 pb-0.5 bg-slate-50/50 py-0.5 rounded">
                        <Compass className="h-3 w-3 text-slate-400" />
                        <span>Division: {zName}</span>
                      </div>
                      <div className="space-y-0.5 pl-1.5">
                        {gensets.map(g => {
                          const isChecked = reportGensetIds && reportGensetIds.includes(g.id);
                          const clientObj = db.clients.find(c => c.id === g.clientId);
                          const clientName = clientObj ? getClientDisplayName(clientObj) : 'Client';
                          return (
                            <label key={g.id} className="flex items-center gap-2 p-1 hover:bg-slate-50 rounded cursor-pointer text-xs font-semibold text-slate-600">
                              <input
                                type="checkbox"
                                checked={isChecked && (!reportGensetIds || !reportGensetIds.includes('all'))}
                                disabled={reportGensetIds && reportGensetIds.includes('all')}
                                onChange={() => {
                                  if (setReportGensetIds && reportGensetIds) {
                                    if (reportGensetIds.includes('all')) {
                                      setReportGensetIds([g.id]);
                                    } else if (isChecked) {
                                      const updated = reportGensetIds.filter(id => id !== g.id);
                                      setReportGensetIds(updated.length === 0 ? ['all'] : updated);
                                    } else {
                                      setReportGensetIds([...reportGensetIds, g.id]);
                                    }
                                  }
                                }}
                                className="rounded border-slate-300 text-amber-500 focus:ring-amber-500 h-3.5 w-3.5"
                              />
                              <span className="truncate flex flex-col leading-tight">
                                <span className="text-slate-800 font-extrabold text-[11px]">{g.siteName}</span>
                                <span className="text-[9px] text-slate-400 font-medium">DO: {zName} | {clientName} | {g.capacity}</span>
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-slate-100 text-[10px]">
                  <button
                    type="button"
                    onClick={() => {
                      if (setReportGensetIds) {
                        setReportGensetIds(['all']);
                        setSearchQuery('');
                      }
                    }}
                    className="text-amber-600 font-bold hover:underline"
                  >
                    Reset to All
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="bg-slate-900 text-white font-bold px-2 py-1 rounded hover:bg-slate-800 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="relative">
            <MapPin className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
            <select
              value={selectedGensetId}
              onChange={(e) => setSelectedGensetId && setSelectedGensetId(e.target.value)}
              className="w-full text-xs font-extrabold rounded-lg border border-slate-200 pl-8 pr-2.5 py-2.5 text-slate-800 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer shadow-xxs h-[40px]"
            >
              {filteredGensets.map(g => (
                <option key={g.id} value={g.id}>{g.siteName} ({g.capacity})</option>
              ))}
            </select>
          </div>
        )}
      </div>
    </>
  );
}

interface FuelMonitoringProps {
  db: AppDatabase;
  onUpdateDb: (updater: (prev: AppDatabase) => AppDatabase) => void;
  selectedMonth: string; // YYYY-MM
  setSelectedMonth: (month: string) => void;
}

export default function FuelMonitoring({
  db,
  onUpdateDb,
  selectedMonth,
  setSelectedMonth
}: FuelMonitoringProps) {
  // Disambiguate client display names everywhere they appear (automatically append the client's Division/Zone in parentheses if there is any ambiguity)
  const getClientDisplayName = useCallback((client: any): string => {
    if (!client) return '';
    const baseName = client.name.split(',')[0].trim();
    // Check if there is another client with the same base name (ignoring case)
    const isAmbiguous = db.clients.some(c => c.id !== client.id && c.name.split(',')[0].trim().toLowerCase() === baseName.toLowerCase());
    if (isAmbiguous && client.zone) {
      return `${baseName} (${client.zone})`;
    }
    return baseName;
  }, [db.clients]);

  // Tabs: 'logbook' (Fuel Data Log), 'report' (Fuel Log Report)
  const [activeTab, setActiveTab] = useState<'logbook' | 'report'>('logbook');

  // Refill history view period filter: 'month' (Selected Month) or 'year' (Financial Year)
  const [refillHistoryPeriod, setRefillHistoryPeriod] = useState<'month' | 'year'>('month');

  // Selected site for Fuel Data Log
  const [selectedGensetId, setSelectedGensetId] = useState<string>(() => {
    return db.gensets[0]?.id || '';
  });

  // States for cascading site picker in Fuel Data Log
  const [selectedDoFuel, setSelectedDoFuel] = useState<string>(() => {
    const g = db.gensets[0];
    const cl = g ? db.clients.find(c => c.id === g.clientId) : null;
    return cl?.zone || '';
  });

  const [selectedClientIdFuel, setSelectedClientIdFuel] = useState<string>(() => {
    const g = db.gensets[0];
    return g?.clientId || '';
  });

  // Report filters
  const [reportGensetIds, setReportGensetIds] = useState<string[]>(['all']);

  const [reportClientId, setReportClientId] = useState<string>('all'); // 'all' or specific clientId
  const [reportZone, setReportZone] = useState<string>('all'); // 'all' or specific zone/subzone
  const [reportGroupId, setReportGroupId] = useState<string>('all');
  const [reportPeriodType, setReportPeriodType] = useState<'financial-year' | 'custom'>('financial-year');
  const [reportFinancialYear, setReportFinancialYear] = useState<number>(2026);
  const [reportStartMonth, setReportStartMonth] = useState<string>('2026-04');
  const [reportEndMonth, setReportEndMonth] = useState<string>('2027-03');

  // Form states for adding fuel purchase
  const [purDate, setPurDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [purQuantity, setPurQuantity] = useState<string>('');
  const [purRate, setPurRate] = useState<string>('');
  const [purTank, setPurTank] = useState<'Main' | 'External'>('Main');
  const [purInvoiceNo, setPurInvoiceNo] = useState<string>('');
  const [purVendor, setPurVendor] = useState<string>('');
  const [purLoggedBy, setPurLoggedBy] = useState<string>('Admin');

  // Form states for editing fuel purchase
  const [editingPurchase, setEditingPurchase] = useState<FuelPurchase | null>(null);
  const [editDate, setEditDate] = useState<string>('');
  const [editQuantity, setEditQuantity] = useState<string>('');
  const [editRate, setEditRate] = useState<string>('');
  const [editTank, setEditTank] = useState<'Main' | 'External'>('Main');
  const [editInvoiceNo, setEditInvoiceNo] = useState<string>('');
  const [editVendor, setEditVendor] = useState<string>('');
  const [editLoggedBy, setEditLoggedBy] = useState<string>('');

  // Dynamic system years calculation
  const systemYears = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const years = new Set<number>();
    
    // Default range: current year - 2 to current year + 2
    for (let y = currentYear - 2; y <= currentYear + 2; y++) {
      years.add(y);
    }

    // Add any years present in site logs
    db.siteLogs.forEach(l => {
      if (l.monthKey) {
        const y = parseInt(l.monthKey.split('-')[0], 10);
        if (!isNaN(y)) {
          years.add(y);
        }
      }
    });

    return Array.from(years).sort((a, b) => a - b);
  }, [db.siteLogs]);



  // Compute list of unique DO (zones) from all client records
  const dosList = useMemo(() => {
    const zones = new Set(db.clients.map(c => c.zone).filter(Boolean));
    return Array.from(zones).sort();
  }, [db.clients]);

  // Sync selections when selectedGensetId changes
  useEffect(() => {
    if (selectedGensetId) {
      const g = db.gensets.find(x => x.id === selectedGensetId);
      if (g) {
        const cl = db.clients.find(c => c.id === g.clientId);
        if (cl) {
          if (cl.zone && cl.zone !== selectedDoFuel) {
            setSelectedDoFuel(cl.zone);
          }
          if (cl.id !== selectedClientIdFuel) {
            setSelectedClientIdFuel(cl.id);
          }
        }
      }
    }
  }, [selectedGensetId, db.gensets, db.clients]);

  // Filter clients based on selected DO
  const filteredClientsFuel = useMemo(() => {
    if (!selectedDoFuel) return db.clients;
    return db.clients.filter(c => c.zone === selectedDoFuel);
  }, [db.clients, selectedDoFuel]);

  // Filter gensets based on selected Client
  const filteredGensetsFuel = useMemo(() => {
    if (!selectedClientIdFuel) {
      const clientIds = filteredClientsFuel.map(c => c.id);
      return db.gensets.filter(g => clientIds.includes(g.clientId));
    }
    return db.gensets.filter(g => g.clientId === selectedClientIdFuel);
  }, [db.gensets, selectedClientIdFuel, filteredClientsFuel]);

  const handleDoChange = (doValue: string) => {
    setSelectedDoFuel(doValue);
    const clients = db.clients.filter(c => c.zone === doValue);
    if (clients.length > 0) {
      setSelectedClientIdFuel(clients[0].id);
      const gensets = db.gensets.filter(g => g.clientId === clients[0].id);
      if (gensets.length > 0) {
        setSelectedGensetId(gensets[0].id);
      }
    }
  };

  const handleClientChange = (clientIdValue: string) => {
    setSelectedClientIdFuel(clientIdValue);
    const gensets = db.gensets.filter(g => g.clientId === clientIdValue);
    if (gensets.length > 0) {
      setSelectedGensetId(gensets[0].id);
    }
  };

  const activeGenset = useMemo(() => {
    return db.gensets.find(g => g.id === selectedGensetId) || db.gensets[0] || null;
  }, [db.gensets, selectedGensetId]);

  const activeClient = useMemo(() => {
    if (!activeGenset) return null;
    return db.clients.find(c => c.id === activeGenset.clientId) || null;
  }, [db.clients, activeGenset]);

  // Months list for the selected financial year (April Year to March Year+1)
  const financialYearMonths = useMemo(() => {
    const year = reportFinancialYear;
    return [
      { key: `${year}-04`, label: `Apr ${year}` },
      { key: `${year}-05`, label: `May ${year}` },
      { key: `${year}-06`, label: `Jun ${year}` },
      { key: `${year}-07`, label: `Jul ${year}` },
      { key: `${year}-08`, label: `Aug ${year}` },
      { key: `${year}-09`, label: `Sep ${year}` },
      { key: `${year}-10`, label: `Oct ${year}` },
      { key: `${year}-11`, label: `Nov ${year}` },
      { key: `${year}-12`, label: `Dec ${year}` },
      { key: `${year + 1}-01`, label: `Jan ${year + 1}` },
      { key: `${year + 1}-02`, label: `Feb ${year + 1}` },
      { key: `${year + 1}-03`, label: `Mar ${year + 1}` },
    ];
  }, [reportFinancialYear]);

  // Fetch report period month keys
  const reportPeriodMonthKeys = useMemo(() => {
    if (reportPeriodType === 'financial-year') {
      return financialYearMonths.map(m => m.key);
    }
    // Custom period calculation
    const list: string[] = [];
    const [startY, startM] = reportStartMonth.split('-').map(Number);
    const [endY, endM] = reportEndMonth.split('-').map(Number);
    
    let curY = startY;
    let curM = startM;
    while (curY < endY || (curY === endY && curM <= endM)) {
      const mStr = String(curM).padStart(2, '0');
      list.push(`${curY}-${mStr}`);
      curM++;
      if (curM > 12) {
        curM = 1;
        curY++;
      }
    }
    return list;
  }, [reportPeriodType, financialYearMonths, reportStartMonth, reportEndMonth]);

  // Extract unique zones from DGs/Clients for filtering
  const uniqueZonesList = useMemo(() => {
    const zonesSet = new Set<string>();
    db.gensets.forEach(g => {
      if (g.zoneName) zonesSet.add(g.zoneName);
    });
    db.clients.forEach(c => {
      if (c.zone) zonesSet.add(c.zone);
    });
    return Array.from(zonesSet);
  }, [db.gensets, db.clients]);

  // Formatted date string (e.g. "24 Jun")
  const formatDateDayMonth = (dateStr: string) => {
    if (!dateStr) return '';
    const parts = dateStr.split('-');
    if (parts.length < 3) return dateStr;
    const day = parseInt(parts[2], 10);
    const monthIndex = parseInt(parts[1], 10) - 1;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${day} ${months[monthIndex]}`;
  };

  // Log Book monthly running minutes
  const getMonthlyRunningMinutes = (gensetId: string, monthKey: string): number => {
    const g = db.gensets.find(x => x.id === gensetId);
    const siteId = g?.siteId;
    const log = db.siteLogs.find(l => (siteId && l.siteId === siteId && l.monthKey === monthKey) || (l.gensetId === gensetId && l.monthKey === monthKey));
    if (!log || log.isNilSubmission) return 0;
    return log.entries?.reduce((sum, e) => sum + e.durationMinutes, 0) || 0;
  };

  // Billed amount calculation exactly matching BillingSheet.tsx structure
  const getBilledAmountForSiteMonth = (g: Genset, monthKey: string): number => {
    return calculateDieselBilledAmount(db, g, monthKey).grandTotal;
  };

  // Calculate site-wise month-wise details
  const getSiteMonthDetails = (g: Genset, monthKey: string) => {
    const history = computeGensetFuelHistory(db, g, monthKey);
    const calc = history.get(monthKey);
    if (calc) {
      return {
        monthKey,
        openingStock: calc.openingStock,
        fuelAdded: calc.fuelAdded,
        totalAddedCost: calc.totalAddedCost,
        totalStock: calc.totalStockQty,
        closingStock: calc.closingStock,
        fuelUsed: calc.fuelUsed,
        avgRate: calc.weightedAvgCost,
        fuelCostValue: calc.costOfFuelUsed,
        runningMinutes: calc.runningMinutes,
        runningHoursDec: calc.runningHoursDec,
        actualConsumptionRate: calc.actualConsumptionRate,
        agreedConsumptionRate: calc.agreedConsumptionRate,
        billedAmount: calc.billedAmount,
        hasDiscrepancy: calc.hasDiscrepancy,
        openingStockValue: calc.openingStockValue,
        fuelClosingStockValue: calc.fuelClosingStockValue
      };
    }
    return {
      monthKey,
      openingStock: 0,
      fuelAdded: 0,
      totalAddedCost: 0,
      totalStock: 0,
      closingStock: 0,
      fuelUsed: 0,
      avgRate: 0,
      fuelCostValue: 0,
      runningMinutes: 0,
      runningHoursDec: 0,
      actualConsumptionRate: 0,
      agreedConsumptionRate: g.dieselQuantityPerHour,
      billedAmount: 0,
      hasDiscrepancy: false,
      openingStockValue: 0,
      fuelClosingStockValue: 0
    };
  };

  // TANK LEVELS & SPECS FOR SELECTED SITE (Active Data Log screen)
  const gensetStats = useMemo(() => {
    if (!activeGenset) return null;

    // We can fetch today's logged running hours from the siteLogs' entries that match today's date
    const todayStr = new Date().toISOString().split('T')[0];
    const curMonthKey = todayStr.substring(0, 7);
    const log = db.siteLogs.find(l => (activeGenset.siteId && l.siteId === activeGenset.siteId && l.monthKey === curMonthKey) || (l.gensetId === activeGenset.id && l.monthKey === curMonthKey));
    
    let hoursToday = 0;
    if (log && log.entries) {
      const todayEntries = log.entries.filter(e => e.date === todayStr);
      const todayMins = todayEntries.reduce((sum, e) => sum + e.durationMinutes, 0);
      hoursToday = todayMins / 60;
    }

    // Refill history for this active month
    const activeMonthLog = db.siteLogs.find(l => (activeGenset.siteId && l.siteId === activeGenset.siteId && l.monthKey === selectedMonth) || (l.gensetId === activeGenset.id && l.monthKey === selectedMonth));
    const monthPurchases = activeMonthLog?.fuelPurchases || [];
    const mainAdded = monthPurchases.filter(p => p.tank === 'Main').reduce((sum, p) => sum + p.quantity, 0);
    const extAdded = monthPurchases.filter(p => p.tank === 'External').reduce((sum, p) => sum + p.quantity, 0);

    const selMonthDetails = getSiteMonthDetails(activeGenset, selectedMonth);

    // Main tank and External tank current volumes generated from actual log stock
    const mainCapacity = activeGenset.mainTankCapacity || 500;
    const mainVolume = activeMonthLog 
      ? Math.max(0, selMonthDetails.openingStock + mainAdded - selMonthDetails.fuelUsed) 
      : 0;
    const mainPercentage = Math.min(100, Math.round((mainVolume / mainCapacity) * 100));
    const mainHrsRemaining = activeGenset.dieselQuantityPerHour > 0 ? (mainVolume / activeGenset.dieselQuantityPerHour) : 0;

    const hasExternalTank = activeGenset.hasExternalTank !== false;
    const extCapacity = hasExternalTank ? (activeGenset.externalTankCapacity || 200) : 0;
    const extVolume = hasExternalTank 
      ? (activeMonthLog ? extAdded : 0) 
      : 0;
    const extPercentage = extCapacity > 0 ? Math.min(100, Math.round((extVolume / extCapacity) * 100)) : 0;
    const extHrsRemaining = activeGenset.dieselQuantityPerHour > 0 ? (extVolume / activeGenset.dieselQuantityPerHour) : 0;

    const totalAvailable = mainVolume + extVolume;
    const estRunTime = activeGenset.dieselQuantityPerHour > 0 ? (totalAvailable / activeGenset.dieselQuantityPerHour) : 0;

    // Chronologically sorted purchases depending on selection (selected month vs financial year)
    let refillHistory: any[] = [];
    if (refillHistoryPeriod === 'month') {
      const sortedPurchases = [...monthPurchases].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      let runningLevel = selMonthDetails.openingStock;
      refillHistory = sortedPurchases.map((pur) => {
        const before = runningLevel;
        const after = runningLevel + pur.quantity;
        runningLevel = after; // update for next filling

        return {
          ...pur,
          before,
          after
        };
      }).reverse(); // Latest refill at the top!
    } else {
      // For financial year wise - calculate running level month by month to preserve correct before/after states
      const allPurchasesMapped: any[] = [];
      financialYearMonths.forEach(m => {
        const mLog = db.siteLogs.find(l => (activeGenset.siteId && l.siteId === activeGenset.siteId && l.monthKey === m.key) || (l.gensetId === activeGenset.id && l.monthKey === m.key));
        const mPurchases = mLog?.fuelPurchases || [];
        if (mPurchases.length > 0) {
          const mDetails = getSiteMonthDetails(activeGenset, m.key);
          const sortedM = [...mPurchases].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
          let runningLevel = mDetails.openingStock;
          sortedM.forEach(pur => {
            const before = runningLevel;
            const after = runningLevel + pur.quantity;
            runningLevel = after;
            allPurchasesMapped.push({
              ...pur,
              before,
              after
            });
          });
        }
      });
      // Sort combined purchases of the entire year by date (latest first)
      refillHistory = allPurchasesMapped.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }

    // Consumption analysis: Actual consumption (average actual per hour) vs Agreed consumption (from contract)
    // Compute average actual monthly consumption for the selected site's financial year
    // "the average shall be calculated based on the actual monthly consumption i.e. if for April it is 3.6 L/hr, May 3.4 L/hr... take the average adding and dividing"
    const activeMonthsRates: number[] = [];
    financialYearMonths.forEach(m => {
      const details = getSiteMonthDetails(activeGenset, m.key);
      if (details.runningHoursDec > 0 && details.fuelUsed > 0) {
        activeMonthsRates.push(details.actualConsumptionRate);
      }
    });
    
    // Average of monthly averages
    const averageActualHourlyRate = activeMonthsRates.length > 0 
      ? (activeMonthsRates.reduce((sum, val) => sum + val, 0) / activeMonthsRates.length)
      : selMonthDetails.actualConsumptionRate; // fallback to selected month

    return {
      hoursToday,
      mainVolume,
      mainCapacity,
      mainPercentage,
      mainHrsRemaining,
      extVolume,
      extCapacity,
      extPercentage,
      extHrsRemaining,
      hasExternalTank,
      totalAvailable,
      estRunTime,
      refillHistory,
      actualConsumptionRate: selMonthDetails.actualConsumptionRate,
      averageActualHourlyRate,
      agreedConsumptionRate: activeGenset.dieselQuantityPerHour,
      selMonthDetails,
      mainAdded,
      extAdded
    };
  }, [activeGenset, db.siteLogs, selectedMonth, financialYearMonths, refillHistoryPeriod]);

  // CONSOLIDATED AUDIT REPORT DATA
  const reportData = useMemo(() => {
    // Filter gensets matching filters
    const filteredGensets = db.gensets.filter(g => {
      const client = db.clients.find(c => c.id === g.clientId);
      const matchesSite = reportGensetIds.includes('all') || reportGensetIds.includes(g.id);
      const matchesClient = reportClientId === 'all' || g.clientId === reportClientId;
      const matchesZone = reportZone === 'all' || g.zoneName === reportZone || client?.zone === reportZone;
      const matchesGroup = reportGroupId === 'all' || 
                           (reportGroupId === 'ungrouped' && !g.groupId) || 
                           g.groupId === reportGroupId;
      return matchesSite && matchesClient && matchesZone && matchesGroup;
    });

    // Compile rows for each month in period
    const rows = reportPeriodMonthKeys.map(mKey => {
      let openingStock = 0;
      let fuelAdded = 0;
      let totalAddedCost = 0;
      let closingStock = 0;
      let fuelUsed = 0;
      let fuelCostValue = 0;
      let runningMinutes = 0;
      let billedAmount = 0;
      let hasDiscrepancy = false;

      filteredGensets.forEach(g => {
        const details = getSiteMonthDetails(g, mKey);
        openingStock += details.openingStock;
        fuelAdded += details.fuelAdded;
        totalAddedCost += details.totalAddedCost;
        closingStock += details.closingStock;
        fuelUsed += details.fuelUsed;
        fuelCostValue += details.fuelCostValue;
        runningMinutes += details.runningMinutes;
        billedAmount += details.billedAmount;
        if (details.hasDiscrepancy) {
          hasDiscrepancy = true;
        }
      });

      const runningHoursDec = runningMinutes / 60;
      const actualConsumptionRate = runningHoursDec > 0 ? (fuelUsed / runningHoursDec) : 0;
      const avgRate = fuelAdded > 0 ? (totalAddedCost / fuelAdded) : 0;

      return {
        monthKey: mKey,
        openingStock,
        fuelAdded,
        totalAddedCost,
        totalStock: openingStock + fuelAdded,
        closingStock,
        fuelUsed,
        avgRate,
        fuelCostValue,
        runningMinutes,
        runningHoursDec,
        actualConsumptionRate,
        billedAmount,
        hasDiscrepancy
      };
    });

    // Grand aggregates
    let totalOpening = rows[0]?.openingStock ?? 0;
    let totalClosing = rows[rows.length - 1]?.closingStock ?? 0;
    let totalAdded = rows.reduce((sum, r) => sum + r.fuelAdded, 0);
    let totalAddedCost = rows.reduce((sum, r) => sum + r.totalAddedCost, 0);
    let totalUsed = rows.reduce((sum, r) => sum + r.fuelUsed, 0);
    let totalUsedCost = rows.reduce((sum, r) => sum + r.fuelCostValue, 0);
    let totalMinutes = rows.reduce((sum, r) => sum + r.runningMinutes, 0);
    let totalBilled = rows.reduce((sum, r) => sum + r.billedAmount, 0);

    const overallAverageRate = totalAdded > 0 ? (totalAddedCost / totalAdded) : 0;
    const overallRunningHoursDec = totalMinutes / 60;
    const overallActualConsumption = overallRunningHoursDec > 0 ? (totalUsed / overallRunningHoursDec) : 0;
    const profitLossDiff = totalBilled - totalUsedCost;

    return {
      rows,
      totalOpening,
      totalClosing,
      totalAdded,
      totalAddedCost,
      totalUsed,
      totalUsedCost,
      totalMinutes,
      totalBilled,
      overallAverageRate,
      overallActualConsumption,
      profitLossDiff,
      filteredGensetsCount: filteredGensets.length
    };
  }, [db, reportGensetIds, reportClientId, reportZone, reportGroupId, reportPeriodMonthKeys]);

  // Per-site P&L breakdown
  const perSitePLBreakdown = useMemo(() => {
    const activeGensets = db.gensets.filter(g => {
      const client = db.clients.find(c => c.id === g.clientId);
      const matchesSite = reportGensetIds.includes('all') || reportGensetIds.includes(g.id);
      const matchesClient = reportClientId === 'all' || g.clientId === reportClientId;
      const matchesZone = reportZone === 'all' || g.zoneName === reportZone || client?.zone === reportZone;
      const matchesGroup = reportGroupId === 'all' || 
                           (reportGroupId === 'ungrouped' && !g.groupId) || 
                           g.groupId === reportGroupId;
      return matchesSite && matchesClient && matchesZone && matchesGroup;
    });

    const breakdown = activeGensets.map(g => {
      let fuelUsed = 0;
      let costOfFuelUsed = 0;
      let billedRevenue = 0;

      reportPeriodMonthKeys.forEach(mKey => {
        const details = getSiteMonthDetails(g, mKey);
        fuelUsed += details.fuelUsed;
        costOfFuelUsed += details.fuelCostValue;
        billedRevenue += details.billedAmount;
      });

      const marginRupees = billedRevenue - costOfFuelUsed;
      const marginPercent = billedRevenue > 0 ? (marginRupees / billedRevenue) * 100 : 0;

      return {
        genset: g,
        fuelUsed,
        costOfFuelUsed,
        billedRevenue,
        marginRupees,
        marginPercent
      };
    });

    // Sort descending by margin Rupees
    return breakdown.sort((a, b) => b.marginRupees - a.marginRupees);
  }, [db, reportGensetIds, reportClientId, reportZone, reportGroupId, reportPeriodMonthKeys]);

  // Chart data calculation
  const chartData = useMemo(() => {
    return reportData.rows.map(r => ({
      name: formatMonthLabel(r.monthKey),
      'Billed Revenue (₹)': Math.round(r.billedAmount),
      'Cost of Fuel Used (₹)': Math.round(r.fuelCostValue),
    }));
  }, [reportData.rows]);

  // Handle Form Submission of new Refill purchase
  const handleAddRefill = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGensetId) {
      alert('Please select a generator site first.');
      return;
    }
    const qty = parseFloat(purQuantity);
    const rate = parseFloat(purRate);

    if (isNaN(qty) || qty <= 0 || isNaN(rate) || rate <= 0) {
      alert('Please enter valid quantities and rates.');
      return;
    }

    // Determine monthKey from date
    const [y, m] = purDate.split('-');
    const mKey = `${y}-${m}`;

    const newPurchase: FuelPurchase = {
      id: `pur-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      date: purDate,
      quantity: qty,
      rate: rate,
      tank: purTank,
      invoiceNo: purInvoiceNo || 'N/A',
      supplier: purVendor || 'IOC Dealer',
      loggedBy: purLoggedBy || 'Operator'
    };

    onUpdateDb(prev => {
      const existingLogIdx = prev.siteLogs.findIndex(l => l.gensetId === selectedGensetId && l.monthKey === mKey);
      const updatedLogs = [...prev.siteLogs];

      if (existingLogIdx === -1) {
        // Look up previous month closing stock
        const prevMonthKey = getPreviousMonthKey(mKey);
        const prevLog = prev.siteLogs.find(l => l.gensetId === selectedGensetId && l.monthKey === prevMonthKey);
        const openingStock = prevLog?.fuelClosingStock ?? 0;

        // Create brand new log with defaults
        updatedLogs.push({
          id: `${selectedGensetId}-${mKey}`,
          gensetId: selectedGensetId,
          monthKey: mKey,
          startMeter: '0.0',
          endMeter: '0.0',
          entries: [],
          fuelOpeningStock: openingStock,
          fuelPurchases: [newPurchase]
        });
      } else {
        const log = { ...updatedLogs[existingLogIdx] };
        const prevPurchases = log.fuelPurchases || [];
        log.fuelPurchases = [...prevPurchases, newPurchase];
        updatedLogs[existingLogIdx] = log;
      }

      return {
        ...prev,
        siteLogs: updatedLogs
      };
    });

    // Reset inputs
    setPurQuantity('');
    setPurRate('');
    setPurInvoiceNo('');
    setPurVendor('');
    alert('Refill purchase logged successfully into current month records!');
  };

  // Delete Purchase refill action
  const handleDeleteRefill = (purId: string) => {
    if (!window.confirm('Are you sure you want to remove this fuel refill entry?')) {
      return;
    }

    onUpdateDb(prev => {
      const existingLogIdx = prev.siteLogs.findIndex(l => (l.fuelPurchases || []).some(p => p.id === purId));
      if (existingLogIdx === -1) return prev;

      const updatedLogs = [...prev.siteLogs];
      const log = { ...updatedLogs[existingLogIdx] };
      const targetPurchase = (log.fuelPurchases || []).find(p => p.id === purId);
      const subQty = targetPurchase ? targetPurchase.quantity : 0;
      
      log.fuelPurchases = (log.fuelPurchases || []).filter(p => p.id !== purId);
      
      updatedLogs[existingLogIdx] = log;

      return {
        ...prev,
        siteLogs: updatedLogs
      };
    });
  };

  // Start Editing Purchase
  const handleStartEdit = (pur: FuelPurchase) => {
    setEditingPurchase(pur);
    setEditDate(pur.date);
    setEditQuantity(String(pur.quantity));
    setEditRate(String(pur.rate));
    setEditTank(pur.tank as 'Main' | 'External');
    setEditInvoiceNo(pur.invoiceNo || '');
    setEditVendor(pur.supplier || '');
    setEditLoggedBy(pur.loggedBy || '');
  };

  // Save Edited Purchase
  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPurchase) return;

    const qty = parseFloat(editQuantity);
    const rate = parseFloat(editRate);

    if (isNaN(qty) || qty <= 0) {
      alert('Please enter a valid quantity.');
      return;
    }
    if (isNaN(rate) || rate <= 0) {
      alert('Please enter a valid rate per liter.');
      return;
    }

    onUpdateDb(prev => {
      const existingLogIdx = prev.siteLogs.findIndex(l => (l.fuelPurchases || []).some(p => p.id === editingPurchase.id));
      if (existingLogIdx === -1) return prev;

      const updatedLogs = [...prev.siteLogs];
      const log = { ...updatedLogs[existingLogIdx] };
      
      const oldPurchase = (log.fuelPurchases || []).find(p => p.id === editingPurchase.id);
      const oldQty = oldPurchase ? oldPurchase.quantity : 0;

      log.fuelPurchases = (log.fuelPurchases || []).map(p => {
        if (p.id === editingPurchase.id) {
          return {
            ...p,
            date: editDate,
            quantity: qty,
            rate: rate,
            tank: editTank,
            invoiceNo: editInvoiceNo,
            supplier: editVendor,
            loggedBy: editLoggedBy
          };
        }
        return p;
      });

      updatedLogs[existingLogIdx] = log;

      return {
        ...prev,
        siteLogs: updatedLogs
      };
    });

    setEditingPurchase(null);
    alert('Fuel purchase record updated successfully!');
  };

  // High Fidelity Corporate Printing Flow for Audits
  const handlePrintAuditReport = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert("Please allow popups to generate the printable audit sheet.");
      return;
    }

    const filteredGensetsForPrint = db.gensets.filter(g => {
      const client = db.clients.find(c => c.id === g.clientId);
      const matchesSite = reportGensetIds.includes('all') || reportGensetIds.includes(g.id);
      const matchesClient = reportClientId === 'all' || g.clientId === reportClientId;
      const matchesZone = reportZone === 'all' || g.zoneName === reportZone || client?.zone === reportZone;
      const matchesGroup = reportGroupId === 'all' || 
                           (reportGroupId === 'ungrouped' && !g.groupId) || 
                           g.groupId === reportGroupId;
      return matchesSite && matchesClient && matchesZone && matchesGroup;
    });

    const activeClientsList = Array.from(new Set(filteredGensetsForPrint.map(g => g.clientId)))
      .map(cid => db.clients.find(c => c.id === cid))
      .filter(Boolean);

    let clientNameStr = 'All Clients Consolidated';
    if (reportClientId !== 'all') {
      const selectedClient = db.clients.find(c => c.id === reportClientId);
      clientNameStr = selectedClient ? getClientDisplayName(selectedClient) : 'Specified Client';
    } else {
      if (activeClientsList.length === 1) {
        clientNameStr = getClientDisplayName(activeClientsList[0]);
      } else if (activeClientsList.length <= 3) {
        clientNameStr = `All Clients (${activeClientsList.map(c => getClientDisplayName(c)).join(', ')})`;
      } else {
        clientNameStr = `All Clients (${activeClientsList.length})`;
      }
    }

    const activeDivisions = Array.from(new Set(filteredGensetsForPrint.map(g => {
      const cl = db.clients.find(c => c.id === g.clientId);
      return g.zoneName || cl?.zone;
    }).filter(Boolean)));

    let divisionOfficeStr = 'All Divisions Consolidated';
    if (reportZone !== 'all') {
      divisionOfficeStr = reportZone;
    } else {
      if (activeDivisions.length === 1) {
        divisionOfficeStr = activeDivisions[0];
      } else if (activeDivisions.length <= 3) {
        divisionOfficeStr = `All Divisions (${activeDivisions.join(', ')})`;
      } else {
        divisionOfficeStr = `All Divisions (${activeDivisions.length})`;
      }
    }

    let siteStr = 'All Sites Consolidated';
    if (reportGensetIds.length === 1 && reportGensetIds[0] !== 'all') {
      const selectedSite = db.gensets.find(g => g.id === reportGensetIds[0]);
      siteStr = selectedSite ? `${selectedSite.siteName} (${selectedSite.capacity})` : 'Specified Site';
    } else {
      if (filteredGensetsForPrint.length === 1) {
        siteStr = `${filteredGensetsForPrint[0].siteName} (${filteredGensetsForPrint[0].capacity})`;
      } else if (filteredGensetsForPrint.length <= 3) {
        siteStr = `Selected Sites (${filteredGensetsForPrint.map(g => g.siteName).join(', ')})`;
      } else {
        siteStr = `All Sites (${filteredGensetsForPrint.length})`;
      }
    }

    const startLabel = formatMonthLabel(reportPeriodMonthKeys[0]);
    const endLabel = formatMonthLabel(reportPeriodMonthKeys[reportPeriodMonthKeys.length - 1]);

    let periodText = `${startLabel} – ${endLabel}`;
    if (reportPeriodType === 'financial-year') {
      periodText = `FY ${reportFinancialYear}-${String(reportFinancialYear + 1).slice(2)} (${startLabel} – ${endLabel})`;
    } else {
      periodText = `Custom Period (${startLabel} – ${endLabel})`;
    }

    const htmlContent = `
      <html>
        <head>
          <title>Fuel Reconciliation & Profitability Statement</title>
          <style>
            body { font-family: 'Inter', system-ui, -apple-system, sans-serif; padding: 40px; color: #1e293b; font-size: 11px; line-height: 1.5; }
            .header-container { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 15px; margin-bottom: 25px; }
            h1 { font-size: 18px; font-weight: 900; text-transform: uppercase; margin: 0; color: #0f172a; letter-spacing: -0.025em; }
            .subtitle { font-size: 11px; color: #64748b; margin-top: 4px; font-weight: 500; }
            .meta-box { text-align: right; font-size: 10px; color: #334155; line-height: 1.4; }
            .meta-box strong { color: #0f172a; }
            .section-container { margin-top: 20px; margin-bottom: 30px; }
            .section-title { font-size: 13px; font-weight: 900; text-transform: uppercase; margin: 0 0 4px 0; color: #0f172a; letter-spacing: -0.01em; border-left: 3px solid #f59e0b; padding-left: 8px; }
            .section-subtitle { font-size: 10px; color: #64748b; font-weight: 500; margin-bottom: 12px; }
            .section-divider { border-top: 2px dashed #cbd5e1; margin: 35px 0; page-break-before: always; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 25px; }
            th, td { border: 1px solid #cbd5e1; padding: 8px 6px; text-align: right; }
            th { background-color: #f8fafc; text-align: center; font-weight: 800; color: #0f172a; font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; }
            .text-left { text-align: left; }
            .text-center { text-align: center; }
            .highlight-cell { background-color: #fefcbf !important; font-weight: 700; color: #744210; }
            .grand-total-row { border-top: 2px solid #0f172a; border-bottom: 4px double #0f172a; font-weight: 900; background-color: #f1f5f9 !important; color: #0f172a; }
            .summary-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 30px; }
            .summary-card { border: 1px solid #e2e8f0; border-radius: 8px; padding: 15px; background-color: #f8fafc; }
            .summary-title { font-weight: 800; text-transform: uppercase; font-size: 11px; border-bottom: 1px solid #cbd5e1; padding-bottom: 6px; margin-bottom: 10px; color: #0f172a; }
            .summary-row { display: flex; justify-content: space-between; margin-bottom: 6px; font-size: 10.5px; }
            .summary-row.bold { font-weight: 800; border-top: 1px dashed #cbd5e1; padding-top: 6px; margin-top: 8px; color: #0f172a; }
            .footer-signatures { margin-top: 60px; display: flex; justify-content: space-between; }
            .sig-box { width: 200px; text-align: center; }
            .sig-line { border-top: 1px solid #475569; padding-top: 6px; margin-top: 50px; font-weight: 600; color: #475569; font-size: 10px; text-transform: uppercase; }
            .badge { display: inline-block; padding: 2px 6px; border-radius: 4px; font-weight: 800; font-size: 9px; text-transform: uppercase; }
            .badge-success { background-color: #dcfce7; color: #15803d; border: 1px solid #bbf7d0; }
            .badge-danger { background-color: #fee2e2; color: #b91c1c; border: 1px solid #fecaca; }
            @media print {
              @page {
                size: auto;
                margin: 15mm;
              }
              body { padding: 10px; margin: 0; }
              button { display: none; }
            }
          </style>
        </head>
        <body>
          <div class="header-container">
            <div>
              <h1 style="font-size: 18px; font-weight: 900; color: #0f172a; margin: 0; text-transform: uppercase; letter-spacing: -0.025em;">
                Fuel Reconciliation &amp; Profitability Statement
              </h1>
              <div class="subtitle" style="font-size: 11px; color: #475569; margin-top: 5px; font-weight: 500;">
                Tallying fuel consumption logs against reimbursable running hours
              </div>
              <div style="margin-top: 12px; display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px 20px; font-size: 11px; font-weight: 600; color: #1e293b; background-color: #f8fafc; padding: 12px; border-radius: 8px; border: 1px solid #e2e8f0; width: 500px;">
                <div><strong>Client Name:</strong> <span style="font-weight: 800; color: #312e81;">${clientNameStr}</span></div>
                <div><strong>Division Office:</strong> <span style="font-weight: 800; color: #312e81;">${divisionOfficeStr}</span></div>
                <div><strong>Report Period:</strong> <span style="font-weight: 800; color: #312e81;">${periodText}</span></div>
                <div><strong>Generator Sites:</strong> <span style="font-weight: 800; color: #312e81;">${siteStr} (Audited: ${reportData.filteredGensetsCount} DGs)</span></div>
              </div>
            </div>
            <div class="meta-box" style="text-align: right; font-size: 10px; color: #64748b; font-weight: 500; align-self: flex-start; min-width: 150px;">
              <div><strong>Doc Status:</strong> <span class="badge badge-success" style="font-size: 8px; font-weight: 900; padding: 2px 5px; border-radius: 4px;">Audited</span></div>
              <div style="margin-top: 6px;"><strong>Date:</strong> ${new Date().toLocaleDateString('en-IN', { dateStyle: 'long' })}</div>
            </div>
          </div>

          <div class="section-container">
            <h2 class="section-title">Consolidated Yearly Fuel P&amp;L Statement</h2>
            <div class="section-subtitle">Monthly consolidated rollup of fuel inventory, running hours, and billing margin analysis</div>
          
          <table>
            <thead>
              <tr>
                <th class="text-left">Month</th>
                <th>Opening Stock (A)</th>
                <th>Fuel Added (B)</th>
                <th>Cost of Added</th>
                <th>Total Stock (C = A+B)</th>
                <th>Closing Stock (D)</th>
                <th>Fuel Used (E = C-D)</th>
                <th>Avg Purchase Rate</th>
                <th>Cost of Fuel Used</th>
                <th>Running Hours</th>
                <th>Consumption Rate</th>
                <th>Billed Amount</th>
                <th>Margin (₹)</th>
                <th>Margin (%)</th>
              </tr>
            </thead>
            <tbody>
              ${reportData.rows.map(r => `
                <tr>
                  <td class="text-left" style="font-weight: 700;">${formatMonthLabel(r.monthKey)}</td>
                  <td>${r.openingStock.toFixed(1)} L</td>
                  <td>${r.fuelAdded.toFixed(1)} L</td>
                  <td>₹${Math.round(r.totalAddedCost).toLocaleString('en-IN')}</td>
                  <td>${r.totalStock.toFixed(1)} L</td>
                  <td>${r.closingStock.toFixed(1)} L</td>
                  <td class="highlight-cell">${r.fuelUsed.toFixed(1)} L</td>
                  <td>₹${r.avgRate.toFixed(2)}</td>
                  <td style="font-weight: 700; color: #991b1b;">
                    ${r.fuelCostValue === 0 && r.fuelUsed > 0 ? '₹0 (No cost basis)' : `₹${Math.round(r.fuelCostValue).toLocaleString('en-IN')}`}
                  </td>
                  <td>${(r.runningHoursDec).toFixed(1)} hrs</td>
                  <td style="font-weight: 700;">${r.actualConsumptionRate.toFixed(2)} L/hr</td>
                  <td style="font-weight: 700; color: #166534;">₹${Math.round(r.billedAmount).toLocaleString('en-IN')}</td>
                  <td style="font-weight: 700; color: ${r.billedAmount - r.fuelCostValue >= 0 ? '#166534' : '#b91c1c'}">
                    ${r.billedAmount - r.fuelCostValue >= 0 ? '+' : ''}₹${Math.round(r.billedAmount - r.fuelCostValue).toLocaleString('en-IN')}
                  </td>
                  <td style="font-weight: 800; color: ${r.billedAmount - r.fuelCostValue >= 0 ? '#166534' : '#b91c1c'}">
                    ${(r.billedAmount > 0 ? ((r.billedAmount - r.fuelCostValue) / r.billedAmount) * 100 : 0).toFixed(1)}%
                  </td>
                </tr>
              `).join('')}
              <tr class="grand-total-row">
                <td class="text-left">GRAND TOTAL</td>
                <td>${reportData.totalOpening.toFixed(1)} L</td>
                <td>${reportData.totalAdded.toFixed(1)} L</td>
                <td>₹${Math.round(reportData.totalAddedCost).toLocaleString('en-IN')}</td>
                <td>-</td>
                <td>${reportData.totalClosing.toFixed(1)} L</td>
                <td class="highlight-cell">${reportData.totalUsed.toFixed(1)} L</td>
                <td>₹${reportData.overallAverageRate.toFixed(2)}</td>
                <td style="color: #991b1b;">₹${Math.round(reportData.totalUsedCost).toLocaleString('en-IN')}</td>
                <td>${(reportData.totalMinutes / 60).toFixed(1)} hrs</td>
                <td>${reportData.overallActualConsumption.toFixed(2)} L/hr</td>
                <td style="color: #166534;">₹${Math.round(reportData.totalBilled).toLocaleString('en-IN')}</td>
                <td style="color: ${reportData.profitLossDiff >= 0 ? '#166534' : '#b91c1c'}">
                  ${reportData.profitLossDiff >= 0 ? '+' : ''}₹${Math.round(reportData.profitLossDiff).toLocaleString('en-IN')}
                </td>
                <td style="color: ${reportData.profitLossDiff >= 0 ? '#166534' : '#b91c1c'}">
                  ${(reportData.totalBilled > 0 ? (reportData.profitLossDiff / reportData.totalBilled) * 100 : 0).toFixed(1)}%
                </td>
              </tr>
            </tbody>
          </table>
          </div>

          ${perSitePLBreakdown.length > 1 ? `
            <div class="section-divider"></div>
            <div class="section-container">
              <h2 class="section-title">Client-Wise Fuel P&amp;L Breakdown</h2>
              <div class="section-subtitle">
                Ranked list of generator locations matching active filters, sorted by absolute margin.
              </div>
              <table>
                <thead>
                  <tr>
                    <th class="text-left">Generator Site Location</th>
                    <th>Fuel Used (L)</th>
                    <th>Cost of Fuel (₹)</th>
                    <th>Billed Revenue (₹)</th>
                    <th>Margin (₹)</th>
                    <th>Margin (%)</th>
                  </tr>
                </thead>
                <tbody>
                  ${perSitePLBreakdown.map(item => {
                    const clientObj = db.clients.find(c => c.id === item.genset.clientId);
                    const clientName = clientObj ? getClientDisplayName(clientObj) : 'Client';
                    return `
                      <tr>
                        <td class="text-left" style="font-weight: 700;">
                          <div>📍 ${item.genset.siteName}</div>
                          <div style="font-size: 9px; color: #64748b; font-weight: 500; margin-top: 2px;">DO: ${item.genset.zoneName || 'Zone'} | ${clientName}</div>
                        </td>
                        <td>${item.fuelUsed.toFixed(1)} L</td>
                        <td style="color: #991b1b; font-weight: 600;">
                          ${item.costOfFuelUsed === 0 && item.fuelUsed > 0 ? '<span style="font-size: 9px; color: #b91c1c; font-weight: bold; background-color: #fef2f2; border: 1px solid #fecaca; padding: 2px 4px; border-radius: 4px;">No cost basis</span>' : `₹${Math.round(item.costOfFuelUsed).toLocaleString('en-IN')}`}
                        </td>
                        <td style="color: #166534; font-weight: 600;">₹${Math.round(item.billedRevenue).toLocaleString('en-IN')}</td>
                        <td style="font-weight: 700; color: ${item.marginRupees >= 0 ? '#166534' : '#b91c1c'}">
                          ${item.marginRupees >= 0 ? '+' : ''}₹${Math.round(item.marginRupees).toLocaleString('en-IN')}
                        </td>
                        <td style="font-weight: 800; color: ${item.marginRupees >= 0 ? '#166534' : '#b91c1c'}">
                          ${item.marginPercent.toFixed(1)}%
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          ` : ''}

          <div class="summary-grid">
            <div class="summary-card">
              <div class="summary-title">Corporate Fuel Flow Analysis</div>
              <div class="summary-row">
                <span>Consolidated Opening Stock Balance:</span>
                <span style="font-weight: 700;">${reportData.totalOpening.toFixed(1)} Liters</span>
              </div>
              <div class="summary-row">
                <span>Total Fresh Fuel Purchased & Added:</span>
                <span style="font-weight: 700;">+ ${reportData.totalAdded.toFixed(1)} Liters</span>
              </div>
              <div class="summary-row">
                <span>Consolidated Closing Stock Balance:</span>
                <span style="font-weight: 700;">- ${reportData.totalClosing.toFixed(1)} Liters</span>
              </div>
              <div class="summary-row bold">
                <span>Consolidated Fuel Consumed (Used):</span>
                <span>${reportData.totalUsed.toFixed(1)} Liters</span>
              </div>
              <div class="summary-row" style="margin-top: 5px; font-size: 10px; color: #475569;">
                <span>* Calculation checks out: (A + B - D) = E</span>
              </div>
            </div>

            <div class="summary-card" style="border-left: 4px solid ${reportData.profitLossDiff >= 0 ? '#166534' : '#991b1b'};">
              <div class="summary-title">P&L Financial Audit Reconciliation</div>
              <div class="summary-row">
                <span>Total Running Hour Reimbursement Bill (Revenue):</span>
                <span style="font-weight: 700; color: #166534;">₹${Math.round(reportData.totalBilled).toLocaleString('en-IN')}</span>
              </div>
              <div class="summary-row">
                <span>Total Cost of Fuel Consumed (Expenses):</span>
                <span style="font-weight: 700; color: #991b1b;">- ₹${Math.round(reportData.totalUsedCost).toLocaleString('en-IN')}</span>
              </div>
              <div class="summary-row bold" style="font-size: 12px; background-color: ${reportData.profitLossDiff >= 0 ? '#f0fdf4' : '#fef2f2'}; padding: 6px; border-radius: 4px;">
                <span>NET RECONCILIATION DIFFERENCE:</span>
                <span style="color: ${reportData.profitLossDiff >= 0 ? '#166534' : '#991b1b'};">
                  ${reportData.profitLossDiff >= 0 ? 'SURPLUS' : 'DEFICIT'} ₹${Math.round(Math.abs(reportData.profitLossDiff)).toLocaleString('en-IN')}
                </span>
              </div>
              <div class="summary-row" style="margin-top: 5px; font-size: 10px; color: #475569;">
                <span>Asset Stock value currently on-hand:</span>
                <span style="font-weight: 700; color: #312e81;">₹${Math.round(reportData.totalClosing * reportData.overallAverageRate).toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

          <div class="footer-signatures">
            <div class="sig-box">
              <div class="sig-line">Prepared By (Auditor)</div>
            </div>
            <div class="sig-box">
              <div class="sig-line">Verified By (Operations Head)</div>
            </div>
            <div class="sig-box">
              <div class="sig-line">Authorized Signatory</div>
            </div>
          </div>

          <script>
            window.onload = function() { window.print(); }
          </script>
        </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };

  return (
    <div className="space-y-6">
      
      {/* 1. HEADER CONTROL HUB WITH VIEW SWITCHER */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-white shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 blur-2xl rounded-full"></div>
        <div className="relative z-10 space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-amber-500/10 border border-amber-500/20 rounded-full text-[9px] font-extrabold text-amber-400 uppercase tracking-widest mb-1 shadow-xxs">
            <Fuel className="h-3 w-3" />
            Corporate Fuel Desk
          </div>
          <h1 className="text-lg lg:text-xl font-black text-white flex items-center gap-2 tracking-tight">
            Fuel Audit &amp; Reconciliation Engine
          </h1>
          <p className="text-slate-400 text-xs max-w-xl">
            Tally stock refills, measure precise consumption rates vs. contractual specifications, and reconcile billing metrics instantly.
          </p>
        </div>

        <div className="flex bg-slate-950 p-1 border border-slate-800 rounded-xl relative z-10 shrink-0 w-full md:w-auto">
          <button
            onClick={() => setActiveTab('logbook')}
            className={`flex-1 md:flex-initial flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-all uppercase tracking-wider ${
              activeTab === 'logbook'
                ? 'bg-amber-500 text-slate-950 shadow-md font-black'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Sliders className="h-3.5 w-3.5" />
            Fuel Data Log
          </button>
          <button
            onClick={() => setActiveTab('report')}
            className={`flex-1 md:flex-initial flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-all uppercase tracking-wider ${
              activeTab === 'report'
                ? 'bg-amber-500 text-slate-950 shadow-md font-black'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Filter className="h-3.5 w-3.5" />
            Fuel Log Report
          </button>
        </div>
      </div>

      {activeTab === 'logbook' && (
        <div className="space-y-6">
          
          {/* SELECT SITE SELECTOR & MONTH (CASCADING DESIGN) */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-4">
            <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <Sliders className="h-4.5 w-4.5 text-amber-500" />
              Cascading Site &amp; Reference Period Selection
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <FuelCascadingSelector
                db={db}
                isReportMode={false}
                selectedDo={selectedDoFuel}
                setSelectedDo={setSelectedDoFuel}
                selectedClientId={selectedClientIdFuel}
                setSelectedClientId={setSelectedClientIdFuel}
                selectedGensetId={selectedGensetId}
                setSelectedGensetId={setSelectedGensetId}
                getClientDisplayName={getClientDisplayName}
              />

              {/* Reference Month Selection */}
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
                  4. Reference Month
                </label>
                <div className="flex gap-1.5">
                  <select
                    value={selectedMonth.split('-')[0] || '2026'}
                    onChange={(e) => {
                      const monthPart = selectedMonth.split('-')[1] || '04';
                      setSelectedMonth(`${e.target.value}-${monthPart}`);
                    }}
                    className="w-1/2 text-xs font-extrabold rounded-lg border border-slate-250 p-2.5 text-slate-800 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer shadow-xxs"
                  >
                    {systemYears.map(y => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                  <select
                    value={selectedMonth.split('-')[1] || '04'}
                    onChange={(e) => {
                      const yearPart = selectedMonth.split('-')[0] || '2026';
                      setSelectedMonth(`${yearPart}-${e.target.value}`);
                    }}
                    className="w-1/2 text-xs font-extrabold rounded-lg border border-slate-250 p-2.5 text-slate-800 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer shadow-xxs"
                  >
                  <option value="01">Jan</option>
                  <option value="02">Feb</option>
                  <option value="03">Mar</option>
                  <option value="04">Apr</option>
                  <option value="05">May</option>
                  <option value="06">Jun</option>
                  <option value="07">Jul</option>
                  <option value="08">Aug</option>
                  <option value="09">Sep</option>
                  <option value="10">Oct</option>
                  <option value="11">Nov</option>
                  <option value="12">Dec</option>
                </select>
              </div>
            </div>
          </div>
          </div>

          {activeGenset && gensetStats && (
            <div className="space-y-6">
              
              {/* GENSET SPECIFICATIONS BOARD */}
              <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm space-y-4">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <span className="text-[10px] font-black text-amber-600 bg-amber-50 border border-amber-100 px-2 py-0.5 rounded uppercase tracking-wider">
                      Selected Site Spec
                    </span>
                    <h2 className="text-lg font-black text-slate-800 flex items-center gap-2">
                      <Database className="h-5 w-5 text-amber-500" />
                      {activeClient ? getClientDisplayName(activeClient) : 'Client Site'} - {activeGenset.siteName}
                    </h2>
                    <p className="text-xs text-slate-500 font-medium">
                      DG Capacity: <strong className="text-slate-800">{activeGenset.capacity}</strong> · Subzone: <strong className="text-slate-800">{activeGenset.zoneName || activeClient?.zone || 'N/A'}</strong> · Fuel Config: <strong className="text-slate-800">Diesel ({activeGenset.fuelType === 'without_fuel' ? 'Without Fuel' : 'With Fuel'})</strong>
                    </p>
                  </div>
                  <span className="px-3 py-1 bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-extrabold rounded-full uppercase tracking-wider flex items-center gap-1">
                    <span className="h-1.5 w-1.5 bg-emerald-500 rounded-full animate-ping"></span>
                    Operational
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-slate-100">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-150">
                    <span className="text-[9px] text-slate-400 font-extrabold uppercase tracking-wider block">Load Factor</span>
                    <span className="text-sm font-black text-slate-800 block mt-1">75 %</span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-150">
                    <span className="text-[9px] text-slate-400 font-extrabold uppercase tracking-wider block">Standard Consumption</span>
                    <span className="text-sm font-black text-slate-800 block mt-1">
                      {activeGenset.dieselQuantityPerHour} L/hr <span className="text-[10px] text-slate-400 font-medium">(at 75%)</span>
                    </span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-150">
                    <span className="text-[9px] text-slate-400 font-extrabold uppercase tracking-wider block">Running Hours of Selected Month</span>
                    <span className="text-sm font-black text-slate-800 block mt-1">
                      {(gensetStats.selMonthDetails.runningMinutes / 60).toFixed(1)} hrs
                    </span>
                  </div>
                </div>
              </div>

              {/* OPERATIONAL AND FUEL STOCK OVERVIEW */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                    Operational &amp; Fuel Stock Overview
                  </h3>
                  {gensetStats.selMonthDetails.hasDiscrepancy && (
                    <span className="text-[9px] bg-red-100 text-red-700 px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3" /> PHYSICAL STOCK ERROR
                    </span>
                  )}
                </div>

                {gensetStats.selMonthDetails.hasDiscrepancy && (
                  <div className="bg-red-50 border-l-4 border-red-500 p-3 rounded-r-xl text-red-800 text-[11px] font-semibold leading-relaxed flex items-start gap-2.5 shadow-xxs">
                    <AlertTriangle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
                    <div>
                      <strong className="font-bold">Inventory Discrepancy:</strong> Physical closing stock recorded ({gensetStats.selMonthDetails.closingStock.toFixed(1)} L) exceeds the calculated total available stock ({gensetStats.selMonthDetails.totalStock.toFixed(1)} L). This is physically impossible and results in a negative or zero fuel consumption rate.
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  
                  {/* CARD 1: OPENING STOCK */}
                  <div className="bg-white rounded-xl border border-slate-200 p-2.5 shadow-xxs">
                    <div className="text-[9px] font-black text-slate-400 uppercase tracking-wider">Opening Stock</div>
                    <div className="text-base font-black text-slate-800 font-mono mt-0.5">{gensetStats.selMonthDetails.openingStock.toFixed(1)} L</div>
                  </div>

                  {/* CARD 2: FUEL ADDED (SPLIT) */}
                  <div className="bg-white rounded-xl border border-slate-200 p-2.5 shadow-xxs">
                    <div className="flex justify-between items-start">
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider">Fuel Added</span>
                      <span className="text-[8px] font-bold text-slate-500 font-mono">M: +{gensetStats.mainAdded.toFixed(0)} | E: +{gensetStats.extAdded.toFixed(0)}</span>
                    </div>
                    <div className="text-base font-black text-amber-600 font-mono mt-0.5">+{gensetStats.selMonthDetails.fuelAdded.toFixed(1)} L</div>
                  </div>

                  {/* CARD 3: TOTAL FUEL */}
                  <div className="bg-slate-50 rounded-xl border border-slate-200/80 p-2.5 shadow-xxs">
                    <div className="text-[9px] font-black text-slate-400 uppercase tracking-wider">Total Fuel</div>
                    <div className="text-base font-black text-slate-850 font-mono mt-0.5">{gensetStats.selMonthDetails.totalStock.toFixed(1)} L</div>
                  </div>

                  {/* CARD 4: CLOSING BALANCE */}
                  <div className={`rounded-xl border p-2.5 shadow-xxs ${gensetStats.selMonthDetails.hasDiscrepancy ? 'border-red-500 bg-red-50/25' : 'bg-white border-slate-200'}`}>
                    <div className="text-[9px] font-black text-slate-400 uppercase tracking-wider">Closing Balance</div>
                    <div className="text-base font-black text-indigo-600 font-mono mt-0.5 flex items-center justify-between">
                      <span>{gensetStats.selMonthDetails.closingStock.toFixed(1)} L</span>
                      {gensetStats.selMonthDetails.hasDiscrepancy && (
                        <AlertTriangle className="h-4 w-4 text-red-500 animate-pulse" title="Recorded closing stock exceeds total available fuel" />
                      )}
                    </div>
                  </div>

                  {/* CARD 5: FUEL USED */}
                  <div className={`rounded-xl p-2.5 border shadow-xxs ${gensetStats.selMonthDetails.hasDiscrepancy ? 'bg-red-950 border-red-800 text-red-200' : 'bg-slate-900 border-slate-850 text-white'}`}>
                    <div className="text-[9px] font-black text-amber-400 uppercase tracking-wider">Fuel Used</div>
                    <div className="text-base font-black font-mono mt-0.5 flex items-center justify-between">
                      <span className={gensetStats.selMonthDetails.hasDiscrepancy ? 'text-red-300' : 'text-white'}>
                        {gensetStats.selMonthDetails.fuelUsed.toFixed(1)} L
                      </span>
                      {gensetStats.selMonthDetails.hasDiscrepancy && (
                        <span className="text-[8px] bg-red-600 text-white px-1 py-0.5 rounded font-black uppercase tracking-wide">Error</span>
                      )}
                    </div>
                  </div>

                </div>
              </div>

              {/* CONSUMPTION ANALYSIS PANEL */}
              <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm space-y-4">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                  <BarChart3 className="h-5 w-5 text-indigo-500" />
                  <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">
                    Site Consumption Performance Analysis
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  
                  {/* Actual Consumption rate */}
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-150 space-y-2">
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest block">
                      Actual Month Consumption Rate
                    </span>
                    <span className="text-3xl font-black text-slate-850 font-mono block">
                      {gensetStats.actualConsumptionRate.toFixed(2)} <span className="text-xs font-extrabold text-slate-500">L/hr</span>
                    </span>
                    <div className="text-[11px] text-slate-600 leading-relaxed pt-1 border-t border-dashed border-slate-200">
                      • Month Stock Used: <strong className="text-slate-800 font-bold">{gensetStats.selMonthDetails.fuelUsed.toFixed(1)} L</strong>
                      <br />
                      • Log Run Hours: <strong className="text-slate-800 font-bold">{(gensetStats.selMonthDetails.runningHoursDec).toFixed(1)} hrs</strong>
                      <br />
                      • Average Fuel Used: <strong className="text-slate-800 font-bold">{gensetStats.actualConsumptionRate.toFixed(2)} L/hr</strong>
                      <br />
                      <span className="text-[10px] text-slate-400 font-semibold">* Calculated as Fuel Used ÷ Meter-Recorded Running Hours</span>
                    </div>
                  </div>

                  {/* Agreed Consumption rate */}
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-150 space-y-2">
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest block">
                      Agreed Contract Consumption Rate
                    </span>
                    <span className="text-3xl font-black text-slate-850 font-mono block">
                      {gensetStats.agreedConsumptionRate.toFixed(2)} <span className="text-xs font-extrabold text-slate-500">L/hr</span>
                    </span>
                  </div>

                </div>

                {/* Performance Evaluation Metric */}
                {gensetStats.actualConsumptionRate > 0 && (
                  <div className={`p-3 rounded-xl border flex items-center justify-between text-xs font-medium ${
                    gensetStats.actualConsumptionRate <= gensetStats.agreedConsumptionRate * 1.05
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}>
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>
                        {gensetStats.actualConsumptionRate <= gensetStats.agreedConsumptionRate
                          ? 'Optimal Efficiency: Fuel consumption is running below agreed parameters.'
                          : gensetStats.actualConsumptionRate <= gensetStats.agreedConsumptionRate * 1.05
                            ? 'Acceptable variance: Fuel burn is slightly elevated but within standard margins.'
                            : 'Elevated burn rate: Actual hourly fuel used exceeds agreed specifications by more than 5%.'}
                      </span>
                    </div>
                    <span className="font-bold">
                      {((gensetStats.actualConsumptionRate / gensetStats.agreedConsumptionRate) * 100 - 100).toFixed(1)}% variance
                    </span>
                  </div>
                )}
              </div>

              {/* TWO COLUMN GRID: LOG FILLING FORM & REFILL HISTORY */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* LOG REFILL PURCHASE FORM */}
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4 self-start">
                  <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                    <Plus className="h-4.5 w-4.5 text-amber-500" />
                    <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest">
                      Log Fuel Purchase / Refill
                    </h3>
                  </div>

                  <form onSubmit={handleAddRefill} className="space-y-4 text-xs">
                    
                    {/* Purchase Date */}
                    <div className="space-y-1">
                      <label className="text-[9px] font-black text-slate-400 uppercase">Purchase Date *</label>
                      <input
                        type="date"
                        value={purDate}
                        onChange={(e) => setPurDate(e.target.value)}
                        className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-800"
                        required
                      />
                    </div>

                    {/* Qty & Rate */}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[9px] font-black text-slate-400 uppercase">Quantity Added (L) *</label>
                        <input
                          type="number"
                          step="any"
                          placeholder="e.g. 200"
                          value={purQuantity}
                          onChange={(e) => setPurQuantity(e.target.value)}
                          className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-slate-800"
                          required
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] font-black text-slate-400 uppercase">Rate per Liter (₹/L) *</label>
                        <input
                          type="number"
                          step="any"
                          placeholder="e.g. 95.50"
                          value={purRate}
                          onChange={(e) => setPurRate(e.target.value)}
                          className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-bold text-slate-850"
                          required
                        />
                      </div>
                    </div>

                    {/* Target Tank & Invoice */}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[9px] font-black text-slate-400 uppercase">Target Tank</label>
                        <select
                          value={purTank}
                          onChange={(e) => setPurTank(e.target.value as 'Main' | 'External')}
                          className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-800"
                        >
                          <option value="Main">Main Tank ({activeGenset.mainTankCapacity || 500}L)</option>
                          {activeGenset.hasExternalTank !== false && (
                            <option value="External">External Tank ({activeGenset.externalTankCapacity || 200}L)</option>
                          )}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] font-black text-slate-400 uppercase">Invoice No</label>
                        <input
                          type="text"
                          placeholder="INV-2026-88"
                          value={purInvoiceNo}
                          onChange={(e) => setPurInvoiceNo(e.target.value)}
                          className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-800"
                        />
                      </div>
                    </div>

                    {/* Supplier & Filled By */}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[9px] font-black text-slate-400 uppercase">Vendor / Supplier</label>
                        <input
                          type="text"
                          placeholder="IOC Dealer"
                          value={purVendor}
                          onChange={(e) => setPurVendor(e.target.value)}
                          className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-800"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] font-black text-slate-400 uppercase">Filled / Logged By</label>
                        <input
                          type="text"
                          value={purLoggedBy}
                          onChange={(e) => setPurLoggedBy(e.target.value)}
                          className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-800"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black uppercase tracking-wider rounded-lg transition-all text-[11px] cursor-pointer"
                    >
                      Save Fuel Purchase Detail
                    </button>
                  </form>
                </div>

                {/* MONTH/YEAR REFILL HISTORY TABLE */}
                <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
                  <div className="flex flex-col sm:flex-row justify-between sm:items-center border-b border-slate-100 pb-3 gap-2">
                    <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest flex items-center gap-1.5">
                      <Calendar className="h-4 w-4 text-slate-400" />
                      Refill History — {refillHistoryPeriod === 'month' ? formatMonthLabel(selectedMonth) : `FY ${reportFinancialYear}-${String(reportFinancialYear + 1).slice(2)}`}
                    </h3>
                    <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200/60 self-start sm:self-auto">
                      <button
                        type="button"
                        onClick={() => setRefillHistoryPeriod('month')}
                        className={`px-2 py-1 text-[9px] font-black uppercase tracking-wider rounded-md transition-all cursor-pointer ${
                          refillHistoryPeriod === 'month'
                            ? 'bg-white text-slate-800 shadow-xxs border border-slate-200/35'
                            : 'text-slate-400 hover:text-slate-650'
                        }`}
                      >
                        Selected Month
                      </button>
                      <button
                        type="button"
                        onClick={() => setRefillHistoryPeriod('year')}
                        className={`px-2 py-1 text-[9px] font-black uppercase tracking-wider rounded-md transition-all cursor-pointer ${
                          refillHistoryPeriod === 'year'
                            ? 'bg-white text-slate-800 shadow-xxs border border-slate-200/35'
                            : 'text-slate-400 hover:text-slate-650'
                        }`}
                      >
                        Financial Year
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50 text-slate-400 font-bold text-[10px] uppercase">
                          <th className="p-2">Date</th>
                          <th className="p-2">Tank</th>
                          <th className="p-2 text-right">Added (L)</th>
                          <th className="p-2 text-right">Before (L)</th>
                          <th className="p-2 text-right">After (L)</th>
                          <th className="p-2">Supplier</th>
                          <th className="p-2 text-right">Rate (₹/L)</th>
                          <th className="p-2 text-right">Amount (₹)</th>
                          <th className="p-2">Logged By</th>
                          <th className="p-2 text-center">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-medium text-slate-750">
                        {gensetStats.refillHistory.length === 0 ? (
                          <tr>
                            <td colSpan={10} className="p-8 text-center text-slate-400">
                              No fuel refill entries logged for {refillHistoryPeriod === 'month' ? formatMonthLabel(selectedMonth) : `FY ${reportFinancialYear}-${String(reportFinancialYear + 1).slice(2)}`}. Use the form to record fresh purchases.
                            </td>
                          </tr>
                        ) : (
                          gensetStats.refillHistory.map(pur => (
                            <tr key={pur.id} className="hover:bg-slate-50/40">
                              <td className="p-2 font-bold whitespace-nowrap">{formatDateDayMonth(pur.date)}</td>
                              <td className="p-2">
                                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                  pur.tank === 'Main' 
                                    ? 'bg-blue-50 text-blue-700' 
                                    : 'bg-purple-50 text-purple-700'
                                }`}>
                                  {pur.tank}
                                </span>
                              </td>
                              <td className="p-2 text-right font-black text-slate-900">{pur.quantity} L</td>
                              <td className="p-2 text-right text-slate-500">{pur.before} L</td>
                              <td className="p-2 text-right font-extrabold text-slate-700">{pur.after} L</td>
                              <td className="p-2 text-slate-600">{pur.supplier || 'IOC Dealer'}</td>
                              <td className="p-2 text-right font-mono text-slate-500">₹{(pur.rate).toFixed(2)}</td>
                              <td className="p-2 text-right font-bold text-slate-900">
                                ₹{(pur.quantity * pur.rate).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                              </td>
                              <td className="p-2 text-slate-500 whitespace-nowrap">{pur.loggedBy || 'Rajan K.'}</td>
                              <td className="p-2 text-center">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    onClick={() => handleStartEdit(pur)}
                                    className="p-1 hover:bg-amber-50 rounded text-amber-600 transition cursor-pointer"
                                    title="Edit Refill Entry"
                                  >
                                    <Edit className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteRefill(pur.id)}
                                    className="p-1 hover:bg-rose-50 rounded text-rose-500 transition cursor-pointer"
                                    title="Remove Refill Record"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>

            </div>
          )}

        </div>
      )}

      {activeTab === 'report' && (
        <div className="space-y-6">
          
          {/* REPORT FILTERS SECTION */}
          <div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm space-y-4">
            <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest flex items-center gap-1.5">
              <Filter className="h-4.5 w-4.5 text-slate-400" />
              Reconciliation Report Filters
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-xs">
              <FuelCascadingSelector
                db={db}
                isReportMode={true}
                reportZone={reportZone}
                setReportZone={setReportZone}
                reportClientId={reportClientId}
                setReportClientId={setReportClientId}
                reportGensetIds={reportGensetIds}
                setReportGensetIds={setReportGensetIds}
                getClientDisplayName={getClientDisplayName}
              />

              {/* Internal Group Filter */}
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
                  Internal Group Filter
                </label>
                <div className="relative">
                  <Layers className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                  <select
                    value={reportGroupId}
                    onChange={(e) => setReportGroupId(e.target.value)}
                    className="w-full text-xs font-extrabold rounded-lg border border-slate-200 pl-8 pr-2.5 py-2.5 text-slate-800 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer shadow-xxs h-[40px]"
                  >
                    <option value="all">All Groups</option>
                    <option value="ungrouped">Ungrouped</option>
                    {(db.groups || []).map(g => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Period selection type */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Time Period Cycle</label>
                <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setReportPeriodType('financial-year')}
                    className={`py-1 text-[10px] font-bold rounded-md cursor-pointer transition-all ${
                      reportPeriodType === 'financial-year' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    Financial Year
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportPeriodType('custom')}
                    className={`py-1 text-[10px] font-bold rounded-md cursor-pointer transition-all ${
                      reportPeriodType === 'custom' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    Custom Period
                  </button>
                </div>
              </div>

            </div>

            {/* Dynamic period inputs based on selector type */}
            <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4">
              
              <div className="flex items-center gap-4 text-xs">
                {reportPeriodType === 'financial-year' ? (
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-500">Selected Financial Year:</span>
                    <select
                      value={reportFinancialYear}
                      onChange={(e) => setReportFinancialYear(Number(e.target.value))}
                      className="font-bold border rounded-lg p-1.5 bg-slate-50 text-slate-850 text-xs focus:outline-none focus:ring-1 focus:ring-amber-500"
                    >
                      {systemYears.map(y => (
                        <option key={y} value={y}>FY {y}-{String(y + 1).slice(2)} (Apr {y} - Mar {y + 1})</option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-500 text-xs">From:</span>
                    <div className="flex items-center gap-1">
                      <select
                        value={reportStartMonth.split('-')[0]}
                        onChange={(e) => {
                          const monthPart = reportStartMonth.split('-')[1] || '04';
                          setReportStartMonth(`${e.target.value}-${monthPart}`);
                        }}
                        className="font-bold border rounded-lg p-1.5 bg-slate-50 text-slate-850 text-xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-amber-500"
                      >
                        {systemYears.map(y => (
                          <option key={y} value={y}>{y}</option>
                        ))}
                      </select>
                      <select
                        value={reportStartMonth.split('-')[1] || '04'}
                        onChange={(e) => {
                          const yearPart = reportStartMonth.split('-')[0] || '2026';
                          setReportStartMonth(`${yearPart}-${e.target.value}`);
                        }}
                        className="font-bold border rounded-lg p-1.5 bg-slate-50 text-slate-850 text-xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-amber-500"
                      >
                        <option value="01">Jan</option>
                        <option value="02">Feb</option>
                        <option value="03">Mar</option>
                        <option value="04">Apr</option>
                        <option value="05">May</option>
                        <option value="06">Jun</option>
                        <option value="07">Jul</option>
                        <option value="08">Aug</option>
                        <option value="09">Sep</option>
                        <option value="10">Oct</option>
                        <option value="11">Nov</option>
                        <option value="12">Dec</option>
                      </select>
                    </div>

                    <span className="font-semibold text-slate-500 text-xs ml-2">To:</span>
                    <div className="flex items-center gap-1">
                      <select
                        value={reportEndMonth.split('-')[0]}
                        onChange={(e) => {
                          const monthPart = reportEndMonth.split('-')[1] || '03';
                          setReportEndMonth(`${e.target.value}-${monthPart}`);
                        }}
                        className="font-bold border rounded-lg p-1.5 bg-slate-50 text-slate-850 text-xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-amber-500"
                      >
                        {systemYears.map(y => (
                          <option key={y} value={y}>{y}</option>
                        ))}
                      </select>
                      <select
                        value={reportEndMonth.split('-')[1] || '03'}
                        onChange={(e) => {
                          const yearPart = reportEndMonth.split('-')[0] || '2027';
                          setReportEndMonth(`${yearPart}-${e.target.value}`);
                        }}
                        className="font-bold border rounded-lg p-1.5 bg-slate-50 text-slate-850 text-xs cursor-pointer focus:outline-none focus:ring-1 focus:ring-amber-500"
                      >
                        <option value="01">Jan</option>
                        <option value="02">Feb</option>
                        <option value="03">Mar</option>
                        <option value="04">Apr</option>
                        <option value="05">May</option>
                        <option value="06">Jun</option>
                        <option value="07">Jul</option>
                        <option value="08">Aug</option>
                        <option value="09">Sep</option>
                        <option value="10">Oct</option>
                        <option value="11">Nov</option>
                        <option value="12">Dec</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* Printable audit trigger */}
              <button
                onClick={handlePrintAuditReport}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-wider rounded-lg transition-all cursor-pointer"
              >
                <Printer className="h-4 w-4" />
                Print Audit Statement
              </button>

            </div>
          </div>

          {/* AUDIT SUMMARY METRICS PANEL */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            
            {/* CARD 1: Audit Opening stock */}
            <div className="bg-white border border-slate-200 rounded-xl p-2.5 shadow-xxs">
              <span className="text-[9px] font-black text-slate-400 uppercase block tracking-wider">Consolidated Opening</span>
              <span className="text-base font-black text-slate-800 block mt-0.5 font-mono">
                {reportData.totalOpening.toFixed(1)} L
              </span>
            </div>

            {/* CARD 2: Total Added & Cost */}
            <div className="bg-white border border-slate-200 rounded-xl p-2.5 shadow-xxs">
              <div className="flex justify-between items-start">
                <span className="text-[9px] font-black text-slate-400 uppercase block tracking-wider">Total Fuel Added</span>
                <span className="text-[8px] font-bold text-slate-500 font-mono">₹{Math.round(reportData.totalAddedCost).toLocaleString()}</span>
              </div>
              <span className="text-base font-black text-amber-600 block mt-0.5 font-mono">
                {reportData.totalAdded.toFixed(1)} L
              </span>
            </div>

            {/* CARD 3: Fuel Used & Cost */}
            <div className="bg-white border border-slate-200 rounded-xl p-2.5 shadow-xxs">
              <div className="flex justify-between items-start">
                <span className="text-[9px] font-black text-slate-400 uppercase block tracking-wider">Fuel Consumed</span>
                <span className="text-[8px] font-bold text-slate-500 font-mono">₹{Math.round(reportData.totalUsedCost).toLocaleString()}</span>
              </div>
              <span className="text-base font-black text-rose-600 block mt-0.5 font-mono">
                {reportData.totalUsed.toFixed(1)} L
              </span>
            </div>

            {/* CARD 4: Billed Amount (Reimbursement) */}
            <div className="bg-white border border-slate-200 rounded-xl p-2.5 shadow-xxs">
              <div className="flex justify-between items-start">
                <span className="text-[9px] font-black text-slate-400 uppercase block tracking-wider">Billed Revenue</span>
                <span className="text-[8px] font-bold text-slate-500 font-mono">{(reportData.totalMinutes / 60).toFixed(1)} hrs</span>
              </div>
              <span className="text-base font-black text-emerald-600 block mt-0.5 font-mono">
                ₹{Math.round(reportData.totalBilled).toLocaleString()}
              </span>
            </div>

          </div>

          {/* NET RECONCILIATION RESULT TABLE CARD */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
            <h4 className="font-extrabold text-xs uppercase tracking-wider text-slate-500">
              Financial Audit P&amp;L Summary Table
            </h4>
            <div className="overflow-x-auto max-w-lg">
              <table className="w-full border-collapse border border-slate-150 text-xs">
                <thead>
                  <tr className="bg-slate-50/75 text-slate-600 font-bold">
                    <th className="border border-slate-200 px-4 py-2 text-left">Line Item</th>
                    <th className="border border-slate-200 px-4 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="font-semibold text-slate-700">
                  <tr className="hover:bg-slate-50/50">
                    <td className="border border-slate-200 px-4 py-2 text-left">Total Billed (Reimbursement)</td>
                    <td className="border border-slate-200 px-4 py-2 text-right font-mono text-emerald-600">₹{Math.round(reportData.totalBilled).toLocaleString('en-IN')}</td>
                  </tr>
                  <tr className="hover:bg-slate-50/50">
                    <td className="border border-slate-200 px-4 py-2 text-left">Total Cost of Fuel Consumed</td>
                    <td className="border border-slate-200 px-4 py-2 text-right font-mono text-rose-600">₹{Math.round(reportData.totalUsedCost).toLocaleString('en-IN')}</td>
                  </tr>
                  {reportData.profitLossDiff >= 0 ? (
                    <tr className="bg-emerald-50 text-emerald-950 font-bold border-t-2 border-emerald-200">
                      <td className="border border-emerald-250 px-4 py-2.5 text-left font-black text-emerald-800">Net P&amp;L (Profit)</td>
                      <td className="border border-emerald-250 px-4 py-2.5 text-right font-mono font-black text-emerald-700">
                        +₹{Math.round(reportData.profitLossDiff).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ) : (
                    <tr className="bg-rose-50 text-rose-950 font-bold border-t-2 border-rose-200">
                      <td className="border border-rose-250 px-4 py-2.5 text-left font-black text-rose-800">Net P&amp;L (Loss)</td>
                      <td className="border border-rose-250 px-4 py-2.5 text-right font-mono font-black text-rose-700">
                        -₹{Math.round(Math.abs(reportData.profitLossDiff)).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* REVENUE-VS-COST TREND CHART */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-emerald-500" />
                  Revenue vs. Fuel Cost Monthly Trend
                </h3>
                <p className="text-[10px] text-slate-400 font-medium">
                  Trajectory comparing monthly fuel billing revenue against actual fuel cost value over the audited period.
                </p>
              </div>
            </div>
            <div className="h-64 w-full text-xs">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: 10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} tickLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} tickFormatter={(val) => `₹${val >= 1000 ? (val / 1000).toFixed(0) + 'k' : val}`} />
                  <Tooltip 
                    formatter={(value: any) => [`₹${Number(value).toLocaleString()}`]} 
                    contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '11px', fontWeight: 'bold' }} 
                  />
                  <Legend verticalAlign="top" height={36} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px', fontWeight: 'bold' }} />
                  <Bar dataKey="Billed Revenue (₹)" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={45} />
                  <Bar dataKey="Cost of Fuel Used (₹)" fill="#f43f5e" radius={[4, 4, 0, 0]} maxBarSize={45} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* PER-SITE P&L BREAKDOWN TABLE (Only visible when multi-site view is active) */}
          {perSitePLBreakdown.length > 1 && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="bg-slate-50 border-b border-slate-200 px-5 py-4">
                <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Database className="h-4 w-4 text-slate-400" />
                  Site-by-Site Profitability Breakdown
                </h3>
                <p className="text-[10px] text-slate-400 font-medium">
                  Ranked list of generator locations matching active filters, sorted by absolute margin. Click any row to filter down and view its month-by-month ledger.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-150 bg-slate-900 text-white text-[10px] uppercase tracking-wider text-center font-bold">
                      <th className="py-2.5 px-3 border-r border-slate-800 text-left">Generator Site Location</th>
                      <th className="border-r border-slate-800">Fuel Used (L)</th>
                      <th className="border-r border-slate-800">Cost of Fuel (₹)</th>
                      <th className="border-r border-slate-800">Billed Revenue (₹)</th>
                      <th className="border-r border-slate-800">Margin (₹)</th>
                      <th className="px-3">Margin (%)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-150 font-semibold text-slate-800 text-center">
                    {perSitePLBreakdown.map(item => {
                      const clientObj = db.clients.find(c => c.id === item.genset.clientId);
                      const clientName = clientObj ? getClientDisplayName(clientObj) : 'Client';
                      return (
                        <tr 
                          key={item.genset.id} 
                          onClick={() => setReportGensetIds([item.genset.id])}
                          className="hover:bg-slate-50 cursor-pointer transition-all duration-150 group"
                        >
                          <td className="py-2.5 px-3 border-r border-slate-150 text-left font-black bg-slate-50/20 group-hover:bg-amber-50/50 flex flex-col">
                            <span className="text-slate-800 font-extrabold text-xs">📍 {item.genset.siteName}</span>
                            <span className="text-[9px] text-slate-400 font-medium">DO: {item.genset.zoneName || 'Zone'} | {clientName}</span>
                          </td>
                          <td className="border-r border-slate-150 font-mono">{item.fuelUsed.toFixed(1)} L</td>
                          <td className="border-r border-slate-150 font-mono text-rose-600">
                            {item.costOfFuelUsed === 0 && item.fuelUsed > 0 ? (
                              <div className="inline-flex flex-col items-center justify-center text-[10px] text-rose-600 font-extrabold leading-tight" title="No cost basis found for this site">
                                <span>₹0</span>
                                <span className="text-[8px] bg-red-50 text-red-700 px-1 py-0.5 rounded border border-red-200">⚠ No cost basis</span>
                              </div>
                            ) : (
                              `₹${Math.round(item.costOfFuelUsed).toLocaleString()}`
                            )}
                          </td>
                          <td className="border-r border-slate-150 font-mono text-emerald-600">₹{Math.round(item.billedRevenue).toLocaleString()}</td>
                          <td className={`border-r border-slate-150 font-black font-mono ${item.marginRupees >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {item.marginRupees >= 0 ? '+' : ''}₹{Math.round(item.marginRupees).toLocaleString()}
                          </td>
                          <td className={`font-black font-mono ${item.marginRupees >= 0 ? 'text-emerald-600 font-extrabold' : 'text-rose-600 font-extrabold'}`}>
                            {item.marginPercent.toFixed(1)}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* AUDIT MAIN DATA SPREADSHEET VIEW */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="bg-slate-50 border-b border-slate-200 px-5 py-4 flex justify-between items-center">
              <div>
                <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider">
                  Reconciled Fuel Log Ledger Rows
                </h3>
                <p className="text-[10px] text-slate-400 font-medium">
                  Audited list of active months matching currently selected generator sites, clients, or zones.
                </p>
              </div>
              <span className="text-[10px] font-extrabold text-indigo-700 bg-indigo-50 border border-indigo-150 px-2.5 py-1 rounded-md">
                {reportData.filteredGensetsCount} DGs Under Audit
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-150 bg-slate-900 text-white text-[10px] uppercase tracking-wider text-center font-bold">
                    <th className="py-2.5 px-3 border-r border-slate-800 text-left">Month</th>
                    <th className="border-r border-slate-800">Opening Stock (A)</th>
                    <th className="border-r border-slate-800">Fuel Added (B)</th>
                    <th className="border-r border-slate-800">Cost of Added</th>
                    <th className="border-r border-slate-800">Total Stock (C = A+B)</th>
                    <th className="border-r border-slate-800">Closing Stock (D)</th>
                    <th className="border-r border-slate-800 bg-yellow-100/10 text-slate-100">Fuel Used (E = C-D)</th>
                    <th className="border-r border-slate-800">Avg Purchase Price</th>
                    <th className="border-r border-slate-800">Cost of Fuel Used</th>
                    <th className="border-r border-slate-800">Total Run Time</th>
                    <th className="border-r border-slate-800">Actual consumption</th>
                    <th className="border-r border-slate-800 bg-emerald-100/10 text-slate-100">Billed Amount</th>
                    <th className="border-r border-slate-800">Margin (₹)</th>
                    <th className="px-3">Margin (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-150 font-semibold text-slate-800 text-center">
                  {reportData.rows.map(r => (
                    <tr key={r.monthKey} className={`hover:bg-slate-50/50 ${r.hasDiscrepancy ? 'bg-red-50/40' : ''}`}>
                      <td className="py-2.5 px-3 border-r border-slate-150 text-left font-black bg-slate-50/40 flex items-center gap-1.5">
                        {r.hasDiscrepancy && (
                          <AlertTriangle className="h-3.5 w-3.5 text-red-500 shrink-0 animate-pulse" title="Recorded closing stock exceeds total available fuel" />
                        )}
                        <span>{formatMonthLabel(r.monthKey)}</span>
                      </td>
                      <td className="border-r border-slate-150">{r.openingStock.toFixed(1)} L</td>
                      <td className="border-r border-slate-150">{r.fuelAdded.toFixed(1)} L</td>
                      <td className="border-r border-slate-150 font-mono">₹{Math.round(r.totalAddedCost).toLocaleString()}</td>
                      <td className="border-r border-slate-150 bg-yellow-50/20">{r.totalStock.toFixed(1)} L</td>
                      <td className={`border-r border-slate-150 font-bold ${r.hasDiscrepancy ? 'text-red-600 bg-red-100/20' : ''}`}>
                        <div className="flex items-center justify-center gap-1">
                          <span>{r.closingStock.toFixed(1)} L</span>
                          {r.hasDiscrepancy && <span className="text-[7.5px] bg-red-500 text-white font-black px-1 py-0.5 rounded">ERR</span>}
                        </div>
                      </td>
                      <td className={`border-r border-slate-150 font-black text-slate-900 ${r.hasDiscrepancy ? 'bg-red-200/40 text-red-700' : 'bg-yellow-100/30'}`}>{r.fuelUsed.toFixed(1)} L</td>
                      <td className="border-r border-slate-150 text-slate-500 font-mono">₹{r.avgRate.toFixed(2)}</td>
                      <td className="border-r border-slate-150 text-rose-600 font-extrabold font-mono">
                        {r.fuelCostValue === 0 && r.fuelUsed > 0 ? (
                          <div className="inline-flex flex-col items-center justify-center text-[10px] text-rose-600 font-extrabold leading-tight" title="No cost basis found for this period">
                            <span>₹0</span>
                            <span className="text-[8px] bg-red-50 text-red-700 px-1 py-0.5 rounded border border-red-200">⚠ No cost basis</span>
                          </div>
                        ) : (
                          `₹${Math.round(r.fuelCostValue).toLocaleString()}`
                        )}
                      </td>
                      <td className="border-r border-slate-150 font-bold">{(r.runningHoursDec).toFixed(1)} hrs</td>
                      <td className="border-r border-slate-150 font-mono font-black">{r.actualConsumptionRate.toFixed(2)} L/hr</td>
                      <td className="border-r border-slate-150 text-right pr-3 font-black text-emerald-600 bg-slate-50/20">₹{Math.round(r.billedAmount).toLocaleString()}</td>
                      <td className={`border-r border-slate-150 text-right pr-3 font-black ${r.billedAmount - r.fuelCostValue >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {r.billedAmount - r.fuelCostValue >= 0 ? '+' : ''}₹{Math.round(r.billedAmount - r.fuelCostValue).toLocaleString()}
                      </td>
                      <td className={`font-black ${r.billedAmount - r.fuelCostValue >= 0 ? 'text-emerald-600 font-extrabold' : 'text-rose-600 font-extrabold'}`}>
                        {(r.billedAmount > 0 ? ((r.billedAmount - r.fuelCostValue) / r.billedAmount) * 100 : 0).toFixed(1)}%
                      </td>
                    </tr>
                  ))}

                  {/* GRAND TOTAL LEDGER ROW */}
                  <tr className="bg-slate-100 font-black text-[12px] border-t-2 border-slate-300 border-b-4 border-double border-slate-400">
                    <td className="py-3 px-3 border-r border-slate-200 text-left">GRAND TOTAL</td>
                    <td className="border-r border-slate-200">{reportData.totalOpening.toFixed(1)} L</td>
                    <td className="border-r border-slate-200">{reportData.totalAdded.toFixed(1)} L</td>
                    <td className="border-r border-slate-200 font-mono">₹{Math.round(reportData.totalAddedCost).toLocaleString()}</td>
                    <td className="border-r border-slate-200">-</td>
                    <td className="border-r border-slate-200">{reportData.totalClosing.toFixed(1)} L</td>
                    <td className="border-r border-slate-200 text-slate-950 font-black bg-yellow-100/40">{reportData.totalUsed.toFixed(1)} L</td>
                    <td className="border-r border-slate-200 text-slate-500 font-mono">₹{reportData.overallAverageRate.toFixed(2)}</td>
                    <td className="border-r border-slate-200 text-rose-700 font-black">₹{Math.round(reportData.totalUsedCost).toLocaleString()}</td>
                    <td className="border-r border-slate-200">{(reportData.totalMinutes / 60).toFixed(1)} hrs</td>
                    <td className="border-r border-slate-200 text-slate-900">{reportData.overallActualConsumption.toFixed(2)} L/hr</td>
                    <td className="border-r border-slate-200 text-right pr-3 text-emerald-700 bg-slate-50/30">₹{Math.round(reportData.totalBilled).toLocaleString()}</td>
                    <td className={`border-r border-slate-200 text-right pr-3 text-indigo-700`}>
                      {reportData.profitLossDiff >= 0 ? '+' : ''}₹{Math.round(reportData.profitLossDiff).toLocaleString()}
                    </td>
                    <td className="text-center text-indigo-700 font-extrabold">
                      {(reportData.totalBilled > 0 ? (reportData.profitLossDiff / reportData.totalBilled) * 100 : 0).toFixed(1)}%
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            
            <div className="bg-slate-50/60 border-t border-slate-150 px-5 py-3 text-[10px] text-slate-500 font-semibold">
              * <strong className="text-slate-700">Standard Consumption:</strong> Calculated from Fuel Used ÷ Meter-Recorded Running Hours.
            </div>
          </div>

        </div>
      )}

      {/* Edit Fuel Purchase Modal Overlay */}
      {editingPurchase && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-40 animate-fade-in font-sans">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full overflow-hidden">
            <div className="bg-slate-50 px-6 py-4 border-b border-slate-100 flex justify-between items-center">
              <h3 className="text-xs font-black text-slate-800 uppercase tracking-widest flex items-center gap-1.5">
                <Edit className="h-4 w-4 text-amber-500" />
                Edit Fuel Purchase Entry
              </h3>
              <button 
                onClick={() => setEditingPurchase(null)}
                className="text-slate-400 hover:text-slate-600 font-extrabold text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 space-y-4 text-xs">
              {/* Purchase Date */}
              <div className="space-y-1">
                <label className="text-[9px] font-black text-slate-400 uppercase">Purchase Date *</label>
                <input
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                  required
                />
              </div>

              {/* Qty & Rate */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[9px] font-black text-slate-400 uppercase">Quantity (Liters) *</label>
                  <input
                    type="number"
                    step="any"
                    value={editQuantity}
                    onChange={(e) => setEditQuantity(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500"
                    placeholder="e.g. 150"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] font-black text-slate-400 uppercase">Rate per Liter (₹) *</label>
                  <input
                    type="number"
                    step="any"
                    value={editRate}
                    onChange={(e) => setEditRate(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-bold text-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500"
                    placeholder="₹ e.g. 96.50"
                    required
                  />
                </div>
              </div>

              {/* Tank Type & Invoice */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[9px] font-black text-slate-400 uppercase">Target Storage Tank</label>
                  <select
                    value={editTank}
                    onChange={(e) => setEditTank(e.target.value as 'Main' | 'External')}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer"
                  >
                    <option value="Main">Main Tank ({activeGenset.mainTankCapacity || 500}L)</option>
                    {activeGenset.hasExternalTank !== false && (
                      <option value="External">External Tank ({activeGenset.externalTankCapacity || 200}L)</option>
                    )}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] font-black text-slate-400 uppercase">Invoice / Bill Number</label>
                  <input
                    type="text"
                    placeholder="e.g., INV-9021"
                    value={editInvoiceNo}
                    onChange={(e) => setEditInvoiceNo(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                  />
                </div>
              </div>

              {/* Supplier & Filled By */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[9px] font-black text-slate-400 uppercase">Vendor / Supplier</label>
                  <input
                    type="text"
                    placeholder="IOC Dealer"
                    value={editVendor}
                    onChange={(e) => setEditVendor(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[9px] font-black text-slate-400 uppercase">Filled / Logged By</label>
                  <input
                    type="text"
                    value={editLoggedBy}
                    onChange={(e) => setEditLoggedBy(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingPurchase(null)}
                  className="w-1/2 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold rounded-lg transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="w-1/2 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black uppercase tracking-wider rounded-lg transition-all"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
