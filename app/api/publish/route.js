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
      const html = `<div style="font-family:Arial;border:4px solid #111;padding:20px;max-width:520px">
        <h2>🎅 Hi ${esc(s.name)}, you're a Secret Santa!</h2>
        <p>You are gifting <b>${esc(g.name)}</b>. Budget: <b>₹${esc(budget)}</b>. Their wishes:</p>
        <ol>${g.wishes.map(w => `<li>${esc(w)}</li>`).join('')}</ol>
        <p>Pick any one &amp; keep it a secret! 🤫</p></div>`;
      const r = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json' },
        body: JSON.stringify({
          sender: { name: process.env.BREVO_SENDER_NAME, email: process.env.BREVO_SENDER_EMAIL },
          to: [{ email: s.email, name: s.name }], subject: '🎁 Your Secret Santa assignment', htmlContent: html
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
