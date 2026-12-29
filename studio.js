import * as T from "three";
import { createElement, Shuffle, X, Rotate3D, Check, Pencil, Pause, Play } from "lucide";
import { buildCharacter } from "./scene.js";
import { choices, colors, defaultLook, validLook } from "./character.js";
import { stridePose, pace } from "./figure.js";
import "./studio.css";

const icon = symbol => createElement(symbol).outerHTML;
const pages = {
  Face: {skin:"Skin tone", eyes:"Expression", beard:"Facial hair"},
  Hair: {hair:"Hairstyle", hairColor:"Hair colour"},
  Gear: {hat:"Headwear", glasses:"Eyewear"},
  Style: {outfit:"Outfit", jacket:"Top", pants:"Trousers", shoes:"Shoes", polish:"Nails"},
  Motion: {gait:"Movement style"},
};
const studio = new T.Scene();
studio.add(new T.HemisphereLight(0xfffaff,0xd6e4ff,2.15));
const key = new T.DirectionalLight(0xfff1db,2.05);
key.position.set(-3,5,4);
const rim = new T.DirectionalLight(0xffffff,2.4);
rim.position.set(2,3,-4);
studio.add(key,rim);
const camera = new T.OrthographicCamera(-1,1,1,-1,.1,10);
let renderer;
function resize(size) {
  renderer ??= new T.WebGLRenderer({ alpha:true, antialias:true });
  if (renderer.domElement.width !== size) renderer.setSize(size,size,false);
}
function renderModel(root, radius, y) {
  studio.add(root);
  camera.zoom = 1/radius;
  camera.position.set(0,y+.36,4);
  camera.lookAt(0,y,0);
  camera.updateProjectionMatrix();
  renderer.render(studio,camera);
  studio.remove(root);
}

// Reuse one context for the editor and the small portraits in the player list.
const portraits = new Map();
export function portrait(look, seat=0) {
  const id = JSON.stringify(look);
  if (portraits.get(seat)?.id !== id) {
    const root = new T.Group();
    buildCharacter(root,look,seat);
    resize(104);
    renderModel(root,.415,.19);
    portraits.set(seat,{id,src:renderer.domElement.toDataURL()});
  }
  return '<img class="avatar" alt="" src="'+portraits.get(seat).src+'">';
}

export function characterButton(button, session, post) {
  function label() {
    button.innerHTML = portrait(session.character || defaultLook) +
      '<span>'+(session.character ? "Edit character" : "Create character")+
      '<small>'+(session.character ? choices.gait[session.character.gait]+" · Saved to account" : "Design your look and moves")+'</small></span>'+icon(Pencil);
  }
  label();
  button.onclick = () => edit(session.character, async character => {
    const result = await post("character",{character});
    session.character = result.character;
    label();
  });
}

const localKey = "wt-offline-looks-v1";
export function offlineLooks() {
  try {
    const saved = JSON.parse(localStorage.getItem(localKey));
    if (Array.isArray(saved)) return saved.slice(0,10).map(look=>validLook(look) ? look : null);
  } catch { /* An invalid preference should not block a new match. */ }
  return [];
}

export function localCharacterButton(button, seat, look, onSave) {
  function label() {
    button.innerHTML = portrait(look || null,seat) +
      '<span>'+(look ? "Edit character" : "Create character")+
      (look ? '<small>'+choices.gait[look.gait]+'</small>' : '')+'</span>'+icon(Pencil);
    button.setAttribute("aria-label", (look ? "Edit" : "Create")+" character for Player "+(seat+1));
  }
  label();
  button.onclick = () => edit(look, character => {
    const saved = offlineLooks();
    saved[seat] = character;
    localStorage.setItem(localKey,JSON.stringify(saved));
    look = character;
    label();
    onSave?.(character);
  }, seat);
}

function edit(initial, save, localSeat) {
  let draft = {...(initial || defaultLook)}, page = "Face", angle = -.18;
  let moving = false, model, frame, start, dragging;
  const root = new T.Group();
  const dialog = document.createElement("dialog");
  dialog.className = "studio";
  dialog.setAttribute("aria-label","Character studio");
  dialog.innerHTML = `
    <div class="studio-title">${localSeat == null ? "Character studio" : "Player "+(localSeat+1)+" · Character studio"}<button aria-label="Close">${icon(X)}</button></div>
    <div class="studio-grid">
      <div class="runway"><div class="rotation">${icon(Rotate3D)} Drag to turn</div>
        <div class="model"></div>
        <button class="motion"></button>
      </div>
      <div class="wardrobe">
        <div class="studio-tabs">${Object.keys(pages).map(name=>'<button>'+name+'</button>').join("")}</div>
        <div class="options"></div>
      </div>
    </div>
    <div class="studio-error" role="alert"></div>
    <div class="studio-actions"><button class="shuffle">${icon(Shuffle)} Shuffle</button>
      <button class="reset">Reset</button><button class="store">${icon(Check)} Save character</button></div>`;
  document.body.append(dialog);
  const find = s => dialog.querySelector(s);
  const tabs = [...dialog.querySelectorAll(".studio-tabs button")];
  const stage = find(".model");
  function draw(now) {
    const phase = moving ? (now-start)*Math.PI*2/(820*pace[draft.gait]) : 0;
    stridePose(model,phase);
    root.rotation.y = angle;
    const close = !moving && ["Face","Hair","Gear"].includes(page);
    renderModel(root, close ? .49 : moving ? .87 : .71, close ? .18 : moving ? .21 : .083);
    if (moving) frame = requestAnimationFrame(draw);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    root.clear();
    model = buildCharacter(root,draft,localSeat);
    start = performance.now();
    resize(560);
    stage.append(renderer.domElement);
    draw(start);
    find(".motion").innerHTML = icon(moving ? Pause : Play)+(moving ? "Pause" : "Preview")+" · "+choices.gait[draft.gait];
  }
  function controls() {
    tabs.forEach(t=>t.setAttribute("aria-pressed",t.textContent===page));
    const list = find(".options");
    list.innerHTML = Object.entries(pages[page]).map(([key,title]) =>
      '<fieldset><legend>'+title+(colors[key] ? ' · '+choices[key][draft[key]] : '')+'</legend>'+
      choices[key].map((name,i)=>{
        const swatch = colors[key]?.[i];
        return '<button data-key="'+key+'" data-index="'+i+'" aria-label="'+title+' '+name+'" title="'+name+
          '" aria-pressed="'+(draft[key]===i)+'"'+(swatch ? ' class="swatch" style="--tint:'+swatch+'"' : '')+'>'+
          (swatch ? icon(Check) : name)+'</button>';
      }).join("")+'</fieldset>').join("");
    refresh();
  }
  for(const tab of tabs) tab.onclick = ()=>{
    page=tab.textContent;
    moving=page==="Motion";
    angle=moving ? -.72 : -.18;
    find(".options").scrollTop=0;
    controls();
  };
  find(".options").onclick = e=>{
    const button = e.target.closest("button");
    if(!button) return;
    const {key,index}=button.dataset;
    draft[key]=Number(index);
    moving=key==="gait";
    controls();
    find('[data-key="'+key+'"][data-index="'+index+'"]').focus({preventScroll:true});
  };
  stage.onpointerdown = e=>{
    stage.setPointerCapture(e.pointerId);
    dragging=e.clientX;
  };
  stage.onlostpointercapture = ()=>{ dragging=undefined; };
  stage.onpointermove = e=>{
    if(dragging===undefined) return;
    angle+=(e.clientX-dragging)*.018;
    dragging=e.clientX;
    if(!moving) draw(performance.now());
  };
  find(".motion").onclick=()=>{ moving=!moving; refresh(); };
  find(".shuffle").onclick=()=>{
    for(const [key,opts] of Object.entries(choices)) draft[key]=Math.floor(Math.random()*opts.length);
    controls();
  };
  find(".reset").onclick=()=>{draft={...(initial || defaultLook)};controls();};
  find(".studio-title button").onclick=()=>dialog.close();
  dialog.oncancel=e=>{ if(find(".store").disabled) e.preventDefault(); };
  dialog.onclose=()=>{cancelAnimationFrame(frame); dialog.remove();};
  find(".store").onclick=async()=>{
    dialog.querySelectorAll("button").forEach(b=>b.disabled=true);
    try {
      await save(draft);
      dialog.close();
    } catch(err) {
      find(".studio-error").textContent=err.message;
      dialog.querySelectorAll("button").forEach(b=>b.disabled=false);
      refresh();
    }
  };
  controls();
  dialog.showModal();
}
