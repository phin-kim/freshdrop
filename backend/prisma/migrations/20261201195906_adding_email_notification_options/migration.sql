-- AlterTable
ALTER TABLE "users" ADD COLUMN     "discountEmailOptIn" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "orderEmailOptIn" BOOLEAN NOT NULL DEFAULT true;
