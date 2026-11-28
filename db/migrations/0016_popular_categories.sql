ALTER TABLE "categories" ADD COLUMN "show_in_popular" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "categories" ADD COLUMN "popular_sort_order" integer DEFAULT 0 NOT NULL;
