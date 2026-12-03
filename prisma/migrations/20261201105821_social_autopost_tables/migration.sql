BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- 새 표의 열 타입은 다른 표와 같은 Prisma 기본형(Int 와 DateTime)에 맞춘다.
-- squawk-ignore-file prefer-bigint-over-int, prefer-timestamp-tz

-- CreateEnum
CREATE TYPE "social_source" AS ENUM ('announcement', 'event', 'official_x');

-- CreateEnum
CREATE TYPE "social_channel" AS ENUM ('discord', 'x');

-- CreateEnum
CREATE TYPE "social_action" AS ENUM ('create', 'update', 'delete', 'repost');

-- CreateEnum
CREATE TYPE "social_outbox_status" AS ENUM ('dead', 'delivered', 'pending');

-- CreateTable
CREATE TABLE "social_posts" (
    "id" UUID NOT NULL,
    "source" "social_source" NOT NULL,
    "source_id" TEXT NOT NULL,
    "channel" "social_channel" NOT NULL,
    "external_id" TEXT,
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "social_posts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_outbox_messages" (
    "id" UUID NOT NULL,
    "post_id" UUID NOT NULL,
    "action" "social_action" NOT NULL,
    "payload" JSONB NOT NULL,
    "status" "social_outbox_status" NOT NULL DEFAULT 'pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "next_attempt_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "locked_until" TIMESTAMP(3),
    "last_http_status" INTEGER,
    "last_error" TEXT,
    "give_up_at" TIMESTAMP(3) NOT NULL,
    "delivered_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "social_outbox_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_x_tokens" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "x_user_id" TEXT NOT NULL,
    "access_token" TEXT NOT NULL,
    "refresh_token" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "scope" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "social_x_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "social_posts_source_source_id_channel_key" ON "social_posts"("source", "source_id", "channel");

-- CreateIndex
CREATE INDEX "social_outbox_messages_status_next_attempt_at_idx" ON "social_outbox_messages"("status", "next_attempt_at");

-- CreateIndex
CREATE INDEX "social_outbox_messages_post_id_idx" ON "social_outbox_messages"("post_id");

-- AddForeignKey
ALTER TABLE "social_outbox_messages" ADD CONSTRAINT "social_outbox_messages_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "social_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
