import { HeartHandshake, ShieldCheck, Compass } from 'lucide-react';
import KaabaLogo from './KaabaLogo.jsx';
import { useLanguage } from '../i18n/LanguageContext.jsx';

export default function AboutPage() {
  const { t } = useLanguage();

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-col items-center text-center sm:flex-row sm:items-center sm:text-start gap-4">
        <KaabaLogo size={52} />
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold leading-snug">{t.about.title}</h1>
          <p className="mt-1 text-sm nt-secondary">{t.about.subtitle}</p>
        </div>
      </div>

      <div className="grid gap-4">
        <article className="nt-card p-6 space-y-2">
          <div className="flex items-center gap-2 nt-gold font-semibold">
            <HeartHandshake className="h-5 w-5" />
            <h2>Gentle, non-judgmental tracking</h2>
          </div>
          <p className="text-sm nt-secondary leading-relaxed">
            This app is designed to support steady prayer habits with kindness — never guilt or shame.
            A broken streak invites you to restart with the very next prayer. Private excused mode pauses
            streaks peacefully, and earned streak freezes protect momentum after every 30 complete days.
          </p>
        </article>

        <article className="nt-card p-6 space-y-2">
          <div className="flex items-center gap-2 nt-gold font-semibold">
            <Compass className="h-5 w-5" />
            <h2>Accurate for your city</h2>
          </div>
          <p className="text-sm nt-secondary leading-relaxed">
            Every prayer time and Qibla direction is calculated fresh from your city, local time, and chosen
            mosque timetable — never guessed or copied from another city. For Pakistan, Karachi timetable
            and Hanafi Asr are picked automatically, and you can change them anytime in Settings.
          </p>
        </article>

        <article className="nt-card p-6 space-y-2">
          <div className="flex items-center gap-2 nt-gold font-semibold">
            <ShieldCheck className="h-5 w-5" />
            <h2>Completely private</h2>
          </div>
          <p className="text-sm nt-secondary leading-relaxed">
            Your prayer history, paused days, reasons, and weekly tips belong strictly to you — nobody else
            can see them. You can download a copy of your data or permanently delete your account from
            Settings at any time.
          </p>
        </article>
      </div>
    </div>
  );
}
