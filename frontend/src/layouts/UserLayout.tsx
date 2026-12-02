import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import type { AxiosError } from 'axios';
import api from '../api/axios';
import CustomerActivityTracker from '../components/customer/CustomerActivityTracker';

type CustomerIdentity = { name: string };

const UserLayout = () => {
  const [customer, setCustomer] = useState<CustomerIdentity | null>(null);
  const [logoutError, setLogoutError] = useState('');
  const navigate = useNavigate();
  useEffect(() => {
    let active = true;
    const refreshCustomer = () => { api.get('/auth/me').then(({ data }) => {
      const roles = (data.roles || []).map((role: string) => role.toLowerCase());
      if (active && roles.some((role: string) => role.includes('customer'))) setCustomer({ name: data.user?.name || data.user?.email || 'Customer' });
      else if (active) setCustomer(null);
    }).catch(() => { if (active) setCustomer(null); }); };
    refreshCustomer();
    window.addEventListener('customer-auth-change', refreshCustomer);
    return () => { active = false; window.removeEventListener('customer-auth-change', refreshCustomer); };
  }, []);
  const logout = async () => {
    setLogoutError('');
    try { await api.post('/auth/logout'); setCustomer(null); navigate('/customer/login'); }
    catch (error) { const failure = error as AxiosError<{ message?: string }>; setLogoutError(failure.response?.data?.message || 'Unable to log out right now.'); }
  };

  return <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', background: '#ffffff' }}>
    <CustomerActivityTracker />
    <header style={{ background: '#ffffff', borderBottom: '1px solid #e5e4e7', padding: '16px 24px', position: 'sticky', top: 0, zIndex: 10 }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ width: '32px', height: '32px', background: '#14352f', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 'bold', fontSize: '18px' }}>K</div>
          <div>
            <div style={{ fontWeight: '600', fontSize: '16px', color: '#08060d' }}>Krishna Furniture</div>
            <div style={{ fontSize: '12px', color: '#6b6375' }}>Customer Portal</div>
          </div>
        </div>
        <nav style={{ display: 'flex', gap: '24px' }}>
          <NavLink to="/" style={{ textDecoration: 'none', color: '#6b6375', fontSize: '14px', fontWeight: '500' }}>Home</NavLink>
          <NavLink to="/products" style={{ textDecoration: 'none', color: '#6b6375', fontSize: '14px', fontWeight: '500' }}>Products</NavLink>
          <NavLink to="/orders" style={{ textDecoration: 'none', color: '#6b6375', fontSize: '14px', fontWeight: '500' }}>Orders</NavLink>
          {customer ? <><span style={{ color: '#476457', fontSize: '13px' }}>Hi, {customer.name}</span><button onClick={logout} style={{ border: 0, padding: 0, background: 'none', color: '#6b6375', font: 'inherit', fontSize: '14px', cursor: 'pointer' }}>Log out</button></> : <Link to="/customer/login" style={{ textDecoration: 'none', color: '#6b6375', fontSize: '14px', fontWeight: '500' }}>Login</Link>}
        </nav>
      </div>
    </header>

    {logoutError && <p role="alert" style={{ margin: '10px auto', color: '#9a382a', fontSize: '13px' }}>{logoutError}</p>}

    <main style={{ flex: 1, padding: '24px' }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
        <Outlet />
      </div>
    </main>

    <footer style={{ background: '#f7f9f8', borderTop: '1px solid #e5e4e7', padding: '24px', marginTop: 'auto' }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto', color: '#6b6375', fontSize: '13px', textAlign: 'center' }}>
        &copy; {new Date().getFullYear()} Krishna Furniture. All rights reserved.
      </div>
    </footer>
  </div>;
};

export default UserLayout;
