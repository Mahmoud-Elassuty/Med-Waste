ALTER TYPE "CheckoutMode" ADD VALUE 'stripe';

CREATE TYPE "PaymentCheckoutKind" AS ENUM ('order', 'plan');
CREATE TYPE "PaymentCheckoutStatus" AS ENUM ('pending', 'paid', 'failed', 'refund_pending', 'refunded');

CREATE TABLE "PaymentCheckout" (
    "id" TEXT NOT NULL,
    "kind" "PaymentCheckoutKind" NOT NULL,
    "status" "PaymentCheckoutStatus" NOT NULL DEFAULT 'pending',
    "customerId" TEXT,
    "userId" TEXT,
    "payload" JSONB NOT NULL,
    "amountPiasters" BIGINT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'egp',
    "stripeSessionId" TEXT,
    "stripePaymentIntentId" TEXT,
    "orderId" TEXT,
    "refundId" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "PaymentCheckout_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PaymentCheckout_stripeSessionId_key" ON "PaymentCheckout"("stripeSessionId");
CREATE UNIQUE INDEX "PaymentCheckout_orderId_key" ON "PaymentCheckout"("orderId");
CREATE INDEX "PaymentCheckout_customerId_createdAt_idx" ON "PaymentCheckout"("customerId", "createdAt");
CREATE INDEX "PaymentCheckout_status_createdAt_idx" ON "PaymentCheckout"("status", "createdAt");

-- Payment attempts contain private customer details and are accessed only by the server.
ALTER TABLE public."PaymentCheckout" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."PaymentCheckout" FROM PUBLIC;
DO $$
DECLARE browser_role text;
BEGIN
  FOREACH browser_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = browser_role) THEN
      EXECUTE format('REVOKE ALL ON TABLE public."PaymentCheckout" FROM %I', browser_role);
    END IF;
  END LOOP;
END;
$$;
