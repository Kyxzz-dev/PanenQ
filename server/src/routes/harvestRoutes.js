
import { Router } from 'express';
import db from '../config/database.js';
import {
  optionalNonNegativeNumber,
  positiveInteger,
  validDate,
} from '../utils/validation.js';

const router = Router();

// Menangani error pada async route untuk Express 4
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Mengubah hasil Prisma menjadi format respons API lama
function formatHarvestRecord(record) {
  if (!record) return null;

  return {
    ...record,
    price_per_kg:
      record.price_per_kg == null
        ? null
        : Number(record.price_per_kg),

    total_price:
      record.total_price == null
        ? null
        : Number(record.total_price),

    location_name: record.location?.name ?? null,
    harvester_name: record.harvester?.name ?? null,
  };
}

const harvestInclude = {
  location: {
    select: {
      name: true,
    },
  },
  harvester: {
    select: {
      name: true,
    },
  },
};

// GET: Semua catatan panen + filter
router.get('/', asyncHandler(async (req, res) => {
  const { startDate, endDate, locationId, harvesterId } = req.query;

  const where = {};

  if (startDate) {
    where.harvest_date = {
      ...where.harvest_date,
      gte: String(startDate),
    };
  }

  if (endDate) {
    where.harvest_date = {
      ...where.harvest_date,
      lte: String(endDate),
    };
  }

  if (locationId) {
    if (!positiveInteger(locationId)) {
      return res.status(400).json({
        message: 'Lokasi tidak valid.',
      });
    }

    where.location_id = Number(locationId);
  }

  if (harvesterId) {
    if (!positiveInteger(harvesterId)) {
      return res.status(400).json({
        message: 'Pemanen tidak valid.',
      });
    }

    where.harvester_id = Number(harvesterId);
  }

  const records = await db.harvest_records.findMany({
    where,
    include: harvestInclude,
    orderBy: [
      { harvest_date: 'desc' },
      { id: 'desc' },
    ],
  });

  res.json(records.map(formatHarvestRecord));
}));

// GET: Detail catatan panen
router.get('/:id', asyncHandler(async (req, res) => {
  if (!positiveInteger(req.params.id)) {
    return res.status(400).json({
      message: 'ID catatan panen tidak valid.',
    });
  }

  const record = await db.harvest_records.findUnique({
    where: {
      id: Number(req.params.id),
    },
    include: harvestInclude,
  });

  if (!record) {
    return res.status(404).json({
      message: 'Catatan panen tidak ditemukan.',
    });
  }

  res.json(formatHarvestRecord(record));
}));

// POST: Tambah catatan panen
router.post('/', asyncHandler(async (req, res) => {
  const {
    harvest_date,
    location_id,
    harvester_id,
    bunch_count,
    total_weight_kg,
    price_per_kg,
    notes,
  } = req.body;

  if (!validDate(harvest_date)) {
    return res.status(400).json({
      message: 'Tanggal panen tidak valid.',
    });
  }

  if (!positiveInteger(location_id)) {
    return res.status(400).json({
      message: 'Lokasi wajib dipilih.',
    });
  }

  if (!positiveInteger(bunch_count)) {
    return res.status(400).json({
      message: 'Jumlah tandan harus bilangan bulat lebih dari nol.',
    });
  }

  if (!optionalNonNegativeNumber(total_weight_kg)) {
    return res.status(400).json({
      message: 'Berat harus bernilai nol atau lebih.',
    });
  }

  if (harvester_id && !positiveInteger(harvester_id)) {
    return res.status(400).json({
      message: 'Pemanen tidak valid.',
    });
  }

  const record = await db.harvest_records.create({
    data: {
      harvest_date: String(harvest_date),
      location_id: Number(location_id),
      harvester_id: harvester_id ? Number(harvester_id) : null,
      bunch_count: Number(bunch_count),
      total_weight_kg:
  total_weight_kg === '' || total_weight_kg == null
    ? null
    : Number(total_weight_kg),

price_per_kg:
  price_per_kg === '' || price_per_kg == null
    ? null
    : Number(price_per_kg),

total_price:
  total_weight_kg === '' || total_weight_kg == null ||
  price_per_kg === '' || price_per_kg == null
    ? null
    : Number(total_weight_kg) * Number(price_per_kg),

notes: String(notes ?? '').trim() || null,
    },
    include: harvestInclude,
  });

  res.status(201).json(formatHarvestRecord(record));
}));

// PUT: Edit catatan panen
router.put('/:id', asyncHandler(async (req, res) => {
  const {
    harvest_date,
    location_id,
    harvester_id,
    bunch_count,
    total_weight_kg,
    price_per_kg,
    notes,
  } = req.body;

  if (!positiveInteger(req.params.id)) {
    return res.status(400).json({
      message: 'ID catatan panen tidak valid.',
    });
  }

  if (!validDate(harvest_date)) {
    return res.status(400).json({
      message: 'Tanggal panen tidak valid.',
    });
  }

  if (!positiveInteger(location_id)) {
    return res.status(400).json({
      message: 'Lokasi wajib dipilih.',
    });
  }

  if (!positiveInteger(bunch_count)) {
    return res.status(400).json({
      message: 'Jumlah tandan harus bilangan bulat lebih dari nol.',
    });
  }

  if (!optionalNonNegativeNumber(total_weight_kg)) {
    return res.status(400).json({
      message: 'Berat harus bernilai nol atau lebih.',
    });
  }
  
  if (!optionalNonNegativeNumber(price_per_kg)) {
  return res.status(400).json({
    message: 'Harga TBS harus bernilai nol atau lebih.',
  });
}

  if (harvester_id && !positiveInteger(harvester_id)) {
    return res.status(400).json({
      message: 'Pemanen tidak valid.',
    });
  }

  const recordId = Number(req.params.id);

  const existing = await db.harvest_records.findUnique({
    where: { id: recordId },
    select: { id: true },
  });

  if (!existing) {
    return res.status(404).json({
      message: 'Catatan panen tidak ditemukan.',
    });
  }

  const record = await db.harvest_records.update({
    where: {
      id: recordId,
    },
    data: {
      harvest_date: String(harvest_date),
      location_id: Number(location_id),
      harvester_id: harvester_id ? Number(harvester_id) : null,
      bunch_count: Number(bunch_count),
      total_weight_kg:
  total_weight_kg === '' || total_weight_kg == null
    ? null
    : Number(total_weight_kg),

price_per_kg:
  price_per_kg === '' || price_per_kg == null
    ? null
    : Number(price_per_kg),

total_price:
  total_weight_kg === '' || total_weight_kg == null ||
  price_per_kg === '' || price_per_kg == null
    ? null
    : Number(total_weight_kg) * Number(price_per_kg),

notes: String(notes ?? '').trim() || null,
updated_at: new Date(),
    },
    include: harvestInclude,
  });

  res.json(formatHarvestRecord(record));
}));

// DELETE: Hapus catatan panen
router.delete('/:id', asyncHandler(async (req, res) => {
  if (!positiveInteger(req.params.id)) {
    return res.status(400).json({
      message: 'ID catatan panen tidak valid.',
    });
  }

  const recordId = Number(req.params.id);

  const existing = await db.harvest_records.findUnique({
    where: { id: recordId },
    select: { id: true },
  });

  if (!existing) {
    return res.status(404).json({
      message: 'Catatan panen tidak ditemukan.',
    });
  }

  await db.harvest_records.delete({
    where: {
      id: recordId,
    },
  });

  res.json({
    message: 'Catatan panen berhasil dihapus.',
  });
}));

export default router;
