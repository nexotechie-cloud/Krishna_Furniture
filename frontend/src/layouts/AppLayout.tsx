import { Outlet } from 'react-router-dom';
import Sidebar from '../components/admin/Sidebar';
import Header from '../components/admin/Header';
import '../styles/admin.css';

const AppLayout = () => (
  <div style={{ display: 'flex', minHeight: '100vh' }}>
    <Sidebar />
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, marginLeft: '260px' }}>
      <Header />
      <main style={{ flex: 1, background: '#f7f9f8', minHeight: '100vh', padding: '24px' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
          <Outlet />
        </div>
      </main>
    </div>
  </div>
);

export default AppLayout;
