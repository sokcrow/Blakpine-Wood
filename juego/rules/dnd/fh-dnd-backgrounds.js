/* Trasfondos base PHB 2014. Los rasgos sociales requieren resolución del DM. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FHDndBackgrounds=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';const fail=code=>{throw Error(code);},copy=o=>JSON.parse(JSON.stringify(o)),own=(o,k)=>Object.hasOwn(o,k)?o[k]:null;
 const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o);}return o;};
 const toolGroups=freeze({artisan:['alchemists','brewers','calligraphers','carpenters','cartographers','cobblers','cooks','glassblowers','jewelers','leatherworkers','masons','painters','potters','smiths','tinkers','weavers','woodcarvers'],gaming:['dice','dragonchess','playing-cards','three-dragon-ante'],instrument:['bagpipes','drum','dulcimer','flute','lute','lyre','horn','pan-flute','shawm','viol']});
 const bg=(skills,tools,slots,languages,goldGp,feature,equipment)=>({skills,tools,toolSlots:slots,languageCount:languages,goldGp,feature,equipment});
 const catalog=freeze({
  acolyte:bg(['insight','religion'],[],[],2,15,'shelter-of-the-faithful',['holy-symbol','devotional-text','incense-5','vestments','common-clothes','pouch']),
  charlatan:bg(['deception','sleightOfHand'],['disguise','forgery'],[],0,15,'false-identity',['fine-clothes','disguise-kit','con-accessories','pouch']),
  criminal:bg(['deception','stealth'],['thieves'],['gaming'],0,15,'criminal-contact',['crowbar','dark-hooded-clothes','pouch']),
  entertainer:bg(['acrobatics','performance'],['disguise'],['instrument'],0,15,'by-popular-demand',['chosen-instrument','admirer-favor','costume','pouch']),
  'folk-hero':bg(['animalHandling','survival'],['vehicles-land'],['artisan'],0,10,'rustic-hospitality',['chosen-artisan-tools','shovel','iron-pot','common-clothes','pouch']),
  'guild-artisan':bg(['insight','persuasion'],[],['artisan'],1,15,'guild-membership',['chosen-artisan-tools','guild-letter','travelers-clothes','pouch']),
  hermit:bg(['medicine','religion'],['herbalism'],[],1,5,'discovery',['notes-case','winter-blanket','common-clothes','herbalism-kit']),
  noble:bg(['history','persuasion'],[],['gaming'],1,25,'position-of-privilege',['fine-clothes','signet-ring','pedigree-scroll','purse']),
  outlander:bg(['athletics','survival'],[],['instrument'],1,10,'wanderer',['staff','hunting-trap','animal-trophy','travelers-clothes','pouch']),
  sage:bg(['arcana','history'],[],[],2,10,'researcher',['black-ink','quill','small-knife','unanswered-letter','common-clothes','pouch']),
  sailor:bg(['athletics','perception'],['navigators','vehicles-water'],[],0,10,'ships-passage',['club','silk-rope-50ft','lucky-charm','common-clothes','pouch']),
  soldier:bg(['athletics','intimidation'],['vehicles-land'],['gaming'],0,10,'military-rank',['rank-insignia','enemy-trophy','dice-or-cards','common-clothes','pouch']),
  urchin:bg(['sleightOfHand','stealth'],['disguise','thieves'],[],0,10,'city-secrets',['small-knife','city-map','pet-mouse','parents-token','common-clothes','pouch'])
 });
 function options(id){const found=own(catalog,id);if(!found)fail('DND_BACKGROUND_UNKNOWN');return {...copy(found),id,edition:'2014',source:'phb-2014',featureResolution:'dm',equipmentDelivery:'sheet-only'};}
 function resolve(input,{knownLanguages=[],knownTools=[],languages=[]}={}){
  const value=options(input.backgroundId),choices=input.backgroundChoices||{},selectedTools=choices.tools||[],selectedLanguages=choices.languages||[];
  if(!Array.isArray(selectedTools)||selectedTools.length!==value.toolSlots.length||new Set(selectedTools).size!==selectedTools.length||!selectedTools.every((id,i)=>toolGroups[value.toolSlots[i]].includes(id)&&!knownTools.includes(id)&&!value.tools.includes(id)))fail('DND_BACKGROUND_TOOLS_INVALID');
  if(!Array.isArray(selectedLanguages)||selectedLanguages.length!==value.languageCount||new Set(selectedLanguages).size!==selectedLanguages.length||!selectedLanguages.every(id=>languages.includes(id)&&!knownLanguages.includes(id)))fail('DND_BACKGROUND_LANGUAGES_INVALID');
  value.tools=[...value.tools,...selectedTools];value.languages=[...selectedLanguages];
  value.equipment=value.equipment.map(id=>id==='chosen-instrument'?selectedTools.find(t=>toolGroups.instrument.includes(t)):id==='chosen-artisan-tools'?selectedTools.find(t=>toolGroups.artisan.includes(t)):id);
  return value;
 }
 return freeze({version:'phb-2014-backgrounds-v1',catalog,toolGroups,options,resolve});
});
