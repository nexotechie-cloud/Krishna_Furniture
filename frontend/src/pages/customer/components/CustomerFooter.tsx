import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import './CustomerFooter.css';

const CustomerFooter = () => {
  const [subscribed, setSubscribed] = useState(false);
  const [email, setEmail] = useState('');

  const handleSubscribe = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubscribed(true);
  };

  return (
    <footer className="customer-footer">
      <section className="customer-footer__newsletter">
        <div><span className="customer-footer__eyebrow">STAY IN THE KNOW</span><h2>Notes on comfort, craft, and home.</h2><p>Optional updates from Krishna Furnitures. Demo subscription only.</p></div>
        <form onSubmit={handleSubscribe}>
          <label htmlFor="newsletter-email">Email address</label>
          <div className="customer-footer__subscribe-row"><input id="newsletter-email" type="email" placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} required /><button type="submit">Subscribe</button></div>
          {subscribed && <span className="customer-footer__notice" role="status">Thanks for your interest. This demo does not save subscriptions.</span>}
        </form>
      </section>

      <div className="customer-footer__columns">
        <section className="customer-footer__about">
          <Link className="customer-brand customer-brand--footer" to="/" aria-label="Krishna Furnitures home"><span className="customer-brand__mark">K</span><span className="customer-brand__text"><strong>KRISHNA</strong><small>FURNITURES</small></span></Link>
          <p>Krishna Furnitures – Quality furniture designed for comfort, style, and everyday living.</p>
          <div className="customer-footer__social" aria-label="Social media"><Link to="/customer/social/instagram" aria-label="Instagram">◎</Link><Link to="/customer/social/facebook" aria-label="Facebook">f</Link><Link to="/customer/social/whatsapp" aria-label="WhatsApp">◉</Link></div>
        </section>
        <section><h3>Quick Links</h3><Link to="/">Home</Link><Link to="/products">Sofas</Link><Link to="/mattresses">Mattresses</Link><Link to="/custom-enquiry">Custom Design Enquiry</Link><Link to="/orders">My Orders</Link><Link to="/customer/contact">Contact Us</Link></section>
        <section><h3>Contact Us</h3><p>✉ [Email address to be added]</p><p>♧ [Phone number to be added]</p><p>⌖ [Business address to be added]</p><p className="customer-footer__gst"><small>GSTIN</small><strong>[GSTIN to be added]</strong></p></section>
        <section><h3>Customer Support</h3><Link to="/customer/faqs">FAQs</Link><Link to="/customer/shipping">Shipping and Delivery</Link><Link to="/customer/refunds">Cancellation and Refund Policy</Link><Link to="/customer/privacy">Privacy Policy</Link><Link to="/customer/terms">Terms and Conditions</Link></section>
      </div>
      <div className="customer-footer__bottom"><span>© {new Date().getFullYear()} Krishna Furnitures. All rights reserved.</span><strong>Your comfort, our craftsmanship.</strong></div>
    </footer>
  );
};

export default CustomerFooter;
