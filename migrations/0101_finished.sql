-- When a hole was first marked patched, and when a run was first closed or given to the crew by a link. The mark stays when someone opens the
-- record again, so from then on only an owner can delete it.
alter table hole add column finished_at text;
alter table run add column finished_at text;
-- The road's name as it was on the day of the patch. It stays when the road is taken off the map.
alter table hole add column patched_road text;
update hole set finished_at = coalesce(updated_at, created_at), patched_road = (select name from road where road.id = hole.road_id) where state = 'patched';
update run set finished_at = coalesce(updated_at, created_at) where state = 'done' or exists (select 1 from share s where s.kind = 'run' and s.record_id = run.id and s.workspace_id = run.workspace_id);
create trigger hole_finished after update of state on hole when new.state = 'patched' and new.finished_at is null
begin update hole set finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where id = new.id; end;
create trigger hole_added_finished after insert on hole when new.state = 'patched' and new.finished_at is null
begin update hole set finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where id = new.id; end;
create trigger run_finished after update of state on run when new.state = 'done' and new.finished_at is null
begin update run set finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where id = new.id; end;
create trigger run_added_finished after insert on run when new.state = 'done' and new.finished_at is null
begin update run set finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where id = new.id; end;
create trigger run_given after insert on share when new.kind = 'run'
begin update run set finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where id = new.record_id and workspace_id = new.workspace_id and finished_at is null; end;

-- What a patch said before someone changed it or took it back.
create table patch_before (
  id text primary key, workspace_id text not null references organization(id) on delete cascade,
  hole_id text not null references hole(id) on delete cascade,
  patched_on text not null, patched_name text not null, minutes integer, bags real, cost real, width_m real, depth_mm integer, road text, lat real not null, lon real not null, note text not null default '',
  changed_name text not null, created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index patch_before_hole on patch_before (hole_id);
-- What a closed or given run said before someone changed it. `stops` are hole numbers, so they can be read after a hole is gone.
create table run_before (
  id text primary key, workspace_id text not null references organization(id) on delete cascade,
  run_id text not null references run(id) on delete cascade,
  name text not null, day text not null, stops text not null,
  changed_name text not null, created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index run_before_run on run_before (run_id);
