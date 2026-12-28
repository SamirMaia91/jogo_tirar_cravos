import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshSurfaceSampler } from "three/addons/math/MeshSurfaceSampler.js";

const $ = id => document.getElementById(id);
const WORLD_UNITS_TO_MM=50;
const root=$("threeRoot"), sceneWrap=$("sceneWrap"),homeScene=$("homeScene");
let scene,camera,renderer,controls,raycaster,mouse,faceGroup,skinMat,faceSampler,faceSurfaceToGroup,faceNormalToGroup;
let pores=[],plugs=[],collected=[],spots=[],particles=[],selected=null;
let step="steam",tool="pusher",style="3d",guest="rocky",touchMode=false,cozyMode=false;
let steamProgress=0,careProgress=0,score=0,longest=0,sessionStart=0,sessionElapsed=0,timerSegmentStart=0,timer=null;
let isExtracting=false,pointerDown=false,lastPoint=null,toolPressOrigin=null,activeGesturePlug=null,wipeCount=0,wipeSoundPlayed=false,activePads=new Set(),toastTimer,steamArmed=false,activeToolPointerId=null;
let beforeShot=null,soundEnabled=true,soundVolume=.45,audioContext=null,masterGain=null,steamPuffTexture=null,challengeActive=false,challengeComplete=false,leaderboardSaved=false;
let adjust={skinTone:62,poreSize:58,oil:72,density:170,plugDark:78,plugLength:66,hardness:66};
const defaults={...adjust};
const toolData={
 pusher:{name:"Empurrador",hint:"Pressione ao lado do cravo e segure para espremer; deslize para o próximo.",speed:.25,pressure:1,precision:1.0},
 scraper:{name:"Raspador",hint:"Passe a lâmina sobre os cravos: eles saem assim que você raspa.",speed:.18,pressure:.75,precision:.85},
 vacuum:{name:"Vácuo",hint:"Segure sobre um cravo para a sucção puxá-lo para dentro.",speed:.43,pressure:1.25,precision:.9},
 tweezers:{name:"Pinça",hint:"Toque no cravo e puxe o dedo para cima para pinçar e retirar.",speed:.30,pressure:.6,precision:1.35},
 strip:{name:"Adesivo",hint:"Toque ou arraste sobre a região; a faixa remove um grupo próximo.",speed:.8,pressure:1.1,precision:.7},
 tissue:{name:"Lenço",hint:"Arraste sobre a pele para limpar apenas os resíduos tocados.",speed:.55,pressure:.25,precision:.6}
};
const toolArtwork={
 pusher:'<svg viewBox="0 0 80 80"><path d="M22 66 53 24" stroke="#71808a" stroke-width="7" stroke-linecap="round"/><path d="M53 24 61 14" stroke="#c1cbd0" stroke-width="5" stroke-linecap="round"/><circle cx="64" cy="11" r="8" fill="none" stroke="#82929b" stroke-width="4"/></svg>',
 scraper:'<svg viewBox="0 0 80 80"><path d="m22 66 30-35" stroke="#78868c" stroke-width="9" stroke-linecap="round"/><path d="m47 33 12-15 9 8-12 15z" fill="#d9e0df" stroke="#7d898a" stroke-width="2"/><path d="m58 18 10 8" stroke="#fff" stroke-width="2"/></svg>',
 vacuum:'<svg viewBox="0 0 80 80"><path d="m22 65 28-35" stroke="#829098" stroke-width="11" stroke-linecap="round"/><path d="m48 33 14-17 10 8-13 17z" fill="#c7d4d7" stroke="#718189" stroke-width="3"/><path d="m59 15 13 10" stroke="#fff" stroke-width="2"/></svg>',
 tweezers:'<svg viewBox="0 0 80 80"><path d="m24 66 30-41M39 68l17-43" stroke="#9ba8ac" stroke-width="5" stroke-linecap="round"/><path d="m54 25 8-11m-6 12 13-7" stroke="#dce4e4" stroke-width="3" stroke-linecap="round"/></svg>',
 strip:'<svg viewBox="0 0 80 80"><path d="m19 51 24-31 23 18-25 31z" fill="#383735" stroke="#171716" stroke-width="3"/><path d="m25 50 16-21m4 31 16-20" stroke="#77716b" stroke-width="2" stroke-linecap="round"/></svg>',
 tissue:'<svg viewBox="0 0 80 80"><path d="m18 48 11-27 35 10-7 32-35-4z" fill="#fffdf8" stroke="#c9c4bd" stroke-width="3"/><path d="m29 21 7 28 28-18M25 59l24-10" fill="none" stroke="#ded8cf" stroke-width="2"/></svg>'
};
const guests={
 rocky:{name:"ROCKY",desc:"Zona T oleosa, com cravos escuros e alguns poros profundos.",color:0xfff0e8,count:58,dark:0x201817},
 momo:{name:"MOMO",desc:"Filamentos sebáceos claros e macios, distribuídos pelo nariz.",color:0xfff7f1,count:78,dark:0x9b7668},
 luna:{name:"LUNA",desc:"Pele delicada, poros menores e cravos discretos nas asas nasais.",color:0xffeae2,count:42,dark:0x67433c}
};
init().catch(error=>{
 console.error("Não foi possível carregar o modelo facial 3D.",error);
 const loading=$("loading");loading.replaceChildren(document.createTextNode("Não foi possível carregar o modelo 3D. Verifique os arquivos e recarregue a página."));loading.classList.remove("hide");
});

async function init(){
 homeScene.appendChild(root);
 scene=new THREE.Scene();scene.background=new THREE.Color("#f0e2d7");
 camera=new THREE.PerspectiveCamera(34,1,.1,100);camera.position.set(0,.35,4.45);
 renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
 const mobileLayout=window.matchMedia("(max-width: 760px)").matches;
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,mobileLayout?1.5:2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;root.appendChild(renderer.domElement);
 renderer.domElement.tabIndex=0;renderer.domElement.setAttribute("aria-label","Cena 3D do rosto. Use as setas para girar e mais ou menos para aproximar.");
 controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.065;controls.enablePan=false;controls.minDistance=3.1;controls.maxDistance=8;controls.minPolarAngle=.55;controls.maxPolarAngle=2.45;
 controls.target.set(0,.35,0);
 scene.add(new THREE.HemisphereLight(0xffeee4,0x62544d,1.35));
 const key=new THREE.DirectionalLight(0xffeadc,2.1);key.position.set(-3,4,5);scene.add(key);
 const fill=new THREE.DirectionalLight(0xd8d7dc,.7);fill.position.set(4,1,3);scene.add(fill);
 const rim=new THREE.PointLight(0xffc7aa,8,10);rim.position.set(0,-1.5,2.5);scene.add(rim);
 raycaster=new THREE.Raycaster();mouse=new THREE.Vector2();
 await buildFace();bind();resize();window.addEventListener("resize",resize);  renderer.domElement.addEventListener("pointerdown",onToolPointerCapture,true);renderer.domElement.addEventListener("pointerdown",onDown);renderer.domElement.addEventListener("pointermove",onMove);renderer.domElement.addEventListener("pointerup",onUp);renderer.domElement.addEventListener("pointercancel",onUp);
 window.addEventListener("pointerup",onUp);window.addEventListener("pointercancel",onUp);
 setGuest("rocky");setStep("steam");$("loading").classList.add("hide");animate();updateStats();updateSoundButtons();updateCozyModeButton();
 renderer.domElement.addEventListener("keydown",onSceneKey);
 renderer.domElement.addEventListener("webglcontextlost",event=>{event.preventDefault();toast("A cena 3D foi pausada pelo navegador. Recarregue a página para continuar.")});
}
async function buildFace(){
 const loader=new GLTFLoader(),textureLoader=new THREE.TextureLoader();
 const [gltf,colorMap,normalMap,specularMap]=await Promise.all([
  loader.loadAsync("./assets/LeePerrySmith.glb"),
  textureLoader.loadAsync("./assets/Map-COL.jpg"),
  textureLoader.loadAsync("./assets/Infinite-Level_02_Tangent_SmoothUV.jpg"),
  textureLoader.loadAsync("./assets/Map-SPEC.jpg")
 ]);
 colorMap.colorSpace=THREE.SRGBColorSpace;
 const anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 [colorMap,normalMap,specularMap].forEach(texture=>{texture.anisotropy=anisotropy});
 skinMat=new THREE.MeshPhysicalMaterial({color:guests.rocky.color,map:colorMap,normalMap,normalScale:new THREE.Vector2(.45,.45),specularIntensityMap:specularMap,specularIntensity:.28,roughness:.72,metalness:0,clearcoat:.04,clearcoatRoughness:.8});
 faceGroup=new THREE.Group();scene.add(faceGroup);
 const headMeshes=[];gltf.scene.traverse(object=>{if(object.isMesh)headMeshes.push(object)});
 if(!headMeshes.length)throw new Error("O arquivo 3D não contém malha de rosto.");
 const model=new THREE.Group();headMeshes.forEach(mesh=>{mesh.material=skinMat;model.add(mesh)});faceGroup.add(model);
 const bounds=new THREE.Box3().setFromObject(model),center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());
 const scale=3.2/size.y;model.scale.setScalar(scale);model.position.set(-center.x*scale,.05-center.y*scale,-.62-center.z*scale);model.updateMatrixWorld(true);faceGroup.updateMatrixWorld(true);
 faceSurfaceToGroup=new THREE.Matrix4().copy(faceGroup.matrixWorld).invert().multiply(headMeshes[0].matrixWorld);
 faceNormalToGroup=new THREE.Matrix3().getNormalMatrix(faceSurfaceToGroup);
 faceSampler=new MeshSurfaceSampler(headMeshes[0]).build();
}
function sampleFaceSurface(region){
 const localPoint=new THREE.Vector3(),localNormal=new THREE.Vector3();
 for(let attempt=0;attempt<120;attempt++){
  faceSampler.sample(localPoint,localNormal);
  const point=localPoint.clone().applyMatrix4(faceSurfaceToGroup),normal=localNormal.clone().applyMatrix3(faceNormalToGroup).normalize();
  if(normal.z<.6||point.y<.25||point.y>.72)continue;
  const absX=Math.abs(point.x);
  if(absX>.72)continue;
  if(region==="nose"&&(absX>.26||point.y<.3||point.y>.58))continue;
  if(region==="cheeks"&&(absX<.38||point.y<.18||point.y>.4))continue;
  if(region==="front"&&(absX<.38||point.y<.18||point.y>.4))continue;
  point.addScaledVector(normal,.012);return{point,normal};
 }
 return null;
}
function addPore(point,surfaceNormal,size){
 const pore=new THREE.Mesh(new THREE.SphereGeometry(size,10,8),new THREE.MeshStandardMaterial({color:0x8f5c58,roughness:.96}));
 pore.position.copy(point);pore.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),surfaceNormal);pore.scale.set(1,.8,.2);faceGroup.add(pore);pores.push(pore);
}
function createPores(){
 clearDetails();const total=Number(adjust.density);const n=Math.round(total*(guest==="rocky"?.34:guest==="momo"?.42:.23));
 for(let i=0;i<total;i++){
  const size=.006+(adjust.poreSize/100)*.013;
  const surface=sampleFaceSurface(Math.random()<.55?"nose":"front")||sampleFaceSurface("front");
  if(surface)addPore(surface.point,surface.normal,size);
 }
 const facePlugCount=Math.max(12,Math.round(n*.3));
 const addSamples=(count,region,minDistance,sizeScale,startIndex)=>{
  const samples=[];for(let attempt=0;attempt<count*80&&samples.length<count;attempt++){
   const surface=sampleFaceSurface(region);
   if(surface&&samples.every(sample=>sample.point.distanceTo(surface.point)>minDistance))samples.push(surface);
  }
  for(let attempt=0;attempt<count*50&&samples.length<count;attempt++){
   const surface=sampleFaceSurface("front");
   if(surface&&samples.every(sample=>sample.point.distanceTo(surface.point)>minDistance*.7))samples.push(surface);
  }
  samples.forEach((surface,index)=>addPlugAt(surface.point,surface.normal,startIndex+index,sizeScale));
 };
 addSamples(n,"nose",.045,1,0);addSamples(facePlugCount,"cheeks",.1,.7,n);
 updateStats();
}
function addPlugAt(position,surfaceNormal,i,sizeScale){
 const group=new THREE.Group();group.position.copy(position);group.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),surfaceNormal);
 const base=(.012+Math.random()*.012+(adjust.plugLength/100)*.014)*sizeScale;
 const dark=adjust.plugDark/100;
 const col=guest==="momo"?0xa47b6b:guest==="luna"?0x65463e:guests[guest].dark;
 const rim=new THREE.Mesh(new THREE.SphereGeometry(base*1.55,14,10),new THREE.MeshStandardMaterial({color:0x9f6862,roughness:.95}));
 rim.scale.set(1,1,.25);group.add(rim);
 const plugMat=new THREE.MeshStandardMaterial({color:col,roughness:.64,metalness:.02});
 const plug=new THREE.Mesh(new THREE.SphereGeometry(base,18,14),plugMat);plug.scale.set(.8,.8,.82);plug.position.z=base*.3;group.add(plug);
 // A curved, tapered plug stem creates a visible extraction silhouette.
 const stem=new THREE.Mesh(new THREE.CylinderGeometry(base*.18,base*.48,base*2.1,10),plugMat);stem.rotation.x=Math.PI/2;stem.position.z=base*.9;stem.visible=false;group.add(stem);
 group.userData={index:i,progress:0,base,plug,rim,stem,removed:false,hardness:adjust.hardness/100,length:base*2.1};faceGroup.add(group);plugs.push(group);
}
function clearDetails(){
 [...pores,...plugs,...spots].forEach(o=>{o.parent?.remove(o);o.traverse?.(x=>{x.geometry?.dispose();if(x.material?.dispose)x.material.dispose()})});
 particles.forEach(p=>{faceGroup.remove(p.mesh);p.mesh.geometry.dispose();p.mesh.material.dispose()});
 pores=[];plugs=[];spots=[];particles=[];selected=null;collected=[];renderSpecimen();
}
function setGuest(name){
 guest=name;$("guestName").textContent=guests[name].name;$("guestDescription").textContent=guests[name].desc;
 $("homeDescription").textContent=guests[name].desc;
 document.querySelectorAll(".home-guest").forEach(b=>b.classList.toggle("active",b.dataset.homeGuest===name));
 document.querySelectorAll(".guest-option").forEach(b=>b.classList.toggle("active",b.dataset.guest===name));
 skinMat.color.setHex(guests[name].color);createPores();updateStats();
}
function bind(){
 document.querySelectorAll(".home-guest").forEach(b=>b.onclick=()=>setGuest(b.dataset.homeGuest));
 $("homeStart").onclick=()=>startGame(false);$("homeChallenge").onclick=()=>startGame(true);
 $("homeAlbum").onclick=openAlbum;$("homeGuide").onclick=()=>openModal("guideModal");$("homeLeaderboard").onclick=openLeaderboard;
 $("homeSound").onclick=toggleSound;$("soundBtn").onclick=toggleSound;
 $("guideBtn").setAttribute("aria-label","Abrir guia");$("panelToggle").setAttribute("aria-label","Mostrar mais detalhes");
 $("panelToggle").onclick=()=>{const panel=document.querySelector(".side-column");const expanded=panel.classList.toggle("expanded");$("panelToggle").setAttribute("aria-expanded",String(expanded));$("panelToggle").setAttribute("aria-label",expanded?"Ocultar detalhes":"Mostrar mais detalhes");$("panelToggle").textContent=expanded?"Menos detalhes":"Mais detalhes"};
 document.querySelectorAll(".guest-option").forEach(b=>b.onclick=()=>{if(step!=="steam"){toast("Escolha o modelo antes de começar a sessão.");return}setGuest(b.dataset.guest)});
 $("randomGuest").onclick=()=>setGuest(["rocky","momo","luna"][Math.floor(Math.random()*3)]);
 document.querySelectorAll(".dock-tool").forEach(b=>b.onclick=()=>chooseTool(b.dataset.tool));
 document.querySelectorAll(".step").forEach(b=>b.onclick=()=>{const target=b.dataset.step;if(target==="steam"||target==="extract"&&steamProgress>=100||target==="aftercare"&&step==="aftercare"||target==="result"&&step==="result")setStep(target)});
 document.querySelectorAll(".camera-btn").forEach(b=>b.onclick=()=>cameraPreset(b.dataset.camera));
 document.querySelectorAll(".style-switch button").forEach(b=>b.onclick=()=>setStyle(b.dataset.style));
 $("steamBtn").onclick=runSteam;$("skipSteam").onclick=()=>{steamProgress=100;setStep("extract")};
 $("nextAftercare").onclick=()=>{if(!cozyMode&&cleanPct()<40){toast("Remova pelo menos 40% dos cravos ou escolha Pular etapa.");return}setStep("aftercare")};
 $("skipExtraction").onclick=()=>{if(step==="extract"){setStep("aftercare");toast(`${plugs.filter(p=>p.userData.removed).length} cravos removidos antes do pós-cuidado.`)}};
 $("tonerBtn").onclick=()=>applyCare("toner");$("maskBtn").onclick=()=>applyCare("mask");
 $("touchModeBtn").onclick=toggleTouch;$("squeezeLeft").addEventListener("pointerdown",e=>padDown(e,"L"));$("squeezeRight").addEventListener("pointerdown",e=>padDown(e,"R"));
 ["squeezeLeft","squeezeRight"].forEach(id=>{const el=$(id);el.addEventListener("pointerup",padUp);el.addEventListener("pointercancel",padUp);el.addEventListener("lostpointercapture",padUp)});
 $("zoomIn").onclick=()=>zoom(.85);$("zoomOut").onclick=()=>zoom(1.18);
 $("adjustBtn").onclick=()=>{const panel=document.querySelector(".side-column");panel.classList.add("expanded");$("panelToggle").setAttribute("aria-expanded","true");$("panelToggle").setAttribute("aria-label","Ocultar detalhes");$("panelToggle").textContent="Menos detalhes";$("adjustPanel").classList.toggle("hidden")};$("closeAdjust").onclick=()=>$("adjustPanel").classList.add("hidden");
 $("cozyModeBtn").onclick=toggleCozyMode;
 $("soundVolume").oninput=()=>{soundVolume=Number($("soundVolume").value)/100;$("soundVolumeValue").textContent=$("soundVolume").value+"%";updateAudioGain()};
 document.querySelectorAll("#sliders input").forEach(input=>input.oninput=()=>{adjust[input.dataset.param]=Number(input.value);if(input.dataset.param==="skinTone")skinMat.color.setHSL(.04,.38,.58+Number(input.value)/500)});
 $("refillBtn").onclick=()=>{createPores();toast("Poros recriados com os ajustes.")};
 $("resetAdjust").onclick=()=>{adjust={...defaults};document.querySelectorAll("#sliders input").forEach(i=>i.value=adjust[i.dataset.param]);skinMat.color.setHex(guests[guest].color);createPores()};
 $("inspectTissue").onclick=showSpecimen;$("openAlbum").onclick=openAlbum;$("albumBtn").onclick=openAlbum;
 $("leaderboardLink").onclick=openLeaderboard;
 $("finishBtn").onclick=finishSession;$("saveAlbum").onclick=saveAlbum;$("playAgain").onclick=()=>{closeModal("resultModal");newRound()};
 $("guideBtn").onclick=()=>openModal("guideModal");
 $("fullscreenBtn").onclick=()=>{if(document.fullscreenElement)document.exitFullscreen?.();else $("sceneWrap").requestFullscreen?.()};
 document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>closeModal(b.dataset.close));
 $("stageToast").addEventListener("click",()=>{});
}
function startGame(challenge){
 challengeActive=challenge;challengeComplete=false;leaderboardSaved=false;
 document.body.classList.add("is-playing");$("homeScreen").classList.add("hidden");$("gameScreen").classList.remove("hidden");
 sceneWrap.appendChild(root);window.scrollTo(0,0);cameraPreset("front");setStep("steam");resize();controls.update();playSound("select");
 if(challenge)toast("Desafio de hoje: remova 12 cravos nesta sessão.");
}
function toggleSound(){
 soundEnabled=!soundEnabled;updateSoundButtons();
 updateAudioGain();
 if(soundEnabled)playSound("select");
}
function updateSoundButtons(){
 const label=soundEnabled?"♫ Som ligado":"♫ Som desligado";
 ["homeSound","soundBtn"].forEach(id=>{const button=$(id);button.textContent=label;button.setAttribute("aria-label",soundEnabled?"Desligar som":"Ligar som");button.setAttribute("aria-pressed",String(soundEnabled))});
}
function updateAudioGain(){
 if(masterGain&&audioContext)masterGain.gain.setTargetAtTime(soundEnabled?soundVolume:0,audioContext.currentTime,.025);
}
function playSound(kind){
 if(!soundEnabled)return;
 const AudioContextClass=window.AudioContext||window.webkitAudioContext;
 if(!AudioContextClass)return;
 try{
  audioContext=audioContext||new AudioContextClass();
  if(!masterGain){masterGain=audioContext.createGain();masterGain.connect(audioContext.destination);updateAudioGain()}
  if(audioContext.state==="suspended")audioContext.resume();
  const toolSounds={
   pusher:{duration:.24,frequency:520,filter:"lowpass",level:.12},
   scraper:{duration:.20,frequency:1100,filter:"bandpass",level:.09},
   vacuum:{duration:.32,frequency:420,filter:"lowpass",level:.12},
   tweezers:{duration:.13,frequency:880,tone:true,level:.08},
   strip:{duration:.34,frequency:1350,filter:"bandpass",level:.11},
   tissue:{duration:.28,frequency:680,filter:"lowpass",level:.08}
  };
  const feedback=kind==="extract"?toolSounds[tool]:kind==="steam"?{duration:.42,frequency:460,filter:"lowpass",level:.08}:{duration:.14,frequency:kind==="care"?740:440,tone:true,level:.07};
  const now=audioContext.currentTime,gain=audioContext.createGain(),duration=feedback.duration;
  gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(feedback.level,now+Math.min(.025,duration*.15));gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
  gain.connect(masterGain);
  if(feedback.tone){
   const oscillator=audioContext.createOscillator();oscillator.type="sine";oscillator.frequency.setValueAtTime(feedback.frequency,now);oscillator.frequency.exponentialRampToValueAtTime(feedback.frequency*.72,now+duration);oscillator.connect(gain);oscillator.start(now);oscillator.stop(now+duration);
  }else{
   const buffer=audioContext.createBuffer(1,Math.ceil(audioContext.sampleRate*duration),audioContext.sampleRate),samples=buffer.getChannelData(0);
   for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
   const source=audioContext.createBufferSource(),filter=audioContext.createBiquadFilter();source.buffer=buffer;filter.type=feedback.filter;filter.frequency.setValueAtTime(feedback.frequency,now);filter.Q.setValueAtTime(feedback.filter==="bandpass"?1.2:.7,now);source.connect(filter);filter.connect(gain);source.start(now);source.stop(now+duration);
  }
 }catch(error){console.error("Não foi possível reproduzir o efeito sonoro.",error)}
}
function chooseTool(t){tool=t;document.querySelectorAll(".dock-tool").forEach(b=>{const active=b.dataset.tool===t;b.classList.toggle("active",active);b.setAttribute("aria-pressed",String(active))});$("toolHelp").textContent=toolData[t].hint;toast(toolData[t].name+" selecionado");playSound("select");previewToolCursor()}
function setStyle(s){
 style=s;document.querySelectorAll(".style-switch button").forEach(b=>b.classList.toggle("active",b.dataset.style===s));
 if(s==="cartoon"){skinMat.color.set("#f0b6a7");skinMat.roughness=.9}
 else if(s==="realistic"){skinMat.color.set(guests[guest].color);skinMat.roughness=.52}
 else{skinMat.color.set(guests[guest].color);skinMat.roughness=.66}
 applySceneBackground();
 toast("Estilo "+(s==="3d"?"3D":s)+" ativado");
}
function applySceneBackground(){scene.background.set(cozyMode?"#f4ebe4":style==="cartoon"?"#f5e8dd":style==="realistic"?"#ead9cb":"#f0e2d7")}
function updateCozyModeButton(){
 const button=$("cozyModeBtn");if(!button)return;
 button.textContent=cozyMode?"☾ Modo aconchegante: ligado":"☾ Ativar modo aconchegante";button.setAttribute("aria-pressed",String(cozyMode));
}
function toggleCozyMode(){
 cozyMode=!cozyMode;document.body.classList.toggle("cozy-mode",cozyMode);updateCozyModeButton();applySceneBackground();
 const offset=camera.position.clone().sub(controls.target).multiplyScalar(cozyMode ? .9 : 1/.9);camera.position.copy(controls.target).add(offset);controls.update();
 $("zoomLabel").textContent=(4.45/camera.position.distanceTo(controls.target)).toFixed(1)+"×";
 if(cozyMode){
  if(challengeActive){challengeActive=false;challengeComplete=false}
  pauseTimer();$("elapsed").textContent="Sem pressa";
  toast("Modo aconchegante: tempo pausado e sem meta mínima.");
 }else{
  if(sessionStart)startTimer();else $("elapsed").textContent="00:00";
  toast("Modo aconchegante desativado.");
 }
 updateExtractionAction(cleanPct());
}
function showToolCursor(clientX,clientY){
 const cursor=$("toolCursor"),rect=sceneWrap.getBoundingClientRect();
 cursor.dataset.tool=tool;cursor.style.left=Math.max(42,Math.min(rect.width-42,clientX-rect.left))+"px";
 cursor.style.top=Math.max(64,Math.min(rect.height-28,clientY-rect.top))+"px";
 $("toolCursorArt").innerHTML=toolArtwork[tool];$("toolCursorLabel").textContent=toolData[tool].name;
 cursor.classList.add("active");
}
function previewToolCursor(){
 if(step!=="extract")return;
 const rect=sceneWrap.getBoundingClientRect();showToolCursor(rect.left+rect.width/2,rect.top+rect.height*.62);
}
function setStep(s){
 step=s;if(s!=="extract")$("toolCursor").classList.remove("active","pressing");document.querySelectorAll(".step").forEach(b=>{const order=["steam","extract","aftercare","result"];b.classList.toggle("active",b.dataset.step===s);b.classList.toggle("done",order.indexOf(b.dataset.step)<order.indexOf(s))});
 updateSceneHelp();
 $("toolHelp").classList.toggle("hidden",s!=="extract");$("toolHelp").textContent=toolData[tool].hint;
 $("dockTools").style.display=s==="extract"?"grid":"none";
 $("steamActions").classList.toggle("hidden",s!=="steam");$("extractActions").classList.toggle("hidden",s!=="extract");$("careActions").classList.toggle("hidden",s!=="aftercare");$("resultActions").classList.toggle("hidden",s!=="result");
 if(s==="extract")previewToolCursor();
 const data={
 steam:["Passo 1 · Vapor","Passe a toalha aquecida pela região do nariz."],
 extract:["Passo 2 · Extração","Clique/toque e deslize a ferramenta sobre os cravos para removê-los."],
 aftercare:["Passo 3 · Pós-cuidado","Aplique tônico refrescante e uma máscara calmante."],
 result:["Passo 4 · Resultado","Confira sua limpeza e salve a sessão no álbum."]
 }[s];$("instructionTitle").textContent=data[0];$("instructionText").textContent=data[1];
 $("stageProgress").style.width=(s==="steam"?steamProgress:s==="aftercare"?careProgress:s==="result"?100:cleanPct())+"%";$("stageProgressLabel").textContent=Math.round(s==="steam"?steamProgress:s==="aftercare"?careProgress:s==="result"?100:cleanPct())+"%";
 if(s==="extract"&&!sessionStart){sessionStart=Date.now();startTimer();beforeShot=renderer.domElement.toDataURL("image/jpeg",.55)}
 if(s==="extract")updateExtractionAction(cleanPct());
}
function runSteam(){
 if(steamProgress>=100){setStep("extract");return}
 steamArmed=true;playSound("steam");toast("Toalha aquecida! Arraste sobre o nariz para preparar a pele.");$("instructionText").textContent="Arraste o cursor ou o dedo sobre o nariz para aquecer a pele.";
}
function applyCare(kind){
 if(kind==="toner"){careProgress=Math.min(100,careProgress+55);toast("Tônico aplicado: pele refrescada.")}
 else{careProgress=100;toast("Máscara hidratante aplicada.")}
 spots.forEach(spot=>{spot.material.opacity=kind==="toner"?0.28:0.12});
 $("stageProgress").style.width=careProgress+"%";$("stageProgressLabel").textContent=careProgress+"%";
 if(careProgress>=100){setTimeout(()=>setStep("result"),500)}
}
function cameraPreset(which){
 const poses={front:[0,.35,4.45],left:[-2.8,.35,3.45],right:[2.8,.35,3.45],under:[0,-1.25,4.1]};
 const p=poses[which];camera.position.set(...p);controls.target.set(0,.35,0);if(cozyMode)camera.position.copy(controls.target).add(camera.position.clone().sub(controls.target).multiplyScalar(.9));controls.update();
 document.querySelectorAll(".camera-btn").forEach(b=>b.classList.toggle("active",b.dataset.camera===which));
}
function zoom(f){const dir=camera.position.clone().sub(controls.target);dir.multiplyScalar(f);camera.position.copy(controls.target).add(dir);$("zoomLabel").textContent=(4.45/camera.position.distanceTo(controls.target)).toFixed(1)+"×"}
function toggleTouch(){touchMode=!touchMode;$("touchSqueeze").classList.toggle("active",touchMode);$("touchModeBtn").textContent=touchMode?"☝ Toque: ligado":"☝ Toque: desligado";$("touchModeBtn").setAttribute("aria-pressed",String(touchMode));toast(touchMode?"Use ferramentas por toque ou pressione os dois lados.":"Modo touch desativado")}
function padDown(e,side){e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);activePads.add(side);e.currentTarget.classList.add("pressed");$("toolCursor").classList.add("pressing");if(activePads.size===2&&selected)startExtract(selected)}
function padUp(e){activePads.clear();document.querySelectorAll(".squeeze-pad").forEach(b=>b.classList.remove("pressed"));$("toolCursor").classList.remove("pressing");isExtracting=false}
function onToolPointerCapture(e){
 if(step!=="extract"||e.pointerType!=="touch")return;
 if(activeToolPointerId!==null&&activeToolPointerId!==e.pointerId){e.preventDefault();return}
 activeToolPointerId=e.pointerId;controls.enabled=false;e.preventDefault();renderer.domElement.setPointerCapture(e.pointerId);
}
function onDown(e){
 if(activeToolPointerId!==null&&e.pointerType==="touch"&&e.pointerId!==activeToolPointerId)return;
 pointerDown=true;
 if(step==="steam"){if(steamArmed)steamSweep();return;}
 if(step==="extract"){
  showToolCursor(e.clientX,e.clientY);$("toolCursor").classList.add("pressing");
  lastPoint={x:e.clientX,y:e.clientY};toolPressOrigin=lastPoint;activeGesturePlug=null;wipeCount=0;wipeSoundPlayed=false;
  if(tool==="tissue"){wipeSpotsAlongPath(lastPoint,lastPoint,e);return}
 }
 const hit=pick(e);if(hit){
  selectPlug(hit);controls.enabled=false;
  if(step==="extract"&&tool==="scraper")return;
  if(step==="extract"&&tool==="strip"){removeGroup(hit);return}
  if(step==="extract"&&tool==="tweezers")activeGesturePlug=hit;
  if(step==="extract")startExtract(hit);
 }
}
function onMove(e){
 if(activeToolPointerId!==null&&e.pointerType==="touch"&&e.pointerId!==activeToolPointerId)return;
 if(step==="extract")showToolCursor(e.clientX,e.clientY);
 if(!pointerDown)return;
 if(step==="steam"&&steamArmed){steamSweep();return;}
 if(step==="extract"){
  const from=lastPoint||{x:e.clientX,y:e.clientY},to={x:e.clientX,y:e.clientY};
  if(tool==="tissue"){wipeSpotsAlongPath(from,to,e);lastPoint=to;return}
  if(tool==="scraper"){
   const scraped=findPlugsAlongPath(from,to,e.pointerType==="touch"?13:8);
   if(scraped.length){scraped.forEach(plug=>{if(plug!==selected)selectPlug(plug);extractPlug(plug,true)});playSound("extract");if(e.pointerType==="touch"&&navigator.vibrate)navigator.vibrate(12)}
   lastPoint=to;return;
  }
  if(tool==="tweezers"&&activeGesturePlug&&!activeGesturePlug.userData.removed&&toolPressOrigin&&toolPressOrigin.y-e.clientY>=18){
   extractPlug(activeGesturePlug,true);playSound("extract");if(e.pointerType==="touch"&&navigator.vibrate)navigator.vibrate(12);activeGesturePlug=null;lastPoint=to;return;
  }
  const hit=pick(e);if(!hit){isExtracting=false;lastPoint=to;return}
  if(hit!==selected)selectPlug(hit);
  if(tool==="strip"){removeGroup(hit);lastPoint=to;return}
  if(tool==="tweezers"&&!activeGesturePlug)activeGesturePlug=hit;
  startExtract(hit);lastPoint=to;
 }
}
function onUp(e){
 if(activeToolPointerId!==null&&e&&e.pointerId!==activeToolPointerId)return;
 if(tool==="tissue"&&wipeCount)toast(`Lenço limpou ${wipeCount} resíduo${wipeCount===1?"":"s"} da pele.`);
 activeToolPointerId=null;pointerDown=false;isExtracting=false;controls.enabled=true;$("toolCursor").classList.remove("pressing");
 lastPoint=null;toolPressOrigin=null;activeGesturePlug=null;wipeCount=0;wipeSoundPlayed=false;
}
function steamSweep(){
 const previous=steamProgress;steamProgress=Math.min(100,steamProgress+2.2);
 if(Math.floor(previous/6)!==Math.floor(steamProgress/6))spawnSteamPuff();
 $("stageProgress").style.width=steamProgress+"%";$("stageProgressLabel").textContent=Math.round(steamProgress)+"%";
 if(steamProgress>=100){steamArmed=false;setStep("extract");toast("Pele preparada! Comece a extração.")}
}
function spawnSteamPuff(){
 const surface=sampleFaceSurface("nose");if(!surface)return;
 if(!steamPuffTexture){
  const canvas=document.createElement("canvas");canvas.width=64;canvas.height=64;const context=canvas.getContext("2d");
  const gradient=context.createRadialGradient(32,32,1,32,32,31);gradient.addColorStop(0,"rgba(255,255,255,.55)");gradient.addColorStop(.45,"rgba(255,255,255,.23)");gradient.addColorStop(1,"rgba(255,255,255,0)");context.fillStyle=gradient;context.fillRect(0,0,64,64);steamPuffTexture=new THREE.CanvasTexture(canvas);
 }
 const mesh=new THREE.Sprite(new THREE.SpriteMaterial({map:steamPuffTexture,color:0xfff8f2,transparent:true,opacity:.38,depthWrite:false}));
 const size=.065+Math.random()*.035;mesh.position.copy(surface.point).addScaledVector(surface.normal,.025);mesh.scale.set(size,size,1);faceGroup.add(mesh);
 particles.push({mesh,velocity:new THREE.Vector3((Math.random()-.5)*.045,.09+Math.random()*.07,(Math.random()-.5)*.025),age:0,lifetime:.7+Math.random()*.35,kind:"steam",initialScale:size});
}
function pick(e){
 const r=renderer.domElement.getBoundingClientRect();mouse.x=((e.clientX-r.left)/r.width)*2-1;mouse.y=-((e.clientY-r.top)/r.height)*2+1;raycaster.setFromCamera(mouse,camera);
 const hits=raycaster.intersectObjects(plugs.filter(p=>!p.userData.removed).map(p=>p.children[1]),false);
 if(hits.length){const mesh=hits[0].object;return plugs.find(p=>p.children[1]===mesh)||null}
 const touchRadius=e.pointerType==="touch"?34:18,screenPosition=new THREE.Vector3();let nearest=null,nearestDistance=touchRadius;
 for(const plug of plugs){
  if(plug.userData.removed)continue;
  if(!projectToClient(plug,r,screenPosition))continue;
  const distance=Math.hypot(e.clientX-screenPosition.x,e.clientY-screenPosition.y);
  if(distance<nearestDistance){nearest=plug;nearestDistance=distance}
 }
 return nearest;
}
function projectToClient(object,rect,point){
 object.getWorldPosition(point).project(camera);
 if(point.z < -1||point.z > 1||Math.abs(point.x)>1||Math.abs(point.y)>1)return false;
 point.x=rect.left+(point.x+1)*rect.width/2;point.y=rect.top+(1-point.y)*rect.height/2;return true;
}
function distanceToSegment(x,y,start,end){
 const dx=end.x-start.x,dy=end.y-start.y,lengthSquared=dx*dx+dy*dy;
 const amount=lengthSquared?Math.max(0,Math.min(1,((x-start.x)*dx+(y-start.y)*dy)/lengthSquared)):0;
 return Math.hypot(x-(start.x+amount*dx),y-(start.y+amount*dy));
}
function findPlugsAlongPath(start,end,radius){
 const rect=renderer.domElement.getBoundingClientRect(),screenPosition=new THREE.Vector3(),dx=end.x-start.x,dy=end.y-start.y,lengthSquared=dx*dx+dy*dy,found=[];
 for(const plug of plugs){
  if(plug.userData.removed||!projectToClient(plug,rect,screenPosition))continue;
  const amount=lengthSquared?Math.max(0,Math.min(1,((screenPosition.x-start.x)*dx+(screenPosition.y-start.y)*dy)/lengthSquared)):0;
  if(Math.hypot(screenPosition.x-(start.x+amount*dx),screenPosition.y-(start.y+amount*dy))<=radius)found.push({plug,amount});
 }
 found.sort((a,b)=>a.amount-b.amount);return found.map(item=>item.plug);
}
function wipeSpotsAlongPath(start,end,e){
 const rect=renderer.domElement.getBoundingClientRect(),screenPosition=new THREE.Vector3(),radius=e.pointerType==="touch"?42:25;
 for(let i=spots.length-1;i>=0;i--){
  const spot=spots[i];
  if(!projectToClient(spot,rect,screenPosition)||distanceToSegment(screenPosition.x,screenPosition.y,start,end)>radius)continue;
  spot.parent?.remove(spot);spot.geometry.dispose();spot.material.dispose();spots.splice(i,1);wipeCount++;
  if(!wipeSoundPlayed){playSound("care");wipeSoundPlayed=true}
 }
}
function selectPlug(p){if(selected&&selected!==p)selected.userData.rim.material.color.set(0x9f6862);selected=p;p.userData.rim.material.color.set(0x75e0bf)}
function startExtract(p){
 if(step!=="extract"||p.userData.removed)return;selected=p;isExtracting=true;
 if(!sessionStart){sessionStart=Date.now();startTimer()}
 if(tool==="tissue"){cleanLoose();return}
 if(tool==="strip"){removeGroup(p);return}
}
function removeGroup(p){
 const near=plugs.filter(q=>!q.userData.removed&&q.position.distanceTo(p.position)<.42);
 near.slice(0,16).forEach(q=>extractPlug(q,true));isExtracting=false;playSound("extract");
 if(window.matchMedia("(max-width: 760px)").matches&&navigator.vibrate)navigator.vibrate(12);
}
function extractPlug(p,instant=false){
 if(p.userData.removed)return;
 const hardness=p.userData.hardness;
 p.userData.progress=instant?1:Math.min(1,p.userData.progress+toolData[tool].speed*(1.2-hardness*.45)*(1-adjust.hardness/250));
 const t=p.userData.progress,stem=p.userData.stem,plug=p.userData.plug;
 const isVacuum=tool==="vacuum",isTweezers=tool==="tweezers",pressure=tool==="pusher"?t*.18:0;
 stem.visible=t>(isVacuum ? .3 : .18);stem.scale.y=Math.max(.08,t*(isTweezers?2.2:isVacuum?1.15:1.8));stem.position.z=p.userData.base*.8+t*(isVacuum ? .04 : .06);
 plug.position.z=p.userData.base*.3+t*(isVacuum ? .05 : isTweezers ? .18 : .12);plug.scale.setScalar(Math.max(.04,1-t*(isVacuum?1.15:.85)));
 p.userData.rim.scale.set(1-pressure,1-pressure,.25+pressure);
 p.userData.rim.material.color.set(t>.5?0xc77e78:0x9f6862);
 if(t>=1){
  p.userData.removed=true;p.visible=false;score+=Math.round(80*toolData[tool].precision);const length=p.userData.length*WORLD_UNITS_TO_MM;longest=Math.max(longest,length);
  collected.push({length,tool,at:Date.now()});makeSpot(p);spawnExtractionParticles(p);renderSpecimen();updateStats();
  if(!instant){playSound("extract");if(window.matchMedia("(max-width: 760px)").matches&&navigator.vibrate)navigator.vibrate(12)}
  if(plugs.every(q=>q.userData.removed)){toast("Todos os cravos foram removidos!");setStep("aftercare")}
 }
}
function makeSpot(p){const spot=new THREE.Mesh(new THREE.SphereGeometry(p.userData.base*1.5,12,8),new THREE.MeshStandardMaterial({color:0xb77972,transparent:true,opacity:.52,roughness:1}));spot.position.copy(p.position);spot.quaternion.copy(p.quaternion);spot.scale.set(1,1,.15);faceGroup.add(spot);spots.push(spot)}
function spawnExtractionParticles(p){
 for(let i=0;i<4;i++){
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(p.userData.base*.16,8,6),new THREE.MeshStandardMaterial({color:p.userData.plug.material.color,roughness:.7,transparent:true,opacity:.9}));
  mesh.position.copy(p.position);mesh.position.x+=(Math.random()-.5)*p.userData.base;mesh.position.y+=(Math.random()-.5)*p.userData.base;faceGroup.add(mesh);
  particles.push({mesh,velocity:new THREE.Vector3((Math.random()-.5)*.12,.08+Math.random()*.16,(Math.random()-.5)*.08),age:0,lifetime:.28+Math.random()*.2});
 }
}
function updateParticles(delta){
 for(let i=particles.length-1;i>=0;i--){
  const particle=particles[i];particle.age+=delta;
  particle.mesh.position.addScaledVector(particle.velocity,delta);
  if(particle.kind==="steam"){particle.mesh.scale.setScalar(particle.initialScale*(1+particle.age*1.35));particle.mesh.material.opacity=.38*Math.max(0,1-particle.age/particle.lifetime)}
  else{particle.velocity.y-=.35*delta;particle.mesh.material.opacity=Math.max(0,1-particle.age/particle.lifetime)}
  if(particle.age>=particle.lifetime){
   faceGroup.remove(particle.mesh);particle.mesh.geometry.dispose();particle.mesh.material.dispose();particles.splice(i,1);
  }
 }
}
function cleanLoose(){
 const cleaned=spots.length;
 spots.forEach(spot=>{spot.parent?.remove(spot);spot.geometry.dispose();spot.material.dispose()});spots=[];
 toast(cleaned?`Lenço limpou ${cleaned} resíduos da pele.`:"A pele já está sem resíduos soltos.");
 playSound("care");
}
function renderSpecimen(){
 $("specimenCount").textContent=collected.length+" itens coletados";
 const box=$("specimenPreview");if(!collected.length){box.innerHTML='<div class="specimen-empty">✧<small>Os resíduos removidos<br>aparecerão aqui</small></div>';return}
 box.innerHTML="";const canvas=document.createElement("canvas");canvas.width=360;canvas.height=100;const ctx=canvas.getContext("2d");
 ctx.fillStyle="#141b26";ctx.fillRect(0,0,360,100);
 collected.slice(-70).forEach((c,i)=>{ctx.fillStyle=["#3a2724","#76564c","#b48a75"][i%3];ctx.beginPath();ctx.ellipse(8+(i%35)*10,20+Math.floor(i/35)*38,2+c.length*.12,3+c.length*.2,Math.random(),0,Math.PI*2);ctx.fill()});
 const img=document.createElement("img");img.src=canvas.toDataURL();img.style.width="100%";img.style.height="100%";img.style.objectFit="cover";box.appendChild(img);
}
function showSpecimen(){
 if(!collected.length){toast("Ainda não há resíduos para inspecionar.");return}
 const preview=$("specimenPreview").querySelector("img");
 $("specimenLarge").replaceChildren();
 const image=preview.cloneNode();image.alt="Amostra dos resíduos removidos";$("specimenLarge").appendChild(image);
 $("specimenDetails").textContent=`${collected.length} resíduos coletados · maior extração de ${longest.toFixed(1)} mm`;
 openModal("specimenModal");
}
function cleanPct(){const n=plugs.length||1;return Math.round(plugs.filter(p=>p.userData.removed).length/n*100)}
function updateStats(){
 const removed=plugs.filter(p=>p.userData.removed).length,left=plugs.length-removed,pct=cleanPct();
 $("leftCount").textContent=left;$("removedCount").textContent=removed;$("statRemoved").textContent=removed;$("cleanliness").textContent=pct+"%";$("longest").textContent=longest.toFixed(1)+" mm";$("tightness").textContent=Math.round(pct*.85)+"%";
 $("stageProgress").style.width=(step==="steam"?steamProgress:step==="aftercare"?careProgress:pct)+"%";$("stageProgressLabel").textContent=Math.round(step==="steam"?steamProgress:step==="aftercare"?careProgress:pct)+"%";
 updateExtractionAction(pct);
 if(challengeActive&&!challengeComplete&&removed>=12){challengeComplete=true;toast("Desafio concluído: você removeu 12 cravos!");playSound("care")}
}
function updateExtractionAction(pct){
 const button=$("nextAftercare"),ready=cozyMode||pct>=40,compact=window.matchMedia("(max-width: 360px)").matches;
 button.disabled=!ready;$("nextActionLabel").textContent=ready?(cozyMode?"Pós-cuidado":compact?"Concluir":"Concluir extração"):compact?`${pct}/40%`:`Continue · ${pct}%`;
 button.setAttribute("aria-label",ready?"Concluir extração e ir ao pós-cuidado":`Continue extraindo. ${pct}% removidos; 40% para concluir.`);
}
function startTimer(){if(cozyMode||timer)return;timerSegmentStart=Date.now();timer=setInterval(()=>{$("elapsed").textContent=fmt(Math.floor(sessionElapsed+(Date.now()-timerSegmentStart)/1000))},500)}
function pauseTimer(){if(!timer)return;sessionElapsed+=(Date.now()-timerSegmentStart)/1000;clearInterval(timer);timer=null;$("elapsed").textContent=fmt(Math.floor(sessionElapsed))}
function fmt(s){return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0")}
function finishSession(){
 pauseTimer();
 if(!leaderboardSaved){recordLeaderboardScore();leaderboardSaved=true}
 $("resultRemoved").textContent=plugs.filter(p=>p.userData.removed).length;$("resultClean").textContent=cleanPct()+"%";$("resultLongest").textContent=longest.toFixed(1)+" mm";$("resultScore").textContent=score;
 $("beforeView").style.backgroundImage=beforeShot?`url(${beforeShot})`:"";$("beforeView").style.backgroundSize="cover";
 $("afterView").style.backgroundImage=`url(${renderer.domElement.toDataURL("image/jpeg",.55)})`;$("afterView").style.backgroundSize="cover";
 openModal("resultModal");
}
function saveAlbum(){
 const data=renderer.domElement.toDataURL("image/jpeg",.6);let album=[];try{album=JSON.parse(localStorage.getItem("skinMasterAlbum")||"[]")}catch(error){console.error("Não foi possível ler o álbum salvo.",error)}
 album.unshift({data,date:new Date().toLocaleString("pt-BR"),removed:plugs.filter(p=>p.userData.removed).length,score});album=album.slice(0,12);
 try{localStorage.setItem("skinMasterAlbum",JSON.stringify(album));toast("Sessão salva no álbum.")}catch(e){toast("Memória do navegador cheia; não foi possível salvar.")}
 closeModal("resultModal");openAlbum();
}
function openAlbum(){
 let album=[];try{album=JSON.parse(localStorage.getItem("skinMasterAlbum")||"[]")}catch(error){console.error("Não foi possível ler o álbum salvo.",error);toast("Não foi possível abrir o álbum salvo.");return}
 const grid=$("albumGrid");grid.innerHTML="";
 if(!album.length)grid.innerHTML='<p style="color:#93a0b3;font-size:11px">Nenhuma sessão salva ainda.</p>';
 album.forEach(a=>{const item=document.createElement("div");item.className="album-item";const img=document.createElement("img");img.src=a.data;const small=document.createElement("small");small.textContent=`${a.date} · ${a.removed} removidos · ${a.score} pts`;item.append(img,small);grid.append(item)});
 openModal("albumModal");
}
function recordLeaderboardScore(){
 try{
  const scores=JSON.parse(localStorage.getItem("skinMasterLeaderboard")||"[]");
  scores.push({score,removed:plugs.filter(p=>p.userData.removed).length,date:new Date().toLocaleDateString("pt-BR")});
  scores.sort((a,b)=>b.score-a.score);localStorage.setItem("skinMasterLeaderboard",JSON.stringify(scores.slice(0,10)));
 }catch(error){console.error("Não foi possível salvar a pontuação local.",error);toast("Não foi possível salvar a pontuação neste navegador.")}
}
function openLeaderboard(){
 let scores=[];
 try{scores=JSON.parse(localStorage.getItem("skinMasterLeaderboard")||"[]")}
 catch(error){console.error("Não foi possível ler o placar local.",error);toast("Não foi possível abrir o placar.");return}
 const list=$("leaderboardList");list.replaceChildren();
 if(!scores.length){const empty=document.createElement("p");empty.textContent="Conclua uma sessão para registrar sua primeira pontuação.";list.appendChild(empty)}
 scores.forEach((entry,index)=>{
  const row=document.createElement("div");row.className="leaderboard-row";
  const rank=document.createElement("span");rank.textContent=String(index+1).padStart(2,"0");
  const info=document.createElement("span");info.textContent=`${entry.removed} cravos · ${entry.date}`;
  const points=document.createElement("b");points.textContent=`${entry.score} pts`;
  row.append(rank,info,points);list.appendChild(row);
 });
 openModal("leaderboardModal");
}
function newRound(){
 clearInterval(timer);timer=null;sessionStart=0;sessionElapsed=0;score=0;longest=0;steamProgress=0;careProgress=0;beforeShot=null;challengeComplete=false;leaderboardSaved=false;
 setGuest(guest);setStep("steam");$("elapsed").textContent=cozyMode?"Sem pressa":"00:00";$("roundLabel").textContent=String(Number($("roundLabel").textContent)+1).padStart(2,"0");updateStats();cameraPreset("front");
}
function resize(){
 const target=root.parentElement===homeScene?homeScene:sceneWrap,w=target.clientWidth,h=target.clientHeight;
 if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);updateSceneHelp();if(step==="extract")updateExtractionAction(cleanPct());
}
function updateSceneHelp(){
 $("sceneHelp").textContent=step==="extract"
  ?(window.matchMedia("(max-width: 760px)").matches?"Deslize a ferramenta sobre os cravos":"Clique e arraste sobre os cravos; arraste fora deles para girar")
  :"Arraste para girar · scroll para aproximar";
}
function onSceneKey(event){
 const offset=camera.position.clone().sub(controls.target),spherical=new THREE.Spherical().setFromVector3(offset);
 switch(event.key){
  case "ArrowLeft":spherical.theta+=.12;break;
  case "ArrowRight":spherical.theta-=.12;break;
  case "ArrowUp":spherical.phi=Math.max(controls.minPolarAngle,spherical.phi-.10);break;
  case "ArrowDown":spherical.phi=Math.min(controls.maxPolarAngle,spherical.phi+.10);break;
  case "+":case "=":zoom(.9);event.preventDefault();return;
  case "-":zoom(1.1);event.preventDefault();return;
  default:return;
 }
 event.preventDefault();camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(spherical));camera.lookAt(controls.target);controls.update();
}
function animate(){
 requestAnimationFrame(animate);const dt=.016;controls.update();updateParticles(dt);
 if(isExtracting&&selected&&!selected.userData.removed){extractPlug(selected);updateStats()}
 renderer.render(scene,camera);
}
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("show"),2100)}
function openModal(id){$(id).classList.remove("hidden")}function closeModal(id){$(id).classList.add("hidden")}

// Touch support: tap a pore to select; hold to extract with the active tool.

