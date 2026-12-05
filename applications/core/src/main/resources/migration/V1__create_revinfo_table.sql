create table if not exists revinfo
(
    rev         bigint primary key,
    "timestamp" timestamp not null,
    member_id   uuid,
    ip          text,
    trace_id    text
);

create sequence if not exists revinfo_seq increment by 50;
