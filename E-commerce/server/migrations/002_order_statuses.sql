USE shopease;

ALTER TABLE orders
  MODIFY COLUMN status ENUM(
    'placed', 'processing', 'shipped', 'delivered', 'cancelled',
    'Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'
  ) NOT NULL DEFAULT 'Pending';

UPDATE orders
SET status = CASE status
  WHEN 'placed' THEN 'Pending'
  WHEN 'processing' THEN 'Processing'
  WHEN 'shipped' THEN 'Shipped'
  WHEN 'delivered' THEN 'Delivered'
  WHEN 'cancelled' THEN 'Cancelled'
  ELSE status
END
WHERE status IN ('placed', 'processing', 'shipped', 'delivered', 'cancelled');

ALTER TABLE orders
  MODIFY COLUMN status ENUM(
    'Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled'
  ) NOT NULL DEFAULT 'Pending';
