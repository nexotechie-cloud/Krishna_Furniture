# React + Vite

## Temporary admin login bypass

For local testing only, set `VITE_BYPASS_ADMIN_LOGIN=true` in `frontend/.env.local` and restart the Vite dev server. The `/admin` route and all existing admin pages will open without admin login or permission checks, and `/admin/login` will redirect to the dashboard.

To restore normal admin authentication, remove the setting or change it to `VITE_BYPASS_ADMIN_LOGIN=false`, then restart Vite. The bypass only changes frontend routing; it does not create a backend session or grant API permissions. Frontend-only authentication bypass is not secure. Never enable it on a publicly accessible production deployment.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
