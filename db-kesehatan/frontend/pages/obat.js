/* Halaman obat */
pages.obat=async function(el){
  const d=await API.list("obat");
  el.innerHTML=`<h1>Data obat</h1><div id="msg" class="msg" hidden></div>
  <form class="card" id="f"><h2>Tambah obat</h2><div class="grid"><label>Nama obat<input name="nama" required></label><label>Stok<input name="stok" type="number" min="0" required></label><label>Harga satuan (Rp)<input name="harga" type="number" min="0" required></label></div><button class="p">Simpan obat</button></form>
  <div class="card">${table([["nama","Obat"],["stok","Stok",r=>`<span class="${r.stok<20?"low":""}">${r.stok}</span>`],["harga","Harga",r=>rp(r.harga)]],d,r=>`<button data-e="${r.id}">Ubah stok</button> <button class="d" data-x="${r.id}">Hapus</button>`)}</div>`;
  $("#f").onsubmit=async e=>{e.preventDefault();const o=Object.fromEntries(new FormData(e.target));o.stok=+o.stok;o.harga=+o.harga;await API.save("obat",o);go("obat")};
  el.onclick=async e=>{const b=e.target;if(b.dataset.x&&confirm("Hapus obat ini?")){await API.remove("obat",+b.dataset.x);go("obat")}
   if(b.dataset.e){const r=d.find(x=>x.id==b.dataset.e),n=prompt("Stok baru untuk "+r.nama,r.stok);if(n!==null&&n!==""&&+n>=0){await API.save("obat",{...r,stok:+n});go("obat")}}}}
