alter table attempts add column if not exists hidden_from_leaderboard boolean not null default false;
alter table free_attempts add column if not exists hidden_from_leaderboard boolean not null default false;
