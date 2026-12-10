-- Crystal Realms (G13) - schema update 1
-- Adds what the game and the staff portal need. Run once in the Supabase SQL Editor.

-- Short codes the game uses to find its content (for example 'se', 'ds201', 'c1', 'bigo')
alter table majors   add column code text unique;
alter table chapters add column code text;
alter table chapters add constraint chapters_course_code_unique unique (course_id, code);
alter table concepts add column code text;
alter table concepts add constraint concepts_chapter_code_unique unique (chapter_id, code);

update majors set code = 'ai'    where name = 'Artificial Intelligence';
update majors set code = 'cyber' where name = 'Cyber Security';
update majors set code = 'se'    where name = 'Software Engineering';
update majors set code = 'cs'    where name = 'Computer Science';
update majors set code = 'ds'    where name = 'Data Science';
update majors set code = 'cne'   where name = 'Computer and Network Engineering';

-- The Admin can switch an account off and on
alter table users add column is_active boolean not null default true;

-- The character look the player picks in the profile editor
alter table player_learners add column skin_tone  text;
alter table player_learners add column hair_style text;
alter table player_learners add column hair_color text;

-- A course can be shared with other majors (besides its own major)
create table course_shared_majors (
    course_id uuid not null references courses (course_id) on delete cascade,
    major_id  uuid not null references majors (major_id) on delete cascade,
    primary key (course_id, major_id)
);

-- A concept can need other concepts first (prerequisite in the class diagram)
create table concept_prerequisites (
    concept_id      uuid not null references concepts (concept_id) on delete cascade,
    prerequisite_id uuid not null references concepts (concept_id) on delete cascade,
    primary key (concept_id, prerequisite_id),
    check (concept_id <> prerequisite_id)
);

-- File size, and a link to the rejected file that a corrected upload replaces
alter table course_materials add column file_size int;
alter table course_materials add column replaces_material_id uuid references course_materials (material_id) on delete set null;

-- Same lock as the other tables
alter table course_shared_majors  enable row level security;
alter table concept_prerequisites enable row level security;
