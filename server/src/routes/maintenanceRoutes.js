
import { Router } from 'express';
import db from '../config/database.js';
import {
  optionalNonNegativeInteger,
  optionalNonNegativeNumber,
  positiveInteger,
  validDate,
} from '../utils/validation.js';

const router = Router();

export const MAINTENANCE_TYPES = [
  'pemupukan',
  'penyemprotan',
  'pruning',
];

const maintenanceInclude = {
  location: {
    select: { name: true },
  },
  harvester: {
    select: { name: true },
  },
};

function asyncHandler(fn) {
  return (req, res, next) =>
    Promise.resolve(fn(req, res, next)).catch(next);
}

function cleanText(value) {
  if (value === undefined || value === null) return null;

  const trimmed = String(value).trim();
  return trimmed || null;
}

function toNullableNumber(value) {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  return Number(value);
}

function toCostNumber(value) {
  if (value === undefined || value === null || value === '') {
    return 0;
  }

  return Number(value);
}

function toDate(value) {
  return new Date(`${value}T00:00:00.000Z`);
}

function formatDateOnly(value) {
  if (!value) return null;

  if (typeof value === 'string') {
    return value.slice(0, 10);
  }

  return value.toISOString().slice(0, 10);
}

export function formatMaintenanceRow(row) {
  const materialCost = Number(row.material_cost || 0);
  const laborCost = Number(row.labor_cost || 0);

  return {
    id: Number(row.id),
    locationId: row.location_id,
    locationName: row.location?.name ?? null,
    harvesterId: row.harvester_id ?? null,
    harvesterName: row.harvester?.name ?? null,
    maintenanceType: row.maintenance_type,
    maintenanceDate: formatDateOnly(row.maintenance_date),
    materialCategory: row.material_category ?? null,
    materialName: row.material_name ?? null,
    workType: row.work_type ?? null,
    dosage: row.dosage ?? null,
    dosageUnit: row.dosage_unit ?? null,
    quantity: row.quantity ?? null,
    quantityUnit: row.quantity_unit ?? null,
    area: row.area ?? null,
    areaUnit: row.area_unit ?? null,
    treeCount: row.tree_count ?? null,
    materialCost,
    laborCost,
    totalCost: materialCost + laborCost,
    notes: row.notes ?? null,
    createdAt: row.created_at,
    updatedAt: null,
  };
}

async function validateAndNormalizePayload(body) {
  const locationId = body.locationId ?? body.location_id;
  const harvesterId = body.harvesterId ?? body.harvester_id;

  const maintenanceType = cleanText(
    body.maintenanceType ?? body.maintenance_type
  );

  const maintenanceDate =
    body.maintenanceDate ?? body.maintenance_date;

  const materialCategory = cleanText(
    body.materialCategory ?? body.material_category
  );

  const materialName = cleanText(
    body.materialName ?? body.material_name
  );

  const workType = cleanText(
    body.workType ?? body.work_type
  );

  const dosage = body.dosage;

  const dosageUnit = cleanText(
    body.dosageUnit ?? body.dosage_unit
  );

  const quantity = body.quantity;

  const quantityUnit = cleanText(
    body.quantityUnit ?? body.quantity_unit
  );

  const area = body.area;

  const areaUnit = cleanText(
    body.areaUnit ?? body.area_unit
  );

  const treeCount = body.treeCount ?? body.tree_count;

  const materialCost = body.materialCost ?? body.material_cost;
  const laborCost = body.laborCost ?? body.labor_cost;

  const notes = cleanText(body.notes);

  if (!positiveInteger(locationId)) {
    return { error: 'Blok kebun wajib dipilih.' };
  }

  const location = await db.locations.findUnique({
    where: { id: Number(locationId) },
    select: { id: true },
  });

  if (!location) {
    return { error: 'Blok kebun tidak ditemukan.' };
  }

  let normalizedHarvesterId = null;

  if (
    harvesterId !== undefined &&
    harvesterId !== null &&
    harvesterId !== ''
  ) {
    if (!positiveInteger(harvesterId)) {
      return { error: 'ID pekerja tidak valid.' };
    }

    const harvester = await db.harvesters.findUnique({
      where: { id: Number(harvesterId) },
      select: { id: true },
    });

    if (!harvester) {
      return { error: 'Pekerja tidak ditemukan.' };
    }

    normalizedHarvesterId = Number(harvesterId);
  }

  if (
    !maintenanceType ||
    !MAINTENANCE_TYPES.includes(maintenanceType)
  ) {
    return {
      error:
        'Jenis perawatan harus berupa pemupukan, penyemprotan, atau pruning.',
    };
  }

  if (!validDate(maintenanceDate)) {
    return { error: 'Tanggal perawatan tidak valid.' };
  }

  if (!optionalNonNegativeNumber(dosage)) {
    return { error: 'Dosis tidak boleh bernilai negatif.' };
  }

  if (!optionalNonNegativeNumber(quantity)) {
    return { error: 'Jumlah bahan tidak boleh bernilai negatif.' };
  }

  if (!optionalNonNegativeNumber(area)) {
    return { error: 'Luas area tidak boleh bernilai negatif.' };
  }

  if (!optionalNonNegativeInteger(treeCount)) {
    return {
      error: 'Jumlah pohon harus bilangan bulat nol atau positif.',
    };
  }

  if (!optionalNonNegativeNumber(materialCost)) {
    return { error: 'Biaya bahan tidak boleh bernilai negatif.' };
  }

  if (!optionalNonNegativeNumber(laborCost)) {
    return {
      error: 'Biaya tenaga kerja tidak boleh bernilai negatif.',
    };
  }

  const baseData = {
    location_id: Number(locationId),
    harvester_id: normalizedHarvesterId,
    maintenance_type: maintenanceType,
    maintenance_date: toDate(maintenanceDate),
    material_cost: toCostNumber(materialCost),
    labor_cost: toCostNumber(laborCost),
    notes,
  };

  if (maintenanceType === 'pemupukan') {
    if (!materialName) {
      return {
        error:
          'Nama atau jenis pupuk wajib diisi untuk perawatan pemupukan.',
      };
    }

    return {
      data: {
        ...baseData,
        material_category: null,
        material_name: materialName,
        work_type: null,
        dosage: toNullableNumber(dosage),
        dosage_unit: dosageUnit,
        quantity: toNullableNumber(quantity),
        quantity_unit: quantityUnit,
        area: null,
        area_unit: null,
        tree_count: toNullableNumber(treeCount),
      },
    };
  }

  if (maintenanceType === 'penyemprotan') {
    if (!materialName && !materialCategory) {
      return {
        error:
          'Jenis atau nama bahan semprot wajib diisi untuk penyemprotan.',
      };
    }

    return {
      data: {
        ...baseData,
        material_category: materialCategory,
        material_name: materialName || materialCategory,
        work_type: null,
        dosage: toNullableNumber(dosage),
        dosage_unit: dosageUnit,
        quantity: toNullableNumber(quantity),
        quantity_unit: quantityUnit,
        area: toNullableNumber(area),
        area_unit: areaUnit,
        tree_count: null,
      },
    };
  }

  return {
    data: {
      ...baseData,
      material_category: null,
      material_name: null,
      work_type: workType || 'Pemangkasan pelepah',
      dosage: null,
      dosage_unit: null,
      quantity: null,
      quantity_unit: null,
      area: toNullableNumber(area),
      area_unit:
        area !== undefined && area !== null && area !== ''
          ? areaUnit
          : null,
      tree_count: toNullableNumber(treeCount),
      material_cost: 0,
    },
  };
}

function buildMaintenanceWhere(query) {
  const {
    startDate,
    endDate,
    locationId,
    maintenanceType,
    harvesterId,
    search,
  } = query;

  const where = {};

  if (startDate) {
    if (!validDate(startDate)) {
      return { error: 'Format startDate tidak valid.' };
    }

    where.maintenance_date = {
      ...where.maintenance_date,
      gte: toDate(startDate),
    };
  }

  if (endDate) {
    if (!validDate(endDate)) {
      return { error: 'Format endDate tidak valid.' };
    }

    where.maintenance_date = {
      ...where.maintenance_date,
      lte: toDate(endDate),
    };
  }

  if (locationId) {
    if (!positiveInteger(locationId)) {
      return { error: 'Parameter locationId tidak valid.' };
    }

    where.location_id = Number(locationId);
  }

  if (maintenanceType) {
    if (!MAINTENANCE_TYPES.includes(maintenanceType)) {
      return { error: 'Parameter maintenanceType tidak valid.' };
    }

    where.maintenance_type = maintenanceType;
  }

  if (harvesterId) {
    if (!positiveInteger(harvesterId)) {
      return { error: 'Parameter harvesterId tidak valid.' };
    }

    where.harvester_id = Number(harvesterId);
  }

  if (search && String(search).trim()) {
    where.location = {
      is: {
        name: {
          contains: String(search).trim(),
          mode: 'insensitive',
        },
      },
    };
  }

  return { where };
}

// GET /maintenance-records
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { where, error } = buildMaintenanceWhere(req.query);

    if (error) {
      return res.status(400).json({ message: error });
    }

    const sortOrder = req.query.sort === 'oldest' ? 'asc' : 'desc';

    const rows = await db.maintenance_records.findMany({
      where,
      include: maintenanceInclude,
      orderBy: [
        { maintenance_date: sortOrder },
        { id: sortOrder },
      ],
    });

    res.json(rows.map(formatMaintenanceRow));
  })
);

// GET /maintenance-records/summary
router.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const { startDate, endDate } = req.query;
    const { where, error } = buildMaintenanceWhere({
      startDate,
      endDate,
    });

    if (error) {
      return res.status(400).json({ message: error });
    }

    const [
      totalsRow,
      totalBlocksCount,
      byTypeRows,
      treatedRows,
      allLocations,
      recentRows,
    ] = await Promise.all([
      db.maintenance_records.aggregate({
        where,
        _count: { _all: true },
        _sum: {
          material_cost: true,
          labor_cost: true,
        },
      }),

      db.locations.count(),

      db.maintenance_records.groupBy({
        by: ['maintenance_type'],
        where,
        _count: { _all: true },
        _sum: {
          material_cost: true,
          labor_cost: true,
        },
      }),

      db.maintenance_records.groupBy({
        by: ['location_id'],
        where,
        _count: { _all: true },
        _sum: {
          material_cost: true,
          labor_cost: true,
        },
        _max: {
          maintenance_date: true,
        },
      }),

      db.locations.findMany({
        select: {
          id: true,
          name: true,
          description: true,
        },
        orderBy: { name: 'asc' },
      }),

      db.maintenance_records.findMany({
        where,
        include: maintenanceInclude,
        orderBy: [
          { maintenance_date: 'desc' },
          { id: 'desc' },
        ],
        take: 6,
      }),
    ]);

    const byTypeMap = new Map(
      byTypeRows.map((row) => [row.maintenance_type, row])
    );

    const byType = MAINTENANCE_TYPES.map((type) => {
      const row = byTypeMap.get(type);

      const materialCost = Number(
        row?._sum.material_cost || 0
      );

      const laborCost = Number(
        row?._sum.labor_cost || 0
      );

      return {
        maintenanceType: type,
        totalActivities: row?._count._all || 0,
        totalMaterialCost: materialCost,
        totalLaborCost: laborCost,
        totalCost: materialCost + laborCost,
      };
    });

    const treatedBlocks = treatedRows
      .map((row) => {
        const materialCost = Number(
          row._sum.material_cost || 0
        );

        const laborCost = Number(
          row._sum.labor_cost || 0
        );

        return {
          id: row.location_id,
          totalActivities: row._count._all,
          totalCost: materialCost + laborCost,
          lastMaintenanceDate: formatDateOnly(
            row._max.maintenance_date
          ),
        };
      });

    const locationMap = new Map(
      allLocations.map((location) => [location.id, location])
    );

    const treatedBlocksWithName = treatedBlocks
      .map((block) => {
        const location = locationMap.get(block.id);

        if (!location) return null;

        return {
          ...block,
          name: location.name,
        };
      })
      .filter(Boolean)
      .sort((a, b) => {
        const dateCompare = b.lastMaintenanceDate.localeCompare(
          a.lastMaintenanceDate
        );

        return dateCompare || a.name.localeCompare(b.name);
      });

    const treatedIds = new Set(
      treatedBlocksWithName.map((block) => block.id)
    );

    const untreatedBlocks = allLocations
      .filter((location) => !treatedIds.has(location.id))
      .map((location) => ({
        id: location.id,
        name: location.name,
        description: location.description,
      }));

    const totalMaterialCost = Number(
      totalsRow._sum.material_cost || 0
    );

    const totalLaborCost = Number(
      totalsRow._sum.labor_cost || 0
    );

    const treatedBlocksCount = treatedRows.length;

    res.json({
      startDate: startDate || null,
      endDate: endDate || null,

      totals: {
        totalActivities: totalsRow._count._all,
        totalMaterialCost,
        totalLaborCost,
        totalCost: totalMaterialCost + totalLaborCost,
        treatedBlocksCount,
        totalBlocksCount,
        untreatedBlocksCount: Math.max(
          0,
          totalBlocksCount - treatedBlocksCount
        ),
      },

      byType,
      treatedBlocks: treatedBlocksWithName,
      untreatedBlocks,
      recent: recentRows.map(formatMaintenanceRow),
    });
  })
);

// GET /maintenance-records/:id
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!positiveInteger(req.params.id)) {
      return res.status(400).json({
        message: 'ID catatan perawatan tidak valid.',
      });
    }

    const row = await db.maintenance_records.findUnique({
      where: {
        id: BigInt(req.params.id),
      },
      include: maintenanceInclude,
    });

    if (!row) {
      return res.status(404).json({
        message: 'Catatan perawatan tidak ditemukan.',
      });
    }

    res.json(formatMaintenanceRow(row));
  })
);

// POST /maintenance-records
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { error, data } = await validateAndNormalizePayload(
      req.body
    );

    if (error) {
      return res.status(400).json({ message: error });
    }

    const created = await db.maintenance_records.create({
      data,
      include: maintenanceInclude,
    });

    res.status(201).json({
      success: true,
      message: 'Catatan perawatan berhasil ditambahkan.',
      data: formatMaintenanceRow(created),
    });
  })
);

// PUT /maintenance-records/:id
router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!positiveInteger(req.params.id)) {
      return res.status(400).json({
        message: 'ID catatan perawatan tidak valid.',
      });
    }

    const id = BigInt(req.params.id);

    const existing = await db.maintenance_records.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      return res.status(404).json({
        message: 'Catatan perawatan tidak ditemukan.',
      });
    }

    const { error, data } = await validateAndNormalizePayload(
      req.body
    );

    if (error) {
      return res.status(400).json({ message: error });
    }

    const updated = await db.maintenance_records.update({
      where: { id },
      data,
      include: maintenanceInclude,
    });

    res.json({
      success: true,
      message: 'Catatan perawatan berhasil diperbarui.',
      data: formatMaintenanceRow(updated),
    });
  })
);

// DELETE /maintenance-records/:id
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!positiveInteger(req.params.id)) {
      return res.status(400).json({
        message: 'ID catatan perawatan tidak valid.',
      });
    }

    const id = BigInt(req.params.id);

    const existing = await db.maintenance_records.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      return res.status(404).json({
        message: 'Catatan perawatan tidak ditemukan.',
      });
    }

    await db.maintenance_records.delete({
      where: { id },
    });

    res.json({
      success: true,
      message: 'Catatan perawatan berhasil dihapus.',
    });
  })
);

export default router;
