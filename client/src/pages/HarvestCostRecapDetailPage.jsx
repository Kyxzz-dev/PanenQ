
import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Wallet,
  Scale,
  HandCoins,
  ClipboardList,
  RefreshCw,
} from 'lucide-react';

import StatCard from '../components/common/StatCard.jsx';
import { harvestCostService } from '../services/harvestCostService.js';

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
    month: 'long',
    year: 'numeric',
  });
};

const isPaid = (item) =>
  String(item?.payment_status ?? item?.status ?? '').toLowerCase() === 'paid';

export default function HarvestCostRecapDetailPage({ recapId, onBack }) {
  const [recap, setRecap] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDetail = async () => {
    setLoading(true);
    setError('');

    try {
      const response = await harvestCostService.getRecapDetail(recapId);
      setRecap(response?.data ?? response);
    } catch (err) {
      setError(err.message || 'Gagal mengambil detail rekap.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [recapId]);

  if (loading) {
    return (
      <div className="panel block-empty">
        <RefreshCw size={20} />
        <p>Memuat detail rekap...</p>
      </div>
    );
  }

  if (error || !recap) {
    return (
      <div className="panel block-empty">
        <p>{error || 'Data rekap tidak ditemukan.'}</p>
        <button type="button" className="btn btn-outline" onClick={loadDetail}>
          <RefreshCw size={15} /> Coba Lagi
        </button>
        <button type="button" className="btn btn-outline" onClick={onBack}>
          <ArrowLeft size={15} /> Kembali
        </button>
      </div>
    );
  }

  const items = Array.isArray(recap.items) ? recap.items : [];
  const paid = isPaid(recap);

  return (
    <>
      <div className="recap-detail-heading">
        <div>
          <button
            type="button"
            className="btn btn-outline"
            onClick={onBack}
          >
            <ArrowLeft size={16} /> Kembali
          </button>

          <div className="recap-detail-title">
            <div>
              <span className="page-eyebrow">PENGELOLAAN PANEN</span>
              <h2>Detail Rekap #{recap.id}</h2>
              <p>Rincian perhitungan dan pembayaran ongkos panen.</p>
            </div>

            <span className={`type-badge ${paid ? 'badge-green' : 'badge-muted'}`}>
              {paid ? 'Sudah Dibayar' : 'Belum Dibayar'}
            </span>
          </div>
        </div>
      </div>

      <div className="panel recap-detail-panel">
        <div className="recap-detail-section-heading">
          <h3>Informasi Rekap</h3>
          <p>Informasi periode dan penerima pembayaran.</p>
        </div>

        <div className="recap-detail-info-grid">
          <div>
            <span>Nomor rekap</span>
            <strong>#{recap.id}</strong>
          </div>
          <div>
            <span>Penerima pembayaran</span>
            <strong>{recap.recipient_name || '-'}</strong>
          </div>
          <div>
            <span>Periode awal</span>
            <strong>{dateFormat(recap.period_start)}</strong>
          </div>
          <div>
            <span>Periode akhir</span>
            <strong>{dateFormat(recap.period_end)}</strong>
          </div>
          <div>
            <span>Tanggal pembayaran</span>
            <strong>{paid ? dateFormat(recap.payment_date) : 'Belum dibayar'}</strong>
          </div>
          <div>
            <span>Jumlah transaksi</span>
            <strong>{number(items.length)} transaksi</strong>
          </div>
        </div>

        {recap.notes && (
          <div className="recap-detail-notes">
            <span>Keterangan</span>
            <p>{recap.notes}</p>
          </div>
        )}
      </div>

      <div className="section-title">
        <div>
          <h3>Ringkasan Perhitungan</h3>
          <p>Total hasil panen dan ongkos dari seluruh transaksi.</p>
        </div>
      </div>

      <div className="stats-grid">
        <StatCard
          icon={Scale}
          label="Total berat panen"
          value={number(recap.total_weight_kg)}
          unit="Kg"
          tone="blue"
        />
        <StatCard
          icon={Wallet}
          label="Total bruto"
          value={currency(recap.total_gross_amount)}
          unit=""
          tone="green"
        />
        <StatCard
          icon={HandCoins}
          label="Total ongkos"
          value={currency(recap.total_harvest_cost)}
          unit=""
          tone="orange"
        />
        <StatCard
          icon={CheckCircle2}
          label="Total bersih"
          value={currency(recap.total_net_amount)}
          unit=""
          tone="purple"
        />
      </div>

      <div className="section-title">
        <div>
          <h3>Rincian Transaksi Panen</h3>
          <p>Daftar transaksi yang dimasukkan ke dalam rekap ini.</p>
        </div>
      </div>

      <div className="panel table-panel">
        {items.length ? (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Blok</th>
                  <th>Pemanen</th>
                  <th>Tandan</th>
                  <th>Berat (Kg)</th>
                  <th>Tarif / Kg</th>
                  <th>Bruto</th>
                  <th>Ongkos</th>
                  <th>Bersih</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, index) => {
                  const harvest = item.harvest_record || item.harvestRecord || item;
                  const location = item.location || harvest.location || {};
                  const harvester = item.harvester || harvest.harvester || {};

                  const weight = Number(
                    item.total_weight_kg ?? harvest.total_weight_kg ?? 0
                  );

                  const rate = Number(
                    item.cost_rate_per_kg ??
                    item.harvest_cost_rate ??
                    item.cost_rate ??
                    0
                  );

                  const gross = Number(
                    item.gross_amount ??
                    item.total_gross_amount ??
                    harvest.total_price ??
                    0
                  );

                  const cost = Number(
                    item.harvest_cost_amount ??
                    item.total_harvest_cost ??
                    item.cost_amount ??
                    (weight * rate)
                  );

                  const net = Number(
                    item.net_amount ??
                    item.total_net_amount ??
                    (gross - cost)
                  );

                  return (
                    <tr key={item.id ?? harvest.id ?? index}>
                      <td>{dateFormat(harvest.harvest_date ?? item.harvest_date)}</td>
                      <td><b>{location.name || item.location_name || '-'}</b></td>
                      <td>{harvester.name || item.harvester_name || '-'}</td>
                      <td>{number(harvest.bunch_count ?? item.bunch_count)}</td>
                      <td>{number(weight)}</td>
                      <td>{currency(rate)}</td>
                      <td>{currency(gross)}</td>
                      <td>{currency(cost)}</td>
                      <td><b>{currency(net)}</b></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="block-empty">
            Belum ada rincian transaksi pada rekap ini.
          </div>
        )}
      </div>

      <div className="panel recap-detail-total">
        <h3>Ringkasan Pembayaran</h3>

        <div>
          <span>Total bruto</span>
          <b>{currency(recap.total_gross_amount)}</b>
        </div>
        <div>
          <span>Potongan ongkos panen</span>
          <b>- {currency(recap.total_harvest_cost)}</b>
        </div>
        <div className="recap-detail-net">
          <strong>Total pembayaran bersih</strong>
          <strong>{currency(recap.total_net_amount)}</strong>
        </div>
      </div>
    </>
  );
}
