-- AlterEnum
ALTER TYPE "TransactionType" ADD VALUE 'ADMIN_CREDIT';

-- AlterTable
ALTER TABLE "saved_addresses" ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "wallet_transactions" ADD COLUMN     "creditedById" TEXT;

-- AddForeignKey
ALTER TABLE "wallet_transactions" ADD CONSTRAINT "wallet_transactions_creditedById_fkey" FOREIGN KEY ("creditedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
