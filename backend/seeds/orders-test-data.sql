-- Run this only in a development/test database after applying the migrations.
-- Creates one confirmed order with a successful 25% advance payment and one
-- awaiting-advance order with a pending payment for workflow testing.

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
VALUES ('Arun Test Customer', 'arun.orders.test@example.com', '+919876543210', TRUE)
ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id), phone = VALUES(phone), is_active = TRUE;
SET @test_customer_id = LAST_INSERT_ID();

INSERT INTO customer_addresses
  (customer_id, label, line1, line2, city, state, pincode, is_default)
VALUES
  (@test_customer_id, 'Home', '12 Lake View Road', 'Race Course', 'Coimbatore', 'Tamil Nadu', '641001', TRUE);
SET @test_address_id = LAST_INSERT_ID();

SET @active_order_no = CONCAT('KF-TST-', SUBSTRING(REPLACE(UUID(), '-', ''), 1, 12));
INSERT INTO orders
  (order_no, customer_id, shipping_address_id, source, order_date, subtotal,
   discount_amount, total_amount, advance_paid, balance_due, shipping_amount,
   tax_amount, payment_status, order_status, expected_delivery_date)
VALUES
  (@active_order_no, @test_customer_id, @test_address_id, 'ADMIN', NOW(),
   68500.00, 0.00, 68500.00, 17125.00, 51375.00, 0.00,
   0.00, 'PARTIAL', 'CONFIRMED', DATE_ADD(CURDATE(), INTERVAL 20 DAY));
SET @active_order_id = LAST_INSERT_ID();

INSERT INTO order_items
  (order_id, product_type, product_name, variant_name, quality_name, size_name,
   color_name, sku, tax_rate, custom_spec, quantity, unit_price, line_total)
VALUES
  (@active_order_id, 'SOFA', 'Royal L-Shape Sofa', 'L-Shape', 'Premium',
   '3 Seater + Chaise', 'Slate Grey', 'TEST-SOF-RYL-01', 0.00,
   JSON_OBJECT('test_data', TRUE, 'fabric', 'Performance fabric'),
   1, 68500.00, 68500.00);
SET @active_item_id = LAST_INSERT_ID();

INSERT INTO payments
  (order_id, payment_type, amount, method, status, transaction_ref, paid_at)
VALUES
  (@active_order_id, 'ADVANCE', 17125.00, 'UPI', 'SUCCESS',
   CONCAT('TEST-ADV-', RIGHT(@active_order_no, 8)), NOW());

INSERT INTO production_orders
  (order_item_id, production_stage_id, priority, status, start_date,
   expected_completion_date, notes)
SELECT @active_item_id, id, 'NORMAL', 'PENDING', NULL,
       DATE_ADD(CURDATE(), INTERVAL 14 DAY), 'Test order: start production from the first stage.'
FROM production_stages
WHERE name = 'Order Confirmed'
LIMIT 1;
SET @active_production_id = LAST_INSERT_ID();

INSERT INTO production_stage_log
  (production_order_id, production_stage_id, started_at, remarks)
SELECT @active_production_id, id, NOW(), 'Order confirmed; production has not started yet.'
FROM production_stages
WHERE name = 'Order Confirmed'
LIMIT 1;

INSERT INTO deliveries (order_id, status, scheduled_date, remarks)
VALUES
  (@active_order_id, 'NOT_SCHEDULED', DATE_ADD(CURDATE(), INTERVAL 20 DAY),
   'Test order: delivery has not been scheduled.');

INSERT INTO order_status_history (order_id, from_status, to_status, remarks, changed_at)
VALUES
  (@active_order_id, 'NEW', 'AWAITING_ADVANCE', 'Test order created; advance requested.', NOW() - INTERVAL 2 DAY),
  (@active_order_id, 'AWAITING_ADVANCE', 'CONFIRMED', 'Successful 25% advance payment received.', NOW() - INTERVAL 1 DAY);

SET @pending_order_no = CONCAT('KF-TST-', SUBSTRING(REPLACE(UUID(), '-', ''), 1, 12));
INSERT INTO orders
  (order_no, customer_id, shipping_address_id, source, order_date, subtotal,
   discount_amount, total_amount, advance_paid, balance_due, shipping_amount,
   tax_amount, payment_status, order_status, expected_delivery_date)
VALUES
  (@pending_order_no, @test_customer_id, @test_address_id, 'ADMIN', NOW(),
   32400.00, 0.00, 32400.00, 0.00, 32400.00, 0.00,
   0.00, 'PENDING', 'AWAITING_ADVANCE', DATE_ADD(CURDATE(), INTERVAL 25 DAY));
SET @pending_order_id = LAST_INSERT_ID();

INSERT INTO order_items
  (order_id, product_type, product_name, variant_name, quality_name, size_name,
   color_name, sku, tax_rate, custom_spec, quantity, unit_price, line_total)
VALUES
  (@pending_order_id, 'MATTRESS', 'Comfort Plus Mattress', 'Queen', 'Premium',
   'Queen', NULL, 'TEST-MAT-CMP-01', 0.00,
   JSON_OBJECT('test_data', TRUE, 'comfort', 'Medium'),
   1, 32400.00, 32400.00);

INSERT INTO payments
  (order_id, payment_type, amount, method, status, transaction_ref, paid_at)
VALUES
  (@pending_order_id, 'ADVANCE', 8100.00, 'UPI', 'PENDING',
   CONCAT('TEST-PENDING-', RIGHT(@pending_order_no, 8)), NULL);

INSERT INTO deliveries (order_id, status, scheduled_date, remarks)
VALUES
  (@pending_order_id, 'NOT_SCHEDULED', DATE_ADD(CURDATE(), INTERVAL 25 DAY),
   'Waiting for the advance payment before confirming this order.');

INSERT INTO order_status_history (order_id, from_status, to_status, remarks)
VALUES
  (@pending_order_id, 'NEW', 'AWAITING_ADVANCE', 'Test order awaiting the advance payment.');

COMMIT;

SELECT @active_order_no AS production_test_order,
       @pending_order_no AS advance_payment_test_order,
       @test_customer_id AS test_customer_id;
