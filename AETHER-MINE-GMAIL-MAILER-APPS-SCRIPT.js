/**
 * AETHER MINE free email relay for Cloudflare Worker.
 * Deploy as a Google Apps Script Web App (Execute as: Me; Access: Anyone).
 * Store the same long random secret in Project Settings > Script Properties:
 *   AETHER_MAIL_SECRET = (your private random secret)
 * Never put that secret in GitHub or website JavaScript.
 */
function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const expected = PropertiesService.getScriptProperties().getProperty('AETHER_MAIL_SECRET') || '';
    if (!expected || !safeEqual_(String(body.secret || ''), expected)) {
      return output_({ok:false, code:'MAILER_UNAUTHORIZED', error:'Unauthorized request.'});
    }
    const to = String(body.to || '').trim();
    const subject = String(body.subject || '').trim().slice(0,180);
    const html = String(body.html || '');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to) || !subject || !html || html.length > 30000) {
      return output_({ok:false, code:'MAILER_INVALID_REQUEST', error:'Invalid email request.'});
    }
    if (MailApp.getRemainingDailyQuota() < 1) {
      return output_({ok:false, code:'MAILER_DAILY_QUOTA', error:'Daily Gmail sending quota has been reached.'});
    }
    MailApp.sendEmail({
      to: to,
      subject: subject,
      body: html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(),
      htmlBody: html,
      name: 'AETHER MINE'
    });
    return output_({ok:true, sent:true, remainingQuota:MailApp.getRemainingDailyQuota()});
  } catch (err) {
    return output_({ok:false, code:'MAILER_SEND_FAILED', error:String(err && err.message || err).slice(0,180)});
  }
}
function safeEqual_(a,b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i=0;i<a.length;i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function output_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}
