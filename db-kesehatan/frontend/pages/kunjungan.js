pages.kunjungan=async function(el){
 el.innerHTML=`<h1>Kunjungan</h1><div id="msg" role="status" class="msg" hidden></div>
  <div class="card"><form id="cari" class="bar">
   <label>Nomor kunjungan${S.user.role==="manajer"?"":" atau nama pasien"}<input name="q" maxlength="100"></label>
   <label>Status<select name="status"><option value="">Semua</option>
     <option value="terdaftar">Terdaftar</option><option value="selesai">Selesai</option><option value="batal">Batal</option></select></label>
   <label>Jenis layanan<select name="jenis"><option value="">Semua</option>
     <option>Rawat Jalan</option><option>Rawat Inap</option><option>IGD</option></select></label>
   <button class="p">Cari</button></form><div id="t">Memuat…</div><div class="pg" id="pg"></div></div>`;
 await daftar(el,"kunjungan",[
   ["no_kunjungan","Nomor"],["tgl","Tanggal",r=>h(r.tgl.slice(0,16).replace("T"," "))],
   ["pasien","Pasien"],["jenis","Layanan"],["biaya","Biaya",r=>rp(r.biaya)],
   ["status","Status",r=>`<span class="tag">${h(r.status)}</span>`]]);
};
