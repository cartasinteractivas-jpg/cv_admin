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
        const layouts = [
          ["Horizonte profesional","Ver experiencia","experience","Organización de agenda",35,"Gestión documental",55],
          ["Neón","Elegir servicio","products","Limpieza de hogar",75,"Limpieza de oficina",95],
          ["Salud serena","Elegir una fecha","products","Consulta general",60,"Consulta de seguimiento",45],
          ["Lima urbana","Solicitar cotización","contactDemo","Visita técnica",45,"Presupuesto de obra",80],
          ["Swipe","Ver carta del día","products"],
          ["Market","Pedir pizza","products"],
          ["Lista Pro","Reservar servicio","products"],
          ["Grilla","Ver catálogo","products"]
        ];
        const paths = {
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
        const model=p=>layouts[p.numero_perfil-1]||layouts[0];
        const money=n=>"S/ "+Number(n).toFixed(2);
        const localDay=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Lima"}).format(new Date());
        const optionsFor=p=>({
          1:["Remoto","Presencial"],2:["Regular","Profunda"],3:["Presencial","Videollamada"],4:["Casa","Departamento"],
          5:["Miel aparte","Con miel"],6:["Masa clásica","Masa delgada"],7:["Mañana","Tarde"],8:["S","M","L","XL"]
        })[p.numero_perfil];
        function rows(p){
          const src=cv(p)?[3,5].map(i=>({descripcion:model(p)[i],precio:model(p)[i+1],stock:5})):productsFor(p);
          return src.filter(x=>x.stock==null||Number(x.stock)>0);
        }
        const basket=()=>cart;
        const entries=()=>Object.values(basket()).filter(item=>item?.qty>0);
        const count=()=>entries().reduce((a,b)=>a+b.qty,0);
        const total=()=>entries().reduce((a,b)=>a+b.qty*b.price,0);
        const panelButton=(name,label,ico="")=>`<button type="button" data-panel="${name}">${ico?icon(ico):""}${esc(label)}</button>`;
        function front(p){
          const [layout,cta,panel]=model(p);
          const biz=!cv(p);
          const accent=["#71daff","#67f4ac","#70e6d9","#ffba6a","#ffc568","#ff9f9b","#ffda5c","#92f4b9"][p.numero_perfil-1];
          const quick=cv(p)?[["experience","Experiencia","doc"],["products","Servicios","calendar"],["contactDemo","Contacto","contact"]]:
            [["products",service(p)?"Servicios":"Productos","bag"],["maps","Ubicación","pin"],["contactDemo","Contacto","contact"]];
          const dots=state.profiles.map((x,i)=>`<button type="button" data-profile="${i}" aria-label="Ver ${esc(title(x))}" aria-current="${i===state.index}"></button>`).join("");
          const cart=rows(p).length?`<button type="button" class="wp-bag" data-panel="${count()?'sampleOrder':'products'}" aria-label="Carrito, ${count()} artículos">${icon("bag")} <strong>${count()}</strong></button>`:"";
          return `<section class="wp-sample design-${p.numero_perfil}" style="--tint:${accent}" aria-label="Perfil de ejemplo">
            <header class="wp-sample-top">
              <div class="wp-wordmark"><span aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linejoin="round" stroke-linecap="round"><path d="M2 5l5 14 5-11 5 11 5-14"/></svg></span>WebPocket</div>
              <button type="button" class="wp-browse" data-panel="samples">${icon("more")} Ejemplos</button>${cart}
            </header>
            <div class="wp-space"></div>
            <div class="wp-intro">
              <div class="wp-tag">${biz?"Negocio":"CV personal"} <i></i> ${biz?"Carrito ":""}${esc(layout)}</div>
              <h2>${esc(title(p))}</h2>
              <b>${esc(p.categoria)}${p.direccion?" · "+esc(p.direccion):""}</b>
              <p>${esc(description(p))}</p>
              <button type="button" class="wp-first" data-panel="${panel}">${esc(cta)}${icon("arrow")}</button>
              <nav class="wp-shortcuts" aria-label="Opciones del perfil">
                ${quick.filter(([name])=>name!==panel).map(x=>panelButton(...x)).join("")}
                ${panelButton("demoMore","Más","more")}
              </nav>
            </div>
            <footer class="wp-bottom">
              <nav class="wp-picker" aria-label="Cambiar de perfil">
                <button type="button" data-profile="${(state.index+state.profiles.length-1)%state.profiles.length}" aria-label="Perfil anterior">${icon("prev")}</button>
                <div class="wp-dots">${dots}</div>
                <span>${state.index+1} / ${state.profiles.length}</span>
                <button type="button" data-next aria-label="Perfil siguiente">${icon("next")}</button>
              </nav>
              <div class="wp-access">${panelButton("register","Crear mi WebPocket") + panelButton("login","Ingresar")}</div>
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
          return sheet(p,"Menú del perfil",`<div class="wp-demo-links">${links.map(([k,l])=>panelButton(k,l,"next")).join("")}${cvButtons}</div>${socialIcons(p,{},true)}`);
        }
        function catalog(p){
          const srv=service(p),tag=cv(p)?"lista":model(p)[0].split(" ")[0].toLowerCase();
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
            case "products":return catalog(p);
            case "sampleOrder":return summary(p);
            case "demoMore":return more(p);
            case "samples":return sheet(p,"Perfiles de ejemplo",`<div class="wp-demo-links">${state.profiles.map((x,i)=>`<button type="button" data-profile="${i}"><span>${esc(title(x))}<small>${cv(x)?"CV":"Negocio"} · ${esc(model(x)[0])}</small></span>${icon("next")}</button>`).join("")}</div>`);
            case "contactDemo":return sheet(p,"Formulario de contacto",`<form class="wp-sample-contact"><p class="wp-demo-note">Usa datos ficticios. Este ejemplo no envía ni guarda respuestas.</p><label>Nombre<input required maxlength="60" autocomplete="off" placeholder="Tu nombre"></label><label>Teléfono<input type="tel" required pattern="[0-9]{9}" maxlength="9" autocomplete="off" placeholder="9 dígitos"></label><label>Mensaje<textarea rows="3" maxlength="250" placeholder="Escribe tu consulta"></textarea></label><button>Probar envío</button></form>`);
            case "hoursDemo":return sheet(p,"Horarios",`<div class="wp-receipt"><article>Lunes a viernes<b>${p.numero_perfil===6?"16:00 – 23:00":"09:00 – 18:00"}</b></article><article>Sábado<b>${p.numero_perfil===6?"15:00 – 23:00":"09:00 – 15:00"}</b></article><article>Domingo<b>Cerrado</b></article></div>`);
            default:return "";
          }
        }
        function bind(){
          const p=current(),box=app.querySelector(".wp-goods");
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
