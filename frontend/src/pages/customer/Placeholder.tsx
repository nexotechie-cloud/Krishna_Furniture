import { Link, useLocation } from 'react-router-dom';

const labels: Record<string, string> = {
  mattresses: 'Mattresses', customize: 'Customize your furniture', 'custom-enquiry': 'Custom design enquiry',
  'customer/cart': 'Your bag', 'customer/search': 'Search', 'customer/forgot-password': 'Forgot password',
  'customer/about': 'About Krishna Furnitures', 'customer/contact': 'Contact us', 'customer/faqs': 'Frequently asked questions',
  'customer/shipping': 'Shipping and delivery', 'customer/refunds': 'Cancellation and refund policy',
  'customer/privacy': 'Privacy policy', 'customer/terms': 'Terms and conditions',
  'customer/social/instagram': 'Instagram', 'customer/social/facebook': 'Facebook', 'customer/social/whatsapp': 'WhatsApp',
};

const Placeholder = ({ title: suppliedTitle }: { title?: string }) => {
  const { pathname } = useLocation();
  const routeKey = pathname.replace(/^\//, '');
  const title = suppliedTitle ?? labels[routeKey] ?? 'Customer information';
  return <section className="customer-auth__placeholder"><h1>{title}</h1><p>This page is coming soon.</p><p><Link to="/">Return to Home</Link></p></section>;
};

export default Placeholder;
