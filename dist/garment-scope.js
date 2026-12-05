const excludedGarmentGroups=new Set(['active','swim']);
const excludedGarmentModels=new Set([
  'sportkleding','zwemkleding','verkleedkleding','verkleedkostuum','kostuum',
  'sportshirt','hardloopschoenen','fietsbroek','trainingsbroek','trainingspak','sportieve set',
  'hardloopset','ski-outfit','fietsoutfit','tennisoutfit','zwembroek','zwembroekslip','badpak',
  'bikini','tankini','rashguard','wetsuit','sport-bh'
]);

export function isEverydayGarment(item){
  return !excludedGarmentGroups.has(item?.groupId)
    &&!excludedGarmentModels.has(String(item?.kind??'').trim().toLowerCase());
}
