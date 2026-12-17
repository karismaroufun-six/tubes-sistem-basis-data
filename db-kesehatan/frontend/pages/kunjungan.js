/* Halaman kunjungan */
pages.kunjungan=async function(el){
  let st={q:"",status:"",page:1,size:10};
  el.innerHTML=`<h1>Kunjungan</h1><div class="card"><div class="bar"><label>Cari pasien atau poli<input id="q"></label><label>Status<select id="s"><option value="">Semua</option><option>Selesai</option><option>Menunggu</option></select></label><button class="p" id="go">Cari</button></div><div id="t">Memuat…</div><div class="pg" id="pg"></div></div>`;
  const load=async()=>{const r=await API.kunjungan(st),pages=Math.max(1,Math.ceil(r.total/st.size));
   $("#t").innerHTML=table([["id","No."],["tgl","Tanggal"],["pasien","Pasien"],["jenis","Poli"],["biaya","Biaya",r=>rp(r.biaya)],["status","Status",r=>`<span class="tag">${r.status}</span>`]],r.rows);
   $("#pg").innerHTML=`<button id="pv" ${st.page<=1?"disabled":""}>Sebelumnya</button><span>Halaman ${st.page} dari ${pages} (${r.total} data)</span><button id="nx" ${st.page>=pages?"disabled":""}>Berikutnya</button>`;
   $("#pv").onclick=()=>{st.page--;load()};$("#nx").onclick=()=>{st.page++;load()}};
  $("#go").onclick=()=>{st={...st,q:$("#q").value,status:$("#s").value,page:1};load()};load()}
