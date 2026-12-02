import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { AxiosError } from 'axios';
import api from '../../../api/axios';
import { getProductReviews } from '../../../api/reviewApi';
import './Products.css';

type Product = { id: number; name: string; description?: string; status?: string; slug?: string; model_code?: string; product_code?: string; starting_price?: number | string; price?: number | string; image_url?: string };
type ProductReview = { id: number; rating: number; comment?: string; author_name: string; author_type: string; reply_text?: string | null; created_at: string };
const productPrice = (product: Product) => Number(product.starting_price ?? product.price ?? 0).toLocaleString('en-IN');
const stars = (rating: number) => '★'.repeat(rating) + '☆'.repeat(5 - rating);

const Products = () => {
  const { type, id } = useParams();
  const [products, setProducts] = useState<(Product & { type: string })[]>([]);
  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true); setError('');
      try {
        if (type && id) {
          const normalizedType = type.toUpperCase();
          const result = await getProductReviews(normalizedType, id);
          if (active) { setProduct(result.data.data.product); setReviews(result.data.data.reviews || []); }
        } else {
          const [sofasResult, mattressesResult] = await Promise.all([
            api.get('/sofas', { params: { status: 'ACTIVE' } }),
            api.get('/mattresses', { params: { status: 'active' } }),
          ]);
          if (active) setProducts([
            ...(sofasResult.data.data || []).map((item: Product) => ({ ...item, type: 'SOFA' })),
            ...(mattressesResult.data.data || []).map((item: Product) => ({ ...item, type: 'MATTRESS' })),
          ]);
        }
      } catch (err) {
        const failure = err as AxiosError<{ message?: string }>;
        if (active) setError(failure.response?.status === 404 ? 'This product is not available.' : failure.response?.data?.message || 'Unable to load products right now.');
      } finally { if (active) setLoading(false); }
    };
    load();
    return () => { active = false; };
  }, [type, id]);

  if (type && id) return <main className="customer-products customer-product-detail">
    <Link className="products-back-link" to="/products">← All products</Link>
    {loading ? <p className="products-message">Loading product…</p> : error ? <p className="products-message">{error}</p> : product ? <>
      <section className="product-detail-summary"><span className="product-detail-eyebrow">{type.toUpperCase() === 'SOFA' ? 'SOFA' : 'MATTRESS'} · {product.model_code || product.product_code || ''}</span><h1>{product.name}</h1>{product.description && <p>{product.description}</p>}<strong>₹{productPrice(product)}</strong></section>
      <section className="customer-review-section"><header><div><span className="product-detail-eyebrow">CUSTOMER FEEDBACK</span><h2>Reviews</h2></div><span>{reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}</span></header>{reviews.length ? <div className="customer-review-list">{reviews.map((review) => <article className="customer-review-card" key={review.id}><div className="customer-review-card-heading"><strong>{review.author_name}</strong><span className="customer-review-stars" aria-label={`${review.rating} out of 5 stars`}>{stars(review.rating)}</span></div><p>{review.comment}</p>{review.reply_text && <div className="customer-owner-reply"><strong>Owner</strong><p>{review.reply_text}</p></div>}</article>)}</div> : <p className="products-message">No Reviews Yet</p>}</section>
    </> : null}
  </main>;

  return <main className="customer-products"><header className="products-page-heading"><span className="product-detail-eyebrow">KRISHNA FURNITURE</span><h1>Our Products</h1><p>Browse our published sofa and mattress collection.</p></header>{loading ? <p className="products-message">Loading products…</p> : error ? <p className="products-message">{error}</p> : products.length ? <div className="customer-products-grid">{products.map((item) => <Link className="customer-product-card" key={`${item.type}:${item.id}`} to={`/products/${item.type.toLowerCase()}/${item.id}`}><span>{item.type === 'SOFA' ? 'SOFA' : 'MATTRESS'}</span><h2>{item.name}</h2><p>{item.description || 'Explore product details and customer reviews.'}</p><strong>From ₹{productPrice(item)}</strong><small>View details &amp; reviews →</small></Link>)}</div> : <p className="products-message">No products are currently available.</p>}</main>;
};

export default Products;
