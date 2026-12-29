pages.dasbor=async function(el){
 const d=await API.dasbor();
 const angka=x=>x.toLocaleString("id-ID");
 el.innerHTML=`<h1>Dasbor</h1><div class="stats">
   <div><b>${angka(d.pasien)}</b><span>Pasien terdaftar</span></div>
   <div><b>${angka(d.kunjungan)}</b><span>Kunjungan tahun ini</span></div>
   <div><b>${angka(d.obat)}</b><span>Jenis obat</span></div>
   <div><b class="${d.kritis?"low":""}">${angka(d.kritis)}</b><span>Obat dengan stok di bawah 20</span></div></div>
   <div class="card"><h2>Obat yang perlu diisi ulang · ${d.rendah.length} stok terendah</h2>
   ${table([["nama","Obat"],["stok","Sisa stok"]],d.rendah)}</div>`;
};
