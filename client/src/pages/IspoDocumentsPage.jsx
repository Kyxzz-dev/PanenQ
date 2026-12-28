
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  FileText,
  FilePlus2,
  Download,
  ExternalLink,
  Pencil,
  Trash2,
  X,
  Upload,
  RefreshCw,
  CalendarDays,
  Building2,
  Hash,
} from 'lucide-react';
import { ispoDocumentService } from '../services/ispoDocumentService.js';

const EMPTY_FORM = {
  document_type_id: '',
  document_number: '',
  letter_type: '',
  issue_date: '',
  expiry_date: '',
  issuer: '',
  description: '',
};

const STATUS_LABELS = {
  pending: 'Menunggu pemeriksaan',
  complete: 'Lengkap',
  revision: 'Perlu revisi',
};

const STATUS_CLASS = {
  pending: 'status-pending',
  complete: 'status-complete',
  revision: 'status-revision',
};

function formatDate(value) {
  if (!value) return '-';

  return new Date(value).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function getErrorMessage(error) {
  return error?.message || 'Terjadi kesalahan.';
}

export default function IspoDocumentsPage({
  location,
  onBack,
  onNotify,
}) {
  const [categories, setCategories] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingDocument, setEditingDocument] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [reviewNotes, setReviewNotes] = useState({});
  const [search, setSearch] = useState('');

  const loadData = useCallback(async () => {
    if (!location?.id) return;

    setLoading(true);

    try {
      const [categoryResponse, documentResponse] = await Promise.all([
        ispoDocumentService.getCategories(),
        ispoDocumentService.getDocuments(location.id),
      ]);

      setCategories(categoryResponse.data || []);
      setDocuments(documentResponse.data || []);
    } catch (error) {
      onNotify?.(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [location?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredDocuments = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    if (!keyword) return documents;

    return documents.filter((document) => {
      const typeName =
        document.document_type?.name?.toLowerCase() || '';

      return [
        document.document_number,
        document.letter_type,
        document.issuer,
        document.description,
        typeName,
      ].some((value) => String(value || '').toLowerCase().includes(keyword));
    });
  }, [documents, search]);

  const documentsByCategory = useMemo(() => {
    return categories.map((category) => ({
      ...category,
      documents: filteredDocuments.filter(
        (document) =>
          Number(document.document_type_id) === Number(category.id)
      ),
    }));
  }, [categories, filteredDocuments]);

  const openCreateForm = (categoryId = '') => {
    setEditingDocument(null);
    setForm({
      ...EMPTY_FORM,
      document_type_id: categoryId ? String(categoryId) : '',
    });
    setSelectedFile(null);
    setFileInputKey((key) => key + 1);
    setFormOpen(true);
  };

  const openEditForm = (document) => {
    setEditingDocument(document);
    setForm({
      document_type_id: String(document.document_type_id || ''),
      document_number: document.document_number || '',
      letter_type: document.letter_type || '',
      issue_date: document.issue_date
        ? String(document.issue_date).slice(0, 10)
        : '',
      expiry_date: document.expiry_date
        ? String(document.expiry_date).slice(0, 10)
        : '',
      issuer: document.issuer || '',
      description: document.description || '',
    });
    setSelectedFile(null);
    setFileInputKey((key) => key + 1);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingDocument(null);
    setForm(EMPTY_FORM);
    setSelectedFile(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!editingDocument && !selectedFile) {
      onNotify?.('Silakan pilih file dokumen terlebih dahulu.');
      return;
    }

    if (selectedFile) {
      const allowedTypes = [
        'application/pdf',
        'image/jpeg',
        'image/png',
      ];

      if (!allowedTypes.includes(selectedFile.type)) {
        onNotify?.('Format file harus PDF, JPG, atau PNG.');
        return;
      }

      if (selectedFile.size > 10 * 1024 * 1024) {
        onNotify?.('Ukuran file maksimal 10 MB.');
        return;
      }
    }

    setSaving(true);

    try {
      if (editingDocument) {
        const payload = {
          document_number: form.document_number.trim() || null,
          letter_type: form.letter_type.trim() || null,
          issue_date: form.issue_date || null,
          expiry_date: form.expiry_date || null,
          issuer: form.issuer.trim() || null,
          description: form.description.trim() || null,
        };

        await ispoDocumentService.updateDocument(
          editingDocument.id,
          payload
        );

        onNotify?.('Informasi dokumen berhasil diperbarui.');
      } else {
        const formData = new FormData();

        formData.append('location_id', String(location.id));
        formData.append(
          'document_type_id',
          String(form.document_type_id)
        );
        formData.append(
          'document_number',
          form.document_number.trim()
        );
        formData.append('letter_type', form.letter_type.trim());
        formData.append('issue_date', form.issue_date);
        formData.append('expiry_date', form.expiry_date);
        formData.append('issuer', form.issuer.trim());
        formData.append('description', form.description.trim());
        formData.append('file', selectedFile);

        await ispoDocumentService.createDocument(formData);

        onNotify?.('Dokumen berhasil ditambahkan.');
      }

      closeForm();
      await loadData();
    } catch (error) {
      onNotify?.(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const handleOpenFile = async (document) => {
    try {
      const response = await ispoDocumentService.getDocumentFile(
        document.id
      );

      const url = response.data?.url;

      if (!url) {
        throw new Error('URL dokumen tidak ditemukan.');
      }

      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      onNotify?.(getErrorMessage(error));
    }
  };

  const handleDelete = async (document) => {
    const name =
      document.original_filename ||
      document.document_number ||
      'dokumen ini';

    if (!window.confirm(`Yakin ingin menghapus ${name}?`)) return;

    try {
      await ispoDocumentService.deleteDocument(document.id);
      onNotify?.('Dokumen berhasil dihapus.');
      await loadData();
    } catch (error) {
      onNotify?.(getErrorMessage(error));
    }
  };

  const handleReviewChange = async (document, status) => {
    try {
      await ispoDocumentService.updateReviewStatus(document.id, {
        review_status: status,
        reviewer_notes: reviewNotes[document.id] ?? document.reviewer_notes ?? '',
      });

      onNotify?.('Status pemeriksaan berhasil diperbarui.');
      await loadData();
    } catch (error) {
      onNotify?.(getErrorMessage(error));
    }
  };

  if (!location) {
    return (
      <div className="panel">
        <p>Data blok tidak ditemukan.</p>
        <button className="btn btn-outline" onClick={onBack}>
          <ArrowLeft size={16} /> Kembali
        </button>
      </div>
    );
  }

  return (
    <div className="ispo-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">DOKUMEN KEBUN</span>
          <h2>Informasi Dokumen ISPO</h2>
          <p className="page-desc">
            Kelola dokumen legalitas dan persyaratan ISPO untuk blok ini.
          </p>
        </div>

        <div className="page-actions">
          <button
            type="button"
            className="btn btn-outline"
            onClick={onBack}
          >
            <ArrowLeft size={16} /> Kembali ke Detail Blok
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => openCreateForm()}
          >
            <FilePlus2 size={16} /> Tambah Dokumen
          </button>
        </div>
      </div>

      <div className="panel ispo-location-card">
        <div className="ispo-location-icon">
          <Building2 size={22} />
        </div>
        <div>
          <span className="eyebrow">LOKASI / BLOK</span>
          <h3>{location.name}</h3>
          <p>{location.description || 'Tidak ada deskripsi lokasi.'}</p>
        </div>
        <div className="ispo-location-count">
          <strong>{documents.length}</strong>
          <span>Total dokumen</span>
        </div>
      </div>

      <div className="panel ispo-toolbar">
        <div>
          <h3>Daftar Dokumen</h3>
          <p className="page-desc">
            Dokumen dikelompokkan berdasarkan kategori ISPO.
          </p>
        </div>

        <div className="ispo-toolbar-actions">
          <input
            type="search"
            className="form-input"
            placeholder="Cari nomor, jenis, atau penerbit..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <button
            type="button"
            className="btn btn-outline"
            onClick={loadData}
            disabled={loading}
          >
            <RefreshCw size={16} /> Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div className="panel ispo-empty">
          Memuat dokumen ISPO...
        </div>
      ) : categories.length === 0 ? (
        <div className="panel ispo-empty">
          <FileText size={32} />
          <h3>Kategori belum tersedia</h3>
          <p>Periksa kembali data kategori dokumen ISPO di backend.</p>
        </div>
      ) : (
        <div className="ispo-category-list">
          {documentsByCategory.map((category) => (
            <section className="panel ispo-category" key={category.id}>
              <div className="ispo-category-header">
                <div>
                  <span className="eyebrow">
                    {category.code || 'KATEGORI'}
                  </span>
                  <h3>{category.name}</h3>
                  {category.description && (
                    <p className="page-desc">{category.description}</p>
                  )}
                </div>

                <div className="ispo-category-actions">
                  <span className="ispo-count">
                    {category.documents.length} dokumen
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => openCreateForm(category.id)}
                  >
                    <FilePlus2 size={15} /> Tambah
                  </button>
                </div>
              </div>

              {category.documents.length === 0 ? (
                <div className="ispo-category-empty">
                  Belum ada dokumen pada kategori ini.
                </div>
              ) : (
                <div className="ispo-document-list">
                  {category.documents.map((document) => (
                    <article className="ispo-document-item" key={document.id}>
                      <div className="ispo-document-icon">
                        <FileText size={22} />
                      </div>

                      <div className="ispo-document-main">
                        <div className="ispo-document-title">
                          <h4>
                            {document.document_number ||
                              document.original_filename ||
                              'Dokumen tanpa nomor'}
                          </h4>
                          <span
                            className={`ispo-status ${
                              STATUS_CLASS[document.review_status] ||
                              STATUS_CLASS.pending
                            }`}
                          >
                            {STATUS_LABELS[document.review_status] ||
                              document.review_status ||
                              'Menunggu pemeriksaan'}
                          </span>
                        </div>

                        <div className="ispo-document-meta">
                          {document.letter_type && (
                            <span>
                              <Hash size={13} />
                              {document.letter_type}
                            </span>
                          )}
                          {document.issuer && (
                            <span>
                              <Building2 size={13} />
                              {document.issuer}
                            </span>
                          )}
                          <span>
                            <CalendarDays size={13} />
                            Terbit: {formatDate(document.issue_date)}
                          </span>
                          {document.expiry_date && (
                            <span>
                              <CalendarDays size={13} />
                              Berlaku sampai: {formatDate(document.expiry_date)}
                            </span>
                          )}
                        </div>

                        {document.description && (
                          <p className="ispo-document-description">
                            {document.description}
                          </p>
                        )}

                        {document.original_filename && (
                          <small className="ispo-filename">
                            {document.original_filename}
                          </small>
                        )}

                        <div className="ispo-review-controls">
                          <label>
                            Status pemeriksaan
                            <select
                              value={document.review_status || 'pending'}
                              onChange={(event) =>
                                handleReviewChange(
                                  document,
                                  event.target.value
                                )
                              }
                            >
                              <option value="pending">Menunggu pemeriksaan</option>
                              <option value="complete">Lengkap</option>
                              <option value="revision">Perlu revisi</option>
                            </select>
                          </label>

                         {document.review_status === 'revision' && (
  <>
    <input
      type="text"
      className="form-input"
      placeholder="Catatan revisi..."
      value={
        reviewNotes[document.id] ??
        document.reviewer_notes ??
        ''
      }
      onChange={(event) =>
        setReviewNotes((previous) => ({
          ...previous,
          [document.id]: event.target.value,
        }))
      }
    />

    <button
      type="button"
      className="btn btn-outline"
      onClick={() => handleReviewChange(document, 'revision')}
    >
      Simpan Catatan
    </button>
  </>
)}
                        </div>
                      </div>

                      <div className="ispo-document-actions">
                        <button
                          type="button"
                          className="btn btn-outline btn-icon"
                          title="Lihat atau unduh dokumen"
                          onClick={() => handleOpenFile(document)}
                        >
                          <ExternalLink size={16} />
                        </button>

                        <button
                          type="button"
                          className="btn btn-outline btn-icon"
                          title="Edit informasi"
                          onClick={() => openEditForm(document)}
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          type="button"
                          className="btn btn-outline btn-icon ispo-delete-button"
                          title="Hapus dokumen"
                          onClick={() => handleDelete(document)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      {formOpen && (
        <div className="modal-backdrop" onMouseDown={closeForm}>
          <div
            className="modal-card ispo-form-modal"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <span className="eyebrow">MANAJEMEN DOKUMEN</span>
                <h3>
                  {editingDocument ? 'Edit Informasi Dokumen' : 'Tambah Dokumen ISPO'}
                </h3>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-icon"
                onClick={closeForm}
              >
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Kategori Dokumen *</label>
                  <select
                    className="form-input"
                    value={form.document_type_id}
                    onChange={(event) =>
                      setForm((previous) => ({
                        ...previous,
                        document_type_id: event.target.value,
                      }))
                    }
                    required
                    disabled={Boolean(editingDocument)}
                  >
                    <option value="">Pilih kategori</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-grid">
                  <div className="form-group">
                    <label>Nomor Dokumen</label>
                    <input
                      className="form-input"
                      value={form.document_number}
                      onChange={(event) =>
                        setForm({ ...form, document_number: event.target.value })
                      }
                      placeholder="Contoh: 001/SK/2026"
                    />
                  </div>

                  <div className="form-group">
                    <label>Jenis Surat</label>
                    <input
                      className="form-input"
                      value={form.letter_type}
                      onChange={(event) =>
                        setForm({ ...form, letter_type: event.target.value })
                      }
                      placeholder="Contoh: SK, HGU, SPPL"
                    />
                  </div>

                  <div className="form-group">
                    <label>Tanggal Terbit</label>
                    <input
                      type="date"
                      className="form-input"
                      value={form.issue_date}
                      onChange={(event) =>
                        setForm({ ...form, issue_date: event.target.value })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>Masa Berlaku</label>
                    <input
                      type="date"
                      className="form-input"
                      value={form.expiry_date}
                      onChange={(event) =>
                        setForm({ ...form, expiry_date: event.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>Instansi Penerbit</label>
                  <input
                    className="form-input"
                    value={form.issuer}
                    onChange={(event) =>
                      setForm({ ...form, issuer: event.target.value })
                    }
                    placeholder="Nama instansi penerbit"
                  />
                </div>

                <div className="form-group">
                  <label>Keterangan</label>
                  <textarea
                    className="form-input"
                    rows={3}
                    value={form.description}
                    onChange={(event) =>
                      setForm({ ...form, description: event.target.value })
                    }
                    placeholder="Tambahkan keterangan dokumen..."
                  />
                </div>

                {!editingDocument && (
                  <div className="form-group">
                    <label>File Dokumen * (PDF, JPG, PNG - Maks. 10 MB)</label>
                    <label className="ispo-file-picker">
                      <Upload size={20} />
                      <span>
                        {selectedFile
                          ? selectedFile.name
                          : 'Pilih file dari perangkat'}
                      </span>
                      <input
                        key={fileInputKey}
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                        onChange={(event) =>
                          setSelectedFile(event.target.files?.[0] || null)
                        }
                        required
                      />
                    </label>
                    {selectedFile && (
                      <small>
                        {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                      </small>
                    )}
                  </div>
                )}

                {editingDocument && (
                  <p className="ispo-edit-note">
                    Pengeditan ini hanya mengubah metadata. File yang sudah
                    diunggah tidak diganti.
                  </p>
                )}
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={closeForm}
                  disabled={saving}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving}
                >
                  {saving ? 'Menyimpan...' : 'Simpan Dokumen'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
