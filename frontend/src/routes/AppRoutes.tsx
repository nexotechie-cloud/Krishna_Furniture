import { lazy, Suspense } from 'react';
import type { ReactElement } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AdminLayout from '../layouts/AdminLayout';
import CustomerLayout from '../pages/customer/layout/CustomerLayout';
import UserMasterPage from '../pages/admin/UserMaster';
import Login from '../pages/customer/Login';
import Register from '../pages/customer/Register';
import CustomerPlaceholder from '../pages/customer/Placeholder';
import AdminLogin from '../pages/admin/Login';
import Dashboard from '../pages/admin/Dashboard';
import Home from '../pages/customer/Home';
import Products from '../pages/customer/Products';
import Orders from '../pages/customer/Orders';
import { AdminRoute, CustomerRoute, RequirePermission } from '../auth/RouteGuards';

const AdminSofasPage = lazy(() => import('../pages/admin/SofaManagement'));
const AdminMattressesPage = lazy(() => import('../pages/admin/MattressManagement'));
const AdminPricingPage = lazy(() => import('../pages/admin/PricingManagement'));
const AdminColorsPage = lazy(() => import('../pages/admin/ColorMaster'));
const AdminVariantsPage = lazy(() => import('../pages/admin/VariantMaster'));
const AdminQualitiesPage = lazy(() => import('../pages/admin/QualityMaster'));
const AdminSizesPage = lazy(() => import('../pages/admin/SizeMaster'));
const AdminRolesPage = lazy(() => import('../pages/admin/RoleMaster'));
const AdminOrdersPage = lazy(() => import('../pages/admin/Orders'));
const AdminProductionPage = lazy(() => import('../pages/admin/Production'));
const AdminEnquiriesPage = lazy(() => import('../pages/admin/Enquiries'));
const AdminCustomersPage = lazy(() => import('../pages/admin/Customers'));
const AdminCustomerActivityPage = lazy(() => import('../pages/admin/CustomerActivity'));
const AdminReviewsPage = lazy(() => import('../pages/admin/Reviews'));
const AdminProductReviewsPage = lazy(() => import('../pages/admin/Reviews/ProductReviews'));
const EmployeeSalaryPage = lazy(() => import('../pages/admin/EmployeeSalary'));
const EmployeeSalaryDetailsPage = lazy(() => import('../pages/admin/EmployeeSalaryDetails'));

const allow = (permission: string, element: ReactElement) => <AdminRoute><RequirePermission permission={permission}>{element}</RequirePermission></AdminRoute>;
const accountPage = (title: string) => <CustomerRoute><CustomerPlaceholder title={title} /></CustomerRoute>;

const AppRoutes = () => (
  <Suspense fallback={<div style={{ padding: '24px', color: '#666' }}>Loading…</div>}>
    <Routes>
      <Route path="/" element={<UserLayout />}>
        <Route index element={<Home />} />
        <Route path="products" element={<Products />} />
        <Route path="products/:type/:id" element={<Products />} />
        <Route path="orders" element={<Orders />} />
        <Route path="customer/login" element={<Login />} />
        <Route path="customer/register" element={<Register />} />
        <Route path="customer/*" element={<CustomerPlaceholder />} />
        <Route path="mattresses" element={<CustomerPlaceholder />} />
        <Route path="customize" element={<CustomerPlaceholder />} />
        <Route path="custom-enquiry" element={<CustomerPlaceholder />} />
      </Route>
      <Route path="/admin" element={<AppLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="sofas" element={<AdminSofasPage />} />
        <Route path="mattresses" element={<AdminMattressesPage />} />
        <Route path="pricing" element={<AdminPricingPage />} />
        <Route path="colors" element={<AdminColorsPage />} />
        <Route path="variants" element={<AdminVariantsPage />} />
        <Route path="qualities" element={<AdminQualitiesPage />} />
        <Route path="sizes" element={<AdminSizesPage />} />
        <Route path="users" element={<UserMasterPage />} />
        <Route path="roles" element={<AdminRolesPage />} />
        <Route path="orders" element={<AdminOrdersPage />} />
        <Route path="production" element={<AdminProductionPage />} />
        <Route path="enquiries" element={<AdminEnquiriesPage />} />
        <Route path="customers" element={<AdminCustomersPage />} />
        <Route path="customers/:id/activity" element={<AdminCustomerActivityPage />} />
        <Route path="reviews" element={<AdminReviewsPage />} />
        <Route path="reviews/:type/:id" element={<AdminProductReviewsPage />} />
        <Route path="employee-salary" element={<EmployeeSalaryPage />} />
        <Route path="employee-salary-details" element={<EmployeeSalaryDetailsPage />} />
      <Route element={<CustomerLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/sofas" element={<Products />} />
        <Route path="/products" element={<Navigate to="/sofas" replace />} />
        <Route path="/mattresses" element={<CustomerPlaceholder title="Mattresses" />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/account" element={accountPage('My account')} />
        <Route path="/account/profile" element={accountPage('Profile')} />
        <Route path="/account/orders" element={<CustomerRoute><Orders /></CustomerRoute>} />
        <Route path="/account/enquiries" element={accountPage('My enquiries')} />
        <Route path="/account/reviews" element={accountPage('My reviews')} />
        <Route path="/orders" element={<Navigate to="/account/orders" replace />} />
        <Route path="/customer/login" element={<Navigate to="/login" replace />} />
        <Route path="/customer/register" element={<Navigate to="/register" replace />} />
        <Route path="/customer/*" element={<CustomerPlaceholder />} />
        <Route path="/customize" element={<CustomerPlaceholder title="Customize your furniture" />} />
        <Route path="/custom-enquiry" element={<CustomerPlaceholder title="Custom design enquiry" />} />
      </Route>
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin" element={<AdminRoute><AdminLayout /></AdminRoute>}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={allow('dashboard.view', <Dashboard />)} />
        <Route path="sofas" element={allow('pages.sofas', <AdminSofasPage />)} />
        <Route path="mattresses" element={allow('pages.mattresses', <AdminMattressesPage />)} />
        <Route path="pricing" element={allow('pages.pricing', <AdminPricingPage />)} />
        <Route path="colors" element={allow('pages.colors', <AdminColorsPage />)} />
        <Route path="variants" element={allow('pages.variants', <AdminVariantsPage />)} />
        <Route path="qualities" element={allow('pages.qualities', <AdminQualitiesPage />)} />
        <Route path="sizes" element={allow('pages.sizes', <AdminSizesPage />)} />
        <Route path="users" element={allow('pages.users', <UserMasterPage />)} />
        <Route path="roles" element={allow('pages.roles', <AdminRolesPage />)} />
        <Route path="orders" element={allow('pages.orders', <AdminOrdersPage />)} />
        <Route path="production" element={allow('pages.production', <AdminProductionPage />)} />
        <Route path="enquiries" element={allow('pages.enquiries', <AdminEnquiriesPage />)} />
        <Route path="customers" element={allow('pages.customers', <AdminCustomersPage />)} />
        <Route path="reviews" element={allow('pages.reviews', <AdminReviewsPage />)} />
      </Route>
      <Route path="/admin/*" element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </Suspense>
);

export default AppRoutes;
