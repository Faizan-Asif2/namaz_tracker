import { useMemo, useState } from 'react';
import {
  PRAYER_ORDER,
  STATUS_META,
  WEEKDAY_LABELS,
  buildHeatmapWeeks,
} from './heatmapUtils.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';

// Dull emerald/slate -> rich bright emerald strictly for on-time completions.
const LEVEL_CLASSES = {
  0: 'bg-emerald-950/80 border-emerald-800/70',
  1: 'bg-emerald-800/75 border-emerald-700/70',
  2: 'bg-emerald-600/80 border-emerald-500/70',
  3: 'bg-emerald-500/90 border-emerald-400/70',
  4: 'bg-emerald-400 border-emerald-200/80',
};
const BEFORE_JOIN_CLASS = 'bg-emerald-950/30 border-emerald-900/45 opacity-55';

export default function YearlyHeatmap({ days = [], isPreview = false, startedAt = null }) {
  const { t } = useLanguage();
  const [selectedDate, setSelectedDate] = useState(null);

  const { weeks, monthLabels } = useMemo(() => buildHeatmapWeeks(days), [days]);

  const selectedDay = useMemo(
    () => days.find((day) => day.date === selectedDate) || null,
    [days, selectedDate]
  );

  function handleSelectDay(date) {
    setSelectedDate((current) => (current === date ? null : date));
  }

  return (
    <section
      aria-labelledby="yearly-heatmap-heading"
      className="w-full max-w-4xl rounded-2xl border border-emerald-700/60 bg-emerald-950/75 p-5 text-left shadow-xl sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="yearly-heatmap-heading"
            className="text-sm font-medium uppercase tracking-wider text-amber-300/90"
          >
            {t.history.heatmapTitle || 'Yearly Prayer Heatmap'}
          </h2>
          <p className="mt-0.5 text-xs text-emerald-100/70">
            {t.history.heatmapSub || 'Select any day square to see all 5 prayers below. Colors reflect on-time prayers only.'}
          </p>
        </div>

        {isPreview ? (
          <span className="rounded-full border border-amber-300/40 bg-amber-400/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-200">
            Sample preview — log in for your real history
          </span>
        ) : (
          startedAt && (
            <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200">
              {t.history.trackingSince || 'Tracking since'} {startedAt}
            </span>
          )
        )}
      </div>

      {/* Horizontal scroll keeps squares readable and tappable on small screens. */}
      <div className="mt-4 overflow-x-auto pb-2">
        <div className="inline-block min-w-max">
          {/* Month labels aligned to the starting week column */}
          <div className="mb-1 flex pl-8 text-[10px] text-emerald-100/65">
            {weeks.map((_, weekIndex) => {
              const month = monthLabels.find((item) => item.weekIndex === weekIndex);
              return (
                <div key={weekIndex} className="w-[14px] shrink-0 overflow-visible whitespace-nowrap">
                  {month ? month.label : ''}
                </div>
              );
            })}
          </div>

          <div className="flex items-start gap-1">
            {/* Weekday labels */}
            <div className="grid grid-rows-7 gap-[3px] pr-1 text-[10px] text-emerald-100/60">
              {Array.from({ length: 7 }).map((_, row) => {
                const label = WEEKDAY_LABELS.find((item) => item.row === row);
                return (
                  <div key={row} className="flex h-[11px] w-7 items-center justify-end leading-none">
                    {label ? label.text : ''}
                  </div>
                );
              })}
            </div>

            {/* ~52 weekly columns */}
            <div className="flex gap-[3px]" role="grid" aria-label="Yearly prayer activity">
              {weeks.map((week, weekIndex) => (
                <div key={weekIndex} className="grid grid-rows-7 gap-[3px]" role="row">
                  {week.map((day, rowIndex) => {
                    if (!day) {
                      return <div key={`empty-${weekIndex}-${rowIndex}`} className="h-[11px] w-[11px]" />;
                    }

                    const isSelected = selectedDate === day.date;
                    const isBeforeJoin =
                      PRAYER_ORDER.every((p) => day.prayers?.[p.key] === 'before_join');
                    const labelText = isBeforeJoin
                      ? `${day.date}: Before joining`
                      : `${day.date}: ${day.onTime}/5 on time`;

                    return (
                      <button
                        key={day.date}
                        type="button"
                        aria-label={labelText}
                        aria-pressed={isSelected}
                        title={labelText}
                        onClick={() => handleSelectDay(day.date)}
                        className={`h-[11px] w-[11px] rounded-[2px] border transition focus:outline-none focus:ring-2 focus:ring-amber-300 ${
                          isBeforeJoin
                            ? BEFORE_JOIN_CLASS
                            : LEVEL_CLASSES[day.level] || LEVEL_CLASSES[0]
                        } ${isSelected ? 'ring-2 ring-amber-300 ring-offset-1 ring-offset-emerald-950' : ''}`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Clear legend (on-time count scale) */}
      <div className="mt-3 flex flex-wrap items-center justify-end gap-2 text-[11px] text-emerald-100/70">
        <span>0 on time</span>
        {[0, 1, 2, 3, 4].map((level) => (
          <span
            key={level}
            aria-hidden="true"
            className={`inline-block h-[11px] w-[11px] rounded-[2px] border ${LEVEL_CLASSES[level]}`}
          />
        ))}
        <span>5/5 on time</span>
      </div>

      {/* Inline details panel expanded BELOW the heatmap (never a modal or drawer). */}
      {selectedDay && (
        <div
          aria-live="polite"
          className="mt-4 rounded-xl border border-amber-300/40 bg-emerald-900/40 p-4"
        >
          {PRAYER_ORDER.every((p) => selectedDay.prayers?.[p.key] === 'before_join') ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <h3 className="font-semibold text-amber-200">{selectedDay.date}</h3>
              <p className="text-xs text-emerald-100/75">
                {startedAt
                  ? `${t.history.trackingSince || 'Tracking since'} ${startedAt}`
                  : 'Before joining'}
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-base font-semibold text-amber-200">{selectedDay.date}</h3>
                <p className="text-xs text-emerald-100/80">
                  <strong className="text-emerald-300">{selectedDay.onTime}/5 on time</strong>
                  {selectedDay.late > 0 && ` · ${selectedDay.late} late`}
                  {selectedDay.qada > 0 && ` · ${selectedDay.qada} qada`}
                  {selectedDay.excused > 0 && ` · ${selectedDay.excused} excused`}
                  {selectedDay.missed > 0 && ` · ${selectedDay.missed} missed`}
                  {selectedDay.notDue > 0 && ` · ${selectedDay.notDue} not yet due`}
                </p>
              </div>

              <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
                {PRAYER_ORDER.map((prayer) => {
                  const rawStatus = selectedDay.prayers?.[prayer.key] || 'missed';
                  const meta = STATUS_META[rawStatus] || STATUS_META.missed;
                  return (
                    <li
                      key={prayer.key}
                      className="flex items-center justify-between rounded-lg border border-emerald-800/80 bg-emerald-950/70 px-3 py-2 text-xs sm:flex-col sm:items-start sm:gap-1"
                    >
                      <span className="font-semibold text-emerald-50">{prayer.label}</span>
                      <span className={`rounded-full border px-2 py-0.5 font-medium ${meta.badgeClass}`}>
                        <span aria-hidden="true" className="mr-1">
                          {meta.symbol}
                        </span>
                        {t.statuses?.[rawStatus] || meta.label}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      )}
    </section>
  );
}
