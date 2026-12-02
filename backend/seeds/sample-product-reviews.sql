-- Run after `npm run db:migrate` to add repeatable sample data for review UI testing.
-- The demo identifiers are stable, so running this seed more than once is safe.

INSERT INTO `sofa_models`
  (`model_code`, `name`, `sofa_type`, `description`, `starting_price`, `badge`, `slug`, `warranty_months`, `status`)
VALUES
  ('DEMO-SOFA-001', 'Demo Comfort Sofa', '3_SEATER', 'Sample sofa for testing the product details and review display.', 24999.00, 'Demo', 'demo-comfort-sofa', 12, 'ACTIVE')
ON DUPLICATE KEY UPDATE
  `name` = VALUES(`name`),
  `status` = 'ACTIVE',
  `deleted_at` = NULL;

INSERT INTO `customers` (`full_name`, `email`, `phone`, `is_active`)
VALUES ('Demo Reviewer', 'demo-reviewer@example.test', '9000000000', TRUE)
ON DUPLICATE KEY UPDATE `full_name` = VALUES(`full_name`), `is_active` = TRUE;

INSERT INTO `reviews`
  (`customer_id`, `author_type`, `display_name`, `sofa_model_id`, `rating`, `comment`, `status`, `reply_text`, `replied_at`, `published_at`)
SELECT c.`id`, 'CUSTOMER', NULL, s.`id`, 5,
  'The sofa is comfortable and the finish looks great in our living room.',
  'PUBLISHED', 'Thank you for sharing your feedback!', CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)
FROM `customers` c
JOIN `sofa_models` s ON s.`model_code` = 'DEMO-SOFA-001'
WHERE c.`email` = 'demo-reviewer@example.test'
  AND NOT EXISTS (
    SELECT 1 FROM `reviews` r
    WHERE r.`customer_id` = c.`id` AND r.`sofa_model_id` = s.`id`
      AND r.`comment` = 'The sofa is comfortable and the finish looks great in our living room.'
  );

INSERT INTO `reviews`
  (`customer_id`, `author_type`, `display_name`, `sofa_model_id`, `rating`, `comment`, `status`, `published_at`)
SELECT NULL, 'ADMIN', 'Demo Reviewer 427', s.`id`, 4,
  'A sample store review to preview admin-authored product feedback.',
  'PUBLISHED', CURRENT_TIMESTAMP(3)
FROM `sofa_models` s
WHERE s.`model_code` = 'DEMO-SOFA-001'
  AND NOT EXISTS (
    SELECT 1 FROM `reviews` r
    WHERE r.`author_type` = 'ADMIN' AND r.`display_name` = 'Demo Reviewer 427'
      AND r.`sofa_model_id` = s.`id`
  );
