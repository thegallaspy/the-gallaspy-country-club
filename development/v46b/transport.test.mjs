import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkTransportConfig,authorizedIngress} from './transport.mjs';
const env={GALLASPY_V46B_CHECKOUT:'1',GALLASPY_V46B_HTTPS_ORIGIN:'https://test.tailnet-name.ts.net:8443',
 GALLASPY_V46B_TAILNET_LOGIN:'tester@example.test',GALLASPY_V46B_PEER_IPS:'100.64.0.5,fd7a:115c:a1e0::5',GALLASPY_V46B_SQUARE_APPLICATION_ID:'sandbox-sq0idb-test'};
const cfg=checkTransportConfig(env);
const request={socket:{remoteAddress:'127.0.0.1'},method:'POST',headers:{host:cfg.host,'x-forwarded-host':cfg.host,'x-forwarded-proto':'https','x-forwarded-for':'100.64.0.5','tailscale-user-login':cfg.login}};
test('only exact explicitly configured private TLS origin and sandbox app',()=>{
 for(const [key,value] of [['GALLASPY_V46B_CHECKOUT','0'],['GALLASPY_V46B_HTTPS_ORIGIN','http://test.tailnet-name.ts.net:8443'],
 ['GALLASPY_V46B_HTTPS_ORIGIN','https://test.tailnet-name.ts.net:8443/other'],['GALLASPY_V46B_HTTPS_ORIGIN','https://example.com:8443'],
 ['GALLASPY_V46B_SQUARE_APPLICATION_ID','sq0idp-live'],['GALLASPY_V46B_PEER_IPS','192.168.1.2']])assert.throws(()=>checkTransportConfig({...env,[key]:value}));
});
test('loopback authenticated Serve, HTTPS, exact selected device; rejects Funnel, wrong peer, HTTP and browser requests',()=>{
 assert.equal(authorizedIngress(request,cfg),true);
 assert.equal(authorizedIngress({...request,headers:{...request.headers,host:'127.0.0.1:8092'}},cfg),true);
 for(const headers of [{...request.headers,'tailscale-user-login':undefined},{...request.headers,'tailscale-user-login':'other@example.test'},
 {...request.headers,'x-forwarded-for':'100.64.0.6'},{...request.headers,'x-forwarded-proto':'http'},
 {...request.headers,'x-forwarded-for':'100.64.0.5, 100.64.0.6'},{...request.headers,host:'localhost:8092'},
 {...request.headers,origin:'https://test.tailnet-name.ts.net:8443'},{...request.headers,cookie:'x=y'}]){
  assert.equal(authorizedIngress({...request,headers},cfg),false);
 }
 assert.equal(authorizedIngress({...request,socket:{remoteAddress:'192.168.1.2'}},cfg),false);
 assert.equal(authorizedIngress({...request,method:'GET'},cfg),false);
});
