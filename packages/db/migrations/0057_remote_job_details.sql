-- Historical WFH listings remain readable. The first remote-specific change requires complete answers.
alter table jobs add column remote_details jsonb;
alter table jobs add constraint jobs_remote_details_mode check (
  remote_details is null or (
    work_mode = 'wfh' and jsonb_typeof(remote_details) = 'object' and
    remote_details ?& array['region','schedule','equipment','provider','tracking','training','visits']
  )
);

create function check_remote_job_details() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.work_mode = 'wfh' and new.remote_details is null then
    if tg_op = 'INSERT' then
      raise exception 'Complete the work from home requirements' using errcode = '23514';
    elsif old.work_mode is distinct from new.work_mode or old.remote_details is distinct from new.remote_details then
      raise exception 'Complete the work from home requirements' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

create trigger jobs_require_remote_details before insert or update of work_mode, remote_details on jobs
for each row execute function check_remote_job_details();
