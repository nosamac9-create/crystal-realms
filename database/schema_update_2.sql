-- Crystal Realms (G13) - schema update 2
-- Run once in the Supabase SQL Editor.

-- Short code the game uses for a course (for example 'ds201', 'oop')
alter table courses add column game_code text unique;

-- What the material is used for: 'course' (missions come from it) or 'shelf' (extra reading)
alter table course_materials add column material_use text not null default 'course'
    check (material_use in ('course', 'shelf'));

-- The Admin confirms a chapter's concept map
alter table chapters add column concept_map_confirmed boolean not null default false;
