-- Seeds the catalogue from the hardcoded SPECIALTIES array (and the symptom
-- keyword rules) this table replaces, so an existing database comes out of
-- the migration behaving exactly as it went in. Fresh databases get the same
-- rows from prisma/seed.ts; this is here for the ones already deployed,
-- where the seed never runs again.
--
-- sortOrder preserves the order the old array rendered in, and now also
-- decides symptom-matching precedence: the first specialty whose keywords
-- appear in the text wins, so an admin reordering the list reorders the
-- routing with it.
INSERT INTO "Specialty" ("id", "name", "active", "sortOrder", "keywords", "createdAt", "updatedAt") VALUES
  ('spec_cardiology',   'Cardiology',        1, 1,  '["chest pain","chest","palpitation","heart","blood pressure"]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('spec_dermatology',  'Dermatology',       1, 2,  '["skin","rash","acne","hair loss","hair fall","hair","nail","allergy"]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('spec_dentist',      'Dentist',           1, 3,  '["tooth","teeth","gum","dental","cavity"]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('spec_neurology',    'Neurology',         1, 4,  '["headache","migraine","seizure","numbness","dizzi","muscle weakness","muscle spasm","tremor","vision","eye","blurred","double vision"]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('spec_orthopedics',  'Orthopedics',       1, 5,  '["bone","joint","fracture","back pain","sports injury","sprain"]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('spec_ent',          'ENT',               1, 6,  '["ear","nose","throat","sinus","hearing"]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('spec_psychiatry',   'Psychiatry',        1, 7,  '["anxiety","depression","stress","sleep","mental health"]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('spec_gynecology',   'Gynecology',        1, 8,  '["pregnan","menstrual","period","reproductive"]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('spec_pediatrics',   'Pediatrics',        1, 9,  '["child","infant","baby","toddler"]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('spec_general',      'General Physician', 1, 10, '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);

-- Any specialty a doctor already holds that the array somehow didn't contain
-- keeps working. Without this the catalogue could make an existing doctor's
-- own stored value unselectable, so the next save of an untouched profile
-- would fail validation.
INSERT INTO "Specialty" ("id", "name", "active", "sortOrder", "keywords", "createdAt", "updatedAt")
SELECT 'spec_legacy_' || lower(hex(randomblob(8))), d."specialty", 1, 99, '[]', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM (SELECT DISTINCT "specialty" FROM "Doctor") d
WHERE d."specialty" NOT IN (SELECT "name" FROM "Specialty");
