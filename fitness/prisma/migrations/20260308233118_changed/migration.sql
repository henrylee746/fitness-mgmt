/*
  Warnings:

  - You are about to drop the column `registeredAt` on the `member` table. All the data in the column will be lost.
  - Added the required column `updatedAt` to the `member` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "member" DROP COLUMN "registeredAt",
ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "updatedAt" TIMESTAMP(3);

UPDATE "member"
SET "updatedAt" = COALESCE("createdAt", CURRENT_TIMESTAMP)
WHERE "updatedAt" IS NULL;

ALTER TABLE "member" ALTER COLUMN "updatedAt" SET NOT NULL;
