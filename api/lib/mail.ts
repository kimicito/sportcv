// Отправка email-уведомлений. Настраивается через SMTP_URL в .env, например:
// SMTP_URL=smtps://ask@sportcv.ru:password@smtp.timeweb.ru:465
// Без SMTP_URL письма не отправляются — пишутся в лог контейнера.

export async function sendMail(to: string, subject: string, text: string) {
  const url = process.env.SMTP_URL;
  if (!url) {
    console.log(`[mail:disabled] to=${to} subject=${subject}\n${text}`);
    return false;
  }
  try {
    const nodemailer = await import("nodemailer");
    const transport = nodemailer.createTransport(url);
    // MAIL FROM берём из логина SMTP_URL — он гарантированно существует у провайдера.
    // SMTP_FROM используем только как красивое имя; угловые скобки в .env ломают адрес.
    const login = decodeURIComponent(new URL(url).username);
    const fromName = (process.env.SMTP_FROM || "Sportcv.ru").replace(/<[^>]*>/g, "").trim();
    await transport.sendMail({
      from: `${fromName} <${login}>`,
      to,
      subject,
      text,
    });
    return true;
  } catch (e) {
    console.error("[mail:error]", e);
    return false;
  }
}
