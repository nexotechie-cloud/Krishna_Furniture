# React + Vite

## Temporary admin login bypass

<!-- ORIGINAL IMPLEMENTATION (Git HEAD), retained as source:
For local testing only, set `VITE_BYPASS_ADMIN_LOGIN=true` in `frontend/.env.local` and restart the Vite dev server. The `/admin` route and all existing admin pages will open without admin login or permission checks, and `/admin/login` will redirect to the dashboard.
-->
<!-- NEW IMPLEMENTATION: the paragraph below documents the backend test-session needed for protected APIs. -->
For local testing only, set `VITE_BYPASS_ADMIN_LOGIN=true` in `frontend/.env.local` and restart the Vite dev server. The `/admin` route and all existing admin pages will open without admin login or frontend permission checks, and `/admin/login` will redirect to the dashboard. To let protected admin APIs work too, the backend must separately have `ADMIN_TEST_MODE=true` and `ADMIN_TEST_USER_EMAIL` configured for a dedicated active admin account with its existing role permissions assigned. The frontend obtains a short-lived API session on entering `/admin`.

<!-- ORIGINAL IMPLEMENTATION (Git HEAD), retained as source:
To restore normal admin authentication, remove the setting or change it to `VITE_BYPASS_ADMIN_LOGIN=false`, then restart Vite. The bypass only changes frontend routing; it does not create a backend session or grant API permissions. Frontend-only authentication bypass is not secure. Never enable it on a publicly accessible production deployment.
-->
<!-- NEW IMPLEMENTATION: the paragraph below documents disabling both frontend and backend test modes. -->
To restore normal admin authentication, remove the setting or change it to `VITE_BYPASS_ADMIN_LOGIN=false`, then restart Vite; set backend `ADMIN_TEST_MODE=false` and restart the API as well. Frontend-only bypass is not secure. Never enable this feature on a publicly accessible production deployment. The API test mode is disabled when `NODE_ENV=production` and backend API authentication and permission checks remain active.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
