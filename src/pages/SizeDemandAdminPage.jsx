import { useCallback, useEffect, useState } from 'react';
import { allSizes, isExtendedSize } from '../data/product.js';
import './SizeDemandAdminPage.css';

const ADMIN_KEY_STORAGE = 'zvar_size_demand_admin_key_v1';

const PRODUCT_LABELS = {
  'vela-sculpt-sans-manches': 'Sleeveless (Débardeur)',
  'vela-sculpt-demi-manches': 'Short Sleeves (Demi-manches)',
  'vela-sculpt-manches-longues': 'Long Sleeves (Manches longues)',
  'pack-decouverte': 'Discovery Pack (3 Coupes)',
};

export default function SizeDemandAdminPage() {
  const [adminKey, setAdminKey] = useState(() => {
    if (typeof window === 'undefined') return '';
    try {
      const fromUrl = new URLSearchParams(window.location.search).get('key');
      if (fromUrl) {
        sessionStorage.setItem(ADMIN_KEY_STORAGE, fromUrl);
        return fromUrl;
      }
      return sessionStorage.getItem(ADMIN_KEY_STORAGE) || '';
    } catch {
      return '';
    }
  });
  const [keyInput, setKeyInput] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resetting, setResetting] = useState(false);
  const [testingTg, setTestingTg] = useState(false);
  const [tgTestResult, setTgTestResult] = useState('');

  // Prevent search engine indexing of the private admin route
  useEffect(() => {
    document.title = 'ZVAR Admin — Size Demand Counter (S–7XL)';
    let meta = document.querySelector('meta[name="robots"]');
    const created = !meta;
    const prevContent = meta?.getAttribute('content') || '';
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'robots');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', 'noindex, nofollow');

    // Clean ?key= out of address bar after storing in sessionStorage
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.has('key')) {
        params.delete('key');
        const nextSearch = params.toString();
        window.history.replaceState({}, '', `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`);
      }
    } catch {
      // Ignore
    }

    return () => {
      if (created && meta?.parentNode) {
        meta.parentNode.removeChild(meta);
      } else if (meta) {
        meta.setAttribute('content', prevContent);
      }
    };
  }, []);

  const fetchSummary = useCallback(async (keyToUse) => {
    const cleanKey = String(keyToUse || '').trim();
    if (!cleanKey) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/size-demand', {
        method: 'GET',
        headers: { 'x-admin-key': cleanKey },
      });
      if (res.status === 401) {
        setData(null);
        setAdminKey('');
        try {
          sessionStorage.removeItem(ADMIN_KEY_STORAGE);
        } catch {
          // Ignore
        }
        setError('Clé admin invalide. Vérifiez SIZE_DEMAND_ADMIN_KEY (par défaut : zvar-sizes-2026).');
        return;
      }
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = await res.json();
      setData(json);
      setAdminKey(cleanKey);
      try {
        sessionStorage.setItem(ADMIN_KEY_STORAGE, cleanKey);
      } catch {
        // Ignore
      }
    } catch (err) {
      setError(`Impossible de charger le compteur (${err?.message || 'erreur réseau'}).`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (adminKey) {
      fetchSummary(adminKey);
    }
  }, [adminKey, fetchSummary]);

  const handleLogin = (e) => {
    e.preventDefault();
    fetchSummary(keyInput);
  };

  const handleLogout = () => {
    setAdminKey('');
    setKeyInput('');
    setData(null);
    setError('');
    try {
      sessionStorage.removeItem(ADMIN_KEY_STORAGE);
    } catch {
      // Ignore
    }
  };

  const handleExportCsv = () => {
    if (!adminKey) return;
    window.open(`/api/size-demand?format=csv&key=${encodeURIComponent(adminKey)}`, '_blank', 'noopener');
  };

  const handleTestTelegram = async () => {
    if (!adminKey) return;
    setTestingTg(true);
    setTgTestResult('');
    try {
      const res = await fetch('/api/size-demand', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': adminKey,
        },
        body: JSON.stringify({ action: 'test_telegram' }),
      });
      const json = await res.json().catch(() => ({}));
      if (json.ok) {
        setTgTestResult('✅ Message test envoyé sur Telegram !');
      } else {
        setTgTestResult(`❌ Erreur Telegram : ${json.telegram?.error || json.error || `HTTP ${res.status}`}`);
      }
    } catch (err) {
      setTgTestResult(`❌ Erreur réseau : ${err?.message || 'inconnue'}`);
    } finally {
      setTestingTg(false);
    }
  };

  const handleReset = async () => {
    if (!adminKey) return;
    const confirmed = window.confirm(
      'Réinitialiser tous les compteurs de demande (3XL–7XL) et l’historique récent ? Cette action est irréversible.'
    );
    if (!confirmed) return;
    setResetting(true);
    try {
      const res = await fetch('/api/size-demand', {
        method: 'DELETE',
        headers: { 'x-admin-key': adminKey },
      });
      if (res.ok) {
        await fetchSummary(adminKey);
      }
    } finally {
      setResetting(false);
    }
  };

  if (!data) {
    return (
      <section className="sz-admin container">
        <div className="sz-admin__gate">
          <span className="sz-admin__eyebrow">ZVAR · Private Analytics</span>
          <h1>Compteur de demande — Toutes les tailles (S à 7XL)</h1>
          <p>Entrez votre clé d’accès admin pour consulter les statistiques en temps réel.</p>
          <form className="sz-admin__login-form" onSubmit={handleLogin}>
            <input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="Clé admin (ex. zvar-sizes-2026)"
              autoFocus
            />
            <button type="submit" className="btn btn--dark" disabled={loading || !keyInput.trim()}>
              {loading ? 'Chargement...' : 'Accéder'}
            </button>
          </form>
          {error && <p className="sz-admin__error">{error}</p>}
        </div>
      </section>
    );
  }

  const maxSizeCount = Math.max(
    1,
    ...allSizes.map((sz) =>
      Math.max(
        Number(data.sizes?.[sz]?.requests || 0),
        Number(data.sizes?.[sz]?.atcAttempts || 0)
      )
    )
  );
  const channels = Array.isArray(data.notificationChannels) ? data.notificationChannels : [];

  return (
    <section className="sz-admin container">
      <header className="sz-admin__header">
        <div>
          <span className="sz-admin__eyebrow">ZVAR · Private Dashboard</span>
          <h1>Demande par taille (S – 7XL)</h1>
          <p className="sz-admin__meta">
            Dernière mise à jour :{' '}
            {data.updatedAt ? new Date(data.updatedAt).toLocaleString('fr-FR') : '—'}
            {' · '}
            Notifications push :{' '}
            <strong>{channels.length > 0 ? channels.join(', ') : 'non configurées'}</strong>
          </p>
        </div>
        <div className="sz-admin__actions">
          <span className={`sz-admin__storage ${data.persistent ? 'is-persistent' : 'is-memory'}`}>
            {data.persistent ? '● Redis Persistant' : '● Mémoire temporaire'}
          </span>
          <button
            type="button"
            className="sz-admin__btn"
            onClick={handleTestTelegram}
            disabled={testingTg}
          >
            {testingTg ? 'Envoi...' : 'Tester Telegram'}
          </button>
          <button
            type="button"
            className="sz-admin__btn"
            onClick={() => fetchSummary(adminKey)}
            disabled={loading}
          >
            {loading ? 'Actualisation...' : 'Rafraîchir'}
          </button>
          <button type="button" className="sz-admin__btn" onClick={handleExportCsv}>
            Exporter CSV
          </button>
          <button
            type="button"
            className="sz-admin__btn sz-admin__btn--danger"
            onClick={handleReset}
            disabled={resetting}
          >
            {resetting ? '...' : 'Réinitialiser'}
          </button>
          <button type="button" className="sz-admin__btn" onClick={handleLogout}>
            Verrouiller
          </button>
        </div>
      </header>

      {tgTestResult && (
        <div className="sz-admin__notice" style={{ background: tgTestResult.startsWith('✅') ? 'var(--brand-tint)' : '#fef2f2', borderColor: tgTestResult.startsWith('✅') ? 'var(--brand-border)' : '#fecaca', color: tgTestResult.startsWith('✅') ? 'var(--brand-dark)' : '#991b1b' }}>
          <strong>{tgTestResult}</strong>
        </div>
      )}

      {!data.persistent && (
        <div className="sz-admin__notice">
          <strong>Stockage temporaire actif (redémarre lors des déploiements Vercel).</strong>{' '}
          Pour un compteur 100% permanent gratuit : dans <strong>Vercel Dashboard → Storage → Create Database → Upstash Redis</strong>,
          connecte-le à ce projet (les variables <code>UPSTASH_REDIS_REST_URL</code> / <code>KV_REST_API_URL</code> sont détectées automatiquement) puis redéploie.
          Les événements Meta Pixel (<code>SizeDemandRequest</code>) et Microsoft Clarity sont déjà enregistrés en permanence.
        </div>
      )}

      <div className="sz-admin__kpis">
        <div className="sz-admin__kpi">
          <span>Clics Add to Cart</span>
          <strong>{data.totalAtcAttempts || 0}</strong>
        </div>
        <div className="sz-admin__kpi">
          <span>Sélections de taille</span>
          <strong>{data.totalRequests}</strong>
        </div>
        <div className="sz-admin__kpi">
          <span>Emails réassort</span>
          <strong>{data.totalWaitlistEmails}</strong>
        </div>
        <div className="sz-admin__kpi">
          <span>Top Globale / 3XL–7XL</span>
          <strong>
            {data.topSize || '—'} / {data.topExtendedSize || '—'}
          </strong>
        </div>
      </div>

      <div className="sz-admin__card">
        <h2>Demande par taille — S à 7XL (Sélections · Add to Cart · Emails)</h2>
        <div className="sz-admin__bars">
          {allSizes.map((sz) => {
            const reqCount = Number(data.sizes?.[sz]?.requests || 0);
            const atcCount = Number(data.sizes?.[sz]?.atcAttempts || 0);
            const emailCount = Number(data.sizes?.[sz]?.waitlistEmails || 0);
            const isOos = isExtendedSize(sz);
            const primaryCount = Math.max(reqCount, atcCount);
            const widthPct = primaryCount > 0 ? Math.max(4, Math.round((primaryCount / maxSizeCount) * 100)) : 0;
            return (
              <div className="sz-admin__bar-row" key={sz}>
                <div className="sz-admin__bar-label">
                  <strong className="sz-admin__bar-size">{sz}</strong>
                  <em className={`sz-admin__stock-tag ${isOos ? 'is-oos' : 'is-in'}`}>
                    {isOos ? 'Rupture' : 'Stock'}
                  </em>
                </div>
                <div className="sz-admin__bar-track">
                  <div
                    className={`sz-admin__bar-fill ${isOos ? 'is-oos' : ''}`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
                <div className="sz-admin__bar-stats">
                  <strong>{atcCount} ATC</strong>
                  <span>
                    · {reqCount} sélect{isOos ? ` · ${emailCount} email${emailCount > 1 ? 's' : ''}` : ''}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="sz-admin__card">
        <h2>Détail par produit (sélections S – 7XL)</h2>
        <div className="sz-admin__table-wrap">
          <table className="sz-admin__table">
            <thead>
              <tr>
                <th>Produit</th>
                {allSizes.map((sz) => (
                  <th key={sz}>{sz}</th>
                ))}
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(PRODUCT_LABELS).map(([handle, label]) => {
                const row = data.byProduct?.[handle] || {};
                const rowTotal = allSizes.reduce((s, sz) => s + Number(row[sz] || 0), 0);
                return (
                  <tr key={handle}>
                    <td><strong>{label}</strong></td>
                    {allSizes.map((sz) => (
                      <td key={sz}>{Number(row[sz] || 0)}</td>
                    ))}
                    <td><strong>{rowTotal}</strong></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="sz-admin__card">
        <h2>Dernières demandes ({data.recent?.length || 0})</h2>
        {!data.recent || data.recent.length === 0 ? (
          <p className="sz-admin__empty">Aucune demande enregistrée pour le moment.</p>
        ) : (
          <div className="sz-admin__table-wrap">
            <table className="sz-admin__table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Taille</th>
                  <th>Produit</th>
                  <th>Action</th>
                  <th>Email</th>
                  <th>Source</th>
                </tr>
              </thead>
              <tbody>
                {data.recent.slice(0, 60).map((item, idx) => (
                  <tr key={`${item.ts}-${idx}`}>
                    <td>{item.ts ? new Date(item.ts).toLocaleString('fr-FR') : '—'}</td>
                    <td><span className="sz-admin__size-chip">{item.size}</span></td>
                    <td>{PRODUCT_LABELS[item.product] || item.product}</td>
                    <td>
                      {item.action === 'notify'
                        ? 'Email réassort'
                        : item.action === 'atc_blocked'
                          ? 'Clic Add to Cart (Rupture)'
                          : item.action === 'atc'
                            ? 'Clic Add to Cart (En stock)'
                            : 'Sélection taille'}
                    </td>
                    <td>{item.email || '—'}</td>
                    <td>{item.source || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
