create table if not exists balloon
(
    id            uuid      not null primary key,
    created_at    timestamp not null,
    updated_at    timestamp not null,
    deleted_at    timestamp,
    version       bigint    not null default 1,
    contest_id    uuid      not null,
    member_id     uuid      not null,
    problem_id    uuid      not null,
    submission_id uuid      not null,
    delivered_at  timestamp,
    constraint fk_balloon_contest_id foreign key (contest_id) references contest (id),
    constraint fk_balloon_member_id foreign key (member_id, contest_id) references member (id, contest_id),
    constraint fk_balloon_problem_id foreign key (problem_id, contest_id) references problem (id, contest_id),
    constraint fk_balloon_submission_id foreign key (submission_id) references submission (id)
);

-- A contestant gets one balloon per problem: the first accepted submission creates it.
create unique index if not exists idx_balloon_member_id_problem_id_unique_active on balloon (member_id, problem_id) where deleted_at is null;
create index if not exists idx_balloon_contest_id on balloon (contest_id);

create table if not exists balloon_aud
(
    rev              bigint    not null,
    revtype          smallint  not null,
    id               uuid      not null,
    created_at       timestamp not null,
    updated_at       timestamp not null,
    deleted_at       timestamp,
    deleted_at_mod   boolean   not null default false,
    version          bigint    not null default 1,
    contest_id       uuid      not null,
    member_id        uuid      not null,
    problem_id       uuid      not null,
    submission_id    uuid      not null,
    delivered_at     timestamp,
    delivered_at_mod boolean   not null default false,
    primary key (rev, id),
    constraint fk_balloon_contest_id foreign key (contest_id) references contest (id),
    constraint fk_balloon_member_id foreign key (member_id) references member (id),
    constraint fk_balloon_problem_id foreign key (problem_id) references problem (id),
    constraint fk_balloon_submission_id foreign key (submission_id) references submission (id),
    constraint fk_rev foreign key (rev) references revinfo (rev)
);
