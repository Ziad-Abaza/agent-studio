import React, { useState } from 'react';
import {
  Upload,
  Film,
  Music,
  Image as ImageIcon,
  File,
  Trash2,
  Search,
  Check,
  Plus,
  FolderOpen,
} from 'lucide-react';
import { api } from '../api';
import { formatBytes } from '../constants';

const TYPE_FILTERS = [
  { id: 'all', label: 'الكل' },
  { id: 'video', label: 'فيديو' },
  { id: 'audio', label: 'صوت' },
  { id: 'image', label: 'صور' },
];

const ASSET_TYPES = [
  { id: 'portrait', label: 'صورة شخصية (portrait)' },
  { id: 'avatar', label: 'أفاتار (avatar)' },
  { id: 'screenshot', label: 'لقطة شاشة (screenshot)' },
  { id: 'logo', label: 'شعار (logo)' },
  { id: 'photo', label: 'صورة عامة (photo)' },
];

export default function MediaLibraryPanel({
  assets,
  onAssetsUpdated,
  activeProject,
  onToggleProjectAsset,
  onNotify,
}) {
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [deletingName, setDeletingName] = useState(null);
  const [editingAsset, setEditingAsset] = useState(null);
  const [metaDraft, setMetaDraft] = useState({ assetType: 'photo', description: '', tags: '' });

  const startEditMeta = (asset) => {
    setEditingAsset(asset.name);
    setMetaDraft({
      assetType: asset.assetType || 'photo',
      description: asset.description || '',
      tags: Array.isArray(asset.tags) ? asset.tags.join(', ') : '',
    });
  };

  const saveMeta = async (name) => {
    try {
      const res = await api.updateAssetMeta(name, metaDraft);
      onAssetsUpdated(res.assets);
      setEditingAsset(null);
      onNotify?.(`تم حفظ بيانات ${name}`, 'success');
    } catch (e) {
      onNotify?.(`تعذر حفظ البيانات: ${e.message}`, 'error');
    }
  };

  const handleFiles = async (fileList) => {
    if (!fileList?.length) return;
    setUploading(true);
    try {
      const res = await api.uploadAssets(fileList);
      onAssetsUpdated(res.assets);
      onNotify?.(`تم رفع ${res.uploaded?.length || 0} ملف إلى مكتبة الخامات`, 'success');
    } catch (e) {
      onNotify?.(`فشل الرفع: ${e.message}`, 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (name) => {
    try {
      const res = await api.deleteAsset(name);
      onAssetsUpdated(res.assets);
      setDeletingName(null);
      onNotify?.(`تم حذف ${name} من مجلد raw/`, 'info');
    } catch (e) {
      onNotify?.(`تعذر الحذف: ${e.message}`, 'error');
    }
  };

  const filtered = assets.filter((a) => {
    if (filter !== 'all' && a.type !== filter) return false;
    if (query.trim() && !a.name.toLowerCase().includes(query.trim().toLowerCase())) return false;
    return true;
  });

  const typeIcon = (type) => {
    if (type === 'video') return <Film className="w-4 h-4 text-sky-300" />;
    if (type === 'audio') return <Music className="w-4 h-4 text-amber-300" />;
    if (type === 'image') return <ImageIcon className="w-4 h-4 text-teal-300" />;
    return <File className="w-4 h-4 text-studio-muted" />;
  };

  return (
    <div className="space-y-5">
      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`rounded-2xl border-2 border-dashed p-6 transition flex flex-col sm:flex-row items-center justify-between gap-4 ${
          dragOver
            ? 'border-cyan-400 bg-cyan-500/10'
            : 'border-studio-border bg-studio-s1 hover:border-studio-border-strong'
        }`}
      >
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center text-cyan-300 shrink-0">
            <FolderOpen className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-studio-primary">مكتبة الخامات (raw/)</h3>
            <p className="text-xs text-studio-secondary mt-0.5">
              اسحب وأفلت ملفات الفيديو (MP4/MOV) أو الصوت (MP3/WAV) أو الصور (PNG/JPG/SVG) هنا، أو اختر من جهازك.
            </p>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-studio-accent hover:bg-studio-accent-hover text-studio-on-accent text-xs font-bold cursor-pointer shrink-0 transition">
          <Upload className="w-4 h-4" />
          <span>{uploading ? 'جاري الرفع...' : 'رفع ملفات جديدة'}</span>
          <input
            type="file"
            multiple
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
        </label>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-studio-s1 p-1 rounded-xl border border-studio-border">
          {TYPE_FILTERS.map((t) => (
            <button
              key={t.id}
              onClick={() => setFilter(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                filter === t.id
                  ? 'bg-studio-accent text-studio-on-accent'
                  : 'text-studio-secondary hover:text-studio-primary'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative flex-1 max-w-xs">
          <Search className="w-3.5 h-3.5 text-studio-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
          <input
            type="search"
            dir="auto"
            aria-label="بحث في الخامات"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="بحث في الخامات..."
            className="w-full rounded-xl bg-studio-recessed border border-studio-border ps-9 pe-3 py-2 text-xs text-studio-primary placeholder:text-studio-muted focus:border-studio-accent focus:outline-none"
          />
        </div>
      </div>

      {/* Assets Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-studio-border bg-studio-s1/60 p-12 text-center text-xs text-studio-muted">
          لا توجد خامات مطابقة للبحث. ارفع ملفاتك الأولى من الزر أعلاه.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((asset) => {
            const attached = activeProject?.selectedAssets?.includes(asset.name);
            return (
              <div
                key={asset.name}
                className="rounded-2xl studio-elev-2 border overflow-hidden flex flex-col"
              >
                {/* Preview Area */}
                <div className="h-40 bg-studio-recessed border-b border-studio-border flex items-center justify-center overflow-hidden relative">
                  {asset.type === 'video' && (
                    <video src={asset.url} controls className="w-full h-full object-contain bg-black" />
                  )}
                  {asset.type === 'image' && (
                    <img src={asset.url} alt={asset.name} className="w-full h-full object-contain" />
                  )}
                  {asset.type === 'audio' && (
                    <div className="w-full px-4 flex flex-col items-center gap-3">
                      <Music className="w-8 h-8 text-amber-300 opacity-90" />
                      <audio src={asset.url} controls className="w-full h-8" />
                    </div>
                  )}
                  {asset.type === 'other' && <File className="w-8 h-8 text-studio-muted" />}
                </div>

                {/* Metadata & Actions */}
                <div className="p-3.5 space-y-3 flex-1 flex flex-col justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {typeIcon(asset.type)}
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-studio-primary truncate" title={asset.name}>
                          {asset.name}
                        </div>
                        <div className="text-[11px] font-mono text-studio-muted">
                          {formatBytes(asset.size)}
                          {asset.width && asset.height ? ` · ${asset.width}×${asset.height}` : ''}
                        </div>
                      </div>
                    </div>
                    {asset.type === 'image' && (
                      <button
                        onClick={() => (editingAsset === asset.name ? setEditingAsset(null) : startEditMeta(asset))}
                        className="px-2 py-1 rounded-lg bg-studio-s3 border border-studio-border text-[10px] font-bold text-cyan-300 hover:bg-studio-s4 shrink-0 transition"
                      >
                        {asset.assetType || 'photo'}
                      </button>
                    )}
                  </div>

                  {asset.type === 'image' && editingAsset === asset.name ? (
                    <div className="space-y-2 p-2.5 rounded-xl bg-studio-recessed border border-studio-border text-xs">
                      <select
                        value={metaDraft.assetType}
                        onChange={(e) => setMetaDraft({ ...metaDraft, assetType: e.target.value })}
                        className="w-full rounded-lg bg-studio-s2 border border-studio-border px-2 py-1.5 text-xs text-studio-primary"
                      >
                        {ASSET_TYPES.map((t) => (
                          <option key={t.id} value={t.id}>{t.label}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={metaDraft.description}
                        onChange={(e) => setMetaDraft({ ...metaDraft, description: e.target.value })}
                        placeholder="وصف الأصل..."
                        className="w-full rounded-lg bg-studio-s2 border border-studio-border px-2 py-1.5 text-xs text-studio-primary"
                      />
                      <input
                        type="text"
                        value={metaDraft.tags}
                        onChange={(e) => setMetaDraft({ ...metaDraft, tags: e.target.value })}
                        placeholder="الوسوم (مفصولة بفاصلة)..."
                        className="w-full rounded-lg bg-studio-s2 border border-studio-border px-2 py-1.5 text-xs text-studio-primary"
                      />
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => saveMeta(asset.name)}
                          className="flex-1 py-1 rounded-lg bg-studio-accent hover:bg-studio-accent-hover text-studio-on-accent font-bold text-[11px] transition"
                        >
                          حفظ
                        </button>
                        <button
                          onClick={() => setEditingAsset(null)}
                          className="px-2.5 py-1 rounded-lg bg-studio-s3 text-studio-secondary text-[11px]"
                        >
                          إلغاء
                        </button>
                      </div>
                    </div>
                  ) : asset.type === 'image' && (asset.description || asset.tags?.length > 0) ? (
                    <div className="text-[11px] text-studio-secondary space-y-1">
                      {asset.description && <div className="truncate" title={asset.description}>{asset.description}</div>}
                      {asset.tags?.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {asset.tags.slice(0, 4).map((t) => (
                            <span key={t} className="px-1.5 py-0.5 rounded bg-studio-s3 text-[10px] text-studio-secondary">
                              #{t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : null}

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-studio-border-subtle">
                    {activeProject && onToggleProjectAsset ? (
                      <button
                        onClick={() => onToggleProjectAsset(asset.name)}
                        className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl text-xs font-bold transition ${
                          attached
                            ? 'bg-cyan-500/15 text-cyan-200 border border-cyan-400/45'
                            : 'bg-studio-s3 hover:bg-studio-s4 text-studio-secondary border border-studio-border'
                        }`}
                      >
                        {attached ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                        <span>{attached ? 'مرتبط بالمشروع' : 'إضافة للمشروع'}</span>
                      </button>
                    ) : (
                      <span className="text-[11px] text-studio-muted">متاح للمشاريع</span>
                    )}

                    {deletingName === asset.name ? (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleDelete(asset.name)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold transition"
                        >
                          تأكيد
                        </button>
                        <button
                          onClick={() => setDeletingName(null)}
                          className="px-2 py-1.5 rounded-lg bg-studio-s3 text-studio-secondary text-[11px]"
                        >
                          إلغاء
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setDeletingName(asset.name)}
                        title="حذف الملف نهائياً"
                        aria-label="حذف الملف نهائياً"
                        className="p-1.5 rounded-lg text-studio-muted hover:text-rose-300 hover:bg-studio-s3 transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
