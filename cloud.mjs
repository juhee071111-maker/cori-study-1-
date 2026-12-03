import {SUPABASE_URL,SUPABASE_KEY} from './config.js';
const base=SUPABASE_URL.trim().replace(/\/+$/,'');
const configured=base.startsWith('https://')&&!base.includes('YOUR-PROJECT')&&!!SUPABASE_KEY&&!SUPABASE_KEY.startsWith('YOUR-');
const storageKey='cori-v2-auth:'+base+':'+location.pathname.replace(/index\.html$/,'');
let auth=null, refreshPromise=null;
try{auth=JSON.parse(localStorage.getItem(storageKey)||'null')}catch{}
function store(s){auth=s;try{if(s)localStorage.setItem(storageKey,JSON.stringify(s));else localStorage.removeItem(storageKey)}catch{}}
const err=(msg,status=400,data={})=>Object.assign(new Error(msg),{status,data});
const requireConfig=()=>{if(!configured)throw err('Supabase 연결 설정이 필요합니다. config.js의 URL과 Publishable key를 입력해 주세요.')};
async function request(path,body,token,method='POST'){
 requireConfig();let res;try{res=await fetch(base+path,{method,headers:{apikey:SUPABASE_KEY,...(token?{Authorization:'Bearer '+token}:{}),...(method==='POST'?{'Content-Type':'application/json'}:{})},...(method==='POST'?{body:JSON.stringify(body??{})}:{})})}catch{throw err('인터넷 또는 Supabase 연결을 확인해 주세요.',0)}
 let d;try{d=await res.json()}catch{d={}}if(!res.ok){const m=d.msg||d.message||d.error_description||d.error||'연결 오류';throw err(m==='Invalid login credentials'?'이메일 또는 비밀번호를 확인하세요.':m==='Email not confirmed'?'이메일 인증을 먼저 완료하세요.':m,res.status,d)}return d;
}
function saveAuth(d){if(!d.access_token||!d.refresh_token)throw err('로그인 응답에 세션이 없습니다.');store({access_token:d.access_token,refresh_token:d.refresh_token,expires_at:d.expires_at||Math.floor(Date.now()/1000)+(d.expires_in||3600)})}
async function token(force=false){if(!auth)throw err('로그인이 필요합니다.',401);if(!force&&auth.expires_at>Date.now()/1000+60)return auth.access_token;if(!refreshPromise)refreshPromise=(async()=>{try{let d=await request('/auth/v1/token?grant_type=refresh_token',{refresh_token:auth.refresh_token});saveAuth(d);return auth.access_token}catch(e){if(e.status===400||e.status===401)store(null);throw e}finally{refreshPromise=null}})();return refreshPromise;}
async function rpc(path,body){let t=await token(),d;try{d=await request('/rest/v1/rpc/cori_api',{p_action:path,p_body:body??{}},t)}catch(e){if(e.status!==401)throw e;t=await token(true);d=await request('/rest/v1/rpc/cori_api',{p_action:path,p_body:body??{}},t)}if(d.error)throw err(d.error,d.status||400,d);return d;}
export async function api(path,body){requireConfig();if(path==='login'||path==='admin'||path==='register'){
 const email=String(body.name||'').trim(),password=String(body.password||'');if(path==='register'){const redirect=location.origin+location.pathname.replace(/index\.html$/,'');const d=await request('/auth/v1/signup?redirect_to='+encodeURIComponent(redirect),{email,password});if(!d.access_token)throw err('가입 요청이 완료되었습니다. 이메일 인증 링크를 누른 뒤 로그인해 주세요.');saveAuth(d)}else{const d=await request('/auth/v1/token?grant_type=password',{email,password});saveAuth(d)}
 try{let m=await rpc('me');if(path==='admin'&&!m.admin)throw err('관리자 권한이 없는 계정입니다.',403);if(path!=='admin'&&m.admin)throw err('관리자 계정은 관리자 버튼으로 입장하세요.',403);return {ok:true}}catch(e){store(null);throw e}}
 if(path==='logout'){try{await request('/auth/v1/logout',{},await token())}finally{store(null)}return {ok:true}}
 return rpc(path,body);
}
// Supabase 이메일 인증 링크의 implicit-flow 세션 처리.
const fragment=new URLSearchParams(location.hash.slice(1));if(configured&&fragment.has('access_token')&&fragment.has('refresh_token')){saveAuth({access_token:fragment.get('access_token'),refresh_token:fragment.get('refresh_token'),expires_at:Number(fragment.get('expires_at'))||undefined,expires_in:Number(fragment.get('expires_in'))||3600});history.replaceState(null,'',location.pathname+location.search)}
