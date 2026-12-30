
import { Router } from 'express';
import db from '../config/database.js';

const router = Router();

/* =========================
   HELPERS
========================= */

const isValidDate = (value) => {
  if (typeof value !== 'string') return false;

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
};

const toMoney = (value) => Number(Number(value || 0).toFixed(2));

const toNumber = (value) => {
  if (value === null || value === undefined) return null;
  return Number(value);
};

const formatItem = (item) => ({
  ...item,
  total_weight_kg: toNumber(item.total_weight_kg),
  price_per_kg: toNumber(item.price_per_kg),
  gross_amount: toNumber(item.gross_amount),
  cost_rate_per_kg: toNumber(item.cost_rate_per_kg),
  harvest_cost: toNumber(item.harvest_cost),
  net_amount: toNumber(item.net_amount),
});

const formatRecap = (recap) => ({
  ...recap,
  recipient_name: recap.recipient_name || '',
  payment_status: recap.payment_status || 'unpaid',
  total_weight_kg: toNumber(recap.total_weight_kg),
  total_gross_amount: toNumber(recap.total_gross_amount),
  total_harvest_cost: toNumber(recap.total_harvest_cost),
  total_net_amount: toNumber(recap.total_net_amount),
  items: recap.items?.map(formatItem),
});

const recapInclude = {
  items: {
    include: {
      location: {
        select: {
          id: true,
          name: true,
          estate_location_id: true,
          estate_location: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      },
      harvest_record: {
        select: {
          id: true,
          harvest_date: true,
          bunch_count: true,
        },
      },
    },
    orderBy: {
      id: 'asc',
    },
  },
};

/* =========================
   GET AVAILABLE HARVESTS
   Catatan panen yang belum
   masuk rekap ongkos
========================= */

router.get('/available', async (req, res) => {
  try {
    const {
  startDate,
  endDate,
  locationId,
  estateLocationId,
} = req.query;

    if (!isValidDate(startDate) || !isValidDate(endDate)) {
      return res.status(400).json({
        message: 'Tanggal awal dan tanggal akhir wajib diisi dengan format YYYY-MM-DD.',
      });
    }

    if (startDate > endDate) {
      return res.status(400).json({
        message: 'Tanggal awal tidak boleh melewati tanggal akhir.',
      });
    }

    const where = {
      harvest_date: {
        gte: startDate,
        lte: endDate,
      },
      total_weight_kg: {
        gt: 0,
      },
      price_per_kg: {
        gt: 0,
      },
      harvest_cost_recap_item: {
        is: null,
      },
    };

    if (locationId !== undefined) {
      const parsedLocationId = Number(locationId);

      if (!Number.isInteger(parsedLocationId) || parsedLocationId <= 0) {
        return res.status(400).json({
          message: 'ID blok tidak valid.',
        });
      }

      where.location_id = parsedLocationId;
    }

    if (estateLocationId !== undefined) {
  const parsedEstateLocationId = Number(estateLocationId);

  if (
    !Number.isInteger(parsedEstateLocationId) ||
    parsedEstateLocationId <= 0
  ) {
    return res.status(400).json({
      message: 'ID lokasi induk tidak valid.',
    });
  }

  where.location = {
    is: {
      estate_location_id: parsedEstateLocationId,
    },
  };
}

    const records = await db.harvest_records.findMany({
      where,
      include: {
        location: {
  select: {
    id: true,
    name: true,
    estate_location_id: true,
    estate_location: {
      select: {
        id: true,
        name: true,
      },
    },
    harvest_cost_rate: true,
  },
},
        harvester: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: [
        { harvest_date: 'asc' },
        { id: 'asc' },
      ],
    });

    const data = records.map((record) => {
      const weight = Number(record.total_weight_kg || 0);
      const price = Number(record.price_per_kg || 0);

      return {
        ...record,
        total_weight_kg: weight,
        price_per_kg: price,
        total_price: toNumber(record.total_price),
        default_cost_rate: toNumber(record.location.harvest_cost_rate),
        estimated_gross_amount: toMoney(weight * price),
      };
    });

    return res.json({
      message: 'Data panen yang belum masuk rekap berhasil diambil.',
      total: data.length,
      data,
    });
  } catch (error) {
    console.error('GET available harvest costs error:', error);

    return res.status(500).json({
      message: 'Gagal mengambil catatan panen yang belum masuk rekap.',
    });
  }
});

/* =========================
   GET ALL RECAPS
========================= */

router.get('/', async (_req, res) => {
  try {
    const recaps = await db.harvest_cost_recaps.findMany({
      include: {
        _count: {
          select: {
            items: true,
          },
        },
      },
      orderBy: [
        { created_at: 'desc' },
        { id: 'desc' },
      ],
    });

    const data = recaps.map(formatRecap);

    return res.json({
      total: data.length,
      data,
    });
  } catch (error) {
    console.error('GET harvest cost recaps error:', error);

    return res.status(500).json({
      message: 'Gagal mengambil daftar rekap ongkos panen.',
    });
  }
});

/* =========================
   GET RECAP DETAIL
========================= */

router.get('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: 'ID rekap tidak valid.',
      });
    }

    const recap = await db.harvest_cost_recaps.findUnique({
      where: { id },
      include: recapInclude,
    });

    if (!recap) {
      return res.status(404).json({
        message: 'Rekap ongkos panen tidak ditemukan.',
      });
    }

    return res.json({
      data: formatRecap(recap),
    });
  } catch (error) {
    console.error('GET harvest cost recap detail error:', error);

    return res.status(500).json({
      message: 'Gagal mengambil detail rekap ongkos panen.',
    });
  }
});

/* =========================
   CREATE RECAP
========================= */

router.post('/', async (req, res) => {
  try {
   const {
  period_start,
  period_end,
  recipient_name,
  notes,
  estate_location_id,
  rates = [],
} = req.body;

    if (
      !isValidDate(period_start) ||
      !isValidDate(period_end)
    ) {
      return res.status(400).json({
        message: 'Tanggal periode wajib diisi dengan format YYYY-MM-DD.',
      });
    }

    if (period_start > period_end) {
      return res.status(400).json({
        message: 'Tanggal awal periode tidak boleh melewati tanggal akhir.',
      });
    }

    if (
      typeof recipient_name !== 'string' ||
      !recipient_name.trim()
    ) {
      return res.status(400).json({
        message: 'Nama penerima ongkos panen wajib diisi.',
      });
    }

    if (!Array.isArray(rates)) {
      return res.status(400).json({
        message: 'Format tarif per blok tidak valid.',
      });
    }
    let selectedEstateLocationId = null;

if (
  estate_location_id !== undefined &&
  estate_location_id !== null &&
  estate_location_id !== ''
) {
  selectedEstateLocationId = Number(estate_location_id);

  if (
    !Number.isInteger(selectedEstateLocationId) ||
    selectedEstateLocationId <= 0
  ) {
    return res.status(400).json({
      message: 'ID lokasi induk tidak valid.',
    });
  }
}

    // Validasi tarif yang dikirim frontend.
    const rateMap = new Map();

    for (const item of rates) {
      const locationId = Number(item.location_id);
      const rate = Number(item.cost_rate_per_kg);

      if (
        !Number.isInteger(locationId) ||
        locationId <= 0 ||
        !Number.isFinite(rate) ||
        rate < 0
      ) {
        return res.status(400).json({
          message: 'Data tarif ongkos per blok tidak valid.',
        });
      }

      if (rateMap.has(locationId)) {
        return res.status(400).json({
          message: 'Tarif untuk blok yang sama dikirim lebih dari satu kali.',
        });
      }

      rateMap.set(locationId, rate);
    }

    const result = await db.$transaction(async (tx) => {
      // Ambil catatan panen yang belum pernah masuk rekap.
     const records = await tx.harvest_records.findMany({
  where: {
    harvest_date: {
      gte: period_start,
      lte: period_end,
    },
    total_weight_kg: {
      gt: 0,
    },
    price_per_kg: {
      gt: 0,
    },
    harvest_cost_recap_item: {
      is: null,
    },
    ...(selectedEstateLocationId !== null
      ? {
          location: {
            is: {
              estate_location_id: selectedEstateLocationId,
            },
          },
        }
      : {}),
  },
        include: {
          location: {
            select: {
              id: true,
              name: true,
              estate_location_id: true,
              harvest_cost_rate: true,
            },
          },
        },
        orderBy: [
          { harvest_date: 'asc' },
          { id: 'asc' },
        ],
      });

      if (records.length === 0) {
        const error = new Error(
          'Tidak ada catatan panen yang tersedia untuk direkap pada periode tersebut.'
        );
        error.statusCode = 400;
        throw error;
      }

      let totalWeight = 0;
      let totalGross = 0;
      let totalCost = 0;
      let totalNet = 0;

      const items = records.map((record) => {
        const weight = Number(record.total_weight_kg);
        const price = Number(record.price_per_kg);

        const defaultRate = Number(
          record.location.harvest_cost_rate || 0
        );

        // Gunakan tarif yang dikirim frontend jika ada.
        // Jika tidak ada, gunakan tarif default blok.
        const costRate = rateMap.has(record.location_id)
          ? rateMap.get(record.location_id)
          : defaultRate;

        const grossAmount = toMoney(weight * price);
        const harvestCost = toMoney(weight * costRate);
        const netAmount = toMoney(grossAmount - harvestCost);

        if (netAmount < 0) {
          const error = new Error(
            `Ongkos panen melebihi hasil kotor pada blok ${record.location.name}.`
          );
          error.statusCode = 400;
          throw error;
        }

        totalWeight += weight;
        totalGross += grossAmount;
        totalCost += harvestCost;
        totalNet += netAmount;

        return {
          harvest_record_id: record.id,
          location_id: record.location_id,
          total_weight_kg: weight.toFixed(3),
          price_per_kg: price.toFixed(2),
          gross_amount: grossAmount.toFixed(2),
          cost_rate_per_kg: costRate.toFixed(2),
          harvest_cost: harvestCost.toFixed(2),
          net_amount: netAmount.toFixed(2),
        };
      });

      // Simpan rekap utama.
      const recap = await tx.harvest_cost_recaps.create({
        data: {
          period_start: new Date(`${period_start}T00:00:00.000Z`),
          period_end: new Date(`${period_end}T00:00:00.000Z`),
          recipient_name: recipient_name.trim(),
          notes: typeof notes === 'string' ? notes.trim() || null : null,
          total_weight_kg: totalWeight.toFixed(3),
          total_gross_amount: toMoney(totalGross).toFixed(2),
          total_harvest_cost: toMoney(totalCost).toFixed(2),
          total_net_amount: toMoney(totalNet).toFixed(2),
          payment_status: 'unpaid',
        },
      });

      // Simpan rincian setiap catatan panen.
      await tx.harvest_cost_recap_items.createMany({
        data: items.map((item) => ({
          ...item,
          recap_id: recap.id,
        })),
      });

      return tx.harvest_cost_recaps.findUnique({
        where: { id: recap.id },
        include: recapInclude,
      });
    });

    return res.status(201).json({
      message: 'Rekap ongkos panen berhasil dibuat.',
      data: formatRecap(result),
    });
  } catch (error) {
    console.error('CREATE harvest cost recap error:', error);

    if (error.statusCode) {
      return res.status(error.statusCode).json({
        message: error.message,
      });
    }

    // Unique harvest_record_id mencegah transaksi panen
    // masuk ke lebih dari satu rekap.
    if (error.code === 'P2002') {
      return res.status(409).json({
        message: 'Sebagian catatan panen sudah masuk ke rekap lain. Muat ulang data sebelum mencoba kembali.',
      });
    }

    return res.status(500).json({
      message: 'Gagal membuat rekap ongkos panen.',
    });
  }
});

/* =========================
   MARK RECAP AS PAID
========================= */

router.patch('/:id/payment', async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: 'ID rekap tidak valid.',
      });
    }

    const recap = await db.harvest_cost_recaps.findUnique({
      where: { id },
    });

    if (!recap) {
      return res.status(404).json({
        message: 'Rekap ongkos panen tidak ditemukan.',
      });
    }

    if (recap.payment_status === 'paid') {
      return res.status(400).json({
        message: 'Rekap ini sudah ditandai lunas.',
      });
    }

    const updated = await db.harvest_cost_recaps.update({
      where: { id },
      data: {
        payment_status: 'paid',
        payment_date: new Date(),
      },
      include: recapInclude,
    });

    return res.json({
      message: 'Status pembayaran berhasil diperbarui.',
      data: formatRecap(updated),
    });
  } catch (error) {
    console.error('PAY harvest cost recap error:', error);

    return res.status(500).json({
      message: 'Gagal memperbarui status pembayaran.',
    });
  }
});

/* =========================
   DELETE / CANCEL RECAP
   Hanya rekap yang belum dibayar
========================= */

router.delete('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: 'ID rekap tidak valid.',
      });
    }

    const recap = await db.harvest_cost_recaps.findUnique({
      where: { id },
      select: {
        id: true,
        payment_status: true,
      },
    });

    if (!recap) {
      return res.status(404).json({
        message: 'Rekap ongkos panen tidak ditemukan.',
      });
    }

    if (recap.payment_status === 'paid') {
      return res.status(400).json({
        message: 'Rekap yang sudah dibayar tidak dapat dibatalkan.',
      });
    }

    // Item akan ikut terhapus karena onDelete: Cascade.
    // Catatan panen kembali tersedia untuk rekap berikutnya.
    await db.harvest_cost_recaps.delete({
      where: { id },
    });

    return res.json({
      message: 'Rekap berhasil dibatalkan. Catatan panen kembali tersedia untuk direkap.',
    });
  } catch (error) {
    console.error('DELETE harvest cost recap error:', error);

    return res.status(500).json({
      message: 'Gagal membatalkan rekap ongkos panen.',
    });
  }
});

export default router;
