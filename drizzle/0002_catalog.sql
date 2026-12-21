CREATE TABLE "document_types" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"required" boolean DEFAULT false NOT NULL,
	"ask_issue" boolean DEFAULT false NOT NULL,
	"issue_mandatory" boolean DEFAULT false NOT NULL,
	"ask_expiry" boolean DEFAULT false NOT NULL,
	"expiry_mandatory" boolean DEFAULT false NOT NULL,
	"applies_to" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort" integer DEFAULT 100 NOT NULL,
	CONSTRAINT "document_types_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "facility_types" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"group_name" text NOT NULL,
	"fee_key" text NOT NULL,
	"rank" integer NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"fee_assumed" boolean DEFAULT false NOT NULL,
	CONSTRAINT "facility_types_name_unique" UNIQUE("name")
);
--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "issued_at" date;