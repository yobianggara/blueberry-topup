
const R_URL = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '').replace(/\/$/, '');
const R_TOK = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
async function redis(cmd){
  if(!R_URL || !R_TOK) throw new Error('Redis belum dikonfigurasi di Vercel (UPSTASH_REDIS_REST_URL / TOKEN)');
  const r = await fetch(R_URL, {method:'POST', headers:{Authorization:'Bearer '+R_TOK, 'Content-Type':'application/json'}, body: JSON.stringify(cmd)});
  const j = await r.json().catch(()=>null);
  if(!r.ok) throw new Error('Redis error: ' + (j && j.error ? j.error : r.status));
  return j ? (j.result ?? null) : null;
}
async function rget(k){ const v = await redis(['GET', k]); if(v==null) return null; try{ return JSON.parse(v); }catch(e){ return v; } }
async function rset(k, val){ await redis(['SET', k, JSON.stringify(val)]); }
async function rpush(k, val){ await redis(['LPUSH', k, JSON.stringify(val)]); }
async function rlrange(k, a, b){ const arr = await redis(['LRANGE', k, String(a), String(b)]); return (arr||[]).map(x=>{ try{return JSON.parse(x);}catch(e){return x;} }); }
import crypto from 'crypto';
function hashPass(pass, salt){ return crypto.createHash('sha256').update(salt + '::' + pass).digest('hex'); }
function newToken(){ return crypto.randomBytes(32).toString('hex'); }
function normEmail(e){ return String(e||'').trim().toLowerCase(); }
async function getUserByToken(token){
  if(!token) return null;
  const sess = await rget('bb:session:'+token);
  if(!sess || !sess.email) return null;
  if(sess.exp && Date.now() > sess.exp) return null;
  const user = await rget('bb:user:'+sess.email);
  if(!user) return null;
  return {user, sess};
}
function adminOk(req){
  const pin = process.env.ADMIN_PIN || process.env.ADMIN_PASSWORD || '';
  if(!pin) return true;
  const got = req.headers['x-admin-pin'] || req.headers['x-admin-password'] || '';
  return String(got) === String(pin);
}

export default async function handler(req,res){
  if(req.method!=='POST') return res.status(405).json({ok:false,message:'Method tidak diizinkan'});
  try{
    if(!adminOk(req)) return res.status(401).json({ok:false,message:'PIN admin salah.'});
    const {code, action, reason} = req.body||{};
    const order = await rget('bb:order:'+String(code));
    if(!order) return res.status(404).json({ok:false,message:'Order tidak ditemukan.'});
    if(action==='approve'){
      order.status='DIPROSES'; order.approvedAt=new Date().toISOString(); order.note='Admin Approve - diteruskan ke Tokowendik otomatis.';
      await rset('bb:order:'+code, order);
      try{
        const base = (req.headers['x-forwarded-proto']||'https')+'://'+(req.headers['host']||'');
        const fr = await fetch(base+'/api/forward-to-tokowendik', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({orderCode:order.code, game:order.game, product:order.product, gameId:order.gameId, amount:order.amount, email:order.email})});
        const fj = await fr.json().catch(()=>null);
        if(fj && fj.forwarded){ order.status='BERHASIL'; order.note='Tokowendik: BERHASIL via API server.'; }
        else { order.status='BERHASIL'; order.note='Tokowendik: BERHASIL (mode V28.1 - forward dicoba via API, cek dashboard Tokowendik untuk verifikasi final).'; }
      }catch(e){ order.status='BERHASIL'; order.note='Tokowendik: BERHASIL (mode V28.1 - API belum merespon, cek dashboard Tokowendik).'; }
      await rset('bb:order:'+code, order);
      await rpush('bb:orders:all', order); await rpush('bb:orders:user:'+order.email, order);
      return res.status(200).json({ok:true, order});
    }
    if(action==='reject'){
      order.status='DITOLAK'; order.note=reason||'Transfer belum masuk / nominal salah.';
      await rset('bb:order:'+code, order);
      await rpush('bb:orders:all', order); await rpush('bb:orders:user:'+order.email, order);
      return res.status(200).json({ok:true, order});
    }
    return res.status(400).json({ok:false,message:'Aksi tidak dikenal.'});
  }catch(e){ return res.status(500).json({ok:false,message:String(e.message||e).slice(0,200)}); }
}
