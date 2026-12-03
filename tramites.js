/* Formularios guiados por trámite: preguntas de opción múltiple, rápidas de llenar en el celular */
(function(){
const css = `
.pasos-t{display:flex;gap:6px;margin:6px 0 18px}
.pasos-t span{flex:1;height:6px;border-radius:9px;background:var(--linea)}
.pasos-t span.on{background:var(--oro)}
.procesos{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px}
.proc{background:var(--papel);border:2px solid var(--linea);border-radius:14px;padding:14px 12px;text-align:left;color:var(--tinta);display:flex;gap:10px;align-items:center;white-space:normal;font-size:.95rem;line-height:1.25}
.proc svg{width:30px;height:30px;flex:none;fill:none;stroke:var(--verde);stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.proc.on{border-color:var(--oro);background:#fbf3e2}
.proc small{display:block;color:var(--gris);font-size:.78rem;margin-top:2px}
.preg{margin:0 0 16px}
.preg>b{display:block;margin-bottom:8px;color:var(--verde);font-weight:600}
.preg>b i{color:var(--rojo);font-style:normal}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chip{position:relative}
.chip input{position:absolute;opacity:0;pointer-events:none}
.chip span{display:inline-block;padding:10px 14px;border:1.5px solid var(--linea);border-radius:99px;background:#fff;cursor:pointer;font-size:.92rem;user-select:none}
.chip input:checked+span{background:var(--verde);border-color:var(--verde);color:#fff}
.chip input:focus-visible+span{outline:2px solid var(--oro);outline-offset:2px}
.preg.falta .chips span,.preg.falta input,.preg.falta select{border-color:var(--rojo)}
.preg.falta>b::after{content:" · responda esta pregunta";color:var(--rojo);font-weight:normal;font-size:.82rem}
.req{background:#fff;border:1px dashed var(--linea);border-radius:12px;padding:12px 14px;margin-bottom:16px}
.req b{color:var(--verde)}
.bloque-t{margin-top:8px}
.bloque-t h3{display:flex;align-items:center;gap:8px}
.bloque-t h3 em{font-style:normal;background:var(--oro);color:#fff;border-radius:50%;width:26px;height:26px;display:inline-flex;align-items:center;justify-content:center;font-size:.85rem}
.enviar{width:100%;padding:14px;font-size:1.05rem}
main td{white-space:pre-line}
@media (max-width:760px){.procesos{grid-template-columns:1fr 1fr}.proc{font-size:.88rem;padding:12px 10px}.chip span{padding:11px 14px}}
`;
document.head.insertAdjacentHTML("beforeend", `<style>${css}</style>`);

const I = {
  inh:'<path d="M12 3v18M7 8h10"/><path d="M5 21h14"/>',
  exh:'<path d="M12 20V6M7 11l5-5 5 5"/><path d="M5 21h14"/>',
  arr:'<circle cx="8" cy="14" r="4"/><path d="M11 11l9-9M17 5l2 2M15 7l2 2"/>',
  ren:'<path d="M20 12a8 8 0 1 1-3-6.2"/><path d="M20 4v5h-5"/>',
  tra:'<path d="M4 8h13M13 4l4 4-4 4"/><path d="M20 16H7M11 12l-4 4 4 4"/>',
  cer:'<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h5"/>',
  lap:'<path d="M6 21V10a6 6 0 0 1 12 0v11z"/><path d="M4 21h16M10 12h4"/>',
  bus:'<circle cx="11" cy="11" r="7"/><path d="M16 16l5 5"/>'
};
const PARENTESCO = ["Hijo/a","Cónyuge","Padre/Madre","Hermano/a","Nieto/a","Otro familiar","Representante"];
const PAGO = ["Efectivo en la oficina","Transferencia bancaria"];

/* Tipos: opc (una opción), multi (varias), txt, fecha, espacio. "si" muestra la pregunta solo con cierta respuesta. */
const PROCESOS = [
 {id:"inh", t:"Solicitud de inhumación", d:"Sepultar a un ser querido", req:["Certificado de defunción","Cédula del fallecido","Cédula del solicitante","Pago o documento del espacio"], q:[
   {k:"difunto",l:"Nombre completo del fallecido",tipo:"txt"},
   {k:"fallecio",l:"Fecha de fallecimiento",tipo:"fecha"},
   {k:"tiene_espacio",l:"¿Ya tiene un espacio en el cementerio?",tipo:"opc",o:["Sí, ya tengo","No, necesito uno"]},
   {k:"espacio",l:"Código del espacio (ej.: A-2-7)",tipo:"espacio",si:["tiene_espacio","Sí, ya tengo"]},
   {k:"tipo_espacio",l:"¿Qué tipo de espacio necesita?",tipo:"opc",o:["Nicho","Bóveda familiar","No sé, necesito orientación"],si:["tiene_espacio","No, necesito uno"]},
   {k:"cuando",l:"¿Cuándo sería la inhumación?",tipo:"opc",o:["Hoy","Mañana","En 2 o 3 días","Otra fecha"]},
   {k:"fecha_inh",l:"Fecha prevista",tipo:"fecha",si:["cuando","Otra fecha"]},
   {k:"certificado",l:"Certificado de defunción",tipo:"opc",o:["Ya lo tengo","Está en trámite"]},
   {k:"parentesco",l:"Su parentesco con el fallecido",tipo:"opc",o:PARENTESCO}
 ]},
 {id:"exh", t:"Solicitud de exhumación", d:"Retirar restos de una sepultura", req:["Solicitud firmada por el familiar responsable","Cédula del solicitante","Autorización sanitaria"], q:[
   {k:"difunto",l:"Nombre completo del fallecido",tipo:"txt"},
   {k:"espacio",l:"Código del espacio actual (si lo conoce)",tipo:"espacio",opcional:true},
   {k:"motivo",l:"Motivo de la exhumación",tipo:"opc",o:["Traslado a otro cementerio","Cambio de espacio aquí","Cremación","Fin de la concesión","Otro"]},
   {k:"destino",l:"Destino de los restos",tipo:"opc",o:["Osario de este cementerio","Otro espacio de este cementerio","Otro cementerio","Cremación"]},
   {k:"anio_inh",l:"Año aproximado de la inhumación",tipo:"opc",o:["Hace menos de 5 años","Entre 5 y 10 años","Hace más de 10 años","No sé"]},
   {k:"parentesco",l:"Su parentesco con el fallecido",tipo:"opc",o:PARENTESCO}
 ]},
 {id:"arr", t:"Arriendo de nicho o bóveda", d:"Asignar o reservar un espacio", req:["Cédula del solicitante","Pago del arriendo"], q:[
   {k:"tipo_espacio",l:"Tipo de espacio",tipo:"opc",o:["Nicho","Bóveda familiar"]},
   {k:"uso",l:"¿Para cuándo lo necesita?",tipo:"opc",o:["Uso inmediato","Reserva a futuro"]},
   {k:"espacio",l:"Espacio que eligió en el mapa (opcional)",tipo:"espacio",opcional:true},
   {k:"bloque",l:"Bloque de preferencia",tipo:"opc",o:["Bloque A","Bloque B","Bloque C","Bloque D","Cualquiera"]},
   {k:"pago",l:"Forma de pago",tipo:"opc",o:PAGO}
 ]},
 {id:"ren", t:"Renovación de derecho de uso", d:"Extender el tiempo de una concesión", req:["Cédula del responsable","Pago de la renovación"], q:[
   {k:"difunto",l:"Nombre del fallecido",tipo:"txt"},
   {k:"espacio",l:"Código del espacio (si lo conoce)",tipo:"espacio",opcional:true},
   {k:"periodo",l:"¿Por cuánto tiempo desea renovar?",tipo:"opc",o:["5 años","10 años"]},
   {k:"responsable",l:"¿Es usted el responsable registrado?",tipo:"opc",o:["Sí","No, soy otro familiar"]},
   {k:"pago",l:"Forma de pago",tipo:"opc",o:PAGO}
 ]},
 {id:"tra", t:"Traslado de restos", d:"Mover restos a otro lugar", req:["Solicitud firmada","Autorización de exhumación","Documento del lugar de destino"], q:[
   {k:"difunto",l:"Nombre del fallecido",tipo:"txt"},
   {k:"espacio",l:"Espacio de origen (si lo conoce)",tipo:"espacio",opcional:true},
   {k:"destino",l:"¿A dónde se trasladan?",tipo:"opc",o:["Otro espacio de este cementerio","Otro cementerio","Osario"]},
   {k:"cementerio_destino",l:"Nombre y ciudad del cementerio de destino",tipo:"txt",si:["destino","Otro cementerio"]},
   {k:"cuando",l:"Fecha tentativa",tipo:"opc",o:["Esta semana","Este mes","Aún no sé"]},
   {k:"parentesco",l:"Su parentesco con el fallecido",tipo:"opc",o:PARENTESCO}
 ]},
 {id:"cer", t:"Certificado", d:"Inhumación, ubicación o no adeudar", req:["Cédula del solicitante"], q:[
   {k:"tipo_cert",l:"¿Qué certificado necesita?",tipo:"opc",o:["Certificado de inhumación","Certificado de ubicación","Certificado de no adeudar"]},
   {k:"difunto",l:"Nombre del fallecido",tipo:"txt"},
   {k:"anio",l:"Año aproximado de fallecimiento",tipo:"opc",o:["Antes de 1990","1990–2005","2006–2015","2016–2020","2021 en adelante","No sé"]},
   {k:"para",l:"¿Para qué lo necesita?",tipo:"opc",o:["Trámite legal o herencia","Seguro","Banco","Otro"]},
   {k:"entrega",l:"¿Cómo lo quiere recibir?",tipo:"opc",o:["Retiro en la oficina","Por correo electrónico"]}
 ]},
 {id:"lap", t:"Permiso de lápida", d:"Colocar, cambiar o reparar", req:["Ubicación del espacio","Diseño o medidas","Estar al día en pagos"], q:[
   {k:"espacio",l:"Código del espacio",tipo:"espacio"},
   {k:"trabajo",l:"¿Qué trabajo se hará?",tipo:"opc",o:["Lápida nueva","Cambio de lápida","Reparación","Colocar placa con QR"]},
   {k:"material",l:"Material",tipo:"opc",o:["Mármol","Granito","Metal","Otro"],si:["trabajo","Lápida nueva","Cambio de lápida"]},
   {k:"instala",l:"¿Quién la instala?",tipo:"opc",o:["Marmolería contratada","La familia"]},
   {k:"cuando",l:"¿Cuándo?",tipo:"opc",o:["Esta semana","Este mes","Aún no sé"]}
 ]},
 {id:"bus", t:"Búsqueda en archivo", d:"Si no aparece en el buscador", req:["Nombre completo del fallecido"], q:[
   {k:"difunto",l:"Nombre completo del fallecido",tipo:"txt"},
   {k:"anio",l:"Año aproximado de fallecimiento",tipo:"opc",o:["Antes de 1980","1980–2000","2001–2015","2016 en adelante","No sé"]},
   {k:"lugar",l:"¿Recuerda dónde está?",tipo:"opc",o:["Nicho","Bóveda","Terreno","No sé"]},
   {k:"extra",l:"Otros datos que ayuden (opcional)",tipo:"txt",opcional:true}
 ]}
];

let SEL = null;
const visible = q=> !q.si || (()=>{ const v=valor(q.si[0]); return q.si.slice(1).includes(v); })();
function valor(k){
  const f=document.getElementById("ft"); if(!f) return "";
  const els=f.querySelectorAll(`[name="q_${k}"]`);
  if (!els.length) return "";
  if (els[0].type==="radio") return [...els].find(e=>e.checked)?.value||"";
  return els[0].value.trim();
}
const chips = (k,opts,tipo="radio")=>`<div class="chips">${opts.map(o=>`<label class="chip"><input type="${tipo}" name="q_${k}" value="${esc(o)}" onchange="tActualizar()"><span>${esc(o)}</span></label>`).join("")}</div>`;
function pregunta(q,pre){
  let campo;
  if (q.tipo==="opc") campo = chips(q.k,q.o);
  else if (q.tipo==="fecha") campo = `<input type="date" name="q_${q.k}" max="2100-12-31" onchange="tActualizar()">`;
  else if (q.tipo==="espacio") campo = `<input name="q_${q.k}" placeholder="Ej.: A-2-7" maxlength="10" value="${esc(pre||"")}" style="text-transform:uppercase" oninput="tActualizar()">`;
  else campo = `<input name="q_${q.k}" maxlength="150" oninput="tActualizar()">`;
  return `<div class="preg" data-k="${q.k}"><b>${esc(q.l)}${q.opcional?"":" <i>*</i>"}</b>${campo}</div>`;
}

V.tramites = async (p)=>{
  const elegido = PROCESOS.find(x=>x.t===p.t||x.id===p.t);
  SEL = elegido||null;
  const lista = `<div class="procesos">${PROCESOS.map(x=>`<button type="button" class="proc ${SEL===x?"on":""}" onclick="location.hash='#/tramites?t=${x.id}'"><svg viewBox="0 0 24 24">${I[x.id]}</svg><span>${x.t}<small>${x.d}</small></span></button>`).join("")}</div>`;
  if (!SEL) return `<h1>Trámites</h1>
    <p class="muted">Elija el trámite. Le haremos unas preguntas rápidas; la mayoría se responden con un toque.</p>
    <div class="pasos-t"><span class="on"></span><span></span><span></span></div>${lista}
    <p class="muted" style="margin-top:18px">¿Ya envió una solicitud? <a href="#/estado">Consulte su estado</a>.</p>`;
  return `<p class="noprint"><a href="#/tramites">← Cambiar de trámite</a></p>
  <h1>${SEL.t}</h1>
  <div class="pasos-t"><span class="on"></span><span class="on"></span><span id="paso3"></span></div>
  <form id="ft" class="card form" onsubmit="tEnviar(event)" novalidate>
    <div class="req"><b>Requisitos</b> — marque los que ya tiene (no es obligatorio tenerlos todos para enviar):
      <div class="chips" style="margin-top:8px">${SEL.req.map(r=>`<label class="chip"><input type="checkbox" name="req" value="${esc(r)}"><span>${esc(r)}</span></label>`).join("")}</div></div>
    <div class="bloque-t"><h3><em>1</em> Sobre el trámite</h3>
      ${SEL.q.map(q=>pregunta(q, q.tipo==="espacio"?p.d:"")).join("")}</div>
    <div class="bloque-t"><h3><em>2</em> Sus datos</h3>
      <div class="preg" data-k="_nombre"><b>Nombres y apellidos <i>*</i></b><input name="nombre" maxlength="120" autocomplete="name"></div>
      <div class="preg" data-k="_cedula"><b>Cédula <i>*</i></b><input name="cedula" inputmode="numeric" maxlength="10" placeholder="10 dígitos"></div>
      <div class="preg" data-k="_tel"><b>Teléfono celular <i>*</i></b><input name="tel" inputmode="tel" maxlength="15" autocomplete="tel" placeholder="09xxxxxxxx"></div>
      <div class="preg" data-k="_contacto"><b>¿Cómo prefiere que le contactemos? <i>*</i></b>${chips("_contacto",["WhatsApp","Llamada","Correo electrónico"])}</div>
      <div class="preg" data-k="_mail"><b>Correo electrónico <span class="muted">(opcional)</span></b><input name="mail" type="email" maxlength="120" autocomplete="email"></div>
      <label class="chip" style="display:block"><input type="checkbox" name="acepto"><span style="border-radius:12px;display:block">✓ Autorizo el uso de mis datos solo para gestionar este trámite</span></label>
    </div>
    <button class="enviar">Enviar solicitud</button>
    <div id="ok"></div>
  </form>`;
};
V.tramites.despues = ()=>tActualizar();

window.tActualizar = ()=>{
  if (!SEL) return;
  for (const q of SEL.q){ const el=document.querySelector(`.preg[data-k="${q.k}"]`); if(el){ el.style.display = visible(q)?"":"none"; if(valor(q.k)) el.classList.remove("falta"); } }
  const f=document.getElementById("ft"); if(!f) return;
  const contacto=valor("_contacto"), mailBox=document.querySelector('.preg[data-k="_mail"] b');
  if (mailBox) mailBox.innerHTML = contacto==="Correo electrónico"||valor("entrega")==="Por correo electrónico" ? 'Correo electrónico <i>*</i>' : 'Correo electrónico <span class="muted">(opcional)</span>';
  const total = SEL.q.filter(q=>visible(q)&&!q.opcional).length, hechas = SEL.q.filter(q=>visible(q)&&!q.opcional&&valor(q.k)).length;
  document.getElementById("paso3")?.classList.toggle("on", hechas===total);
};

window.tEnviar = async (e)=>{
  e.preventDefault(); const f=e.target; let primero=null;
  const marcar=(k,mal)=>{ const el=document.querySelector(`.preg[data-k="${k}"]`); if(!el) return; el.classList.toggle("falta",mal); if(mal&&!primero) primero=el; };
  const resp = {};
  for (const q of SEL.q){ if(!visible(q)) continue; const v=valor(q.k); marcar(q.k, !q.opcional && !v); if (v) resp[q.l]= q.tipo==="espacio"? v.toUpperCase() : v; }
  const nombre=f.nombre.value.trim(), ced=f.cedula.value.trim(), tel=f.tel.value.trim(), mail=f.mail.value.trim(), contacto=valor("_contacto");
  marcar("_nombre", nombre.length<5);
  marcar("_cedula", !/^\d{10}$/.test(ced));
  marcar("_tel", !/^[0-9+ ]{7,15}$/.test(tel));
  marcar("_contacto", !contacto);
  const pideMail = contacto==="Correo electrónico"||resp["¿Cómo lo quiere recibir?"]==="Por correo electrónico";
  marcar("_mail", pideMail ? !/^\S+@\S+\.\S+$/.test(mail) : (mail && !/^\S+@\S+\.\S+$/.test(mail)));
  if (primero){ primero.scrollIntoView({behavior:"smooth",block:"center"}); return; }
  if (!f.acepto.checked){ alert("Marque la autorización de uso de datos para enviar."); return; }
  const docs=[...f.querySelectorAll('[name="req"]:checked')].map(x=>x.value);
  if (docs.length) resp["Documentos que ya tiene"]=docs.join(", ");
  const detalle = Object.entries(resp).map(([k,v])=>`${k}: ${v}`).join("\n") + `\nContactar por: ${contacto}`;
  const btn=f.querySelector(".enviar"); btn.disabled=true; btn.textContent="Enviando…";
  const {data:id,error} = await sb.rpc("crear_solicitud",{p_tipo:SEL.t,p_nombre:nombre,p_cedula:ced,p_telefono:tel,p_correo:mail,p_detalle:detalle,p_respuestas:resp,p_contacto:contacto});
  btn.disabled=false; btn.textContent="Enviar solicitud";
  if (error) return document.getElementById("ok").innerHTML = err(error);
  f.innerHTML = `<div style="text-align:center;padding:10px 0">
    <svg viewBox="0 0 48 48" width="64" height="64" fill="none" stroke="var(--ok)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="24" cy="24" r="20"/><path d="M15 24l6 6 12-13"/></svg>
    <h2 style="margin:.4em 0">Solicitud enviada</h2>
    <p>Su número de trámite es</p><p style="font-size:1.8rem;font-family:Georgia,serif;color:var(--verde);margin:.2em 0">${esc(id)}</p>
    <p class="muted">Guárdelo (tome captura de pantalla). La administración le contactará por ${esc(contacto.toLowerCase())}.<br>Con este número y su cédula puede consultar el estado.</p>
    <div class="flex" style="justify-content:center;margin-top:12px"><a class="btn" href="#/estado">Consultar estado</a><a class="btn sec" href="#/inicio">Volver al inicio</a></div></div>`;
  document.getElementById("paso3")?.classList.add("on");
  window.scrollTo(0,0);
};

// si la página se abrió directamente en Trámites, volver a dibujarla con el formulario nuevo
if (location.hash.startsWith("#/tramites")) setTimeout(()=>render(),0);
})();
