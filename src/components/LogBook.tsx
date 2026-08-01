/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useRef } from 'react';

// Helper to format YYYY-MM-DD input date to robust DD.MM.YYYY format
function formatDateDMY(dateStr: string): string {
  if (!dateStr) return 'N/A';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    const yyyy = parts[0];
    const mm = parts[1];
    const dd = parts[2];
    return `${dd}.${mm}.${yyyy}`;
  }
  try {
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const yyyy = d.getFullYear();
      return `${dd}.${mm}.${yyyy}`;
    }
  } catch (err) {
    // Ignore error
  }
  return dateStr;
}
import { AppDatabase, SiteLog, LogEntry, Genset } from '../types';
import { getZonePriceForGenset } from '../utils/pricing';
import { 
  parseMeterToMinutes, 
  formatMinutesToTime, 
  formatMinutesToDecimal, 
  calculateDurationMinutes,
  formatCurrency
} from '../utils/time';
import { 
  Plus, 
  Trash2, 
  Clock, 
  Save, 
  AlertCircle, 
  CheckCircle, 
  Sparkles,
  ChevronRight,
  TrendingUp,
  Activity,
  Calculator,
  Eye,
  PenTool,
  Lock,
  Unlock,
  Check,
  Building,
  Calendar,
  FileSpreadsheet,
  Edit2,
  X,
  Printer,
  Info,
  MapPin,
  User,
  Cpu,
  Search
} from 'lucide-react';

// Helper routine to detect time range overlap between entries on the same day
function checkTimeOverlap(
  entries: LogEntry[],
  date: string,
  startTime: string,
  endTime: string,
  excludeEntryId?: string
): { hasOverlap: boolean; conflictingEntry?: LogEntry } {
  if (!entries || entries.length === 0) return { hasOverlap: false };

  const [sH, sM] = startTime.split(':').map(n => parseInt(n, 10) || 0);
  const [eH, eM] = endTime.split(':').map(n => parseInt(n, 10) || 0);
  const startMins = sH * 60 + sM;
  let endMins = eH * 60 + eM;
  if (endMins < startMins) {
    endMins += 24 * 60; // cross midnight
  }

  for (const entry of entries) {
    if (excludeEntryId && entry.id === excludeEntryId) continue;
    if (entry.date !== date) continue;

    const [esH, esM] = (entry.startTime || '00:00').split(':').map(n => parseInt(n, 10) || 0);
    const [eeH, eeM] = (entry.endTime || '00:00').split(':').map(n => parseInt(n, 10) || 0);
    const eStartMins = esH * 60 + esM;
    let eEndMins = eeH * 60 + eeM;
    if (eEndMins < eStartMins) {
      eEndMins += 24 * 60;
    }

    if (Math.max(startMins, eStartMins) < Math.min(endMins, eEndMins)) {
      return { hasOverlap: true, conflictingEntry: entry };
    }
  }

  return { hasOverlap: false };
}

interface LogBookProps {
  db: AppDatabase;
  onUpdateDb: (updater: (prev: AppDatabase) => AppDatabase) => void;
  selectedMonth: string;
  activeGensetId?: string;
  setActiveGensetId?: (id: string) => void;
  userRole?: 'admin' | 'operator';
  operatorGensetId?: string;
}

export default function LogBook({ 
  db, 
  onUpdateDb, 
  selectedMonth, 
  activeGensetId, 
  setActiveGensetId,
  userRole = 'admin',
  operatorGensetId = ''
}: LogBookProps) {
  // Main modes: 'entry' (for Data Entry) or 'view' (for viewing logs)
  const [currentMode, setCurrentMode] = useState<'entry' | 'view'>('entry');

  // Pre-calculate initial selection values from deep-link prop, if present
  const initialSelection = useMemo(() => {
    // If operator mode, override deep link selection to enforce lock security
    if (userRole === 'operator' && operatorGensetId) {
      const g = db.gensets.find(item => item.id === operatorGensetId);
      if (g) {
        const c = db.clients.find(cli => cli.id === g.clientId);
        return {
          zone: c?.zone || '',
          clientId: g.clientId,
          gensetId: operatorGensetId
        };
      }
    }
    if (activeGensetId) {
      const g = db.gensets.find(item => item.id === activeGensetId);
      if (g) {
        const c = db.clients.find(cli => cli.id === g.clientId);
        return {
          zone: c?.zone || '',
          clientId: g.clientId,
          gensetId: activeGensetId
        };
      }
    }
    return null;
  }, [activeGensetId, userRole, operatorGensetId, db.gensets, db.clients]);

  // Unified selections for guided workflow
  const [selectedDo, setSelectedDo] = useState<string>(() => {
    return initialSelection?.zone || '';
  });
  const [selectedClientId, setSelectedClientId] = useState<string>(() => {
    return initialSelection?.clientId || '';
  });
  const [selectedSiteId, setSelectedSiteId] = useState<string>(() => {
    if (initialSelection?.gensetId) {
      const g = db.gensets.find(item => item.id === initialSelection.gensetId);
      if (g?.siteId) return g.siteId;
    }
    return '';
  });
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(selectedMonth);
  const [selectedGensetId, setSelectedGensetId] = useState<string>(() => {
    return initialSelection?.gensetId || '';
  });

  // Derived list of sites for the active client
  const availableSites = useMemo(() => {
    if (!selectedClientId) return [];
    const formalSites = (db.sites || []).filter(s => s.clientId === selectedClientId);
    
    const siteMap = new Map<string, { id: string; name: string }>();
    formalSites.forEach(s => siteMap.set(s.id, { id: s.id, name: s.name }));

    const clientGensets = db.gensets.filter(g => g.clientId === selectedClientId);
    clientGensets.forEach(g => {
      if (g.siteId && !siteMap.has(g.siteId)) {
        const siteObj = (db.sites || []).find(s => s.id === g.siteId);
        if (siteObj) {
          siteMap.set(siteObj.id, { id: siteObj.id, name: siteObj.name });
        } else {
          siteMap.set(g.siteId, { id: g.siteId, name: g.siteName || 'Site Location' });
        }
      } else if (!g.siteId && g.siteName) {
        const fallbackId = `legacy-site-${g.id}`;
        siteMap.set(fallbackId, { id: fallbackId, name: g.siteName });
      }
    });

    return Array.from(siteMap.values());
  }, [db.sites, db.gensets, selectedClientId]);

  // Derived list of gensets for the active site
  const siteGensets = useMemo(() => {
    if (!selectedSiteId) {
      return db.gensets.filter(g => g.clientId === selectedClientId);
    }
    return db.gensets.filter(g => {
      if (g.siteId) return g.siteId === selectedSiteId;
      if (`legacy-site-${g.id}` === selectedSiteId) return true;
      if (g.id === selectedSiteId) return true;
      if (g.clientId === selectedClientId) {
        const siteObj = (db.sites || []).find(s => s.id === selectedSiteId);
        if (siteObj && g.siteName === siteObj.name) return true;
      }
      return false;
    });
  }, [db.gensets, db.sites, selectedSiteId, selectedClientId]);

  // Lock selection for active site operators
  useEffect(() => {
    if (userRole === 'operator' && operatorGensetId) {
      const g = db.gensets.find(item => item.id === operatorGensetId);
      if (g) {
        const c = db.clients.find(cli => cli.id === g.clientId);
        if (c) {
          setSelectedDo(c.zone || '');
          setSelectedClientId(c.id);
        }
        if (g.siteId) {
          setSelectedSiteId(g.siteId);
        } else {
          setSelectedSiteId(`legacy-site-${g.id}`);
        }
        setSelectedGensetId(operatorGensetId);
      }
    }
  }, [userRole, operatorGensetId, db.gensets, db.clients]);

  // Sync deep linked selection from Dashboard
  useEffect(() => {
    if (activeGensetId) {
      const g = db.gensets.find(item => item.id === activeGensetId);
      if (g) {
        const c = db.clients.find(cli => cli.id === g.clientId);
        if (c) {
          if (c.zone) {
            setSelectedDo(c.zone);
          }
          setSelectedClientId(c.id);
        }
        if (g.siteId) {
          setSelectedSiteId(g.siteId);
        } else {
          setSelectedSiteId(`legacy-site-${g.id}`);
        }
        setSelectedGensetId(activeGensetId);
        
        // Stabilize selections by postponing clearing of deep-link flag
        const timer = setTimeout(() => {
          if (setActiveGensetId) {
            setActiveGensetId('');
          }
        }, 120);
        return () => clearTimeout(timer);
      }
    }
  }, [activeGensetId, db.gensets, db.clients, setActiveGensetId]);

  // Auto-fill states for timings entering
  const [newStart, setNewStart] = useState<string>('00:00');
  const [newEnd, setNewEnd] = useState<string>('00:00');
  
  // Date selection state restricted to months
  const [newEntryDate, setNewEntryDate] = useState<string>(() => {
    return `${selectedMonthKey}-01`;
  });

  const dateInputRef = useRef<HTMLInputElement>(null);

  // Quick Search Jump to Site states
  const [siteSearchQuery, setSiteSearchQuery] = useState('');
  const [showSearchSuggestions, setShowSearchSuggestions] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const searchedGensets = useMemo(() => {
    if (!siteSearchQuery.trim()) return [];
    const query = siteSearchQuery.toLowerCase();
    return db.gensets.filter(g => 
      g.siteName.toLowerCase().includes(query) || 
      (g.capacity && g.capacity.toLowerCase().includes(query))
    );
  }, [db.gensets, siteSearchQuery]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setShowSearchSuggestions(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleSelectSite = (genset: Genset) => {
    const client = db.clients.find(c => c.id === genset.clientId);
    if (client) {
      if (client.zone) {
        setSelectedDo(client.zone);
      }
      setSelectedClientId(client.id);
    }
    setSelectedGensetId(genset.id);
    setSiteSearchQuery('');
    setShowSearchSuggestions(false);
  };

  const renderLiveTimeHint = (value: string) => {
    if (!value) return null;
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (trimmed.includes(':')) return null;
    
    const parsedFloat = parseFloat(trimmed);
    if (isNaN(parsedFloat) || parsedFloat <= 0) return null;
    
    const mins = parseMeterToMinutes(trimmed);
    const formattedTime = formatMinutesToTime(mins);
    return (
      <span className="text-[10px] font-semibold text-indigo-600 bg-indigo-50/75 px-1.5 py-0.5 rounded border border-indigo-100/70 mt-1 inline-block animate-fadeIn font-mono">
        = {formattedTime} Hrs
      </span>
    );
  };

  // List level row editing states
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editEntryDate, setEditEntryDate] = useState<string>('');
  const [editEntryStart, setEditEntryStart] = useState<string>('00:00');
  const [editEntryEnd, setEditEntryEnd] = useState<string>('00:00');

  // 1. Compute list of unique DO (zones) from all client records
  const dosList = useMemo(() => {
    const zones = new Set(db.clients.map(c => c.zone).filter(Boolean));
    return Array.from(zones);
  }, [db.clients]);

  // Sync default guided selections
  useEffect(() => {
    // Skip default synchronization if there is an active deep link being settled
    if (activeGensetId) return;

    if (dosList.length > 0 && !selectedDo) {
      setSelectedDo(dosList[0]);
    }
  }, [dosList, selectedDo, activeGensetId]);

  useEffect(() => {
    // Skip default synchronization if there is an active deep link being settled
    if (activeGensetId) return;

    if (selectedDo) {
      const filteredClients = db.clients.filter(c => c.zone === selectedDo);
      if (filteredClients.length > 0) {
        if (!filteredClients.some(c => c.id === selectedClientId)) {
          setSelectedClientId(filteredClients[0].id);
        }
      } else {
        setSelectedClientId('');
      }
    }
  }, [selectedDo, db.clients, selectedClientId, activeGensetId]);

  useEffect(() => {
    // Skip default synchronization if there is an active deep link being settled
    if (activeGensetId) return;

    if (selectedClientId) {
      if (availableSites.length > 0) {
        if (!availableSites.some(s => s.id === selectedSiteId)) {
          setSelectedSiteId(availableSites[0].id);
        }
      } else {
        setSelectedSiteId('');
      }
    } else {
      setSelectedSiteId('');
    }
  }, [selectedClientId, availableSites, selectedSiteId, activeGensetId]);

  useEffect(() => {
    // Skip default synchronization if there is an active deep link being settled
    if (activeGensetId) return;

    if (selectedSiteId || selectedClientId) {
      if (siteGensets.length > 0) {
        if (!siteGensets.some(g => g.id === selectedGensetId)) {
          setSelectedGensetId(siteGensets[0].id);
        }
      } else {
        setSelectedGensetId('');
      }
    } else {
      setSelectedGensetId('');
    }
  }, [selectedSiteId, selectedClientId, siteGensets, selectedGensetId, activeGensetId]);

  // Handle parent month selection synchronization
  useEffect(() => {
    setSelectedMonthKey(selectedMonth);
    setNewEntryDate(`${selectedMonth}-01`);
  }, [selectedMonth]);

  // Sync date when month key is selected locally
  useEffect(() => {
    setNewEntryDate(`${selectedMonthKey}-01`);
  }, [selectedMonthKey]);

  // Helper function to fetch the previous month's string key
  const getPreviousMonthKey = (monthKey: string): string => {
    if (!monthKey) return '';
    const [yearStr, monthStr] = monthKey.split('-');
    let year = parseInt(yearStr, 10);
    let month = parseInt(monthStr, 10);
    month = month - 1;
    if (month === 0) {
      month = 12;
      year = year - 1;
    }
    return `${year}-${month.toString().padStart(2, '0')}`;
  };

  // Helper routine to look up the closing meter reading of the previous month
  const getAutoStartMeter = (gensetId: string, monthKey: string): { value: string; isFromPrevious: boolean; prevMonth: string } => {
    const targetSiteId = activeGenset?.siteId;
    // First, check if there is an actual saved log in key database
    const savedLog = db.siteLogs.find(l => (targetSiteId && l.siteId === targetSiteId && l.monthKey === monthKey) || (l.gensetId === gensetId && l.monthKey === monthKey));
    if (savedLog && savedLog.startMeter && savedLog.startMeter !== '0.0') {
      return { value: savedLog.startMeter, isFromPrevious: false, prevMonth: '' };
    }
    
    // Check previous month's closing reading
    const prevMonth = getPreviousMonthKey(monthKey);
    const prevLog = db.siteLogs.find(l => (targetSiteId && l.siteId === targetSiteId && l.monthKey === prevMonth) || (l.gensetId === gensetId && l.monthKey === prevMonth));
    if (prevLog && prevLog.endMeter && prevLog.endMeter !== '0.0') {
      return { value: prevLog.endMeter, isFromPrevious: true, prevMonth };
    }
    return { value: '0.0', isFromPrevious: false, prevMonth: '' };
  };

  // 12-month sequence centering selected month
  const availableMonthsList = useMemo(() => {
    const list = [];
    const [yearStr, monthStr] = selectedMonth.split('-');
    const middleYear = parseInt(yearStr, 10);
    const middleMonth = parseInt(monthStr, 10);
    
    // 8 months back, 4 months forward
    for (let i = -8; i <= 4; i++) {
      const d = new Date(middleYear, middleMonth - 1 + i, 1);
      const yStr = d.getFullYear();
      const mStr = (d.getMonth() + 1).toString().padStart(2, '0');
      const key = `${yStr}-${mStr}`;
      list.push({
        key,
        label: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      });
    }
    return list;
  }, [selectedMonth]);

  // Support independent selection without limit (Year & Month)
  const yearsList = useMemo(() => {
    let minYear = new Date().getFullYear();
    db.siteLogs.forEach(log => {
      if (log.monthKey) {
        const yr = parseInt(log.monthKey.split('-')[0]);
        if (!isNaN(yr) && yr < minYear) {
          minYear = yr;
        }
      }
    });
    if (minYear > 2025) {
      minYear = 2025;
    }
    const maxYear = new Date().getFullYear() + 1;
    const years = [];
    for (let y = minYear; y <= maxYear; y++) {
      years.push(String(y));
    }
    return years;
  }, [db.siteLogs]);

  const monthsArray = [
    { value: '01', label: 'January' },
    { value: '02', label: 'February' },
    { value: '03', label: 'March' },
    { value: '04', label: 'April' },
    { value: '05', label: 'May' },
    { value: '06', label: 'June' },
    { value: '07', label: 'July' },
    { value: '08', label: 'August' },
    { value: '09', label: 'September' },
    { value: '10', label: 'October' },
    { value: '11', label: 'November' },
    { value: '12', label: 'December' },
  ];

  const [numYear, numMonth] = useMemo(() => {
    const parts = selectedMonthKey.split('-');
    return [parts[0] || '2026', parts[1] || '04'];
  }, [selectedMonthKey]);

  // Info details of active components
  const activeGenset = useMemo(() => {
    return db.gensets.find(g => g.id === selectedGensetId);
  }, [db.gensets, selectedGensetId]);

  // Compute stats on last month info
  const lastMonthInfo = useMemo(() => {
    if (!selectedGensetId || !selectedMonthKey) return { hasPrev: false, prevMonth: '', endMeter: '0.0', prevClosingFuel: 0 };
    const prevMonth = getPreviousMonthKey(selectedMonthKey);
    const targetSiteId = activeGenset?.siteId;
    const prevLog = db.siteLogs.find(l => (targetSiteId && l.siteId === targetSiteId && l.monthKey === prevMonth) || (l.gensetId === selectedGensetId && l.monthKey === prevMonth));
    
    return {
      hasPrev: !!prevLog,
      prevMonth,
      endMeter: prevLog?.endMeter || '0.0',
      prevClosingFuel: prevLog?.fuelClosingStock ?? 0
    };
  }, [db.siteLogs, selectedGensetId, selectedMonthKey, activeGenset]);

  // Retrive the active log record
  const currentSiteLog = useMemo(() => {
    if (!selectedGensetId || !selectedMonthKey) return null;
    const targetSiteId = activeGenset?.siteId;
    
    let log = db.siteLogs.find(l => (targetSiteId && l.siteId === targetSiteId && l.monthKey === selectedMonthKey) || (l.gensetId === selectedGensetId && l.monthKey === selectedMonthKey));
    if (!log) {
      const autoStart = getAutoStartMeter(selectedGensetId, selectedMonthKey);
      log = {
        id: `temp-${selectedGensetId}-${selectedMonthKey}`,
        siteId: targetSiteId || '',
        gensetId: selectedGensetId,
        monthKey: selectedMonthKey,
        startMeter: autoStart.value,
        endMeter: autoStart.value, // initialize to same
        entries: [],
        fuelOpeningStock: lastMonthInfo.prevClosingFuel,
        isSubmitted: false
      };
    } else {
      // Always enforce the actual previous month's closing stock as opening stock
      log = {
        ...log,
        siteId: targetSiteId || log.siteId || '',
        fuelOpeningStock: lastMonthInfo.prevClosingFuel
      };
    }
    return log;
  }, [db.siteLogs, selectedGensetId, selectedMonthKey, lastMonthInfo, activeGenset]);

  const activeClient = useMemo(() => {
    return db.clients.find(c => c.id === selectedClientId);
  }, [db.clients, selectedClientId]);

  // Memoized zone clients and gensets for print batch lists
  const zoneClients = useMemo(() => {
    return db.clients.filter(c => c.zone === selectedDo);
  }, [db.clients, selectedDo]);

  const zoneGensets = useMemo(() => {
    return db.gensets.filter(g => zoneClients.some(c => c.id === g.clientId));
  }, [db.gensets, zoneClients]);

  // Precise calculations helper to extract printing parameters for any single generator
  const getGensetPrintProps = (g: Genset) => {
    const c = db.clients.find(cli => cli.id === g.clientId);
    const log = db.siteLogs.find(l => l.gensetId === g.id && l.monthKey === selectedMonthKey) || {
      id: `temp-${g.id}-${selectedMonthKey}`,
      gensetId: g.id,
      monthKey: selectedMonthKey,
      startMeter: '0.0',
      endMeter: '0.0',
      entries: [],
      isSubmitted: false
    };

    const entries = log.entries || [];
    const clockMins = entries.reduce((sum, e) => sum + e.durationMinutes, 0);

    const startM = parseMeterToMinutes(log.startMeter);
    const endM = parseMeterToMinutes(log.endMeter);
    const meterDiffMins = Math.max(0, endM - startM);

    // Fuel & cost calculations (using shared utility function)
    const priceConfig = getZonePriceForGenset(db, g, c, selectedMonthKey);
    const averagePrice = priceConfig.averagePrice;

    const fuelLitres = (clockMins / 60) * g.dieselQuantityPerHour;
    const dieselCost = Math.round(fuelLitres * averagePrice);
    
    const gstRate = 0.18;
    const csgstRate = 0.09;

    const cgstAmount = g.gstType === 'CGST_SGST' ? Math.round(dieselCost * csgstRate) : 0;
    const sgstAmount = g.gstType === 'CGST_SGST' ? Math.round(dieselCost * csgstRate) : 0;
    const igstAmount = g.gstType === 'IGST' ? Math.round(dieselCost * gstRate) : 0;
    const totalTax = cgstAmount + sgstAmount + igstAmount;
    const grandTally = dieselCost + totalTax;

    const activeContract = db.contracts?.find(con => ((g.siteId && con.siteId === g.siteId) || con.siteId === g.id) && con.status === 'active') || null;
    const isWithoutFuel = g.fuelType === 'without_fuel' || (activeContract && activeContract.fuelType === 'without_fuel');

    return {
      client: c,
      siteLog: log,
      clockMins,
      meterDiffMins,
      averagePrice,
      fuelLitres,
      dieselCost,
      totalTax,
      grandTally,
      doesTallySynchronize: Math.abs(clockMins - meterDiffMins) < 1.0,
      isWithoutFuel
    };
  };

  // Print sheet handling
  const handlePrint = () => {
    window.print();
  };

  // Handle saving the log safely
  const saveLogRecord = (updatedLog: SiteLog) => {
    const targetSiteId = activeGenset?.siteId;
    onUpdateDb(prev => {
      const idx = prev.siteLogs.findIndex(
        l => (targetSiteId && l.siteId === targetSiteId && l.monthKey === selectedMonthKey) || (l.gensetId === selectedGensetId && l.monthKey === selectedMonthKey)
      );
      let newLogs = [...prev.siteLogs];
      
      const finalizedPayload = {
        ...updatedLog,
        id: idx >= 0 ? prev.siteLogs[idx].id : `log-${selectedGensetId}-${selectedMonthKey}`,
        siteId: targetSiteId || updatedLog.siteId || '',
        gensetId: selectedGensetId,
        monthKey: selectedMonthKey,
        fuelOpeningStock: lastMonthInfo.prevClosingFuel
      };

      if (idx >= 0) {
        newLogs[idx] = finalizedPayload;
      } else {
        newLogs.push(finalizedPayload);
      }
      return { ...prev, siteLogs: newLogs };
    });
  };

  // Safe manual meter fields update
  const handleMeterFieldChange = (field: 'start' | 'end', val: string) => {
    if (!currentSiteLog) return;
    const format = activeGenset?.meterFormat || 'HH:MM';
    
    let sanitized = val;
    if (format === 'HH:MM') {
      // Allow only numbers and colons. Strip dot (.) when typing
      sanitized = val.replace(/[^0-9:]/g, '');
      // Ensure only one colon
      const colonCount = (sanitized.match(/:/g) || []).length;
      if (colonCount > 1) {
        const parts = sanitized.split(':');
        sanitized = parts[0] + ':' + parts.slice(1).join('');
      }
    } else {
      // DECIMAL
      // Allow only numbers and periods. Strip colon (:) when typing
      sanitized = val.replace(/[^0-9.]/g, '');
      // Ensure only one period
      const dotCount = (sanitized.match(/\./g) || []).length;
      if (dotCount > 1) {
        const parts = sanitized.split('.');
        sanitized = parts[0] + '.' + parts.slice(1).join('');
      }
    }

    const updated = {
      ...currentSiteLog,
      startMeter: field === 'start' ? sanitized : currentSiteLog.startMeter,
      endMeter: field === 'end' ? sanitized : currentSiteLog.endMeter
    };
    saveLogRecord(updated);
  };

  // Appending timing entry row
  const handleAppendClockRow = () => {
    if (!currentSiteLog || !newStart || !newEnd || !newEntryDate) return;
    
    // Validation 2: Entry date within selected monthKey
    if (!newEntryDate.startsWith(selectedMonthKey)) {
      alert(`Validation Error: Entry date (${newEntryDate}) must fall within the selected billing month (${selectedMonthKey}).`);
      return;
    }

    const durationMins = calculateDurationMinutes(newStart, newEnd);
    if (durationMins <= 0) {
      alert('Validation Error: End time must be after start time.');
      return;
    }

    // Validation 3: Overlap check between same-day clock entries
    const overlapResult = checkTimeOverlap(currentSiteLog.entries || [], newEntryDate, newStart, newEnd);
    if (overlapResult.hasOverlap && overlapResult.conflictingEntry) {
      alert(`Validation Error: Overlapping entry detected!\n\nThe time interval ${newStart} - ${newEnd} on ${newEntryDate} overlaps with existing entry ${overlapResult.conflictingEntry.startTime} - ${overlapResult.conflictingEntry.endTime}.\n\nDouble-counting time ranges on the same day is not permitted.`);
      return;
    }

    const newEntry: LogEntry = {
      id: `entry-${Date.now()}`,
      date: newEntryDate,
      startTime: newStart,
      endTime: newEnd,
      durationMinutes: durationMins
    };

    const updated = {
      ...currentSiteLog,
      entries: [...(currentSiteLog.entries || []), newEntry]
    };

    saveLogRecord(updated);

    // Reset timings for fast sequential logging
    setNewStart('00:00');
    setNewEnd('00:00');

    // Auto focus back on date selection column for rapid data entry sequence
    setTimeout(() => {
      dateInputRef.current?.focus();
    }, 50);
  };

  // Remove timing entry
  const handleRemoveClockRow = (entryId: string) => {
    if (!currentSiteLog) return;
    const updated = {
      ...currentSiteLog,
      entries: (currentSiteLog.entries || []).filter(e => e.id !== entryId)
    };
    saveLogRecord(updated);
  };

  // Row editing initiation
  const startEditing = (entry: LogEntry) => {
    setEditingEntryId(entry.id);
    setEditEntryDate(entry.date || '');
    setEditEntryStart(entry.startTime || '00:00');
    setEditEntryEnd(entry.endTime || '00:00');
  };

  // Save edited row
  const handleSaveEdit = () => {
    if (!currentSiteLog || !editingEntryId) return;

    // Validation 2: Entry date within selected monthKey
    if (!editEntryDate.startsWith(selectedMonthKey)) {
      alert(`Validation Error: Entry date (${editEntryDate}) must fall within the selected billing month (${selectedMonthKey}).`);
      return;
    }

    const durMins = calculateDurationMinutes(editEntryStart, editEntryEnd);
    if (durMins <= 0) {
      alert('Validation Error: End time must be after start time.');
      return;
    }

    // Validation 3: Overlap check
    const overlapResult = checkTimeOverlap(currentSiteLog.entries || [], editEntryDate, editEntryStart, editEntryEnd, editingEntryId);
    if (overlapResult.hasOverlap && overlapResult.conflictingEntry) {
      alert(`Validation Error: Overlapping entry detected!\n\nThe time interval ${editEntryStart} - ${editEntryEnd} on ${editEntryDate} overlaps with existing entry ${overlapResult.conflictingEntry.startTime} - ${overlapResult.conflictingEntry.endTime}.`);
      return;
    }

    const updatedEntries = (currentSiteLog.entries || []).map(e => {
      if (e.id === editingEntryId) {
        return {
          ...e,
          date: editEntryDate,
          startTime: editEntryStart,
          endTime: editEntryEnd,
          durationMinutes: durMins
        };
      }
      return e;
    });
    saveLogRecord({
      ...currentSiteLog,
      entries: updatedEntries
    });
    setEditingEntryId(null);
  };

  // Cancel editing
  const handleCancelEdit = () => {
    setEditingEntryId(null);
  };

  // Final submit state toggling
  const handleToggleSubmitState = (submitState: boolean) => {
    if (!currentSiteLog) return;
    const updated = {
      ...currentSiteLog,
      isSubmitted: submitState
    };
    saveLogRecord(updated);
  };

  // Aggregate duration totals helper
  const grandTotalMins = useMemo(() => {
    if (!currentSiteLog || !currentSiteLog.entries) return 0;
    return currentSiteLog.entries.reduce((sum, e) => sum + e.durationMinutes, 0);
  }, [currentSiteLog]);

  // Live preview duration for clock timing entry prior to quick-adding
  const livePreviewDuration = useMemo(() => {
    if (!newStart || !newEnd) return 0;
    return calculateDurationMinutes(newStart, newEnd);
  }, [newStart, newEnd]);

  // Compute difference based on start meter / end meter
  const meterDifferenceMins = useMemo(() => {
    if (!currentSiteLog) return 0;
    const startM = parseMeterToMinutes(currentSiteLog.startMeter);
    const endM = parseMeterToMinutes(currentSiteLog.endMeter);
    return Math.max(0, endM - startM);
  }, [currentSiteLog]);

  const doesTallySynchronize = Math.abs(grandTotalMins - meterDifferenceMins) < 1.0;

  const isEmptyLog = useMemo(() => {
    if (!currentSiteLog) return true;
    const hasEntries = currentSiteLog.entries && currentSiteLog.entries.length > 0;
    return grandTotalMins === 0 && meterDifferenceMins === 0 && !hasEntries && !currentSiteLog.isNilSubmission;
  }, [currentSiteLog, grandTotalMins, meterDifferenceMins]);

  const isValidToSubmit = useMemo(() => {
    if (!currentSiteLog) return false;
    if (currentSiteLog.isNilSubmission) return true;
    
    const hasEntries = currentSiteLog.entries && currentSiteLog.entries.length > 0;
    const startM = parseMeterToMinutes(currentSiteLog.startMeter);
    const endM = parseMeterToMinutes(currentSiteLog.endMeter);
    const endMeterGreater = endM > startM;
    
    return hasEntries && endMeterGreater;
  }, [currentSiteLog]);

  // Formatting output string for display
  const formatMonthKeyLabel = (mKey: string) => {
    const [year, month] = mKey.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1, 1);
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  return (
    <>
      <div className="space-y-4 font-sans" id="guided-logbook-container">
      
      {/* 1. Mode Bar: Segmented Switch for 'Entry' and 'View' */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-slate-800 shadow-sm">
        <div>
          <h2 className="text-sm font-black uppercase tracking-wider flex items-center gap-1.5 text-indigo-600">
            <FileSpreadsheet className="h-4 w-4" />
            Log Book Register
          </h2>
          <p className="text-[10px] text-slate-500">
            Record client periods or compile audits across Divisional Offices (DOs).
          </p>
        </div>

        {/* Tab Buttons */}
        <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200 gap-1 text-xs text-slate-800">
          <button
            onClick={() => setCurrentMode('entry')}
            className={`px-3 py-1.5 rounded-md font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
              currentMode === 'entry' 
                ? 'bg-indigo-600 text-white shadow-sm' 
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
            }`}
          >
            <PenTool className="h-3.5 w-3.5" />
            Log Book Entry
          </button>
          
          <button
            onClick={() => setCurrentMode('view')}
            className={`px-3 py-1.5 rounded-md font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
              currentMode === 'view' 
                ? 'bg-indigo-600 text-white shadow-sm' 
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            View
          </button>
        </div>
      </div>

      {/* 2. Unified Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        
        {/* Left Side: Location Filters Panel */}
        <div className="lg:col-span-1 bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-4">
          <div className="border-b border-slate-100 pb-2.5">
            <h3 className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1">
              <Building className="h-4 w-4 text-indigo-600" />
              Location Filters
            </h3>
            <p className="text-[10px] text-slate-400 mt-0.5">Select division, client, period, and site.</p>
          </div>

          {/* Operator Lock Notice Block / Name Badges Panel */}
          {userRole === 'operator' ? (
            <div className="space-y-4 pt-1" id="operator-assigned-badges-container">
              <div className="bg-sky-50/70 border border-sky-150 p-3 rounded-xl text-xs text-sky-850 space-y-1">
                <div className="flex items-center gap-1.5 font-extrabold text-sky-950 uppercase text-[9px] tracking-wider">
                  <Lock className="h-3.5 w-3.5 text-sky-600" />
                  Operator Access Mode
                </div>
                <p className="leading-relaxed font-semibold text-[11px]">
                  Your logging records are locked to your designated generator site.
                </p>
              </div>

              <div className="space-y-2.5">
                <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">
                  Assigned Site Batches
                </span>
                
                {/* 1. D.O. Name Batch */}
                <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-150 relative overflow-hidden">
                  <span className="text-[8px] font-extrabold text-slate-450 uppercase block tracking-wider mb-0.5">Division Office (D.O)</span>
                  <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Building className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                    <span>{selectedDo || 'Not Assigned'}</span>
                  </div>
                </div>

                {/* 2. Client Name Batch */}
                <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-150 relative overflow-hidden">
                  <span className="text-[8px] font-extrabold text-slate-450 uppercase block tracking-wider mb-0.5">Client Particulars</span>
                  <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <CheckCircle className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                    <span>{activeClient?.name || 'No Client Assigned'}</span>
                  </div>
                </div>

                {/* 3. Genset Site Name Batch */}
                <div className="bg-blue-50/70 border border-blue-150 p-3 rounded-lg relative overflow-hidden">
                  <span className="text-[8px] font-extrabold text-blue-500 uppercase block tracking-wider mb-1">Assigned Generator Site</span>
                  <div className="text-xs font-black text-blue-900 flex items-center gap-1.5">
                    <span className="text-sm shrink-0">⚡</span>
                    <span className="truncate">{activeGenset?.siteName || 'No Generator assigned'}</span>
                  </div>
                  {activeGenset?.capacity && (
                    <span className="inline-block mt-1.5 text-[9px] font-extrabold bg-blue-100 text-blue-850 px-1.5 py-0.5 rounded-md">
                      Capacity: {activeGenset.capacity}
                    </span>
                  )}
                </div>
              </div>

              {/* Month selective Step (only interactive item left for operator) */}
              <div className="space-y-1.5 pt-3 border-t border-slate-100">
                <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-blue-600" />
                  <span>Choose Month Period</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[8px] uppercase font-black text-slate-400 block mb-0.5">Year</label>
                    <select
                      value={numYear}
                      onChange={(e) => {
                        const newYear = e.target.value;
                        const combined = `${newYear}-${numMonth}`;
                        setSelectedMonthKey(combined);
                      }}
                      className="w-full text-xs font-bold rounded-lg border border-slate-200 p-1.5 bg-white text-slate-850 font-mono focus:outline-none cursor-pointer"
                    >
                      {yearsList.map(y => (
                        <option key={y} value={y}>{y}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[8px] uppercase font-black text-slate-400 block mb-0.5">Month</label>
                    <select
                      value={numMonth}
                      onChange={(e) => {
                        const newMonth = e.target.value;
                        const combined = `${numYear}-${newMonth}`;
                        setSelectedMonthKey(combined);
                      }}
                      className="w-full text-xs font-bold rounded-lg border border-slate-200 p-1.5 bg-white text-slate-850 font-mono focus:outline-none cursor-pointer"
                    >
                      {monthsArray.map(m => (
                        <option key={m.value} value={m.value}>{m.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Quick Search Autocomplete */}
              <div ref={searchContainerRef} className="relative space-y-1.5 pb-3.5 border-b border-slate-100">
                <label className="text-[10px] font-black text-indigo-700 uppercase tracking-wider flex items-center gap-1">
                  <Search className="h-3 w-3" />
                  Jump to Site Quick Search
                </label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Type site name..."
                    value={siteSearchQuery}
                    onChange={(e) => {
                      setSiteSearchQuery(e.target.value);
                      setShowSearchSuggestions(true);
                    }}
                    onFocus={() => setShowSearchSuggestions(true)}
                    className="w-full text-xs rounded-lg border border-slate-200 pl-8 pr-2 py-1.5 focus:outline-none bg-slate-50/65 focus:bg-white focus:border-indigo-400 transition"
                  />
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                  {siteSearchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSiteSearchQuery('');
                        setShowSearchSuggestions(false);
                      }}
                      className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                {/* Suggestions list */}
                {showSearchSuggestions && siteSearchQuery.trim() && (
                  <div className="absolute left-0 right-0 z-50 mt-1 max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 shadow-lg animate-fadeIn text-xs">
                    {searchedGensets.length === 0 ? (
                      <div className="p-2 text-slate-400 text-center italic text-[11px]">
                        No matching sites found
                      </div>
                    ) : (
                      searchedGensets.map(g => {
                        const client = db.clients.find(c => c.id === g.clientId);
                        return (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => handleSelectSite(g)}
                            className="w-full text-left p-2 hover:bg-indigo-50/60 rounded-md transition text-slate-700 hover:text-slate-900 flex flex-col gap-0.5"
                          >
                            <span className="font-bold text-[11.5px] truncate">{g.siteName}</span>
                            <span className="text-[9.5px] text-slate-400 font-medium">
                              {client?.name || 'N/A'} • {client?.zone || 'N/A'} ({g.capacity || 'No Capacity'})
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              {/* Standard Dropdowns */}
              <div className="space-y-3.5 pt-1">
                {/* D.O. Select */}
                <div className="space-y-1">
                  <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">
                    Division Office (DO)
                  </label>
                  <div className="relative">
                    <MapPin className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                    <select
                      value={selectedDo}
                      onChange={(e) => setSelectedDo(e.target.value)}
                      className="w-full text-xs font-bold rounded-lg border border-slate-200 pl-8 pr-2 py-2 text-slate-700 bg-white hover:border-slate-300 focus:outline-none cursor-pointer transition shadow-xxs"
                    >
                      {dosList.length === 0 ? (
                        <option value="">No DO Available</option>
                      ) : (
                        dosList.map(doName => (
                          <option key={doName} value={doName}>{doName}</option>
                        ))
                      )}
                    </select>
                  </div>
                </div>

                {/* Client Select */}
                <div className="space-y-1">
                  <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">
                    Client Particulars
                  </label>
                  <div className="relative">
                    <User className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                    <select
                      value={selectedClientId}
                      onChange={(e) => setSelectedClientId(e.target.value)}
                      disabled={!selectedDo}
                      className={`w-full text-xs font-bold rounded-lg border pl-8 pr-2 py-2 text-slate-700 focus:outline-none cursor-pointer transition shadow-xxs ${
                        !selectedDo ? 'bg-slate-50 border-slate-150 opacity-60 cursor-not-allowed text-slate-400' : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {db.clients.filter(c => c.zone === selectedDo).length === 0 ? (
                        <option value="">No Clients Listed</option>
                      ) : (
                        db.clients
                          .filter(c => c.zone === selectedDo)
                          .map(client => (
                            <option key={client.id} value={client.id}>{client.name}</option>
                          ))
                      )}
                    </select>
                  </div>
                </div>

                {/* Period Select */}
                <div className="space-y-1">
                  <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">
                    Billing Cycle Period
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={numYear}
                      onChange={(e) => {
                        const newYear = e.target.value;
                        const combined = `${newYear}-${numMonth}`;
                        setSelectedMonthKey(combined);
                      }}
                      className="w-full text-xs font-bold rounded-lg border border-slate-200 p-2 bg-white text-slate-700 font-mono focus:outline-none cursor-pointer hover:border-slate-300 transition shadow-xxs"
                    >
                      {yearsList.map(y => (
                        <option key={y} value={y}>{y}</option>
                      ))}
                    </select>
                    <select
                      value={numMonth}
                      onChange={(e) => {
                        const newMonth = e.target.value;
                        const combined = `${numYear}-${newMonth}`;
                        setSelectedMonthKey(combined);
                      }}
                      className="w-full text-xs font-bold rounded-lg border border-slate-200 p-2 bg-white text-slate-700 font-mono focus:outline-none cursor-pointer hover:border-slate-300 transition shadow-xxs"
                    >
                      {monthsArray.map(m => (
                        <option key={m.value} value={m.value}>{m.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Site Location Select */}
                <div className="space-y-1">
                  <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">
                    Site Location
                  </label>
                  <div className="relative">
                    <Building className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-indigo-500 pointer-events-none" />
                    <select
                      value={selectedSiteId}
                      onChange={(e) => setSelectedSiteId(e.target.value)}
                      disabled={!selectedClientId}
                      className={`w-full text-xs font-bold rounded-lg border pl-8 pr-2 py-2 text-slate-700 focus:outline-none cursor-pointer transition shadow-xxs ${
                        !selectedClientId ? 'bg-slate-50 border-slate-150 opacity-60 cursor-not-allowed text-slate-400' : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {availableSites.length === 0 ? (
                        <option value="">No Sites Listed</option>
                      ) : (
                        availableSites.map(site => (
                          <option key={site.id} value={site.id}>{site.name}</option>
                        ))
                      )}
                    </select>
                  </div>
                </div>

                {/* Generator Set (DG) Select */}
                <div className="space-y-1">
                  <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">
                    Generator Set (DG)
                  </label>
                  <div className="relative">
                    <Cpu className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-emerald-600 pointer-events-none" />
                    <select
                      value={selectedGensetId}
                      onChange={(e) => setSelectedGensetId(e.target.value)}
                      disabled={!selectedSiteId && !selectedClientId}
                      className={`w-full text-xs font-extrabold rounded-lg border pl-8 pr-2 py-2 cursor-pointer transition shadow-xxs focus:outline-none ${
                        (!selectedSiteId && !selectedClientId)
                          ? 'bg-slate-50 border-slate-100 opacity-60 cursor-not-allowed text-slate-400'
                          : 'bg-emerald-50/60 border-emerald-250 text-emerald-900 hover:border-emerald-350'
                      }`}
                    >
                      {siteGensets.length === 0 ? (
                        <option value="">No DGs at this location</option>
                      ) : (
                        siteGensets.map(g => (
                          <option key={g.id} value={g.id}>
                            {g.dgTag ? `${g.dgTag} - ` : ''}{g.capacity} ({g.siteName})
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>
              </div>
            </div>
          )}



        </div>

        {/* Right Side: Tabular displays & functional triggers */}
        <div className="lg:col-span-3 space-y-4">
          
          {selectedGensetId && currentSiteLog && activeGenset ? (
            
            currentMode === 'entry' ? (
              
              /* =========================================
                 DATA ENTRY VIEW 
                 ========================================= */
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-5">
                
                {/* Header Information strip */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-150 gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-black text-slate-800">{activeGenset.siteName}</h2>
                      <span className="bg-slate-100 text-slate-700 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded border border-slate-200">
                        Site Location
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Division: <strong className="text-slate-700">{selectedDo}</strong> | 
                      Billing Cycle: <strong className="text-slate-700">{formatMonthKeyLabel(selectedMonthKey)}</strong>
                    </p>
                  </div>

                  {/* Submission locks check banner */}
                  {currentSiteLog.isSubmitted ? (
                    <div className="bg-red-50 text-red-800 text-xs font-bold p-2 px-3 rounded-lg border border-red-100 flex items-center gap-2">
                      <Lock className="h-4 w-4 shrink-0" />
                      <div>
                        <span className="block uppercase text-[10px]">Logged & Locked</span>
                        <span className="text-[9px] text-red-500 font-normal">Unlock down below to edit details</span>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-emerald-50 text-emerald-800 text-xs font-bold p-2 px-3 rounded-lg border border-emerald-100 flex items-center gap-2">
                      <Unlock className="h-4 w-4 shrink-0" />
                      <div>
                        <span className="block uppercase text-[10px]">Active Draft status</span>
                        <span className="text-[9px] text-emerald-600 font-normal">Safe to add timing values</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* NIL Submission Toggle Card */}
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                      <div className={`h-2.5 w-2.5 rounded-full ${currentSiteLog.isNilSubmission ? 'bg-amber-500 animate-pulse' : 'bg-slate-350'}`}></div>
                      Nil Submission (No Running Hours)
                    </h4>
                    <p className="text-[10px] text-slate-400 mt-0.5 leading-normal">
                      Enable this option if this generator had absolutely zero running hours in this cycle. This will skip invoice and fuel bill processing.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={!!currentSiteLog.isNilSubmission}
                        disabled={!!currentSiteLog.isSubmitted}
                        onChange={(e) => {
                          const isChecked = e.target.checked;
                          if (isChecked) {
                            const entriesCount = currentSiteLog.entries ? currentSiteLog.entries.length : 0;
                            if (entriesCount > 0) {
                              const confirmClear = window.confirm(`This log has ${entriesCount} clock entries recorded. Marking it as NIL will clear them. Continue?`);
                              if (!confirmClear) {
                                return;
                              }
                            }
                          }
                          const updated = {
                            ...currentSiteLog,
                            isNilSubmission: isChecked,
                            endMeter: isChecked ? currentSiteLog.startMeter : currentSiteLog.endMeter,
                            entries: isChecked ? [] : currentSiteLog.entries
                          };
                          saveLogRecord(updated);
                        }}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-500"></div>
                    </label>
                    <span className="text-xs font-bold text-slate-705 shrink-0">
                      {currentSiteLog.isNilSubmission ? 'Marked NIL' : 'Active Log'}
                    </span>
                  </div>
                </div>

                {/* Automation Info Notification for start reading tracking */}
                {lastMonthInfo.hasPrev && (
                  <div className="bg-blue-50/80 rounded-xl border border-blue-100 p-2.5 px-3 flex items-start gap-2 text-xs">
                    <Sparkles className="h-4 w-4 text-blue-650 shrink-0 mt-0.5" />
                    <div className="text-blue-800 text-[11px] leading-relaxed">
                      <strong>💡 Smart Auto-Fill Enabled:</strong> Standard start meter reading is loaded directly from the closing reading of the last month (<strong>{lastMonthInfo.endMeter} Hours</strong> recorded during <strong>{formatMonthKeyLabel(lastMonthInfo.prevMonth)}</strong>).
                    </div>
                  </div>
                )}

                {/* Meter readings inputs */}
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                  <div className="border-b border-slate-200 pb-2">
                    <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1">
                      📟 Physical Meter Readings Tally
                    </h4>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 animate-fadeIn">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                        Starting Meter Reading (Hrs)
                      </label>
                      {lastMonthInfo.hasPrev && (
                        <span className="text-[9.5px] font-black text-blue-800 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100 shrink-0 uppercase tracking-wide">
                          Prev Clos: {lastMonthInfo.endMeter} Hrs
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      value={currentSiteLog.startMeter}
                      onChange={(e) => handleMeterFieldChange('start', e.target.value)}
                      disabled={!!currentSiteLog.isSubmitted}
                      className="w-full text-xs font-bold p-2 rounded border border-slate-200 bg-white font-mono focus:outline-none"
                      placeholder="e.g. 197.30"
                    />
                    {renderLiveTimeHint(currentSiteLog.startMeter)}
                    <p className="text-[9px] text-slate-400">Loads from previous closing value.</p>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Closing Meter Reading (Hrs)
                    </label>
                    <input
                      type="text"
                      value={currentSiteLog.isNilSubmission ? currentSiteLog.startMeter : currentSiteLog.endMeter}
                      onChange={(e) => handleMeterFieldChange('end', e.target.value)}
                      disabled={!!currentSiteLog.isSubmitted || !!currentSiteLog.isNilSubmission}
                      className={`w-full text-xs font-bold p-2 rounded border border-slate-200 font-mono focus:outline-none ${currentSiteLog.isNilSubmission ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-white'}`}
                      placeholder="e.g. 205.10"
                    />
                    {!currentSiteLog.isNilSubmission && renderLiveTimeHint(currentSiteLog.endMeter)}
                    <p className="text-[9px] text-slate-400">
                      {currentSiteLog.isNilSubmission ? 'Locked to start meter for NIL' : 'Enter final month physical reading.'}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Calculated Difference
                    </label>
                    <div className="p-2 border border-slate-200 rounded text-xs font-bold font-mono bg-white flex justify-between items-center text-slate-800 h-9">
                      <span>{formatMinutesToTime(meterDifferenceMins)} Hrs</span>
                      <span className="text-slate-400 text-[10px]">({formatMinutesToDecimal(meterDifferenceMins, 2)} decimals)</span>
                    </div>
                    <p className="text-[9px] text-slate-400">Derived from physical meter check.</p>
                  </div>
                </div>

                {!currentSiteLog.isNilSubmission && parseMeterToMinutes(currentSiteLog.endMeter) < parseMeterToMinutes(currentSiteLog.startMeter) && (
                  <div className="bg-red-50 text-red-800 text-xs font-bold p-2.5 rounded-lg border border-red-200 flex items-center gap-2 mt-2">
                    <AlertCircle className="h-4 w-4 text-red-600 shrink-0" />
                    <span>Validation Error: Closing meter reading ({currentSiteLog.endMeter}) is less than starting meter reading ({currentSiteLog.startMeter}). Please enter a valid closing reading ≥ starting reading.</span>
                  </div>
                )}
                </div>

                {/* Monthly Fuel Stock Levels (Liters) Configuration */}
                {currentSiteLog && (
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
                        ⛽ Monthly Fuel Stock Settings (Liters)
                      </h4>
                      {lastMonthInfo.hasPrev && (
                        <span className="text-[9.5px] font-black text-amber-850 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-100">
                          Prev Month's Closing Stock: {lastMonthInfo.prevClosingFuel} L
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                          Opening Fuel Level (Liters)
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={lastMonthInfo.prevClosingFuel}
                          disabled={true}
                          className="w-full text-xs font-bold p-2 rounded border border-slate-200 bg-slate-100 text-slate-500 font-mono focus:outline-none cursor-not-allowed"
                          placeholder="e.g. 120"
                        />
                        <p className="text-[9px] text-slate-400">Opening stock of fuel. Auto-populated from previous month's closing stock.</p>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                          Closing Fuel Level (Liters)
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={currentSiteLog.fuelClosingStock ? currentSiteLog.fuelClosingStock : ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            const parsed = parseFloat(val);
                            const updated = {
                              ...currentSiteLog,
                              fuelClosingStock: val === '' ? undefined : (isNaN(parsed) ? undefined : parsed)
                            };
                            saveLogRecord(updated);
                          }}
                          disabled={!!currentSiteLog.isSubmitted}
                          className="w-full text-xs font-bold p-2 rounded border border-slate-200 bg-white font-mono focus:outline-none"
                          placeholder="e.g. 250"
                        />
                        <p className="text-[9px] text-slate-400">Physical closing stock at month-end to reflect in fuel logs.</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Clock timing records section */}
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 pb-2 gap-2">
                    <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <Clock className="h-4 w-4 text-blue-600" />
                      Generator Clock Timings List
                    </h3>
                  </div>

                  {/* Log entries table */}
                  <div className="border border-slate-200 rounded-lg overflow-hidden shadow-2xs">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-400 text-[10px] font-extrabold uppercase tracking-wide">
                          <th className="py-2.5 px-3 text-center w-12">SL</th>
                          <th className="py-2.5 px-3">Run Date</th>
                          <th className="py-2.5 px-3">Start Clock</th>
                          <th className="py-2.5 px-3">End Clock</th>
                          <th className="py-2.5 px-3 text-right">Run Duration</th>
                          <th className="py-2.5 px-3 text-center w-24">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-150 font-mono text-slate-700">
                        {(!currentSiteLog.entries || currentSiteLog.entries.length === 0) ? (
                          <tr>
                            <td colSpan={6} className="py-12 font-sans text-center bg-white">
                              <div className="flex flex-col items-center justify-center max-w-md mx-auto space-y-2 p-4">
                                <div className="p-3 bg-slate-50 text-slate-450 rounded-full border border-slate-150">
                                  <Clock className="h-6 w-6 text-slate-400" />
                                </div>
                                <h4 className="text-slate-800 font-bold text-sm">No clock entries added yet</h4>
                                <p className="text-slate-500 text-xs leading-normal">
                                  Use the quick-add form below to record generator running logs for this site location.
                                </p>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          currentSiteLog.entries.map((entry, index) => {
                            const entryLabelDate = entry.date ? formatDateDMY(entry.date) : 'N/A';
                            const isEditing = editingEntryId === entry.id;

                            if (isEditing) {
                              return (
                                <tr key={entry.id} className="bg-blue-50/40 hover:bg-blue-50/60 transition">
                                  <td className="py-2.5 px-3 text-center font-sans text-slate-400 font-bold">{index + 1}</td>
                                  <td className="py-2 px-3">
                                    <input
                                      type="date"
                                      value={editEntryDate}
                                      onChange={(e) => setEditEntryDate(e.target.value)}
                                      className="text-xs font-sans p-1 rounded border border-slate-300 bg-white"
                                    />
                                  </td>
                                  <td className="py-2 px-3 text-left">
                                    <input
                                      type="text"
                                      value={editEntryStart}
                                      onChange={(e) => setEditEntryStart(e.target.value)}
                                      className="text-xs font-mono p-1 rounded border border-slate-300 bg-white w-24 block"
                                      placeholder="10:30 or 10.5"
                                    />
                                    {renderLiveTimeHint(editEntryStart)}
                                  </td>
                                  <td className="py-2 px-3 text-left">
                                    <input
                                      type="text"
                                      value={editEntryEnd}
                                      onChange={(e) => setEditEntryEnd(e.target.value)}
                                      className="text-xs font-mono p-1 rounded border border-slate-300 bg-white w-24 block"
                                      placeholder="12:30 or 12.5"
                                    />
                                    {renderLiveTimeHint(editEntryEnd)}
                                  </td>
                                  <td className="py-2 px-3 text-right font-extrabold text-blue-755">
                                    {formatMinutesToTime(calculateDurationMinutes(editEntryStart, editEntryEnd))} Hrs
                                  </td>
                                  <td className="py-2 px-3 text-center font-sans">
                                    <div className="flex items-center justify-center gap-1.5">
                                      <button
                                        onClick={handleSaveEdit}
                                        className="text-emerald-700 hover:text-emerald-900 p-1 bg-emerald-50 rounded border border-emerald-200 cursor-pointer"
                                        title="Save differences"
                                      >
                                        <Check className="h-3.5 w-3.5" />
                                      </button>
                                      <button
                                        onClick={handleCancelEdit}
                                        className="text-slate-500 hover:text-slate-800 p-1 bg-slate-100 rounded border border-slate-200 cursor-pointer"
                                        title="Cancel edit"
                                      >
                                        <X className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            }

                            return (
                              <tr key={entry.id} className="hover:bg-slate-50/50 transition">
                                <td className="py-2.5 px-3 text-center font-sans text-slate-400 font-bold">{index + 1}</td>
                                <td className="py-2.5 px-3 text-slate-705 font-medium font-sans">{entryLabelDate}</td>
                                <td className="py-2.5 px-3 font-semibold">{entry.startTime} Hrs</td>
                                <td className="py-2.5 px-3 font-semibold">{entry.endTime} Hrs</td>
                                <td className="py-2.5 px-3 text-right font-extrabold text-blue-750">
                                  {formatMinutesToTime(entry.durationMinutes)} Hrs
                                </td>
                                <td className="py-2.5 px-3 text-center font-sans">
                                  <div className="flex items-center justify-center gap-1.5">
                                    <button
                                      onClick={() => startEditing(entry)}
                                      disabled={!!currentSiteLog.isSubmitted}
                                      className="text-slate-400 hover:text-blue-650 p-1 transition rounded cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                                      title="Edit entry"
                                    >
                                      <Edit2 className="h-3.5 w-3.5 text-blue-500" />
                                    </button>
                                    <button
                                      onClick={() => handleRemoveClockRow(entry.id)}
                                      disabled={!!currentSiteLog.isSubmitted}
                                      className="text-slate-400 hover:text-red-650 p-1 transition rounded cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                                      title="Delete entry"
                                    >
                                      <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}

                        {currentSiteLog.entries && currentSiteLog.entries.length > 0 && (
                          <tr className="bg-slate-50 font-sans font-extrabold text-slate-800 border-t border-slate-200">
                            <td colSpan={4} className="py-2.5 px-3 text-right uppercase text-xs tracking-wider border-r border-slate-150">
                              Grand Total Log Hours:
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono text-blue-700 text-sm font-black">
                              {formatMinutesToTime(grandTotalMins)} Hrs
                            </td>
                            <td></td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Add timing form block */}
                  {currentSiteLog.isNilSubmission ? (
                    <div className="bg-amber-50 p-4 rounded-xl border border-amber-250 text-center text-xs text-amber-800 leading-normal font-sans space-y-1 mt-2">
                      <strong className="block uppercase text-[10.5px] text-amber-900">⚠️ Skip Mode (NIL Submission)</strong>
                      <span className="block text-[11px] text-amber-700">This generator is flagged as a NIL Submission with zero running hours. Clock entry recording is blocked.</span>
                    </div>
                  ) : currentSiteLog.isSubmitted ? (
                    <div className="bg-red-50 p-4 rounded-xl border border-red-100 text-center text-xs text-red-800 leading-normal font-sans">
                      ⚠️ Data Entry is locked because this site log sheet has been **submitted**. Please retract submission to adjust or add new logs.
                    </div>
                  ) : (
                    <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2.5 mt-2">
                      <h4 className="text-[10px] font-extrabold text-slate-600 uppercase tracking-widest pl-1">
                        Add Generator Clock Timing Record (with duration preview)
                      </h4>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
                        
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wide">
                            Running Date
                          </label>
                          <input
                            ref={dateInputRef}
                            type="date"
                            value={newEntryDate}
                            min={`${selectedMonthKey}-01`}
                            max={`${selectedMonthKey}-${new Date(parseInt(numYear,10), parseInt(numMonth,10), 0).getDate()}`}
                            onChange={(e) => setNewEntryDate(e.target.value)}
                            className="w-full text-xs font-semibold p-1.5 rounded border border-slate-200 bg-white"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wide">
                            Start Clock (Time)
                          </label>
                          <input
                            type="text"
                            value={newStart}
                            onChange={(e) => setNewStart(e.target.value)}
                            className="w-full text-xs font-semibold p-1.5 rounded border border-slate-200 bg-white font-mono"
                            placeholder="e.g. 10.5 or 10:30"
                          />
                          {renderLiveTimeHint(newStart)}
                        </div>

                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wide">
                            End Clock (Time)
                          </label>
                          <input
                            type="text"
                            value={newEnd}
                            onChange={(e) => setNewEnd(e.target.value)}
                            className="w-full text-xs font-semibold p-1.5 rounded border border-slate-200 bg-white font-mono"
                            placeholder="e.g. 12.5 or 12:30"
                          />
                          {renderLiveTimeHint(newEnd)}
                        </div>

                        <div className="space-y-1">
                          <label className="text-[9px] font-bold text-slate-400 uppercase tracking-wide">
                            Duration Preview
                          </label>
                          <div className="p-1.5 border border-slate-200 rounded text-xs font-bold font-mono bg-blue-50 text-blue-700 text-center h-8.5 flex items-center justify-center">
                            {formatMinutesToTime(livePreviewDuration)} Hrs
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={handleAppendClockRow}
                          className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs py-2 px-3.5 rounded-lg flex items-center justify-center gap-1 transition-all h-8.5 w-full cursor-pointer uppercase tracking-wider text-center"
                        >
                          <Plus className="h-4 w-4" />
                          ADD
                        </button>

                      </div>
                    </div>
                  )}

                  {/* Real-time audit metrics summary moved to the bottom of the list as explicitly requested */}
                  <div className="bg-slate-55 p-3 rounded-xl border border-slate-200 mt-3 font-mono text-xs">
                    <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2 font-sans">
                      Audit Reconciliation Metrics Summary
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-center">
                      <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                        <span className="text-[9px] uppercase font-sans font-extrabold text-slate-400 block mb-1">Clock Log Total</span>
                        <strong className="text-blue-600 text-sm font-black">{formatMinutesToTime(grandTotalMins)} Hrs</strong>
                      </div>
                      <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                        <span className="text-[9px] uppercase font-sans font-extrabold text-slate-400 block mb-1">Meter Run Total</span>
                        <strong className="text-emerald-600 text-sm font-black">{formatMinutesToTime(meterDifferenceMins)} Hrs</strong>
                      </div>
                      <div className={`p-2.5 rounded-lg border ${
                        isEmptyLog
                          ? 'bg-slate-50 border-slate-200 text-slate-500'
                          : meterDifferenceMins - grandTotalMins === 0 
                            ? 'bg-emerald-50 border-emerald-250 text-emerald-800' 
                            : 'bg-amber-50 border-amber-250 text-amber-900'
                      }`}>
                        <span className="text-[9px] uppercase font-sans font-extrabold text-slate-400 block mb-1">Calculation Difference</span>
                        <strong className="text-sm font-black block">
                          {isEmptyLog ? (
                            <span>No data entered yet</span>
                          ) : meterDifferenceMins - grandTotalMins === 0 ? (
                            <span>0 Hrs (Perfect Match)</span>
                          ) : meterDifferenceMins - grandTotalMins > 0 ? (
                            <span>+{formatMinutesToTime(meterDifferenceMins - grandTotalMins)} Hrs remaining</span>
                          ) : (
                            <span>-{formatMinutesToTime(grandTotalMins - meterDifferenceMins)} Hrs over-logged</span>
                          )}
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Entry Discrepancy Warning Callout */}
                {!doesTallySynchronize && !isEmptyLog && !currentSiteLog?.isNilSubmission && (
                  <div className="bg-amber-50 border border-amber-300 p-3 rounded-xl flex items-start gap-2.5 text-amber-900 shadow-sm animate-fadeIn">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="text-xs space-y-0.5">
                      <strong className="font-extrabold uppercase tracking-wide block text-amber-950 text-[11px]">
                        ⚠️ Entry Discrepancy Warning
                      </strong>
                      <p className="leading-snug text-[11px]">
                        Clock duration (<strong>{formatMinutesToTime(grandTotalMins)} Hrs</strong>) differs from Meter Run Hours (<strong>{formatMinutesToTime(meterDifferenceMins)} Hrs</strong>) by <strong>{formatMinutesToTime(Math.abs(grandTotalMins - meterDifferenceMins))} Hrs</strong>. Please double-check before saving or submitting.
                      </p>
                    </div>
                  </div>
                )}

                {/* Audit & Submit options zone as explicitly requested */}
                <div className="border-t border-slate-150 pt-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                  
                  <div className="flex items-center gap-2">
                    <div className={`p-2 rounded ${
                      isEmptyLog 
                        ? 'bg-slate-100 text-slate-650' 
                        : doesTallySynchronize 
                          ? 'bg-emerald-100 text-emerald-800' 
                          : 'bg-rose-100 text-rose-800'
                    } text-[10px] font-bold uppercase`}>
                      {isEmptyLog 
                        ? '● No Data' 
                        : doesTallySynchronize 
                          ? '● Fully Tallied' 
                          : '● Unbalanced'
                      }
                    </div>
                    <span className="text-[11px] text-slate-500 font-medium leading-tight">
                      {isEmptyLog
                        ? 'Please enter log entries and meter readings'
                        : doesTallySynchronize 
                          ? 'Clock matches physical start/end differences' 
                          : 'Discrepancy detected between clock registers and physical meter meters'
                      }
                    </span>
                  </div>

                  {currentSiteLog.isSubmitted ? (
                    <button
                      type="button"
                      onClick={() => handleToggleSubmitState(false)}
                      className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs p-2 px-4 rounded-lg flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Unlock className="h-4 w-4" />
                      Retract & Re-open Entry Mode
                    </button>
                  ) : (
                    <div className="flex flex-col items-end gap-2">
                      {!isValidToSubmit && (
                        <span className="text-[11px] text-rose-600 font-bold max-w-xs text-right leading-tight">
                          Add at least one clock entry and a meter reading, or mark this as a NIL submission, before submitting.
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={!isValidToSubmit}
                        onClick={() => handleToggleSubmitState(true)}
                        className={`font-bold text-xs p-2 px-5 rounded-lg flex items-center gap-1.5 shadow-sm transition uppercase tracking-wider ${
                          isValidToSubmit 
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer' 
                            : 'bg-slate-300 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <Check className="h-4.5 w-4.5" />
                        Submit & Lock Log Sheet
                      </button>
                    </div>
                  )}

                </div>

              </div>
            ) : (
              <div className="bg-white p-5 rounded-xl border border-slate-150 shadow-sm space-y-4">
                
                {/* View Details Header strip */}
                <div className="border-b border-slate-150 pb-3 flex flex-wrap items-center justify-between gap-2 print:hidden">
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900 block">{activeGenset.siteName} (Genset Log Register)</h2>
                    <p className="text-xs text-slate-450">
                      DO Zone: <strong>{selectedDo}</strong> | Billing cycle: <strong className="text-slate-650">{formatMonthKeyLabel(selectedMonthKey)}</strong>
                    </p>
                  </div>

                  <div className="text-right flex items-center gap-3">
                    <div>
                      <span className="text-[10px] text-slate-400 block uppercase">Log State</span>
                      {currentSiteLog.isSubmitted ? (
                        <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 font-extrabold text-[10px] rounded uppercase block mt-0.5">
                          ● Submitted 🔒
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 bg-amber-100 text-amber-800 font-extrabold text-[10px] rounded uppercase block mt-0.5">
                          ● Draft (Not Submitted)
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handlePrint}
                      className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-3.5 py-2.5 rounded flex items-center gap-1.5 transition shadow-xs cursor-pointer uppercase tracking-wider"
                    >
                      <Printer className="h-4 w-4" />
                      Print Sheet
                    </button>
                  </div>
                </div>

                {/* =========================================
                   PRINTABLE SHEET RENDER
                   ========================================= */}
                <div className="bg-slate-100 p-2 sm:p-4 rounded-xl border border-slate-200 mt-2 overflow-x-auto">
                  <PrintableSiteCard
                    genset={activeGenset}
                    client={activeClient}
                    siteLog={currentSiteLog}
                    clockMins={grandTotalMins}
                    meterDiffMins={meterDifferenceMins}
                    {...getGensetPrintProps(activeGenset)}
                    company={db.company}
                    selectedMonthFormatted={formatMonthKeyLabel(selectedMonthKey)}
                    userRole={userRole}
                  />
                </div>

              </div>
            )

          ) : (
            <div className="bg-white p-12 text-center rounded-xl border border-slate-200 shadow-xs animate-pulse">
              <Activity className="h-10 w-10 text-slate-300 mx-auto mb-2" />
              <p className="text-slate-500 font-bold text-xs uppercase tracking-wide">
                Select Particulars in the guided workflow panel
              </p>
              <p className="text-slate-400 text-[10px] mt-1">
                Choose the DO zone first and choose clients and corresponding generators to display records.
              </p>
            </div>
          )}

        </div>

      </div>

    </div>



    </>
  );
}

interface PrintableSiteCardProps {
  genset: Genset;
  client: any;
  siteLog: SiteLog;
  clockMins: number;
  meterDiffMins: number;
  averagePrice: number;
  fuelLitres: number;
  dieselCost: number;
  totalTax: number;
  grandTally: number;
  doesTallySynchronize: boolean;
  company: any;
  selectedMonthFormatted: string;
  userRole: 'admin' | 'operator';
  isWithoutFuel?: boolean;
}

function PrintableSiteCard({
  genset,
  client,
  siteLog,
  clockMins,
  meterDiffMins,
  averagePrice,
  fuelLitres,
  dieselCost,
  totalTax,
  grandTally,
  doesTallySynchronize,
  company,
  selectedMonthFormatted,
  userRole,
  isWithoutFuel = false
}: PrintableSiteCardProps) {
  const entries = siteLog?.entries || [];

  return (
    <div 
      id="printable-report-card"
      className="bg-white text-black p-6 md:p-8 border border-slate-350 shadow-md font-sans w-full max-w-[800px] leading-relaxed print:shadow-none print:border-none mx-auto text-left relative overflow-hidden"
      style={{ letterSpacing: '0.01em', minHeight: '297mm' }}
    >
      {/* Draft Watermark for printed/PDF log sheets */}
      {!siteLog?.isSubmitted && (
        <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden z-0 select-none">
          <div 
            className="text-[64px] font-black uppercase tracking-widest border-4 border-dashed p-6 rounded-2xl transform -rotate-30 whitespace-nowrap text-center"
            style={{ color: 'rgba(239, 68, 68, 0.08)', borderColor: 'rgba(239, 68, 68, 0.12)' }}
          >
            DRAFT — NOT SUBMITTED
          </div>
        </div>
      )}
      {/* Header / Letterhead Title */}
      <div className="border-b-2 border-slate-300 pb-4 flex justify-between items-start text-left">
        <div>
          {company.logoUrl ? (
            <img 
              referrerPolicy="no-referrer" 
              src={company.logoUrl} 
              alt="Company Logo" 
              className="h-14 object-contain mb-2 max-w-[300px]" 
            />
          ) : null}
          
          {(!company.logoUrl || !company.hideCompanyNameWithLogo) && (
            <h1 className="text-lg font-black uppercase tracking-wider text-slate-900 leading-tight">
              {company.name}
            </h1>
          )}
          <p className="text-[10px] text-slate-500 font-medium max-w-[450px] leading-relaxed mt-1 whitespace-pre-line">
            {company.address} | Tel: {company.contactNumber}
          </p>
          <div className="text-[9px] font-bold text-slate-600 mt-0.5 uppercase">
            GSTIN: {company.gstin} | PAN: {company.pan}
          </div>
        </div>

        <div className="text-right flex flex-col justify-between h-full">
          <div>
            <span className="bg-slate-100 text-slate-800 text-[10px] font-black uppercase px-2.5 py-1 rounded inline-block">
              Genset Log Sheet
            </span>
            <span className="block text-[8px] font-bold text-slate-400 mt-1 uppercase tracking-wider">
              Operational Running Record — Not a Tax Invoice
            </span>
          </div>
          <div className="text-[10px] leading-tight text-slate-500 mt-2">
            <div><strong>Month:</strong> {selectedMonthFormatted}</div>
            {siteLog?.billNo && <div><strong>Ref InvoiceNo:</strong> {siteLog.billNo}</div>}
            {siteLog?.billDate && <div><strong>Date:</strong> {new Date(siteLog.billDate).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</div>}
          </div>
        </div>
      </div>

      {/* Site particulars Grid matching Image 1 constraints */}
      <div className="grid grid-cols-2 border-b border-slate-200 py-3 text-[11px] gap-6 text-left">
        <div>
          <h4 className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">To:</h4>
          <div className="font-extrabold text-slate-900 mt-0.5">{client?.name || 'M/s LIC of India'}</div>
          <div className="text-slate-800 font-bold leading-normal mt-0.5">{genset.siteName}</div>
          <div className="text-slate-600 leading-normal whitespace-pre-line">{genset.siteAddress || client?.address}</div>
          {client?.gstin && <div className="font-mono text-[10px] mt-1"><strong>Client GSTIN:</strong> {client.gstin}</div>}
        </div>

        <div className="bg-slate-50/50 p-2.5 rounded border border-slate-150">
          <h4 className="text-[9px] uppercase font-bold text-slate-400 tracking-wider text-slate-450">Generator & Meter Spec:</h4>
          <div className="font-bold text-slate-800 mt-0.5">Location: <span className="font-extrabold text-blue-900">{genset.siteName}</span></div>
          <div>Genset Capacity: <strong>{genset.capacity}</strong></div>
          <div>Standard Fuel Consumption: <strong>{genset.dieselQuantityPerHour} Ltrs / Hour</strong></div>
        </div>
      </div>

      {/* Meter reading and tally verification card */}
      <div className="my-4 p-3 bg-blue-50/40 rounded border border-blue-100 grid grid-cols-3 gap-2.5 text-[11px] font-mono leading-normal text-left">
        <div>
          <span className="text-[9px] text-slate-400 uppercase font-sans font-bold block">Start Meter Reading</span>
          <span className="text-xs font-bold text-slate-800">{siteLog?.startMeter || '0.0'} Hours</span>
        </div>
        <div>
          <span className="text-[9px] text-slate-400 uppercase font-sans font-bold block">End Meter Reading</span>
          <span className="text-xs font-bold text-slate-800">{siteLog?.endMeter || '0.0'} Hours</span>
        </div>
        <div>
          <span className="text-[9px] text-slate-400 uppercase font-sans font-bold block">Meter Run Hours</span>
          <span className="text-xs font-extrabold text-blue-800 font-mono">
            {formatMinutesToTime(meterDiffMins)} Hrs ({formatMinutesToDecimal(meterDiffMins, 2)} decimals)
          </span>
        </div>
      </div>

      {/* Table of Recorded Clock Entries */}
      <div className="mt-6 space-y-3 text-left">
        <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest font-sans border-l-4 border-indigo-600 pl-2">
          Accumulated Log Timings Tally Breakdown
        </h3>
        
        <table className="w-full text-left text-xs border-collapse border border-slate-300 shadow-xs">
          <thead>
            <tr className="border-b border-slate-300 bg-slate-100/80 text-slate-800 font-extrabold uppercase text-[10px] tracking-widest leading-none">
              <th className="py-3 px-4 text-center border-r border-slate-300 w-16">SL.NO</th>
              <th className="py-3 px-4 border-r border-slate-300">RUNNING DATE</th>
              <th className="py-3 px-4 border-r border-slate-300">START CLOCK</th>
              <th className="py-3 px-4 border-r border-slate-300">END CLOCK</th>
              <th className="py-3 px-4 text-right">TOTAL RUN DURATION</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-250 font-mono text-slate-900 bg-white">
            {!(entries) || entries.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-14 font-sans text-center bg-white">
                  <div className="flex flex-col items-center justify-center max-w-md mx-auto space-y-2.5 p-4">
                    <div className="p-3 bg-slate-50 text-slate-450 rounded-full border border-slate-150">
                      <Clock className="h-7 w-7 text-slate-400" />
                    </div>
                    <h4 className="text-slate-900 font-extrabold text-xs">No clock running entries recorded</h4>
                    <p className="text-slate-500 text-[10.5px] leading-relaxed">
                      No generator run periods or timing details have been entered yet for this month.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              entries.map((e, idx) => {
                const displayDate = e.date ? formatDateDMY(e.date) : '---';
                return (
                  <tr key={e.id} className="hover:bg-slate-50/50 text-slate-900 leading-normal">
                    <td className="py-3 px-4 text-center font-bold text-slate-450 border-r border-slate-200 font-sans">{idx + 1}</td>
                    <td className="py-3 px-4 border-r border-slate-200 font-sans font-extrabold text-slate-850">{displayDate}</td>
                    <td className="py-3 px-4 border-r border-slate-200 font-bold">{e.startTime} Hrs</td>
                    <td className="py-3 px-4 border-r border-slate-200 font-bold">{e.endTime} Hrs</td>
                    <td className="py-3 px-4 text-right font-black text-blue-800">{formatMinutesToTime(e.durationMinutes)} Hrs</td>
                  </tr>
                );
              })
            )}
            {siteLog && entries.length > 0 && (
              <tr className="bg-slate-50 font-bold text-slate-900 border-t-2 border-slate-300 text-sm">
                <td colSpan={4} className="py-3 px-4 uppercase text-right font-sans font-extrabold pr-4 text-xs tracking-wider">
                  Sum Total Running Hours Logged:
                </td>
                <td className="py-3 px-4 text-right font-black text-xl text-blue-900">
                  {formatMinutesToTime(clockMins)} Hrs
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Audit Status Card: compares Clock log to Generator Meter */}
      <div className="border border-slate-250 rounded-lg p-3 bg-slate-50/50 flex items-start gap-2.5 text-[10.5px] leading-relaxed my-5 text-left">
        <Info className="h-4.5 w-4.5 text-blue-600 shrink-0 mt-0.5" />
        <div className="w-full">
          <p className="font-extrabold text-slate-800 uppercase tracking-wider text-[10px]">
            Audit & Compliance Verification Indicator:
          </p>
          <p className="text-slate-600 mt-0.5 font-sans">
            {Math.abs(clockMins - meterDiffMins) < 1.0 ? (
              <span>The accumulated clock sheet duration matches the physical start/ending meter difference.</span>
            ) : (
              <span>The accumulated clock sheet duration does not match the physical start/ending meter difference.</span>
            )}{" "}
            Comparing <strong>Clock Total: {formatMinutesToTime(clockMins)} Hrs</strong> against <strong>Generator Meter Total: {formatMinutesToTime(meterDiffMins)} Hrs</strong>.
          </p>

          {/* Specific metrics grid */}
          <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono text-[10px] bg-white p-2 rounded border border-slate-200">
            <div className="p-1">
              <span className="text-slate-400 uppercase font-sans text-[8px] font-bold block">Clock Log:</span>
              <strong className="text-slate-800 font-bold">{formatMinutesToTime(clockMins)} Hrs</strong>
            </div>
            <div className="p-1">
              <span className="text-slate-400 uppercase font-sans text-[8px] font-bold block">Meter Run:</span>
              <strong className="text-slate-800 font-bold">{formatMinutesToTime(meterDiffMins)} Hrs</strong>
            </div>
            <div className="p-1">
              <span className="text-slate-400 uppercase font-sans text-[8px] font-bold block">Difference:</span>
              <strong className={Math.abs(clockMins - meterDiffMins) < 1.0 ? "text-emerald-700" : "text-amber-750 font-bold"}>
                {Math.abs(clockMins - meterDiffMins) < 1.0 ? (
                  "0 Hrs (Perfect Match)"
                ) : (
                  `${formatMinutesToTime(Math.abs(clockMins - meterDiffMins))} Hrs (${clockMins > meterDiffMins ? 'Over-logged' : 'Under-logged'})`
                )}
              </strong>
            </div>
          </div>

          <div className="mt-2 flex items-center gap-1.5 label-status">
            {Math.abs(clockMins - meterDiffMins) < 1.0 ? (
              <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded text-[9px] uppercase font-sans">
                ● Status: 100% Fully Tally
              </span>
            ) : (
              <span className="px-1.5 py-0.5 bg-amber-100 text-amber-800 font-bold rounded text-[9px] uppercase font-sans">
                ● Status: Unbalanced / Discrepancy
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Verified signatures area */}
      <div className="grid grid-cols-2 gap-8 mt-8 border-t border-slate-200 pt-6 text-[11px] text-left">
        <div>
          {/* Left signature column: Client Site */}
          <div className="flex flex-col justify-end items-start h-full min-h-[90px]">
            <div className="border-t border-slate-350 w-44 pt-1 font-bold text-[10px] uppercase text-slate-800 text-center font-sans">
              Verified & Received By (Client Site)
            </div>
            <div className="text-[9px] text-slate-400 mt-0.5 text-center w-44">Name, Designation & Signature</div>
          </div>
        </div>

        <div className="flex flex-col justify-end items-end h-full text-right min-h-[90px]">
          {/* Right signature column: Vendor */}
          {company.signatureUrl && (
            <div className="mb-2">
              <img 
                referrerPolicy="no-referrer" 
                src={company.signatureUrl} 
                alt="Authorized seal/sign" 
                className="h-16 object-contain" 
              />
            </div>
          )}
          <div className="border-t border-slate-350 w-44 pt-1 font-bold text-[10px] uppercase text-slate-800 text-center font-sans">
            Authorized Sign & Seal
          </div>
          <div className="text-[9px] text-slate-400 mt-0.5 text-center w-44">{company.name}</div>
        </div>
      </div>

      {/* Document Footer */}
      <div className="mt-8 pt-2 border-t border-slate-200 flex justify-between items-center text-[9px] text-slate-400 font-sans">
        <span>* This is a system-generated operational running record.</span>
        <span>Generated: {new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</span>
      </div>
    </div>
  );
}
