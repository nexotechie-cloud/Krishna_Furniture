import { Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from '../layouts/AppLayout';
import CustomerLayout from '../pages/customer/layout/CustomerLayout';
import UserMasterPage from '../pages/admin/UserMaster';
import AdminRolesPage from '../pages/admin/RoleMaster';
import Login from '../pages/customer/Login';
import Register from '../pages/customer/Register';
import CustomerPlaceholder from '../pages/customer/Placeholder';

const AdminDashboard = () => (
  <div style={{ padding: '24px' }}>
    <h2 style={{ fontSize: '24px', fontWeight: '600', color: '#1a1a1a', margin: '0 0 8px 0' }}>Dashboard</h2>
    <p style={{ color: '#666', margin: '0 0 24px 0' }}>Welcome to the Krishna Furniture admin console.</p>
  </div>
);

const AdminPlaceholder = ({ title }: { title: string }) => (
  <div style={{ padding: '24px' }}>
    <h2 style={{ fontSize: '24px', fontWeight: '600', color: '#1a1a1a', margin: '0 0 8px 0' }}>{title}</h2>
    <p style={{ color: '#666', margin: 0 }}>This screen is coming soon.</p>
  </div>
);

const AppRoutes = () => (
  <Suspense fallback={<div style={{ padding: '24px', color: '#666' }}>Loading…</div>}>
    <Routes>
      <Route path="/" element={<CustomerLayout />}>
        <Route index element={<CustomerPlaceholder />} />
        <Route path="products" element={<CustomerPlaceholder />} />
        <Route path="orders" element={<CustomerPlaceholder />} />
        <Route path="customer/login" element={<Login />} />
        <Route path="customer/register" element={<Register />} />
        <Route path="customer/*" element={<CustomerPlaceholder />} />
        <Route path="mattresses" element={<CustomerPlaceholder />} />
        <Route path="customize" element={<CustomerPlaceholder />} />
        <Route path="custom-enquiry" element={<CustomerPlaceholder />} />
      </Route>
      <Route path="/admin/users" element={<AppLayout />}>
        <Route index element={<UserMasterPage />} />
      </Route>
      <Route path="/admin/roles" element={<AppLayout />}>
        <Route index element={<AdminRolesPage />} />
      </Route>
      <Route path="/admin" element={<AppLayout />}>
        <Route index element={<AdminDashboard />} />
        <Route path="dashboard" element={<AdminDashboard />} />
        <Route path="sofas" element={<AdminPlaceholder title="Sofa Management" />} />
        <Route path="mattresses" element={<AdminPlaceholder title="Mattress Management" />} />
        <Route path="pricing" element={<AdminPlaceholder title="Pricing Management" />} />
        <Route path="colors" element={<AdminPlaceholder title="Color Master" />} />
        <Route path="variants" element={<AdminPlaceholder title="Variant Master" />} />
        <Route path="qualities" element={<AdminPlaceholder title="Quality Master" />} />
        <Route path="sizes" element={<AdminPlaceholder title="Size Master" />} />
        <Route path="orders" element={<AdminPlaceholder title="Orders" />} />
        <Route path="production" element={<AdminPlaceholder title="Production" />} />
        <Route path="enquiries" element={<AdminPlaceholder title="Enquiries" />} />
        <Route path="customers" element={<AdminPlaceholder title="Customers" />} />
        <Route path="reviews" element={<AdminPlaceholder title="Reviews" />} />
      </Route>
      <Route path="/admin/*" element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </Suspense>
);

export default AppRoutes;
