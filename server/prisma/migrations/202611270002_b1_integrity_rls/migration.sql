BEGIN;

-- Match the shared contracts: money is safe integer piasters, weights are decimal kg.
ALTER TABLE "Counter" ADD CONSTRAINT "Counter_valid" CHECK (length("key") > 0 AND "year" BETWEEN 1 AND 9999 AND "value" >= 0);
ALTER TABLE "User" ADD CONSTRAINT "User_email_normalized" CHECK ("email" = lower(btrim("email")));
ALTER TABLE "Package" ADD CONSTRAINT "Package_values_valid" CHECK (
  "pickupsPerWeek" BETWEEN 1 AND 7 AND "includedKgPerMonth" >= 0
  AND "priceMonthlyPiasters" BETWEEN 0 AND 9007199254740991
  AND "overagePricePerKgPiasters" BETWEEN 0 AND 9007199254740991
  AND "extraPickupPricePiasters" BETWEEN 0 AND 9007199254740991
  AND cardinality("pickupWeekdays") = "pickupsPerWeek"
  AND "pickupWeekdays" <@ ARRAY[0,1,2,3,4,5,6]
  AND array_position("pickupWeekdays", NULL) IS NULL
);
-- CHECK constraints cannot contain subqueries; this immutable helper also rejects duplicates.
CREATE FUNCTION public.distinct_weekdays(days integer[]) RETURNS boolean
  LANGUAGE sql IMMUTABLE SET search_path = pg_catalog
  AS 'SELECT cardinality(days) = (SELECT count(DISTINCT day) FROM unnest(days) AS day)';
ALTER TABLE "Package" ADD CONSTRAINT "Package_distinct_weekdays" CHECK (public.distinct_weekdays("pickupWeekdays"));
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_period_valid" CHECK (
  ("currentPeriodStart" IS NULL AND "currentPeriodEnd" IS NULL AND "status" <> 'active')
  OR ("currentPeriodStart" IS NOT NULL AND "currentPeriodEnd" IS NOT NULL AND "currentPeriodEnd" > "currentPeriodStart")
);
ALTER TABLE "Pickup" ADD CONSTRAINT "Pickup_number_valid" CHECK ("number" ~ '^PU-[0-9]{4}-[0-9]{4}$');
ALTER TABLE "PickupItem" ADD CONSTRAINT "PickupItem_weight_valid" CHECK (
  "estimatedKg" BETWEEN 0 AND 1000000 AND ("actualKg" IS NULL OR "actualKg" > 0 AND "actualKg" <= 1000000)
);
ALTER TABLE "Manifest" ADD CONSTRAINT "Manifest_values_valid" CHECK (
  "manifestNumber" ~ '^MW-[0-9]{4}-[0-9]{6}$' AND length("verifyCode") >= 16
  AND length(btrim("facilityName")) > 0 AND "totalKg" > 0 AND "totalKg" <= 1000000
);
ALTER TABLE "ManifestItem" ADD CONSTRAINT "ManifestItem_weight_valid" CHECK ("actualKg" > 0 AND "actualKg" <= 1000000);
ALTER TABLE "Product" ADD CONSTRAINT "Product_values_valid" CHECK ("stock" >= 0 AND "pricePiasters" BETWEEN 0 AND 9007199254740991);
ALTER TABLE "Order" ADD CONSTRAINT "Order_values_valid" CHECK (
  "number" ~ '^ORD-[0-9]{4}-[0-9]{4}$' AND "code" ~ '^OR-[0-9]{4}-[0-9]{6}$'
  AND "totalPiasters" BETWEEN 0 AND 9007199254740991
);
ALTER TABLE "Order" ADD CONSTRAINT "Order_owner_valid" CHECK (
  ("userId" IS NOT NULL AND "guestContact" IS NULL)
  OR ("userId" IS NULL AND "customerId" IS NULL AND "guestContact" IS NOT NULL AND jsonb_typeof("guestContact") = 'object'
    AND "guestContact" ?& ARRAY['name','facility','email','phone'])
);
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_values_valid" CHECK ("quantity" > 0 AND "unitPricePiasters" BETWEEN 0 AND 9007199254740991);
ALTER TABLE "Inquiry" ADD CONSTRAINT "Inquiry_handled_valid" CHECK (
  "status" <> 'handled' OR ("handledBy" IS NOT NULL AND "handledAt" IS NOT NULL AND length(btrim("handledByName")) > 0 AND "handledByName" IS NOT NULL)
);
ALTER TABLE "AdminSettings" ADD CONSTRAINT "AdminSettings_values_valid" CHECK (
  "id" = 'admin-settings' AND "lowStockThreshold" BETWEEN 0 AND 1000 AND "renewalWindowDays" BETWEEN 1 AND 60
);

CREATE FUNCTION public.prevent_audit_change() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  RAISE EXCEPTION 'Audit entries are append-only' USING ERRCODE = '23000';
END;
$$;
DO $$
DECLARE table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['SubscriptionEvent', 'PickupStatusHistory', 'OrderStatusHistory', 'PickupNote', 'CustomerNote', 'InquiryNote'] LOOP
    EXECUTE format('CREATE TRIGGER prevent_audit_change BEFORE UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_change()', table_name);
  END LOOP;
END;
$$;

-- All business data is accessed through Express/Prisma. Supabase Auth JWTs do
-- not automatically scope Prisma queries. API role + ownership checks are mandatory.
-- No browser role has direct table access; no permissive RLS policies are installed.
DO $$
DECLARE table_name text; browser_role text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'Counter', 'User', 'Customer', 'Package', 'Subscription', 'SubscriptionEvent',
    'Pickup', 'PickupItem', 'PickupStatusHistory', 'PickupNote', 'CustomerNote',
    'Manifest', 'ManifestItem', 'Product', 'Order', 'OrderItem', 'OrderStatusHistory',
    'Inquiry', 'InquiryNote', 'AdminSettings', '_prisma_migrations'
  ] LOOP
    IF to_regclass(format('public.%I', table_name)) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC', table_name);
      FOREACH browser_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = browser_role) THEN
          EXECUTE format('REVOKE ALL ON TABLE public.%I FROM %I', table_name, browser_role);
        END IF;
      END LOOP;
    END IF;
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.distinct_weekdays(integer[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.prevent_audit_change() FROM PUBLIC;
COMMIT;
