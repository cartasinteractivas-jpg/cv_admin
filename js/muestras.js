/* WebPocket · Inicio de muestra y acceso al editor de formularios */
;(()=>{
"use strict";
const root=document.getElementById("app");
if(!root)return;
function additionalContent(form){
  const select=form.querySelector("#op-tipo");
  if(!select||select.querySelector('option[value="formulario"]'))return;
  select.add(new Option("Formulario de contacto","formulario"));
  const field=select.closest(".field");
  const title=form.querySelector("h4"),intro=form.querySelector("h4+p");
  if(title)title.textContent="Adicionales";
  if(intro)intro.textContent="Elige una opción del menú o configura el formulario de contacto.";
  if(field)form.insertBefore(field,form.querySelector('[name="boton"]')?.closest(".field")||null);
  const fields=document.createElement("fieldset");
  fields.id="op-extra-fields";fields.className="form";
  for(const el of [...form.children])if(![title,intro,field].includes(el))fields.append(el);
  form.append(fields);
  const place=document.createElement("section");
  place.id="wp-form-place";place.hidden=true;
  form.after(place);
  function sync(){
    const show=select.value==="formulario";
    fields.disabled=show;fields.hidden=show;place.hidden=!show;
    if(show&&!place.firstElementChild){
      // editores.js reconoce este punto de montaje y carga el diseño guardado.
      const slot=document.createElement("div");
      slot.id="client-form-builder";
      slot.textContent="Abriendo el editor de formulario…";
      place.append(slot);
    }
  }
  select.addEventListener("change",sync);
  form.addEventListener("submit",e=>{
    if(select.value==="formulario"){e.preventDefault();e.stopImmediatePropagation()}
  },true);
  sync();
}
const original=new Map();
let last=null,cart={},initial=true;

      // Perfiles de muestra. El carrito, las fechas y el formulario son locales.
      const wpSamples = (() => {
        const services = [
          [["Organización de agenda",35],["Gestión documental",55]],
          [["Limpieza de hogar",75],["Limpieza de oficina",95]],
          [["Consulta general",60],["Consulta de seguimiento",45]],
          [["Visita técnica",45],["Presupuesto de obra",80]]
        ];
        const catalogStyle={5:"swipe",6:"market",7:"lista",8:"grilla"};
        const paths = {
    cart:"M2 4h3l3 12h11l2-9H6M8 12h12M10 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0M20 20a1 1 0 1 1-2 0 1 1 0 0 1 2 0",
          bag:"M4 7h16l1 14H3L4 7Z M8 9V6a4 4 0 0 1 8 0v3",
          next:"m9 5 7 7-7 7",prev:"m15 5-7 7 7 7",
          arrow:"M4 12h16m-7-7 7 7-7 7",
          pin:"M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
          doc:"M5 3h10l4 4v14H5zM14 3v5h5M9 12h6M9 16h4",
          calendar:"M3 5h18v16H3zM3 10h18M8 3v4M16 3v4M7 14h2m4 0h2M7 17h2",
          contact:"M4 4h16v13H9l-5 4ZM8 9h8m-8 4h5",
          share:"M8 12v8h12v-8M14 15V3m-5 5 5-5 5 5",
          more:"M3 6h18M3 12h18M3 18h18"
        };
        const icon=k=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
        const cv=p=>p.tipo_perfil==="CV";
        const service=p=>cv(p)||p.numero_perfil===7;

        const money=n=>"S/ "+Number(n).toFixed(2);
        const localDay=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Lima"}).format(new Date());
        const optionsFor=p=>({
          1:["Remoto","Presencial"],2:["Regular","Profunda"],3:["Presencial","Videollamada"],4:["Casa","Departamento"],
          5:["Miel aparte","Con miel"],6:["Masa clásica","Masa delgada"],7:["Mañana","Tarde"],8:["S","M","L","XL"]
        })[p.numero_perfil];
        function rows(p){
          const src=cv(p)?services[p.numero_perfil-1].map(([descripcion,precio])=>({descripcion,precio,stock:5})):productsFor(p);
          return src.filter(x=>x.stock==null||Number(x.stock)>0);
        }
        const basket=()=>cart;
        const entries=()=>Object.values(basket()).filter(item=>item?.qty>0);
        const count=()=>entries().reduce((a,b)=>a+b.qty,0);
        const total=()=>entries().reduce((a,b)=>a+b.qty*b.price,0);
        const panelButton=(name,label,ico="")=>`<button type="button" data-panel="${name}">${ico?icon(ico):""}${esc(label)}</button>`;
        // Las claves y la distribución corresponden a Aspecto > Botones.
  const formats={
    "1g":"1 botón grande","1g2p":"1 grande + 2 pequeños","3g":"3 botones grandes",
    "2g":"2 botones grandes","1g1p":"1 grande + 1 pequeño","2g2p":"2 grandes + 2 pequeños"
  };
  const covers=[
    ["1g","#1806dc",["experience","Ver experiencia"]],
    ["1g2p","#006544",["experience","Mi experiencia"],["questions","Preguntas"],["download-cv","Descargar CV"]],
    ["2g","#006679",["experience","Trayectoria"],["questions","Preguntas frecuentes"]],
    ["1g1p","#91410e",["experience","Ver experiencia"],["share-cv","Compartir CV"]],
    ["2g2p","#872d53",["products","Ver carta del día"],["hoursDemo","Horario de atención"],["gallery","Videos"],["questions","Preguntas"]],
    ["3g","#b51c2c",["products","Pedir pizza"],["hoursDemo","Horarios"],["questions","Preguntas frecuentes"]],
    ["1g2p","#123d75",["products","Reservar servicio"],["hoursDemo","Horarios"],["gallery","Videos"]],
    ["1g","#1806dc",["auctionDemo","Subastas en vivo!"]]
  ];
  const cover=p=>covers[p.numero_perfil-1]||covers[0];
  // Los cuatro iconos se dibujan localmente también en la ficha de información.
  function sampleSocial(){
    const note="M22 8h4c.4 3.5 2.4 5.7 6 6v4a11 11 0 0 1-6-2v8a8 8 0 1 1-9-8v4a4 4 0 1 0 5 4Z";
    const logos={
      Facebook:'<circle cx="20" cy="20" r="20" fill="#1877f2"/><path fill="white" d="M23 40V24h5l1-6h-6v-3c0-2 1-3 3-3h3V7c-7-1-12-.5-12 8v3h-5v6h5v16Z"/>',
      Instagram:`<defs><radialGradient id="wp-ig" cx=".2" cy="1" r="1.1"><stop stop-color="#ffd439"/><stop offset=".55" stop-color="#f6275a"/><stop offset="1" stop-color="#7d39d0"/></radialGradient></defs>
        <circle cx="20" cy="20" r="20" fill="url(#wp-ig)"/><g stroke="white" stroke-width="2.4" fill="none"><rect x="8" y="8" width="24" height="24" rx="7"/><circle cx="20" cy="20" r="5.8"/></g><circle cx="27" cy="13" r="1.6" fill="white"/>`,
      TikTok:`<circle cx="20" cy="20" r="20" fill="#08090b"/><path fill="#25f4ee" transform="translate(-1 -1)" d="${note}"/><path fill="#fe2c55" transform="translate(1 1)" d="${note}"/><path fill="white" d="${note}"/>`,
      WhatsApp:`
      <circle cx="20" cy="20" r="20" fill="#20c661"/>
      <path d="M7.7 32.5l1.85-6.4A12.25 12.25 0 1 1 14 30.55z" fill="none" stroke="#fff" stroke-width="2.2"/>
      <path fill="#fff" d="M14 13.5q.7-.7 2.2-.4l1.9 4.2c.3.75-.8 1.65-1.5 2.4q1.6 3.1 5.2 4.3l1.8-2.1q.3-.3.9 0l3.65 1.7c.3 2.4-1.7 4-4.2 4-4.7-.6-10.9-5.7-11.3-10.7q-.1-2 1.35-3.4Z"/>`
    };
    return `<div class="social-float">${Object.entries(logos).map(([network,logo])=>
      `<button type="button" data-demo-social="${network}" title="${network}" aria-label="${network}"><svg width="100%" height="100%" viewBox="0 0 40 40" aria-hidden="true">${logo}</svg></button>`
    ).join("")}</div>`;
  }
  const headings=[
    ["Tu agenda\nen orden","Georgia,serif","#fff","#163052"],
    ["Limpieza\na fondo","Verdana,sans-serif","#a7ffdd","#092f29"],
    ["Salud a tu lado","Georgia,serif","#e2ffff","#064e5e"],
    ["Obras y acabados","Impact,sans-serif","#ffd792","#522509"],
    ["Dulce Antojo","Georgia,serif","#ffe4c9","#85354c"],
    ["Forno Notte","Garamond,serif","#fff1ce","#7e1017"],
    ["Torque Andino","Arial Black,sans-serif","#ffdc59","#101b30"],
    ["Tinta Urbana","Impact,sans-serif","#ffffff","#1606cd"]
  ];
  function sampleHeading(p){
    const [label,family,fill,edge]=headings[p.numero_perfil-1]||headings[0];
    return `<h2 class="wp-sample-title" style="font-family:${family};color:${fill};-webkit-text-stroke:1.5px ${edge}">${esc(label)}</h2>`;
  }
  function front(p){
    const [layout,color,...actions]=cover(p);
    const menu=cv(p)?[["products","Servicios"],["contactDemo","Formulario"],["demoMore","Información"]]:
      p.numero_perfil===8?[["products","Productos"],["auctionDemo","Subastas"],["reviewsDemo","Opiniones"]]:
      [["maps","Ubicación"],["contactDemo","Formulario"],["demoMore","Información"]];
    const actionButtons=actions.map(([key,label])=>key==="download-cv"||key==="share-cv"?
      `<button type="button" data-${key}>${esc(label)}</button>`:panelButton(key,label)).join("");
    const cartButton=rows(p).length?`<button type="button" class="wp-bag" data-panel="${count()?'sampleOrder':'products'}" aria-label="Carrito, ${count()} artículos, ${money(total())}">${icon("cart")}<strong>S/. ${total().toFixed(2)}</strong></button>`:"";
    const video=document.getElementById("bg-video");
    const muted=video?.muted!==false;
    return `<section class="wp-sample" style="--cover-color:${color}" aria-label="Ejemplo de ${esc(title(p))}">
      <div class="wp-cover">
        <div class="wp-cover-top">
          <button type="button" data-sample-sound aria-label="${muted?'Activar sonido':'Silenciar'}">${muted?'🔇':'🔊'}</button>
          ${cartButton}
        </div>
        <div class="wp-cover-main">
          ${sampleHeading(p)}
          <nav class="wp-cover-menu" aria-label="Menú del perfil">
            <button type="button" aria-current="page" data-panel="none">Inicio</button>
            ${menu.map(item=>panelButton(...item)).join("")}
          </nav>
          ${sampleSocial()}
        </div>
        <div class="wp-cover-actions" data-layout="${layout}">${actionButtons}</div>
      </div>
      <footer class="wp-bottom">
        <nav class="wp-picker" aria-label="Cambiar de ejemplo">
          <b>MiWebPocket</b>
          <button type="button" data-profile="${(state.index+state.profiles.length-1)%state.profiles.length}" aria-label="Perfil anterior">${icon("prev")}</button>
          <button type="button" data-panel="samples">Ejemplos <span>${state.index+1}/${state.profiles.length}</span></button>
          <button type="button" data-next aria-label="Perfil siguiente">${icon("next")}</button>
        </nav>
        <div class="wp-access">${panelButton("register","Crear mi cuenta") + panelButton("login","Ingresar")}</div>
      </footer>
    </section>`;
  }
  function sheet(p,heading,body,footer="",back="none"){
          return `<aside class="overlay open wp-sample-layer"><section class="wp-sample-page" role="dialog" aria-label="${esc(heading)}">
            <header><button type="button" data-panel="${back}" aria-label="${back==="none"?"Cerrar":"Volver"}">${back==="none"?"×":icon("prev")}</button>
            <div><small>${esc(title(p))} · Ejemplo</small><h3>${esc(heading)}</h3></div></header>
            <div class="wp-page-body">${body}</div>${footer?'<footer>'+footer+'</footer>':""}</section></aside>`;
        }
        function more(p){
          const links=[["questions","Preguntas frecuentes"],["contactDemo","Formulario de contacto"],
            ["products",service(p)?"Servicios y fechas":"Productos"],["sampleOrder","Carrito"]];
          if(cv(p))links.push(["experience","Experiencia"]);
          else links.push(["maps","Ubicación"],["hoursDemo","Horarios"],["gallery","Videos"]);
          const cvButtons=cv(p)?`<button type="button" data-download-cv>${icon("doc")} Descargar CV</button><button type="button" data-share-cv>${icon("share")} Compartir CV</button>`:"";
          return sheet(p,"Información",`<p><strong>${esc(p.categoria)}</strong></p><p>${esc(description(p))}</p><div class="wp-demo-links">${links.map(([k,l])=>panelButton(k,l,"next")).join("")}${cvButtons}</div>${sampleSocial()}`);
        }
        function catalog(p){
          const srv=service(p),tag=catalogStyle[p.numero_perfil]||"lista";
          const items=rows(p).map((x,i)=>{
            const options=(i===0||[7,8].includes(p.numero_perfil))?optionsFor(p):[];
            const photo=x.foto?`<img src="${esc(x.foto)}" data-zoom-src="${esc(x.foto)}" alt="${esc(x.descripcion)}" onerror="this.remove();">`:"";
            return `<article data-demo-row="${i}"><div class="wp-thumb">${photo}<span>${icon(srv?"calendar":"bag")}</span></div>
              <div class="wp-prod"><strong>${esc(x.descripcion)}</strong><b>${money(x.precio)}</b>
              ${options.length?`<select aria-label="Opción de ${esc(x.descripcion)}">${options.map(o=>"<option>"+esc(o)+"</option>").join("")}</select>`:""}
              ${srv?`<label>Fecha del servicio<input aria-label="Fecha de ${esc(x.descripcion)}" type="date" min="${localDay()}" required></label>`:""}
              <div class="wp-step"><button type="button" data-inc="-1" aria-label="Quitar una unidad">−</button><output>0</output><button type="button" data-inc="1" aria-label="Añadir una unidad">+</button></div></div></article>`;
          }).join("");
          return sheet(p,srv?"Servicios":p.numero_perfil===5?"Carta del día":"Productos",`<p class="wp-demo-note">${srv?"Elige una fecha y añade el servicio.":tag==="swipe"?"Desliza para ver más productos.":"Elige un producto y la cantidad."} Es una prueba.</p><div class="wp-goods wp-goods-${tag}">${items}</div>`,`<button type="button" data-panel="sampleOrder">${icon("bag")} <span data-demo-total></span></button>`);
        }
        function summary(p){
          const lines=entries().map(x=>`<article><div><b>${esc(x.name)} × ${x.qty}</b><small>${esc([x.option,x.day?.split("-").reverse().join("/")].filter(Boolean).join(" · "))}</small></div><strong>${money(x.qty*x.price)}</strong></article>`).join("");
          return sheet(p,"Tu carrito",`<div class="wp-receipt">${lines||"<p>Tu carrito está vacío.</p>"}<article><b>Total</b><strong>${money(total())}</strong></article></div>
          <p class="wp-demo-note">Pedido de ejemplo. No se enviará al negocio ni se reservarán cupos.</p>
          <div class="wp-demo-links">${panelButton("products",service(p)?"Elegir servicios":"Elegir productos")}</div>`,lines?'<button type="button" data-demo-finish>Finalizar prueba</button>':"","products");
        }
        function panel(p,page){
          switch(page){
            case "auctionDemo":{
        const item=rows(p)[0];
        if(!item)return sheet(p,"Subastas","Sin subastas disponibles.");
        return sheet(p,"Subastas en vivo",`<p class="wp-demo-note">Simulación. Tu oferta no se enviará.</p>
          <div class="wp-receipt"><article><b>${esc(item.descripcion)}</b><span data-demo-offer>${money(item.precio)}</span></article></div>`,
          '<button type="button" data-demo-bid>Ofertar S/ 1 más</button>');
      }
      case "reviewsDemo":return sheet(p,"Opiniones",'<div class="wp-receipt"><article>Andrea <b aria-label="5 de 5">★★★★★</b></article><article>Diego <b aria-label="4 de 5">★★★★☆</b></article></div><p class="wp-demo-note">Valoraciones de ejemplo.</p>');
      case "products":return catalog(p);
            case "sampleOrder":return summary(p);
            case "demoMore":return more(p);
            case "samples":return sheet(p,"Perfiles de ejemplo",`<div class="wp-demo-links">${state.profiles.map((x,i)=>`<button type="button" data-profile="${i}"><span>${esc(title(x))}<small>${cv(x)?"CV":"Negocio"} · ${esc(formats[cover(x)[0]])}</small></span>${icon("next")}</button>`).join("")}</div>`);
            case "contactDemo":return sheet(p,"Formulario de contacto",`<form class="wp-sample-contact"><p class="wp-demo-note">Usa datos ficticios. Este ejemplo no envía ni guarda respuestas.</p><label>Nombre<input required maxlength="60" autocomplete="off" placeholder="Tu nombre"></label><label>Teléfono<input type="tel" required pattern="[0-9]{9}" maxlength="9" autocomplete="off" placeholder="9 dígitos"></label><label>Mensaje<textarea rows="3" maxlength="250" placeholder="Escribe tu consulta"></textarea></label><button>Probar envío</button></form>`);
            case "hoursDemo":return sheet(p,"Horarios",`<div class="wp-receipt"><article>Lunes a viernes<b>${p.numero_perfil===6?"16:00 – 23:00":"09:00 – 18:00"}</b></article><article>Sábado<b>${p.numero_perfil===6?"15:00 – 23:00":"09:00 – 15:00"}</b></article><article>Domingo<b>Cerrado</b></article></div>`);
            default:return "";
          }
        }
        function bind(){
          const p=current(),box=app.querySelector(".wp-goods");
          const sound=app.querySelector("[data-sample-sound]");
    const video=document.getElementById("bg-video");
    if(sound&&video){
      const syncSound=()=>{
        sound.textContent=video.muted?"🔇":"🔊";
        sound.setAttribute("aria-label",video.muted?"Activar sonido":"Silenciar");
      };
      sound.onclick=()=>{
        video.muted=!video.muted;
        if(!video.muted)video.play()?.catch(()=>{video.muted=true;syncSound()});
        syncSound();
      };
      requestAnimationFrame(()=>setTimeout(syncSound,0));
    }
    const bid=app.querySelector("[data-demo-bid]");
    if(bid){
      let offer=Number(rows(p)[0].precio);
      bid.onclick=()=>{app.querySelector("[data-demo-offer]").textContent=money(++offer)};
    }
    const finish=message=>{show("none");void appAlert(message)};
          app.querySelector(".wp-sample-contact")?.addEventListener("submit",e=>{e.preventDefault();finish("Prueba completada. No se guardaron datos.")});
          app.querySelector("[data-demo-finish]")?.addEventListener("click",()=>{cart={};finish("Prueba completada. No se realizó ningún pedido ni reserva.")});
          if(!box)return;
          const selected=el=>{
            const i=Number(el.dataset.demoRow),option=el.querySelector("select")?.value||"",day=el.querySelector("input")?.value||"";
            return {i,option,day,key:JSON.stringify([i,option,day])};
          };
          function sync(){
            for(const el of box.children){
              const s=selected(el),qty=basket()[s.key]?.qty||0;
              el.querySelector("output").textContent=qty;
              el.querySelector('[data-inc="-1"]').disabled=!qty;
            }
            app.querySelector("[data-demo-total]").textContent="Ver carrito ("+count()+") · "+money(total());
          }
          box.addEventListener("change",sync);
          box.addEventListener("click",e=>{
            const b=e.target.closest("[data-inc]");if(!b)return;
            const el=b.closest("[data-demo-row]"),date=el.querySelector("input");
            if(date&&!date.reportValidity())return;
            const s=selected(el),item=rows(p)[s.i],qty=(basket()[s.key]?.qty||0)+Number(b.dataset.inc);
            const used=entries().filter(x=>x.i===s.i&&x.day===s.day).reduce((n,x)=>n+x.qty,0);
            if(b.dataset.inc==="1"&&item.stock!=null&&used>=item.stock)return void appAlert("Has alcanzado el límite disponible.");
            if(qty<=0)delete basket()[s.key];
            else basket()[s.key]={...s,name:item.descripcion,price:item.precio,qty};
            sync();
          });
          sync();
        }
        return {front,panel,bind};
      })();

function show(page){
  if(state.panel||current()!==last)return;
  if(["register","login","experience","questions","gallery","maps"].includes(page)){
    state.panel=page;
    render();
    return;
  }
  const p=current();
  const html=page==="none"?wpSamples.front(p):wpSamples.panel(p,page);
  if(!html)return;
  root.innerHTML=html;
  const view=root.firstElementChild;
  for(const b of view.querySelectorAll("[data-panel]"))b.onclick=()=>show(b.dataset.panel);
  for(const b of view.querySelectorAll("[data-demo-social]"))b.onclick=()=>original.get(b.dataset.demoSocial)?.click();
  for(const key of ["share-cv","download-cv"]){
    const b=view.querySelector("[data-"+key+"]");
    if(b)b.onclick=()=>original.get(key)?.click();
  }
  for(const img of view.querySelectorAll("[data-zoom-src]")){
    img.style.cursor="zoom-in";
    img.onclick=()=>{
      const layer=document.createElement("div");layer.className="zoom-layer";
      layer.innerHTML='<button type="button" aria-label="Cerrar imagen">×</button>';
      layer.append(img.cloneNode());
      layer.onclick=()=>layer.remove();
      layer.onkeydown=e=>{if(e.key==="Escape")layer.remove()};
      view.append(layer);layer.firstChild.focus();
    };
  }
  wpSamples.bind();
}
function mount(){
  const form=root.querySelector("#opcion-form");
  if(form)additionalContent(form);
  if(!root.querySelector(":scope > header.head")||state.panel)return;
  const p=current();
  if(!p||!DEMOS.includes(p))return;
  if(initial){
    initial=false;
    const choice=new URLSearchParams(location.search).get("demo");
    const i=DEMOS.findIndex(x=>String(x.numero_perfil)===choice);
    if(i>=0&&i!==state.index){goProfile(i);return;}
  }
  if(last!==p)cart={};
  last=p;original.clear();
  for(const key of ["share-cv","download-cv"])original.set(key,root.querySelector("[data-"+key+"]"));
  for(const btn of root.querySelectorAll("[data-demo-social]"))original.set(btn.dataset.demoSocial,btn);
  show("none");
}
new MutationObserver(mount).observe(root,{childList:true,subtree:true});
mount();
})();
