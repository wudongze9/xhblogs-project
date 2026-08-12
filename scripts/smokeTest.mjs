const base=process.env.SMOKE_BASE_URL||'http://127.0.0.1:3000';
for(const [pathname,status] of [['/',200],['/api/health/live',200],['/api/health/ready',200],['/api/test',404]]){
  const response=await fetch(`${base}${pathname}`,{redirect:'manual'});
  if(response.status!==status)throw new Error(`${pathname}: expected ${status}, got ${response.status}`);
}
const session=await fetch(`${base}/api/admin/session`,{redirect:'manual'});const sessionBody=await session.json();
if(session.status!==200||sessionBody.authenticated!==false)throw new Error('Unauthenticated admin session check failed');
console.log(JSON.stringify({event:'smoke.complete',base}));
