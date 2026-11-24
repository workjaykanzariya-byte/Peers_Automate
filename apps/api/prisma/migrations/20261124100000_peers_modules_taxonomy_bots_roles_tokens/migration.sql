-- Peers Automate: contact taxonomy, canned replies, keyword bots, working hours, API tokens, custom roles.
-- HAND-WRITTEN, NOT APPLIED. Review, then run `prisma migrate deploy` (or `migrate dev`) yourself.
-- Additive only: no drops, no data rewrites.

CREATE TYPE "CustomFieldType" AS ENUM ('TEXT', 'NUMBER', 'DATE', 'BOOLEAN', 'SELECT');
CREATE TYPE "KeywordBotType" AS ENUM ('MESSAGE', 'TEMPLATE');
CREATE TYPE "KeywordMatchType" AS ENUM ('EXACT', 'CONTAINS', 'STARTS_WITH');

CREATE TABLE "contact_sources" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "color" VARCHAR(20) NOT NULL DEFAULT '#0EA5E9',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "contact_sources_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "contact_sources_organization_id_name_key" ON "contact_sources"("organization_id", "name");

CREATE TABLE "contact_statuses" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "color" VARCHAR(20) NOT NULL DEFAULT '#64748B',
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "is_default" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "contact_statuses_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "contact_statuses_organization_id_name_key" ON "contact_statuses"("organization_id", "name");

CREATE TABLE "custom_field_definitions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "key" VARCHAR(60) NOT NULL,
  "label" VARCHAR(120) NOT NULL,
  "field_type" "CustomFieldType" NOT NULL DEFAULT 'TEXT',
  "options" JSONB NOT NULL DEFAULT '[]',
  "is_required" BOOLEAN NOT NULL DEFAULT false,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "custom_field_definitions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "custom_field_definitions_organization_id_key_key" ON "custom_field_definitions"("organization_id", "key");

CREATE TABLE "canned_replies" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "created_by_user_id" UUID,
  "shortcut" VARCHAR(40) NOT NULL,
  "title" VARCHAR(150) NOT NULL,
  "body" TEXT NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "canned_replies_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "canned_replies_organization_id_shortcut_key" ON "canned_replies"("organization_id", "shortcut");

CREATE TABLE "keyword_bots" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "bot_type" "KeywordBotType" NOT NULL,
  "name" VARCHAR(150) NOT NULL,
  "keywords" JSONB NOT NULL DEFAULT '[]',
  "match_type" "KeywordMatchType" NOT NULL DEFAULT 'CONTAINS',
  "reply_text" TEXT,
  "template_id" UUID,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "priority" INTEGER NOT NULL DEFAULT 100,
  "hit_count" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "keyword_bots_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "keyword_bots_organization_id_is_active_priority_idx" ON "keyword_bots"("organization_id", "is_active", "priority");

CREATE TABLE "working_hours_configs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "is_enabled" BOOLEAN NOT NULL DEFAULT false,
  "timezone" VARCHAR(60) NOT NULL DEFAULT 'Asia/Kolkata',
  "schedule" JSONB NOT NULL DEFAULT '{}',
  "holidays" JSONB NOT NULL DEFAULT '[]',
  "out_of_hours_message" TEXT NOT NULL DEFAULT 'Thanks for reaching out! We are currently outside our working hours and will reply as soon as we are back.',
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "working_hours_configs_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "working_hours_configs_organization_id_key" ON "working_hours_configs"("organization_id");

CREATE TABLE "api_tokens" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "created_by_user_id" UUID,
  "name" VARCHAR(120) NOT NULL,
  "token_prefix" VARCHAR(16) NOT NULL,
  "token_hash" VARCHAR(128) NOT NULL,
  "scopes" JSONB NOT NULL DEFAULT '[]',
  "last_used_at" TIMESTAMPTZ,
  "expires_at" TIMESTAMPTZ,
  "revoked_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "api_tokens_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "api_tokens_token_hash_key" ON "api_tokens"("token_hash");
CREATE INDEX "api_tokens_organization_id_idx" ON "api_tokens"("organization_id");

CREATE TABLE "custom_roles" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "organization_id" UUID NOT NULL,
  "name" VARCHAR(100) NOT NULL,
  "description" TEXT,
  "permissions" JSONB NOT NULL DEFAULT '[]',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "custom_roles_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "custom_roles_organization_id_name_key" ON "custom_roles"("organization_id", "name");

ALTER TABLE "memberships" ADD COLUMN "custom_role_id" UUID;
ALTER TABLE "contacts" ADD COLUMN "status_id" UUID;

ALTER TABLE "contact_sources" ADD CONSTRAINT "contact_sources_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "contact_statuses" ADD CONSTRAINT "contact_statuses_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "custom_field_definitions" ADD CONSTRAINT "custom_field_definitions_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "canned_replies" ADD CONSTRAINT "canned_replies_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "canned_replies" ADD CONSTRAINT "canned_replies_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "keyword_bots" ADD CONSTRAINT "keyword_bots_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "keyword_bots" ADD CONSTRAINT "keyword_bots_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "whatsapp_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "working_hours_configs" ADD CONSTRAINT "working_hours_configs_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "api_tokens" ADD CONSTRAINT "api_tokens_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "api_tokens" ADD CONSTRAINT "api_tokens_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "custom_roles" ADD CONSTRAINT "custom_roles_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_custom_role_id_fkey" FOREIGN KEY ("custom_role_id") REFERENCES "custom_roles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_status_id_fkey" FOREIGN KEY ("status_id") REFERENCES "contact_statuses"("id") ON DELETE SET NULL ON UPDATE CASCADE;
