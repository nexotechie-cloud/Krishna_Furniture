import { Outlet } from 'react-router-dom';
import CustomerFooter from '../components/CustomerFooter';
import CustomerHeader from '../components/CustomerHeader';
import './CustomerLayout.css';

const CustomerLayout = () => (
  <div className="customer-layout">
    <CustomerHeader />
    <main className="customer-layout__main"><Outlet /></main>
    <CustomerFooter />
  </div>
);

export default CustomerLayout;
