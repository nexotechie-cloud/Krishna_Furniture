-- Demo customer journey for the Customer Activity History dashboard.
-- Run this after `npm run db:migrate`, in one MySQL session.
-- Safe to rerun: the customer, account, order, review, session, and events use stable identifiers.

INSERT INTO roles (name, display_name, description, is_system, is_active)
VALUES ('customer', 'Customer', 'Customer account', TRUE, TRUE)
ON DUPLICATE KEY UPDATE is_active = TRUE;

INSERT INTO customers (full_name, email, phone, is_active)
VALUES ('Aarav Demo Customer', 'activity.demo@example.test', '9000000001', TRUE)
ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), phone = VALUES(phone), is_active = TRUE, deleted_at = NULL;
SELECT id INTO @demo_customer_id FROM customers WHERE email = 'activity.demo@example.test' LIMIT 1;

INSERT INTO users (username, email, phone, password_hash, first_name, last_name, is_active)
VALUES ('activity_demo_customer', 'activity.demo@example.test', '9000000001', '!disabled-demo-account!', 'Aarav', 'Demo Customer', FALSE)
ON DUPLICATE KEY UPDATE email = VALUES(email), is_active = FALSE;
SELECT id INTO @demo_user_id FROM users WHERE email = 'activity.demo@example.test' LIMIT 1;
SELECT id INTO @customer_role_id FROM roles WHERE name = 'customer' LIMIT 1;
INSERT IGNORE INTO user_roles (user_id, role_id, assigned_at, assigned_by)
VALUES (@demo_user_id, @customer_role_id, DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 10 DAY), NULL);

SET @demo_token_hash = SHA2('activity-demo-session-2026', 256);
INSERT INTO user_sessions (user_id, refresh_token_hash, user_agent, expires_at, revoked_at)
VALUES (@demo_user_id, @demo_token_hash, 'Demo activity seed', DATE_ADD(CURRENT_TIMESTAMP(3), INTERVAL 8 HOUR), CURRENT_TIMESTAMP(3))
ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), revoked_at = VALUES(revoked_at);
SELECT id INTO @demo_user_session_id FROM user_sessions WHERE refresh_token_hash = @demo_token_hash LIMIT 1;

SET @demo_session_key = '00000000-0000-4000-8000-00000000d001';
INSERT INTO customer_activity_sessions
  (session_key, customer_id, user_session_id, started_at, last_seen_at, ended_at, duration_seconds)
VALUES
  (@demo_session_key, @demo_customer_id, @demo_user_session_id,
   DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 30 MINUTE),
   DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 1 MINUTE),
   DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 1 MINUTE), 1740)
ON DUPLICATE KEY UPDATE customer_id = VALUES(customer_id), ended_at = VALUES(ended_at), duration_seconds = VALUES(duration_seconds);
SELECT id INTO @demo_activity_session_id FROM customer_activity_sessions WHERE session_key = @demo_session_key LIMIT 1;

SET @demo_product_id = COALESCE(
  (SELECT id FROM sofa_models WHERE id = 9),
  (SELECT id FROM sofa_models WHERE status = 'ACTIVE' AND deleted_at IS NULL ORDER BY id LIMIT 1),
  9
);
SET @demo_product_name = COALESCE(
  (SELECT name FROM sofa_models WHERE id = @demo_product_id LIMIT 1),
  'Demo Comfort Sofa'
);
SET @demo_product_image = (
  SELECT f.storage_path
  FROM sofa_images si JOIN files f ON f.id = si.file_id
  WHERE si.sofa_model_id = @demo_product_id AND si.color_id IS NULL
  ORDER BY si.is_primary DESC, si.sort_order ASC LIMIT 1
);
SET @demo_product_url = CONCAT('/products/sofa/', @demo_product_id);

INSERT INTO orders
  (order_no, customer_id, source, order_date, subtotal, total_amount, balance_due, order_status, payment_status)
VALUES
  ('DEMO-ACT-0001', @demo_customer_id, 'WEBSITE', DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 8 MINUTE), 24999.00, 24999.00, 24999.00, 'NEW', 'PENDING')
ON DUPLICATE KEY UPDATE customer_id = VALUES(customer_id), order_date = VALUES(order_date);
SELECT id INTO @demo_order_id FROM orders WHERE order_no = 'DEMO-ACT-0001' LIMIT 1;

INSERT INTO reviews
  (customer_id, order_id, sofa_model_id, rating, comment, status, published_at)
SELECT @demo_customer_id, @demo_order_id,
       (SELECT id FROM sofa_models WHERE id = @demo_product_id LIMIT 1),
       5, 'The sofa is comfortable and looks great in our living room.', 'PUBLISHED', CURRENT_TIMESTAMP(3)
WHERE NOT EXISTS (
  SELECT 1 FROM reviews
  WHERE customer_id = @demo_customer_id AND comment = 'The sofa is comfortable and looks great in our living room.'
);

INSERT INTO customer_activities
  (customer_id, activity_session_id, event_key, activity_type, description, page_name, page_url, occurred_at, details)
VALUES
  (@demo_customer_id, NULL, 'd0000000-2026-4000-8000-000000000001', 'CUSTOMER_REGISTERED', 'Created a customer account', 'Registration', '/customer/register', DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 10 DAY), JSON_OBJECT('source', 'website')),
  (@demo_customer_id, NULL, 'd0000000-2026-4000-8000-000000000002', 'LOGIN_FAILED', 'Unsuccessful login attempt', 'Customer login', '/customer/login', DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 33 MINUTE), JSON_OBJECT('reason', 'invalid_credentials')),
  (@demo_customer_id, @demo_activity_session_id, 'd0000000-2026-4000-8000-000000000003', 'LOGIN', 'Logged in', 'Customer login', '/customer/login', DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 30 MINUTE), NULL),
  (@demo_customer_id, @demo_activity_session_id, 'd0000000-2026-4000-8000-000000000004', 'PAGE_VIEW', 'Visited Home', 'Home', '/', DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 29 MINUTE), JSON_OBJECT('duration_seconds', 60)),
  (@demo_customer_id, @demo_activity_session_id, 'd0000000-2026-4000-8000-000000000005', 'PAGE_VIEW', 'Visited Products', 'Products', '/products', DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 28 MINUTE), JSON_OBJECT('duration_seconds', 60)),
  (@demo_customer_id, @demo_activity_session_id, 'd0000000-2026-4000-8000-000000000006', 'PRODUCT_VIEW', CONCAT('Viewed ', @demo_product_name), 'Product details', @demo_product_url, DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 27 MINUTE), JSON_OBJECT('repeat_view', 1)),
  (@demo_customer_id, @demo_activity_session_id, 'd0000000-2026-4000-8000-000000000007', 'WISHLIST_ADD', 'Added a product to wishlist', 'Product details', @demo_product_url, DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 23 MINUTE), NULL),
  (@demo_customer_id, @demo_activity_session_id, 'd0000000-2026-4000-8000-000000000008', 'PRODUCT_VIEW', CONCAT('Viewed ', @demo_product_name), 'Product details', @demo_product_url, DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 22 MINUTE), JSON_OBJECT('repeat_view', 2)),
  (@demo_customer_id, @demo_activity_session_id, 'd0000000-2026-4000-8000-000000000009', 'ADD_TO_CART', 'Added a product to cart', 'Product details', @demo_product_url, DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 18 MINUTE), NULL),
  (@demo_customer_id, @demo_activity_session_id, 'd0000000-2026-4000-8000-000000000010', 'REMOVE_FROM_CART', 'Removed a product from cart', 'Cart', '/customer/cart', DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 17 MINUTE), NULL),
  (@demo_customer_id, @demo_activity_session_id, 'd0000000-2026-4000-8000-000000000011', 'ADD_TO_CART', 'Added a product to cart', 'Product details', @demo_product_url, DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 16 MINUTE), NULL),
  (@demo_customer_id, @demo_activity_session_id, 'd0000000-2026-4000-8000-000000000012', 'CHECKOUT_STARTED', 'Started checkout', 'Checkout', '/checkout', DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 12 MINUTE), NULL),
  (@demo_customer_id, @demo_activity_session_id, 'd0000000-2026-4000-8000-000000000013', 'ORDER_COMPLETED', 'Completed an order', 'Order confirmation', '/orders', DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 8 MINUTE), JSON_OBJECT('order_no', 'DEMO-ACT-0001')),
  (@demo_customer_id, @demo_activity_session_id, 'd0000000-2026-4000-8000-000000000014', 'REVIEW_SUBMITTED', 'Submitted a product review', 'Product details', @demo_product_url, DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 5 MINUTE), JSON_OBJECT('rating', 5)),
  (@demo_customer_id, @demo_activity_session_id, 'd0000000-2026-4000-8000-000000000015', 'ENQUIRY_SUBMITTED', 'Submitted an enquiry', 'Custom enquiry', '/custom-enquiry', DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 3 MINUTE), JSON_OBJECT('product_type', 'SOFA')),
  (@demo_customer_id, @demo_activity_session_id, 'd0000000-2026-4000-8000-000000000016', 'LOGOUT', 'Logged out', 'Customer account', '/customer/login', DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 1 MINUTE), NULL)
ON DUPLICATE KEY UPDATE description = VALUES(description);

UPDATE customer_activities
SET product_type = 'SOFA', product_id = @demo_product_id, product_name = @demo_product_name, product_image_url = @demo_product_image,
    view_key = CASE event_key
      WHEN 'd0000000-2026-4000-8000-000000000006' THEN 'd1000000-2026-4000-8000-000000000001'
      WHEN 'd0000000-2026-4000-8000-000000000008' THEN 'd1000000-2026-4000-8000-000000000002'
      ELSE view_key END,
    tab_key = 'd2000000-2026-4000-8000-000000000001',
    ended_at = CASE event_key
      WHEN 'd0000000-2026-4000-8000-000000000006' THEN DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 24 MINUTE)
      WHEN 'd0000000-2026-4000-8000-000000000008' THEN DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 19 MINUTE)
      ELSE ended_at END,
    last_seen_at = CASE event_key
      WHEN 'd0000000-2026-4000-8000-000000000006' THEN DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 24 MINUTE)
      WHEN 'd0000000-2026-4000-8000-000000000008' THEN DATE_SUB(CURRENT_TIMESTAMP(3), INTERVAL 19 MINUTE)
      ELSE last_seen_at END,
    duration_seconds = CASE event_key
      WHEN 'd0000000-2026-4000-8000-000000000006' THEN 180
      WHEN 'd0000000-2026-4000-8000-000000000008' THEN 180
      ELSE duration_seconds END
WHERE event_key IN ('d0000000-2026-4000-8000-000000000006', 'd0000000-2026-4000-8000-000000000007', 'd0000000-2026-4000-8000-000000000008', 'd0000000-2026-4000-8000-000000000009', 'd0000000-2026-4000-8000-000000000011');
