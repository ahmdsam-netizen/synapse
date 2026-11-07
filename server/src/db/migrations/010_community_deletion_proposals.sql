-- Migration 010: Make communities permanent and add deletion proposals with multi-admin voting
UPDATE groups SET expires_at = NULL WHERE is_community = TRUE;

CREATE TABLE IF NOT EXISTS community_deletion_proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  proposer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_comm_del_proposals_group ON community_deletion_proposals(group_id);
CREATE INDEX IF NOT EXISTS idx_comm_del_proposals_status ON community_deletion_proposals(status);

CREATE TABLE IF NOT EXISTS community_deletion_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_id UUID NOT NULL REFERENCES community_deletion_proposals(id) ON DELETE CASCADE,
  admin_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vote VARCHAR(10) NOT NULL DEFAULT 'delete',
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE (proposal_id, admin_id)
);

CREATE INDEX IF NOT EXISTS idx_comm_del_votes_proposal ON community_deletion_votes(proposal_id);
