-- One row for each town: what a patch costs, where the yard is, how the phone sits, and the points for the order.
create table town (
  id text primary key, workspace_id text not null unique references organization(id) on delete cascade,
  yard_lat real, yard_lon real,
  people integer not null default 2, hourly real not null default 0, bag_cost real not null default 0,
  minutes text not null default '{"small":10,"medium":15,"large":30}', bags text not null default '{"small":1,"medium":2,"large":5}',
  points text, camera text not null default '{"heightM":1.4,"horizon":0.45,"view":65}',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), updated_at text
);
create table road (
  id text primary key, workspace_id text not null references organization(id) on delete cascade,
  name text not null, class text not null default 'local' check (class in ('main','bus','local','quiet')),
  lines text not null, metres real not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), updated_at text
);
create index road_ws on road (workspace_id, name);
create table drive (
  id text primary key, workspace_id text not null references organization(id) on delete cascade,
  client_id text not null, source text not null check (source in ('phone','video','photos')),
  state text not null default 'open' check (state in ('open','reading','look','done')),
  finder text not null default 'marks' check (finder in ('marks','suggests','off')),
  day text not null, driver text not null, track text not null default '[]', metres real not null default 0, camera text not null,
  seen integer not null default 0, fresh integer not null default 0, unread integer not null default 0, unplaced integer not null default 0,
  done_at text, created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), updated_at text,
  unique (workspace_id, client_id)
);
-- drive.finder: what the finder was allowed to do. Unless it is 'marks', a person goes through the photos (state 'look').
-- A photo of a drive. The picture is kept only when there is a hole in it. `top` is the share that was cut off above the road.
create table shot (
  id text primary key, workspace_id text not null references organization(id) on delete cascade,
  drive_id text not null references drive(id) on delete cascade, client_id text not null,
  t integer not null, lat real, lon real, heading real, w integer, h integer, top real, looked integer not null default 0,
  state text not null default 'waiting' check (state in ('waiting','read','failed')),
  file_id text, blurred integer not null default 0,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), updated_at text,
  unique (drive_id, client_id)
);
create index shot_waiting on shot (state, created_at);
create table hole (
  id text primary key, workspace_id text not null references organization(id) on delete cascade,
  number integer not null, lat real not null, lon real not null, heading real, road_id text references road(id) on delete set null,
  state text not null default 'check' check (state in ('check','open','patched','no')),
  source text not null check (source in ('drive','call','staff')),
  width_m real, width_by text not null default 'photo' check (width_by in ('photo','person')), depth_mm integer,
  score real, found_on text not null, last_seen text not null, times integer not null default 1, calls integer not null default 0,
  pinned integer, note text not null default '', maybe_of text,
  kept_name text, kept_at text, depth_name text,
  patched_on text, patched_name text, minutes integer, bags real, cost real, came_from text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), updated_at text,
  unique (workspace_id, number)
);
create index hole_state on hole (workspace_id, state);
create table sighting (
  id text primary key, workspace_id text not null references organization(id) on delete cascade,
  shot_id text not null references shot(id) on delete cascade, drive_id text not null references drive(id) on delete cascade,
  hole_id text references hole(id) on delete set null,
  x real not null, y real not null, w real not null, h real not null, score real not null, by text not null default 'finder' check (by in ('finder','person')),
  ahead real, right_m real, width_m real,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index sighting_hole on sighting (hole_id);
create index sighting_shot on sighting (shot_id);
create table run (
  id text primary key, workspace_id text not null references organization(id) on delete cascade,
  name text not null, day text not null, state text not null default 'open' check (state in ('open','done')),
  stops text not null, made_name text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), updated_at text
);
