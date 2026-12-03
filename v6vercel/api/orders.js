import h_create from './_handlers/orders-create.js';
import h_my from './_handlers/orders-my.js';
import h_user_action from './_handlers/orders-user-action.js';
import h_create_duitku from './_handlers/create-order.js';
export default async function handler(req,res){
  const action = (req.query && req.query.action) || (req.body && req.body.action) || 'default';
    if(action==='create') return h_create(req,res);
    if(action==='my') return h_my(req,res);
    if(action==='user-action') return h_user_action(req,res);
    if(action==='create-duitku') return h_create_duitku(req,res);
  return res.status(404).json({ok:false, message:'Aksi tidak dikenal: '+String(action)});
}
