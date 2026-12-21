import { useEffect, useRef, useState } from 'react';
import { Search, Upload, Image as ImageIcon, Check } from 'lucide-react';
import { mediaService } from '../services/endpoints';
import { extractErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';
import { formatFileSize } from '../utils/format';
import { Button, Modal, PageLoader, EmptyState } from './ui';

export default function MediaPickerModal({
  open,
  onClose,
  onSelect,
  title = 'Select image from library',
  fileType = 'image',
}) {
  const toast = useToast();
  const fileInputRef = useRef(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);

  const fetchMedia = async (query = '') => {
    setLoading(true);
    try {
      const res = await mediaService.list({ file_type: fileType, search: query, page_size: 40 });
      setItems(res.data.results || []);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load media library.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      setSelected(null);
      fetchMedia(search);
    }
  }, [open]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchMedia(search);
  };

  const handleQuickUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    setUploading(true);
    try {
      const res = await mediaService.upload(formData);
      toast.success('File uploaded to library.');
      setItems((prev) => [res.data, ...prev]);
      setSelected(res.data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Upload failed.'));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={title} size="xl">
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 justify-between">
          <form onSubmit={handleSearch} className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search uploaded files..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-600/30 focus:border-brand-600"
            />
          </form>
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept={fileType === 'image' ? 'image/*' : '*/*'}
              onChange={handleQuickUpload}
              className="hidden"
            />
            <Button
              variant="secondary"
              loading={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="w-4 h-4" />
              Upload new
            </Button>
          </div>
        </div>

        {loading ? (
          <PageLoader label="Loading media..." />
        ) : items.length === 0 ? (
          <EmptyState
            icon={ImageIcon}
            title="No matching images"
            description="Upload a new image to use it right away."
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[420px] overflow-y-auto p-1">
            {items.map((item) => {
              const isSelected = selected?.id === item.id;
              return (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => setSelected(item)}
                  className={`group relative rounded-xl overflow-hidden border-2 text-left transition-all ${
                    isSelected
                      ? 'border-brand-600 ring-2 ring-brand-600/20'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="aspect-[16/10] bg-slate-100 overflow-hidden">
                    <img
                      src={item.file_url}
                      alt={item.alt_text || item.title}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform"
                    />
                  </div>
                  <div className="p-2 bg-white">
                    <p className="text-xs font-medium text-slate-800 truncate">{item.title}</p>
                    <p className="text-[11px] text-slate-400">
                      {formatFileSize(item.file_size)}
                      {item.width ? ` · ${item.width}×${item.height}` : ''}
                    </p>
                  </div>
                  {isSelected && (
                    <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-brand-700 text-white flex items-center justify-center shadow">
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={!selected}
            onClick={() => {
              if (selected) onSelect(selected);
              onClose();
            }}
          >
            Use selected image
          </Button>
        </div>
      </div>
    </Modal>
  );
}
