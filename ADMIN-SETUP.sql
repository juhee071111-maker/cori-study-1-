-- 먼저 Supabase Authentication > Users에서 관리자 이메일 계정을 생성하세요.
-- 아래 YOUR-ADMIN-EMAIL@example.com 을 실제 관리자 이메일로 바꾸고 SQL Editor에서 실행.
-- 관리자 권한은 비밀번호가 아닌 서버의 계정 UUID로 확인합니다.
insert into cori_private.admins(uid)
select id from auth.users where lower(email)=lower('YOUR-ADMIN-EMAIL@example.com')
on conflict(uid) do nothing;
select a.uid, u.email from cori_private.admins a join auth.users u on u.id=a.uid;
