/* Halaman resep */
pages.resep=async function(el){
  const [k,o]=await Promise.all([API.kunjungan({q:"",status:"Menunggu",page:1,size:50}),API.list("obat")]);
  const opt=o.map(x=>`<option value="${x.id}">${h(x.nama)} (stok ${x.stok})</option>`).join("");
  el.innerHTML=`<h1>Formulir resep</h1><div id="msg" class="msg" hidden></div><form class="card" id="f"><label style="max-width:360px">Kunjungan<select name="k" required>${k.rows.map(x=>`<option value="${x.id}">#${x.id} · ${h(x.pasien)} · ${x.tgl}</option>`).join("")}</select></label><h2 style="margin-top:16px">Obat yang diresepkan</h2><div id="items"></div><div class="bar" style="margin-top:8px"><button type="button" id="add">Tambah obat</button><button class="p">Simpan resep</button></div></form>`;
  const add=()=>{const d=document.createElement("div");d.className="bar";d.innerHTML=`<label>Obat<select name="o">${opt}</select></label><label>Jumlah<input name="n" type="number" min="1" value="1" required style="width:90px"></label><button type="button" class="d">Hapus</button>`;d.lastChild.onclick=()=>d.remove();$("#items").append(d)};
  add();$("#add").onclick=add;
  $("#f").onsubmit=async e=>{e.preventDefault();const items=[...document.querySelectorAll("#items .bar")].map(r=>({obatId:+r.querySelector("select").value,jumlah:+r.querySelector("input").value}));
   try{const r=await API.resep({kunjunganId:+e.target.k.value,items});notice("Resep tersimpan. Total obat "+rp(r.total)+". Stok sudah berkurang.");setTimeout(()=>go("resep"),1600)}catch(x){notice(x.message,1)}}}
