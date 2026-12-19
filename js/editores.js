/* WebPocket · Extensiones del panel del titular */
(() => {
"use strict";
function wpFormLayout(cfg) {
  const fields = cfg.campos || [];
  const clamp = (v,lo,hi,def)=>Math.min(hi,Math.max(lo,Number.isFinite(+v) ? +v : def));
  let next=76;
  const controls=fields.map((f,i)=>{
    const h=f.tipo==="textarea"?106:70;
    const c={key:f.key,label:f.label,w:clamp(f.w,28,94,88),h,x:clamp(f.x,0,100,50),y:clamp(f.y,0,3000,next+h/2)};
    next+=h+14;
    return c;
  });
  const s=cfg.envio||{};
  controls.push({key:"_submit",label:cfg.enviar||"Enviar",w:clamp(s.w,28,94,88),h:52,x:clamp(s.x,0,100,50),y:clamp(s.y,0,3000,next+26)});
  const height=Math.max(600,next+92,...controls.map(c=>c.y+c.h/2+24));
  for(const c of controls){
    c.x=clamp(c.x,c.w/2+1,99-c.w/2,50);
    c.y=clamp(c.y,66+c.h/2,height-c.h/2-6,120);
  }
  return {height,controls};
}
function wpBox(c,h){
  return "left:"+c.x+"%;top:"+(100*c.y/h)+"%;width:"+c.w+"%;height:"+(100*c.h/h)+"%;";
}
function wpBackdrop(cfg){
  const color=/^#[\da-f]{6}$/i.test(cfg.fondo_color)?cfg.fondo_color:"#0b1424";
  const src=String(cfg.fondo_url||"").trim();
  const image=/^https:\/\/[^\s"'<>\\]+$/i.test(src)?"linear-gradient(#0003,#0003), url("+JSON.stringify(src)+")":"none";
  return {color,image};
}

const $=(el,s)=>el.querySelector(s);
const all=(el,s)=>Array.from(el.querySelectorAll(s));
const clean=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const client=()=>state.account?.client||state.account||{};
const marco=c=>{
  const raw=c?.estilo_marco||"{}";
  if(typeof raw==="object")return {...raw};
  return raw.trim().startsWith("{") ? JSON.parse(raw) : {};
};
async function saveSettings(patch) {
  const me=client(),account=state.account;
  const current=await window.send({action:"client_get"});
  if(account!==state.account||!current.client||String(current.client.codigo_cliente)!==String(me.codigo_cliente))
    throw Error("La cuenta cambió. Vuelve a entrar en el panel.");
  const estilo_marco=JSON.stringify({...marco(current.client),...patch});
  await window.send({action:"client_save",profile:{estilo_marco}});
  me.estilo_marco=estilo_marco;
  if(account.client)account.estilo_marco=estilo_marco;
  if(state.auth?.client)state.auth.client.estilo_marco=estilo_marco;
}
const readFile=file=>new Promise((resolve,reject)=>{
  const r=new FileReader();
  r.onload=()=>resolve(r.result);
  r.onerror=()=>reject(Error("No se pudo leer la imagen."));
  r.readAsDataURL(file);
});
function checkout(form){
  const me=client();
  const cfg=marco(me);
  const wa=cfg.redes?.whatsapp||me.whatsapp||me.telefono||me.celular;
  const box=document.createElement("label");
  box.style.cssText="display:flex;align-items:flex-start;gap:12px;padding:14px;border:1px solid #277560;border-radius:14px;background:#08251e;color:white";
  box.innerHTML='<input style="flex:none;width:18px;height:18px;accent-color:#34d399" type="checkbox" name="wp_cart_whatsapp" '+(cfg.cart_whatsapp===true?"checked":"")+'><span><b>Abrir WhatsApp al enviar el pedido</b><small style="display:block;margin-top:6px;color:#bde9d9;line-height:1.4">Primero se guarda en Pedidos. Después el comprador podrá enviar el resumen al WhatsApp del negocio.</small><small style="display:block;margin-top:6px">'+clean(wa||"Añade tu teléfono en Información.")+'</small></span>';
  form.prepend(box);
}
function movable(el,screen,move) {
  let start;
  el.addEventListener("pointerdown",e=>{
    if(e.button!==0)return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    start={x:e.clientX,y:e.clientY,u:parseFloat(el.style.left),v:parseFloat(el.style.top)};
    el.focus({preventScroll:true});
  });
  el.addEventListener("pointermove",e=>{
    if(!start||!el.hasPointerCapture(e.pointerId))return;
    const r=screen.getBoundingClientRect();
    move(start.u+(e.clientX-start.x)*100/r.width,start.v+(e.clientY-start.y)*100/r.height);
  });
  el.addEventListener("lostpointercapture",()=>start=null);
  el.onkeydown=e=>{
    const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
    if(dir){e.preventDefault();move(parseFloat(el.style.left)+dir[0],parseFloat(el.style.top)+dir[1]);}
  };
}
function formEditor(old){
  const cfg=marco(client()).formulario_publico||{};
  const initial=cfg.campos?.length?cfg.campos:[{label:"Nombre",key:"nombre",tipo:"text"},{label:"Teléfono",key:"telefono",tipo:"tel"}];
  let fields=initial.map(f=>({...f})),envio={...cfg.envio},selected=0,cover=false;
  const f=document.createElement("form");
  f.id="wp-layout-editor";f.className="card form wp-edit";
  old.replaceWith(f);
  f.innerHTML='<label class="checkline"><input name="activo" type="checkbox" '+(cfg.activo===false?"":"checked")+'> Mostrar formulario en la portada</label>'+
    '<label class="field">Título del formulario<input maxlength="120" name="titulo" required></label>'+
    '<div class="wp-pair"><label class="field">Botón de portada<input name="boton" maxlength="40" required></label><label class="field">Botón de envío<input name="enviar" maxlength="40" required></label></div>'+
    '<div class="wp-strip"><button type="button" data-page="form">Formulario</button><button type="button" data-page="cover">Portada</button></div>'+
    '<p class="wp-caption" data-hint></p><div class="wp-preview"><div data-viewport style="max-height:410px;overflow:auto;scrollbar-width:thin"><div class="wp-screen"></div></div></div>'+
    '<label class="field" data-size> Ancho del elemento seleccionado <output></output><input name="ancho" type="range" min="28" max="94"></label>'+
    '<button type="button" class="action" data-order>Ordenar campos automáticamente</button>'+
    '<section class="wp-compact"><b>Fondo del formulario</b><label class="field">Color de fondo<input type="color" name="fondo_color"></label>'+
    '<label class="field">Imagen de fondo<input type="file" accept="image/jpeg,image/png,image/webp" name="archivo"></label>'+
    '<label class="field">O pega el enlace de una imagen<input name="imagen" type="url" pattern="https://.+" placeholder="https://…"></label>'+
    '<button type="button" class="action" data-clear>Quitar imagen</button><small data-upload role="status"></small></section>'+
    '<b>Campos del formulario</b><div data-fields class="wp-edit"></div><button type="button" data-add class="action">＋ Añadir campo</button>'+
    '<p role="status" class="wp-caption" data-status></p><button type="submit" class="submit">Guardar formulario</button>';
  const n=f.elements,screen=$(f,".wp-screen"),status=$(f,"[data-status]"),save=$(f,"[type=submit]");
  n.titulo.value=cfg.titulo||"Déjanos tus datos";n.boton.value=cfg.boton||"Contacto";n.enviar.value=cfg.enviar||"Enviar";
  n.fondo_color.value=cfg.fondo_color||"#0b1424";n.imagen.value=cfg.fondo_url||"";
  let x=cfg.pos_x??50,y=cfg.pos_y??82,id=cfg.id||crypto.randomUUID();
  const build=()=>({activo:n.activo.checked,titulo:n.titulo.value.trim(),boton:n.boton.value.trim(),enviar:n.enviar.value.trim(),fondo_url:n.imagen.value.trim(),fondo_color:n.fondo_color.value,pos_x:x,pos_y:y,campos:fields,envio,id});
  function choose(i){
    selected=i;
    all(screen,"button").forEach((b,j)=>b.classList.toggle("chosen",j===i));
    all(f,"[data-field-edit]").forEach((b,j)=>b.classList.toggle("chosen",j===i));
    const w=(fields[i]||envio).w||88;
    n.ancho.value=w;$(f,"output").textContent=w+" %";
  }
  function draw(){
    const data=build(),layout=wpFormLayout(data);
    const height=cover?600:layout.height;
    const bg=wpBackdrop(cover?{fondo_url:client().urlfoto}:data);
    screen.style.backgroundColor=bg.color;screen.style.backgroundImage=bg.image;
    screen.style.aspectRatio="360 / "+height;
    screen.innerHTML='<div class="wp-heading">'+(cover?"":'×　'+clean(data.titulo))+'</div>';
    all(f,"[data-page]").forEach(b=>b.setAttribute("aria-pressed",String(cover===(b.dataset.page==="cover"))));
    $(f,"[data-size]").hidden=cover;$(f,"[data-order]").hidden=cover;
    $(f,"[data-hint]").textContent=cover?"Arrastra el botón que abrirá el formulario.":"Arrastra cada caja y el botón de envío. Toca un elemento para ajustar su ancho.";
    (cover?[{w:42,h:54,x,y,label:data.boton}]:layout.controls).forEach((c,i)=>{
      const btn=document.createElement("button");btn.type="button";
      if(cover||i===fields.length)btn.dataset.control="1";else btn.dataset.fieldKey=String(i);
      btn.textContent=c.label||"Campo";btn.style.cssText=wpBox(c,height);
      screen.append(btn);
      if(!cover)btn.onfocus=btn.onclick=()=>choose(i);
      movable(btn,screen,(a,b)=>{
        c.x=Math.max(c.w/2+1,Math.min(99-c.w/2,a));c.y=Math.max((cover?5:66)+c.h/2,Math.min(height-c.h/2-6,b*height/100));
        if(cover){x=c.x;y=c.y;}else Object.assign(fields[i]||envio,{x:c.x,y:c.y});
        btn.style.cssText=wpBox(c,height);
      });
    });
    if(!cover)choose(selected);
    else $(f,"[data-viewport]").scrollTop=0;
  }
  function order(){fields.forEach(c=>{delete c.x;delete c.y;});envio={w:envio.w};draw();}
  function editRows(){
    const rows=$(f,"[data-fields]");rows.replaceChildren();
    fields.forEach((field,i)=>{
      const row=document.createElement("div");
      row.className="wp-compact";row.dataset.fieldEdit=i;
      row.innerHTML='<label class="field">Campo '+(i+1)+'<input maxlength="80" required></label><select aria-label="Tipo del campo"><option value="text">Texto</option><option value="tel">Teléfono</option><option value="email">Correo</option><option value="textarea">Texto largo</option></select><div class="wp-row"><label><input type="checkbox"> Obligatorio</label><button type="button" class="action danger">Quitar</button></div>';
      const inp=$(row,"input"),tipo=$(row,"select"),req=$(row,"[type=checkbox]");
      inp.value=field.label;tipo.value=field.tipo||"text";req.checked=field.obligatorio!==false;
      inp.oninput=()=>{field.label=inp.value;selected=i;draw();};
      tipo.onchange=()=>{field.tipo=tipo.value;selected=i;draw();};
      req.onchange=()=>field.obligatorio=req.checked;
      $(row,"button").onclick=()=>{if(fields.length===1){status.textContent="Conserva al menos un campo.";return;}fields.splice(i,1);selected=0;editRows();draw();};
      rows.append(row);
    });
    $(f,"[data-add]").disabled=fields.length>=12;
  }

  $(f,"[data-add]").onclick=()=>{
    if(fields.length>=12)return;
    const last=wpFormLayout(build()).controls;
    const top=Math.max(...last.map(c=>c.y+c.h/2));
    fields.push({label:"Campo "+(fields.length+1),tipo:"text",obligatorio:true,...(envio.y?{y:top+50}:{})});
    if(envio.y)envio.y=top+130;
    cover=false;selected=fields.length-1;editRows();draw();
    $(f,"[data-viewport]").scrollTop=screen.scrollHeight;
  };
  n.ancho.oninput=()=>{(fields[selected]||envio).w=Number(n.ancho.value);draw();};
  $(f,"[data-order]").onclick=order;
  all(f,"[data-page]").forEach(b=>b.onclick=()=>{cover=b.dataset.page==="cover";draw();});
  [n.titulo,n.boton,n.enviar,n.fondo_color,n.imagen].forEach(input=>input.oninput=draw);
  const upload=$(f,"[data-upload]");
  $(f,"[data-clear]").onclick=()=>{n.archivo.value=n.imagen.value=upload.textContent="";cover=false;draw();};
  n.archivo.onchange=async()=>{
    const file=n.archivo.files?.[0];if(!file)return;
    save.disabled=n.archivo.disabled=n.imagen.disabled=$(f,"[data-clear]").disabled=true;
    try{
      upload.textContent="Subiendo imagen…";
      const r=await window.send({action:"client_upload",kind:"form_background",fileName:file.name,fileData:await readFile(file)});
      if(!r.url&&!r.publicUrl)throw Error("No se recibió la imagen.");
      n.imagen.value=r.url||r.publicUrl;cover=false;draw();upload.textContent="Imagen lista. Guarda el formulario.";
    }catch(e){upload.textContent=e.message;}
    finally{save.disabled=n.archivo.disabled=n.imagen.disabled=$(f,"[data-clear]").disabled=false;}
  };
  f.onsubmit=async e=>{
    e.preventDefault();if(save.disabled)return;
    const seen=new Set(["formulario_id","_submit","constructor","prototype","__proto__"]);
    for(const [i,field] of fields.entries()){
      field.label=field.label.trim();
      if(!field.label){status.textContent="Escribe el nombre de cada campo.";return;}
      const base=field.label.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_|_$/g,"").slice(0,40)||"campo_"+i;
      let k=base,j=1;while(seen.has(k))k=base+"_"+(++j);
      seen.add(k);field.key=k;
    }
    const data=build(),{controls}=wpFormLayout(data);
    if(!data.titulo||!data.boton||!data.enviar){status.textContent="Completa el título y los textos de los botones.";return;}
    for(let i=0;i<controls.length;i++){
      const a=controls[i],b=controls.slice(i+1).find(b=>Math.abs(b.x-a.x)<(b.w+a.w)/2 && Math.abs(b.y-a.y)<(b.h+a.h)/2);
      if(b){status.textContent="Se superponen «"+a.label+"» y «"+b.label+"». Muévelos o usa Ordenar campos automáticamente.";return;}
    }
    save.disabled=true;status.textContent="Guardando…";
    try{await saveSettings({formulario_publico:data});status.textContent="Formulario guardado.";}
    catch(e){status.textContent=e.message;}
    finally{save.disabled=false;}
  };
  editRows();draw();
}

function noticeEditor(f){
  const els=f.elements,host=$(f,"[data-notice-items]"),stage=$(f,"[data-notice-stage]"),drag=$(stage,"[data-notice-drag]");
  if(!host||!drag)return;
  const cfg=marco(client()).avisos_diseno||{};
  const records=JSON.parse(host.dataset.noticeRecords||"[]");
  const keys=["posicion","duracion_segundos","pos_x","pos_y","ancho_px","alto_px","texto_color","fondo_color","opacidad","tamano_texto"];
  const defaults=Object.fromEntries(keys.map(k=>[k,els[k].value]));
  const list=()=>all(host,"[data-notice-item]");
  const options={cart:"Carrito",carta:"Carta diaria",experience:"Experiencia",opcion:"Extra",maps:"Ubicación",custom_form:"Formulario",presentacion:"Botones de presentación",todas:"Todas las áreas"};
  for(const [k,label] of Object.entries(options))if(!els.posicion.querySelector('option[value="'+k+'"]'))els.posicion.add(new Option(label,k));
  const box=document.createElement("label");
  box.className="field";box.dataset.noticeNotClosed="";
  box.innerHTML='Ajustar posición y tamaño de<select aria-label="Aviso que se va a colocar"></select>';
  els.posicion.closest(".grid2").before(box);
  const select=$(box,"select"),designs=new WeakMap();
  let active;
  const closed=()=>els.tipo.value==="cerrado";
  const read=()=>Object.fromEntries(keys.map(k=>[k,els[k].value]));
  function sync(){
    if(closed()||!active)return;
    const w=+els.ancho_px.value,h=+els.alto_px.value;
    Object.assign(drag.style,{width:w/360*100+"%",height:h/600*100+"%",background:els.fondo_color.value,color:els.texto_color.value,opacity:els.opacidad.value/100,fontSize:Math.max(10,els.tamano_texto.value*0.65)+"px"});
    stage.style.aspectRatio="360 / 600";stage.style.height="auto";
    for(const [key,prop,size] of [["pos_x","left",w/360],["pos_y","top",h/600]]){
      const pad=1+size*50;
      const v=Math.min(100-pad,Math.max(pad,Number(els[key].value)));
      els[key].value=v;drag.style[prop]=v+"%";
    }
    drag.textContent=$(active,'[name="item_titulo"]').value||"Tu aviso";
    $(f,"[data-notice-width-value]").textContent=w+" px";
    $(f,"[data-notice-height-value]").textContent=h+" px";
    designs.set(active,read());
  }
  function show(item){
    active=item;if(!item||closed())return;
    const stored=designs.get(item)||defaults;
    for(const k of keys)els[k].value=stored[k]??defaults[k];
    if(!els.posicion.value)els.posicion.value="portada";
    sync();
  }
  function refresh(){
    const prev=list().includes(active)?active:list()[0];
    select.replaceChildren();
    list().forEach((item,i)=>{
      const id=item.dataset.noticeId,rec=records.find(r=>String(r.id)===id)||{};
      if(!designs.has(item)){
        const stored=cfg[id]||{};
        designs.set(item,{...defaults,...rec,...stored});
        if(stored.enlace_url){
          $(item,"[name=item_destino_tipo]").value="enlace";
          const input=$(item,"[name=item_destino]");input.type="url";input.value=stored.enlace_url;
        }
      }
      select.add(new Option((i+1)+" · "+($(item,"[name=item_titulo]").value||"Nuevo aviso"),i,false,item===prev));
    });
    show(prev);
  }
  refresh();
  const values=records.filter(r=>r.tipo!=="cerrado");
  let adEnabled=!values.length||values.some(r=>r.activo!==false);
  if(!closed())els.activo.checked=adEnabled;
  els.activo.addEventListener("change",()=>{if(!closed())adEnabled=els.activo.checked;});
  new MutationObserver(refresh).observe(host,{childList:true});
  select.onchange=()=>show(list()[+select.value]);
  f.addEventListener("input",e=>{
    if(closed())return;
    if(e.target.name==="item_titulo"){
      const i=list().indexOf(e.target.closest("[data-notice-item]"));
      if(i>=0)select.options[i].textContent=(i+1)+" · "+(e.target.value||"Nuevo aviso");
    }
    sync();
  });
  drag.addEventListener("pointermove",sync);
  els.tipo.addEventListener("change",()=>{
    box.hidden=closed();
    if(closed()){stage.style.height="360px";stage.style.aspectRatio="auto";}else {els.activo.checked=adEnabled;show(active);}
  });
  box.hidden=closed();
  const submit=$(f,"button.submit");
  function labelSave(){
    if(!closed())submit.textContent="Guardar configuración de avisos";
  }
  labelSave();
  els.tipo.addEventListener("change",labelSave);
  f.addEventListener("submit",async e=>{
    if(closed())return;
    e.preventDefault();e.stopImmediatePropagation();
    if(submit.disabled)return;
    const before=submit.textContent;
    submit.disabled=true;submit.textContent="Guardando…";
    try{
      sync();
      const rows=list().map(item=>{
        const get=k=>$(item,"[name=item_"+k+"]");
        const titulo=get("titulo").value.trim(),file=get("file").files[0],media_url=get("media_url").value.trim(),to=get("destino").value.trim();
        const start=get("fecha_inicio").value,end=get("fecha_fin").value;
        if(!titulo||(!file&&!/^https?:\/\//i.test(media_url)))throw Error("Cada aviso necesita un título y una imagen.");
        if(start&&end&&start>=end)throw Error("Revisa las fechas del aviso "+titulo+".");
        const wa=get("destino_tipo").value==="whatsapp";
        if(to&&(wa?!/^\d{9}$/.test(to.replace(/\D/g,"")):!/^https?:\/\//i.test(to)))throw Error("Revisa el destino de "+titulo+".");
        const detail=designs.get(item)||defaults;
        return {item,file,notice:{...detail,tipo:"programado",id:item.dataset.noticeId||undefined,titulo,activo:els.activo.checked,media_url,tipo_media:"imagen",contenido:"",fecha_inicio:start?new Date(start).toISOString():null,fecha_fin:end?new Date(end).toISOString():null,enlace_url:wa?"":to,enlace_whatsapp:wa?to.replace(/\D/g,""):"",intervalo_minutos:0}};
      });
      const meta={};
      for(const {item,file,notice} of rows){
        if(file){
          if(file.size>50*1024*1024)throw Error("La imagen supera los 50 MB.");
          const up=await window.send({action:"client_upload",kind:"aviso",fileName:file.name,fileData:await readFile(file)});
          notice.media_url=up.url||up.publicUrl;if(!notice.media_url)throw Error("No se pudo subir la imagen.");
          $(item,"[name=item_media_url]").value=notice.media_url;$(item,"[name=item_file]").value="";
        }
        let response;
        try { response=await window.send({action:"client_notice_save",notice}); }
        catch(e){
          // El esquema antiguo admite menos áreas. La posición exacta permanece en el perfil.
          if(notice.posicion==="portada"|| !/avisos_perfil.*check|check constraint.*avisos_perfil/i.test(e.message))throw e;
          response=await window.send({action:"client_notice_save",notice:{...notice,posicion:"portada"}});
        }
        const id=response.notice?.id||response.id||notice.id;
        if(!id)throw Error("El servidor no confirmó el aviso.");
        item.dataset.noticeId=String(id);
        meta[id]={...designs.get(item),enlace_url:notice.enlace_url};
        if(state._workspace?.notices){
          const a=state._workspace.notices,i=a.findIndex(n=>String(n.id)===String(id));
          a.splice(i<0?a.length:i,i<0?0:1,{...response.notice,...notice,id});
        }
      }
      await saveSettings({avisos_diseno:meta});
      await window.appAlert("Configuración de avisos guardada.");
    }catch(error){await window.appAlert(error.message);}
    finally{submit.disabled=false;submit.textContent=before;}
  },true);
}

// La pestaña visible "Adicionales" usa opcion-form. El formulario público
// se configura aparte, sin sobrescribir el contenido de opcion_extra.
function contactAccess(form) {
  const type = form.querySelector("#op-tipo");
  if (!type) return;
  const value = "formulario";
  if (!type.querySelector('option[value="formulario"]')) {
    type.add(new Option("Formulario de contacto",value));
  }
  let last = type.value === value ? "texto" : type.value;
  const shortcut = document.createElement("button");
  shortcut.type = "button";
  shortcut.className = "action";
  shortcut.dataset.openContact = "";
  shortcut.textContent = "Formulario de contacto";
  shortcut.style.cssText="display:block;width:100%;margin:0 0 14px;padding:12px;min-height:48px;background:#0d283d;color:#e1f4ff;border:1px solid #38bdf8;border-radius:14px;font-weight:800";
  form.before(shortcut);
  const section = document.createElement("section");
  section.hidden = true;
  section.setAttribute("aria-label","Formulario de contacto");
  section.innerHTML='<button type="button" class="action" data-contact-back style="width:100%;margin:0 0 14px">← Volver a Adicionales</button><h4 style="margin:0 0 12px">Formulario de contacto</h4><div data-contact-mount></div>';
  form.after(section);
  const back = section.querySelector("[data-contact-back]");
  let origin;
  function open(source) {
    if (!section.hidden) return;
    origin=source;
    if(!section.querySelector("#wp-layout-editor"))formEditor(section.querySelector("[data-contact-mount]"));
    type.value = last;
    form.style.display = "none";
    shortcut.style.display = "none";
    section.hidden = false;
    back.focus({preventScroll:true});
    section.scrollIntoView({block:"start",inline:"nearest"});
  }
  shortcut.onclick = ()=>open(shortcut);
  type.addEventListener("change", event=>{
    if(type.value!==value){last=type.value;return;}
    event.stopImmediatePropagation();
    open(type);
  },true);
  back.onclick = ()=>{
    section.hidden=true;
    form.style.removeProperty("display");
    shortcut.style.display="block";
    origin.focus({preventScroll:true});
    shortcut.scrollIntoView({block:"start",inline:"nearest"});
  };
}
// La página del panel reemplaza el contenido de #app al navegar.
const root=document.getElementById("app");
const mounted=new WeakSet();
function mount(){
  for(const [id,fn] of [["opcion-form",contactAccess],["cart-config-form",checkout],["client-form-builder",formEditor],["workspace-notice-form",noticeEditor]]){
    const el=document.getElementById(id);
    if(el&&!mounted.has(el)){mounted.add(el);fn(el);}
  }
}
if(root){new MutationObserver(mount).observe(root,{childList:true,subtree:true});mount();}
})();