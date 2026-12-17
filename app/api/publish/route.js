import { NextResponse } from 'next/server';
import { adminAuth, adminDb } from '@/lib/admin';

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function POST(req) {
  try {
    const token = (req.headers.get('authorization') || '').replace('Bearer ', '');
    const u = await adminAuth.verifyIdToken(token);
    if (u.email !== process.env.HR_EMAIL) return NextResponse.json({ error: 'Not HR' }, { status: 403 });

    const drawRef = adminDb.doc('config/draw');
    const draw = (await drawRef.get()).data();
    if (!draw?.pairs?.length) return NextResponse.json({ error: 'No draw found' }, { status: 400 });
    if (draw.published) return NextResponse.json({ error: 'Already published' }, { status: 400 });

    const budget = (await adminDb.doc('config/settings').get()).data()?.budget;
    const snap = await adminDb.collection('participants').get();
    const P = Object.fromEntries(snap.docs.map(d => [d.id, d.data()]));

    let sent = 0, failed = 0;
    for (const { santa, giftee } of draw.pairs) {
      const s = P[santa], g = P[giftee]; if (!s || !g) { failed++; continue; }
      const html = buildEmail(s.name, g.wishes, budget);
      const r = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json' },
        body: JSON.stringify({
          sender: { name: process.env.BREVO_SENDER_NAME, email: process.env.BREVO_SENDER_EMAIL },
          to: [{ email: s.email, name: s.name }], subject: '🤫 Shhh… your Secret Santa mission is inside!', htmlContent: html
        }),
      });
      if (r.ok) sent++;
      else {
        failed++;
        console.error('Brevo error:', r.status, await r.text());
      }
    }
    if (failed === 0) await drawRef.update({ published: true });
    return NextResponse.json({ sent, failed });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Unauthorized or failed' }, { status: 401 });
  }
}

function buildEmail(name, wishes, budget) {
  const colors = ['#ff5fa2', '#ffd93b', '#2ee6c5'];
  const wishRows = wishes.map((w, i) => `
    <tr><td style="padding:6px 0">
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#fff;border:3px solid #111;border-right-width:6px;border-bottom-width:6px">
        <tr>
          <td width="48" align="center" style="background:${colors[i % 3]};border-right:3px solid #111;font:900 22px Arial Black,Arial,sans-serif;color:#111">${i + 1}</td>
          <td style="padding:12px 14px;font:700 16px Arial,sans-serif;color:#111">${esc(w)}</td>
        </tr>
      </table>
    </td></tr>`).join('');

  return `<!doctype html><html><body style="margin:0;padding:0;background:#fff7e6">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#fff7e6"><tr><td align="center" style="padding:24px 12px">
   <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;background:#fff;border:4px solid #111;border-right-width:10px;border-bottom-width:10px">

    <tr><td align="center" style="background:#ff5fa2;border-bottom:4px solid #111;padding:28px 16px">
      <div style="font-size:48px;line-height:1">🎅🎁🤫</div>
      <div style="font:900 30px Arial Black,Arial,sans-serif;color:#111;text-transform:uppercase;margin-top:10px">Psst… it's Secret Santa time!</div>
    </td></tr>

    <tr><td style="height:14px;background:repeating-linear-gradient(135deg,#4d7cff 0 10px,#ffd93b 10px 20px);border-bottom:4px solid #111"></td></tr>

    <tr><td style="padding:26px 24px 8px;font:16px Arial,sans-serif;color:#111;line-height:1.5">
      <p style="margin:0 0 12px;font-size:20px"><b>Hey ${esc(name)}! 👋</b></p>
      <p style="margin:0">The chits have been tossed, the names are shuffled, and fate has chosen. 🎲<br>
      Someone in your office is about to receive a gift <b>from you</b>…</p>
    </td></tr>

    <tr><td align="center" style="padding:18px 24px">
      <table cellpadding="0" cellspacing="0" style="background:#ffd93b;border:4px solid #111;border-right-width:8px;border-bottom-width:8px">
        <tr><td align="center" style="padding:18px 22px">
          <div style="font:900 44px Arial Black,Arial,sans-serif;color:#111;letter-spacing:6px">? ? ? ? ?</div>
          <div style="font:700 14px Arial,sans-serif;color:#111;text-transform:uppercase;margin-top:6px">Your mystery person 🕵️</div>
        </td></tr>
      </table>
      <p style="font:italic 14px Arial,sans-serif;color:#444;margin:12px 0 0">Who are they? You'll find out on the big gifting day. 🎄<br>Until then… keep your poker face on!</p>
    </td></tr>

    <tr><td style="padding:8px 24px">
      <div style="font:900 18px Arial Black,Arial,sans-serif;text-transform:uppercase;color:#111;margin-bottom:6px">✨ Their 3 secret wishes</div>
      <table width="100%" cellpadding="0" cellspacing="0">${wishRows}</table>
    </td></tr>

    <tr><td align="center" style="padding:18px 24px 6px">
      <table cellpadding="0" cellspacing="0" style="background:#2ee6c5;border:3px solid #111;border-right-width:6px;border-bottom-width:6px">
        <tr><td style="padding:10px 20px;font:900 18px Arial Black,Arial,sans-serif;color:#111">💰 MAX BUDGET: ₹${esc(budget)}</td></tr>
      </table>
    </td></tr>

    <tr><td style="padding:18px 24px 26px;font:15px Arial,sans-serif;color:#111;line-height:1.6">
      <b>The rules of the game:</b><br>
      🎁 Pick <b>any one</b> wish (or get creative within the budget!)<br>
      🤐 Tell <b>nobody</b> who you got, not even your best friend<br>
      🎄 Wrap it well and bring it on gifting day
    </td></tr>

    <tr><td align="center" style="background:#111;color:#fff;padding:16px;font:700 13px Arial,sans-serif">
      Happy gifting & Merry Christmas! 🎄 <span style="color:#ffd93b">— Your Office Secret Santa Team</span>
    </td></tr>
   </table>
  </td></tr></table></body></html>`;
}