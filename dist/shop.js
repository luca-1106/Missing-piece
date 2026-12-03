const ageLimit=30*24*60*60*1000;

export function exactOffers(offers,item,prefs,today=new Date()) {
  const availableBudget=prefs.budget===''?Infinity:Number(prefs.budget);
  return offers.filter(offer=>{
    const verified=Date.parse(offer.verifiedAt);
    const age=today.valueOf()-verified;
    if(offer.itemId!==item.id||!offer.sku||!offer.details||age<0||!(age<=ageLimit))return false;
    if(offer.color!==item.color||offer.material!==item.material||offer.fit!==item.fit||offer.category!==item.cat)return false;
    if(item.collection!=='all'&&offer.collection!==item.collection)return false;
    if(prefs.collection&&prefs.collection!=='all'&&!['all',prefs.collection].includes(offer.collection))return false;
    if(!Number.isFinite(offer.price)||offer.price>availableBudget)return false;
    try{
      const url=new URL(offer.url);
      const sku=offer.sku.toLowerCase();
      return url.protocol==='https:' && !url.username && !url.password && !url.hash && url.pathname.toLowerCase().includes(sku);
    }catch{return false;}
  }).sort((a,b)=>a.price-b.price);
}
