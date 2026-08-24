CREATE TYPE "public"."index_job_status" AS ENUM('pending', 'processing', 'completed', 'failed', 'cancelled');--> statement-breakpoint
CREATE TABLE "index_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_id" uuid NOT NULL,
	"status" "index_job_status" DEFAULT 'pending' NOT NULL,
	"progress" integer DEFAULT 0 NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"max_attempts" integer DEFAULT 3 NOT NULL,
	"idempotency_key" text NOT NULL,
	"error_message" text,
	"available_at" timestamp with time zone DEFAULT now() NOT NULL,
	"started_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"locked_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "index_jobs_progress_range" CHECK ("index_jobs"."progress" >= 0 AND "index_jobs"."progress" <= 100),
	CONSTRAINT "index_jobs_attempts_nonnegative" CHECK ("index_jobs"."attempts" >= 0),
	CONSTRAINT "index_jobs_max_attempts_positive" CHECK ("index_jobs"."max_attempts" > 0)
);
--> statement-breakpoint
ALTER TABLE "index_jobs" ADD CONSTRAINT "index_jobs_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "index_jobs_idempotency_key_unique" ON "index_jobs" USING btree ("idempotency_key");--> statement-breakpoint
CREATE INDEX "index_jobs_claim_idx" ON "index_jobs" USING btree ("status","available_at","created_at");--> statement-breakpoint
CREATE INDEX "index_jobs_document_id_idx" ON "index_jobs" USING btree ("document_id");