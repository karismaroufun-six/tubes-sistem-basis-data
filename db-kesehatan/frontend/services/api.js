/* ===== services/api.js : satu-satunya lapisan koneksi ke backend =====
   Ganti USE_MOCK=false dan isi BASE_URL untuk memakai API Hastby/Aditya.
   Endpoint yang diharapkan (usulan, sesuaikan dengan kesepakatan tim):
   POST /auth/login  GET/POST/PUT/DELETE /pasien, /obat
   GET /kunjungan?q=&status=&page=&size=   POST /resep   GET /laporan/bulanan */
const CFG={USE_MOCK:true,BASE_URL:"http://localhost:3000/api"};
let token=null;
const rnd=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(42);
const NAMA=["Sari","Budi","Dewi","Andi","Rina","Joko","Maya","Eko","Lestari","Fajar","Wulan","Hendra"],MARGA=["Pratama","Wijaya","Santoso","Nasution","Siregar","Hidayat","Putri","Kusuma"];
const db={
 pasien:Array.from({length:60},(_,i)=>({id:i+1,nama:NAMA[i%12]+" "+MARGA[(i*3)%8],lahir:`${1960+(i*7)%45}-0${1+i%9}-1${i%9}`,telp:`0812-${String(1000+i*37).slice(0,4)}-${String(2000+i*91).slice(0,4)}`})),
 obat:["Paracetamol 500 mg","Amoxicillin 500 mg","Ibuprofen 400 mg","Cetirizine 10 mg","Omeprazole 20 mg","Metformin 500 mg","Amlodipine 5 mg","Vitamin C 500 mg"].map((n,i)=>({id:i+1,nama:n,stok:[240,8,120,60,15,90,45,300][i],harga:[1500,4000,2500,2000,5000,1800,3500,1000][i]})),
 kunjungan:Array.from({length:400},(_,i)=>({id:i+1,pasienId:1+Math.floor(rnd()*60),tgl:`2026-${String(1+Math.floor(rnd()*12)).padStart(2,"0")}-${String(1+Math.floor(rnd()*28)).padStart(2,"0")}`,jenis:["Umum","Gigi","Anak","Penyakit dalam"][Math.floor(rnd()*4)],biaya:50000+Math.floor(rnd()*10)*25000,status:["Selesai","Selesai","Selesai","Menunggu"][Math.floor(rnd()*4)]}))
};
const USERS={admin:{pw:"admin123",role:"admin"},operator:{pw:"operator123",role:"operator"},manajer:{pw:"manajer123",role:"manajer"}};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function http(m,p,b){
 const r=await fetch(CFG.BASE_URL+p,{method:m,headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:b?JSON.stringify(b):undefined});
 const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.message||"Permintaan gagal ("+r.status+")");return j}
const nid=a=>Math.max(0,...a.map(x=>x.id))+1;
const API={
 async login(u,p){if(!CFG.USE_MOCK){const j=await http("POST","/auth/login",{username:u,password:p});token=j.token;return j.user}
  await sleep(250);const x=USERS[u];if(!x||x.pw!==p)throw new Error("Nama pengguna atau kata sandi salah.");token="mock";return{username:u,role:x.role}},
 async logout(){if(!CFG.USE_MOCK)await http("POST","/auth/logout").catch(()=>{});token=null},
 async list(t){if(!CFG.USE_MOCK)return http("GET","/"+t);await sleep(120);return db[t].map(x=>({...x}))},
 async save(t,o){if(!CFG.USE_MOCK)return o.id?http("PUT",`/${t}/${o.id}`,o):http("POST","/"+t,o);await sleep(120);
  if(o.id){Object.assign(db[t].find(x=>x.id===o.id),o)}else{db[t].push({...o,id:nid(db[t])})}},
 async remove(t,id){if(!CFG.USE_MOCK)return http("DELETE",`/${t}/${id}`);await sleep(120);db[t]=db[t].filter(x=>x.id!==id)},
 async kunjungan({q,status,page,size}){
  if(!CFG.USE_MOCK)return http("GET",`/kunjungan?q=${encodeURIComponent(q)}&status=${status}&page=${page}&size=${size}`);
  await sleep(150);const nm=id=>(db.pasien.find(p=>p.id===id)||{}).nama||"-";
  let r=db.kunjungan.map(k=>({...k,pasien:nm(k.pasienId)})).filter(k=>(!q||(k.pasien+k.jenis+k.id).toLowerCase().includes(q.toLowerCase()))&&(!status||k.status===status));
  return{total:r.length,rows:r.slice((page-1)*size,page*size)}},
 async resep({kunjunganId,items}){
  if(!CFG.USE_MOCK)return http("POST","/resep",{kunjunganId,items});await sleep(250);
  for(const it of items){const o=db.obat.find(x=>x.id===it.obatId);if(!o||o.stok<it.jumlah)throw new Error(`Stok ${o?o.nama:"obat"} tidak cukup (sisa ${o?o.stok:0}). Resep dibatalkan, stok tidak berubah.`)}
  let total=0;for(const it of items){const o=db.obat.find(x=>x.id===it.obatId);o.stok-=it.jumlah;total+=o.harga*it.jumlah}return{total}},
 async laporan(){if(!CFG.USE_MOCK)return http("GET","/laporan/bulanan");await sleep(150);
  const m=Array.from({length:12},()=>({kunjungan:0,pendapatan:0}));db.kunjungan.filter(k=>k.status==="Selesai").forEach(k=>{const i=+k.tgl.slice(5,7)-1;m[i].kunjungan++;m[i].pendapatan+=k.biaya});return m}
};
