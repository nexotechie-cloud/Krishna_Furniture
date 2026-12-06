import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { createActivityKey, finishCustomerPageView, trackCustomerActivity } from '../../api/customerActivityApi';
import type { ActivityType } from '../../api/customerActivityApi';
import api from '../../api/axios';

const pageForPath = (path: string) => {
  const parts = path.split('/').filter(Boolean);
  if (parts.length === 0) return { name: 'Home', type: 'PAGE_VIEW' as const };
  if (parts[0] === 'products' && parts.length >= 3 && ['sofa', 'mattress'].includes(parts[1]?.toLowerCase())) return { name: 'Product details', type: 'PRODUCT_VIEW' as const, productType: parts[1].toUpperCase(), productId: Number(parts[2]) };
  const names: Record<string, string> = { products: 'Products', mattresses: 'Mattresses', orders: 'Orders', customize: 'Customize', 'custom-enquiry': 'Custom enquiry', customer: parts[1] === 'login' ? 'Customer login' : parts[1] === 'register' ? 'Customer registration' : 'Customer account' };
  return { name: names[parts[0]] || parts[0].replaceAll('-', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()), type: 'PAGE_VIEW' as const };
};

const CustomerActivityTracker = () => {
  const location = useLocation();
  const activeView = useRef<{ key: string; entered: boolean } | null>(null);
  const tabKeyRef = useRef('');
  const customerSessionActive = useRef(false);
  if (!tabKeyRef.current) {
    try { tabKeyRef.current = sessionStorage.getItem('kf_activity_tab_key') || createActivityKey(); sessionStorage.setItem('kf_activity_tab_key', tabKeyRef.current); }
    catch { tabKeyRef.current = createActivityKey(); }
  }
  const pathname = location.pathname;

  useEffect(() => {
    const viewKey = createActivityKey();
    const tabKey = tabKeyRef.current;
    const view: { key: string; entered: boolean; recorded: boolean; entryPromise?: Promise<unknown>; exitSent: boolean } = { key: viewKey, entered: false, recorded: false, exitSent: false };
    activeView.current = view;
    const page = pageForPath(pathname);
    const timer = window.setTimeout(() => {
      view.entered = true;
      view.entryPromise = trackCustomerActivity({ activity_type: page.type, page_name: page.name, page_url: pathname, ...(page.type === 'PRODUCT_VIEW' && Number.isSafeInteger(page.productId) ? { product_type: page.productType, product_id: page.productId } : {}) }, { viewKey, tabKey }).then(() => { view.recorded = true; customerSessionActive.current = true; }).catch(() => { customerSessionActive.current = false; });
    }, 0);
    const finish = () => {
      if (!view.entered || view.exitSent) return;
      view.exitSent = true;
      void view.entryPromise?.then(() => view.recorded ? finishCustomerPageView(viewKey, tabKey) : undefined);
    };
    const pageHide = () => finish();
    window.addEventListener('pagehide', pageHide);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pagehide', pageHide);
      finish();
      if (activeView.current?.key === viewKey) activeView.current = null;
    };
  }, [pathname]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const view = activeView.current;
      if (customerSessionActive.current) void api.post('/customer-activity/heartbeat', { view_key: view?.entered ? view.key : undefined, tab_key: tabKeyRef.current }).catch(() => { customerSessionActive.current = false; });
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const action = target?.closest<HTMLElement>('button, a, [role="button"]');
      if (!action) return;
      const label = `${action.dataset.activityType || ''} ${action.getAttribute('aria-label') || ''} ${action.textContent || ''}`.toLowerCase().replaceAll('_', ' ').trim();
      const activityType = action.dataset.activityType || (
        /add\s+(to\s+)?cart/.test(label) ? 'ADD_TO_CART'
          : /remove\s+(from\s+)?cart|remove item/.test(label) ? 'REMOVE_FROM_CART'
            : /wishlist/.test(label) && /remove|delete/.test(label) ? 'WISHLIST_REMOVE'
              : /wishlist/.test(label) ? 'WISHLIST_ADD'
                : /buy now/.test(label) ? 'BUY_NOW'
                  : /checkout/.test(label) ? 'CHECKOUT_STARTED'
                    : /cancel order/.test(label) ? 'ORDER_CANCELLED'
                      : /submit review/.test(label) ? 'REVIEW_SUBMITTED'
                        : /update review/.test(label) ? 'REVIEW_UPDATED'
                          : /delete review/.test(label) ? 'REVIEW_DELETED'
                            : /submit enquiry|send enquiry/.test(label) ? 'ENQUIRY_SUBMITTED' : '');
      if (!activityType) return;
      const route = pageForPath(pathname);
      const productId = Number(action.dataset.productId || (route.type === 'PRODUCT_VIEW' ? route.productId : 0));
      const productType = action.dataset.productType || (route.type === 'PRODUCT_VIEW' ? route.productType : undefined);
      void trackCustomerActivity({
        activity_type: activityType as ActivityType, page_name: pageForPath(pathname).name, page_url: pathname,
        ...(Number.isSafeInteger(productId) && productId > 0 ? { product_id: productId, product_type: productType } : {}),
        details: action.dataset.activityFeature ? { feature: action.dataset.activityFeature } : undefined,
      }, { tabKey: tabKeyRef.current }).then(() => { customerSessionActive.current = true; }).catch(() => { customerSessionActive.current = false; });
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [pathname]);

  return null;
};

export default CustomerActivityTracker;
