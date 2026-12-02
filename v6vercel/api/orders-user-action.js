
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
    const token = (req.headers['authorization']||'').replace(/^Bearer\s+/i,'') || (req.body && req.body.token);
    const found = await getUserByToken(token);
    if(!found) return res.status(401).json({ok:false,message:'Login dulu.'});
    const {code, action} = req.body||{};
    const order = await rget('bb:order:'+String(code));
    if(!order || order.email!==found.user.email) return res.status(404).json({ok:false,message:'Order tidak ditemukan.'});
    if(action==='transferred'){
      order.status='MENUNGGU_VERIFIKASI'; order.transferredAt=new Date().toISOString();
      await rset('bb:order:'+code, order);
      await rpush('bb:orders:all', order);
      await rpush('bb:orders:user:'+found.user.email, order);
      return res.status(200).json({ok:true, order});
    }
    return res.status(400).json({ok:false,message:'Aksi tidak dikenal.'});
  }catch(e){ return res.status(500).json({ok:false,message:String(e.message||e).slice(0,200)}); }
}
