import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshSurfaceSampler } from "three/addons/math/MeshSurfaceSampler.js";

const $ = id => document.getElementById(id);
const WORLD_UNITS_TO_MM=50;
const root=$("threeRoot"), sceneWrap=$("sceneWrap"),homeScene=$("homeScene");
let scene,camera,renderer,controls,raycaster,mouse,faceGroup,faceMesh,skinMat,faceSampler,faceSurfaceToGroup,faceNormalToGroup,keyLight,fillLight,rimLight;
let pores=[],plugs=[],collected=[],spots=[],particles=[],selected=null,extractionQueue=[];
let step="steam",tool="pusher",style="3d",guest="rocky",touchMode=false,cozyMode=false,careWipeArmed=false,maskArmed=false,vacuumArmed=false;
let steamProgress=0,careProgress=0,maskProgress=0,vacuumProgress=0,score=0,longest=0,sessionStart=0,sessionElapsed=0,timerSegmentStart=0,timer=null,lastSteamPuffAt=0,lastWipeShineAt=0,lastMaskDabAt=0;
let isExtracting=false,pointerDown=false,lastPoint=null,careGestureStart=null,toolPressOrigin=null,activeGesturePlug=null,wipeCount=0,wipeSoundPlayed=false,activePads=new Set(),toastTimer,steamArmed=false,activeToolPointerId=null;
const careCoverage=new Set(),vacuumCoverage=new Set(),maskCoverage=new Set();
let beforeShot=null,soundEnabled=true,soundVolume=.45,audioContext=null,masterGain=null,steamPuffTexture=null,challengeActive=false,challengeComplete=false,leaderboardSaved=false;
let adjust={skinTone:62,poreSize:58,oil:72,density:170,plugDark:78,plugLength:66,hardness:66};
let ambienceEnabled=true,hapticsEnabled=true,guidedTipsEnabled=true,roomTheme="spa",completedSessionCount=0;
let ambienceGain=null,ambienceSource=null,animationClock=null,animationTime=0,skinReaction=0,lastHapticAt=0,reducedMotion=false;
let skinRedness=0,skinRednessAtAftercare=0,skinBaseColor=new THREE.Color(0xfff0e8),maskStamps=[];
const rednessTint=new THREE.Color(0xf19b9c);
let cameraLocked=false,leftHanded=false,cameraSensitivity=.8,hapticStrength=.75,tutorialCompleted=false,deferredInstallPrompt=null;
const defaults={...adjust};
const roomThemes={
 spa:{label:"Spa",gradient:"radial-gradient(ellipse at 50% 40%, #f3e5dc 0, #e1c9ba 58%, #ceb2a3 100%)",key:0xffeadc,fill:0xd8d7dc,rim:0xffc7aa},
 aurora:{label:"Aurora",gradient:"radial-gradient(ellipse at 50% 40%, #f4e9ec 0, #d8cbdc 58%, #b8a9c2 100%)",key:0xffdccc,fill:0xc6c7f5,rim:0xd4a9ff,sessions:3},
 moon:{label:"Luar",gradient:"radial-gradient(ellipse at 50% 40%, #55505d 0, #363744 58%, #20232f 100%)",key:0xc9d6ff,fill:0x8795c9,rim:0x8db5ff,sessions:6},
 garden:{label:"Jardim",gradient:"radial-gradient(ellipse at 50% 40%, #edf1df 0, #ccd6b8 58%, #a3b091 100%)",key:0xf0f0d7,fill:0xc5ddc1,rim:0xb8d991,sessions:10}
};
const toolData={
 pusher:{name:"Cureta",hint:"Apoie a cureta ao lado do cravo e mantenha a pressão até extraí-lo.",holdSeconds:1.15,pressure:1,precision:1.0},
 scraper:{name:"Espátula",hint:"Deslize a espátula sobre os cravos e mantenha a ferramenta pressionada para extraí-los.",holdSeconds:1.15,pressure:.75,precision:.85},
 vacuum:{name:"Sugador",hint:"Ligue o sugador, deslize sobre os poros e mantenha-o na pele para aspirar cada um.",holdSeconds:1.15,pressure:1.25,precision:.9},
 tweezers:{name:"Extrator",hint:"Centralize o extrator, puxe para cima e mantenha pressionado até concluir a extração.",holdSeconds:1.15,pressure:.6,precision:1.35},
 strip:{name:"Máscara removedora",hint:"Pressione a máscara sobre a região e mantenha-a aplicada enquanto os cravos são removidos.",holdSeconds:1.15,pressure:1.1,precision:.7},
 tissue:{name:"Disco de algodão",hint:"Deslize o disco suavemente pela pele para aplicar o tônico.",speed:.55,pressure:.25,precision:.6}
};
const toolArtwork={
 towel:'<svg viewBox="0 0 80 80"><path d="M17 37h46l-5 25H22z" fill="#fff9f1" stroke="#ad8875" stroke-width="3"/><path d="M22 43h36M26 50h29M30 57h22" stroke="#dfc5b4" stroke-width="2"/><path d="M28 30c-4-5 4-7 0-12m12 12c-4-5 4-7 0-12m12 12c-4-5 4-7 0-12" fill="none" stroke="#d7a17f" stroke-width="3" stroke-linecap="round"/></svg>',
 toner:'<svg viewBox="0 0 80 80"><path d="M18 45 30 18l34 11-9 34-34-5z" fill="#fffdf8" stroke="#c9b8aa" stroke-width="3"/><path d="m30 18 7 28 27-17M25 58l25-12" fill="none" stroke="#e1d4c9" stroke-width="2"/><path d="M44 38c0 4-3 7-6 7s-6-3-6-7 6-12 6-12 6 8 6 12z" fill="#c6a9c7"/></svg>',
 mask:'<svg viewBox="0 0 80 80"><path d="M16 23q24-14 48 0l-4 40q-20 12-40 0z" fill="#f1e7f2" stroke="#baa7c2" stroke-width="3"/><ellipse cx="31" cy="39" rx="6" ry="8" fill="#d2c1d5"/><ellipse cx="49" cy="39" rx="6" ry="8" fill="#d2c1d5"/><path d="M34 54q6 5 12 0" fill="none" stroke="#baa7c2" stroke-width="3" stroke-linecap="round"/></svg>',
 pusher:'<svg viewBox="0 0 80 80"><path d="M22 66 53 24" stroke="#71808a" stroke-width="7" stroke-linecap="round"/><path d="M53 24 61 14" stroke="#c1cbd0" stroke-width="5" stroke-linecap="round"/><circle cx="64" cy="11" r="8" fill="none" stroke="#82929b" stroke-width="4"/></svg>',
 scraper:'<svg viewBox="0 0 80 80"><path d="m22 66 30-35" stroke="#78868c" stroke-width="9" stroke-linecap="round"/><path d="m47 33 12-15 9 8-12 15z" fill="#d9e0df" stroke="#7d898a" stroke-width="2"/><path d="m58 18 10 8" stroke="#fff" stroke-width="2"/></svg>',
 vacuum:'<svg viewBox="0 0 80 80"><path d="m22 65 28-35" stroke="#829098" stroke-width="11" stroke-linecap="round"/><path d="m48 33 14-17 10 8-13 17z" fill="#c7d4d7" stroke="#718189" stroke-width="3"/><path d="m59 15 13 10" stroke="#fff" stroke-width="2"/></svg>',
 tweezers:'<svg viewBox="0 0 80 80"><path d="m24 66 30-41M39 68l17-43" stroke="#9ba8ac" stroke-width="5" stroke-linecap="round"/><path d="m54 25 8-11m-6 12 13-7" stroke="#dce4e4" stroke-width="3" stroke-linecap="round"/></svg>',
 strip:'<svg viewBox="0 0 80 80"><path d="m19 51 24-31 23 18-25 31z" fill="#383735" stroke="#171716" stroke-width="3"/><path d="m25 50 16-21m4 31 16-20" stroke="#77716b" stroke-width="2" stroke-linecap="round"/></svg>',
 tissue:'<svg viewBox="0 0 80 80"><path d="m18 48 11-27 35 10-7 32-35-4z" fill="#fffdf8" stroke="#c9c4bd" stroke-width="3"/><path d="m29 21 7 28 28-18M25 59l24-10" fill="none" stroke="#ded8cf" stroke-width="2"/></svg>'
};
const toolContactPoints={
 pusher:{x:64,y:11},scraper:{x:61,y:27},vacuum:{x:56,y:33},tweezers:{x:55,y:25},
 strip:{x:43,y:43},tissue:{x:41,y:43},toner:{x:40,y:40},mask:{x:40,y:43},towel:{x:40,y:45}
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
window.addEventListener("beforeinstallprompt",event=>{
 event.preventDefault();deferredInstallPrompt=event;refreshInstallButtons();
});
window.addEventListener("appinstalled",()=>{
 deferredInstallPrompt=null;refreshInstallButtons();toast("Skin Master instalado neste aparelho.");
});

async function init(){
 homeScene.appendChild(root);
 scene=new THREE.Scene();scene.background=null;
 camera=new THREE.PerspectiveCamera(34,1,.1,100);camera.position.set(0,.35,4.45);
 renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
 const mobileLayout=window.matchMedia("(max-width: 760px)").matches;
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,mobileLayout?1.5:2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;root.appendChild(renderer.domElement);
 renderer.domElement.tabIndex=0;renderer.domElement.setAttribute("aria-label","Cena 3D do rosto. Use as setas para girar e mais ou menos para aproximar.");
 controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.065;controls.enablePan=false;controls.minDistance=3.1;controls.maxDistance=8;controls.minPolarAngle=.55;controls.maxPolarAngle=2.45;
 controls.addEventListener("change",updateMaskStamps);
 controls.target.set(0,.35,0);
 scene.add(new THREE.HemisphereLight(0xffeee4,0x62544d,1.35));
 keyLight=new THREE.DirectionalLight(0xffeadc,2.1);keyLight.position.set(-3,4,5);scene.add(keyLight);
 fillLight=new THREE.DirectionalLight(0xd8d7dc,.7);fillLight.position.set(4,1,3);scene.add(fillLight);
 rimLight=new THREE.PointLight(0xffc7aa,8,10);rimLight.position.set(0,-1.5,2.5);scene.add(rimLight);
 raycaster=new THREE.Raycaster();mouse=new THREE.Vector2();
 await buildFace();loadImmersionPreferences();bind();resize();animationClock=new THREE.Clock();reducedMotion=window.matchMedia("(prefers-reduced-motion: reduce)").matches;window.addEventListener("resize",resize);["contextmenu","selectstart","dragstart"].forEach(type=>{root.addEventListener(type,event=>event.preventDefault());sceneWrap.addEventListener(type,event=>event.preventDefault())});renderer.domElement.addEventListener("pointerdown",onToolPointerCapture,true);renderer.domElement.addEventListener("pointerdown",onDown);renderer.domElement.addEventListener("pointermove",onMove);renderer.domElement.addEventListener("pointerup",onUp);renderer.domElement.addEventListener("pointercancel",onUp);
 window.addEventListener("pointerup",onUp);window.addEventListener("pointercancel",onUp);
 setGuest("rocky");setStep("steam");$("loading").classList.add("hide");animate();updateStats();updateSoundButtons();updateCozyModeButton();refreshImmersionControls();refreshInstallButtons();applySceneBackground();registerServiceWorker();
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
 faceMesh=headMeshes[0];
 const model=new THREE.Group();headMeshes.forEach(mesh=>{mesh.material=skinMat;model.add(mesh)});faceGroup.add(model);
 const bounds=new THREE.Box3().setFromObject(model),center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3());
 const scale=3.2/size.y;model.scale.setScalar(scale);model.position.set(-center.x*scale,.05-center.y*scale,-.62-center.z*scale);model.updateMatrixWorld(true);faceGroup.updateMatrixWorld(true);
 faceSurfaceToGroup=new THREE.Matrix4().copy(faceGroup.matrixWorld).invert().multiply(headMeshes[0].matrixWorld);
 faceNormalToGroup=new THREE.Matrix3().getNormalMatrix(faceSurfaceToGroup);
 faceSampler=new MeshSurfaceSampler(headMeshes[0]).build();
}
function clearMaskOverlay(){
 maskStamps.forEach(stamp=>stamp.remove());maskStamps=[];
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
 clearDetails();const total=Number(adjust.density),densityFactor=guest==="rocky"?.34:guest==="momo"?.42:.23,n=Math.max(12,Math.round(total*densityFactor*(.86+Math.random()*.28)));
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
 const rareDeepPlug=Math.random()<.12,base=(.012+Math.random()*.012+(adjust.plugLength/100)*.014)*sizeScale*(rareDeepPlug?1.28:.9+Math.random()*.2);
 const dark=adjust.plugDark/100;
 const col=guest==="momo"?0xa47b6b:guest==="luna"?0x65463e:guests[guest].dark;
 const rim=new THREE.Mesh(new THREE.SphereGeometry(base*1.55,14,10),new THREE.MeshStandardMaterial({color:0x9f6862,roughness:.95}));
 rim.scale.set(1,1,.25);group.add(rim);
 const plugColor=new THREE.Color(col).lerp(new THREE.Color(0x9b766b),(1-dark)*.4).offsetHSL(0,0,(Math.random()-.5)*.12);
 const plugMat=new THREE.MeshStandardMaterial({color:plugColor,roughness:.64,metalness:.02});
 const plug=new THREE.Mesh(new THREE.SphereGeometry(base,18,14),plugMat);plug.scale.set(.8,.8,.82);plug.position.z=base*.3;group.add(plug);
 // A curved, tapered plug stem creates a visible extraction silhouette.
 const stem=new THREE.Mesh(new THREE.CylinderGeometry(base*.18,base*.48,base*2.1,10),plugMat);stem.rotation.x=Math.PI/2;stem.position.z=base*.9;stem.visible=false;group.add(stem);
 const hardness=Math.max(.2,Math.min(1,adjust.hardness/100+(rareDeepPlug ? .2 : (Math.random()-.5)*.24)));
 group.userData={index:i,progress:0,base,plug,rim,stem,removed:false,hardness,length:base*2.1};faceGroup.add(group);plugs.push(group);
}
function clearDetails(){
 [...pores,...plugs,...spots].forEach(o=>{o.parent?.remove(o);o.traverse?.(x=>{x.geometry?.dispose();if(x.material?.dispose)x.material.dispose()})});
 particles.forEach(p=>{faceGroup.remove(p.mesh);p.mesh.geometry.dispose();p.mesh.material.dispose()});
 pores=[];plugs=[];spots=[];particles=[];selected=null;extractionQueue=[];isExtracting=false;collected=[];renderSpecimen();
}
function setGuest(name){
 guest=name;$("guestName").textContent=guests[name].name;$("guestDescription").textContent=guests[name].desc;
 $("homeDescription").textContent=guests[name].desc;
 document.querySelectorAll(".home-guest").forEach(b=>b.classList.toggle("active",b.dataset.homeGuest===name));
 document.querySelectorAll(".guest-option").forEach(b=>b.classList.toggle("active",b.dataset.guest===name));
 skinBaseColor.setHex(guests[name].color);skinRedness=0;applySkinTint();clearMaskOverlay();createPores();updateStats();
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
 document.querySelectorAll(".step").forEach(b=>b.onclick=()=>{if(b.dataset.step===step)setStep(step)});
 document.querySelectorAll(".camera-btn").forEach(b=>b.onclick=()=>cameraPreset(b.dataset.camera));
 document.querySelectorAll(".style-switch button").forEach(b=>b.onclick=()=>setStyle(b.dataset.style));
 $("steamBtn").onclick=runSteam;$("skipSteam").onclick=()=>{steamProgress=100;setStep("extract")};
 $("nextAftercare").onclick=()=>{if(!cozyMode&&cleanPct()<40){toast("Remova 40% dos cravos para avançar ou pule a extração.");return}setStep("suction")};
 $("skipExtraction").onclick=()=>{if(step==="extract"){setStep("suction");toast(`${plugs.filter(p=>p.userData.removed).length} cravos removidos. Agora use o sugador.`)}};
 $("vacuumBtn").onclick=armVacuum;$("skipVacuum").onclick=()=>setStep("aftercare");
 $("careClothBtn").onclick=armCareCloth;$("skipCare").onclick=()=>completeCareWipe(true);
 $("applyMaskBtn").onclick=armMask;$("skipMask").onclick=()=>completeMask(true);
 $("touchModeBtn").onclick=toggleTouch;$("squeezeLeft").addEventListener("pointerdown",e=>padDown(e,"L"));$("squeezeRight").addEventListener("pointerdown",e=>padDown(e,"R"));
 ["squeezeLeft","squeezeRight"].forEach(id=>{const el=$(id);el.addEventListener("pointerup",padUp);el.addEventListener("pointercancel",padUp);el.addEventListener("lostpointercapture",padUp)});
 $("zoomIn").onclick=()=>zoom(.85);$("zoomOut").onclick=()=>zoom(1.18);
 $("adjustBtn").onclick=()=>{const panel=document.querySelector(".side-column");panel.classList.add("expanded");$("panelToggle").setAttribute("aria-expanded","true");$("panelToggle").setAttribute("aria-label","Ocultar detalhes");$("panelToggle").textContent="Menos detalhes";$("adjustPanel").classList.toggle("hidden")};$("closeAdjust").onclick=()=>$("adjustPanel").classList.add("hidden");
 $("cozyModeBtn").onclick=toggleCozyMode;$("ambienceBtn").onclick=toggleAmbience;$("hapticsBtn").onclick=toggleHaptics;$("guidedTipsBtn").onclick=toggleGuidedTips;
 $("lockCameraBtn").onclick=toggleCameraLock;$("leftHandBtn").onclick=toggleLeftHanded;$("cameraSensitivity").oninput=event=>setCameraSensitivity(event.currentTarget.value);
 $("hapticStrength").oninput=event=>setHapticStrength(event.currentTarget.value);
 $("installBtn").onclick=promptInstall;$("homeInstallBtn").onclick=promptInstall;
 $("dismissCoach").onclick=()=>{guidedTipsEnabled=false;saveImmersionPreferences();refreshImmersionControls();updateCoachmark()};
 document.querySelectorAll("[data-room-theme]").forEach(b=>b.onclick=()=>setRoomTheme(b.dataset.roomTheme));
 $("soundVolume").oninput=()=>{soundVolume=Number($("soundVolume").value)/100;$("soundVolumeValue").textContent=$("soundVolume").value+"%";updateAudioGain()};$("soundVolume").onchange=saveImmersionPreferences;
 document.querySelectorAll("#sliders input").forEach(input=>input.oninput=()=>{adjust[input.dataset.param]=Number(input.value);if(input.dataset.param==="skinTone"){skinBaseColor.setHSL(.04,.38,.58+Number(input.value)/500);applySkinTint()}});
 $("refillBtn").onclick=()=>{createPores();toast("Poros recriados com os ajustes.")};
 $("resetAdjust").onclick=()=>{adjust={...defaults};document.querySelectorAll("#sliders input").forEach(i=>i.value=adjust[i.dataset.param]);skinBaseColor.setHex(guests[guest].color);applySkinTint();createPores()};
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
 startAmbience();
 if(!tutorialCompleted)openModal("guideModal");
 if(challenge)toast("Desafio de hoje: remova 12 cravos nesta sessão.");
}
function loadImmersionPreferences(){
 try{
  const preferences=JSON.parse(localStorage.getItem("skinMasterImmersion")||"{}");
  const progress=JSON.parse(localStorage.getItem("skinMasterProgress")||"{}");
  ambienceEnabled=preferences.ambience!==false;hapticsEnabled=preferences.haptics!==false;guidedTipsEnabled=preferences.guidedTips!==false;
  cameraLocked=preferences.cameraLocked===true;leftHanded=preferences.leftHanded===true;cameraSensitivity=Math.min(1.6,Math.max(.4,Number(preferences.cameraSensitivity)||.8));hapticStrength=Math.min(1.2,Math.max(.3,Number(preferences.hapticStrength)||.75));soundVolume=Math.min(1,Math.max(0,Number(preferences.soundVolume)||.45));
  const savedSoundVolume=Number(preferences.soundVolume);if(Number.isFinite(savedSoundVolume))soundVolume=Math.min(1,Math.max(0,savedSoundVolume));
  tutorialCompleted=localStorage.getItem("skinMasterTutorialSeen")==="true";
  completedSessionCount=Math.max(0,Number(progress.sessions)||0);
  const savedTheme=preferences.roomTheme;
  if(savedTheme&&roomThemes[savedTheme]&&(!roomThemes[savedTheme].sessions||completedSessionCount>=roomThemes[savedTheme].sessions))roomTheme=savedTheme;
 }catch(error){console.error("Não foi possível carregar as preferências imersivas.",error)}
}
function saveImmersionPreferences(){
 try{localStorage.setItem("skinMasterImmersion",JSON.stringify({ambience:ambienceEnabled,haptics:hapticsEnabled,guidedTips:guidedTipsEnabled,roomTheme,cameraLocked,leftHanded,cameraSensitivity,hapticStrength,soundVolume}))}
 catch(error){console.error("Não foi possível salvar as preferências imersivas.",error);toast("As preferências não puderam ser salvas neste navegador.")}
}
function refreshImmersionControls(){
 const states=[
  ["ambienceBtn",ambienceEnabled,"♫ Ambiente sonoro: ligado","♫ Ambiente sonoro: desligado"],
  ["hapticsBtn",hapticsEnabled,"〰 Vibração: ligada","〰 Vibração: desligada"],
  ["guidedTipsBtn",guidedTipsEnabled,"✦ Dicas guiadas: ligadas","✦ Dicas guiadas: desligadas"]
 ];
 states.forEach(([id,enabled,on,off])=>{$(id).textContent=enabled?on:off;$(id).setAttribute("aria-pressed",String(enabled))});
 const hapticsSupported=typeof navigator.vibrate==="function";
 $("hapticsBtn").disabled=!hapticsSupported;
 if(!hapticsSupported){$("hapticsBtn").textContent="〰 Vibração indisponível";$("hapticsBtn").setAttribute("aria-label","Vibração não suportada neste navegador");$("hapticsBtn").setAttribute("aria-pressed","false")}
 document.querySelectorAll("[data-room-theme]").forEach(button=>{
  const key=button.dataset.roomTheme,config=roomThemes[key],unlocked=!config.sessions||completedSessionCount>=config.sessions;
  button.disabled=!unlocked;button.setAttribute("aria-pressed",String(roomTheme===key));
  button.setAttribute("aria-label",unlocked?config.label:`${config.label}, desbloqueia após ${config.sessions} sessões concluídas`);
  const hint=button.querySelector("small");if(hint)hint.hidden=unlocked;
 });
 applyMobilePreferences();
 $("themeProgress").textContent=`${completedSessionCount} ${completedSessionCount===1?"sessão":"sessões"}`;
 const themes=Object.entries(roomThemes).sort((a,b)=>(a[1].sessions||0)-(b[1].sessions||0));
 const unlockedThemes=themes.filter(([,config])=>!config.sessions||completedSessionCount>=config.sessions);
 const latestUnlocked=unlockedThemes[unlockedThemes.length-1][1],nextTheme=themes.find(([,config])=>config.sessions&&completedSessionCount<config.sessions);
 const previousThreshold=latestUnlocked.sessions||0;
 const studioProgress=nextTheme?Math.min(100,((completedSessionCount-previousThreshold)/(nextTheme[1].sessions-previousThreshold))*100):100;
 $("studioLevel").textContent=`Nível ${unlockedThemes.length} · ${latestUnlocked.label}`;
 $("studioProgressBar").style.width=`${studioProgress}%`;
 $("studioProgressTrack").setAttribute("aria-valuenow",String(Math.round(studioProgress)));
 $("studioNextUnlock").textContent=nextTheme?`Faltam ${nextTheme[1].sessions-completedSessionCount} ${nextTheme[1].sessions-completedSessionCount===1?"sessão":"sessões"} para ${nextTheme[1].label}`:"Estúdio totalmente atualizado";
 $("sessionCoach").classList.toggle("hidden",!guidedTipsEnabled);
 updateToolHelpVisibility();
 updateCoachmark();
}
function toggleAmbience(){
 ambienceEnabled=!ambienceEnabled;saveImmersionPreferences();refreshImmersionControls();
 if(ambienceEnabled){playSound("select");startAmbience()}else if(ambienceGain&&audioContext)ambienceGain.gain.setTargetAtTime(0,audioContext.currentTime,.12);
}
function toggleHaptics(){hapticsEnabled=!hapticsEnabled;saveImmersionPreferences();refreshImmersionControls();if(hapticsEnabled)triggerHaptic("light")}
function toggleGuidedTips(){guidedTipsEnabled=!guidedTipsEnabled;saveImmersionPreferences();refreshImmersionControls()}
function applyMobilePreferences(){
 if(controls)controls.rotateSpeed=cameraSensitivity;
 if(controls&&activeToolPointerId===null)controls.enabled=!cameraLocked;
 document.body.classList.toggle("left-handed",leftHanded);
 $("lockCameraBtn").setAttribute("aria-pressed",String(cameraLocked));$("lockCameraBtn").textContent=`⌖ Travar câmera: ${cameraLocked?"ligado":"desligado"}`;
 $("leftHandBtn").setAttribute("aria-pressed",String(leftHanded));$("leftHandBtn").textContent=`☜ Modo canhoto: ${leftHanded?"ligado":"desligado"}`;
 $("cameraSensitivity").value=String(Math.round(cameraSensitivity*100));$("cameraSensitivityValue").textContent=`${Math.round(cameraSensitivity*100)}%`;
 $("hapticStrength").value=String(Math.round(hapticStrength*100));$("hapticStrengthValue").textContent=`${Math.round(hapticStrength*100)}%`;
 $("soundVolume").value=String(Math.round(soundVolume*100));$("soundVolumeValue").textContent=`${Math.round(soundVolume*100)}%`;
}
function toggleCameraLock(){cameraLocked=!cameraLocked;saveImmersionPreferences();applyMobilePreferences();toast(cameraLocked?"Câmera travada.":"Câmera liberada para girar.")}
function toggleLeftHanded(){leftHanded=!leftHanded;saveImmersionPreferences();applyMobilePreferences();toast(leftHanded?"Controles ajustados para canhotos.":"Controles no modo padrão.")}
function setCameraSensitivity(value){cameraSensitivity=Math.min(1.6,Math.max(.4,Number(value)/100));saveImmersionPreferences();applyMobilePreferences()}
function setHapticStrength(value){hapticStrength=Math.min(1.2,Math.max(.3,Number(value)/100));$("hapticStrengthValue").textContent=`${Math.round(hapticStrength*100)}%`;saveImmersionPreferences()}
function setRoomTheme(theme){
 const config=roomThemes[theme];if(!config)return;
 if(config.sessions&&completedSessionCount<config.sessions){toast(`Conclua ${config.sessions} sessões para desbloquear ${config.label}.`);return}
 roomTheme=theme;saveImmersionPreferences();refreshImmersionControls();applySceneBackground();playSound("select");
}
function applySessionProgress(){
 let progress={sessions:0,totalRemoved:0};
 try{const saved=JSON.parse(localStorage.getItem("skinMasterProgress")||"{}");if(saved&&typeof saved==="object")progress=saved}catch(error){console.error("Não foi possível ler o progresso local.",error)}
 const previousSessions=Math.max(0,Number(progress.sessions)||0),removed=plugs.filter(p=>p.userData.removed).length;
 completedSessionCount=previousSessions+1;progress={sessions:completedSessionCount,totalRemoved:(Number(progress.totalRemoved)||0)+removed};
 try{localStorage.setItem("skinMasterProgress",JSON.stringify(progress))}
 catch(error){console.error("Não foi possível salvar o progresso local.",error);toast("O progresso não pôde ser salvo neste navegador.")}
 const unlocked=[];
 [[3,"aurora"],[6,"moon"],[10,"garden"]].forEach(([threshold,key])=>{if(previousSessions<threshold&&completedSessionCount>=threshold)unlocked.push(roomThemes[key].label)});
 refreshImmersionControls();
 if(unlocked.length)return `${completedSessionCount} sessões concluídas · tema ${unlocked.join(" e ")} desbloqueado!`;
 return `${completedSessionCount} ${completedSessionCount===1?"ritual concluído":"rituais concluídos"} neste aparelho.`;
}
function toggleSound(){
 soundEnabled=!soundEnabled;updateSoundButtons();
 updateAudioGain();
 if(soundEnabled){playSound("select");startAmbience()}
}
function updateSoundButtons(){
 const label=soundEnabled?"♫ Som ligado":"♫ Som desligado";
 ["homeSound","soundBtn"].forEach(id=>{const button=$(id);button.textContent=label;button.setAttribute("aria-label",soundEnabled?"Desligar som":"Ligar som");button.setAttribute("aria-pressed",String(soundEnabled))});
}
function updateAudioGain(){
 if(masterGain&&audioContext)masterGain.gain.setTargetAtTime(soundEnabled?soundVolume:0,audioContext.currentTime,.025);
}
function startAmbience(){
 if(!ambienceEnabled||!soundEnabled)return;
 const AudioContextClass=window.AudioContext||window.webkitAudioContext;if(!AudioContextClass)return;
 try{
  audioContext=audioContext||new AudioContextClass();
  if(!masterGain){masterGain=audioContext.createGain();masterGain.connect(audioContext.destination);updateAudioGain()}
  if(audioContext.state==="suspended")audioContext.resume();
  if(!ambienceSource){
   const length=audioContext.sampleRate*3,buffer=audioContext.createBuffer(1,length,audioContext.sampleRate),samples=buffer.getChannelData(0);
   let b0=0,b1=0,b2=0;
   for(let i=0;i<length;i++){const white=Math.random()*2-1;b0=.99765*b0+white*.099046;b1=.963*b1+white*.296516;b2=.57*b2+white*1.052691;samples[i]=(b0+b1+b2+white*.1848)*.04}
   ambienceSource=audioContext.createBufferSource();ambienceSource.buffer=buffer;ambienceSource.loop=true;
   const low=audioContext.createBiquadFilter(),high=audioContext.createBiquadFilter();low.type="lowpass";low.frequency.value=480;high.type="highpass";high.frequency.value=100;
   ambienceGain=audioContext.createGain();ambienceGain.gain.value=0;
   ambienceSource.connect(low);low.connect(high);high.connect(ambienceGain);ambienceGain.connect(masterGain);ambienceSource.start();
  }
  ambienceGain.gain.setTargetAtTime(.42,audioContext.currentTime,.8);
 }catch(error){console.error("Não foi possível iniciar o som ambiente.",error)}
}
function triggerHaptic(kind){
 if(!hapticsEnabled||typeof navigator.vibrate!=="function")return;
 const now=performance.now();if(now-lastHapticAt<90)return;lastHapticAt=now;
 const patterns={light:8,success:[10,24,12],care:[7,28,7]};
 const pattern=patterns[kind]||patterns.light,scaled=Array.isArray(pattern)?pattern.map(duration=>Math.max(1,Math.round(duration*hapticStrength))):Math.max(1,Math.round(pattern*hapticStrength));
 try{navigator.vibrate(scaled)}catch(error){console.error("Não foi possível acionar a vibração tátil.",error)}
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
function chooseTool(t){
 if(step==="suction"&&t!=="vacuum"||step==="extract"&&t==="vacuum"||step!=="extract"&&step!=="suction")return;
 tool=t;updateToolDock();$("toolHelp").textContent=toolData[t].hint;toast(toolData[t].name+" selecionado");playSound("select");triggerHaptic("light");previewToolCursor();updateCoachmark();
}
function setStyle(s){
 style=s;document.querySelectorAll(".style-switch button").forEach(b=>b.classList.toggle("active",b.dataset.style===s));
 if(s==="cartoon"){skinBaseColor.set("#f0b6a7");skinMat.roughness=.9}
 else if(s==="realistic"){skinBaseColor.setHex(guests[guest].color);skinMat.roughness=.52}
 else{skinBaseColor.setHex(guests[guest].color);skinMat.roughness=.66}
 applySkinTint();
 updateSkinFinish();applySceneBackground();
 toast("Estilo "+(s==="3d"?"3D":s)+" ativado");
}
function applySceneBackground(){
 const theme=roomThemes[roomTheme]||roomThemes.spa;
 const gradient=style==="cartoon"?"radial-gradient(ellipse at 50% 40%, #f8ece2 0, #e8cdbb 58%, #d4ae9a 100%)":style==="realistic"?"radial-gradient(ellipse at 50% 40%, #efe1d9 0, #dbc2b4 58%, #c4a99b 100%)":theme.gradient;
 scene.background=null;sceneWrap.style.background=cozyMode?"radial-gradient(ellipse at 50% 40%, #f6eee8 0, #e6d7cd 60%, #d7c6ba 100%)":gradient;
 if(keyLight&&fillLight&&rimLight){keyLight.color.setHex(theme.key);fillLight.color.setHex(theme.fill);rimLight.color.setHex(theme.rim)}
}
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
function showToolCursor(clientX,clientY,toolKey=tool,label){
 const cursor=$("toolCursor"),rect=sceneWrap.getBoundingClientRect();
 const toolInfo=toolData[toolKey];cursor.dataset.tool=toolKey;cursor.style.left=Math.max(42,Math.min(rect.width-42,clientX-rect.left))+"px";
 cursor.style.top=Math.max(64,Math.min(rect.height-28,clientY-rect.top))+"px";
 $("toolCursorArt").innerHTML=toolArtwork[toolKey];$("toolCursorLabel").textContent=label||(toolInfo?toolInfo.name:toolKey==="towel"?"Toalha aquecida":"Paninho");
 cursor.classList.add("active");
}
function previewToolCursor(){
 if(step!=="extract")return;
 const rect=sceneWrap.getBoundingClientRect();showToolCursor(rect.left+rect.width/2,rect.top+rect.height*.62);
}
function setStep(s){
 const previousStep=step;step=s;
 if(previousStep!==s){isExtracting=false;extractionQueue=[]}
 if(s==="aftercare"&&previousStep!=="aftercare"){careProgress=0;careCoverage.clear();careWipeArmed=false;skinRednessAtAftercare=skinRedness;updateSkinFinish()}
 if(s==="mask"&&previousStep!=="mask"){maskProgress=0;maskCoverage.clear();maskArmed=false;clearMaskOverlay();updateSkinFinish()}
 if(s==="suction"&&previousStep!=="suction"){tool="vacuum";vacuumProgress=0;vacuumCoverage.clear();vacuumArmed=false}
 if(s!=="steam")steamArmed=false;if(s!=="aftercare")careWipeArmed=false;if(s!=="suction")vacuumArmed=false;if(s!=="mask")maskArmed=false;
 sceneWrap.classList.toggle("is-softening",s==="steam"&&steamArmed);sceneWrap.classList.toggle("is-wiping",s==="aftercare"&&careWipeArmed);sceneWrap.classList.toggle("is-suctioning",s==="suction"&&vacuumArmed);sceneWrap.classList.toggle("is-masking",s==="mask"&&maskArmed);
 $("toolCursor").classList.remove("active","pressing");updateSteamButton();updateCareClothButton();updateVacuumButton();updateMaskButton();updateToolDock();
 const order=["steam","extract","suction","aftercare","mask","result"];
 document.querySelectorAll(".step").forEach(b=>{const index=order.indexOf(b.dataset.step);b.classList.toggle("active",b.dataset.step===s);b.classList.toggle("done",index<order.indexOf(s));b.disabled=b.dataset.step!==s;b.setAttribute("aria-current",b.dataset.step===s?"step":"false")});
 updateSceneHelp();
 $("toolHelp").textContent=toolData[tool].hint;updateToolHelpVisibility();
 $("steamActions").classList.toggle("hidden",s!=="steam");$("extractActions").classList.toggle("hidden",s!=="extract");$("vacuumActions").classList.toggle("hidden",s!=="suction");$("careActions").classList.toggle("hidden",s!=="aftercare");$("maskActions").classList.toggle("hidden",s!=="mask");$("resultActions").classList.toggle("hidden",s!=="result");
 if(s==="extract")previewToolCursor();
 const data={
 steam:["Passo 1 · Tônico emoliente","Deslize o disco de algodão pelo rosto para amolecer os cravos."],
 extract:["Passo 2 · Extração","Escolha cureta, espátula, extrator ou máscara removedora."],
 suction:["Passo 3 · Sugador","Passe o sugador pelos poros que restarem."],
 aftercare:["Passo 4 · Tônico facial","Deslize o disco pelo rosto para amenizar visualmente a vermelhidão."],
 mask:["Passo 5 · Máscara hidratante","Espalhe a máscara em gel até cobrir as áreas do rosto."],
 result:["Passo 6 · Resultado","Confira o ritual e salve a sessão no álbum."]
 }[s];$("instructionTitle").textContent=data[0];$("instructionText").textContent=data[1];
 const progress=stepProgress(s);$("stageProgress").style.width=progress+"%";$("stageProgressLabel").textContent=Math.round(progress)+"%";
 if((s==="extract"||s==="suction")&&!sessionStart){sessionStart=Date.now();startTimer();beforeShot=renderer.domElement.toDataURL("image/jpeg",.55)}
 if(s==="extract")updateExtractionAction(cleanPct());
 if(controls&&activeToolPointerId===null)controls.enabled=!cameraLocked;
 updateCoachmark();
}
function updateCoachmark(){
 const coach=$("sessionCoach");if(!coach)return;
 coach.classList.toggle("hidden",!guidedTipsEnabled);
 const tips={
  steam:["01 · AMOLECER",steamArmed?"Tônico emoliente pronto":"Preparar a pele",steamArmed?"Deslize o disco pelo rosto para amolecer os cravos.":"Toque em “Aplicar tônico” e passe o disco de algodão pelo rosto."],
  extract:["02 · EXTRAIR",toolData[tool].name,toolData[tool].hint],
  suction:["03 · SUGAR",vacuumArmed?"Sugador ligado":"Remover o que restou",vacuumArmed?"Arraste o sugador pelas áreas do rosto para concluir.":"Ligue o sugador e deslize pelos poros restantes."],
  aftercare:["04 · ACALMAR",careWipeArmed?"Tônico facial ativo":"Amenizar a vermelhidão",careWipeArmed?"Passe o disco de algodão pelo rosto para completar o cuidado.":"Aplique o tônico facial com movimentos suaves."],
  mask:["05 · HIDRATAR",maskArmed?"Máscara ativa":"Nutrir a pele",maskArmed?"Espalhe o gel até cobrir todas as áreas.":"Toque em “Aplicar máscara” e deslize pelo rosto."],
  result:["06 · GUARDAR","Seu ritual ficou registrado","Confira o antes e depois ou salve a sessão no álbum."]
 }[step];
 $("coachEyebrow").textContent=tips[0];$("coachTitle").textContent=tips[1];$("coachText").textContent=tips[2];
}
function updateToolHelpVisibility(){
 $("toolHelp").classList.toggle("hidden",step!=="extract"||guidedTipsEnabled);
}
function runSteam(){
 if(steamProgress>=100){setStep("extract");return}
 if(steamArmed){steamArmed=false;sceneWrap.classList.remove("is-softening");$("toolCursor").classList.remove("active","pressing");updateSteamButton();updateSceneHelp();updateCoachmark();toast("Aplicação pausada.");return}
 steamArmed=true;sceneWrap.classList.add("is-softening");updateSteamButton();playSound("care");const rect=sceneWrap.getBoundingClientRect();showToolCursor(rect.left+rect.width/2,rect.top+rect.height*.58,"toner","Disco de algodão");
 updateSceneHelp();updateCoachmark();toast("Tônico emoliente pronto. Deslize o disco suavemente pelo rosto.");$("instructionText").textContent="Deslize o disco de algodão pelo rosto; o tônico prepara a pele para a extração.";
}
function updateSteamButton(){
 const button=$("steamBtn"),label=$("steamLabel");if(!button||!label)return;
 button.setAttribute("aria-pressed",String(steamArmed));button.setAttribute("aria-label",steamArmed?"Tônico emoliente ativo. Deslize o disco pelo rosto.":"Aplicar tônico emoliente");label.textContent=steamArmed?"Tônico ativo":"Aplicar tônico";
}
function armCareCloth(){
 if(careWipeArmed){careWipeArmed=false;sceneWrap.classList.remove("is-wiping");$("toolCursor").classList.remove("active","pressing");updateCareClothButton();updateSceneHelp();updateCoachmark();toast("Aplicação do tônico pausada.");return}
 careWipeArmed=true;sceneWrap.classList.add("is-wiping");updateCareClothButton();updateSceneHelp();
 const rect=sceneWrap.getBoundingClientRect();showToolCursor(rect.left+rect.width/2,rect.top+rect.height*.56,"toner","Tônico facial");
 updateCoachmark();toast("Tônico facial pronto. Deslize o disco pelo rosto.");
}
function updateCareClothButton(){
 const button=$("careClothBtn"),label=$("careClothLabel");if(!button||!label)return;
 button.setAttribute("aria-pressed",String(careWipeArmed));button.setAttribute("aria-label",careWipeArmed?"Tônico facial ativo. Deslize o disco pelo rosto.":"Aplicar tônico facial calmante");label.textContent=careWipeArmed?"Tônico ativo":"Aplicar tônico calmante";
}
function updateVacuumButton(){
 const button=$("vacuumBtn"),label=$("vacuumLabel");if(!button||!label)return;
 button.setAttribute("aria-pressed",String(vacuumArmed));button.setAttribute("aria-label",vacuumArmed?"Sugador ligado. Arraste pelos poros restantes.":"Ligar sugador");label.textContent=vacuumArmed?"Sugador ligado":"Ligar sugador";
}
function armVacuum(){
 if(vacuumArmed){vacuumArmed=false;isExtracting=false;sceneWrap.classList.remove("is-suctioning");$("toolCursor").classList.remove("active","pressing");updateVacuumButton();updateSceneHelp();updateCoachmark();toast("Sugador pausado.");return}
 vacuumArmed=true;sceneWrap.classList.add("is-suctioning");tool="vacuum";updateVacuumButton();updateSceneHelp();updateCoachmark();
 const rect=sceneWrap.getBoundingClientRect();showToolCursor(rect.left+rect.width/2,rect.top+rect.height*.58,"vacuum","Sugador");
 playSound("select");toast("Sugador ligado. Deslize sobre os poros restantes.");
}
function updateMaskButton(){
 const button=$("applyMaskBtn"),label=$("maskLabel");if(!button||!label)return;
 button.setAttribute("aria-pressed",String(maskArmed));button.setAttribute("aria-label",maskArmed?"Máscara hidratante ativa. Deslize o gel pelo rosto.":"Aplicar máscara hidratante");label.textContent=maskArmed?"Máscara ativa":"Aplicar máscara";
}
function armMask(){
 if(maskArmed){maskArmed=false;sceneWrap.classList.remove("is-masking");$("toolCursor").classList.remove("active","pressing");updateMaskButton();updateSceneHelp();updateCoachmark();toast("Aplicação da máscara pausada.");return}
 maskArmed=true;sceneWrap.classList.add("is-masking");updateMaskButton();updateSceneHelp();updateCoachmark();
 const rect=sceneWrap.getBoundingClientRect();showToolCursor(rect.left+rect.width/2,rect.top+rect.height*.58,"mask","Máscara hidratante");
 playSound("select");toast("Máscara hidratante pronta. Espalhe o gel pelo rosto.");
}
function updateSkinFinish(){
 if(!skinMat)return;
 const base=style==="cartoon"?.9:style==="realistic"?.52:.66,moisture=Math.max(steamProgress,careProgress,maskProgress)/100;
 skinMat.roughness=Math.max(.34,base-moisture*.16);skinMat.clearcoat=.04+moisture*.14;applySkinTint();
}
function applySkinTint(){
 if(!skinMat)return;
 skinMat.color.copy(skinBaseColor).lerp(rednessTint,skinRedness*.13);
}
function completeCareWipe(skipped=false){
 careWipeArmed=false;sceneWrap.classList.remove("is-wiping");careProgress=skipped?0:100;if(!skipped)skinRedness=0;updateCareClothButton();updateSkinFinish();
 if(!skipped){spots.forEach(spot=>{spot.parent?.remove(spot);spot.geometry.dispose();spot.material.dispose()});spots=[]}
 $("stageProgress").style.width="100%";$("stageProgressLabel").textContent="100%";updateSceneHelp();
 playSound("care");triggerHaptic("care");
 toast(skipped?"Tônico pulado. Vamos hidratar a pele.":"Tônico aplicado. A vermelhidão diminuiu; hora de hidratar.");
 setTimeout(()=>setStep("mask"),450);
}
function completeMask(skipped=false){
 maskArmed=false;sceneWrap.classList.remove("is-masking");maskProgress=skipped?0:100;
 if(skipped)clearMaskOverlay();
 updateMaskButton();updateSkinFinish();$("stageProgress").style.width="100%";$("stageProgressLabel").textContent="100%";
 playSound("care");triggerHaptic("care");toast(skipped?"Máscara pulada. Ritual concluído.":"Máscara hidratante aplicada. Ritual concluído!");
 setTimeout(()=>setStep("result"),450);
}
function cameraPreset(which){
 const poses={front:[0,.35,4.45],left:[-2.8,.35,3.45],right:[2.8,.35,3.45],under:[0,-1.25,4.1]};
 const p=poses[which];camera.position.set(...p);controls.target.set(0,.35,0);if(cozyMode)camera.position.copy(controls.target).add(camera.position.clone().sub(controls.target).multiplyScalar(.9));controls.update();
 document.querySelectorAll(".camera-btn").forEach(b=>b.classList.toggle("active",b.dataset.camera===which));
}
function zoom(f){const dir=camera.position.clone().sub(controls.target);dir.multiplyScalar(f);camera.position.copy(controls.target).add(dir);$("zoomLabel").textContent=(4.45/camera.position.distanceTo(controls.target)).toFixed(1)+"×"}
function toggleTouch(){touchMode=!touchMode;$("touchSqueeze").classList.toggle("active",touchMode);$("touchModeBtn").textContent=touchMode?"☝ Toque: ligado":"☝ Toque: desligado";$("touchModeBtn").setAttribute("aria-pressed",String(touchMode));toast(touchMode?"Use ferramentas por toque ou pressione os dois lados.":"Modo touch desativado")}
function padDown(e,side){e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);activePads.add(side);e.currentTarget.classList.add("pressed");$("toolCursor").classList.add("pressing");if(activePads.size===2&&selected)startExtract(selected)}
function padUp(e){activePads.clear();document.querySelectorAll(".squeeze-pad").forEach(b=>b.classList.remove("pressed"));$("toolCursor").classList.remove("pressing");isExtracting=false;extractionQueue=[]}
function onToolPointerCapture(e){
 const isSkinCareGesture=step==="extract"||step==="steam"&&steamArmed||step==="suction"&&vacuumArmed||step==="aftercare"&&careWipeArmed||step==="mask"&&maskArmed;
 if(!isSkinCareGesture||e.pointerType!=="touch")return;
 if(activeToolPointerId!==null&&activeToolPointerId!==e.pointerId){e.preventDefault();return}
 activeToolPointerId=e.pointerId;controls.enabled=false;e.preventDefault();renderer.domElement.setPointerCapture(e.pointerId);
}
function onDown(e){
 if(activeToolPointerId!==null&&e.pointerType==="touch"&&e.pointerId!==activeToolPointerId)return;
 pointerDown=true;
 if(step==="steam"){
  if(!steamArmed)return;controls.enabled=false;lastPoint={x:e.clientX,y:e.clientY};showToolCursor(e.clientX,e.clientY,"toner","Disco de algodão");$("toolCursor").classList.add("pressing");steamSweep(lastPoint,lastPoint,e);return;
 }
 if(step==="aftercare"){
  if(!careWipeArmed)return;controls.enabled=false;lastPoint={x:e.clientX,y:e.clientY};wipeCount=0;wipeSoundPlayed=false;showToolCursor(e.clientX,e.clientY,"toner","Tônico facial");$("toolCursor").classList.add("pressing");careGestureStart=toolContactPoint(e);careWipeSweep(lastPoint,lastPoint,e);return;
 }
 if(step==="suction"){
  if(!vacuumArmed)return;controls.enabled=false;lastPoint={x:e.clientX,y:e.clientY};showToolCursor(e.clientX,e.clientY,"vacuum","Sugador");$("toolCursor").classList.add("pressing");careGestureStart=toolContactPoint(e);vacuumSweep(lastPoint,lastPoint,e);return;
 }
 if(step==="mask"){
  if(!maskArmed)return;controls.enabled=false;lastPoint={x:e.clientX,y:e.clientY};showToolCursor(e.clientX,e.clientY,"mask","Máscara hidratante");$("toolCursor").classList.add("pressing");careGestureStart=toolContactPoint(e);maskSweep(lastPoint,lastPoint,e);return;
 }
 if(step==="extract"){
  showToolCursor(e.clientX,e.clientY);$("toolCursor").classList.add("pressing");
  lastPoint={x:e.clientX,y:e.clientY};toolPressOrigin=lastPoint;activeGesturePlug=null;wipeCount=0;wipeSoundPlayed=false;
  if(tool==="tissue"){wipeSpotsAlongPath(lastPoint,lastPoint,e);return}
 }
 const hit=pick(e);if(hit){
  selectPlug(hit);controls.enabled=false;
 if(step==="extract"&&tool==="scraper"){queueExtractionTargets([hit]);return}
  if(step==="extract"&&tool==="strip"){removeGroup(hit);return}
  if(step==="extract"&&tool==="tweezers")activeGesturePlug=hit;
  if(step==="extract")startExtract(hit);
 }
}
function onMove(e){
 if(activeToolPointerId!==null&&e.pointerType==="touch"&&e.pointerId!==activeToolPointerId)return;
 if(step==="extract")showToolCursor(e.clientX,e.clientY);
 else if(step==="steam"&&steamArmed)showToolCursor(e.clientX,e.clientY,"toner","Disco de algodão");
 else if(step==="suction"&&vacuumArmed)showToolCursor(e.clientX,e.clientY,"vacuum","Sugador");
 else if(step==="aftercare"&&careWipeArmed)showToolCursor(e.clientX,e.clientY,"toner","Tônico facial");
 else if(step==="mask"&&maskArmed)showToolCursor(e.clientX,e.clientY,"mask","Máscara hidratante");
 if(!pointerDown)return;
 if(step==="steam"&&steamArmed){const from=lastPoint||{x:e.clientX,y:e.clientY},to={x:e.clientX,y:e.clientY};steamSweep(from,to,e);lastPoint=to;return;}
 if(step==="aftercare"&&careWipeArmed){const from=lastPoint||{x:e.clientX,y:e.clientY},to={x:e.clientX,y:e.clientY};careWipeSweep(from,to,e);lastPoint=to;return}
 if(step==="suction"&&vacuumArmed){const from=lastPoint||{x:e.clientX,y:e.clientY},to={x:e.clientX,y:e.clientY};vacuumSweep(from,to,e);lastPoint=to;return}
 if(step==="mask"&&maskArmed){const from=lastPoint||{x:e.clientX,y:e.clientY},to={x:e.clientX,y:e.clientY};maskSweep(from,to,e);lastPoint=to;return}
 if(step==="extract"){
  const from=lastPoint||{x:e.clientX,y:e.clientY},to={x:e.clientX,y:e.clientY};
  if(tool==="tissue"){wipeSpotsAlongPath(from,to,e);lastPoint=to;return}
  if(tool==="scraper"){
   const scraped=findPlugsAlongPath(from,to,e.pointerType==="touch"?18:12,e);
   if(scraped.length)queueExtractionTargets(scraped);
   lastPoint=to;return;
  }
  if(tool==="tweezers"&&activeGesturePlug&&!activeGesturePlug.userData.removed&&toolPressOrigin&&toolPressOrigin.y-e.clientY>=18){
   startExtract(activeGesturePlug);activeGesturePlug=null;lastPoint=to;return;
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
 if(wipeCount)toast(`${wipeCount} resíduo${wipeCount===1?"":"s"} removido${wipeCount===1?"":"s"} da pele.`);
 activeToolPointerId=null;pointerDown=false;isExtracting=false;controls.enabled=!cameraLocked;$("toolCursor").classList.remove("pressing");
 extractionQueue=[];lastPoint=null;careGestureStart=null;toolPressOrigin=null;activeGesturePlug=null;wipeCount=0;wipeSoundPlayed=false;
}
function steamSweep(start,end,e){
 const contactPath=toolContactPath(start,end,e);start=contactPath.start;end=contactPath.end;
 const distance=Math.hypot(end.x-start.x,end.y-start.y),segments=Math.max(1,Math.ceil(distance/9));
 let previous=null,traveled=0;
 for(let i=0;i<=segments;i++){
  const amount=i/segments,x=start.x+(end.x-start.x)*amount,y=start.y+(end.y-start.y)*amount,hit=faceHitAt(x,y);
  if(!hit||Math.abs(hit.localPoint.x)>.78||hit.localPoint.y<-.25||hit.localPoint.y>1.45)continue;
  if(previous)traveled+=Math.hypot(x-previous.x,y-previous.y);
  previous={x,y};spawnTonicDab(hit.point,hit.normal);
 }
 if(traveled>0){steamProgress=Math.min(100,steamProgress+traveled/2.8);skinReaction=Math.min(1,skinReaction+.08);updateSkinFinish()}
 $("stageProgress").style.width=steamProgress+"%";$("stageProgressLabel").textContent=Math.round(steamProgress)+"%";
 if(steamProgress>=99.5){steamProgress=100;steamArmed=false;triggerHaptic("care");setStep("extract");toast("Pele preparada. Escolha uma ferramenta de extração.")}
}
function careWipeSweep(start,end,e){
 const contactPath=toolContactPath(start,end,e),contactStart=contactPath.start,contactEnd=contactPath.end;
 const distance=Math.hypot(contactEnd.x-contactStart.x,contactEnd.y-contactStart.y),segments=Math.max(1,Math.ceil(distance/11));
 let hasSkinContact=false;
 for(let i=0;i<=segments;i++){
  const amount=i/segments,x=contactStart.x+(contactEnd.x-contactStart.x)*amount,y=contactStart.y+(contactEnd.y-contactStart.y)*amount,hit=faceHitAt(x,y);
  if(!hit||Math.abs(hit.localPoint.x)>.78||hit.localPoint.y<-.25||hit.localPoint.y>1.45)continue;
  hasSkinContact=true;
  const {column,row}=coverageCell(x,y);
  if(careGestureStart&&Math.hypot(x-careGestureStart.x,y-careGestureStart.y)>=18)careCoverage.add(`${row}:${column}`);
  spawnWipeShine(hit.point,hit.normal);
 }
 if(hasSkinContact){
  wipeSpotsAlongPath(start,end,e);
  if(!wipeSoundPlayed){playSound("care");wipeSoundPlayed=true}
  skinReaction=Math.min(1,skinReaction+.06);
 }
 const nextProgress=Math.round(careCoverage.size/6*100);
 if(nextProgress!==careProgress){careProgress=nextProgress;skinRedness=skinRednessAtAftercare*(1-careCoverage.size/6);updateSkinFinish();$("stageProgress").style.width=careProgress+"%";$("stageProgressLabel").textContent=careProgress+"%"}
 if(careCoverage.size>=6)completeCareWipe();
}
function vacuumSweep(start,end,e){
 const contactPath=toolContactPath(start,end,e),contactStart=contactPath.start,contactEnd=contactPath.end;
 const distance=Math.hypot(contactEnd.x-contactStart.x,contactEnd.y-contactStart.y),segments=Math.max(1,Math.ceil(distance/12));
 for(let i=0;i<=segments;i++){
  const amount=i/segments,x=contactStart.x+(contactEnd.x-contactStart.x)*amount,y=contactStart.y+(contactEnd.y-contactStart.y)*amount,hit=faceHitAt(x,y);
  if(!hit||Math.abs(hit.localPoint.x)>.78||hit.localPoint.y<-.25||hit.localPoint.y>1.45)continue;
  const {column,row}=coverageCell(x,y);
  if(careGestureStart&&Math.hypot(x-careGestureStart.x,y-careGestureStart.y)>=18)vacuumCoverage.add(`${row}:${column}`);
  spawnSuctionPuff(hit.point,hit.normal);
 }
 const targets=findPlugsAlongPath(start,end,e.pointerType==="touch"?34:22,e),endpoint=pick(e);
 if(endpoint&&!targets.includes(endpoint))targets.push(endpoint);
 if(targets.length)queueExtractionTargets(targets.slice(0,4));
 vacuumProgress=Math.round(vacuumCoverage.size/6*100);$("stageProgress").style.width=vacuumProgress+"%";$("stageProgressLabel").textContent=vacuumProgress+"%";
 if(vacuumCoverage.size===6&&plugs.every(plug=>plug.userData.removed))completeSuction();
}
function completeSuction(){
 vacuumArmed=false;isExtracting=false;sceneWrap.classList.remove("is-suctioning");updateVacuumButton();
 triggerHaptic("care");playSound("care");toast("Sucção concluída. Aplique o tônico facial calmante.");setStep("aftercare");
}
function maskSweep(start,end,e){
 const contactPath=toolContactPath(start,end,e),contactStart=contactPath.start,contactEnd=contactPath.end;
 const distance=Math.hypot(contactEnd.x-contactStart.x,contactEnd.y-contactStart.y),segments=Math.max(1,Math.ceil(distance/11));
 let touched=false;
 for(let i=0;i<=segments;i++){
  const amount=i/segments,x=contactStart.x+(contactEnd.x-contactStart.x)*amount,y=contactStart.y+(contactEnd.y-contactStart.y)*amount,hit=faceHitAt(x,y);
  if(!hit||Math.abs(hit.localPoint.x)>.78||hit.localPoint.y<-.25||hit.localPoint.y>1.45)continue;
  touched=true;
  const {column,row}=coverageCell(x,y);
  if(careGestureStart&&Math.hypot(x-careGestureStart.x,y-careGestureStart.y)>=18)maskCoverage.add(`${row}:${column}`);
  addMaskPatch(x,y,hit.point);
 }
 if(touched&&!wipeSoundPlayed){playSound("care");wipeSoundPlayed=true}
 const nextProgress=Math.round(maskCoverage.size/6*100);
 if(nextProgress!==maskProgress){maskProgress=nextProgress;updateSkinFinish();$("stageProgress").style.width=maskProgress+"%";$("stageProgressLabel").textContent=maskProgress+"%"}
 if(maskCoverage.size>=6)completeMask();
}
function faceHitAt(clientX,clientY){
 const rect=renderer.domElement.getBoundingClientRect();
 mouse.x=((clientX-rect.left)/rect.width)*2-1;mouse.y=-((clientY-rect.top)/rect.height)*2+1;
 raycaster.setFromCamera(mouse,camera);
 const hit=raycaster.intersectObject(faceMesh,false)[0];if(!hit)return null;
 const normal=hit.face.normal.clone().applyMatrix3(new THREE.Matrix3().getNormalMatrix(faceMesh.matrixWorld)).normalize();
 return{point:hit.point,normal,localPoint:faceGroup.worldToLocal(hit.point.clone())};
}
function coverageCell(clientX,clientY){
 const rect=renderer.domElement.getBoundingClientRect();
 const x=(clientX-rect.left)/rect.width,y=(clientY-rect.top)/rect.height;
 const column=Math.min(2,Math.max(0,Math.floor((x-.1)/.8*3)));
 const row=y>.5?1:0;
 return{column,row};
}
function spawnTonicDab(point,normal){
 const now=performance.now();if(now-lastSteamPuffAt<85)return;lastSteamPuffAt=now;
 const mesh=new THREE.Sprite(new THREE.SpriteMaterial({map:getSoftGlowTexture(),color:0xd9c4d2,transparent:true,opacity:.32,depthWrite:false}));
 const size=.07+Math.random()*.025;mesh.position.copy(point).addScaledVector(normal,.025);mesh.scale.set(size,size,1);faceGroup.add(mesh);
 particles.push({mesh,velocity:new THREE.Vector3((Math.random()-.5)*.018,.012+Math.random()*.012,0),age:0,lifetime:.55,kind:"tonic",initialScale:size});
}
function spawnWipeShine(point,normal){
 const now=performance.now();if(now-lastWipeShineAt<60)return;lastWipeShineAt=now;
 const mesh=new THREE.Sprite(new THREE.SpriteMaterial({map:getSoftGlowTexture(),color:0xf0c7ca,transparent:true,opacity:.32,depthWrite:false}));
 const size=.075;mesh.position.copy(point).addScaledVector(normal,.022);mesh.scale.set(size,size*.62,1);faceGroup.add(mesh);
 particles.push({mesh,velocity:new THREE.Vector3(0,.006,0),age:0,lifetime:.42,kind:"care",initialScale:size});
}
function spawnSuctionPuff(point,normal){
 const now=performance.now();if(now-lastSteamPuffAt<90)return;lastSteamPuffAt=now;
 const mesh=new THREE.Sprite(new THREE.SpriteMaterial({map:getSoftGlowTexture(),color:0xc2dce4,transparent:true,opacity:.24,depthWrite:false}));
 const size=.065;mesh.position.copy(point).addScaledVector(normal,.026);mesh.scale.set(size,size,1);faceGroup.add(mesh);
 particles.push({mesh,velocity:new THREE.Vector3(0,0,0),age:0,lifetime:.24,kind:"care",initialScale:size});
}
function addMaskPatch(clientX,clientY,worldPoint){
 const now=performance.now();if(now-lastMaskDabAt<70)return;lastMaskDabAt=now;
 const rect=sceneWrap.getBoundingClientRect(),stamp=document.createElement("span");
 stamp.className="mask-stamp";stamp.maskPoint=worldPoint.clone();stamp.style.left=`${clientX-rect.left}px`;stamp.style.top=`${clientY-rect.top}px`;sceneWrap.append(stamp);maskStamps.push(stamp);
}
function updateMaskStamps(){
 if(!maskStamps.length||!camera||!renderer)return;
 camera.updateMatrixWorld();const rect=renderer.domElement.getBoundingClientRect();
 maskStamps.forEach(stamp=>{
  const point=stamp.maskPoint.clone().project(camera);
  const visible=point.x>=-1&&point.x<=1&&point.y>=-1&&point.y<=1&&point.z>=-1&&point.z<=1;
  stamp.style.display=visible?"block":"none";
  stamp.style.left=`${(point.x+1)*.5*rect.width}px`;stamp.style.top=`${(1-point.y)*.5*rect.height}px`;
 });
}
function getSoftGlowTexture(){
 if(steamPuffTexture)return steamPuffTexture;
 const canvas=document.createElement("canvas");canvas.width=64;canvas.height=64;const context=canvas.getContext("2d");
 const gradient=context.createRadialGradient(32,32,1,32,32,31);gradient.addColorStop(0,"rgba(255,255,255,.55)");gradient.addColorStop(.45,"rgba(255,255,255,.23)");gradient.addColorStop(1,"rgba(255,255,255,0)");context.fillStyle=gradient;context.fillRect(0,0,64,64);steamPuffTexture=new THREE.CanvasTexture(canvas);
 return steamPuffTexture;
}
function pick(e){
 const contact=toolContactPoint(e),clientX=contact.x,clientY=contact.y;
 const r=renderer.domElement.getBoundingClientRect();mouse.x=((clientX-r.left)/r.width)*2-1;mouse.y=-((clientY-r.top)/r.height)*2+1;raycaster.setFromCamera(mouse,camera);
 const hits=raycaster.intersectObjects(plugs.filter(p=>!p.userData.removed).map(p=>p.children[1]),false);
 if(hits.length){const mesh=hits[0].object;return plugs.find(p=>p.children[1]===mesh)||null}
 const touchRadius=e.pointerType==="touch"?42:30,screenPosition=new THREE.Vector3();let nearest=null,nearestDistance=touchRadius;
 for(const plug of plugs){
  if(plug.userData.removed)continue;
  if(!projectToClient(plug,r,screenPosition))continue;
  const distance=Math.hypot(clientX-screenPosition.x,clientY-screenPosition.y);
  if(distance<nearestDistance){nearest=plug;nearestDistance=distance}
 }
 return nearest;
}
function toolContactPoint(e){
 if(e.pointerType!=="touch")return{x:e.clientX,y:e.clientY};
 const cursor=$("toolCursor"),contact=toolContactPoints[cursor.dataset.tool],svg=$("toolCursorArt").querySelector("svg"),matrix=svg&&svg.getScreenCTM();
 if(!contact||!svg||!matrix||typeof svg.createSVGPoint!=="function")return{x:e.clientX,y:e.clientY};
 const point=svg.createSVGPoint();point.x=contact.x;point.y=contact.y;
 const screenPoint=point.matrixTransform(matrix);return{x:screenPoint.x,y:screenPoint.y};
}
function toolContactPath(start,end,e){
 const point=toolContactPoint(e),offsetX=point.x-e.clientX,offsetY=point.y-e.clientY;
 return{start:{x:start.x+offsetX,y:start.y+offsetY},end:{x:end.x+offsetX,y:end.y+offsetY}};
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
function findPlugsAlongPath(start,end,radius,e){
 if(e){const contactPath=toolContactPath(start,end,e);start=contactPath.start;end=contactPath.end}
 const rect=renderer.domElement.getBoundingClientRect(),screenPosition=new THREE.Vector3(),dx=end.x-start.x,dy=end.y-start.y,lengthSquared=dx*dx+dy*dy,found=[];
 for(const plug of plugs){
  if(plug.userData.removed||!projectToClient(plug,rect,screenPosition))continue;
  const amount=lengthSquared?Math.max(0,Math.min(1,((screenPosition.x-start.x)*dx+(screenPosition.y-start.y)*dy)/lengthSquared)):0;
  if(Math.hypot(screenPosition.x-(start.x+amount*dx),screenPosition.y-(start.y+amount*dy))<=radius)found.push({plug,amount});
 }
 found.sort((a,b)=>a.amount-b.amount);return found.map(item=>item.plug);
}
function wipeSpotsAlongPath(start,end,e){
 const contactPath=toolContactPath(start,end,e);start=contactPath.start;end=contactPath.end;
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
 if(step!=="extract"&&step!=="suction"||p.userData.removed)return;selected=p;isExtracting=true;
 skinReaction=Math.min(1,skinReaction+.35);
 if(!sessionStart){sessionStart=Date.now();startTimer()}
 if(tool==="tissue"){cleanLoose();return}
}
function removeGroup(p){
 const near=plugs.filter(q=>q!==p&&!q.userData.removed&&q.position.distanceTo(p.position)<.42);
 queueExtractionTargets([p,...near].slice(0,16));
}
function queueExtractionTargets(targets){
 const available=targets.filter(p=>p&&!p.userData.removed);
 if(!available.length)return;
 if(!isExtracting||!selected||selected.userData.removed){
  extractionQueue=[];startExtract(available.shift());
 }
 available.forEach(p=>{if(p!==selected&&!extractionQueue.includes(p))extractionQueue.push(p)});
}
function extractPlug(p,deltaSeconds){
 if(p.userData.removed)return;
 const hardness=p.userData.hardness;
 const holdSeconds=toolData[tool].holdSeconds||1.15;
 p.userData.progress=Math.min(1,p.userData.progress+deltaSeconds/holdSeconds*(1.2-hardness*.45)*(1-adjust.hardness/250));
 const t=p.userData.progress,stem=p.userData.stem,plug=p.userData.plug;
 const isVacuum=tool==="vacuum",isTweezers=tool==="tweezers",pressure=tool==="pusher"?t*.38:0;
 stem.visible=t>(isVacuum ? .3 : .18);stem.scale.y=Math.max(.08,t*(isTweezers?2.2:isVacuum?1.15:1.8));stem.position.z=p.userData.base*.8+t*(isVacuum ? .04 : .06);
 plug.position.z=p.userData.base*.3+t*(isVacuum ? .05 : isTweezers ? .18 : .12);plug.scale.setScalar(Math.max(.04,1-t*(isVacuum?1.15:.85)));
 p.userData.rim.scale.set(1-pressure,1-pressure,.25+pressure);
 p.userData.rim.material.color.set(t>.5?0xc77e78:0x9f6862);
 if(t>=1){
  p.userData.removed=true;p.visible=false;score+=Math.round(80*toolData[tool].precision);const length=p.userData.length*WORLD_UNITS_TO_MM;longest=Math.max(longest,length);
  collected.push({length,tool,at:Date.now()});makeSpot(p);spawnExtractionParticles(p);renderSpecimen();updateStats();
  skinReaction=Math.min(1,skinReaction+.65);skinRedness=Math.min(1,skinRedness+.09);updateSkinFinish();triggerHaptic("success");
  playSound("extract");
  if(plugs.every(q=>q.userData.removed)){
   toast(step==="extract"?"Todos os cravos removidos. Faça a etapa do sugador.":"Poros limpos pelo sugador.");
   if(step==="suction"&&vacuumCoverage.size===6)completeSuction();
  }
  continueQueuedExtraction();
 }
}
function continueQueuedExtraction(){
 let next=extractionQueue.shift();
 while(next&&next.userData.removed)next=extractionQueue.shift();
 if(next&&pointerDown){startExtract(next);return}
 isExtracting=false;extractionQueue=[];
}
function makeSpot(p){const spot=new THREE.Mesh(new THREE.SphereGeometry(p.userData.base*1.5,12,8),new THREE.MeshStandardMaterial({color:0xb77972,transparent:true,opacity:.52,roughness:1}));spot.position.copy(p.position);spot.quaternion.copy(p.quaternion);spot.scale.set(1,1,.15);faceGroup.add(spot);spots.push(spot)}
function spawnExtractionParticles(p){
 const base=p.userData.base;
 const ring=new THREE.Mesh(new THREE.RingGeometry(base*.7,base,24),new THREE.MeshBasicMaterial({color:0xffd9a8,transparent:true,opacity:.82,depthWrite:false,side:THREE.DoubleSide}));
 ring.position.copy(p.position).add(new THREE.Vector3(0,0,base*.22).applyQuaternion(p.quaternion));ring.quaternion.copy(p.quaternion);faceGroup.add(ring);
 particles.push({mesh:ring,kind:"extraction-ring",velocity:new THREE.Vector3(),age:0,lifetime:.48});
 for(let i=0;i<6;i++){
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(base*.32,8,6),new THREE.MeshStandardMaterial({color:p.userData.plug.material.color,roughness:.7,transparent:true,opacity:.95}));
  mesh.position.copy(p.position);mesh.position.x+=(Math.random()-.5)*base;mesh.position.y+=(Math.random()-.5)*base;faceGroup.add(mesh);
  particles.push({mesh,kind:"extraction",velocity:new THREE.Vector3((Math.random()-.5)*.2,.1+Math.random()*.22,(Math.random()-.5)*.12),age:0,lifetime:.42+Math.random()*.2});
 }
}
function updateParticles(delta){
 for(let i=particles.length-1;i>=0;i--){
  const particle=particles[i];particle.age+=delta;
  particle.mesh.position.addScaledVector(particle.velocity,delta);
  if(particle.kind==="extraction-ring"){const progress=particle.age/particle.lifetime;particle.mesh.scale.setScalar(1+progress*2.4);particle.mesh.material.opacity=.82*(1-progress)}
  else if(particle.kind==="steam"){particle.mesh.scale.setScalar(particle.initialScale*(1+particle.age*1.35));particle.mesh.material.opacity=.38*Math.max(0,1-particle.age/particle.lifetime)}
  else if(particle.kind==="care"||particle.kind==="tonic"||particle.kind==="mask"){particle.mesh.scale.set(particle.initialScale*(1+particle.age*.2),particle.initialScale*.72,1);particle.mesh.material.opacity=.34*Math.max(0,1-particle.age/particle.lifetime)}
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
function stepProgress(currentStep=step){
 return currentStep==="steam"?steamProgress:currentStep==="suction"?vacuumProgress:currentStep==="aftercare"?careProgress:currentStep==="mask"?maskProgress:currentStep==="result"?100:cleanPct();
}
function updateToolDock(){
 const visible=step==="extract"||step==="suction";$("dockTools").style.display=visible?"grid":"none";
 document.querySelectorAll(".dock-tool").forEach(button=>{
  const toolKey=button.dataset.tool,hidden=step==="suction"?toolKey!=="vacuum":toolKey==="vacuum";
  button.classList.toggle("hidden",hidden);button.classList.toggle("active",toolKey===tool);button.setAttribute("aria-pressed",String(toolKey===tool));
 });
}
function updateStats(){
 const removed=plugs.filter(p=>p.userData.removed).length,left=plugs.length-removed,pct=cleanPct();
 $("leftCount").textContent=left;$("removedCount").textContent=removed;$("statRemoved").textContent=removed;$("cleanliness").textContent=pct+"%";$("longest").textContent=longest.toFixed(1)+" mm";$("tightness").textContent=Math.round(pct*.85)+"%";
 $("stageProgress").style.width=stepProgress()+"%";$("stageProgressLabel").textContent=Math.round(stepProgress())+"%";
 updateExtractionAction(pct);
 if(challengeActive&&!challengeComplete&&removed>=12){challengeComplete=true;toast("Desafio concluído: você removeu 12 cravos!");playSound("care")}
}
function updateExtractionAction(pct){
 const button=$("nextAftercare"),ready=cozyMode||pct>=40,compact=window.matchMedia("(max-width: 360px)").matches;
 button.disabled=!ready;$("nextActionLabel").textContent=ready?(cozyMode?"Ir para sucção":compact?"Ir à sucção":"Concluir · Sugador"):compact?`${pct}/40%`:`Continue · ${pct}%`;
 button.setAttribute("aria-label",ready?"Concluir extração e ir à etapa do sugador":`Continue extraindo. ${pct}% removidos; 40% para avançar.`);
}
function startTimer(){if(cozyMode||timer)return;timerSegmentStart=Date.now();timer=setInterval(()=>{$("elapsed").textContent=fmt(Math.floor(sessionElapsed+(Date.now()-timerSegmentStart)/1000))},500)}
function pauseTimer(){if(!timer)return;sessionElapsed+=(Date.now()-timerSegmentStart)/1000;clearInterval(timer);timer=null;$("elapsed").textContent=fmt(Math.floor(sessionElapsed))}
function fmt(s){return String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0")}
function finishSession(){
 pauseTimer();
 let milestone=$("sessionMilestone").textContent;
 if(!leaderboardSaved){recordLeaderboardScore();milestone=applySessionProgress();leaderboardSaved=true}
 $("resultRemoved").textContent=plugs.filter(p=>p.userData.removed).length;$("resultClean").textContent=cleanPct()+"%";$("resultLongest").textContent=longest.toFixed(1)+" mm";$("resultScore").textContent=score;
 $("sessionMilestone").textContent=milestone;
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
 clearInterval(timer);timer=null;sessionStart=0;sessionElapsed=0;score=0;longest=0;steamProgress=0;careProgress=0;maskProgress=0;vacuumProgress=0;careCoverage.clear();vacuumCoverage.clear();maskCoverage.clear();careWipeArmed=false;maskArmed=false;vacuumArmed=false;careGestureStart=null;steamArmed=false;tool="pusher";skinRedness=0;skinRednessAtAftercare=0;clearMaskOverlay();beforeShot=null;challengeComplete=false;leaderboardSaved=false;updateSkinFinish();
 setGuest(guest);setStep("steam");$("elapsed").textContent=cozyMode?"Sem pressa":"00:00";$("roundLabel").textContent=String(Number($("roundLabel").textContent)+1).padStart(2,"0");updateStats();cameraPreset("front");
}
function resize(){
 const target=root.parentElement===homeScene?homeScene:sceneWrap,w=target.clientWidth,h=target.clientHeight;
 if(!w||!h)return;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setPixelRatio(qualityPixelRatio());renderer.setSize(w,h,false);updateSceneHelp();updateMaskStamps();if(step==="extract")updateExtractionAction(cleanPct());
}
function qualityPixelRatio(){
 const modest=(navigator.deviceMemory&&navigator.deviceMemory<=4)||(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=4);
 return Math.min(window.devicePixelRatio||1,window.matchMedia("(max-width: 760px)").matches||modest?1.25:1.75);
}
function updateSceneHelp(){
 $("sceneHelp").textContent=step==="extract"
  ?(window.matchMedia("(max-width: 760px)").matches?"Deslize a ferramenta sobre os cravos":"Clique e arraste sobre os cravos; arraste fora deles para girar")
  :step==="steam"?(steamArmed?"Deslize o disco de algodão pelo rosto":"Aplique o tônico emoliente e deslize")
  :step==="suction"?(vacuumArmed?"Deslize o sugador pelos poros restantes":"Ligue o sugador para começar")
  :step==="aftercare"?(careWipeArmed?"Deslize o disco pelo rosto":"Aplique o tônico facial calmante")
  :step==="mask"?(maskArmed?"Espalhe a máscara em gel pelo rosto":"Aplique a máscara hidratante")
  :"Arraste para girar · scroll para aproximar";
}
function onSceneKey(event){
 if(cameraLocked&&event.key.startsWith("Arrow")){event.preventDefault();return}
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
 requestAnimationFrame(animate);if(document.hidden)return;const dt=Math.min(animationClock?.getDelta()||.016,.05);animationTime+=dt;controls.update();updateParticles(dt);
 if(faceGroup&&!reducedMotion){
  const breath=Math.sin(animationTime*1.15);
  faceGroup.position.y=breath*.004+skinReaction*.006;
  faceGroup.rotation.z=Math.sin(animationTime*.42)*.002+skinReaction*.004;
  faceGroup.scale.y=1+breath*.0015;
  skinReaction=Math.max(0,skinReaction-dt*1.7);
 }
 if(isExtracting&&selected&&!selected.userData.removed){extractPlug(selected,dt);updateStats()}
 renderer.render(scene,camera);
}
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("show"),2100)}
function openModal(id){$(id).classList.remove("hidden")}
function closeModal(id){
 $(id).classList.add("hidden");
 if(id==="guideModal"&&!tutorialCompleted){
  tutorialCompleted=true;
  try{localStorage.setItem("skinMasterTutorialSeen","true")}
  catch(error){console.error("Não foi possível salvar o estado do tutorial.",error)}
 }
}
function refreshInstallButtons(){
 const installed=window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
 const ios=/iphone|ipad|ipod/i.test(navigator.userAgent)&&!installed,available=!installed&&(Boolean(deferredInstallPrompt)||ios);
 ["installBtn","homeInstallBtn"].forEach(id=>{const button=$(id);if(button)button.hidden=!available});
}
async function promptInstall(){
 if(!deferredInstallPrompt){
  toast(/iphone|ipad|ipod/i.test(navigator.userAgent)?"No iPhone: Compartilhar → Adicionar à Tela de Início.":"Use o menu do navegador e escolha “Instalar app” ou “Adicionar à tela inicial”.");
  return;
 }
 const promptEvent=deferredInstallPrompt;deferredInstallPrompt=null;refreshInstallButtons();
 await promptEvent.prompt();
 const choice=await promptEvent.userChoice;
 if(choice.outcome==="accepted")toast("Instalação iniciada.");
 refreshInstallButtons();
}
function registerServiceWorker(){
 if(!window.isSecureContext||!("serviceWorker" in navigator))return;
 navigator.serviceWorker.register("./service-worker.js").catch(error=>{
  console.error("Não foi possível registrar o modo instalável/offline.",error);
  toast("Não foi possível preparar a instalação neste navegador.");
 });
}

// Touch support: tap a pore to select; hold to extract with the active tool.

