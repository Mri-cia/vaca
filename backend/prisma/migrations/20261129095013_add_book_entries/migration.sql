-- CreateEnum
CREATE TYPE "ReadingStatus" AS ENUM ('WANT_TO_READ', 'READING', 'FINISHED');

-- CreateTable
CREATE TABLE "book_entries" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "google_book_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "authors" TEXT[],
    "thumbnail_url" TEXT,
    "published_year" TEXT,
    "status" "ReadingStatus" NOT NULL DEFAULT 'WANT_TO_READ',
    "review" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "book_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "book_entries_user_id_status_idx" ON "book_entries"("user_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "book_entries_user_id_google_book_id_key" ON "book_entries"("user_id", "google_book_id");

-- AddForeignKey
ALTER TABLE "book_entries" ADD CONSTRAINT "book_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
