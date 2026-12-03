import h_orders from './_handlers/admin-orders.js';
import h_order_action from './_handlers/admin-order-action.js';
export default async function handler(req,res){
  const action = (req.query && req.query.action) || (req.body && req.body.action) || 'default';
    if(action==='orders') return h_orders(req,res);
    if(action==='order-action') return h_order_action(req,res);
  return res.status(404).json({ok:false, message:'Aksi tidak dikenal: '+String(action)});
}
