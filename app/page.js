'use client';
import { useEffect, useState } from 'react';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export default function Home() {
  const [budget, setBudget] = useState(null);
  const [f, setF] = useState({ name: '', email: '', w: ['', '', ''] });
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { getDoc(doc(db, 'config', 'settings')).then(s => setBudget(s.data()?.budget ?? null)).catch(() => {}); }, []);
  const setW = (i, v) => setF(p => ({ ...p, w: p.w.map((x, j) => (j === i ? v : x)) }));

  async function submit(e) {
    e.preventDefault(); setBusy(true); setMsg('');
    const email = f.email.trim().toLowerCase();
    try {
      await setDoc(doc(db, 'participants', email), {
        name: f.name.trim(), email, wishes: f.w.map(x => x.trim()), createdAt: serverTimestamp(),
      });
      setMsg('🎉 Wishes submitted! Watch your inbox or (in spam) once HR publishes the draw.');
      setF({ name: '', email: '', w: ['', '', ''] });
    } catch (err) {
      setMsg(err.code === 'permission-denied' ? '⚠️ This email has already submitted its wishes.' : '⚠️ Something went wrong. Try again.');
    }
    setBusy(false);
  }
  return (<>
    <h1>Secret Santa!</h1>
    <div className="card y"><span className="tag">Budget</span>
      <div className="stat">{budget ? `₹${budget}` : '…'}</div>
      <p>Make 3 wishes, each within the budget. Your Santa picks one!</p></div>
    <form className="card" onSubmit={submit}>
      <h2>Make your wishes ✨</h2>
      <label>Your name</label><input required value={f.name} onChange={e => setF({ ...f, name: e.target.value })} />
      <label>Email ID (correct one)</label><input required type="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
      {f.w.map((w, i) => (<div key={i}><label>Wish #{i + 1}</label>
        <input required maxLength={120} value={w} onChange={e => setW(i, e.target.value)} /></div>))}
      <button disabled={busy}>{busy ? 'Sending…' : 'Submit wishes 🎁'}</button>
      {msg && <div className="msg">{msg}</div>}
    </form></>);
}
