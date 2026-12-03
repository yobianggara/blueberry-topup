import h_register from './_handlers/auth-register.js';
import h_login from './_handlers/auth-login.js';
import h_me from './_handlers/auth-me.js';
import h_forgot from './_handlers/auth-forgot.js';
import h_reset from './_handlers/auth-reset.js';
export default async function handler(req,res){
  const action = (req.query && req.query.action) || (req.body && req.body.action) || 'default';
    if(action==='register') return h_register(req,res);
    if(action==='login') return h_login(req,res);
    if(action==='me') return h_me(req,res);
    if(action==='forgot') return h_forgot(req,res);
    if(action==='reset') return h_reset(req,res);
  return res.status(404).json({ok:false, message:'Aksi tidak dikenal: '+String(action)});
}
