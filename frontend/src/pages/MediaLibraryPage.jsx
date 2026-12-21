import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Upload,
  Search,
  Image as ImageIcon,
  FileText,
  Trash2,
  Copy,
  Eye,
  Download,
} from 'lucide-react';
import { mediaService } from '../services/endpoints';
import { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate, formatFileSize } from '../utils/format';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Modal,
  PageHeader,
  PageLoader,
  Pagination,
} from '../components/ui';

export default function MediaLibraryPage() {
  const { user, canManageAllContent } = useAuth();
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ count: 0, total_pages: 1, current_page: 1, page_size: 12 });
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const [search, setSearch] = useState('');
  const [fileType, setFileType] = useState('');
  const [page, setPage] = useState(1);

  const [dragActive, setDragActive] = useState(false);
  const [previewItem, setPreviewItem] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAlt, setEditAlt] = useState('');
  const [savingMeta, setSavingMeta] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchMedia = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, page_size: 12 };
      if (search.trim()) params.search = search.trim();
      if (fileType) params.file_type = fileType;
      const res = await mediaService.list(params);
      setItems(res.data.results || []);
      setMeta({
        count: res.data.count || 0,
        total_pages: res.data.total_pages || 1,
        current_page: res.data.current_page || 1,
        page_size: res.data.page_size || 12,
      });
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load media files.'));
    } finally {
      setLoading(false);
    }
  }, [page, search, fileType]);

  useEffect(() => {
    const t = window.setTimeout(fetchMedia, 180);
    return () => window.clearTimeout(t);
  }, [fetchMedia]);

  const uploadFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    setUploading(true);
    let successCount = 0;
    for (const file of files) {
      const formData = new FormData();
      formData.append('file', file);
      try {
        await mediaService.upload(formData);
        successCount += 1;
      } catch (err) {
        toast.error(`${file.name}: ${extractErrorMessage(err, 'Upload failed.')}`);
      }
    }
    setUploading(false);
    if (successCount > 0) {
      toast.success(`Uploaded ${successCount} ${successCount === 1 ? 'file' : 'files'}.`);
      setPage(1);
      fetchMedia();
    }
  };

  const openPreview = (item) => {
    setPreviewItem(item);
    setEditTitle(item.title || '');
    setEditAlt(item.alt_text || '');
  };

  const handleSaveMeta = async () => {
    if (!previewItem) return;
    setSavingMeta(true);
    try {
      const res = await mediaService.update(previewItem.id, {
        title: editTitle.trim(),
        alt_text: editAlt.trim(),
      });
      toast.success('Media details updated.');
      setPreviewItem((prev) => ({ ...prev, ...res.data }));
      fetchMedia();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not update media details.'));
    } finally {
      setSavingMeta(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await mediaService.remove(deleteTarget.id);
      toast.success('File deleted.');
      setDeleteTarget(null);
      if (previewItem?.id === deleteTarget.id) setPreviewItem(null);
      fetchMedia();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not delete file.'));
    } finally {
      setDeleting(false);
    }
  };

  const copyUrl = async (url) => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('File URL copied to clipboard.');
    } catch {
      toast.info('Copy failed—select the URL manually.');
    }
  };

  const canModify = (item) => canManageAllContent || item.uploaded_by?.id === user?.id;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Media Library"
        description="Upload, inspect, and manage images and documents used across articles."
        actions={
          <>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".jpg,.jpeg,.png,.webp,.gif,.pdf,.doc,.docx,.txt,.md,.csv"
              className="hidden"
              onChange={(e) => {
                uploadFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <Button loading={uploading} onClick={() => fileInputRef.current?.click()}>
              <Upload className="w-4 h-4" />
              Upload files
            </Button>
          </>
        }
      />

      {/* Drag & Drop upload zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          uploadFiles(e.dataTransfer.files);
        }}
        onClick={() => fileInputRef.current?.click()}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
          dragActive
            ? 'border-brand-600 bg-brand-50/70'
            : 'border-slate-200 bg-white hover:border-slate-300'
        }`}
      >
        <div className="w-11 h-11 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center mx-auto mb-2.5">
          <Upload className="w-5 h-5" />
        </div>
        <p className="text-sm font-medium text-slate-800">
          Drop images or documents here, or <span className="text-brand-700 underline">browse</span>
        </p>
        <p className="text-xs text-slate-500 mt-1">
          Images (JPG, PNG, WebP, GIF up to 5 MB) · Documents (PDF, DOC, DOCX, TXT, MD, CSV up to 10 MB)
        </p>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-3 justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search title, filename, or alt text..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
            />
          </div>
          <div className="flex items-center gap-1.5">
            {[
              { value: '', label: 'All files' },
              { value: 'image', label: 'Images' },
              { value: 'document', label: 'Documents' },
            ].map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={() => {
                  setFileType(opt.value);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  fileType === opt.value
                    ? 'bg-brand-700 text-white border-brand-700'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Grid */}
      <Card className="overflow-hidden">
        {loading ? (
          <PageLoader label="Loading media library..." />
        ) : items.length === 0 ? (
          <EmptyState
            icon={ImageIcon}
            title="No files found"
            description="Upload your first image or document to build your library."
          />
        ) : (
          <>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="group rounded-xl border border-slate-200 overflow-hidden bg-white hover:border-slate-300 hover:shadow-soft transition-all flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => openPreview(item)}
                    className="aspect-[16/10] bg-slate-100 overflow-hidden relative flex items-center justify-center"
                  >
                    {item.file_type === 'image' ? (
                      <img
                        src={item.file_url}
                        alt={item.alt_text || item.title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-1.5 text-slate-500">
                        <FileText className="w-9 h-9 text-brand-700" />
                        <span className="text-[11px] font-mono uppercase">
                          {item.original_filename?.split('.').pop() || 'DOC'}
                        </span>
                      </div>
                    )}
                    <span className="opacity-0 group-hover:opacity-100 transition-opacity absolute inset-0 bg-slate-900/25 flex items-center justify-center">
                      <span className="px-2.5 py-1 rounded-lg bg-white/95 text-slate-800 text-xs font-medium inline-flex items-center gap-1 shadow">
                        <Eye className="w-3.5 h-3.5" />
                        Inspect
                      </span>
                    </span>
                  </button>

                  <div className="p-3 flex-1 flex flex-col">
                    <p className="text-sm font-semibold text-slate-800 truncate">{item.title}</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {formatFileSize(item.file_size)}
                      {item.width ? ` · ${item.width}×${item.height}` : ''}
                    </p>
                    <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-slate-100">
                      <span className="text-[11px] text-slate-400">{formatDate(item.created_at)}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => copyUrl(item.file_url)}
                          title="Copy URL"
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        {canModify(item) && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            title="Delete file"
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <Pagination
              currentPage={meta.current_page}
              totalPages={meta.total_pages}
              totalCount={meta.count}
              pageSize={meta.page_size}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      {/* Media inspector modal */}
      <Modal
        open={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        title={previewItem?.title || 'Media Details'}
        subtitle={previewItem?.original_filename}
        size="lg"
      >
        {previewItem && (
          <div className="space-y-5">
            {previewItem.file_type === 'image' ? (
              <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                <img
                  src={previewItem.file_url}
                  alt={previewItem.alt_text || previewItem.title}
                  className="w-full max-h-[320px] object-contain mx-auto"
                />
              </div>
            ) : (
              <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <FileText className="w-8 h-8 text-brand-700" />
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{previewItem.original_filename}</p>
                    <p className="text-xs text-slate-500">{formatFileSize(previewItem.file_size)} · {previewItem.mime_type}</p>
                  </div>
                </div>
                <a
                  href={previewItem.file_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  Open
                </a>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Display title</label>
                <input
                  type="text"
                  disabled={!canModify(previewItem)}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Alt text / description</label>
                <input
                  type="text"
                  disabled={!canModify(previewItem)}
                  value={editAlt}
                  onChange={(e) => setEditAlt(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => copyUrl(previewItem.file_url)}>
                <Copy className="w-4 h-4" />
                Copy file URL
              </Button>
              <div className="flex items-center gap-2">
                {canModify(previewItem) && (
                  <>
                    <Button variant="dangerOutline" size="sm" onClick={() => setDeleteTarget(previewItem)}>
                      <Trash2 className="w-4 h-4" />
                      Delete
                    </Button>
                    <Button size="sm" loading={savingMeta} onClick={handleSaveMeta}>
                      Save details
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete media file"
        message={`Delete "${deleteTarget?.title}" permanently? Articles referencing it will lose the image link.`}
      />
    </div>
  );
}
