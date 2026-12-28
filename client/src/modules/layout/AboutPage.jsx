import { HeartHandshake, ShieldCheck, Compass } from 'lucide-react';
import KaabaLogo from './KaabaLogo.jsx';
import { useLanguage } from '../i18n/LanguageContext.jsx';

export default function AboutPage() {
  const { t } = useLanguage();

  const pillars = [
    { icon: HeartHandshake, title: t.about.gentleTitle, text: t.about.gentleText },
    { icon: Compass, title: t.about.accurateTitle, text: t.about.accurateText },
    { icon: ShieldCheck, title: t.about.privateTitle, text: t.about.privateText },
  ];

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-col items-center text-center sm:flex-row sm:items-center sm:text-start gap-4">
        <KaabaLogo size={52} />
        <div>
          <h1 dir="rtl" lang="ar" className="font-arabic text-3xl sm:text-4xl font-bold nt-gold leading-snug">
            {t.about.title}
          </h1>
          <p className="mt-1 text-sm nt-secondary">{t.about.subtitle}</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {pillars.map(({ icon: Icon, title, text }) => (
          <article key={title} className="nt-card p-5 space-y-2.5 text-center sm:text-start">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/15 nt-gold">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="font-semibold text-base">{title}</h2>
            <p className="text-sm nt-secondary leading-relaxed">{text}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
