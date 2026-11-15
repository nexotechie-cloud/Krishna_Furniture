-- Development/test database only. Run after the main schema migration.
-- Creates a confirmed order with a successful 25% advance and a first-stage
-- production job so the order can be progressed through all production stages.

START TRANSACTION;

INSERT INTO production_stages (name, sequence_no, is_active)
VALUES
  ('Order Confirmed', 1, TRUE),
  ('Materials Preparation', 2, TRUE),
  ('Frame Manufacturing', 3, TRUE),
  ('Foam and Upholstery', 4, TRUE),
  ('Finishing and Quality Check', 5, TRUE),
  ('Ready for Dispatch', 6, TRUE)
ON DUPLICATE KEY UPDATE is_active = VALUES(is_active);

INSERT INTO customers (full_name, email, phone, is_active)
VALUES ('Rohan Production Test', 'rohan.production.test@example.com', '+919876543219', TRUE)
ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id), phone = VALUES(phone), is_active = TRUE;
SET @customer_id = LAST_INSERT_ID();

INSERT INTO customer_addresses
  (customer_id, label, line1, line2, city, state, pincode, is_default)
VALUES
  (@customer_id, 'Production test', '25 Avinashi Road', 'Peelamedu', 'Coimbatore', 'Tamil Nadu', '641004', TRUE);
SET @address_id = LAST_INSERT_ID();

SET @order_no = CONCAT('KF-TST-', SUBSTRING(REPLACE(UUID(), '-', ''), 1, 12));
INSERT INTO orders
  (order_no, customer_id, shipping_address_id, source, order_date, subtotal,
   discount_amount, total_amount, advance_paid, balance_due, shipping_amount,
   tax_amount, payment_status, order_status, expected_delivery_date)
VALUES
  (@order_no, @customer_id, @address_id, 'ADMIN', NOW(),
   68500.00, 0.00, 68500.00, 17125.00, 51375.00, 0.00,
   0.00, 'PARTIAL', 'CONFIRMED', DATE_ADD(CURDATE(), INTERVAL 20 DAY));
SET @order_id = LAST_INSERT_ID();

INSERT INTO order_items
  (order_id, product_type, product_name, variant_name, quality_name, size_name,
   color_name, sku, tax_rate, custom_spec, quantity, unit_price, line_total)
VALUES
  (@order_id, 'SOFA', 'Royal L-Shape Sofa', 'L-Shape', 'Premium',
   '3 Seater + Chaise', 'Slate Grey', 'TEST-SOF-RYL-02', 0.00,
   JSON_OBJECT('test_data', TRUE, 'fabric', 'Performance fabric'),
   1, 68500.00, 68500.00);
SET @order_item_id = LAST_INSERT_ID();

INSERT INTO payments
  (order_id, payment_type, amount, method, status, transaction_ref, paid_at)
VALUES
  (@order_id, 'ADVANCE', 17125.00, 'UPI', 'SUCCESS',
   CONCAT('TEST-ADV-', RIGHT(@order_no, 8)), NOW());

INSERT INTO production_orders
  (order_item_id, production_stage_id, priority, status, start_date,
   expected_completion_date, notes)
SELECT @order_item_id, id, 'NORMAL', 'PENDING', NULL,
       DATE_ADD(CURDATE(), INTERVAL 14 DAY), 'Test production: begin at the first stage.'
FROM production_stages
WHERE name = 'Order Confirmed'
LIMIT 1;

INSERT INTO deliveries (order_id, status, scheduled_date, remarks)
VALUES
  (@order_id, 'NOT_SCHEDULED', DATE_ADD(CURDATE(), INTERVAL 20 DAY),
   'Test order: delivery has not been scheduled.');

INSERT INTO order_status_history (order_id, from_status, to_status, remarks)
VALUES
  (@order_id, 'NEW', 'AWAITING_ADVANCE', 'Advance payment requested.'),
  (@order_id, 'AWAITING_ADVANCE', 'CONFIRMED', 'Successful 25% advance payment received.');

COMMIT;

SELECT o.id AS order_id, o.order_no, o.order_status, o.payment_status,
       o.total_amount, o.advance_paid, o.balance_due,
       c.full_name AS customer_name, oi.product_name,
       ps.name AS production_stage, po.status AS production_status
FROM orders o
JOIN customers c ON c.id = o.customer_id
JOIN order_items oi ON oi.order_id = o.id
JOIN production_orders po ON po.order_item_id = oi.id
JOIN production_stages ps ON ps.id = po.production_stage_id
WHERE o.id = @order_id;
