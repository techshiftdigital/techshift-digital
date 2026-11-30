import { cp, rm } from 'node:fs/promises';
await rm('admin-dist',{recursive:true,force:true});
await cp('admin','admin-dist',{recursive:true});
console.log('TechShift owner dashboard built in admin-dist/');
