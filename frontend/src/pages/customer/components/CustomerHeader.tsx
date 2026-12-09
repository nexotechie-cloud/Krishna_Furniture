import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../auth/AuthContext';
import './CustomerHeader.css';

const navItems = [
  ['Home', '/'],
  ['Sofas', '/sofas'],
  ['Mattresses', '/mattresses'],
  //['My account', '/account'],
  ['Customize', '/customize'],
  ['Custom enquiry', '/custom-enquiry'],
] as const;

const CustomerHeader = () => (
  <CustomerHeaderContent />
);

const CustomerHeaderContent = () => {
  const { auth, logout } = useAuth();
  const navigate = useNavigate();
  const customerAuthenticated = Boolean(auth?.roles.some(role => role.toLowerCase() === 'customer'));
  return (
  <header className="customer-header">
    <Link className="customer-brand" to="/" aria-label="Krishna Furnitures home">
      <span className="customer-brand__mark">K</span>
      <span className="customer-brand__text"><strong>KRISHNA</strong><small>FURNITURES</small></span>
    </Link>
    <nav className="customer-header__nav" aria-label="Main navigation">
      {navItems.map(([label, to]) => <NavLink key={label} to={to}>{label}</NavLink>)}
      {customerAuthenticated && <NavLink to="/account/orders">My orders</NavLink>}
    </nav>
    <div className="customer-header__actions">
      <Link to="/customer/search" aria-label="Search" title="Search"><SearchIcon /></Link>
      <Link to={auth ? '/account' : '/customer/login'} aria-label="Account" title="Account"><AccountIcon /></Link>
      <Link to="/customer/cart" aria-label="Shopping bag" title="Shopping bag"><BagIcon /></Link>
      <span className="customer-header__divider" />
      {auth ? <button className="customer-header__admin" type="button" onClick={async () => { const pending = logout(); navigate('/'); await pending; }}>Sign out</button> : <div className="customer-header__auth">
        {/* Original links used destinations outside the requested customer routes and inherited the icon's fixed width. */}
        {/* <><Link to="/login">Login</Link><Link to="/register">Register</Link></> */}
        <Link className="customer-header__login" to="/customer/login">Login</Link>
        <Link className="customer-header__register" to="/customer/register">Register</Link>
      </div>}
    </div>
  </header>
  );
};

const SearchIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.4" /><path d="m16 16 4.2 4.2" /></svg>;
const AccountIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7.5" r="3.5" /><path d="M4.8 20c.6-4 3.1-6 7.2-6s6.6 2 7.2 6" /></svg>;
const BagIcon = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 8h13l1 12h-15l1-12Z" /><path d="M9 9V6a3 3 0 0 1 6 0v3" /></svg>;

export default CustomerHeader;
