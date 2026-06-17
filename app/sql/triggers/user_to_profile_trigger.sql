drop function if exists public.handle_new_user() cascade;

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if new.raw_app_meta_data is not null then
        if new.raw_app_meta_data ? 'provider' AND new.raw_app_meta_data ->> 'provider' = 'email' then
            if new.raw_user_meta_data ? 'provider' AND new.raw_user_meta_data ->> 'provider' = 'naver' then
                -- 닉네임/실명은 profile-setup 에서 확정. 여기선 안전한 placeholder 만 생성:
                -- nickname=항상 non-null & 충돌 없는 난수, username=소셜 실명(없으면 Anonymous)
                insert into public.profiles (profile_id, username, nickname, avatar)
                values (new.id, coalesce(new.raw_user_meta_data ->> 'name', 'Anonymous'), 'user_' || substr(md5(random()::text), 1, 12), new.raw_user_meta_data ->> 'profile_image');
            elsif new.raw_user_meta_data ? 'role' AND new.raw_user_meta_data ->> 'role' = 'seller' then
                insert into public.profiles (profile_id, nickname, username, role)
                values (
                    new.id, 
                    coalesce(
                        new.raw_user_meta_data ->> 'nickname',
                        new.raw_user_meta_data ->> 'username',
                        substr(md5(new.id::text), 1, 8)),
                    new.raw_user_meta_data ->> 'username', 
                    (new.raw_user_meta_data ->> 'role')::public.role
                );
            else
                if new.raw_user_meta_data ? 'nickname' then
                    insert into public.profiles (profile_id, nickname, username)
                    values (new.id, new.raw_user_meta_data ->> 'nickname', coalesce(new.raw_user_meta_data ->> 'username', new.raw_user_meta_data ->> 'nickname'));
                else
                    insert into public.profiles (profile_id, nickname, username)
                    values (new.id, 'mr.' || substr(md5(random()::text), 1, 8), 'Anonymous');
                end if;
            end if;
        end if;

        if new.raw_app_meta_data ? 'provider' AND new.raw_app_meta_data ->> 'provider' = 'kakao' then
            insert into public.profiles (profile_id, username, nickname, avatar)
            values (new.id, coalesce(new.raw_user_meta_data ->> 'name', 'Anonymous'), 'user_' || substr(md5(random()::text), 1, 12), new.raw_user_meta_data ->> 'avatar_url');
        end if;

        if new.raw_app_meta_data ? 'provider' AND new.raw_app_meta_data ->> 'provider' = 'google' then
            insert into public.profiles (profile_id, username, nickname, avatar)
            values (new.id, coalesce(new.raw_user_meta_data ->> 'name', 'Anonymous'), 'user_' || substr(md5(random()::text), 1, 12), new.raw_user_meta_data ->> 'avatar_url');
        end if;

        if new.raw_app_meta_data ? 'provider' AND new.raw_app_meta_data ->> 'provider' = 'apple' then
            insert into public.profiles (profile_id, username, nickname, avatar)
            values (
                new.id,
                coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1), 'Anonymous'),
                'user_' || substr(md5(random()::text), 1, 12),
                new.raw_user_meta_data ->> 'picture'
            );
        end if;
    end if;
    return new;
end;
$$;

create trigger user_to_profile_trigger
after insert on auth.users
for each row execute function public.handle_new_user();
