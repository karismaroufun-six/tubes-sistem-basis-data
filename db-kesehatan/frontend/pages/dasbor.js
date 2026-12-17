/* Halaman dasbor */
pages.dasbor=async function(el){
  const [p,o,k]=await Promise.all([API.list("pasien"),API.list("obat"),API.kunjungan({q:"",status:"",page:1,size:1})]);
  const kritis=o.filter(x=>x.stok<20);
  el.innerHTML=`<h1>Dasbor</h1><div class="stats"><div><b>${p.length}</b><span>Pasien terdaftar</span></div><div><b>${k.total}</b><span>Kunjungan tahun ini</span></div><div><b>${o.length}</b><span>Jenis obat</span></div><div><b class="${kritis.length?"low":""}">${kritis.length}</b><span>Obat stok di bawah 20</span></div></div>
  <div class="card"><h2>Obat yang perlu diisi ulang</h2>${table([["nama","Obat"],["stok","Sisa stok"]],kritis)}</div>`}
