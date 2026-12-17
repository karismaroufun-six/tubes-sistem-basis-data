/* Halaman pasien */
pages.pasien=async function(el){
  const d=await API.list("pasien"),w=S.user.role==="admin"||S.user.role==="operator";
  el.innerHTML=`<h1>Data pasien</h1><div id="msg" class="msg" hidden></div>
  <form class="card" id="f"><h2>Tambah pasien</h2><div class="grid"><label>Nama<input name="nama" required></label><label>Tanggal lahir<input name="lahir" type="date" required></label><label>Nomor telepon<input name="telp" required pattern="[0-9+\\- ]{8,16}"></label></div><button class="p">Simpan pasien</button></form>
  <div class="card"><div class="bar"><label>Cari nama<input id="q"></label></div><div id="t"></div></div>`;
  const draw=()=>{const q=$("#q").value.toLowerCase();$("#t").innerHTML=table([["nama","Nama"],["lahir","Lahir"],["telp","Telepon"]],d.filter(x=>x.nama.toLowerCase().includes(q)).slice(0,15),r=>`<button data-e="${r.id}">Ubah</button> <button class="d" data-x="${r.id}">Hapus</button>`)};draw();
  $("#q").oninput=draw;
  $("#f").onsubmit=async e=>{e.preventDefault();try{await API.save("pasien",Object.fromEntries(new FormData(e.target)));go("pasien");}catch(x){notice(x.message,1)}};
  $("#t").onclick=async e=>{const b=e.target;if(b.dataset.x&&confirm("Hapus pasien ini?")){await API.remove("pasien",+b.dataset.x);go("pasien")}
   if(b.dataset.e){const r=d.find(x=>x.id==b.dataset.e),n=prompt("Nama baru",r.nama);if(n){await API.save("pasien",{...r,nama:n});go("pasien")}}}}
