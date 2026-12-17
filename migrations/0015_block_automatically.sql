-- Automatic blocking on (owner, 2026-12-18): the terms (§8) and the privacy policy (§5) allow it
-- since that day. An admin can switch it off at /admin/settings. Deploy 2earl/website first.
INSERT INTO settings (key, value, updated_at) VALUES ('block_automatically', 'on', unixepoch())
  ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at;
-- In the admins' log, like any change of a setting.
INSERT INTO audit_events (id, at, event, detail)
  VALUES (lower(hex(randomblob(16))), unixepoch(), 'admin.settings_changed', '{"block":true,"with":"a deploy"}');
