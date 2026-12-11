import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from '../layouts/AppLayout';
import UserLayout from '../layouts/UserLayout';
import UserMasterPage from '../pages/admin/UserMaster';
import Login from '../pages/customer/Login';
import Register from '../pages/customer/Register';
import CustomerPlaceholder from '../pages/customer/Placeholder';
import Dashboard from '../pages/admin/Dashboard';
import Home from '../pages/customer/Home';
import Products from '../pages/customer/Products';
import Orders from '../pages/customer/Orders';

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
const AddEmployeePage = lazy(() => import('../pages/admin/AddEmployee'));

const AppRoutes = () => (
  <Suspense fallback={<div style={{ padding: '24px', color: '#666' }}>Loading?</div>}>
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
        <Route path="add-employee" element={<AddEmployeePage />} />
        <Route path="employee-salary-details" element={<EmployeeSalaryDetailsPage />} />
      </Route>
      <Route path="/admin/*" element={<Navigate to="/admin/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </Suspense>
);

export default AppRoutes;
