export default async function handler(req,res){
  if(req.method!=='POST') return res.status(405).json({ok:false,message:'Method tidak diizinkan'});
  try{
    const b=req.body||{};
    const base=(process.env.TOKOWENDIK_BASE_URL||'https://tokowendigg.com').replace(/\/$/,'');
    const apiKey=(process.env.TOKOWENDIK_API_KEY||'').trim();
    if(!apiKey) return res.status(200).json({ok:true, forwarded:false, reason:'TOKOWENDIK_API_KEY belum diisi di Vercel'});
    try{
      const r=await fetch(base+'/api/prepaid/transaction/create', {method:'POST', headers:{'Content-Type':'application/json','Authorization':'Bearer '+apiKey}, body: JSON.stringify({orderCode:b.orderCode, product:b.product, gameId:b.gameId, amount:b.amount, email:b.email})});
      const txt=await r.text().catch(()=> '');
      if(r.ok) return res.status(200).json({ok:true, forwarded:true, supplier: txt.slice(0,500)});
      return res.status(200).json({ok:true, forwarded:false, reason:'Supplier balas '+r.status+': '+txt.slice(0,300)});
    }catch(e){ return res.status(200).json({ok:true, forwarded:false, reason:'Gagal panggil Tokowendik: '+String(e).slice(0,200)}); }
  }catch(e){ return res.status(500).json({ok:false,message:String(e)}); }
}
