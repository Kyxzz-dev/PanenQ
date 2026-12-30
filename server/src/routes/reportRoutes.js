import { Router } from "express";
import db from "../config/database.js";

const router = Router();

const MAINTENANCE_TYPES = ["pemupukan", "penyemprotan", "pruning"];

// =====================================================
// HELPERS
// =====================================================

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

function parsePositiveId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function toDateOnly(value) {
  if (!value) return null;

  if (typeof value === "string") {
    return value.slice(0, 10);
  }

  return value.toISOString().slice(0, 10);
}

function toNumber(value) {
  return Number(value || 0);
}

function getTodayLocal() {
  const now = new Date();

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function buildMaintenanceWhere(query) {
  const where = {};

  const {
    startDate,
    endDate,
    locationId,
    maintenanceType,
    harvesterId,
    search,
  } = query;

  if (startDate && !isValidDate(startDate)) {
    return { error: "Format tanggal mulai tidak valid." };
  }

  if (endDate && !isValidDate(endDate)) {
    return { error: "Format tanggal akhir tidak valid." };
  }

  if (startDate && endDate && startDate > endDate) {
    return { error: "Tanggal mulai tidak boleh melebihi tanggal akhir." };
  }

  if (locationId) {
    const id = parsePositiveId(locationId);

    if (!id) {
      return { error: "ID lokasi tidak valid." };
    }

    where.location_id = id;
  }

  if (harvesterId) {
    const id = parsePositiveId(harvesterId);

    if (!id) {
      return { error: "ID pemanen tidak valid." };
    }

    where.harvester_id = id;
  }

  if (maintenanceType) {
    if (!MAINTENANCE_TYPES.includes(maintenanceType)) {
      return { error: "Jenis perawatan tidak valid." };
    }

    where.maintenance_type = maintenanceType;
  }

  if (startDate || endDate) {
    where.maintenance_date = {
      ...(startDate && {
        gte: new Date(`${startDate}T00:00:00.000Z`),
      }),
      ...(endDate && {
        lte: new Date(`${endDate}T00:00:00.000Z`),
      }),
    };
  }

  if (search && String(search).trim()) {
    const keyword = String(search).trim();

    where.OR = [
      {
        material_name: {
          contains: keyword,
          mode: "insensitive",
        },
      },
      {
        material_category: {
          contains: keyword,
          mode: "insensitive",
        },
      },
      {
        work_type: {
          contains: keyword,
          mode: "insensitive",
        },
      },
      {
        notes: {
          contains: keyword,
          mode: "insensitive",
        },
      },
      {
        location: {
          is: {
            name: {
              contains: keyword,
              mode: "insensitive",
            },
          },
        },
      },
      {
        harvester: {
          is: {
            name: {
              contains: keyword,
              mode: "insensitive",
            },
          },
        },
      },
    ];
  }

  return { where };
}

function formatMaintenanceRow(row) {
  const materialCost = toNumber(row.material_cost);
  const laborCost = toNumber(row.labor_cost);

  return {
    id: Number(row.id),
    locationId: row.location_id,
    locationName: row.location?.name ?? null,
    harvesterId: row.harvester_id ?? null,
    harvesterName: row.harvester?.name ?? null,
    maintenanceType: row.maintenance_type,
    maintenanceDate: toDateOnly(row.maintenance_date),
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

function handleError(res, error) {
  console.error("Report route error:", error);

  if (res.headersSent) {
    return;
  }

  return res.status(500).json({
    message: "Gagal mengambil data laporan.",
  });
}

// =====================================================
// DASHBOARD SUMMARY
// =====================================================

router.get("/dashboard/summary", async (_req, res) => {
  try {
    const today = getTodayLocal();

    const [todayTotals, allTime, recent, recapTotals] = await Promise.all([
      db.harvest_records.aggregate({
        where: {
          harvest_date: today,
        },
        _sum: {
          bunch_count: true,
          total_weight_kg: true,
          total_price: true,
        },
        _count: {
          _all: true,
        },
      }),

      db.harvest_records.aggregate({
        _sum: {
          bunch_count: true,
          total_weight_kg: true,
          total_price: true,
        },
        _count: {
          _all: true,
        },
      }),

      db.harvest_records.findMany({
        take: 6,
        orderBy: [{ harvest_date: "desc" }, { id: "desc" }],
        include: {
          location: {
            select: { name: true },
          },
          harvester: {
            select: { name: true },
          },
          harvest_cost_recap_item: {
            select: {
              harvest_cost: true,
            },
          },
        },
      }),
      db.harvest_cost_recaps.aggregate({
        where: {
          payment_status: {
            in: ["paid", "unpaid"],
          },
        },
        _sum: {
          total_harvest_cost: true,
        },
      }),
    ]);

    const totalHarvestCost = toNumber(recapTotals._sum.total_harvest_cost);

    const formatTotals = (result, isAllTime = false) => ({
      total_bunches: toNumber(result._sum.bunch_count),
      total_weight_kg: toNumber(result._sum.total_weight_kg),

      total_price:
        toNumber(result._sum.total_price) - (isAllTime ? totalHarvestCost : 0),

      total_records: result._count._all,
    });

    res.json({
      today: formatTotals(todayTotals),
      allTime: formatTotals(allTime, true),

      recent: recent.map((row) => {
        const totalPrice = toNumber(row.total_price);

        const harvestCost = toNumber(row.harvest_cost_recap_item?.harvest_cost);
        
        const netAmount = totalPrice - harvestCost;
        return {
          id: Number(row.id),
          harvest_date: row.harvest_date,
          bunch_count: row.bunch_count,

          total_weight_kg:
            row.total_weight_kg == null ? null : Number(row.total_weight_kg),

          price_per_kg:
            row.price_per_kg == null ? null : Number(row.price_per_kg),

          total_price: totalPrice,

          harvest_cost: harvestCost,

          net_amount: netAmount,

          location_name: row.location?.name ?? null,
          harvester_name: row.harvester?.name ?? null,
        };
      }),
    });
  } catch (error) {
    handleError(res, error);
  }
});

// =====================================================
// HARVEST REPORT
// =====================================================

router.get("/reports/summary", async (req, res) => {
  const startDate = req.query.startDate || "2000-01-01";
  const endDate = req.query.endDate || "2999-12-31";

  if (!isValidDate(startDate) || !isValidDate(endDate)) {
    return res.status(400).json({
      message: "Format tanggal laporan tidak valid.",
    });
  }

  if (startDate > endDate) {
    return res.status(400).json({
      message: "Tanggal mulai tidak boleh melebihi tanggal akhir.",
    });
  }

  try {
    const where = {
      harvest_date: {
        gte: startDate,
        lte: endDate,
      },
    };

    const [totals, grouped, locations] = await Promise.all([
      db.harvest_records.aggregate({
        where,
        _sum: {
          bunch_count: true,
          total_weight_kg: true,
          total_price: true,
        },
        _count: {
          _all: true,
        },
      }),

      db.harvest_records.groupBy({
        by: ["location_id"],
        where,
        _sum: {
          bunch_count: true,
          total_weight_kg: true,
        },
        _count: {
          _all: true,
        },
      }),

      db.locations.findMany({
        select: {
          id: true,
          name: true,
        },
      }),
    ]);

    const locationMap = new Map(
      locations.map((location) => [location.id, location.name]),
    );

    const byLocation = grouped
      .map((row) => ({
        id: row.location_id,
        name: locationMap.get(row.location_id) ?? null,
        total_bunches: toNumber(row._sum.bunch_count),
        total_weight_kg: toNumber(row._sum.total_weight_kg),
        total_records: row._count._all,
      }))
      .sort((a, b) => b.total_bunches - a.total_bunches);

    res.json({
      startDate,
      endDate,

      totals: {
        total_bunches: toNumber(totals._sum.bunch_count),
        total_weight_kg: toNumber(totals._sum.total_weight_kg),
        total_records: totals._count._all,
      },

      byLocation,
    });
  } catch (error) {
    handleError(res, error);
  }
});

// =====================================================
// MAINTENANCE REPORT
// =====================================================

router.get("/reports/maintenance", async (req, res) => {
  const { where, error } = buildMaintenanceWhere(req.query);

  if (error) {
    return res.status(400).json({ message: error });
  }

  try {
    const records = await db.maintenance_records.findMany({
      where,
      orderBy: [{ maintenance_date: "desc" }, { id: "desc" }],
      include: {
        location: {
          select: { name: true },
        },
        harvester: {
          select: { name: true },
        },
      },
    });

    const totals = {
      totalActivities: records.length,
      totalMaterialCost: 0,
      totalLaborCost: 0,
    };

    const byTypeMap = new Map();
    const byLocationMap = new Map();

    for (const type of MAINTENANCE_TYPES) {
      byTypeMap.set(type, {
        maintenanceType: type,
        totalActivities: 0,
        totalMaterialCost: 0,
        totalLaborCost: 0,
        totalCost: 0,
      });
    }

    for (const row of records) {
      const materialCost = toNumber(row.material_cost);
      const laborCost = toNumber(row.labor_cost);

      totals.totalMaterialCost += materialCost;
      totals.totalLaborCost += laborCost;

      // Rekap berdasarkan jenis perawatan
      const typeRow = byTypeMap.get(row.maintenance_type);

      if (typeRow) {
        typeRow.totalActivities += 1;
        typeRow.totalMaterialCost += materialCost;
        typeRow.totalLaborCost += laborCost;
        typeRow.totalCost += materialCost + laborCost;
      }

      // Rekap berdasarkan lokasi
      const locationId = row.location_id;

      if (!byLocationMap.has(locationId)) {
        byLocationMap.set(locationId, {
          id: locationId,
          name: row.location?.name ?? null,
          totalActivities: 0,
          totalMaterialCost: 0,
          totalLaborCost: 0,
          totalCost: 0,
        });
      }

      const locationRow = byLocationMap.get(locationId);

      locationRow.totalActivities += 1;
      locationRow.totalMaterialCost += materialCost;
      locationRow.totalLaborCost += laborCost;
      locationRow.totalCost += materialCost + laborCost;
    }

    totals.totalCost = totals.totalMaterialCost + totals.totalLaborCost;

    const byLocation = Array.from(byLocationMap.values()).sort(
      (a, b) =>
        b.totalCost - a.totalCost ||
        String(a.name).localeCompare(String(b.name)),
    );

    return res.json({
      startDate: req.query.startDate || null,
      endDate: req.query.endDate || null,

      totals,

      byType: Array.from(byTypeMap.values()),

      byLocation,

      records: records.map(formatMaintenanceRow),
    });
  } catch (error) {
    handleError(res, error);
  }
});

export default router;
