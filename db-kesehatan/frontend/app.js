/* Kerangka aplikasi: login, navigasi per peran, pemuat halaman */
async function go(p){S.page=p;render()}
async function render(){
 const root=$("#root");
 if(!S.user){root.innerHTML=`<div class="login"><h1>Sistem Informasi Klinik</h1><p style="color:var(--mute);margin-top:0">Masuk untuk melanjutkan.</p><div id="msg" class="msg e" hidden></div><form id="lf"><label>Nama pengguna<input name="u" autocomplete="username" required></label><label>Kata sandi<input name="p" type="password" autocomplete="current-password" required></label><button class="p">Masuk</button></form></div>`;
  $("#lf").onsubmit=async e=>{e.preventDefault();const f=e.target;$("button",f).disabled=true;try{S.user=await API.login(f.u.value,f.p.value);S.page="dasbor";render()}catch(x){notice(x.message,1);$("button",f).disabled=false}};return}
 const nav=ACCESS[S.user.role];if(!nav.includes(S.page))S.page="dasbor";
 root.innerHTML=`<div class="app"><nav aria-label="Menu utama"><div class="brand">Klinik</div>${nav.map(n=>`<button data-p="${n}" ${n===S.page?'aria-current="page"':""}>${LABEL[n]}</button>`).join("")}<div class="who">${h(S.user.username)} · ${S.user.role}<br><button id="out" style="margin-top:6px">Keluar</button></div></nav><main id="main">Memuat…</main></div>`;
 root.querySelectorAll("nav [data-p]").forEach(b=>b.onclick=()=>go(b.dataset.p));
 $("#out").onclick=async()=>{await API.logout().catch(()=>{});S.user=null;render()};
 const current=$("#main");try{await pages[S.page](current)}catch(x){current.innerHTML=`<div class="msg e">${h(x.message)}</div>`}}
render();
