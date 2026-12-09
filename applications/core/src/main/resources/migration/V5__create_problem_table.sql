create table if not exists problem
(
    id              uuid      not null primary key,
    created_at      timestamp not null,
    updated_at      timestamp not null,
    deleted_at      timestamp,
    version         bigint    not null default 1,
    contest_id      uuid      not null,
    letter          char      not null,
    color           text      not null,
    title           text      not null,
    description_id  uuid      not null,
    time_limit_ms   int       not null,
    memory_limit_mb int       not null,
    test_cases_id   uuid      not null,
    constraint fk_contest_id foreign key (contest_id) references contest (id),
    constraint fk_description_id foreign key (description_id, contest_id) references attachment (id, contest_id),
    constraint fk_test_cases_id foreign key (test_cases_id, contest_id) references attachment (id, contest_id),
    constraint uq_problem_id_contest_id unique (id, contest_id)
);

create index if not exists idx_problem_contest_id on problem (contest_id);

create table if not exists problem_aud
(
    rev                 bigint    not null,
    revtype             smallint  not null,
    id                  uuid      not null,
    created_at          timestamp not null,
    updated_at          timestamp not null,
    deleted_at          timestamp,
    deleted_at_mod      boolean   not null default false,
    version             bigint    not null,
    contest_id          uuid      not null,
    letter              char      not null,
    letter_mod          boolean   not null default false,
    color               text      not null,
    color_mod           boolean   not null default false,
    title               text      not null,
    title_mod           boolean   not null default false,
    description_id      uuid      not null,
    description_id_mod  boolean   not null default false,
    time_limit_ms       int       not null,
    time_limit_ms_mod   boolean   not null default false,
    memory_limit_mb     int       not null,
    memory_limit_mb_mod boolean   not null default false,
    test_cases_id       uuid      not null,
    test_cases_id_mod   boolean   not null default false,
    primary key (rev, id),
    constraint fk_contest_id foreign key (contest_id) references contest (id),
    constraint fk_description_id foreign key (description_id) references attachment (id),
    constraint fk_test_cases_id foreign key (test_cases_id) references attachment (id),
    constraint fk_rev foreign key (rev) references revinfo (rev)
);
