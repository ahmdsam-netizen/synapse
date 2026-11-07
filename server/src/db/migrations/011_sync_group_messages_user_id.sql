-- Migration 011: Sync group_messages user_id with sender_id
ALTER TABLE group_messages ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE;
UPDATE group_messages SET user_id = sender_id WHERE user_id IS NULL;
ALTER TABLE group_messages ALTER COLUMN sender_id DROP NOT NULL;
