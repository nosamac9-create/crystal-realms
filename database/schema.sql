-- Crystal Realms (G13) - Sprint 1 database schema
-- Built from our class diagram. Run once in the Supabase SQL Editor.

-- Users: one table for all roles (User, Admin, Instructor)
create table users (
    user_id       uuid primary key default gen_random_uuid(),
    name          text not null,
    email         text not null unique,
    password_hash text not null,
    role          text not null check (role in ('player', 'admin', 'instructor')),
    is_active     boolean not null default true,
    created_at    timestamptz not null default now()
);

-- Majors (each one is a realm in the game)
create table majors (
    major_id uuid primary key default gen_random_uuid(),
    code     text unique,
    name     text not null unique
);

-- Extra data for player-learners only
create table player_learners (
    user_id          uuid primary key references users (user_id) on delete cascade,
    display_name     text,
    level            int not null default 1,
    xp               int not null default 0,
    language         text not null default 'en' check (language in ('en', 'ar')),
    character_type   text check (character_type in ('male', 'female')),
    skin_tone        text,
    hair_style       text,
    hair_color       text,
    major_id         uuid references majors (major_id) on delete set null,
    first_login_done boolean not null default false
);

-- Course structure: major -> course -> chapter -> concept
create table courses (
    course_id uuid primary key default gen_random_uuid(),
    major_id  uuid not null references majors (major_id) on delete cascade,
    code      text not null,
    game_code text unique,
    title     text not null,
    unique (major_id, code)
);

-- A course can be shared with other majors (besides its own major)
create table course_shared_majors (
    course_id uuid not null references courses (course_id) on delete cascade,
    major_id  uuid not null references majors (major_id) on delete cascade,
    primary key (course_id, major_id)
);

create table chapters (
    chapter_id    uuid primary key default gen_random_uuid(),
    course_id     uuid not null references courses (course_id) on delete cascade,
    code          text,
    title         text not null,
    chapter_order int not null,
    concept_map_confirmed boolean not null default false,
    unique (course_id, chapter_order),
    constraint chapters_course_code_unique unique (course_id, code)
);

create table concepts (
    concept_id uuid primary key default gen_random_uuid(),
    chapter_id uuid not null references chapters (chapter_id) on delete cascade,
    code       text,
    name       text not null,
    difficulty int not null default 1 check (difficulty between 1 and 5),
    constraint concepts_chapter_code_unique unique (chapter_id, code)
);

-- A concept can need other concepts first (prerequisite in the class diagram)
create table concept_prerequisites (
    concept_id      uuid not null references concepts (concept_id) on delete cascade,
    prerequisite_id uuid not null references concepts (concept_id) on delete cascade,
    primary key (concept_id, prerequisite_id),
    check (concept_id <> prerequisite_id)
);

-- Course material uploaded by the Admin or the Instructor
create table course_materials (
    material_id uuid primary key default gen_random_uuid(),
    course_id   uuid not null references courses (course_id) on delete cascade,
    chapter_id  uuid references chapters (chapter_id) on delete set null,
    file_name   text not null,
    file_url    text not null,
    file_size   int,
    replaces_material_id uuid references course_materials (material_id) on delete set null,
    status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
    material_use text not null default 'course' check (material_use in ('course', 'shelf')),
    comment     text,
    uploaded_by uuid references users (user_id) on delete set null,
    reviewed_by uuid references users (user_id) on delete set null,
    uploaded_at timestamptz not null default now(),
    reviewed_at timestamptz,
    -- a rejected file must have a reason
    check (status <> 'rejected' or comment is not null)
);

-- Password reset links (we only store a hash of the token)
create table password_reset_tokens (
    token_id   uuid primary key default gen_random_uuid(),
    user_id    uuid not null references users (user_id) on delete cascade,
    token_hash text not null,
    expires_at timestamptz not null,
    used_at    timestamptz
);

-- Notices for the Admin, for example when material is rejected
create table notifications (
    notification_id uuid primary key default gen_random_uuid(),
    user_id         uuid not null references users (user_id) on delete cascade,
    material_id     uuid references course_materials (material_id) on delete cascade,
    message         text not null,
    is_read         boolean not null default false,
    created_at      timestamptz not null default now()
);

-- Row Level Security: blocks access through Supabase's public API keys.
-- Our backend connects as the table owner, so it is not affected.
alter table users                 enable row level security;
alter table majors                enable row level security;
alter table player_learners       enable row level security;
alter table courses               enable row level security;
alter table course_shared_majors  enable row level security;
alter table chapters              enable row level security;
alter table concepts              enable row level security;
alter table concept_prerequisites enable row level security;
alter table course_materials      enable row level security;
alter table password_reset_tokens enable row level security;
alter table notifications         enable row level security;

-- Indexes for the lookups we do most
create index idx_materials_status on course_materials (status);
create index idx_materials_course on course_materials (course_id);
create index idx_notifications_user on notifications (user_id, is_read);

-- The six majors
insert into majors (code, name) values
    ('ai',    'Artificial Intelligence'),
    ('cyber', 'Cyber Security'),
    ('se',    'Software Engineering'),
    ('cs',    'Computer Science'),
    ('ds',    'Data Science'),
    ('cne',   'Computer and Network Engineering');
