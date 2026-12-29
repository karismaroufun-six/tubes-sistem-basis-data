pages.resep=async function(el){
 el.innerHTML=`<h1>Formulir resep</h1><div id="msg" role="status" class="msg" hidden></div>
 <form class="card" id="f"><div id="kunj" class="bar"></div><h2>Obat yang diresepkan</h2>
 <div id="items"></div><div class="bar"><button type="button" id="add">Tambah obat</button>
 <button class="p">Simpan resep</button></div></form>`;
 const f=$("#f",el), items=$("#items",f), submit=$(".p",f);
 function pilihan(box,visit){
   const label=visit?"Kunjungan terdaftar":"Obat";
   box.innerHTML=`<label>Cari ${visit?"kunjungan atau pasien":"kode atau nama obat"}
     <input type="search" maxlength="100" placeholder="Ketik awalan"></label>
     <label>${label}<select name="${visit?"kunjunganId":"obatId"}" required></select></label>`;
   const input=$("input",box), select=$("select",box);
   let timer,seq=0;
   async function load(key){
     try{
       const result=await API.list(visit?"kunjungan":"obat",{q:input.value,size:30,...(visit?{status:"terdaftar"}:{})});
       if(key!==seq) return;
       select.innerHTML=`<option value="">${result.total?"Pilih dari "+result.rows.length+" hasil":"Tidak ada yang cocok"}</option>`;
       for(const x of result.rows){
         const opt=new Option(visit?`${x.no_kunjungan} · ${x.pasien} · ${x.tgl.slice(0,10)}`:
           `${x.kode} · ${x.nama} · stok ${x.stok} · ${x.tgl_kadaluarsa}`,x.id);
         opt.disabled=!visit && (!x.stok || x.tgl_kadaluarsa<new Date().toLocaleDateString("sv-SE"));
         select.add(opt);
       }
     }catch(e){notice(e.message,true)}
   }
   input.oninput=()=>{
     clearTimeout(timer);
     const key=++seq;
     select.innerHTML='<option value="">Mencari…</option>';
     timer=setTimeout(()=>load(key),300);
   };
   load(seq);
 }
 function add(){
   if(items.children.length>=20){notice("Maksimal 20 obat per resep.",true);return}
   const row=document.createElement("div");
   row.className="item";
   row.innerHTML=`<div class="bar"></div><div class="grid">
     <label>Jumlah<input name="jumlah" type="number" value="1" min="1" max="100000" required></label>
     <label>Dosis<input name="dosis" maxlength="20" required></label>
     <label>Aturan pakai<input name="aturan" maxlength="30" required></label>
     <label>Lama (hari)<input name="hari" type="number" min="1" max="65535" required></label>
     <button type="button" class="d">Hapus obat</button></div>`;
   pilihan($(".bar",row),false);
   $("button",row).onclick=()=>row.remove();
   items.append(row);
 }
 function reset(){
   pilihan($("#kunj",f),true);
   items.replaceChildren();
   add();
 }
 $("#add",f).onclick=add;
 reset();
 f.onsubmit=async e=>{
   e.preventDefault();
   const lines=Array.from(items.children,row=>({
     obatId:+$("select",row).value, jumlah:+$("[name=jumlah]",row).value,
     dosis:$("[name=dosis]",row).value, aturanPakai:$("[name=aturan]",row).value,
     lamaHari:+$("[name=hari]",row).value
   }));
   if(!lines.length){notice("Pilih minimal satu obat.",true);return}
   submit.disabled=true;
   try{
     const r=await API.resep({kunjunganId:+f.elements.kunjunganId.value,items:lines});
     if(!el.isConnected) return;
     notice("Resep tersimpan. Total obat "+rp(r.total)+". Stok sudah berkurang.");
     reset();
   }catch(x){notice(x.message,true)}
   finally{submit.disabled=false}
 };
};
