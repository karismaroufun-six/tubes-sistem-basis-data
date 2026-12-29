/* Halaman laporan */
pages.laporan=async function(el,tahun=new Date().getFullYear()){
  const year=new Date().getFullYear();
  const m=await API.laporan(tahun),W=720,H=260,mx=Math.max(...m.map(x=>x.pendapatan))||1,bw=W/12;
  el.innerHTML=`<h1>Laporan bulanan</h1><div id="msg" class="msg" hidden></div><div class="bar"><label>Tahun<select id="tahun">${Array.from({length:6},(_,i)=>`<option ${year-i===tahun?"selected":""}>${year-i}</option>`).join("")}</select></label><span>Pendapatan jasa dan obat</span></div><div class="card"><h2>Pendapatan kunjungan selesai per bulan</h2><div class="tw"><svg viewBox="0 0 ${W} ${H+24}" width="100%" role="img" aria-label="Grafik batang pendapatan per bulan">${m.map((x,i)=>{const bh=x.pendapatan/mx*(H-30);return `<rect x="${i*bw+8}" y="${H-bh}" width="${bw-16}" height="${bh}" rx="3" fill="var(--pri)"><title>${BULAN[i]}: ${rp(x.pendapatan)}</title></rect><text x="${i*bw+bw/2}" y="${H+16}" text-anchor="middle">${BULAN[i]}</text><text x="${i*bw+bw/2}" y="${H-bh-4}" text-anchor="middle">${x.kunjungan}</text>`}).join("")}</svg></div><div class="legend"><span><i style="background:var(--pri)"></i>Tinggi batang: pendapatan</span><span>Angka di atas batang: jumlah kunjungan</span></div></div>
  <div class="card">${table([["b","Bulan"],["kunjungan","Kunjungan"],["pendapatan","Pendapatan",r=>rp(r.pendapatan)]],m.map((x,i)=>({...x,b:BULAN[i]})))}</div>`;
  $("#tahun",el).onchange=async e=>{
    e.target.disabled=true;
    try{await pages.laporan(el,Number(e.target.value))}
    catch(x){notice(x.message,true);e.target.value=tahun;e.target.disabled=false}
  };
};
