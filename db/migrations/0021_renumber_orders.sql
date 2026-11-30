WITH ranked AS (SELECT "id", "public_id", "order_number" AS old_no, row_number() OVER (ORDER BY "created_at", "id") AS new_no FROM "orders")
UPDATE "wallet_transactions" AS wt SET "description" = regexp_replace(wt."description", '#' || r.old_no || '(?!\d)', '#' || r.new_no)
FROM ranked AS r
WHERE r.old_no <> r.new_no
  AND wt."description" ~ ('#' || r.old_no || '(?!\d)')
  AND (
    (wt."reference_type" IN ('order', 'order_cancel') AND wt."reference_id" = r."public_id")
    OR (wt."reference_type" = 'refund' AND EXISTS (SELECT 1 FROM "refunds" AS f WHERE f."id" = wt."reference_id" AND f."order_id" = r."id"))
  );--> statement-breakpoint
UPDATE "orders" SET "order_number" = -"id";--> statement-breakpoint
UPDATE "orders" AS o SET "order_number" = s.rn FROM (SELECT "id", row_number() OVER (ORDER BY "created_at", "id") AS rn FROM "orders") AS s WHERE o."id" = s."id";--> statement-breakpoint
SELECT setval('order_number_seq', GREATEST((SELECT COALESCE(MAX("order_number"), 0) FROM "orders"), 0) + 1, false);
