
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  HandCoins,
  Wallet,
  Scale,
  ClipboardList,
  Plus,
  RotateCcw,
  RefreshCw,
  CheckCircle2,
  Clock,
  Search,
  X,
  Save,
} from 'lucide-react';

import PageHeading from '../components/common/PageHeading.jsx';
import StatCard from '../components/common/StatCard.jsx';
import { harvestCostService } from '../services/harvestCostService.js';
import HarvestCostRecapDetailPage from './HarvestCostRecapDetailPage.jsx';

const currency = (value) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

const number = (value) =>
  new Intl.NumberFormat('id-ID').format(Number(value) || 0);

const dateFormat = (value) => {
  if (!value) return '-';

  return new Date(value).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const getArray = (response, keys = []) => {
  if (Array.isArray(response)) return response;

  for (const key of keys) {
    if (Array.isArray(response?.[key])) return response[key];
  }

  return [];
};

const getId = (item) => Number(item.id);
const isPaid = (item) =>
  String(item.payment_status ?? item.status ?? '').toLowerCase() === 'paid';
export default function HarvestCostRecapPage() {
  const [estateLocations, setEstateLocations] = useState([]);
  const [recaps, setRecaps] = useState([]);
  const [available, setAvailable] = useState([]);

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [estateLocationId, setEstateLocationId] = useState('');

  const [recipientName, setRecipientName] = useState('');
  const [notes, setNotes] = useState('');
  const [rates, setRates] = useState({});
  const [selectedRecapId, setSelectedRecapId] = useState(null);

  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingAvailable, setLoadingAvailable] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [search, setSearch] = useState('');

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [estateResult, recapResult] = await Promise.all([
        harvestCostService.getEstateLocations(),
        harvestCostService.getRecaps(),
      ]);

      setEstateLocations(
        getArray(estateResult, ['data', 'estateLocations', 'estate_locations'])
      );

      setRecaps(
        getArray(recapResult, ['data', 'recaps', 'items'])
      );
    } catch (err) {
      setError(err.message || 'Gagal mengambil data rekap.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const loadAvailable = async () => {
    if (!startDate || !endDate) {
      setError('Silakan tentukan periode tanggal terlebih dahulu.');
      return;
    }

    if (startDate > endDate) {
      setError('Tanggal awal tidak boleh melebihi tanggal akhir.');
      return;
    }

    setLoadingAvailable(true);
    setError('');
    setSuccess('');

    try {
      const result = await harvestCostService.getAvailable({
        startDate,
        endDate,
        estateLocationId,
      });

      const rows = getArray(result, ['data', 'records', 'available', 'items']);

      setAvailable(rows);

      // Mengisi tarif awal berdasarkan tarif setiap blok.
      setRates((previous) => {
        const next = { ...previous };

        rows.forEach((item) => {
          const locationId = getId(item.location || {});
          if (!locationId) return;

          if (next[locationId] === undefined) {
            next[locationId] = Number(item.default_cost_rate || 0);
          }
        });

        return next;
      });

      setShowForm(true);

      if (!rows.length) {
        setSuccess('Tidak ada transaksi panen yang tersedia pada periode dan lokasi tersebut.');
      }
    } catch (err) {
      setError(err.message || 'Gagal mengambil transaksi panen.');
    } finally {
      setLoadingAvailable(false);
    }
  };

  const blocks = useMemo(() => {
    const grouped = new Map();

    available.forEach((item) => {
      const location = item.location || {};
      const id = Number(location.id);

      if (!id) return;

      if (!grouped.has(id)) {
        grouped.set(id, {
          id,
          name: location.name || 'Blok tanpa nama',
          defaultRate: Number(item.default_cost_rate || 0),
          transactions: [],
        });
      }

      grouped.get(id).transactions.push(item);
    });

    return Array.from(grouped.values());
  }, [available]);

  const totals = useMemo(() => {
    let bunchCount = 0;
    let weight = 0;
    let gross = 0;
    let cost = 0;

    blocks.forEach((block) => {
      const rate = Number(rates[block.id] ?? block.defaultRate);

      block.transactions.forEach((item) => {
        const itemWeight = Number(item.total_weight_kg || 0);
        const itemGross = Number(
          item.estimated_gross_amount ??
          item.total_price ??
          (itemWeight * Number(item.price_per_kg || 0))
        );

        bunchCount += Number(item.bunch_count || 0);
        weight += itemWeight;
        gross += itemGross;
        cost += itemWeight * rate;
      });
    });

    return {
      bunchCount,
      weight,
      gross,
      cost,
      net: gross - cost,
    };
  }, [blocks, rates]);

  const filteredRecaps = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    if (!keyword) return recaps;

    return recaps.filter((item) =>
      [
        item.recipient_name,
        item.id,
        item.payment_status,
        item.status,
        item.estate_location?.name,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(keyword))
    );
  }, [recaps, search]);

  const recapSummary = useMemo(() => {
    return recaps.reduce(
      (total, item) => {
        total.count += 1;
        total.gross += Number(item.total_gross_amount || item.total_gross || 0);
        total.cost += Number(
  item.total_harvest_cost ??
  item.total_cost_amount ??
  item.total_cost ??
  0
);

total.paid += isPaid(item)
  ? Number(item.total_net_amount || item.total_net || 0)
  : 0;

        return total;
      },
      { count: 0, gross: 0, cost: 0, paid: 0 }
    );
  }, [recaps]);

  const updateRate = (blockId, value) => {
    setRates((previous) => ({
      ...previous,
      [blockId]: value,
    }));
  };

  const handleCreate = async () => {
    if (!available.length) {
      setError('Belum ada transaksi panen untuk direkap.');
      return;
    }

    if (!recipientName.trim()) {
      setError('Nama penerima pembayaran wajib diisi.');
      return;
    }

    if (totals.net < 0) {
      setError('Total ongkos panen tidak boleh melebihi total bruto.');
      return;
    }

    const invalidRate = blocks.some((block) => {
      const rate = Number(rates[block.id] ?? block.defaultRate);
      return !Number.isFinite(rate) || rate < 0;
    });

    if (invalidRate) {
      setError('Tarif ongkos setiap blok harus berupa angka positif.');
      return;
    }

    const payload = {
      period_start: startDate,
      period_end: endDate,
      estate_location_id: estateLocationId
        ? Number(estateLocationId)
        : null,
      recipient_name: recipientName.trim(),
      notes: notes.trim(),
      rates: blocks.map((block) => ({
        location_id: block.id,
        cost_rate_per_kg: Number(rates[block.id] ?? block.defaultRate),
      })),
    };

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      await harvestCostService.createRecap(payload);

      setSuccess('Rekap ongkos panen berhasil dibuat.');
      setShowForm(false);
      setAvailable([]);
      setRecipientName('');
      setNotes('');
      setRates({});

      await loadInitialData();
    } catch (err) {
      setError(err.message || 'Gagal menyimpan rekap ongkos panen.');
    } finally {
      setSaving(false);
    }
  };

  const handlePayment = async (id) => {
  if (!window.confirm('Tandai rekap ini sebagai sudah dibayar?')) return;

  try {
    setError('');
    setSuccess('');

    await harvestCostService.markAsPaid(id);

    // Ambil ulang data terbaru dari backend.
    await loadInitialData();

    setSuccess('Status pembayaran berhasil diperbarui.');
  } catch (err) {
    setError(err.message || 'Gagal memperbarui pembayaran.');
  }
};

  const handleCancel = async (id) => {
    if (!window.confirm('Yakin ingin membatalkan rekap ini?')) return;

    try {
      setError('');
      await harvestCostService.cancelRecap(id);
      setSuccess('Rekap berhasil dibatalkan.');
      await loadInitialData();
    } catch (err) {
      setError(err.message || 'Gagal membatalkan rekap.');
    }
  };

  if (selectedRecapId !== null) {
  return (
    <HarvestCostRecapDetailPage
      recapId={selectedRecapId}
      onBack={() => setSelectedRecapId(null)}
    />
  );
}

  return (
    <>
      <PageHeading
        eyebrow="PENGELOLAAN PANEN"
        title="Rekap Ongkos Panen"
        description="Kelola perhitungan ongkos panen, rekap pembayaran, dan penerima pembayaran berdasarkan periode serta lokasi induk."
        action={
          <button
            type="button"
            className="btn btn-primary"
           onClick={() => {
  setShowForm(true);
  setError('');
  setSuccess('');
  setAvailable([]);
  setStartDate('');
  setEndDate('');
  setEstateLocationId('');
  setRecipientName('');
  setNotes('');
  setRates({});
}}
          >
            
            <Plus size={17} /> Buat Rekap
          </button>
        }
      />

      {error && (
        <div className="alert alert-error">
          {error}
          <button type="button" onClick={() => setError('')}>
            <X size={15} />
          </button>
        </div>
      )}

      {success && (
        <div className="alert alert-success">
          {success}
          <button type="button" onClick={() => setSuccess('')}>
            <X size={15} />
          </button>
        </div>
      )}

      <div className="stats-grid">
        <StatCard
          icon={ClipboardList}
          label="Total rekap"
          value={number(recapSummary.count)}
          unit="rekap"
          tone="green"
        />
        <StatCard
          icon={Wallet}
          label="Total bruto"
          value={currency(recapSummary.gross)}
          unit=""
          tone="blue"
        />
        <StatCard
          icon={HandCoins}
          label="Total ongkos"
          value={currency(recapSummary.cost)}
          unit=""
          tone="orange"
        />
        <StatCard
          icon={CheckCircle2}
          label="Total Bersih setelah dibayar"
          value={currency(recapSummary.paid)}
          unit=""
          tone="purple"
        />
      </div>

      <div className="section-title">
        <div>
          <h3>Daftar rekap ongkos panen</h3>
          <p>Riwayat rekap dan status pembayaran.</p>
        </div>

        <button
          type="button"
          className="btn btn-outline"
          onClick={loadInitialData}
          disabled={loading}
        >
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      <div className="filter-panel">
        <div className="search-field">
          <Search size={16} />
          <input
            type="search"
            placeholder="Cari penerima atau nomor rekap..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="panel table-panel">
        {loading ? (
          <div className="block-empty">Memuat data rekap...</div>
        ) : filteredRecaps.length ? (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Periode</th>
                  <th>Penerima</th>
                  <th>Total Bruto</th>
                  <th>Ongkos Panen</th>
                  <th>Total Bersih</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecaps.map((item) => {
               const paid = isPaid(item);

                  return (
                    <tr key={item.id}>
                      <td>
                        {dateFormat(item.period_start)}
                        <small> s/d {dateFormat(item.period_end)}</small>
                      </td>
                     <td>
  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
    <b>{item.recipient_name || '-'}</b>
    <small>Rekap #{item.id}</small>
  </div>
</td>
                      <td>
                        {currency(item.total_gross_amount || item.total_gross)}
                      </td>
                    <td>
  {currency(
    item.total_harvest_cost ??
    item.total_cost_amount ??
    item.total_cost ??
    0
  )}
</td>
                      <td>
                        <b>
                          {currency(item.total_net_amount ?? item.total_net ?? 0)}
                        </b>
                      </td>
                      <td>
                        <span className={`type-badge ${paid ? 'badge-green' : 'badge-muted'}`}>
                          {paid ? 'Sudah Dibayar' : 'Belum Dibayar'}
                        </span>
                      </td>
                      <td>
                        <div className="table-actions">
                          {!paid && (
                            <>
                              <button
                                type="button"
                                className="text-btn"
                                onClick={() => handlePayment(item.id)}
                              >
                                <CheckCircle2 size={14} /> Bayar
                              </button>
                              <button
                                type="button"
                                className="text-btn"
                                onClick={() => handleCancel(item.id)}
                              >
                                <X size={14} /> Batal
                              </button>
                              
                            </>
                          )}<button
  type="button"
  className="text-btn"
  onClick={() => setSelectedRecapId(item.id)}
>
  Lihat Detail
</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="block-empty">
            Belum ada data rekap ongkos panen.
          </div>
        )}
      </div>
{showForm && (
  <>
      <div className="section-title table-section-heading">
        <div>
          <h3>Buat rekap baru</h3>
          <p>Pilih lokasi induk dan periode untuk mengambil transaksi panen.</p>
        </div>
      </div>

      <div className="panel recap-create-panel">
        <div className="filter-panel">
          <label>
            Lokasi induk
            <select
              value={estateLocationId}
              onChange={(e) => setEstateLocationId(e.target.value)}
            >
              <option value="">Semua lokasi induk</option>
              {estateLocations.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Dari tanggal
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </label>

          <label>
            Sampai tanggal
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </label>

          <button
            type="button"
            className="btn btn-primary"
            onClick={loadAvailable}
            disabled={loadingAvailable}
          >
            <Search size={15} />
            {loadingAvailable ? 'Memuat...' : 'Cari Transaksi'}
          </button>
        </div>
      </div>
  </>
)}
      {showForm && (
        <>
          <div className="section-title table-section-heading">
            <div>
              <h3>Transaksi panen tersedia</h3>
              <p>
                {available.length} transaksi dari {blocks.length} blok.
                Transaksi yang sudah masuk rekap tidak ditampilkan.
              </p>
            </div>
            <button
              type="button"
              className="text-btn"
              onClick={() => setShowForm(false)}
            >
              <X size={15} /> Tutup
            </button>
          </div>

          {blocks.length ? (
            <div className="panel table-panel">
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Blok</th>
                      <th>Tarif / Kg</th>
                      <th>Tanggal</th>
                      <th>Pemanen</th>
                      <th>Tandan</th>
                      <th>Berat (Kg)</th>
                      <th>Bruto</th>
                    </tr>
                  </thead>
                  <tbody>
                    {blocks.flatMap((block) =>
                      block.transactions.map((item) => (
                        <tr key={item.id}>
                          <td><b>{block.name}</b></td>
                          <td>
                            <input
                              type="number"
                              min="0"
                              className="table-input"
                              value={rates[block.id] ?? block.defaultRate}
                              onChange={(e) => updateRate(block.id, e.target.value)}
                            />
                          </td>
                          <td>{dateFormat(item.harvest_date)}</td>
                          <td>{item.harvester?.name || '-'}</td>
                          <td>{number(item.bunch_count)}</td>
                          <td>{number(item.total_weight_kg)}</td>
                          <td>
                            {currency(
                              item.estimated_gross_amount ??
                              item.total_price ??
                              (Number(item.total_weight_kg || 0) *
                                Number(item.price_per_kg || 0))
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="panel block-empty">
              Tidak ada transaksi panen tersedia.
            </div>
          )}

          {blocks.length > 0 && (
            <>
              <div className="section-title table-section-heading">
                <div>
                  <h3>Ringkasan perhitungan</h3>
                  <p>Perhitungan berdasarkan berat panen dan tarif masing-masing blok.</p>
                </div>
              </div>

              <div className="stats-grid">
                <StatCard
                  icon={Scale}
                  label="Total berat panen"
                  value={number(totals.weight)}
                  unit="Kg"
                  tone="blue"
                />
                <StatCard
                  icon={Wallet}
                  label="Total bruto"
                  value={currency(totals.gross)}
                  unit=""
                  tone="green"
                />
                <StatCard
                  icon={HandCoins}
                  label="Potongan ongkos"
                  value={currency(totals.cost)}
                  unit=""
                  tone="orange"
                />
                <StatCard
                  icon={CheckCircle2}
                  label="Total bersih"
                  value={currency(totals.net)}
                  unit=""
                  tone="purple"
                />
              </div>

             <div className="panel recap-create-panel">
  <div className="recap-form-header">
    <h3>Informasi Pembayaran</h3>
    <p>Lengkapi informasi penerima dan keterangan rekap.</p>
  </div>

  <div className="recap-form-fields">
    <div className="recap-field">
      <label htmlFor="recipientName">
        Nama penerima pembayaran
      </label>
      <input
        id="recipientName"
        type="text"
        placeholder="Masukkan nama penerima"
        value={recipientName}
        onChange={(e) => setRecipientName(e.target.value)}
      />
    </div>

    <div className="recap-field">
      <label htmlFor="recapNotes">
        Keterangan
        <span> (Opsional)</span>
      </label>
      <textarea
        id="recapNotes"
        rows={4}
        placeholder="Tambahkan keterangan rekap jika diperlukan..."
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
    </div>
  </div>

                <div className="recap-total">
                  <div>
                    <span>Total bruto</span>
                    <b>{currency(totals.gross)}</b>
                  </div>
                  <div>
                    <span>Potongan ongkos panen</span>
                    <b>- {currency(totals.cost)}</b>
                  </div>
                  <div className="recap-net">
                    <span>Total pembayaran bersih</span>
                    <strong>{currency(totals.net)}</strong>
                  </div>
                </div>

                <div className="form-actions">
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setShowForm(false)}
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleCreate}
                    disabled={saving || !available.length}
                  >
                    <Save size={16} />
                    {saving ? 'Menyimpan...' : 'Simpan Rekap'}
                  </button>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
