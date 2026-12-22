/**
 * Отдельный локальный smoke-тест экранов веб-клиента с Fastify и PGlite в памяти.
 * Вынесен из общего `pnpm test`, чтобы не ломать офлайн-окружения без `jsdom`.
 * Перед запуском установите `jsdom` (при доступе к npm registry):
 *   pnpm --filter @vitrina/web add -D jsdom@26.1.0
 * Запуск:
 *   pnpm --filter @vitrina/web smoke
 */
import React from "react";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
process.env.VITRINA_TEST="1";
const {buildApp}=await import("../api/src/app.ts");
const app=await buildApp({databaseUrl:"memory://",logger:false});
const dom=new JSDOM("<!doctype html><div id='root'></div>",{url:"http://localhost:3000/",pretendToBeVisual:true});
const w=dom.window;
for(const key of ["window","document","location","history","navigator","self","HTMLInputElement","HTMLElement","HTMLSelectElement","Element","Node","MouseEvent","Event","CustomEvent","localStorage","sessionStorage","MutationObserver","FormData","requestAnimationFrame","cancelAnimationFrame","getComputedStyle","HTMLFormElement","HTMLTextAreaElement","SVGElement","HTMLDialogElement","KeyboardEvent"])Object.defineProperty(globalThis,key,{value:w[key],configurable:true,writable:true});
globalThis.React=React;
w.scrollTo=()=>{};w.confirm=()=>true;
w.HTMLElement.prototype.scrollIntoView=()=>{};
w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
w.HTMLDialogElement.prototype.close=function(){this.open=false};
w.ResizeObserver=globalThis.ResizeObserver=class{observe(){}unobserve(){}disconnect(){}};
w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}});
const cookies=new Map();
const failed=[];
let action="",themeId="",slug="";
const router={prefetch(){},push(url){action=url},replace(url){action=url},refresh(){},back(){}};
globalThis.fetch=w.fetch=async(url,opt={})=>{
 const u=new URL(url,w.location.origin);
 if(!u.pathname.startsWith("/api/"))return new Response("{}");
 const headers={...Object.fromEntries(new Headers(opt.headers)),origin:w.location.origin,cookie:[...cookies].map(([k,v])=>k+"="+v).join("; ")};
 const res=await app.inject({method:opt.method??"GET",url:u.pathname+u.search,headers,payload:opt.body??undefined});
 for(const c of res.cookies){if(!c.value)cookies.delete(c.name);else cookies.set(c.name,c.value)}
 if(res.statusCode>=400&& ![401].includes(res.statusCode))failed.push([u.pathname,res.statusCode,res.body.slice(0,190)]);
 if(u.pathname==="/api/stores"&&res.statusCode===201){themeId=res.json().theme.id;slug=res.json().store.slug}
 return new Response(res.statusCode===204?null:res.body,{status:res.statusCode,headers:{"content-type":res.headers["content-type"]??"application/json"}});
};
const {createRoot}=await import("react-dom/client");
const {AppRouterContext}=await import("next/dist/shared/lib/app-router-context.shared-runtime.js");
const {SearchParamsContext,PathnameContext,PathParamsContext}=await import("next/dist/shared/lib/hooks-client-context.shared-runtime.js");
const {AuthProvider}=await import("./src/lib/auth-context");
const {ToastProvider}=await import("./src/components/ui");
const Admin=(await import("./src/app/admin/layout")).default;
const Shop=(await import("./src/app/s/[slug]/layout")).default;
const el=document.querySelector("#root")!;
const root=createRoot(el,{onUncaughtError:e=>{failed.push(String(e));console.error(e)}});
const pause=(t=120)=>new Promise(r=>setTimeout(r,t));
const get=s=>document.querySelector(s);
const fill=async(s,v)=>{const node=get(s);assert.ok(node,s);Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype,"value").set.call(node,v);node.dispatchEvent(new w.Event("input",{bubbles:true}));await pause(12)};
const submit=async()=>{get("form").dispatchEvent(new w.Event("submit",{bubbles:true,cancelable:true}));await pause(340)};
async function go(page,url=page){
 action="";history.replaceState({},"",url);
 const Screen=(await import("./src/app"+page+"/page.tsx")).default;
 const view=page==='/themes'?await Screen({searchParams:Promise.resolve({})}):<Screen/>;
 const params={themeId,slug};
 const Shell=page.startsWith("/admin")?Admin:page.startsWith("/s/")?Shop:React.Fragment;
 root.render(<AppRouterContext.Provider value={router}><SearchParamsContext.Provider value={new URLSearchParams(location.search)}><PathnameContext.Provider value={location.pathname}><PathParamsContext.Provider value={params}><AuthProvider><ToastProvider><Shell key={url}>{view}</Shell></ToastProvider></AuthProvider></PathParamsContext.Provider></PathnameContext.Provider></SearchParamsContext.Provider></AppRouterContext.Provider>);
 await pause(200);
 console.log(url,el.textContent?.length,el.querySelector("main h1, main h2, h1")?.textContent??el.textContent?.slice(-80));
 assert.ok(el.textContent?.length>35,page);
}
try{
 await go("","/");await go("/themes");await go("/pricing");
 await go("/auth/register","/auth/register?theme=botanika");
 await fill("[name=fullName]","Елена Смирнова");await fill("[name=email]","tester@example.org");await fill("[name=password]","TestPassword123!");
 await submit();assert.equal(action,"/onboarding?theme=botanika",el.textContent);
 await go("/onboarding",action);
 await fill(".setup input","Линия");
 await submit();assert.ok(el.textContent?.includes("Шаг 2"),el.textContent);
 await submit();assert.ok(slug,el.textContent);assert.equal(action,"/admin");
 await go("/admin");assert.match(el.textContent!,/Запуск магазина/);
 for (const section of ["products","orders","collections","customers","marketing","analytics","themes","content","delivery","payments","billing","settings","imports","staff"])await go("/admin/"+section);
 await go("/admin/products","/admin/products?create=1");assert.ok(get('[role="dialog"]'));
 await go("/admin/themes/[themeId]/editor","/admin/themes/"+themeId+"/editor");
 await go("/s/[slug]","/s/"+slug);assert.ok(el.textContent?.includes("Предпросмотр"));
 await go("/s/[slug]/catalog","/s/"+slug+"/catalog");
 await go("/s/[slug]/checkout","/s/"+slug+"/checkout");
 assert.deepEqual(failed,[]);
 console.log("all screens passed");
}finally{
 console.log({failed});root.unmount();w.close();await app.close()
}

