import h_login from './_handlers/agent-login.js';
import h_register from './_handlers/agent-register.js';
import h_prices from './_handlers/agent-prices.js';
export default async function handler(req,res){
  const action = (req.query && req.query.action) || (req.body && req.body.action) || 'default';
    if(action==='login') return h_login(req,res);
    if(action==='register') return h_register(req,res);
    if(action==='prices') return h_prices(req,res);
  return res.status(404).json({ok:false, message:'Aksi tidak dikenal: '+String(action)});
}
