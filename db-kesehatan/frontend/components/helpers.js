/* Komponen bersama: escape HTML, format Rupiah, tabel, notifikasi, aturan menu per peran */
const $=(s,e=document)=>e.querySelector(s);
const h=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const rp=n=>"Rp"+Number(n).toLocaleString("id-ID");
const BULAN=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];
const ACCESS={admin:["dasbor","pasien","obat","kunjungan","resep","laporan"],operator:["dasbor","pasien","obat","kunjungan","resep"],manajer:["dasbor","kunjungan","laporan"]};
const LABEL={dasbor:"Dasbor",pasien:"Pasien",obat:"Obat",kunjungan:"Kunjungan",resep:"Resep",laporan:"Laporan bulanan"};
let S={user:null,page:"dasbor"};
const notice=(t,e)=>{const n=$("#msg");if(n){n.className="msg"+(e?" e":"");n.textContent=t;n.hidden=false}};

function table(cols,rows,actions){
 return `<div class="tw"><table><thead><tr>${cols.map(c=>`<th>${c[1]}</th>`).join("")}${actions?"<th></th>":""}</tr></thead><tbody>${rows.length?rows.map(r=>`<tr>${cols.map(c=>`<td>${c[2]?c[2](r):h(r[c[0]])}</td>`).join("")}${actions?`<td>${actions(r)}</td>`:""}</tr>`).join(""):`<tr><td colspan="${cols.length+1}">Belum ada data yang cocok.</td></tr>`}</tbody></table></div>`}
