create table if not exists submission
(
    id                 uuid      not null primary key,
    created_at         timestamp not null,
    updated_at         timestamp not null,
    deleted_at         timestamp,
    version            bigint    not null default 1,
    contest_id         uuid      not null,
    member_id          uuid      not null,
    problem_id         uuid      not null,
    language           text      not null,
    status             text      not null,
    answer             text,
    recommended_answer text,
    code_id            uuid      not null,
    judging_id         uuid      not null,
    constraint fk_contest_id foreign key (contest_id) references contest (id),
    constraint fk_member_id foreign key (member_id, contest_id) references member (id, contest_id),
    constraint fk_problem_id foreign key (problem_id, contest_id) references problem (id, contest_id),
    constraint fk_code_id foreign key (code_id, contest_id) references attachment (id, contest_id)
);

create index if not exists idx_submission_contest_id_member_id on submission (contest_id, member_id);
create index if not exists idx_submission_contest_id_updated_at on submission (contest_id, updated_at);
create index if not exists idx_submission_member_problem on submission (member_id, problem_id);
create index if not exists idx_submission_problem_id on submission (problem_id);

create table if not exists submission_aud
(
    rev                    bigint    not null,
    revtype                smallint  not null,
    id                     uuid      not null,
    created_at             timestamp not null,
    updated_at             timestamp not null,
    deleted_at             timestamp,
    deleted_at_mod         boolean   not null default false,
    version                bigint    not null,
    contest_id             uuid      not null,
    member_id              uuid      not null,
    problem_id             uuid      not null,
    language               text      not null,
    status                 text      not null,
    status_mod             boolean   not null default false,
    answer                 text,
    answer_mod             boolean   not null default false,
    recommended_answer     text,
    recommended_answer_mod boolean   not null default false,
    code_id                uuid      not null,
    judging_id             uuid      not null,
    judging_id_mod         boolean   not null default false,
    primary key (rev, id),
    constraint fk_contest_id foreign key (contest_id) references contest (id),
    constraint fk_member_id foreign key (member_id) references member (id),
    constraint fk_problem_id foreign key (problem_id) references problem (id),
    constraint fk_code_id foreign key (code_id) references attachment (id),
    constraint fk_rev foreign key (rev) references revinfo (rev)
);

create table if not exists frozen_submission
(
    id                 uuid      not null primary key,
    created_at         timestamp not null,
    updated_at         timestamp not null,
    deleted_at         timestamp,
    version            bigint    not null default 1,
    contest_id         uuid      not null,
    member_id          uuid      not null,
    problem_id         uuid      not null,
    language           text      not null,
    status             text      not null,
    answer             text,
    recommended_answer text,
    code_id            uuid      not null,
    judging_id         uuid      not null,
    constraint fk_submission_id foreign key (id) references submission (id),
    constraint fk_contest_id foreign key (contest_id) references contest (id),
    constraint fk_member_id foreign key (member_id, contest_id) references member (id, contest_id),
    constraint fk_problem_id foreign key (problem_id, contest_id) references problem (id, contest_id),
    constraint fk_code_id foreign key (code_id, contest_id) references attachment (id, contest_id)
);

create index if not exists idx_frozen_submission_contest_id on frozen_submission (contest_id);
create index if not exists idx_frozen_submission_member_problem on frozen_submission (member_id, problem_id);
create index if not exists idx_frozen_submission_problem_id on frozen_submission (problem_id);
