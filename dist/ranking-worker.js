import {recommendations} from './engine.js';

self.addEventListener('message',({data})=>{
  try{
    const {items,prefs,rejected,trends,candidates}=data;
    const result=recommendations(items,prefs,rejected,trends,candidates);
    // Outfit details shown in the UI are already in examples.
    const rows=result.rows.map(({fresh,...row})=>row);
    self.postMessage({...result,rows});
  }catch{
    self.postMessage({error:true});
  }
});
