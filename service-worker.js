const CACHE_NAME = "skin-master-shell-v8";
const APP_FILES = [
  "./",
  "./index.html",
  "./style.css",
  "./experience.css",
  "./script.js",
  "./manifest.webmanifest",
  "./assets/skin-master-icon.svg",
  "./assets/skin-master-192.png",
  "./assets/skin-master-512.png",
  "./assets/LeePerrySmith.glb",
  "./assets/Map-COL.jpg",
  "./assets/Infinite-Level_02_Tangent_SmoothUV.jpg",
  "./assets/Map-SPEC.jpg",
  "./assets/ATTRIBUTION.txt",
  "./assets/LeePerrySmith_License.txt"
];

self.addEventListener("install",event=>{
  event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(APP_FILES)).then(()=>self.skipWaiting()));
});

self.addEventListener("activate",event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("skin-master-")&&key!==CACHE_NAME).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});

self.addEventListener("fetch",event=>{
  const request=event.request;
  if(request.method!=="GET")return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin){
    event.respondWith(caches.open(CACHE_NAME).then(async cache=>{
      const cached=await cache.match(request);
      if(cached)return cached;
      const response=await fetch(request);
      if(response.ok&&response.type==="cors")await cache.put(request,response.clone());
      return response;
    }).catch(async error=>{
      const cached=await caches.match(request);
      if(cached)return cached;
      throw error;
    }));
    return;
  }
  if(request.mode==="navigate"){
    event.respondWith(fetch(request).then(response=>{
      if(response.ok)caches.open(CACHE_NAME).then(cache=>cache.put("./index.html",response.clone()));
      return response;
    }).catch(async error=>{
      const cached=await caches.match("./index.html");
      if(cached)return cached;
      throw error;
    }));
    return;
  }
  if(request.destination==="script"||request.destination==="style"){
    event.respondWith(fetch(request).then(response=>{
      if(response.ok)caches.open(CACHE_NAME).then(cache=>cache.put(request,response.clone()));
      return response;
    }).catch(async error=>{
      const cached=await caches.match(request);
      if(cached)return cached;
      throw error;
    }));
    return;
  }
  event.respondWith(caches.match(request).then(cached=>cached||fetch(request).then(response=>{
    if(response.ok)caches.open(CACHE_NAME).then(cache=>cache.put(request,response.clone()));
    return response;
  })));
});
