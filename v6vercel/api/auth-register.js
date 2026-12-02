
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
    const {email, password, wa} = req.body||{};
    const em = normEmail(email);
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return res.status(400).json({ok:false,message:'Email belum valid.'});
    if(!password || String(password).length<6) return res.status(400).json({ok:false,message:'Password minimal 6 karakter.'});
    if(!wa) return res.status(400).json({ok:false,message:'No. WA wajib diisi.'});
    const exists = await rget('bb:user:'+em);
    if(exists) return res.status(400).json({ok:false,message:'Email ini sudah terdaftar, silakan Masuk.'});
    const salt = newToken().slice(0,32);
    const user = {email:em, passHash:hashPass(String(password),salt), salt, wa:String(wa).trim(), createdAt:new Date().toISOString(), role:'user'};
    await rset('bb:user:'+em, user);
    await rpush('bb:users:all', {email:em, wa:user.wa, createdAt:user.createdAt});
    const token = newToken();
    await rset('bb:session:'+token, {email:em, createdAt:Date.now(), exp: Date.now()+1000*60*60*24*30});
    return res.status(200).json({ok:true, token, email:em, wa:user.wa});
  }catch(e){ return res.status(500).json({ok:false,message:'Server error: '+String(e.message||e).slice(0,200)}); }
}
