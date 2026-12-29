/* Pencarian dan navigasi halaman selalu dilakukan oleh server. */
async function daftar(el,nama,kolom,aksi){
 const cari=$("#cari",el), area=$("#t",el), pg=$("#pg",el);
 const size=10;
 let filter={}, page=1, terbaru=0;
 async function load(n){
   const key=++terbaru;
   try{
     const {rows,total}=await API.list(nama,{...filter,page:n,size});
     if(key!==terbaru || !el.isConnected) return;
     const akhir=Math.max(1,Math.ceil(total/size));
     if(n>akhir) return load(akhir);
     page=n;
     area.innerHTML=table(kolom,rows,aksi?.render);
     if(aksi) area.onclick=event=>{
       const {id,action}=event.target.dataset;
       if(id) aksi.run(action,rows.find(r=>r.id===+id));
     };
     pg.innerHTML=`<button ${n===1?"disabled":""}>Sebelumnya</button>
       <span>Halaman ${n.toLocaleString("id-ID")} dari ${akhir.toLocaleString("id-ID")} (${total.toLocaleString("id-ID")} data)</span>
       <button ${n===akhir?"disabled":""}>Berikutnya</button>`;
     pg.firstElementChild.onclick=()=>load(page-1);
     pg.lastElementChild.onclick=()=>load(page+1);
   }catch(e){notice(e.message,true)}
 }
 cari.onsubmit=e=>{
   e.preventDefault();
   filter=Object.fromEntries(new FormData(cari));
   load(1);
 };
 await load(1);
 return ()=>load(page);
}

async function master(el,nama,fields,cols){
 const admin=S.user.role==="admin", tulis=admin||nama==="pasien";
 el.innerHTML=`<h1>Data ${nama}</h1><div id="msg" role="status" class="msg" hidden></div>
   ${tulis?`<form class="card" id="f"><h2>Tambah ${nama}</h2><div class="grid">${fields}</div>
   <button class="p">Simpan ${nama}</button> <button type="button" id="batal" hidden>Batal</button></form>`:""}
   <div class="card"><form id="cari" class="bar"><label>Nama atau ${nama==="pasien"?"nomor rekam medis":"kode obat"}
   <input name="q" placeholder="Ketik awalan" maxlength="100"></label><button>Cari</button></form>
   <div id="t">Memuat…</div><div id="pg" class="pg"></div></div>`;
 const form=$("#f",el);
 let edit=null;
 function isi(row){
   edit=row;
   form.reset();
   $("h2",form).textContent=(row?"Ubah ":"Tambah ")+nama;
   $("#batal",form).hidden=!row;
   for(const input of form.querySelectorAll("[name]")){
     if(row) input.value=row[input.name]??"";
     input.disabled=!!row && !admin && ["nama","lahir","jenis_kelamin"].includes(input.name);
   }
   if(row) form.scrollIntoView({block:"nearest"});
 }
 const aksi={
   render:r=>`<button data-action="ubah" data-id="${r.id}">Ubah</button>
     ${admin?`<button class="d" data-action="hapus" data-id="${r.id}">Hapus</button>`:""}`,
   async run(action,row){
     if(action==="ubah"){isi(row); return}
     if(!confirm("Hapus "+row.nama+"?")) return;
     try{
       await API.remove(nama,row.id);
       if(edit?.id===row.id) isi(null);
       notice("Data dihapus.");
       await refresh();
     }catch(e){notice(e.message,true)}
   }
 };
 if(form) $(".p",form).disabled=true;
 const refresh=await daftar(el,nama,cols,tulis?aksi:null);
 if(!form) return;
 const simpan=$(".p",form);
 simpan.disabled=false;
 $("#batal",form).onclick=()=>isi(null);
 form.onsubmit=async event=>{
   event.preventDefault();
   const data=Object.fromEntries(new FormData(form));
   if(nama==="obat"){
     data.stok=Number(data.stok);
     if(edit) data.stokSebelum=edit.stok;
   }
   simpan.disabled=true;
   try{
     await API.save(nama,data,edit?.id);
     const baru=!edit;
     isi(null);
     notice("Data tersimpan.");
     if(baru){$("#cari",el).reset(); $("#cari",el).requestSubmit()}
     else await refresh();
   }catch(e){notice(e.message,true)}
   finally{simpan.disabled=false}
 };
}
