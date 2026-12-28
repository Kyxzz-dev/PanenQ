
import { createClient } from "@supabase/supabase-js";
import crypto from "node:crypto";
import path from "node:path";

const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const bucket =
  process.env.SUPABASE_STORAGE_BUCKET || "ispo-documents";

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error("Konfigurasi Supabase Storage belum lengkap.");
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

const allowedMimeTypes = [
  "application/pdf",
  "image/jpeg",
  "image/png",
];

const MAX_FILE_SIZE = 10 * 1024 * 1024;

export function validateDocumentFile(file) {
  if (!file) {
    throw new Error("File dokumen wajib diunggah.");
  }

  if (!allowedMimeTypes.includes(file.mimetype)) {
    throw new Error("Format file harus PDF, JPG, atau PNG.");
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error("Ukuran file maksimal 10 MB.");
  }
}

export async function uploadDocument(file, locationId, categoryCode) {
  validateDocumentFile(file);

  const extension = path.extname(file.originalname).toLowerCase();

  const allowedExtensions = {
    "application/pdf": [".pdf"],
    "image/jpeg": [".jpg", ".jpeg"],
    "image/png": [".png"],
  };

  if (!allowedExtensions[file.mimetype]?.includes(extension)) {
    throw new Error("Ekstensi file tidak sesuai dengan format dokumen.");
  }

  const fileName = `${crypto.randomUUID()}${extension}`;

  const storagePath =
    `location-${locationId}/${categoryCode}/${fileName}`;

  const { error } = await supabase.storage
    .from(bucket)
    .upload(storagePath, file.buffer, {
      contentType: file.mimetype,
      upsert: false,
    });

  if (error) {
    throw new Error(`Gagal mengunggah dokumen: ${error.message}`);
  }

  return {
    storagePath,
    originalFilename: file.originalname,
    mimeType: file.mimetype,
    fileSizeBytes: file.size,
  };
}

export async function deleteDocument(storagePath) {
  if (!storagePath) return;

  const { error } = await supabase.storage
    .from(bucket)
    .remove([storagePath]);

  if (error) {
    throw new Error(`Gagal menghapus file: ${error.message}`);
  }
}

export async function createDocumentSignedUrl(storagePath) {
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(storagePath, 300);

  if (error) {
    throw new Error(`Gagal membuat URL dokumen: ${error.message}`);
  }

  return data.signedUrl;
}
