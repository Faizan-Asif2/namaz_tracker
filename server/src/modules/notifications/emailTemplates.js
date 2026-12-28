function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function wrapLayout({ title, bodyHtml, footerHtml = '' }) {
  return `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:24px;background:#061f1a;color:#ecfdf5;font-family:system-ui,-apple-system,Segoe UI,sans-serif;">
  <div style="max-width:540px;margin:0 auto;background:#0b2d26;border:1px solid #1d4e42;border-radius:16px;padding:28px;">
    <p dir="rtl" lang="ar" style="margin:0 0 12px;text-align:center;color:#fcd34d;font-size:24px;font-weight:600;">
      تَطْمَئِنُّ الْقُلُوبُ
    </p>
    <h1 style="margin:0 0 16px;font-size:20px;color:#fef3c7;">${escapeHtml(title)}</h1>
    <div style="font-size:15px;line-height:1.6;color:#d1fae5;">
      ${bodyHtml}
    </div>
    ${footerHtml ? `<hr style="border:none;border-top:1px solid #1d4e42;margin:24px 0 16px;" /><div style="font-size:12px;color:#99f6e4;opacity:0.85;">${footerHtml}</div>` : ''}
  </div>
</body>
</html>`;
}

export function buildVerificationEmailTemplate({ name, verifyUrl }) {
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(verifyUrl);
  return {
    subject: 'Verify your email — تَطْمَئِنُّ الْقُلُوبُ',
    text: `Assalamu Alaikum ${name},\n\nPlease confirm your email address by opening this link (expires in 24 hours):\n${verifyUrl}\n`,
    html: wrapLayout({
      title: 'Verify your email',
      bodyHtml: `
        <p>Assalamu Alaikum ${safeName},</p>
        <p>Thank you for joining. Please verify your email address to activate your account.</p>
        <p style="margin:24px 0;">
          <a href="${safeUrl}" style="background:#f59e0b;color:#06231d;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:600;display:inline-block;">
            Verify Email
          </a>
        </p>
        <p style="font-size:13px;color:#a7f3d0;">This link expires in 24 hours.</p>
      `,
    }),
  };
}

export function buildPasswordResetEmailTemplate({ name, resetUrl }) {
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(resetUrl);
  return {
    subject: 'Reset your password — تَطْمَئِنُّ الْقُلُوبُ',
    text: `Assalamu Alaikum ${name},\n\nUse this link to set a new password (expires in 1 hour):\n${resetUrl}\nIf you did not request this, you can safely ignore this message.\n`,
    html: wrapLayout({
      title: 'Reset your password',
      bodyHtml: `
        <p>Assalamu Alaikum ${safeName},</p>
        <p>We received a request to reset your password. Click below to choose a new one.</p>
        <p style="margin:24px 0;">
          <a href="${safeUrl}" style="background:#f59e0b;color:#06231d;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:600;display:inline-block;">
            Reset Password
          </a>
        </p>
        <p style="font-size:13px;color:#a7f3d0;">This link expires in 1 hour. If you did not ask for this, ignore this email.</p>
      `,
    }),
  };
}

export function buildPrayerStartTemplate({ name, prayerName, startLocal, endLocal, confirmUrl, unsubscribeUrl }) {
  const safeName = escapeHtml(name);
  const safePrayer = escapeHtml(prayerName);
  const footer = unsubscribeUrl
    ? `Prefer fewer emails? <a href="${escapeHtml(unsubscribeUrl)}" style="color:#fcd34d;">Unsubscribe from reminders</a>.`
    : '';
  return {
    subject: `${prayerName} time has begun (${startLocal})`,
    text: `Assalamu Alaikum ${name},\n\n${prayerName} time has started at ${startLocal} and continues until ${endLocal}.\n\nI have prayed: ${confirmUrl}\n${unsubscribeUrl ? `\nUnsubscribe: ${unsubscribeUrl}` : ''}`,
    html: wrapLayout({
      title: `${prayerName} time has begun`,
      bodyHtml: `
        <p>Assalamu Alaikum ${safeName},</p>
        <p><strong>${safePrayer}</strong> began at <strong>${escapeHtml(startLocal)}</strong> and ends at <strong>${escapeHtml(endLocal)}</strong>.</p>
        <p style="margin:24px 0;">
          <a href="${escapeHtml(confirmUrl)}" style="background:#10b981;color:#042f2e;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:600;display:inline-block;">
            I have prayed
          </a>
        </p>
      `,
      footerHtml: footer,
    }),
  };
}

export function buildEndingSoonTemplate({
  name,
  prayerName,
  minutesLeft,
  endLocal,
  confirmUrl,
  unsubscribeUrl,
  isIslamicMidnight = false,
}) {
  const safeName = escapeHtml(name);
  const safePrayer = escapeHtml(prayerName);
  const footer = unsubscribeUrl
    ? `Prefer fewer emails? <a href="${escapeHtml(unsubscribeUrl)}" style="color:#fcd34d;">Unsubscribe from reminders</a>.`
    : '';
  const subject = isIslamicMidnight
    ? `Gentle reminder: ${prayerName} preferred time ends in ~${minutesLeft} minutes (before Islamic midnight)`
    : `Gentle reminder: ${prayerName} ends in ~${minutesLeft} minutes`;
  const textBody = isIslamicMidnight
    ? `A gentle reminder that the preferred time for ${prayerName} ends before Islamic midnight around ${endLocal} (~${minutesLeft} minutes left). Islamic midnight is halfway between Maghrib and Fajr (Sahih Muslim 612).`
    : `A gentle reminder that ${prayerName} ends around ${endLocal} (about ${minutesLeft} minutes left).`;
  const htmlBody = isIslamicMidnight
    ? `<p>A peaceful reminder that the preferred time for <strong>${safePrayer}</strong> ends <strong>before Islamic midnight</strong> around <strong>${escapeHtml(endLocal)}</strong> (~${escapeHtml(minutesLeft)} minutes remaining).</p><p style="font-size:13px;color:#a7f3d0;">Islamic midnight is halfway between Maghrib and Fajr (<em>Sahih Muslim 612</em>). You can change this reminder to Fajr anytime in Settings.</p>`
    : `<p>A peaceful reminder that <strong>${safePrayer}</strong> ends around <strong>${escapeHtml(endLocal)}</strong> (~${escapeHtml(minutesLeft)} minutes remaining).</p>`;

  return {
    subject,
    text: `Assalamu Alaikum ${name},\n\n${textBody}\n\nIf you have already prayed, mark it here: ${confirmUrl}\n${unsubscribeUrl ? `\nUnsubscribe: ${unsubscribeUrl}` : ''}`,
    html: wrapLayout({
      title: isIslamicMidnight
        ? `${prayerName}: before Islamic midnight`
        : `${prayerName} is ending soon`,
      bodyHtml: `
        <p>Assalamu Alaikum ${safeName},</p>
        ${htmlBody}
        <p style="margin:24px 0;">
          <a href="${escapeHtml(confirmUrl)}" style="background:#f59e0b;color:#06231d;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:600;display:inline-block;">
            I have prayed
          </a>
        </p>
        <p style="font-size:13px;color:#a7f3d0;">Clicking opens a confirmation page so email scanners never mark prayers automatically.</p>
      `,
      footerHtml: footer,
    }),
  };
}
