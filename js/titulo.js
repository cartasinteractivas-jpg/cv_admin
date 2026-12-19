// MiWebPocket · Misma escala y anclaje para la vista previa y la portada.
const WPTitle = (() => {
  const fonts = ["system-ui","Georgia, serif","Trebuchet MS, sans-serif","Courier New, monospace",
    "Impact, sans-serif","Verdana, sans-serif","Garamond, serif","Arial Black, sans-serif"];
  const limit = (v,min,max,fallback) => Number.isFinite(Number(v)) ? Math.max(min,Math.min(max,Number(v))) : fallback;
  const color = (v,fallback) => /^#[0-9a-f]{6}$/i.test(v) ? v : fallback;
  const cache = new Map();
  let serial = 0;
  function defaults(s, fallback="#ffffff"){
    const t=s.tituloPortada||{};
    return {
      text:String(t.text||"").slice(0,100), x:limit(t.x,0,100,50), y:limit(t.y,0,100,25),
      size:limit(t.size??s.tituloSize,12,80,34), stroke:limit(t.stroke??s.tituloBordeW,0,4,0),
      glow:limit(t.glow,0,30,8), fill:color(t.fill||s.tituloFondo,color(fallback,"#ffffff")),
      edge:color(t.edge||s.tituloBorde,"#38bdf8"), light:color(t.light||s.tituloSombra||s.tituloBorde,"#38bdf8"),
      font:fonts.includes(t.font||s.font)?(t.font||s.font):fonts[0],
      custom:t.custom===true, url:String(t.url||""), name:String(t.name||"").slice(0,120)
    };
  }
  async function register(data){
    const family="MiWPTitulo"+(++serial);
    const face=new FontFace(family,data);
    await face.load();
    document.fonts.add(face);
    return family;
  }
  async function load(url){
    const u=new URL(url);
    if(u.protocol!=="https:"||!u.pathname.includes("/storage/v1/object/public/webpocket/"))throw Error("Fuente no disponible");
    if(!cache.has(u.href)){
      const pending=register("url("+JSON.stringify(u.href)+")").catch(e=>{cache.delete(u.href);throw e});
      cache.set(u.href,pending);
    }
    return cache.get(u.href);
  }
  function paint(el,t,label,customFont=""){
    const x=limit(t.x,0,100,50), y=limit(t.y,0,100,25);
    el.textContent=t.text.trim()||label;
    Object.assign(el.style,{
      position:"absolute",margin:"0",padding:"0",width:"max-content",maxWidth:"100%",
      left:x+"%",top:y+"%",transform:`translate(-${x}%,-${y}%)`,whiteSpace:"pre-line",
      fontFamily:customFont||t.font,fontWeight:customFont?"400":"800",fontStyle:"normal",fontSynthesis:"none",
      fontSize:`min(${t.size/3.66}cqw,${t.size/5.6}cqh)`,letterSpacing:"normal",lineHeight:"1.14",
      textAlign:"center",overflowWrap:"anywhere",textWrap:"balance",textTransform:"none",
      color:t.fill,webkitTextStroke:`${t.stroke/3.66}cqw ${t.edge}`,paintOrder:"stroke fill",
      textShadow:t.glow?`0 0 ${t.glow/3.66}cqw ${t.light},0 2px 4px #0008`:"none"
    });
    // Un nombre largo puede requerir varias líneas, sobre todo en horizontal.
    for(let n=0;n<4&&el.parentElement?.clientHeight&&el.offsetHeight>el.parentElement.clientHeight;n++){
      const ratio=el.parentElement.clientHeight/el.offsetHeight;
      el.style.fontSize=Math.max(1,parseFloat(getComputedStyle(el).fontSize)*ratio*.98)+"px";
    }
  }
  function layer(host,preview=false){
    const box=document.createElement("div"),el=document.createElement("h2");
    box.className="wp-title-area";
    Object.assign(box.style,{position:"absolute",inset:"3%",containerType:"size",pointerEvents:"none",zIndex:"5"});
    el.className="wp-cover-title";
    if(preview)Object.assign(el.style,{pointerEvents:"auto",touchAction:"none",userSelect:"none",cursor:"grab"});
    box.appendChild(el);
    host.appendChild(box);
    return el;
  }
  let observer;
  function mount(host,s,name){
    observer?.disconnect();
    if(!s.tituloPortada)return;
    const t=defaults(s), el=layer(host);
    let family="";
    const redraw=()=>paint(el,t,name,family);
    redraw();
    if(window.ResizeObserver){
      observer=new ResizeObserver(redraw);
      observer.observe(el.parentElement);
    }
    if(t.custom&&t.url)load(t.url).then(f=>{if(el.isConnected){family=f;redraw()}}).catch(()=>{});
  }
  return {fonts,defaults,register,load,paint,layer,mount};
})();

const WPTitleEditor = (() => {
  function markup(){
    const range=(key,label,min,max,step=1)=>`<label class="wpt-range"><span>${label} <output data-read="${key}"></output></span><input data-t="${key}" type="range" min="${min}" max="${max}" step="${step}"></label>`;
    const swatch=(key,label)=>`<label>${label}<input type="color" data-t="${key}"></label>`;
    return `<div class="wpt-edit">
      <label class="wpt-visible"><input type="checkbox" data-t="visible">Mostrar título y subtítulo</label>
      <label>Título de portada<input data-t="text" type="text" maxlength="100" autocomplete="off"></label>
      <small>Déjalo vacío para usar el nombre de tu perfil.</small>
      <div class="wpt-phone"><img alt="" hidden></div>
      <small>Arrastra el título en la pantalla o ajusta su posición aquí.</small>
      <div class="wpt-row">${["Arriba","Centro","Abajo"].map((label,i)=>`<button type="button" data-y="${[18,50,78][i]}">${label}</button>`).join("")}</div>
      <div class="wpt-row">${range("x","Horizontal",0,100)}${range("y","Vertical",0,100)}</div>
      ${range("size","Tamaño",12,80)}
      <label>Tipo de letra<select data-t="font">${WPTitle.fonts.map((f,i)=>`<option value="${i}">${i?f.split(",")[0]:"Sistema"}</option>`).join("")}<option value="custom" hidden>Mi fuente</option></select></label>
      <label class="wpt-upload">Subir fuente<input type="file" data-font accept=".ttf,.otf,.woff,.woff2"></label>
      <small>TTF, OTF, WOFF o WOFF2 de hasta 2 MB. Elige una fuente que puedas publicar en la web.</small>
      <small role="status" aria-live="polite" data-font-status></small>
      <div class="wpt-row">${swatch("fill","Letra")}${swatch("edge","Borde")}${swatch("light","Brillo")}</div>
      ${range("stroke","Grosor del borde",0,4,0.5)}
      ${range("glow","Intensidad del brillo",0,30)}
    </div>`;
  }
  function bind(form,c){
    const root=form?.querySelector(".wpt-edit");
    if(!root||root.titleSettings)return;
    let s={};
    try{s=typeof c.estilo_marco==="string"?JSON.parse(c.estilo_marco):c.estilo_marco||{}}catch{}
    const t=WPTitle.defaults(s,c.color_texto);
    const noteOtherEdit=e=>{if(!root.contains(e.target))form.dataset.changedOtherColors="1"};
    form.addEventListener("change",noteOtherEdit);
    form.addEventListener("input",noteOtherEdit);
    const get=k=>root.querySelector('[data-t="'+k+'"]');
    const phone=root.querySelector(".wpt-phone"),photo=phone.querySelector("img");
    if(c.urlfoto){photo.onerror=()=>photo.hidden=true;photo.src=c.urlfoto;photo.hidden=false}
    const text=WPTitle.layer(phone,true), box=text.parentElement;
    text.tabIndex=0;
    text.setAttribute("aria-label","Mover título con las flechas");
    if([true,1,"true"].includes(s.apertura?.showChat)){
      const note=document.createElement("small");
      note.textContent="Con el chat en portada, el título queda oculto. Puedes cambiarlo en Aspecto → Apertura.";
      root.querySelector(".wpt-visible").after(note);
    }
    const name=c.negocio||c.nombre||"MiWebPocket";
    get("text").placeholder=name;
    const visible=get("visible"),font=get("font"),file=root.querySelector("[data-font]");
    const option=font.querySelector('[value="custom"]'),status=root.querySelector("[data-font-status]");
    const controls=[...root.querySelectorAll("[data-t]")];
    const save=form.querySelector("button.submit");
    let dirty=false,loaded="",pending=null,loading=false,token=0;
    visible.checked=!(s.sin_titulo===true||[true,"true"].includes(c.sin_titulo)||[true,"true"].includes(c.ocultar_datos));
    function showCustom(label){
      option.hidden=false;
      option.textContent=label||"Mi fuente";
    }
    if(t.url)showCustom(t.name);
    font.value=t.custom&&t.url?"custom":String(WPTitle.fonts.indexOf(t.font));
    for(const input of controls){
      const k=input.dataset.t;
      if(k!=="visible"&&k!=="font")input.value=t[k];
    }
    function render(){
      for(const input of controls){
        const k=input.dataset.t;
        if(k==="visible"||k==="font")continue;
        t[k]=input.type==="range"?Number(input.value):input.value;
        const out=root.querySelector('[data-read="'+k+'"]');
        if(out)out.value=input.value+(k==="x"||k==="y"?"%":" px");
      }
      t.custom=font.value==="custom";
      if(!t.custom)t.font=WPTitle.fonts[Number(font.value)]||WPTitle.fonts[0];
      text.hidden=!visible.checked;
      WPTitle.paint(text,t,name,t.custom?loaded:"");
      for(const b of root.querySelectorAll("[data-y]"))b.setAttribute("aria-pressed",String(+b.dataset.y===t.y));
    }
    function change(){dirty=true;render()}
    root.addEventListener("input",e=>{if(e.target.matches("[data-t]"))change()});
    root.addEventListener("change",e=>{if(e.target.matches("[data-t]"))change()});
    for(const b of root.querySelectorAll("[data-y]"))b.onclick=()=>{get("y").value=b.dataset.y;change()};
    let drag=null;
    text.onpointerdown=e=>{
      if(e.button!==0)return;
      e.preventDefault();
      text.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,left:e.clientX,top:e.clientY,x:t.x,y:t.y};
    };
    text.onpointermove=e=>{
      if(!drag||e.pointerId!==drag.id)return;
      const w=box.clientWidth-text.offsetWidth,h=box.clientHeight-text.offsetHeight;
      if(w>0)get("x").value=drag.x+(e.clientX-drag.left)*100/w;
      if(h>0)get("y").value=drag.y+(e.clientY-drag.top)*100/h;
      change();
    };
    text.onlostpointercapture=()=>drag=null;
    text.onkeydown=e=>{
      const d={ArrowLeft:["x",-1],ArrowRight:["x",1],ArrowUp:["y",-1],ArrowDown:["y",1]}[e.key];
      if(!d)return;
      e.preventDefault();get(d[0]).value=t[d[0]]+d[1];change();
    };
    if(t.url)WPTitle.load(t.url).then(f=>{if(!token){loaded=f;render()}}).catch(()=>{
      if(!token)status.textContent="La fuente guardada no se pudo cargar. Puedes volver a subirla.";
    });
    file.onchange=async()=>{
      const f=file.files[0];
      if(!f)return;
      const id=++token;
      const ext=f.name.toLowerCase().split(".").pop();
      const magic={ttf:["00010000","74727565"],otf:["4f54544f"],woff:["774f4646"],woff2:["774f4632"]};
      loading=true;save.disabled=true;
      try{
        if(f.size>2*1024*1024)throw Error("La fuente supera los 2 MB.");
        const bytes=await f.arrayBuffer();
        const sig=Array.from(new Uint8Array(bytes,0,Math.min(bytes.byteLength,4)),b=>b.toString(16).padStart(2,"0")).join("");
        if(!Object.hasOwn(magic,ext)||!magic[ext].includes(sig))throw Error("Selecciona una fuente TTF, OTF, WOFF o WOFF2 válida.");
        const family=await WPTitle.register(bytes);
        if(id!==token)return;
        loaded=family;pending={f,ext};
        showCustom(f.name);font.value="custom";change();
        status.textContent="Fuente lista. Pulsa Guardar aspecto y colores para publicarla.";
      }catch(e){
        if(id===token){file.value="";status.textContent=e.message?.startsWith("La fuente supera")?e.message:"Archivo de fuente no válido. Se conserva la tipografía anterior."}
      }finally{if(id===token){loading=false;save.disabled=false}}
    };
    root.titleSettings=async(send,read)=>{
      if(loading)throw Error("Espera a que termine de cargar la fuente.");
      if(!dirty)return null;
      if(pending&&t.custom){
        const {f,ext}=pending;
        const kind=t.url.includes("/titulo_a.")?"titulo_b":"titulo_a";
        const fileData=await read(new Blob([f],{type:"font/"+ext}));
        const result=await send({action:"client_upload",kind,fileName:"titulo."+ext,fileData});
        const url=new URL(result.url||result.publicUrl);
        url.searchParams.set("v",String(Date.now()));
        try{await WPTitle.load(url.href)}catch{throw Error("No se pudo abrir la fuente subida. Revisa que Storage permita archivos de fuentes.")}
        t.url=url.href;t.name=f.name;pending=null;
      }
      return {tituloPortada:{...t},sin_titulo:!visible.checked};
    };
    render();
    if(window.ResizeObserver){
      const observer=new ResizeObserver(()=>{if(!box.isConnected)observer.disconnect();else render()});
      observer.observe(box);
    }
  }
  return {markup,bind};
})();
