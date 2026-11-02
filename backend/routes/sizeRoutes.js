const express=require('express');
const c=require('../controllers/sizeController');
const router=express.Router();
router.get('/',c.list);
router.get('/:id',c.getById);
router.post('/',c.create);
router.put('/:id',c.update);
router.patch('/:id/status',c.setStatus);
module.exports=router;
