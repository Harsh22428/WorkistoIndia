-- Each new signup supplies at most one source code. Resolve candidate and Mitra codes
-- in the signup transaction so retries cannot take credit away from the first source.
alter table public.users add column signup_source_code varchar(32);
alter table public.candidate_profiles add column share_key uuid not null default gen_random_uuid();
create unique index candidate_share_key on public.candidate_profiles(share_key);
alter table public.candidate_profiles add column referral_priority_until timestamptz;
alter table public.candidate_profiles add column referral_resume_unlocked boolean not null default false;

create table public.candidate_share_referrals (
  id bigint generated always as identity primary key,
  sharer bigint not null references public.users(id) on delete cascade,
  referred bigint unique references public.users(id) on delete set null,
  qualified_at timestamptz,
  check (sharer <> referred)
);
create index candidate_share_referrals_sharer on public.candidate_share_referrals(sharer);
alter table public.candidate_share_referrals enable row level security;
revoke all on public.candidate_share_referrals from public, anon, authenticated;
grant select, insert, update on public.candidate_share_referrals to service_role;
grant usage on sequence public.candidate_share_referrals_id_seq to service_role;

create function public.capture_signup_source() returns trigger language plpgsql set search_path = '' as $$
declare code text := upper(trim(new.signup_source_code));
begin
  if new.role not in ('candidate','employer') then return new; end if;
  if code ~ '^C-[0-9A-F]{24}$' then
    insert into public.candidate_share_referrals(sharer,referred)
    select p.user_id,new.id from public.candidate_profiles p
    where upper(left(replace(p.share_key::text,'-',''),24))=substring(code from 3) and p.user_id<>new.id;
  elsif code ~ '^MITRA-[0-9A-F]{24}$' then
    insert into public.mitra_referrals(id,enrollment_id,referred_user_id,kind)
    select gen_random_uuid(), e.id, new.id, new.role::text from public.mitra_enrollments e
    where e.referral_key=lower(substring(code from 7)) and e.status='verified' and e.candidate_id<>new.id;
  end if;
  return new;
end;
$$;
create unique index candidate_share_public_key on public.candidate_profiles(upper(left(replace(share_key::text,'-',''),24)));
create trigger capture_signup_source after insert on public.users for each row
when (new.signup_source_code is not null) execute function public.capture_signup_source();

create function public.qualify_candidate_share() returns trigger language plpgsql set search_path = '' as $$
declare owner_id bigint; total int;
begin
  update public.candidate_share_referrals set qualified_at=now() where referred=new.user_id and qualified_at is null returning sharer into owner_id;
  if owner_id is null then return new; end if;
  perform 1 from public.candidate_profiles where user_id=owner_id for update;
  select count(*) into total from public.candidate_share_referrals where sharer=owner_id and qualified_at is not null;
  if total=1 then
    update public.candidate_profiles set boost_status=true, boost_expiry=greatest(coalesce(boost_expiry,now()),now()+interval '7 days') where user_id=owner_id;
  elsif total in (3,5) then
    update public.candidate_profiles set referral_priority_until=greatest(coalesce(referral_priority_until,now()),now()+interval '15 days'),
      referral_resume_unlocked=(referral_resume_unlocked or total=5) where user_id=owner_id;
  end if;
  return new;
end;
$$;
create trigger qualify_candidate_share after insert or update of profile_score on public.candidate_profiles
for each row when (new.profile_score >= 80) execute function public.qualify_candidate_share();

create function public.apply_candidate_share_priority() returns trigger language plpgsql set search_path = '' as $$
begin
  if exists(select 1 from public.candidate_profiles where user_id=new.candidate_id and referral_priority_until>now()) then new.priority=true; end if;
  return new;
end;
$$;
create trigger candidate_share_priority before insert on public.applications for each row execute function public.apply_candidate_share_priority();

create function public.award_employer_plan_referral(p_employer bigint) returns void language plpgsql set search_path = '' as $$
declare emp public.employers%rowtype;
begin
  select * into emp from public.employers where id=p_employer for update;
  if emp.referred_by_employer is null or emp.referral_qualified or emp.referred_by_employer=emp.id then return; end if;
  if exists(select 1 from public.mitra_referrals where referred_user_id=emp.user_id)
    or exists(select 1 from public.candidate_share_referrals where referred=emp.user_id) then return; end if;
  insert into public.employer_referrals(referrer_employer_id,referred_employer_id,credits_awarded)
    values(emp.referred_by_employer,emp.id,10) on conflict(referred_employer_id) do nothing;
  if found then update public.employers set referral_credits=referral_credits+10 where id=emp.referred_by_employer; end if;
  update public.employers set referral_qualified=true where id=emp.id;
end;
$$;
revoke all on function public.award_employer_plan_referral(bigint) from public, anon, authenticated;
grant execute on function public.award_employer_plan_referral(bigint) to service_role;

create function public.check_mitra_placement_scope() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.placement_id is not null and exists (
    select 1 from public.applications a join public.jobs j on j.id=a.job_id
    where a.id=new.placement_id and (j.job_type='contract' or j.work_mode='wfh')
  ) then raise exception 'Mitra placement awards exclude contract and remote jobs' using errcode='23514'; end if;
  return new;
end;
$$;
create trigger mitra_placement_scope before insert or update of placement_id on public.mitra_awards for each row execute function public.check_mitra_placement_scope();
