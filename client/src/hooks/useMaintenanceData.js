import { useCallback, useEffect, useState } from 'react';
import { maintenanceService } from '../services/maintenanceService.js';
import { today } from '../utils/formatters.js';

const initialFilters = {
  search: '',
  startDate: '',
  endDate: '',
  locationId: '',
  maintenanceType: '',
  harvesterId: '',
  sort: 'newest',
};

const initialMonthRange = {
  startDate: `${today.slice(0, 7)}-01`,
  endDate: today,
};

export default function useMaintenanceData() {
  const [summary, setSummary] = useState(null);
  const [summaryRange, setSummaryRange] = useState(initialMonthRange);
  const [records, setRecords] = useState([]);
  const [filters, setFilters] = useState(initialFilters);
  const [report, setReport] = useState(null);

  const [reportFilters, setReportFilters] = useState({
    ...initialMonthRange,
    locationId: '',
    maintenanceType: '',
  });

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Mengambil ringkasan perawatan
  const loadSummary = useCallback(async () => {
    const data = await maintenanceService.getSummary(summaryRange);
    setSummary(data);
  }, [summaryRange]);

  // Mengambil daftar catatan perawatan
  const loadRecords = useCallback(async () => {
    const data = await maintenanceService.getAll(filters);
    setRecords(data);
  }, [filters]);

  // Mengambil laporan perawatan
  const loadReport = useCallback(async () => {
    const data = await maintenanceService.getReport(reportFilters);
    setReport(data);
  }, [reportFilters]);

  // Memperbarui seluruh data perawatan
  const refreshMaintenance = useCallback(async () => {
    setBusy(true);
    setError('');

    try {
      await Promise.all([
        loadSummary(),
        loadRecords(),
        loadReport(),
      ]);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }, [loadSummary, loadRecords, loadReport]);

  // Memuat ringkasan ketika rentang tanggal berubah
  useEffect(() => {
    loadSummary().catch((e) => setError(e.message));
  }, [loadSummary]);

  // Memuat daftar ketika filter berubah
  useEffect(() => {
    loadRecords().catch((e) => setError(e.message));
  }, [loadRecords]);

  // Memuat laporan ketika filter laporan berubah
  useEffect(() => {
    loadReport().catch((e) => setError(e.message));
  }, [loadReport]);

  return {
    summary,
    summaryRange,
    setSummaryRange,

    records,
    filters,
    setFilters,

    report,
    reportFilters,
    setReportFilters,

    busy,
    error,
    setError,

    refreshMaintenance,
  };
}