import { Link } from 'react-router-dom';
import { Layers, CheckCircle2 } from 'lucide-react';

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen flex bg-canvas">
      {/* Left editorial panel */}
      <div className="hidden lg:flex lg:w-[46%] bg-slate-900 text-white p-12 flex-col justify-between relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 20%, #14b8a6 0%, transparent 45%), radial-gradient(circle at 85% 75%, #0ea5e9 0%, transparent 40%)',
          }}
        />
        <div className="relative flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-brand-600 flex items-center justify-center shadow-lg">
            <Layers className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-bold tracking-tight">ContentFlow</span>
        </div>

        <div className="relative max-w-md space-y-6">
          <h2 className="text-3xl font-bold tracking-tight leading-tight">
            Structured editorial publishing for modern teams.
          </h2>
          <p className="text-slate-300 text-sm leading-relaxed">
            Plan, write, organize, and publish articles with role-based permissions, a built-in media library, and clean SEO controls.
          </p>
          <ul className="space-y-3 pt-2 text-sm text-slate-200">
            {[
              'JWT authentication with role-based access control',
              'Rich text editing with tables, images, and code blocks',
              'Draft, scheduled, and published editorial workflows',
              'Real-time publishing statistics and SEO health tracking',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-brand-400 shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-slate-400">
          ContentFlow CMS · Built with Django REST Framework &amp; React
        </p>
      </div>

      {/* Right form panel */}
      <div className="flex-1 flex flex-col justify-center items-center px-6 py-12">
        <div className="w-full max-w-md">
          <Link to="/" className="lg:hidden inline-flex items-center gap-2.5 mb-8">
            <div className="w-9 h-9 rounded-xl bg-brand-700 text-white flex items-center justify-center">
              <Layers className="w-5 h-5" />
            </div>
            <span className="text-lg font-bold text-slate-900">ContentFlow</span>
          </Link>

          <div className="mb-7">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
            {subtitle && <p className="text-sm text-slate-500 mt-1.5">{subtitle}</p>}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-soft p-7">{children}</div>

          {footer && <div className="mt-6 text-center text-sm text-slate-600">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
