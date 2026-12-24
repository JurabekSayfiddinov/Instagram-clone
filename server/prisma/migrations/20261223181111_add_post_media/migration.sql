/*
  Warnings:

  - Added the required column `imagePublicId` to the `Post` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "imagePublicId" TEXT NOT NULL;

-- CreateTable
CREATE TABLE "MediaCleanup" (
    "publicId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MediaCleanup_pkey" PRIMARY KEY ("publicId")
);
