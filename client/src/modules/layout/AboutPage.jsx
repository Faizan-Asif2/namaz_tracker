import { HeartHandshake, ShieldCheck, Compass } from 'lucide-react';
import KaabaLogo from './KaabaLogo.jsx';
import { useLanguage } from '../i18n/LanguageContext.jsx';

export default function AboutPage() {
  const { t } = useLanguage();

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center gap-4">
        <KaabaLogo size={48} />
        <div>
          <h1 className="font-display text-3xl font-bold">{t.about.title}</h1>
          <p className="text-sm nt-secondary">{t.about.subtitle}</p>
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
            <h2>Calculated, never hard coded</h2>
          </div>
          <p className="text-sm nt-secondary leading-relaxed">
            Every prayer start/end window and Qibla bearing is computed live from your coordinates,
            IANA time zone, calculation method, and Asr school using the open-source <code>adhan</code> library.
            For Pakistan, Karachi method and Hanafi Asr are selected by default and remain editable anytime.
          </p>
        </article>

        <article className="nt-card p-6 space-y-2">
          <div className="flex items-center gap-2 nt-gold font-semibold">
            <ShieldCheck className="h-5 w-5" />
            <h2>Privacy first</h2>
          </div>
          <p className="text-sm nt-secondary leading-relaxed">
            Your prayer logs, excused periods, reasons, and weekly insights are strictly private to your
            account. Passwords are hashed with bcrypt, sessions use HttpOnly cookies, and you can export or
            permanently delete all of your data from Settings whenever you wish.
          </p>
        </article>
      </div>
    </div>
  );
}
