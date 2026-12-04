
import { useCallback, useEffect, useState } from 'react';
import { harvestService } from '../services/harvestService.js';
import { locationService } from '../services/locationService.js';
import { harvesterService } from '../services/harvesterService.js';
import { today } from '../utils/formatters.js';

const initialFilters = {
  startDate: '',
  endDate: '',
  locationId: '',
  harvesterId: '',
};

export default function useHarvestData() {
  const [dashboard, setDashboard] = useState(null);
  const [records, setRecords] = useState([]);
  const [locations, setLocations] = useState([]);
  const [harvesters, setHarvesters] = useState([]);
  const [report, setReport] = useState(null);

  const [filters, setFilters] = useState(initialFilters);

  const [reportRange, setReportRange] = useState({
    startDate: `${today.slice(0, 7)}-01`,
    endDate: today,
  });

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Mengambil data master lokasi dan pemanen
  const loadMasters = useCallback(async () => {
    const [loc, harv] = await Promise.all([
      locationService.getAll(),
      harvesterService.getAll(),
    ]);

    setLocations(loc);
    setHarvesters(harv);
  }, []);

  // Mengambil catatan panen
  const loadRecords = useCallback(async () => {
    const data = await harvestService.getAll(filters);
    setRecords(data);
  }, [filters]);

  // Mengambil ringkasan dashboard
  const loadDashboard = useCallback(async () => {
    const data = await harvestService.getDashboardSummary();
    setDashboard(data);
  }, []);

  // Mengambil laporan panen
  const loadReport = useCallback(async () => {
    const data = await harvestService.getReport(reportRange);
    setReport(data);
  }, [reportRange]);

  // Memperbarui seluruh data panen
  const refresh = useCallback(async () => {
    setBusy(true);
    setError('');

    try {
      await Promise.all([
        loadMasters(),
        loadRecords(),
        loadDashboard(),
        loadReport(),
      ]);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }, [loadMasters, loadRecords, loadDashboard, loadReport]);

  // Memuat data master
  useEffect(() => {
    loadMasters().catch((e) => setError(e.message));
  }, [loadMasters]);

  // Memuat dashboard
  useEffect(() => {
    loadDashboard().catch((e) => setError(e.message));
  }, [loadDashboard]);

  // Memuat daftar panen ketika filter berubah
  useEffect(() => {
    loadRecords().catch((e) => setError(e.message));
  }, [loadRecords]);

  // Memuat laporan ketika rentang tanggal berubah
  useEffect(() => {
    loadReport().catch((e) => setError(e.message));
  }, [loadReport]);

  return {
    dashboard,
    records,
    locations,
    harvesters,
    report,
    filters,
    setFilters,
    reportRange,
    setReportRange,
    busy,
    error,
    setError,
    refresh,
  };
}
