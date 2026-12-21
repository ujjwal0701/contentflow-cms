import { Calendar, Clock, User as UserIcon } from 'lucide-react';
import { formatDate } from '../utils/format';
import { Modal, StatusBadge } from './ui';

export default function ArticlePreviewModal({ open, onClose, article }) {
  if (!article) return null;

  const imageUrl = article.featured_image_detail?.file_url || article.featured_image_url || '';
  const imageAlt = article.seo?.featured_image_alt || article.featured_image_detail?.alt_text || article.title;

  return (
    <Modal open={open} onClose={onClose} title="Article Preview" subtitle="How your content will appear to readers" size="xl">
      <article className="max-w-3xl mx-auto pb-4">
        <div className="flex flex-wrap items-center gap-2.5 mb-3">
          <StatusBadge status={article.status} />
          {article.category?.name && (
            <span
              className="px-2.5 py-0.5 rounded-full text-xs font-medium text-white"
              style={{ backgroundColor: article.category.accent_color || '#0f766e' }}
            >
              {article.category.name}
            </span>
          )}
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 leading-tight">
          {article.title || 'Untitled Article'}
        </h1>

        {article.excerpt && (
          <p className="text-base text-slate-600 mt-3 leading-relaxed">{article.excerpt}</p>
        )}

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-5 pb-5 border-b border-slate-200">
          {article.author?.full_name && (
            <span className="inline-flex items-center gap-1.5">
              <UserIcon className="w-3.5 h-3.5" />
              {article.author.full_name}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5" />
            {formatDate(article.published_at || article.updated_at || new Date().toISOString())}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            {article.reading_time_minutes || 1} min read
          </span>
        </div>

        {imageUrl && (
          <div className="my-6 rounded-2xl overflow-hidden border border-slate-200">
            <img src={imageUrl} alt={imageAlt} className="w-full max-h-[380px] object-cover" />
          </div>
        )}

        <div
          className="prose prose-slate max-w-none mt-6 prose-headings:tracking-tight prose-a:text-brand-700 prose-pre:bg-slate-900 prose-pre:text-slate-100 prose-blockquote:border-brand-600"
          dangerouslySetInnerHTML={{
            __html: article.content || '<p class="text-slate-400 italic">No body content yet.</p>',
          }}
        />

        {article.tags && article.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-8 pt-5 border-t border-slate-200">
            {article.tags.map((tag) => (
              <span
                key={tag.id || tag.name}
                className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-xs font-medium"
              >
                #{tag.name}
              </span>
            ))}
          </div>
        )}
      </article>
    </Modal>
  );
}
