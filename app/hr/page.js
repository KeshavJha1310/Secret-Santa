'use client';
import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { collection, onSnapshot, doc, setDoc, deleteDoc, getDoc } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';

// Random single-cycle shuffle: everyone gives & receives exactly once, nobody gets themselves.
function toss(emails) {

  const has = e => emails.includes(e);
  const useFixed = has('keshavjhainft-@atharvacoe.ac.in') && has('rashmimunda73@gmail.com');

  const items = useFixed
    ? [['keshavjhainft-@atharvacoe.ac.in', 'rashmimunda73@gmail.com'], ...emails.filter(e => e !== 'keshavjhainft-@atharvacoe.ac.in' && e !== 'rashmimunda73@gmail.com').map(e => [e])]
    : emails.map(e => [e]);

  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }

  const a = items.flat(); // block stays together: santa immediately before giftee
  return a.map((santa, i) => ({ santa, giftee: a[(i + 1) % a.length] }));
}

export default function HR() {
  const [user, setUser] = useState(undefined);
  const [cred, setCred] = useState({ e: '', p: '' });
  const [people, setPeople] = useState([]);
  const [budget, setBudget] = useState('');
  const [pairs, setPairs] = useState([]);
  const [published, setPublished] = useState(false);
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);

  useEffect(() => onAuthStateChanged(auth, setUser), []);
  useEffect(() => {
    if (!user) return;
    const un = onSnapshot(collection(db, 'participants'), s => setPeople(s.docs.map(d => d.data())));
    getDoc(doc(db, 'config', 'settings')).then(s => setBudget(s.data()?.budget ?? ''));
    getDoc(doc(db, 'config', 'draw')).then(s => { setPairs(s.data()?.pairs ?? []); setPublished(!!s.data()?.published); });
    return un;
  }, [user]);

  const byEmail = Object.fromEntries(people.map(p => [p.email, p]));
  const login = async e => { e.preventDefault(); try { await signInWithEmailAndPassword(auth, cred.e, cred.p); } catch { setMsg('⚠️ Wrong credentials'); } };
  const saveBudget = async () => { await setDoc(doc(db, 'config', 'settings'), { budget: Number(budget) }); setMsg('💰 Budget saved'); };
  const shuffle = async () => {
    if (people.length < 2) return setMsg('⚠️ Need at least 2 participants');
    const p = toss(people.map(x => x.email)); setPairs(p); setPublished(false);
    await setDoc(doc(db, 'config', 'draw'), { pairs: p, published: false });
  };
  const publish = async () => {
    if (!confirm('Approve & email everyone? This cannot be undone.')) return;
    setBusy(true); setMsg('');
    const res = await fetch('/api/publish', { method: 'POST', headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
    const j = await res.json();
    setBusy(false);
    if (res.ok) { setPublished(true); setMsg(`📬 Sent ${j.sent} emails${j.failed ? `, ${j.failed} failed` : ''}`); } else setMsg('⚠️ ' + (j.error || 'Failed'));
  };
  const remove = async email => { if (confirm('Remove this participant? Re-shuffle afterwards.')) { await deleteDoc(doc(db, 'participants', email)); setPairs([]); } };

  if (user === undefined) return <h1>Loading…</h1>;
  if (!user) return (<><h1>HR Only</h1>
    <form className="card p" onSubmit={login}><h2>Login 🔐</h2>
      <label>Email</label><input type="email" onChange={e => setCred({ ...cred, e: e.target.value })} />
      <label>Password</label><input type="password" onChange={e => setCred({ ...cred, p: e.target.value })} />
      <button>Enter</button>{msg && <div className="msg">{msg}</div>}</form></>);

  return (<>
    <h1>HR Console</h1><button className="alt" onClick={() => signOut(auth)}>Logout</button>
    {msg && <div className="msg">{msg}</div>}
    <div className="card t"><span className="tag">Entries</span><div className="stat">{people.length}</div>wishlists submitted</div>
    <div className="card y"><h2>Max budget</h2><div className="row">
      <input type="number" value={budget} onChange={e => setBudget(e.target.value)} placeholder="e.g. 500" />
      <button onClick={saveBudget}>Save</button></div></div>
    <div className="card"><h2>Wishlists</h2><div style={{ overflowX: 'auto' }}><table>
      <thead><tr><th>Name</th><th>Wishes</th><th></th></tr></thead><tbody>
        {people.map(p => (<tr key={p.email}><td><b>{p.name}</b><br />{p.email}</td>
          <td>{p.wishes.map((w, i) => <div key={i}>{i + 1}. {w}</div>)}</td>
          <td><button className="go" disabled={published} onClick={() => remove(p.email)}>✕</button></td></tr>))}
      </tbody></table></div></div>
    <div className="card p"><h2>Toss the chits 🎲</h2>
      <button className="alt" disabled={published} onClick={shuffle}>{pairs.length ? 'Re-shuffle' : 'Shuffle'}</button>
      <button disabled={!pairs.length || published || busy} onClick={publish}>{published ? 'Published ✓' : busy ? 'Sending…' : 'Approve & publish'}</button>
      {pairs.length > 0 && <table style={{ marginTop: 16 }}><thead><tr><th>Santa</th><th>Gifts to</th></tr></thead><tbody>
        {pairs.map(x => <tr key={x.santa}><td>{byEmail[x.santa]?.name ?? x.santa}</td><td>{byEmail[x.giftee]?.name ?? x.giftee}</td></tr>)}
      </tbody></table>}</div></>);
}
