"use client";
import { useState } from 'react';

export default function Home() {
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [ok, setOk] = useState<boolean | null>(null);

  const handleGenerate = async () => {
    const trimmed = topic.trim();
    if (!trimmed) {
      setOk(false);
      setStatus('Enter a repair topic first.');
      return;
    }

    setLoading(true);
    setOk(null);
    setStatus('Working... The "Local Scout" is drafting your content...');
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: trimmed }),
      });

      let data: { ok?: boolean; message?: string; error?: string } | null = null;
      try {
        data = await res.json();
      } catch {
        setOk(false);
        setStatus(`The engine returned an unreadable response (${res.status}).`);
        setLoading(false);
        return;
      }

      if (!res.ok || data?.ok !== true) {
        setOk(false);
        setStatus(data?.error || `The engine failed (${res.status}).`);
      } else {
        setOk(true);
        setStatus(data.message || 'Draft saved in WordPress.');
      }
    } catch {
      setOk(false);
      setStatus('Error connecting to the engine.');
    }
    setLoading(false);
  };

  const statusStyle =
    ok === true
      ? { marginTop: '16px', padding: '12px', backgroundColor: '#f0fdf4', color: '#166534', fontSize: '12px', borderRadius: '4px', border: '1px solid #bbf7d0' }
      : ok === false
        ? { marginTop: '16px', padding: '12px', backgroundColor: '#fef2f2', color: '#991b1b', fontSize: '12px', borderRadius: '4px', border: '1px solid #fecaca' }
        : { marginTop: '16px', padding: '12px', backgroundColor: '#eff6ff', color: '#1e40af', fontSize: '12px', borderRadius: '4px', border: '1px solid #bfdbfe' };

  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', backgroundColor: '#f3f4f6', padding: '20px', fontFamily: 'sans-serif'}}>
      <div style={{backgroundColor: 'white', padding: '40px', borderRadius: '10px', boxShadow: '0 4px 6px rgba(0,0,0,0.1)', maxWidth: '400px', width: '100%'}}>
        <h1 style={{fontSize: '24px', fontWeight: 'bold', marginBottom: '16px', color: '#1e3a8a'}}>Doylestown Auto Content Engine</h1>
        <p style={{marginBottom: '24px', color: '#4b5563', fontSize: '14px'}}>Enter a repair topic to generate a Dan Kennedy style blog post for Audi/Porsche owners.</p>
        <input 
          type="text" 
          style={{width: '100%', padding: '12px', border: '1px solid #d1d5db', borderRadius: '4px', marginBottom: '16px', boxSizing: 'border-box'}} 
          placeholder="ex: Audi Q5 Timing Chain" 
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
        />
        <button 
          onClick={handleGenerate}
          disabled={loading}
          style={{width: '100%', backgroundColor: '#2563eb', color: 'white', padding: '12px', borderRadius: '4px', border: 'none', fontWeight: 'bold', cursor: loading ? 'default' : 'pointer'}}
        >
          {loading ? 'Generating...' : 'Generate & Post to WordPress'}
        </button>
        {status && <p role="status" style={statusStyle}>{status}</p>}
      </div>
    </div>
  );
}
