import { lazy, Suspense } from "react";
import type { ReactElement } from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import AdminLayout from "../layouts/AdminLayout";
import CustomerLayout from "../pages/customer/layout/CustomerLayout";

import UserMasterPage from "../pages/admin/UserMaster";
import Login from "../pages/customer/Login";
import Register from "../pages/customer/Register";
import CustomerPlaceholder from "../pages/customer/Placeholder";
import AdminLogin from "../pages/admin/Login";
import Dashboard from "../pages/admin/Dashboard";
import Home from "../pages/customer/Home";
import Products from "../pages/customer/Products";
import Orders from "../pages/customer/Orders";

import {
  AdminRoute,
  CustomerRoute,
  RequirePermission,
} from "../auth/RouteGuards";
import { isAdminLoginBypassed } from "../auth/adminBypass";

// Lazy-loaded Admin Pages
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
const AttendancePage = lazy(() => import("../pages/admin/Attendance"));
// Permission Wrapper
const allow = (permission: string, element: ReactElement) => (
  <RequirePermission permission={permission}>{element}</RequirePermission>
);

// Customer Account Page Wrapper
const accountPage = (title: string) => (
  <CustomerRoute>
    <CustomerPlaceholder title={title} />
  </CustomerRoute>
);

const AppRoutes = () => (
  <Suspense
    fallback={<div style={{ padding: "24px", color: "#666" }}>Loading…</div>}
  >
    <Routes>
      {/* ================= CUSTOMER ROUTES ================= */}

      <Route element={<CustomerLayout />}>
        <Route path="/" element={<Home />} />

        <Route path="/sofas" element={<Products />} />

        <Route path="/products" element={<Navigate to="/sofas" replace />} />

        <Route path="/products/:type/:id" element={<Products />} />

        <Route
          path="/mattresses"
          element={<CustomerPlaceholder title="Mattresses" />}
        />

        <Route path="/login" element={<Login />} />

        <Route path="/register" element={<Register />} />

        <Route path="/account" element={accountPage("My account")} />

        <Route path="/account/profile" element={accountPage("Profile")} />

        <Route
          path="/account/orders"
          element={
            <CustomerRoute>
              <Orders />
            </CustomerRoute>
          }
        />

        <Route
          path="/account/enquiries"
          element={accountPage("My enquiries")}
        />

        <Route path="/account/reviews" element={accountPage("My reviews")} />

        <Route
          path="/orders"
          element={<Navigate to="/account/orders" replace />}
        />

        <Route
          path="/customer/login"
          element={<Navigate to="/login" replace />}
        />

        <Route
          path="/customer/register"
          element={<Navigate to="/register" replace />}
        />

        <Route path="/customer/*" element={<CustomerPlaceholder />} />

        <Route
          path="/customize"
          element={<CustomerPlaceholder title="Customize your furniture" />}
        />

        <Route
          path="/custom-enquiry"
          element={<CustomerPlaceholder title="Custom design enquiry" />}
        />
      </Route>
x
      {/* ================= ADMIN LOGIN ================= */}

      <Route
        path="/admin/login"
        element={
          isAdminLoginBypassed ? (
            <Navigate to="/admin/dashboard" replace />
          ) : (
            <AdminLogin />
          )
        }
      />

      {/* ================= PROTECTED ADMIN ROUTES ================= */}

      <Route
        path="/admin"
        element={
          <AdminRoute>
            <AdminLayout />
          </AdminRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />

        <Route
          path="dashboard"
          element={allow("dashboard.view", <Dashboard />)}
        />

        <Route
          path="sofas"
          element={allow("pages.sofas", <AdminSofasPage />)}
        />

        <Route
          path="mattresses"
          element={allow("pages.mattresses", <AdminMattressesPage />)}
        />

        <Route
          path="pricing"
          element={allow("pages.pricing", <AdminPricingPage />)}
        />

        <Route
          path="colors"
          element={allow("pages.colors", <AdminColorsPage />)}
        />

        <Route
          path="variants"
          element={allow("pages.variants", <AdminVariantsPage />)}
        />

        <Route
          path="qualities"
          element={allow("pages.qualities", <AdminQualitiesPage />)}
        />

        <Route
          path="sizes"
          element={allow("pages.sizes", <AdminSizesPage />)}
        />

        <Route
          path="users"
          element={allow("pages.users", <UserMasterPage />)}
        />

        <Route
          path="roles"
          element={allow("pages.roles", <AdminRolesPage />)}
        />

        <Route
          path="orders"
          element={allow("pages.orders", <AdminOrdersPage />)}
        />

        <Route
          path="production"
          element={allow("pages.production", <AdminProductionPage />)}
        />

        <Route
          path="enquiries"
          element={allow("pages.enquiries", <AdminEnquiriesPage />)}
        />

        <Route
          path="customers"
          element={allow("pages.customers", <AdminCustomersPage />)}
        />

        <Route
          path="customers/:id/activity"
          element={allow("pages.customers", <AdminCustomerActivityPage />)}
        />

        <Route
          path="reviews"
          element={allow("pages.reviews", <AdminReviewsPage />)}
        />

        <Route
          path="reviews/:type/:id"
          element={allow("pages.reviews", <AdminProductReviewsPage />)}
        />

        <Route
          path="employee-salary"
          element={allow("pages.employeeSalary", <EmployeeSalaryPage />)}
        />

        <Route
          path="employee-salary-details"
          element={allow("pages.employeeSalary", <EmployeeSalaryDetailsPage />)}
        />
        <Route path="add-employee" 
          element={allow('pages.employeeSalary', <AddEmployeePage />)} />

        <Route
          path="attendance"
          element={allow("pages.attendance", <AttendancePage />)}
        />
      </Route>

      {/* ================= FALLBACK ROUTES ================= */}

      <Route
        path="/admin/*"
        element={<Navigate to="/admin/dashboard" replace />}
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </Suspense>
);

export default AppRoutes;
