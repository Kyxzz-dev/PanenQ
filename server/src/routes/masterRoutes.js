
import { Router } from 'express';
import db from '../config/database.js';
import { validateGeoJSON } from '../utils/geojsonValidation.js';

const router = Router();

// =====================================================
// HELPER
// =====================================================

function parsePositiveId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function locationMeta(row) {
  if (!row) return row;

  const { geojson, ...rest } = row;

  return {
    ...rest,
    hasGeojson: Boolean(geojson && geojson.trim()),
  };
}

function handlePrismaError(error, res, type = 'location') {
  // Unique constraint
  if (error.code === 'P2002') {
    const message =
      type === 'location'
        ? 'Nama lokasi sudah digunakan.'
        : 'Kode pekerja sudah digunakan.';

    return res.status(409).json({ message });
  }

  // Foreign key constraint
  if (error.code === 'P2003') {
    const message =
      type === 'location'
        ? 'Lokasi masih digunakan pada catatan panen atau perawatan.'
        : 'Pemanen masih digunakan pada catatan panen atau perawatan.';

    return res.status(409).json({ message });
  }

  // Record not found
  if (error.code === 'P2025') {
    return res.status(404).json({
      message: type === 'location'
        ? 'Lokasi tidak ditemukan.'
        : 'Pemanen tidak ditemukan.',
    });
  }

  console.error('Master route error:', error);

  return res.status(500).json({
    message: 'Terjadi kesalahan pada server.',
  });
}

const locationCountInclude = {
  _count: {
    select: {
      harvest_records: true,
    },
  },
};

const harvesterCountInclude = {
  _count: {
    select: {
      harvest_records: true,
    },
  },
};

 // =====================================================
 // ESTATE LOCATIONS (LOKASI INDUK)
 // =====================================================

// GET semua lokasi induk
router.get('/estate-locations', async (_req, res) => {
  try {
    const rows = await db.estate_locations.findMany({
      orderBy: {
        name: 'asc',
      },
      include: {
        _count: {
          select: {
            locations: true,
          },
        },
      },
    });

    res.json(
      rows.map((row) => ({
        id: row.id,
        name: row.name,
        created_at: row.created_at,
        updated_at: row.updated_at,
        block_count: row._count.locations,
      }))
    );
  } catch (error) {
    console.error('Get estate locations error:', error);
    res.status(500).json({
      message: 'Gagal mengambil data lokasi induk.',
    });
  }
});

// POST tambah lokasi induk
router.post('/estate-locations', async (req, res) => {
  const name = String(req.body.name ?? '').trim();

  if (!name) {
    return res.status(400).json({
      message: 'Nama lokasi induk wajib diisi.',
    });
  }

  try {
    const row = await db.estate_locations.create({
      data: { name },
    });

    res.status(201).json({
      ...row,
      block_count: 0,
    });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({
        message: 'Nama lokasi induk sudah digunakan.',
      });
    }

    console.error('Create estate location error:', error);
    res.status(500).json({
      message: 'Gagal menambahkan lokasi induk.',
    });
  }
});

// PUT ubah nama lokasi induk
router.put('/estate-locations/:id', async (req, res) => {
  const id = parsePositiveId(req.params.id);
  const name = String(req.body.name ?? '').trim();

  if (!id) {
    return res.status(400).json({
      message: 'ID lokasi induk tidak valid.',
    });
  }

  if (!name) {
    return res.status(400).json({
      message: 'Nama lokasi induk wajib diisi.',
    });
  }

  try {
    const row = await db.estate_locations.update({
      where: { id },
      data: { name },
    });

    res.json(row);
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({
        message: 'Nama lokasi induk sudah digunakan.',
      });
    }

    handlePrismaError(error, res);
  }
});

// DELETE lokasi induk
router.delete('/estate-locations/:id', async (req, res) => {
  const id = parsePositiveId(req.params.id);

  if (!id) {
    return res.status(400).json({
      message: 'ID lokasi induk tidak valid.',
    });
  }

  try {
    await db.estate_locations.delete({
      where: { id },
    });

    res.json({
      message: 'Lokasi induk berhasil dihapus.',
    });
  } catch (error) {
    if (error.code === 'P2003') {
      return res.status(409).json({
        message: 'Lokasi induk masih memiliki blok.',
      });
    }

    handlePrismaError(error);
  }
});

// =====================================================
// LOCATIONS
// =====================================================

// GET semua lokasi
router.get('/locations', async (_req, res) => {
  try {
    const rows = await db.locations.findMany({
  orderBy: {
    name: 'asc',
  },
  include: {
    ...locationCountInclude,
    estate_location: {
      select: {
        id: true,
        name: true,
      },
    },
  },
});
    res.json(
      rows.map((row) => {
        const { geojson, _count, ...rest } = row;

        return {
          ...rest,
          record_count: _count.harvest_records,
          hasGeojson: Boolean(geojson && geojson.trim()),
        };
      })
    );
  } catch (error) {
    handlePrismaError(error, res);
  }
});

// GET detail lokasi
router.get('/locations/:id', async (req, res) => {
  const id = parsePositiveId(req.params.id);

  if (!id) {
    return res.status(400).json({
      message: 'ID lokasi tidak valid.',
    });
  }

  try {
    const row = await db.locations.findUnique({
      where: { id },
      include: locationCountInclude,
    });

    if (!row) {
      return res.status(404).json({
        message: 'Lokasi tidak ditemukan.',
      });
    }

    const { _count, ...rest } = row;

    res.json({
      ...locationMeta(rest),
      record_count: _count.harvest_records,
    });
  } catch (error) {
    handlePrismaError(error, res);
  }
});

// POST tambah lokasi
router.post('/locations', async (req, res) => {
  const name = String(req.body.name ?? '').trim();
  const description = String(req.body.description ?? '').trim();

  if (!name) {
    return res.status(400).json({
      message: 'Nama lokasi wajib diisi.',
    });
  }

  let geojsonValue = null;

  if (req.body.geojson !== undefined && req.body.geojson !== null) {
    const check = validateGeoJSON(req.body.geojson);

    if (!check.valid) {
      return res.status(400).json({
        message: check.message,
      });
    }

    geojsonValue = JSON.stringify(check.normalized);
  }

  try {
    const row = await db.locations.create({
      data: {
        name,
        description: description || null,
        geojson: geojsonValue,
      },
    });

    res.status(201).json(locationMeta(row));
  } catch (error) {
    handlePrismaError(error, res);
  }
});

// PUT update lokasi
router.put('/locations/:id', async (req, res) => {
  const id = parsePositiveId(req.params.id);

  if (!id) {
    return res.status(400).json({
      message: 'ID lokasi tidak valid.',
    });
  }

  const name = String(req.body.name ?? '').trim();
  const description = String(req.body.description ?? '').trim();

  if (!name) {
    return res.status(400).json({
      message: 'Nama lokasi wajib diisi.',
    });
  }

  try {
    const row = await db.locations.update({
      where: { id },
      data: {
        name,
        description: description || null,
      },
    });

    res.json(locationMeta(row));
  } catch (error) {
    handlePrismaError(error, res);
  }
});

// GET GeoJSON lokasi
router.get('/locations/:id/geojson', async (req, res) => {
  const id = parsePositiveId(req.params.id);

  if (!id) {
    return res.status(400).json({
      message: 'ID lokasi tidak valid.',
    });
  }

  try {
    const row = await db.locations.findUnique({
      where: { id },
      select: {
        id: true,
        geojson: true,
      },
    });

    if (!row) {
      return res.status(404).json({
        message: 'Lokasi tidak ditemukan.',
      });
    }

    if (!row.geojson) {
      return res.status(404).json({
        code: 'GEOJSON_NOT_FOUND',
        message: 'Lokasi belum memiliki batas GeoJSON.',
      });
    }

    res.json({
      id,
      geojson: JSON.parse(row.geojson),
    });
  } catch (error) {
    handlePrismaError(error, res);
  }
});

// PUT simpan GeoJSON
router.put('/locations/:id/geojson', async (req, res) => {
  const id = parsePositiveId(req.params.id);

  if (!id) {
    return res.status(400).json({
      message: 'ID lokasi tidak valid.',
    });
  }

  const check = validateGeoJSON(req.body.geojson);

  if (!check.valid) {
    // GeoJSON lama tetap dipertahankan jika validasi gagal.
    return res.status(400).json({
      message: check.message,
    });
  }

  try {
    const existing = await db.locations.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      return res.status(404).json({
        message: 'Lokasi tidak ditemukan.',
      });
    }

    await db.locations.update({
      where: { id },
      data: {
        geojson: JSON.stringify(check.normalized),
      },
    });

    res.json({
      id,
      geojson: check.normalized,
      message: 'Batas GeoJSON berhasil disimpan.',
    });
  } catch (error) {
    handlePrismaError(error, res);
  }
});

// DELETE GeoJSON
router.delete('/locations/:id/geojson', async (req, res) => {
  const id = parsePositiveId(req.params.id);

  if (!id) {
    return res.status(400).json({
      message: 'ID lokasi tidak valid.',
    });
  }

  try {
    const existing = await db.locations.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      return res.status(404).json({
        message: 'Lokasi tidak ditemukan.',
      });
    }

    await db.locations.update({
      where: { id },
      data: {
        geojson: null,
      },
    });

    res.json({
      message: 'Batas GeoJSON berhasil dihapus.',
    });
  } catch (error) {
    handlePrismaError(error, res);
  }
});

// DELETE lokasi
router.delete('/locations/:id', async (req, res) => {
  const id = parsePositiveId(req.params.id);

  if (!id) {
    return res.status(400).json({
      message: 'ID lokasi tidak valid.',
    });
  }

  try {
    await db.locations.delete({
      where: { id },
    });

    res.json({
      message: 'Lokasi berhasil dihapus.',
    });
  } catch (error) {
    handlePrismaError(error, res);
  }
});

// =====================================================
// HARVESTERS
// =====================================================

// GET semua pemanen
router.get('/harvesters', async (_req, res) => {
  try {
    const rows = await db.harvesters.findMany({
      orderBy: {
        name: 'asc',
      },
      include: harvesterCountInclude,
    });

    res.json(
      rows.map((row) => {
        const { _count, ...rest } = row;

        return {
          ...rest,
          record_count: _count.harvest_records,
        };
      })
    );
  } catch (error) {
    handlePrismaError(error, res, 'harvester');
  }
});

// POST tambah pemanen
router.post('/harvesters', async (req, res) => {
  const name = String(req.body.name ?? '').trim();
  const employeeCode = String(req.body.employee_code ?? '').trim();

  const isActive =
    req.body.is_active === false || req.body.is_active === 0
      ? 0
      : 1;

  if (!name) {
    return res.status(400).json({
      message: 'Nama pemanen wajib diisi.',
    });
  }

  try {
    const row = await db.harvesters.create({
      data: {
        name,
        employee_code: employeeCode || null,
        is_active: isActive,
      },
    });

    res.status(201).json(row);
  } catch (error) {
    handlePrismaError(error, res, 'harvester');
  }
});

// PUT update pemanen
router.put('/harvesters/:id', async (req, res) => {
  const id = parsePositiveId(req.params.id);

  if (!id) {
    return res.status(400).json({
      message: 'ID pemanen tidak valid.',
    });
  }

  const name = String(req.body.name ?? '').trim();
  const employeeCode = String(req.body.employee_code ?? '').trim();

  const isActive =
    req.body.is_active === false || req.body.is_active === 0
      ? 0
      : 1;

  if (!name) {
    return res.status(400).json({
      message: 'Nama pemanen wajib diisi.',
    });
  }

  try {
    const row = await db.harvesters.update({
      where: { id },
      data: {
        name,
        employee_code: employeeCode || null,
        is_active: isActive,
      },
    });

    res.json(row);
  } catch (error) {
    handlePrismaError(error, res, 'harvester');
  }
});

// DELETE pemanen
router.delete('/harvesters/:id', async (req, res) => {
  const id = parsePositiveId(req.params.id);

  if (!id) {
    return res.status(400).json({
      message: 'ID pemanen tidak valid.',
    });
  }

  try {
    await db.harvesters.delete({
      where: { id },
    });

    res.json({
      message: 'Pemanen berhasil dihapus.',
    });
  } catch (error) {
    handlePrismaError(error, res, 'harvester');
  }
});

export default router;
