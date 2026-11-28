ALTER TABLE "topup_methods" ADD COLUMN "fields" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
-- Customer fields move from products/packages onto Product ID fields (topup methods).
-- A method that is still empty takes the product's fields.
UPDATE "topup_methods" m SET "fields" = p."fields" FROM "products" p
  WHERE p."topup_method_id" = m."id" AND jsonb_array_length(p."fields") > 0 AND jsonb_array_length(m."fields") = 0;--> statement-breakpoint
-- Products without a method, or whose method already has different fields, get their own method.
INSERT INTO "topup_methods" ("key", "name", "description", "sort_order", "is_active", "fields", "created_at", "updated_at")
  SELECT 'product-' || p."id" || '-fields', p."name" || ' fields', 'Moved from the product checkout fields.', 9000 + p."id", true, p."fields", now(), now()
  FROM "products" p
  WHERE jsonb_array_length(p."fields") > 0 AND (
    p."topup_method_id" IS NULL
    OR EXISTS (SELECT 1 FROM "topup_methods" m WHERE m."id" = p."topup_method_id" AND m."fields" <> p."fields")
  );--> statement-breakpoint
UPDATE "products" p SET "topup_method_id" = m."id" FROM "topup_methods" m
  WHERE m."key" = 'product-' || p."id" || '-fields';
