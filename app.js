/* Portal del Cementerio Parroquial de Julio Andrade — cliente Supabase */
const sb = supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_KEY);
const BLOQUES = {A:"Bloque A · Nichos",B:"Bloque B · Nichos",C:"Bloque C · Bóvedas",D:"Bloque D · Nichos nuevos"};
const COLS = 10;

/* ---------- Utilidades ---------- */
const $ = s=>document.querySelector(s);
const esc = s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt = d=>d? new Date(String(d).slice(0,10)+"T12:00:00").toLocaleDateString("es-EC",{day:"numeric",month:"long",year:"numeric"}):"";
const anios = d=>`${d.anio_nac||"¿?"} – ${d.anio_fal||""}`;
const HOY = new Date().toISOString().slice(0,10);
const diasA = d=>Math.round((new Date(d)-new Date(HOY))/864e5);
const partes = id=>{const [b,f,n]=(id||"").split("-"); return {b,f:+f,n:+n};};
const ubicTxt = id=>{const p=partes(id); return id? `${BLOQUES[p.b]?.split(" · ")[0]||p.b}, fila ${p.f}, n.º ${p.n}`:"Sin asignar";};
const err = e=>`<div class="aviso">No se pudo cargar la información (${esc(e.message||e)}). Intente de nuevo.</div>`;
let SESION = null, ES_ADMIN = false;

const TRAMITES = [
 ["Solicitud de inhumación",["Certificado de defunción (Registro Civil)","Cédula del fallecido y del solicitante","Documento del espacio asignado o pago de arriendo","Permiso sanitario cuando corresponda"]],
 ["Solicitud de exhumación",["Solicitud firmada por el familiar responsable","Cédula del solicitante","Autorización sanitaria","Haber cumplido el tiempo mínimo que fija la ordenanza"]],
 ["Arriendo de nicho o bóveda",["Cédula del solicitante","Pago del valor de arriendo","Datos del fallecido (si aplica)"]],
 ["Renovación de derecho de uso",["Cédula del responsable","Código o ubicación del espacio","Pago de la renovación"]],
 ["Traslado de restos",["Solicitud firmada","Autorización de exhumación","Documento del lugar de destino"]],
 ["Certificado de inhumación",["Cédula del solicitante","Nombre y fecha aproximada de fallecimiento"]],
 ["Permiso de colocación de lápida",["Ubicación del espacio","Diseño o medidas de la lápida","Estar al día en pagos"]],
 ["Búsqueda en archivo",["Nombre completo del difunto","Año aproximado de fallecimiento"]]
];

/* ---------- Vistas (async, devuelven HTML) ---------- */
const V = {};

V.inicio = async ()=>{
  const [{data:r},{data:rec}] = await Promise.all([sb.rpc("resumen"), sb.rpc("recientes")]);
  const k = r?.[0]||{};
  return `
  <section class="hero">
    <h1>Un lugar para recordar a nuestra gente</h1>
    <p>Consulte la ubicación de sus seres queridos, visite su memorial digital y realice trámites del cementerio parroquial sin necesidad de acercarse a la oficina.</p>
    <form class="search" onsubmit="location.hash='#/buscar?q='+encodeURIComponent(this.q.value);return false">
      <input name="q" placeholder="Nombre o apellido del difunto" aria-label="Buscar difunto"><button>Buscar</button>
    </form>
  </section>
  <div class="grid g3" style="margin-bottom:28px">
    <a class="card" href="#/buscar" style="text-decoration:none"><h3>Buscar difunto</h3><p class="muted">Encuentre bloque, fila y número del nicho o bóveda.</p></a>
    <a class="card" href="#/mapa" style="text-decoration:none"><h3>Mapa del cementerio</h3><p class="muted">Vea los espacios ocupados, disponibles y reservados.</p></a>
    <a class="card" href="#/tramites" style="text-decoration:none"><h3>Trámites en línea</h3><p class="muted">Inhumación, exhumación, renovación, lápidas y certificados.</p></a>
  </div>
  <div class="grid g4" style="margin-bottom:28px">
    <div class="card kpi"><b>${k.difuntos??"—"}</b><span>Personas registradas</span></div>
    <div class="card kpi"><b>${k.disponibles??"—"}</b><span>Espacios disponibles</span></div>
    <div class="card kpi"><b>${Object.keys(BLOQUES).length}</b><span>Bloques</span></div>
    <div class="card kpi"><b>QR</b><span>Memorial en cada sepultura</span></div>
  </div>
  <h2>En memoria</h2>
  <div class="grid g4">${(rec||[]).map(d=>`<a class="card" style="text-decoration:none" href="#/memorial/${d.id}"><h3>${esc(d.nombres)} ${esc(d.apellidos)}</h3><p class="muted">${anios(d)} · ${esc(d.espacio_id||"")}</p></a>`).join("")}</div>`;
};

V.buscar = async (p)=>`
  <h1>Buscar difunto</h1>
  <p class="muted">Escriba al menos 3 letras del nombre o apellido. También puede filtrar por bloque o año de fallecimiento.</p>
  <div class="grid" style="grid-template-columns:2fr 1fr 1fr;gap:10px;margin:14px 0">
    <input id="q" value="${esc(p.q||"")}" placeholder="Ej.: Chamorro" oninput="filtrarLuego()">
    <select id="fb" onchange="filtrar()"><option value="">Todos los bloques</option>${Object.entries(BLOQUES).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}</select>
    <input id="fa" type="number" placeholder="Año" oninput="filtrarLuego()">
  </div>
  <div id="res" class="cargando">Buscando…</div>`;
V.buscar.despues = ()=>filtrar();
let tFil; function filtrarLuego(){ clearTimeout(tFil); tFil=setTimeout(filtrar,250); }
async function filtrar(){
  const q=$("#q").value.trim(), b=$("#fb").value, a=$("#fa").value;
  const el=$("#res"); if(!el) return; el.classList.remove("cargando");
  if (q.replace(/\s/g,"").length < 3) return el.innerHTML = `<p class="muted">Escriba al menos 3 letras para buscar.</p>`;
  const {data:r,error} = await sb.rpc("buscar_difuntos",{p_q:q,p_bloque:b||null,p_anio:/^\d{4}$/.test(a)?+a:null});
  if (error) return el.innerHTML = err(error);
  el.innerHTML = r.length? `<table><thead><tr><th>Nombre</th><th>Años</th><th>Ubicación</th><th></th></tr></thead><tbody>${
    r.map(d=>{const u=partes(d.espacio_id);return `<tr class="click" onclick="location.hash='#/memorial/${d.id}'"><td>${esc(d.nombres)} ${esc(d.apellidos)}</td><td>${anios(d)}</td><td>${ubicTxt(d.espacio_id)}</td><td>${d.espacio_id?`<a href="#/mapa?b=${u.b}&f=${u.f}&c=${u.n}" onclick="event.stopPropagation()">Ver en mapa</a>`:""}</td></tr>`}).join("")
  }</tbody></table><p class="muted">${r.length===20?"Se muestran los primeros 20 resultados; escriba el nombre completo para afinar.":r.length+" resultado(s)"}</p>` : `<div class="aviso">No se encontraron registros. Si su familiar no aparece, la información puede estar en digitalización: <a href="#/tramites?t=${encodeURIComponent("Búsqueda en archivo")}">solicite una búsqueda en archivo</a>.</div>`;
}

let MAPA = [];
V.mapa = async (p)=>{
  const b = BLOQUES[p.b]? p.b : "A";
  const {data,error} = await sb.rpc("mapa",{p_bloque:b});
  if (error) return err(error);
  MAPA = data; const filas = Math.max(0,...data.map(x=>x.fila));
  const at = (f,c)=>data.find(x=>x.fila===f&&x.numero===c);
  let celdas = "";
  for (let f=filas; f>=1; f--) {
    celdas += `<span class="rowlbl">F${f}</span>`;
    for (let c=1; c<=COLS; c++) { const e=at(f,c); if(!e){celdas+="<span></span>";continue;}
      const hl=(p.f==f&&p.c==c)?" hl":""; const t=e.nombre||e.estado;
      celdas += `<button class="nicho ${e.estado}${hl}" title="${e.id}: ${esc(t)}" onclick="clicNicho('${e.id}')">${b}${f}-${c}</button>`; }
  }
  return `<h1>Mapa del cementerio</h1>
  <p class="muted">Seleccione un bloque. Toque un espacio ocupado para abrir el memorial, o uno disponible para solicitarlo.</p>
  <div class="tabs">${Object.entries(BLOQUES).map(([k,v])=>`<button class="${k===b?"on":""}" onclick="location.hash='#/mapa?b=${k}'">${v}</button>`).join("")}</div>
  <div class="leyenda"><span><i style="background:var(--azul)"></i>Ocupado</span><span><i style="background:var(--ok)"></i>Disponible</span><span><i style="background:var(--res)"></i>Reservado</span><span><i style="background:var(--mant)"></i>Mantenimiento</span></div>
  <div class="card"><div class="nichos"><span></span>${Array.from({length:COLS},(_,i)=>`<span class="rowlbl">${i+1}</span>`).join("")}${celdas}</div></div>
  <div id="info" class="aviso hide"></div>`;
};
function clicNicho(id){
  const e = MAPA.find(x=>x.id===id); if(!e) return;
  if (e.difunto_id) return location.hash="#/memorial/"+e.difunto_id;
  const i=$("#info"); i.classList.remove("hide");
  i.innerHTML = e.estado==="disponible"
    ? `<b>Espacio ${id} disponible.</b> Puede solicitar su arriendo o asignación. <a class="btn sm" href="#/tramites?t=${encodeURIComponent("Arriendo de nicho o bóveda")}&d=${id}">Solicitar</a>`
    : e.estado==="ocupado" ? `<b>Espacio ${id}:</b> ocupado (registro reservado por la familia).`
    : `<b>Espacio ${id}:</b> ${e.estado}. No está disponible por ahora.`;
}

V.memorial = async (p,id)=>{
  const [{data:dd,error},{data:cond}] = await Promise.all([
    sb.rpc("memorial",{p_id:id}),
    sb.from("condolencias").select("autor,mensaje,created_at,aprobada").eq("difunto_id",id).eq("aprobada",true).order("created_at")
  ]);
  if (error) return err(error);
  const d = dd?.[0];
  if (!d) return `<div class="aviso">Registro no encontrado o no publicado por la familia.</div>`;
  const u = partes(d.espacio_id);
  return `<p class="noprint"><a href="javascript:history.back()">← Volver</a></p>
  <div class="memorial">
    <div>
      <div class="lapida">
        <p class="muted">En memoria de</p>
        <h1>${esc(d.nombres)}<br>${esc(d.apellidos)}</h1>
        <p class="fechas">${anios(d)}</p>
        ${d.mensaje?`<blockquote>“${esc(d.mensaje)}”</blockquote>`:""}
      </div>
      <h2 style="margin-top:28px">Libro de condolencias</h2>
      ${cond?.length? cond.map(c=>`<div class="condolencia"><b>${esc(c.autor)}</b> <span class="muted">· ${fmt(c.created_at)}</span><br>${esc(c.mensaje)}</div>`).join("") : `<p class="muted">Aún no hay mensajes.</p>`}
      <form class="form card noprint" style="margin-top:14px" onsubmit="condolencia(event,'${d.id}')">
        <div><label>Su nombre</label><input name="de" required minlength="2" maxlength="60"></div>
        <div><label>Mensaje</label><textarea name="txt" required minlength="2" maxlength="400"></textarea></div>
        <div><button>Dejar mensaje</button> <span class="muted">Se publicará cuando la administración lo revise.</span></div>
        <div id="okc"></div>
      </form>
    </div>
    <aside>
      <div class="qr"><div id="qrbox"></div><p class="muted" style="margin:.5em 0 0">Código ${d.id}<br>Escanee para abrir este memorial</p></div>
      <div class="card" style="margin-top:14px">
        <h3>Ubicación</h3>
        <p>${d.espacio_id? `${BLOQUES[u.b]}<br>Fila ${u.f}, número ${u.n}`:"Sin asignar"}</p>
        ${d.espacio_id?`<a class="btn sec sm noprint" href="#/mapa?b=${u.b}&f=${u.f}&c=${u.n}">Ver en el mapa</a>`:""}
        <button class="btn sec sm noprint" onclick="print()">Imprimir placa QR</button>
      </div>
    </aside>
  </div>`;
};
V.memorial.despues = (p,id)=>{
  const box=$("#qrbox"); if(!box) return;
  if (window.qrcode){ const q=qrcode(0,"M"); q.addData(location.href.split("#")[0]+"#/memorial/"+id); q.make(); box.innerHTML=q.createSvgTag({cellSize:4,margin:2,scalable:true}); }
  else box.innerHTML='<p class="muted">El código QR necesita conexión a internet.</p>';
};
async function condolencia(e,id){
  e.preventDefault(); const f=e.target, btn=f.querySelector("button"); btn.disabled=true;
  const {error} = await sb.from("condolencias").insert({difunto_id:id, autor:f.de.value.trim(), mensaje:f.txt.value.trim()});
  btn.disabled=false;
  $("#okc").innerHTML = error? err(error) : `<div class="aviso">Gracias. Su mensaje se publicará después de la revisión.</div>`;
  if(!error) f.reset();
}

V.tramites = async (p)=>`
  <h1>Trámites</h1>
  <p class="muted">Revise los requisitos y envíe su solicitud. La administración la revisará y le contactará.</p>
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr));align-items:start">
    <div>${TRAMITES.map(([t,r])=>`<details ${p.t===t?"open":""}><summary>${t}</summary><ul>${r.map(x=>`<li>${x}</li>`).join("")}</ul><a class="btn sm" href="#/tramites?t=${encodeURIComponent(t)}">Solicitar</a></details>`).join("")}</div>
    <form class="card form" onsubmit="solicitar(event)">
      <h3>Nueva solicitud</h3>
      <div><label>Trámite</label><select name="tipo">${TRAMITES.map(([t])=>`<option ${p.t===t?"selected":""}>${t}</option>`).join("")}</select></div>
      <div class="two"><div><label>Nombres y apellidos</label><input name="nombre" required maxlength="120"></div><div><label>Cédula</label><input name="cedula" required pattern="[0-9]{10}" title="10 dígitos" inputmode="numeric"></div></div>
      <div class="two"><div><label>Teléfono</label><input name="tel" required maxlength="30"></div><div><label>Correo (opcional)</label><input name="mail" type="email"></div></div>
      <div><label>Detalle (difunto, espacio, fechas)</label><textarea name="detalle" maxlength="1000">${esc(p.d?("Espacio "+p.d):"")}</textarea></div>
      <label style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" required style="width:auto;margin-top:4px"> Autorizo el tratamiento de mis datos personales solo para gestionar este trámite.</label>
      <button>Enviar solicitud</button>
      <div id="ok"></div>
    </form>
  </div>`;
async function solicitar(e){
  e.preventDefault(); const f=e.target, btn=f.querySelector("button"); btn.disabled=true;
  const {data:id,error} = await sb.rpc("crear_solicitud",{p_tipo:f.tipo.value,p_nombre:f.nombre.value.trim(),p_cedula:f.cedula.value.trim(),p_telefono:f.tel.value.trim(),p_correo:f.mail.value.trim(),p_detalle:f.detalle.value.trim()});
  btn.disabled=false;
  if (error) return $("#ok").innerHTML = err(error);
  f.reset(); $("#ok").innerHTML = `<div class="aviso">Solicitud registrada con el número <b>${esc(id)}</b>. Guárdelo: con ese número y su cédula puede <a href="#/estado">consultar el estado</a>.</div>`;
}

V.estado = async ()=>`
  <h1>Estado de trámite</h1>
  <form class="card form" style="max-width:520px" onsubmit="consultar(event)">
    <div class="two"><div><label>Número de trámite</label><input name="id" required placeholder="T-2026-0001"></div><div><label>Cédula del solicitante</label><input name="ced" required pattern="[0-9]{10}" inputmode="numeric"></div></div>
    <button>Consultar</button><div id="est"></div>
  </form>`;
async function consultar(e){
  e.preventDefault(); const f=e.target;
  const {data,error} = await sb.rpc("estado_solicitud",{p_id:f.id.value,p_cedula:f.ced.value});
  $("#est").innerHTML = error? err(error) : data?.length
    ? `<div class="aviso"><b>${esc(data[0].id)}</b> · ${esc(data[0].tipo)}<br>Presentada el ${fmt(data[0].created_at)} · Estado: <span class="pill p-${data[0].estado}">${data[0].estado}</span></div>`
    : `<div class="aviso">No existe un trámite con ese número y cédula.</div>`;
}

V.tarifas = async ()=>`
  <h1>Tarifas y reglamento</h1>
  <div class="aviso">Valores por publicar. Los valores oficiales los fija la ordenanza del GAD Parroquial de Julio Andrade.</div>
  <table><thead><tr><th>Servicio</th><th>Valor</th><th>Vigencia</th></tr></thead><tbody>
    <tr><td>Arriendo de nicho</td><td>$ —</td><td>5 años renovables</td></tr>
    <tr><td>Arriendo de bóveda familiar</td><td>$ —</td><td>5 años renovables</td></tr>
    <tr><td>Renovación de derecho de uso</td><td>$ —</td><td>5 años</td></tr>
    <tr><td>Inhumación</td><td>$ —</td><td>Por servicio</td></tr>
    <tr><td>Exhumación</td><td>$ —</td><td>Por servicio</td></tr>
    <tr><td>Permiso de lápida</td><td>$ —</td><td>Por servicio</td></tr>
    <tr><td>Certificado</td><td>$ —</td><td>Por documento</td></tr>
  </tbody></table>
  <h2 style="margin-top:28px">Transparencia</h2>
  <div class="grid g3"><div class="card"><h3>Reglamento</h3><p class="muted">Ordenanza de uso del cementerio parroquial (PDF por cargar).</p></div><div class="card"><h3>Horarios de visita</h3><p class="muted">Por confirmar con la administración.</p></div><div class="card"><h3>Rendición de cuentas</h3><p class="muted">Recaudación e inversiones en mantenimiento.</p></div></div>`;

V.autorizacion = async ()=>`
  <div class="card" style="max-width:760px;margin:0 auto;padding:36px;line-height:1.7">
    <p class="noprint"><button class="btn sm" onclick="print()">Imprimir</button></p>
    <h1 style="text-align:center">Autorización de publicación en el portal del cementerio</h1>
    <p style="text-align:center" class="muted">Cementerio Parroquial de Julio Andrade</p>
    <p>Yo, ______________________________________, con cédula N.º ____________________, en calidad de ____________________ (parentesco) de
    ______________________________________ (nombre del difunto), sepultado en el espacio ________,</p>
    <p><b>AUTORIZO</b> al Cementerio Parroquial de Julio Andrade a publicar en su portal web los siguientes datos:</p>
    <p>☐ Nombres y apellidos &nbsp; ☐ Año de nacimiento y de fallecimiento &nbsp; ☐ Ubicación de la sepultura<br>
    ☐ Frase conmemorativa: “_____________________________________________________”<br>
    ☐ Libro de condolencias (los mensajes son revisados por la administración antes de publicarse)</p>
    <p>No se publicarán fechas completas, números de cédula ni datos de contacto de la familia. Esta autorización puede revocarse en cualquier momento
    solicitándolo en la administración, y el registro dejará de mostrarse en el portal. Los datos se tratan conforme a la Ley Orgánica de Protección de Datos Personales.</p>
    <p>Lugar y fecha: ______________________________</p>
    <div style="display:flex;justify-content:space-between;gap:40px;margin-top:60px;text-align:center">
      <div style="flex:1;border-top:1px solid #333;padding-top:6px">Firma del familiar responsable</div>
      <div style="flex:1;border-top:1px solid #333;padding-top:6px">Recibido por la administración</div>
    </div>
  </div>`;

/* ---------- Administración ---------- */
V.admin = async ()=>{
  if (!SESION) return `<h1>Administración</h1>
    <form class="card form" style="max-width:420px" onsubmit="entrar(event)">
      <p class="muted">Acceso para el personal del cementerio.</p>
      <div><label>Correo</label><input name="mail" type="email" required autocomplete="username"></div>
      <div><label>Contraseña</label><input name="pw" type="password" required autocomplete="current-password"></div>
      <button>Ingresar</button><div id="lerr"></div>
    </form>`;
  if (!ES_ADMIN) return `<h1>Administración</h1><div class="aviso">La cuenta ${esc(SESION.user.email)} no está autorizada como administrador. <button class="btn sec sm" onclick="salir()">Salir</button></div>`;

  const [dif,sol,con,esp] = await Promise.all([
    sb.from("difuntos").select("*").order("id"),
    sb.from("solicitudes").select("*").order("created_at",{ascending:false}).limit(200),
    sb.from("condolencias").select("*").eq("aprobada",false).order("created_at"),
    sb.from("espacios").select("id,estado").order("id")
  ]);
  const e = dif.error||sol.error||con.error||esp.error; if (e) return err(e);
  const ocup = new Set(dif.data.map(d=>d.espacio_id));
  const libres = esp.data.filter(x=>x.estado==="disponible"&&!ocup.has(x.id)).map(x=>x.id);
  const porVencer = dif.data.filter(d=>d.vence&&diasA(d.vence)<=90).sort((a,b)=>a.vence.localeCompare(b.vence));
  const pend = sol.data.filter(s=>s.estado==="pendiente").length;
  window._DIF = dif.data;
  return `<div class="spread"><h1 style="margin:0">Panel de administración</h1><div class="flex"><span class="muted">${esc(SESION.user.email)}</span><button class="btn sec sm" onclick="csv()">Exportar registro (CSV)</button><button class="btn sec sm" onclick="salir()">Salir</button></div></div>
  <div class="grid g4" style="margin:16px 0 24px">
    <div class="card kpi"><b>${dif.data.length}</b><span>Difuntos registrados</span></div>
    <div class="card kpi"><b>${Math.round(ocup.size/esp.data.length*100)}%</b><span>Ocupación (${ocup.size}/${esp.data.length})</span></div>
    <div class="card kpi"><b>${libres.length}</b><span>Espacios disponibles</span></div>
    <div class="card kpi"><b>${porVencer.length}</b><span>Concesiones por vencer (90 días)</span></div>
    <div class="card kpi"><b>${pend}</b><span>Solicitudes pendientes</span></div>
  </div>
  <h2>Solicitudes</h2>
  ${sol.data.length?`<div style="overflow:auto"><table><thead><tr><th>N.º</th><th>Trámite</th><th>Solicitante</th><th>Contacto</th><th>Detalle</th><th>Fecha</th><th>Estado</th></tr></thead><tbody>
  ${sol.data.map(s=>`<tr><td>${s.id}</td><td>${esc(s.tipo)}</td><td>${esc(s.nombre)}<br><span class="muted">${esc(s.cedula)}</span></td><td>${esc(s.telefono)}<br><span class="muted">${esc(s.correo||"")}</span></td><td>${esc(s.detalle)}</td><td>${fmt(s.created_at)}</td><td><select onchange="act('solicitudes','${s.id}',{estado:this.value})" style="padding:4px 6px">${["pendiente","aprobada","rechazada"].map(x=>`<option ${x===s.estado?"selected":""}>${x}</option>`).join("")}</select></td></tr>`).join("")}
  </tbody></table></div>`:`<p class="muted">Sin solicitudes.</p>`}
  <h2 style="margin-top:28px">Condolencias por revisar</h2>
  ${con.data.length? con.data.map(c=>`<div class="condolencia"><b>${esc(c.autor)}</b> → ${esc(c.difunto_id)} <span class="muted">· ${fmt(c.created_at)}</span><br>${esc(c.mensaje)}<div class="flex" style="margin-top:6px"><button class="btn sm" onclick="act('condolencias',${c.id},{aprobada:true})">Publicar</button><button class="btn sec sm" onclick="borrarCond(${c.id})">Eliminar</button></div></div>`).join("") : `<p class="muted">No hay mensajes pendientes.</p>`}
  <h2 style="margin-top:28px">Concesiones por vencer o vencidas</h2>
  ${porVencer.length? `<table><thead><tr><th>Difunto</th><th>Ubicación</th><th>Vence</th><th>Días</th><th></th></tr></thead><tbody>${porVencer.map(d=>{const n=diasA(d.vence);return `<tr><td>${esc(d.nombres)} ${esc(d.apellidos)}</td><td>${esc(d.espacio_id)}</td><td>${fmt(d.vence)}</td><td><span class="pill ${n<0?"p-rechazada":"p-pendiente"}">${n<0?"vencida":n+" días"}</span></td><td><button class="btn sec sm" onclick="renovar('${d.id}','${d.vence}')">Renovar 5 años</button></td></tr>`}).join("")}</tbody></table>`:`<p class="muted">Ninguna en los próximos 90 días.</p>`}
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr));margin-top:28px;align-items:start">
    <form class="card form" onsubmit="registrar(event)">
      <h3>Registrar inhumación</h3>
      <div class="two"><div><label>Nombres</label><input name="nombres" required></div><div><label>Apellidos</label><input name="apellidos" required></div></div>
      <div class="two"><div><label>Nacimiento</label><input name="nac" type="date"></div><div><label>Fallecimiento</label><input name="fal" type="date" required></div></div>
      <div><label>Espacio disponible</label><select name="esp">${libres.map(x=>`<option>${x}</option>`).join("")}</select></div>
      <div class="two"><div><label>Responsable</label><input name="resp"></div><div><label>Teléfono responsable</label><input name="rtel"></div></div>
      <div><label>Frase conmemorativa</label><input name="msg" maxlength="140"></div>
      <label style="display:flex;gap:8px"><input type="checkbox" name="pub" style="width:auto"> La familia firmó la autorización para mostrarlo en el portal público</label>
      <p class="muted" style="margin:0">Sin autorización firmada el registro queda privado. <a href="#/autorizacion" target="_blank">Imprimir hoja de autorización</a></p>
      <button>Registrar y generar QR</button><div id="rerr"></div>
    </form>
    <div class="card"><h3>Registro completo</h3>
      <div style="max-height:460px;overflow:auto"><table><thead><tr><th>Código</th><th>Nombre</th><th>Ubic.</th><th>Público</th></tr></thead><tbody>
      ${dif.data.map(d=>`<tr><td><a href="#/memorial/${d.id}">${d.id}</a></td><td>${esc(d.nombres)} ${esc(d.apellidos)}<br><span class="muted">${esc(d.responsable_nombre||"")}</span></td><td>${esc(d.espacio_id||"")}</td><td><input type="checkbox" style="width:auto" ${d.publico?"checked":""} onchange="cambiarPublico(this,'${d.id}')" title="${d.consentimiento_fecha?"Autorización firmada el "+d.consentimiento_fecha:"Sin autorización registrada"}"></td></tr>`).join("")}
      </tbody></table></div></div>
  </div>
  <h2 style="margin-top:28px">Estado de espacios</h2>
  <form class="card flex" onsubmit="cambiarEspacio(event)"><select name="id" style="width:auto">${esp.data.filter(x=>!ocup.has(x.id)).map(x=>`<option value="${x.id}">${x.id} (${x.estado})</option>`).join("")}</select><select name="estado" style="width:auto"><option>disponible</option><option>reservado</option><option>mantenimiento</option></select><button class="btn sm">Actualizar</button></form>`;
};
async function entrar(e){
  e.preventDefault(); const f=e.target;
  const {error} = await sb.auth.signInWithPassword({email:f.mail.value.trim(),password:f.pw.value});
  if (error) $("#lerr").innerHTML = `<div class="aviso">No se pudo ingresar: ${esc(error.message)}</div>`;
}
async function salir(){ await sb.auth.signOut(); }
async function act(tabla,id,cambio){
  const {error} = await sb.from(tabla).update(cambio).eq("id",id);
  if (error) alert("No se guardó: "+error.message); else render();
}
async function borrarCond(id){
  if (!confirm("¿Eliminar este mensaje?")) return;
  const {error} = await sb.from("condolencias").delete().eq("id",id);
  if (error) alert(error.message); else render();
}
function renovar(id,vence){
  const base = new Date(Math.max(new Date(vence), new Date(HOY))); base.setFullYear(base.getFullYear()+5);
  act("difuntos",id,{vence:base.toISOString().slice(0,10)});
}
function cambiarPublico(chk,id){
  if (chk.checked && !confirm("¿La familia firmó la hoja de autorización para publicar este registro?")) { chk.checked=false; return; }
  act("difuntos",id, chk.checked? {publico:true,consentimiento_fecha:HOY} : {publico:false});
}
async function cambiarEspacio(e){ e.preventDefault(); const f=e.target; act("espacios",f.id.value,{estado:f.estado.value}); }
async function registrar(e){
  e.preventDefault(); const f=e.target;
  const v=new Date(f.fal.value); v.setFullYear(v.getFullYear()+5);
  const {data,error} = await sb.from("difuntos").insert({nombres:f.nombres.value.trim(),apellidos:f.apellidos.value.trim(),nacimiento:f.nac.value||null,fallecimiento:f.fal.value,
    espacio_id:f.esp.value,mensaje:f.msg.value.trim()||null,vence:v.toISOString().slice(0,10),publico:f.pub.checked,consentimiento_fecha:f.pub.checked?HOY:null,
    responsable_nombre:f.resp.value.trim()||null,responsable_telefono:f.rtel.value.trim()||null}).select("id").single();
  if (error) return $("#rerr").innerHTML = err(error);
  location.hash="#/memorial/"+data.id;
}
function csv(){
  const rows=[["codigo","nombres","apellidos","nacimiento","fallecimiento","espacio","vence","publico","responsable","telefono"],
    ...(window._DIF||[]).map(d=>[d.id,d.nombres,d.apellidos,d.nacimiento,d.fallecimiento,d.espacio_id,d.vence,d.publico,d.responsable_nombre,d.responsable_telefono])];
  const blob=new Blob(["﻿"+rows.map(r=>r.map(x=>`"${String(x??"").replace(/"/g,'""')}"`).join(";")).join("\n")],{type:"text/csv"});
  const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download="registro_cementerio_julio_andrade.csv"; a.click();
}

/* ---------- Router ---------- */
let turno = 0;
async function render(){
  const h = location.hash.slice(2)||"inicio";
  const [ruta,qs] = h.split("?"); const [vista,arg] = ruta.split("/");
  const p = Object.fromEntries(new URLSearchParams(qs||""));
  document.querySelectorAll("#nav a").forEach(a=>a.classList.toggle("on", a.getAttribute("href")==="#/"+vista));
  const v = V[vista]||V.inicio, app=$("#app"), mio=++turno;
  app.innerHTML = `<p class="cargando">Cargando…</p>`;
  let html; try { html = await v(p,arg); } catch(e){ html = err(e); }
  if (mio!==turno) return;
  app.innerHTML = html; v.despues?.(p,arg); window.scrollTo(0,0);
}
async function revisarAdmin(session){
  SESION = session; ES_ADMIN = false;
  if (session){ const {data} = await sb.from("administradores").select("email").limit(1); ES_ADMIN = !!data?.length; }
}
sb.auth.onAuthStateChange((ev,session)=>{ setTimeout(async()=>{ await revisarAdmin(session); if(location.hash.startsWith("#/admin")) render(); }); });
addEventListener("hashchange",render);
sb.auth.getSession().then(async({data})=>{ await revisarAdmin(data.session); render(); });
