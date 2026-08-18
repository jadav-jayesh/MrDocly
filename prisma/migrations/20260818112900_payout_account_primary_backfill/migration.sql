-- Every doctor could only hold ONE payout account before the previous
-- migration, so each surviving row is that doctor's payout destination by
-- definition. Without this they all land on isPrimary=false and no payout
-- could be created for anyone until the doctor re-picked a destination they
-- never chose in the first place.
UPDATE "DoctorPayoutAccount" SET "isPrimary" = true;
