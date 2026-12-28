
import express from "express";
import multer from "multer";
import db from "../config/database.js";

import {
  uploadDocument,
  deleteDocument,
  createDocumentSignedUrl,
  validateDocumentFile,
} from "../utils/supabaseStorage.js";

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
});

const validReviewStatuses = ["pending", "complete", "revision"];

// GET: Daftar kategori dokumen ISPO
router.get("/types", async (req, res) => {
  try {
    const categories = await db.ispo_document_types.findMany({
      where: { is_active: true },
      orderBy: { sort_order: "asc" },
    });

    res.json(categories);
  } catch (error) {
    console.error("GET ISPO types:", error);
    res.status(500).json({ message: "Gagal mengambil kategori ISPO." });
  }
});

// GET: Dokumen berdasarkan blok/lokasi
router.get("/locations/:locationId", async (req, res) => {
  try {
    const locationId = Number(req.params.locationId);

    if (!Number.isInteger(locationId) || locationId <= 0) {
      return res.status(400).json({ message: "ID lokasi tidak valid." });
    }

    const documents = await db.ispo_documents.findMany({
      where: { location_id: locationId },
      include: {
        document_type: true,
      },
      orderBy: { created_at: "desc" },
    });

    res.json(documents);
  } catch (error) {
    console.error("GET ISPO documents:", error);
    res.status(500).json({ message: "Gagal mengambil dokumen ISPO." });
  }
});

// POST: Upload dokumen baru
router.post(
  "/",
  upload.single("file"),
  async (req, res) => {
    let uploadedFile = null;

    try {
      const locationId = Number(req.body.location_id);
      const documentTypeId = Number(req.body.document_type_id);

      if (
        !Number.isInteger(locationId) || locationId <= 0 ||
        !Number.isInteger(documentTypeId) || documentTypeId <= 0
      ) {
        return res.status(400).json({ message: "Lokasi atau kategori tidak valid." });
      }

      validateDocumentFile(req.file);

      const [location, documentType] = await Promise.all([
        db.locations.findUnique({ where: { id: locationId } }),
        db.ispo_document_types.findUnique({
          where: { id: documentTypeId },
        }),
      ]);

      if (!location) {
        return res.status(404).json({ message: "Blok kebun tidak ditemukan." });
      }

      if (!documentType || !documentType.is_active) {
        return res.status(404).json({ message: "Kategori dokumen tidak ditemukan." });
      }

      const fileData = await uploadDocument(
        req.file,
        locationId,
        documentType.code
      );

      uploadedFile = fileData.storagePath;

      const document = await db.ispo_documents.create({
        data: {
          location_id: locationId,
          document_type_id: documentTypeId,
          document_number: req.body.document_number || null,
          letter_type: req.body.letter_type || null,
          issue_date: req.body.issue_date
            ? new Date(`${req.body.issue_date}T00:00:00.000Z`)
            : null,
          expiry_date: req.body.expiry_date
            ? new Date(`${req.body.expiry_date}T00:00:00.000Z`)
            : null,
          issuer: req.body.issuer || null,
          description: req.body.description || null,
          original_filename: fileData.originalFilename,
          storage_path: fileData.storagePath,
          mime_type: fileData.mimeType,
          file_size_bytes: fileData.fileSizeBytes,
        },
        include: {
          document_type: true,
        },
      });

      return res.status(201).json({
        message: "Dokumen ISPO berhasil diunggah.",
        data: document,
      });
    } catch (error) {
      if (uploadedFile) {
        await deleteDocument(uploadedFile).catch(console.error);
      }

      console.error("POST ISPO document:", error);
      return res.status(400).json({
        message: error.message || "Gagal mengunggah dokumen ISPO.",
      });
    }
  }
);

// GET: URL sementara untuk melihat/mengunduh dokumen
router.get("/:id/file", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "ID dokumen tidak valid." });
    }

    const document = await db.ispo_documents.findUnique({
      where: { id },
    });

    if (!document || !document.storage_path) {
      return res.status(404).json({ message: "File dokumen tidak ditemukan." });
    }

    const signedUrl = await createDocumentSignedUrl(document.storage_path);

    res.json({ url: signedUrl });
  } catch (error) {
    console.error("GET ISPO file:", error);
    res.status(500).json({ message: "Gagal membuka file dokumen." });
  }
});

// PUT: Mengubah metadata dokumen
router.put("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "ID dokumen tidak valid." });
    }

    const document = await db.ispo_documents.update({
      where: { id },
      data: {
        document_number: req.body.document_number ?? null,
        letter_type: req.body.letter_type ?? null,
        issue_date: req.body.issue_date
          ? new Date(`${req.body.issue_date}T00:00:00.000Z`)
          : null,
        expiry_date: req.body.expiry_date
          ? new Date(`${req.body.expiry_date}T00:00:00.000Z`)
          : null,
        issuer: req.body.issuer ?? null,
        description: req.body.description ?? null,
      },
      include: {
        document_type: true,
      },
    });

    res.json({
      message: "Metadata dokumen berhasil diperbarui.",
      data: document,
    });
  } catch (error) {
    console.error("PUT ISPO document:", error);
    res.status(400).json({ message: "Gagal memperbarui dokumen." });
  }
});

// PATCH: Mengubah status pemeriksaan dokumen
router.patch("/:id/review", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { review_status, reviewer_notes } = req.body;

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "ID dokumen tidak valid." });
    }

    if (!validReviewStatuses.includes(review_status)) {
      return res.status(400).json({ message: "Status pemeriksaan tidak valid." });
    }

    const document = await db.ispo_documents.update({
      where: { id },
      data: {
        review_status,
        reviewer_notes: reviewer_notes || null,
        reviewed_at: new Date(),
      },
    });

    res.json({
      message: "Status pemeriksaan berhasil diperbarui.",
      data: document,
    });
  } catch (error) {
    console.error("PATCH ISPO review:", error);
    res.status(400).json({ message: "Gagal memperbarui status pemeriksaan." });
  }
});

// DELETE: Hapus dokumen dan file
router.delete("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: "ID dokumen tidak valid." });
    }

    const existing = await db.ispo_documents.findUnique({
      where: { id },
    });

    if (!existing) {
      return res.status(404).json({ message: "Dokumen tidak ditemukan." });
    }

    await db.ispo_documents.delete({
      where: { id },
    });

    if (existing.storage_path) {
      await deleteDocument(existing.storage_path);
    }

    res.json({ message: "Dokumen ISPO berhasil dihapus." });
  } catch (error) {
    console.error("DELETE ISPO document:", error);
    res.status(500).json({ message: "Gagal menghapus dokumen ISPO." });
  }
});

export default router;
