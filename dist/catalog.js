export const seasons = ['Lente', 'Zomer', 'Herfst', 'Winter'];
export const styles = ['Minimalistisch', 'Casual', 'Smart casual', 'Zakelijk', 'Streetwear', 'Sportief', 'Outdoor', 'Vintage', 'Expressief', 'Formeel', 'Bescheiden', 'Ceremonieel'];
export const occasions = {'Dagelijks':[0,2], 'Werk':[1,3], 'Feest':[2,4], 'Buiten':[0,2], 'Formele gelegenheid':[3,4]};
export const categories = {top:'Bovenstuk', bottom:'Broek of rok', dress:'Jurk, jumpsuit of set', shoes:'Schoenen', layer:'Jas of extra laag', accessory:'Accessoire'};
export const colors = {
  zwart:'#282529', navy:'#27364e', blauw:'#5e81aa', grijs:'#808185', ecru:'#e6dac4', wit:'#f5f2eb',
  beige:'#c7ac87', bruin:'#604536', groen:'#6b7656', bordeaux:'#773244', rood:'#b74544',
  roze:'#c9869c', oranje:'#cf7c44', geel:'#dec276', paars:'#786891'
};
export const materials = ['Katoen','Linnen','Wol','Denim','Leer','Suède','Synthetisch','Zijde','Anders'];
export const fits = ['Aansluitend', 'Recht', 'Ruim'];
export const weights = ['Licht', 'Middel', 'Warm'];
export const climates = {'Gematigd':0,'Heet en vochtig':-2,'Zacht en regenachtig':0,'Koud en droog':2,'Koud en regenachtig':2};
export const collections = {all:'Maakt niet uit',men:'Herenmode',women:'Damesmode'};
export const blank = {collection:'all',seasons:['Hele jaar'], climate:'Gematigd', setting:'Binnen en buiten', styles:[], occasions:['Dagelijks'], budget:'', exclusions:[]};
// Collection describes the offered garment variant, independent of the wearer's identity.
const womenswear = new Set([2,5,6,11,12,13,14,15,16,22,32,35]);
const menswear = new Set([0,1,3,17,18,23,26]);
export const catalog = [
['Lichtbeige linnen overhemd','top','beige','Linnen','Ruim',0,2,45,0,'Minimalistisch|Casual|Smart casual|Bescheiden'],
['Lichtblauw popeline overhemd','top','blauw','Katoen','Recht',0,3,45,0,'Smart casual|Zakelijk'],
['Antracietkleurige coltrui','top','grijs','Wol','Aansluitend',2,3,65,0,'Minimalistisch|Zakelijk|Vintage'],
['Bordeauxrode merinotrui','top','bordeaux','Wol','Recht',2,2,65,0,'Smart casual|Vintage|Zakelijk'],
['Wit dik katoenen T-shirt','top','wit','Katoen','Recht',1,1,25,0,'Minimalistisch|Casual|Streetwear'],
['Zijden blouse','top','ecru','Zijde','Ruim',0,3,85,0,'Formeel|Zakelijk|Ceremonieel'],
['Kobaltblauwe blouse','top','blauw','Synthetisch','Ruim',0,3,45,0,'Expressief|Smart casual|Formeel'],
['Olijfgroene cargobroek','bottom','groen','Katoen','Ruim',1,0,55,0,'Streetwear|Outdoor|Sportief'],
['Antracietkleurige pantalon','bottom','grijs','Wol','Recht',1,3,75,0,'Zakelijk|Minimalistisch|Formeel'],
['Beige linnen broek','bottom','beige','Linnen','Ruim',0,2,55,0,'Casual|Smart casual|Bescheiden'],
['Donkerblauwe rechte jeans','bottom','navy','Denim','Recht',1,1,60,0,'Casual|Vintage|Streetwear'],
['Zwarte satijnen midi-rok','bottom','zwart','Synthetisch','Recht',0,3,55,0,'Formeel|Minimalistisch|Smart casual'],
['Bordeauxrode wollen midirok','bottom','bordeaux','Wol','Recht',2,3,80,0,'Vintage|Formeel|Bescheiden'],
['Linnen midi-jurk','dress','beige','Linnen','Ruim',0,2,70,0,'Casual|Minimalistisch|Bescheiden'],
['Zwarte avondjurk','dress','zwart','Synthetisch','Recht',0,4,125,0,'Formeel|Ceremonieel'],
['Donkerblauwe jumpsuit','dress','navy','Katoen','Recht',1,2,75,0,'Smart casual|Vintage|Casual'],
['Olijfgroene lange tuniekset','dress','groen','Linnen','Ruim',0,3,95,0,'Bescheiden|Ceremonieel'],
['Bruine suède loafers','shoes','bruin','Suède','Recht',1,3,80,0,'Smart casual|Vintage|Zakelijk'],
['Zwarte leren loafers','shoes','zwart','Leer','Recht',1,3,85,0,'Smart casual|Zakelijk|Formeel'],
['Ecru retro sneakers','shoes','ecru','Synthetisch','Recht',1,1,75,0,'Casual|Streetwear|Sportief'],
['Bruine leren sandalen','shoes','bruin','Leer','Recht',0,1,50,0,'Casual|Minimalistisch|Vintage'],
['Zwarte gevoerde regenlaarzen','shoes','zwart','Synthetisch','Recht',2,1,85,1,'Outdoor|Casual'],
['Bordeauxrode enkellaarzen','shoes','bordeaux','Leer','Recht',2,3,105,1,'Vintage|Expressief|Smart casual'],
['Zwarte nette veterschoenen','shoes','zwart','Leer','Recht',1,4,95,1,'Formeel|Ceremonieel|Zakelijk'],
['Olijfgroene wandelschoenen','shoes','groen','Synthetisch','Recht',2,0,100,1,'Outdoor|Sportief'],
['Donkerbruin suède overshirt','layer','bruin','Suède','Recht',1,2,95,0,'Smart casual|Vintage'],
['Donkerblauwe wollen blazer','layer','navy','Wol','Recht',1,3,110,0,'Zakelijk|Smart casual|Formeel'],
['Ruim zwart denim jack','layer','zwart','Denim','Ruim',1,1,65,0,'Streetwear|Vintage|Casual'],
['Korte olijfgroene regenjas','layer','groen','Synthetisch','Recht',1,1,75,1,'Outdoor|Casual|Sportief'],
['Antracietkleurige wollen winterjas','layer','grijs','Wol','Recht',2,3,150,0,'Minimalistisch|Zakelijk|Formeel'],
['Warme waterbestendige parka','layer','navy','Synthetisch','Ruim',2,1,130,1,'Outdoor|Streetwear|Casual'],
['Licht beige linnen blazer','layer','beige','Linnen','Ruim',0,3,85,0,'Smart casual|Formeel|Zakelijk'],
['Lange zwarte trenchcoat','layer','zwart','Synthetisch','Ruim',1,3,110,1,'Zakelijk|Bescheiden|Minimalistisch'],
['Bordeauxrode leren riem','accessory','bordeaux','Leer','Recht',0,2,30,0,'Vintage|Smart casual|Expressief'],
['Antracietkleurige wollen sjaal','accessory','grijs','Wol','Recht',2,2,35,0,'Minimalistisch|Outdoor|Casual'],
['Zijden ecru sjaal','accessory','ecru','Zijde','Recht',0,3,45,0,'Formeel|Ceremonieel|Bescheiden']
].map(([name,cat,color,material,fit,warmth,form,price,rain,tags], id) => ({
  id:'c'+id,name,cat,color,material,fit,warmth,form,price,rain:Boolean(rain),styles:tags.split('|'),
  collection:womenswear.has(id)?'women':menswear.has(id)?'men':'all'
}));
export const sample = [
  ['Wit T-shirt','top','wit','Katoen','Recht',0,1],
  ['Lichtblauw overhemd','top','blauw','Katoen','Recht',0,3],
  ['Crèmekleurige trui','top','ecru','Wol','Recht',2,2],
  ['Donkerblauwe jeans','bottom','navy','Denim','Recht',1,1],
  ['Grijze pantalon','bottom','grijs','Wol','Recht',1,3],
  ['Ecru midi-rok','bottom','ecru','Katoen','Recht',0,2],
  ['Witte sneakers','shoes','wit','Synthetisch','Recht',1,1],
  ['Donkerbruine loafers','shoes','bruin','Leer','Recht',1,3],
  ['Zwarte jas','layer','zwart','Wol','Recht',2,3]
].map(([name,cat,color,material,fit,warmth,form], id) => ({id:'d'+id,name,cat,color,material,fit,warmth,form,rain:false,styles:[]}));
