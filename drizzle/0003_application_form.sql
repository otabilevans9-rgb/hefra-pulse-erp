CREATE TABLE "facility_forms" (
	"facility_id" integer PRIMARY KEY NOT NULL,
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text
);
--> statement-breakpoint
CREATE TABLE "registry_entries" (
	"id" serial PRIMARY KEY NOT NULL,
	"source_id" integer NOT NULL,
	"pin" text NOT NULL,
	"name" text NOT NULL,
	"profession" text,
	"place_of_work" text,
	"region" text
);
--> statement-breakpoint
CREATE TABLE "registry_sources" (
	"id" serial PRIMARY KEY NOT NULL,
	"council" text NOT NULL,
	"title" text NOT NULL,
	"year" integer,
	"filename" text,
	"rows" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"uploaded_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "document_types" ADD COLUMN "exempt_ownership" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "superseded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "updated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "edited_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "facilities" ADD COLUMN "ownership" text DEFAULT 'Private' NOT NULL;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "invoice_no" text;--> statement-breakpoint
ALTER TABLE "payments" ADD COLUMN "gateway_ref" text;--> statement-breakpoint
ALTER TABLE "facility_forms" ADD CONSTRAINT "facility_forms_facility_id_facilities_id_fk" FOREIGN KEY ("facility_id") REFERENCES "public"."facilities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registry_entries" ADD CONSTRAINT "registry_entries_source_id_registry_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."registry_sources"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "registry_pin_idx" ON "registry_entries" USING btree ("pin");--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_invoice_no_unique" UNIQUE("invoice_no");--> statement-breakpoint
UPDATE "document_types" SET "exempt_ownership" = '["Government (GHS)","Teaching Hospital","Security Services (Military / Police)"]'::jsonb WHERE "required" = true;
