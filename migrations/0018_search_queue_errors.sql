-- The admin's System page (docs/DESIGN.md §8c): why a queued item's vector failed. Only adds a
-- column, so it is safe with the code live before it. Error messages only, never content.
ALTER TABLE search_queue ADD COLUMN last_error TEXT;
