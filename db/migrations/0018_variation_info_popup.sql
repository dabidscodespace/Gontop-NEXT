ALTER TABLE "variations" ADD COLUMN "info_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "variations" ADD COLUMN "info_text" text DEFAULT '' NOT NULL;--> statement-breakpoint
-- Keep existing package descriptions as popup text, switched on, so nothing disappears.
UPDATE "variations" SET "info_text" = "description", "info_enabled" = true WHERE trim("description") <> '';
