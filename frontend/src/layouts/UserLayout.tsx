import { Outlet } from 'react-router-dom';

const UserLayout = () => (
  <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh', background: '#ffffff' }}>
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
          <a href="/" style={{ textDecoration: 'none', color: '#6b6375', fontSize: '14px', fontWeight: '500' }}>Home</a>
          <a href="/products" style={{ textDecoration: 'none', color: '#6b6375', fontSize: '14px', fontWeight: '500' }}>Products</a>
          <a href="/orders" style={{ textDecoration: 'none', color: '#6b6375', fontSize: '14px', fontWeight: '500' }}>Orders</a>
        </nav>
      </div>
    </header>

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
  </div>
);

export default UserLayout;