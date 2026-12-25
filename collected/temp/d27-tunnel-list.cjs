const http=require('http');
http.get('http://127.0.0.1:19222/json/list',r=>{let b='';r.on('data',d=>b+=d);r.on('end',()=>{console.log('status',r.statusCode);try{const a=JSON.parse(b);console.log(JSON.stringify(a.map(x=>({id:x.id,type:x.type,title:x.title,url:x.url})),null,2));}catch(e){console.log(b.slice(0,500));}});}).on('error',e=>console.log('ERR',e.message));
