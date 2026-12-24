// Only trusted Tailscale Serve proxies may reach this checkout. Loopback is the
// trust boundary, with exact HTTPS host, identity and pairing authorization.
// Serve strips incoming identity headers and does not supply them for Funnel.
import {isIP} from 'node:net';
function tailIP(ip){
 const n=ip.split('.').map(Number);
 return (isIP(ip)===4&&n[0]===100&&n[1]>=64&&n[1]<=127)||
   (isIP(ip)===6&&ip.toLowerCase().startsWith('fd7a:115c:a1e0:'));
}
export const secureOriginPattern=/^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.ts\.net:8443$/;
export function checkTransportConfig(env){
 const origin=env.GALLASPY_V46B_HTTPS_ORIGIN;
 const login=env.GALLASPY_V46B_TAILNET_LOGIN;
 const ips=(env.GALLASPY_V46B_PEER_IPS??'').split(',');
 const applicationId=env.GALLASPY_V46B_SQUARE_APPLICATION_ID;
 if(env.GALLASPY_V46B_CHECKOUT!=='1'||!secureOriginPattern.test(origin??'')||
   !ips.length||ips.length>2||!ips.every(tailIP)||typeof login!=='string'||!login.trim()||login!==login.trim()||login.length>254||/\s/.test(login)||
   !/^sandbox-sq0idb-[A-Za-z0-9_-]+$/.test(applicationId??'')) throw new Error('secure_checkout_configuration_required');
 return {origin,login,ips,applicationId,host:new URL(origin).host};
}
export function authorizedIngress(req,config){
 const h=req.headers;
 return req.socket.remoteAddress==='127.0.0.1'&&req.method==='POST'&&
   (h.host===config.host||h.host==='127.0.0.1:8092')&&h['x-forwarded-host']===config.host&&h['x-forwarded-proto']==='https'&&
   typeof h['x-forwarded-for']==='string'&&config.ips.includes(h['x-forwarded-for'])&&
   h['tailscale-user-login']===config.login&&!h.origin&&!h.cookie;
}
