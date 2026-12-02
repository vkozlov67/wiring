BEGIN;
GRANT SELECT, INSERT, UPDATE (deleted_at) ON posts TO wiring_chat_writer;
GRANT USAGE, SELECT ON SEQUENCE posts_id_seq TO wiring_chat_writer;
GRANT SELECT (user_id), DELETE ON posts TO wiring_purge_worker;
COMMIT;
