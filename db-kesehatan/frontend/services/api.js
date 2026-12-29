/* Frontend dan API dilayani dari host yang sama. Sesi hanya ada di memori. */
let token=null;
async function http(method,path,data){
 const session=token;
 const headers={};
 if(session) headers.Authorization="Bearer "+session;
 if(data) headers["Content-Type"]="application/json";
 const res=await fetch("/api"+path,{method,headers,cache:"no-store",body:data?JSON.stringify(data):undefined});
 const json=await res.json().catch(()=>({}));
 if(!res.ok){
   if(res.status===401 && session && session===token){
     token=null;
     S.user=null;
     render();
   }
   throw new Error(json.message || "Permintaan gagal ("+res.status+")");
 }
 return json;
}
const API={
 async login(username,password){
   const data=await http("POST","/auth/login",{username,password});
   token=data.token;
   return data.user;
 },
 async logout(){try{await http("POST","/auth/logout")}finally{token=null}},
 dasbor:()=>http("GET","/dasbor"),
 list:(t,filter)=>http("GET","/"+t+"?"+new URLSearchParams(filter)),
 save:(t,data,id)=>id?http("PUT",`/${t}/${id}`,data):http("POST","/"+t,data),
 remove:(t,id)=>http("DELETE",`/${t}/${id}`),
 resep:data=>http("POST","/resep",data),
 laporan:tahun=>http("GET","/laporan/bulanan?tahun="+tahun)
};
