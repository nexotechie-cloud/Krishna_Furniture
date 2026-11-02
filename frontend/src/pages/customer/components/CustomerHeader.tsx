import { Link, NavLink } from 'react-router-dom';
import './CustomerHeader.css';

const navItems = [
  ['Home', '/'],
  ['Sofas', '/products'],
  ['Mattresses', '/mattresses'],
  ['Customize', '/customize'],
  ['My orders', '/orders'],
  ['Custom enquiry', '/custom-enquiry'],
] as const;

const CustomerHeader = () => (
  <CustomerHeaderContent />
);

const CustomerHeaderContent = () => {
  return (
  <header className="customer-header">
    <Link className="customer-brand" to="/" aria-label="Krishna Furnitures home">
      <span className="customer-brand__mark">K</span>
      <span className="customer-brand__text"><strong>KRISHNA</strong><small>FURNITURES</small></span>
    </Link>
    <nav className="customer-header__nav" aria-label="Main navigation">
      {navItems.map(([label, to]) => <NavLink key={label} to={to}>{label}</NavLink>)}
    </nav>
    <div className="customer-header__actions">
      <Link to="/customer/search" aria-label="Search" title="Search"><SearchIcon /></Link>
      <Link to="/customer/login" aria-label="Account" title="Account"><AccountIcon /></Link>
      <Link to="/customer/cart" aria-label="Shopping bag" title="Shopping bag"><BagIcon /></Link>
      <span className="customer-header__divider" />
      <Link className="customer-header__admin" to="/admin">Admin</Link>
    </div>
  </header>
  );
};

const SearchIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.4" /><path d="m16 16 4.2 4.2" /></svg>;
const AccountIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7.5" r="3.5" /><path d="M4.8 20c.6-4 3.1-6 7.2-6s6.6 2 7.2 6" /></svg>;
const BagIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 8h13l1 12h-15l1-12Z" /><path d="M9 9V6a3 3 0 0 1 6 0v3" /></svg>;

export default CustomerHeader;
