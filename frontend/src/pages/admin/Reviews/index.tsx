import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AxiosError } from 'axios';
import { Link } from 'react-router-dom';
import { getReviews } from '../../../api/reviewApi';
import { resolveSofaImageUrl } from '../../../api/sofaApi';
import './Reviews.css';

type Product = { id: number; type: 'SOFA' | 'MATTRESS'; name: string; code: string; price: number | string; image_url?: string | null; review_count: number };

const Reviews = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { const result = await getReviews(); setProducts(result.data.products || []); }
    catch (err) { const failure = err as AxiosError<{ message?: string }>; setError(failure.response?.data?.message || 'Unable to load published products.'); }
    finally { setLoading(false); }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch products on mount.
  useEffect(() => { load(); }, [load]);
  const filtered = useMemo(() => products.filter((product) => `${product.name} ${product.code} ${product.type}`.toLowerCase().includes(search.toLowerCase())), [products, search]);

  return <main className="reviews">
    <header className="reviews-heading"><div><span className="reviews-eyebrow">CUSTOMER EXPERIENCE</span><h1>Reviews &amp; feedback</h1><p>Choose a published product to read and manage its reviews.</p></div><label className="reviews-product-search"><span className="visually-hidden">Search products</span><span aria-hidden="true">⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search products…" /></label></header>
    {error && <div className="reviews-toast is-error" role="alert"><span aria-hidden="true">!</span><p>{error}</p><button onClick={() => setError('')} aria-label="Dismiss">×</button></div>}
    {loading ? <div className="reviews-page-state">Loading published products…</div> : filtered.length ? <section className="review-product-grid" aria-label="Published products">{filtered.map((product) => <article className="review-product-card" key={`${product.type}:${product.id}`}>
      <div className="review-product-image">{product.image_url ? <img src={resolveSofaImageUrl(product.image_url)} alt={product.name} /> : <span aria-hidden="true">{product.type === 'SOFA' ? '▰' : '▱'}</span>}<span className="review-product-kind">{product.type === 'SOFA' ? 'SOFA' : 'MATTRESS'}</span></div>
      <div className="review-product-content"><div className="review-product-meta"><span>{product.code}</span><span className="review-count"><b>{product.review_count}</b> {product.review_count === 1 ? 'review' : 'reviews'}</span></div><h2>{product.name}</h2><p>₹{Number(product.price || 0).toLocaleString('en-IN')}</p><Link className="review-see-all" to={`/admin/reviews/${product.type.toLowerCase()}/${product.id}`}>See All Reviews <span aria-hidden="true">→</span></Link></div>
    </article>)}</section> : <div className="reviews-page-state">{search ? 'No products match your search.' : 'No published products are available.'}</div>}
  </main>;
};

export default Reviews;
