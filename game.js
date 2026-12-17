const $ = id => document.getElementById(id);
const fmt = n => Math.floor(n).toLocaleString("de-DE");
const COSTS = {
 metalMine:{metal:60,crystal:15}, crystalMine:{metal:48,crystal:24}, deutMine:{metal:225,crystal:75},
 solar:{metal:75,crystal:30}, fusion:{metal:900,crystal:360,deut:180},
 robot:{metal:400,crystal:120}, shipyard:{metal:400,crystal:200},
 lab:{metal:200,crystal:400}, metalStore:{metal:1000,crystal:0}, crystalStore:{metal:800,crystal:400},
 deutTank:{metal:1000,crystal:1000}, defense:{metal:500,crystal:300}
};
const BUILDINGS = [
 ["metalMine","Metallmine","⛏","Produziert Metall für deine Kolonie."],
 ["crystalMine","Kristallmine","◆","Fördert wertvolle Kristalle."],
 ["deutMine","Deuteriumraffinerie","◉","Gewinnt Treibstoff für deine Flotten."],
 ["solar","Solarkraftwerk","☼","Versorgt deine Minen und Anlagen mit Energie."],
 ["fusion","Fusionsreaktor","ϟ","Leistungsstarke Energieversorgung."],
 ["robot","Roboterfabrik","▧","Beschleunigt zukünftige Bauprojekte."],
 ["shipyard","Raumschiffwerft","✧","Ermöglicht den Bau von Raumschiffen."],
 ["lab","Forschungslabor","⌘","Schaltet neue Technologien frei."],
 ["metalStore","Metalllager","▤","Erhöht die Metall-Lagerkapazität."],
 ["crystalStore","Kristallspeicher","▤","Erhöht die Kristall-Lagerkapazität."],
 ["deutTank","Treibstofftank","▤","Erhöht die Deuterium-Lagerkapazität."],
 ["defense","Verteidigungszentrum","⬡","Schützt deinen Heimatplaneten."]
];
const SHIPS = [
 ["fighter","Leichter Jäger","✦","Schnelles, günstiges Kampfschiff für frühe Gefechte.",120,40,0,50,80,10,400,50],
 ["interceptor","Abfangjäger","➤","Hochmobiler Jäger zum Abfangen feindlicher Flotten.",180,90,20,90,120,25,600,80],
 ["bomber","Bomber","▰","Schwerer Angreifer, besonders effektiv gegen planetare Abwehr.",450,220,100,180,250,75,1200,500],
 ["cruiser","Kreuzer","◈","Vielseitiges mittleres Kampfschiff für Flottenverbände.",800,400,200,350,400,100,2700,800],
 ["battleship","Schlachtschiff","⬟","Schwer bewaffnetes Großkampfschiff für Flottenentscheidungen.",1600,900,500,700,1000,300,6000,1500],
 ["transport","Transporter","▱","Transportiert Rohstoffe zwischen Planeten und Einsatzzielen.",250,150,80,40,10,25,1000,5000],
 ["recycler","Recycler","⟲","Bergt Metall und Kristall aus Trümmerfeldern.",500,300,150,90,20,40,1600,2000],
 ["colony","Kolonieschiff","✧","Erschließt neue Welten und erweitert dein Imperium.",2000,1200,800,0,50,100,5000,7500]
];
const DEFENSES = [
 ["rocketTurret","Raketenwerfer","⌖","Günstige planetare Abwehr gegen leichte Angreifer.",300,100,0,80,200],
 ["lightLaser","Leichtes Lasergeschütz","✧","Präzise Energiewaffe für die Nahverteidigung.",350,200,0,100,250],
 ["heavyLaser","Schweres Lasergeschütz","✦","Stärkeres Geschütz gegen mittlere Schiffe.",900,500,0,250,600],
 ["gaussCannon","Gaußkanone","▣","Schwere kinetische Abwehr mit hoher Durchschlagskraft.",1800,900,100,500,1200],
 ["ionCannon","Ionengeschütz","ϟ","Stört gegnerische Systeme und schwächt Angriffswellen.",1200,900,300,350,900],
 ["plasmaTurret","Plasmageschütz","◈","Hochenergetische planetare Verteidigung.",6000,4000,1000,1500,3500],
 ["smallShield","Kleine Schildkuppel","⬡","Schützt die gesamte Kolonie mit einem Energieschild.",5000,3000,0,1,5000],
 ["largeShield","Große Schildkuppel","⬢","Leistungsstarker planetarer Schutzschirm.",20000,15000,5000,1,20000]
];
const RESEARCH = [
 ["energyTech","Energietechnik","Grundlage für Energieversorgung und Hochtechnologie.",150,100,0,{lab:1,tech:{}}, "Energie"],
 ["laserTech","Lasertechnik","Präzise Energiewaffen und fortgeschrittene Waffensysteme.",200,100,0,{lab:1,tech:{energyTech:1}}, "Waffen"],
 ["computerTech","Computertechnik","Erhöht Flottenkapazität und ermöglicht komplexe Systeme.",300,200,50,{lab:1,tech:{energyTech:1}}, "Computer"],
 ["engineTech","Verbrennungstriebwerk","Grundlage einfacher und schneller Antriebe.",400,250,100,{lab:1,tech:{energyTech:1}}, "Antrieb"],
 ["shieldTech","Schildtechnologie","Verbessert planetare und schiffsgestützte Schutzschilde.",500,350,100,{lab:1,tech:{energyTech:2}}, "Verteidigung"],
 ["astrophysics","Astrophysik","Ermöglicht Kolonisierung und Expeditionen in entfernte Systeme.",800,600,300,{lab:3,tech:{impulseDrive:3,espionageTech:2}}, "Expansion"],
 ["combustionDrive","Verbrennungstechnik","Erhöht die Geschwindigkeit leichter Schiffe.",500,300,100,{lab:1,tech:{engineTech:1}}, "Antrieb"],
 ["impulseDrive","Impulsantrieb","Schaltet fortgeschrittene Antriebe und neue Schiffsklassen frei.",900,600,300,{lab:2,tech:{combustionDrive:2,energyTech:2}}, "Antrieb"],
 ["hyperspaceDrive","Hyperraumantrieb","Ermöglicht schwere Großkampfschiffe und Fernmissionen.",4000,3000,1500,{lab:7,tech:{impulseDrive:3,shieldTech:5}}, "Antrieb"],
 ["weaponsTech","Waffentechnik","Erhöht die Angriffsstärke deiner gesamten Flotte.",700,400,100,{lab:2,tech:{laserTech:3}}, "Waffen"],
 ["armorTech","Panzerungstechnik","Verbessert die Strukturpunkte deiner Schiffe.",800,500,100,{lab:2,tech:{shieldTech:2}}, "Verteidigung"],
 ["plasmaTech","Plasmatechnik","Hochenergetische Waffen für Kreuzer und planetare Geschütze.",5000,3000,1000,{lab:8,tech:{laserTech:5,energyTech:8}}, "Waffen"],
 ["espionageTech","Spionagetechnik","Ermöglicht Aufklärung gegnerischer Planeten und Flotten.",1000,800,400,{lab:3,tech:{computerTech:3}}, "Computer"],
 ["intergalacticNetwork","Intergalaktisches Forschungsnetzwerk","Verbindet Forschungslabore deiner Kolonien.",12000,8000,4000,{lab:10,tech:{computerTech:5,astrophysics:3}}, "Computer"],
 ["gravitonTech","Gravitontechnik","Erforscht Gravitonen für extrem fortgeschrittene Systeme.",0,0,0,{lab:12,tech:{energyTech:12}}, "Energie"],
 ["roboticsTech","Robotiktechnik","Optimiert automatisierte Produktions- und Bauprozesse.",1200,800,300,{lab:2,tech:{computerTech:2}}, "Industrie"],
 ["naniteTech","Nanitenfabrik","Schaltet Nanitenfertigung zur massiven Beschleunigung frei.",10000,6000,2000,{lab:10,tech:{roboticsTech:10,computerTech:10}}, "Industrie"],
 ["terraforming","Terraforming","Bereitet zusätzliche Planetenflächen für Kolonien vor.",7000,5000,2000,{lab:8,tech:{energyTech:12,astrophysics:5}}, "Expansion"],
 ["expeditionTech","Expeditionstechnologie","Verbessert Reichweite und Möglichkeiten wissenschaftlicher Expeditionen.",2500,1800,900,{lab:5,tech:{astrophysics:2,computerTech:4}}, "Expansion"],
 ["sensorPhalanx","Sensorphalanx","Ermöglicht die Ortung von Flottenbewegungen.",6000,4000,2000,{lab:6,tech:{espionageTech:4,computerTech:5}}, "Computer"],
 ["battleSimulation","Kampfsimulation","Verbessert taktische Auswertung und Flottenkoordination.",3500,2500,1000,{lab:5,tech:{weaponsTech:4,computerTech:4}}, "Waffen"]
];

const PG_PREF_KEY="pg_preferences_v1";
const PG_LANGS={de:["Planetenübersicht","Gebäude","Forschung","Raumschiffwerft","Flotte","Galaxie","Kampfsimulator","Kommandantenrang","Einstellungen"],en:["Planet overview","Buildings","Research","Shipyard","Fleet","Galaxy","Battle simulator","Commander ranking","Settings"],fr:["Vue de la planète","Bâtiments","Recherche","Chantier spatial","Flotte","Galaxie","Simulateur de combat","Classement","Paramètres"],es:["Vista del planeta","Edificios","Investigación","Astillero","Flota","Galaxia","Simulador de combate","Clasificación","Ajustes"],pl:["Przegląd planety","Budynki","Badania","Stocznia","Flota","Galaktyka","Symulator walki","Ranking dowódców","Ustawienia"]};
const PG_WORDS={de:["Einstellungen","Darstellung","Sprache","Benachrichtigungen","Animationen","Speichern","Einstellungen gespeichert","Automatisch","Dunkel","Hell","Nebula","Deep Ocean","Flottenankünfte","Kampfberichte","Bauabschlüsse","Forschungsabschlüsse","Diese Einstellungen werden lokal auf diesem Gerät gespeichert."],en:["Settings","Appearance","Language","Notifications","Animations","Save settings","Settings saved","Automatic","Dark Space","Light Space","Nebula","Deep Ocean","Fleet arrivals","Battle reports","Construction completed","Research completed","These settings are stored locally on this device."],fr:["Paramètres","Apparence","Langue","Notifications","Animations","Enregistrer","Paramètres enregistrés","Automatique","Dark Space","Light Space","Nebula","Deep Ocean","Arrivées de flotte","Rapports de combat","Construction terminée","Recherche terminée","Ces paramètres sont enregistrés sur cet appareil."],es:["Ajustes","Apariencia","Idioma","Notificaciones","Animaciones","Guardar ajustes","Ajustes guardados","Automático","Dark Space","Light Space","Nebula","Deep Ocean","Llegadas de flota","Informes de combate","Construcción terminada","Investigación terminada","Estos ajustes se guardan en este dispositivo."],pl:["Ustawienia","Wygląd","Język","Powiadomienia","Animacje","Zapisz ustawienia","Ustawienia zapisane","Automatyczny","Dark Space","Light Space","Nebula","Deep Ocean","Powroty flot","Raporty bitewne","Zakończenie budowy","Zakończenie badań","Ustawienia są zapisywane na tym urządzeniu."]};
let pgPrefs={theme:"dark",language:"de",animations:true,notifications:{fleet:true,battle:true,build:true,research:true}};
try{pgPrefs={...pgPrefs,...JSON.parse(localStorage.getItem(PG_PREF_KEY)||"{}"),notifications:{...pgPrefs.notifications,...(JSON.parse(localStorage.getItem(PG_PREF_KEY)||"{}").notifications||{})}};}catch{}
function pgW(i){return (PG_WORDS[pgPrefs.language]||PG_WORDS.de)[i];}
function pgApplyPrefs(){let t=pgPrefs.theme;if(t==="auto")t=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";document.documentElement.dataset.theme=t==="light"?"light":"dark";document.documentElement.dataset.skin=["nebula","ocean"].includes(pgPrefs.theme)?pgPrefs.theme:"";document.documentElement.lang=pgPrefs.language;document.documentElement.dataset.animations=pgPrefs.animations?"on":"off";pgTranslateDom();document.querySelectorAll(".nav[data-tab]").forEach((n,i)=>{const s=n.querySelector("span");if(s)s.textContent=(PG_LANGS[pgPrefs.language]||PG_LANGS.de)[i]||PG_LANGS.de[i]||"Settings";});}
function pgSavePrefs(){localStorage.setItem(PG_PREF_KEY,JSON.stringify(pgPrefs));pgApplyPrefs();toast(pgW(6));renderSettings();}
function renderSettings(){const themes=[["auto",pgW(7),"◐"],["dark",pgW(8),"◑"],["light",pgW(9),"☼"],["nebula",pgW(10),"✦"],["ocean",pgW(11),"◉"]];const langs=[["de","🇩🇪 Deutsch"],["en","🇬🇧 English"],["fr","🇫🇷 Français"],["es","🇪🇸 Español"],["pl","🇵🇱 Polski"]];const tog=(k,i)=>'<label class="pref-toggle"><span>'+pgW(i)+'</span><input type="checkbox" data-pref-toggle="'+k+'" '+(pgPrefs.notifications[k]?'checked':'')+'></label>';$("main").innerHTML='<div class="page-head"><div><div class="eyebrow">COMMANDER CONFIGURATION</div><h1>'+pgW(0)+'</h1><div class="sub">PROJECT GALAXY · PERSONAL CONTROL CENTER</div></div><div class="tag">PREFERENCES</div></div><section class="settings-section"><h3>◈ '+pgW(1)+'</h3><div class="theme-options">'+themes.map(t=>'<button class="theme-option '+(pgPrefs.theme===t[0]?'selected':'')+'" data-pref-theme="'+t[0]+'"><b>'+t[2]+'</b><span>'+t[1]+'</span></button>').join("")+'</div></section><section class="settings-section"><h3>⌘ '+pgW(2)+'</h3><select id="prefLanguage">'+langs.map(l=>'<option value="'+l[0]+'" '+(pgPrefs.language===l[0]?'selected':'')+'>'+l[1]+'</option>').join("")+'</select><p class="settings-note">'+pgW(16)+'</p></section><section class="settings-section"><h3>✧ '+pgW(3)+'</h3>'+tog("fleet",12)+tog("battle",13)+tog("build",14)+tog("research",15)+'</section><section class="settings-section"><h3>✦ '+pgW(4)+'</h3><label class="pref-toggle"><span>'+pgW(4)+'</span><input type="checkbox" id="prefAnimations" '+(pgPrefs.animations?'checked':'')+'></label></section><button class="action settings-save" data-action="settings:save">'+pgW(5)+'</button>';}
function pgSettingsClick(e){const th=e.target.closest("[data-pref-theme]");if(th){pgPrefs.theme=th.dataset.prefTheme;pgSavePrefs();return;}if(e.target.closest("[data-action='settings:save']")){pgPrefs.language=$("prefLanguage").value;pgPrefs.animations=$("prefAnimations").checked;document.querySelectorAll("[data-pref-toggle]").forEach(x=>pgPrefs.notifications[x.dataset.prefToggle]=x.checked);pgSavePrefs();}}

const fresh = () => ({metal:500,crystal:350,deut:150, buildings:{metalMine:1,crystalMine:1,deutMine:1,solar:2,fusion:0,robot:0,shipyard:0,lab:0,metalStore:0,crystalStore:0,deutTank:0,defense:0}, ships:{},defenses:{},research:{},queues:{building:[],research:[],shipyard:[]}, last:Date.now(), missions:[], battleLog:[],battleReports:[]});
let state = load();
function load(){
  try{
    const s=JSON.parse(localStorage.getItem("pg_save"));
    if(!s||typeof s!=="object")return fresh();
    const base=fresh();
    const buildings=s.buildings&&typeof s.buildings==="object"?s.buildings:{};
    const ships=s.ships&&typeof s.ships==="object"?s.ships:{};
    const research=s.research&&typeof s.research==="object"?s.research:{};
    const defenses=s.defenses&&typeof s.defenses==="object"?s.defenses:{};
    const rawQueues=s.queues&&typeof s.queues==="object"?s.queues:{};
    const queues={
      building:Array.isArray(rawQueues.building)?rawQueues.building:[],
      research:Array.isArray(rawQueues.research)?rawQueues.research:[],
      shipyard:Array.isArray(rawQueues.shipyard)?rawQueues.shipyard:[]
    };
    const missions=Array.isArray(s.missions)?s.missions:[];
    const battleLog=Array.isArray(s.battleLog)?s.battleLog:[];
    const hasProgress=Object.values(buildings).some(v=>Number(v)>0)||
      Object.values(ships).some(v=>Number(v)>0)||Object.values(research).some(v=>Number(v)>0)||
      Object.values(queues).some(q=>q.length>0)||missions.length>0;
    const hasResources=["metal","crystal","deut"].some(k=>Number(s[k])>0);
    // Restore the starter colony if the stored save is completely empty.
    if(!hasProgress&&!hasResources)return base;
    return {
      ...base,...s,
      metal:Number.isFinite(Number(s.metal))?Number(s.metal):base.metal,
      crystal:Number.isFinite(Number(s.crystal))?Number(s.crystal):base.crystal,
      deut:Number.isFinite(Number(s.deut))?Number(s.deut):base.deut,
      buildings:{...base.buildings,...buildings},
      ships:{...base.ships,...ships},
      research:{...base.research,...research},
      queues,missions,battleLog,battleReports:Array.isArray(s.battleReports)?s.battleReports:[]
    };
  }catch{return fresh()}
}
function save(){state.last=Date.now();localStorage.setItem("pg_save",JSON.stringify(state));toast("Spielstand gespeichert.");}
function toast(msg){const t=$("toast");t.textContent=pgTranslateText(msg);t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2300)}
function level(id){return state.buildings[id]||0}
function ratesForBuilding(id,next=false){
 const lv={...state.buildings};if(next)lv[id]=(lv[id]||0)+1;
 const power=(lv.solar||0)*28+(lv.fusion||0)*180;
 const need=(lv.metalMine||0)*10+(lv.crystalMine||0)*12+(lv.deutMine||0)*18+(lv.fusion||0)*8;
 const ratio=need?Math.min(1,power/need):1;
 return {metal:(lv.metalMine||0)*60*ratio,crystal:(lv.crystalMine||0)*36*ratio,deut:(lv.deutMine||0)*20*ratio,power,need,ratio};
}
function buildingMetrics(id){
 const now=ratesForBuilding(id,false),next=ratesForBuilding(id,true),capsNow=caps(),lv=level(id);
 const capNext={metal:5000+(level("metalStore")+(id==="metalStore"?1:0))*5000,crystal:5000+(level("crystalStore")+(id==="crystalStore"?1:0))*5000,deut:5000+(level("deutTank")+(id==="deutTank"?1:0))*5000};
 const unit={metal:"Metall",crystal:"Kristall",deut:"Deuterium"};
 if(["metalMine","crystalMine","deutMine"].includes(id)){
  const key={metalMine:"metal",crystalMine:"crystal",deutMine:"deut"}[id];
  return '<div class="building-metrics"><span>Aktuell: <b>'+fmt(now[key])+' '+unit[key]+'/h</b></span><span>Nächste Stufe: <b>'+fmt(next[key])+' '+unit[key]+'/h</b></span></div>';
 }
 if(id==="solar"||id==="fusion")return '<div class="building-metrics"><span>Energie aktuell: <b>'+fmt(now.power)+'</b></span><span>Mit Stufe '+(lv+1)+': <b>'+fmt(next.power)+'</b></span><small>Energieeinheiten, keine Rohstoffproduktion.</small></div>';
 if(id==="metalStore"||id==="crystalStore"||id==="deutTank"){
  const key={metalStore:"metal",crystalStore:"crystal",deutTank:"deut"}[id];
  return '<div class="building-metrics"><span>Kapazität aktuell: <b>'+fmt(capsNow[key])+'</b></span><span>Nächste Stufe: <b>'+fmt(capNext[key])+'</b></span></div>';
 }
 const effects={robot:"Verkürzt Bauzeiten (derzeitiger Bonus wird bei der Bauzeitberechnung berücksichtigt).",shipyard:"Ermöglicht den Schiffsbau und beeinflusst die Werft-Bauzeit.",lab:"Schaltet Forschungen frei und verkürzt Forschungszeiten.",defense:"Verteidigungs-Infrastruktur; konkrete Abwehranlagen folgen im nächsten Ausbauschritt."};
 return '<div class="building-metrics"><span>Aktuelle Stufe: <b>'+lv+'</b></span><span>Nächste Stufe: <b>'+(lv+1)+'</b></span><small>'+(effects[id]||"Keine direkte Rohstoffproduktion pro Stunde.")+'</small></div>';
}
function rates(){const power=level("solar")*28+level("fusion")*180;const need=level("metalMine")*10+level("crystalMine")*12+level("deutMine")*18+level("fusion")*8;const ratio=need?Math.min(1,power/need):1;return {metal:level("metalMine")*60*ratio,crystal:level("crystalMine")*36*ratio,deut:level("deutMine")*20*ratio,power,need,ratio}}
function caps(){return {metal:5000+level("metalStore")*5000,crystal:5000+level("crystalStore")*5000,deut:5000+level("deutTank")*5000}}
function tick(){const now=Date.now(),hours=Math.max(0,Math.min(24,(now-state.last)/3600000));const r=rates(),c=caps();["metal","crystal","deut"].forEach(k=>state[k]=Math.min(c[k],state[k]+r[k]*hours));state.last=now;processQueues(now);processMissions(now);renderResources();if(["overview","buildings","research","shipyard","fleet"].includes(currentTab))render();else updateMissionPanels()}
let currentTab="overview";
let serverPlanet=null;
function renderResources(){const r=rates();$("metal").textContent=fmt(state.metal);$("crystal").textContent=fmt(state.crystal);$("deut").textContent=fmt(state.deut);$("metalRate").textContent="+"+fmt(r.metal)+ " / h";$("crystalRate").textContent="+"+fmt(r.crystal)+" / h";$("deutRate").textContent="+"+fmt(r.deut)+" / h";$("energy").textContent=fmt(r.power)+" / "+fmt(r.need);$("buildCount").textContent=Object.values(state.buildings).reduce((a,b)=>a+b,0)}
function costText(c){return Object.entries(c).filter(([k,v])=>v>0).map(([k,v])=>({metal:"M",crystal:"K",deut:"D"}[k]+" "+fmt(v))).join(" · ")}
function canPay(c){return Object.entries(c).every(([k,v])=>state[k]>=v)}
function pay(c){Object.entries(c).forEach(([k,v])=>state[k]-=v)}
function buildingCost(id){const base=COSTS[id];const queued=(state.queues?.building||[]).filter(job=>job.id===id).length;const l=level(id)+queued;const mult=Math.pow(1.5,l);return Object.fromEntries(Object.entries(base).map(([k,v])=>[k,Math.floor(v*mult)]))}
function researchCost(r){return {metal:Math.floor(r[3]*Math.pow(1.7,state.research[r[0]]||0)),crystal:Math.floor(r[4]*Math.pow(1.7,state.research[r[0]]||0)),deut:Math.floor(r[5]*Math.pow(1.7,state.research[r[0]]||0))}}
function shipCost(s){return {metal:s[4],crystal:s[5],deut:s[6]}}
function shipStats(s){const id=s[0],w=state.research.weaponsTech||0,a=state.research.armorTech||0,sh=state.research.shieldTech||0;return {attack:Math.round(s[8]||100),shield:Math.round((s[9]||80)*(1+sh*.1)),hull:Math.round((s[10]||250)*(1+a*.1)),cargo:s[11]||0,speed:s[7]||0,flightFuel:s[6]||0,weaponBonus:Math.round(w*10),armorBonus:Math.round(a*10)}}
function shipBuildSeconds(s){return durationFor(shipCost(s),45,1/Math.max(1,1+level("shipyard")*.04));}
function defenseCost(d){return {metal:d[4],crystal:d[5],deut:d[6]}}
function defenseBuildSeconds(d){return durationFor(defenseCost(d),35,1/Math.max(1,1+level("robot")*.04));}
function btn(label,action,disabled=false,extra=""){return `<button class="action ${extra}" data-action="${action}" ${disabled?"disabled":""}>${label}</button>`}
function head(kicker,title,sub,tag="COMMAND CENTER"){return `<div class="page-head"><div><div class="eyebrow">${kicker}</div><h1>${title}</h1><div class="sub">${sub}</div></div><span class="tag">${tag}</span></div>`}
function durationFor(cost,base,discount=1){return Math.max(10,Math.round((base+Object.values(cost).reduce((a,b)=>a+b,0)*0.09)*discount));}
function queueTime(ms){const sec=Math.max(0,Math.ceil(ms/1000)),h=Math.floor(sec/3600),m=Math.floor((sec%3600)/60),s=sec%60;return h?String(h).padStart(2,"0")+":"+String(m).padStart(2,"0")+":"+String(s).padStart(2,"0"):String(m).padStart(2,"0")+":"+String(s).padStart(2,"0");}
function processQueues(now=Date.now()){state.queues=state.queues||{building:[],research:[],shipyard:[]};for(const kind of ["building","research","shipyard"]){const q=state.queues[kind]||[];while(q.length&&q[0].finishAt&&q[0].finishAt<=now){const job=q.shift(),completedAt=job.finishAt;if(kind==="building")state.buildings[job.id]=(state.buildings[job.id]||0)+1;else if(kind==="research")state.research[job.id]=(state.research[job.id]||0)+1;else if(job.category==="defense"){state.defenses=state.defenses||{};state.defenses[job.id]=(state.defenses[job.id]||0)+1;}else state.ships[job.id]=(state.ships[job.id]||0)+1;state.battleLog.push(job.label+" abgeschlossen.");if(q.length&&!q[0].finishAt)q[0].finishAt=completedAt+q[0].duration;}}}
function enqueue(kind,job){state.queues=state.queues||{building:[],research:[],shipyard:[]};const q=state.queues[kind]||(state.queues[kind]=[]);const limit=kind==="building"?5:1;if(q.length>=limit)return toast(kind==="building"?"Gebäudewarteschlange ist voll (max. 5).":"Warteschlange ist belegt.");if(q.length)job.finishAt=null;q.push(job);saveSilent();toast(job.label+" in die Warteschlange aufgenommen.");render();}
function queuePanel(kind,title){const q=state.queues?.[kind]||[];if(!q.length)return '<div class="queue-panel"><h3>'+title+'</h3><div class="queue-empty">Keine laufenden Aufträge.</div></div>';const items=q.map((j,i)=>{const active=i===0&&!!j.finishAt,left=active?j.finishAt-Date.now():j.duration,pct=active?Math.max(0,Math.min(100,100-left/j.duration*100)):0;return '<div class="queue-job '+(active?"queue-active":"queue-waiting")+'"><div><b>'+(i+1)+'. '+escapeHtml(j.label)+'</b><span>'+(active?"Wird gebaut":"Wartet auf vorherigen Auftrag")+'</span></div><strong>'+(active?queueTime(left):"In Warteschlange")+'</strong><div class="queue-progress"><i style="width:'+pct+'%"></i></div></div>'}).join("");return '<div class="queue-panel"><h3>'+title+' <span>'+q.length+' / '+(kind==="building"?5:1)+'</span></h3>'+items+'</div>'}
// Commander ranking: one point per 1,000 resources invested in buildings, research and ships.
function rankingScore(){
  let bRes=0,rRes=0,fRes=0;
  for(const [id] of BUILDINGS){const base=COSTS[id],count=level(id);for(let lv=0;lv<count;lv++){const factor=Math.pow(1.5,lv);bRes+=Object.values(base).reduce((sum,value)=>sum+Math.floor(value*factor),0);}}
  for(const r of RESEARCH){const count=state.research[r[0]]||0;for(let lv=0;lv<count;lv++){const factor=Math.pow(1.8,lv);rRes+=Math.floor(r[3]*factor)+Math.floor(r[4]*factor)+Math.floor(r[5]*factor);}}
  for(const ship of SHIPS) fRes+=(state.ships[ship[0]]||0)*(ship[4]+ship[5]+ship[6]);
  const buildingPoints=Math.floor(bRes/1000),researchPoints=Math.floor(rRes/1000),fleetPoints=Math.floor(fRes/1000),total=buildingPoints+researchPoints+fleetPoints;
  const ranks=[[0,"Kadett"],[100,"Leutnant"],[500,"Kommandant"],[2000,"Admiral"],[10000,"Großadmiral"],[50000,"Galaktischer Legat"]];
  let rank=ranks[0][1],next=ranks[1],previous=0;
  for(let i=0;i<ranks.length;i++){if(total>=ranks[i][0]){rank=ranks[i][1];previous=ranks[i][0];next=ranks[i+1]||null;}}
  return {buildingPoints,researchPoints,fleetPoints,total,rank,next,previous};
}
function renderRanking(){
  const p=rankingScore(),pct=p.next?Math.max(0,Math.min(100,(p.total-p.previous)/(p.next[0]-p.previous)*100)):100;
  const tiers=[[0,"Kadett"],[100,"Leutnant"],[500,"Kommandant"],[2000,"Admiral"],[10000,"Großadmiral"],[50000,"Galaktischer Legat"]];
  $("main").innerHTML=head("COMMANDER RANKING","Kommandantenrang","Dein Fortschritt gemessen an investierten Ressourcen.","RANGSYSTEM 1.0")+
  '<div class="rank-hero card"><div class="eyebrow">AKTUELLER RANG</div><div class="rank-name">'+p.rank+'</div><div class="rank-points">'+fmt(p.total)+' <span>RANGPUNKTE</span></div><div class="rank-next">'+(p.next?("Noch "+fmt(p.next[0]-p.total)+" Punkte bis "+p.next[1]):"Höchster Rang erreicht")+'</div><div class="progress rank-progress"><span style="width:'+pct+'%"></span></div></div>'+
  '<div class="grid rank-grid"><div class="card span-4"><div class="rank-icon">▦</div><h3>GEBÄUDE</h3><div class="rank-category-points">'+fmt(p.buildingPoints)+'</div><p class="sub">Punkte aus investierten Baukosten</p></div>'+
  '<div class="card span-4"><div class="rank-icon">⌘</div><h3>FORSCHUNG</h3><div class="rank-category-points">'+fmt(p.researchPoints)+'</div><p class="sub">Punkte aus erforschten Technologien</p></div>'+
  '<div class="card span-4"><div class="rank-icon">✧</div><h3>FLOTTE</h3><div class="rank-category-points">'+fmt(p.fleetPoints)+'</div><p class="sub">Punkte aus gebauten Schiffen</p></div>'+
  '<div class="card span-12"><h3>RANGSTUFEN</h3>'+tiers.map(([points,name])=>'<div class="statline '+(p.rank===name?"rank-current":"")+'"><span>'+name+'</span><b>'+fmt(points)+' Punkte</b></div>').join("")+'</div></div>'+
  '<div class="card global-ranking-card"><h3>🌐 GLOBALE KOMMANDANTEN-RANGLISTE</h3><div id="globalRanking" class="global-ranking-list"><div class="empty">Rangliste wird geladen …</div></div></div>'+
  '<div class="notice rank-notice">Deine persönliche Wertung wird lokal berechnet. Die globale Rangliste zeigt nur Spieler, deren Rangpunkte bereits sicher auf dem Server hinterlegt wurden.</div>';
  const target=$("globalRanking");
  if(window.PG_AUTH?.loadLeaderboard){
    window.PG_AUTH.loadLeaderboard().then(result=>{
      if(!target.isConnected)return;
      const rows=Array.isArray(result)?result:result.rows;
      const currentUserId=Array.isArray(result)?null:result.currentUserId;
      if(!rows.length){target.innerHTML='<div class="empty">Noch keine Ranglisteneinträge. Lade deinen Spielstand über das Kontofenster hoch, damit deine Wertung veröffentlicht wird.</div>';return;}
      const rankFor=points=>{const levels=[[50000,"Galaktischer Legat"],[10000,"Großadmiral"],[2000,"Admiral"],[500,"Kommandant"],[100,"Leutnant"],[0,"Kadett"]];return levels.find(x=>points>=x[0])[1];};
      const ownIndex=rows.findIndex(row=>row.user_id===currentUserId);
      target.innerHTML=(ownIndex>=0?'<div class="leaderboard-own">Dein Ranglistenplatz: <b>#'+(ownIndex+1)+'</b></div>':'')+rows.map((row,index)=>'<div class="global-rank-row '+(row.user_id===currentUserId?'is-me':'')+'"><span class="global-rank-place">#'+(index+1)+'</span><span class="global-rank-name">'+escapeHtml(row.commander_profiles.commander_name)+(row.user_id===currentUserId?' · DU':'')+'</span><span class="global-rank-title">'+rankFor(Number(row.total_points))+'</span><b>'+fmt(Number(row.total_points))+' P</b></div>').join("");
    }).catch(error=>{if(target.isConnected)target.innerHTML='<div class="empty">Rangliste konnte nicht geladen werden: '+escapeHtml(error.message||"Unbekannter Fehler")+'</div>';});
  }else target.innerHTML='<div class="empty">Konto-Dienst wird initialisiert. Bitte Seite neu laden.</div>';
}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));}
function renderOverview(){const r=rates();const serverCard=serverPlanet?'<div class="card span-12"><h3>🌐 DEIN SERVER-PLANET</h3><div class="statline"><span>Kommandant</span><b>'+escapeHtml(serverPlanet.commander_name)+'</b></div><div class="statline"><span>Koordinaten</span><b>'+serverPlanet.galaxy_no+':'+serverPlanet.system_no+':'+serverPlanet.position_no+'</b></div><div class="statline"><span>Planet</span><b>'+escapeHtml(serverPlanet.planet_name)+'</b></div><div class="statline"><span>Server-Ressourcen</span><b>'+fmt(serverPlanet.metal)+' M · '+fmt(serverPlanet.crystal)+' K · '+fmt(serverPlanet.deuterium)+' D</b></div></div>':'';$("main").innerHTML=head("PLANETARY OVERVIEW","Aurelia Prime","Heimatkolonie · Galaxie 1 / System 001 / Planet 01")+serverCard+`
<div class="planet-hero"><div class="hero-stats"><span>◉ HABITABILITÄT&nbsp; 92%</span><span>⌖ SICHERHEIT&nbsp; STABIL</span></div><div class="hero-copy"><div class="eyebrow">HEIMATPLANET · TERRANISCH</div><h2>AURELIA PRIME</h2><p>Dein Imperium beginnt hier. Baue, erforsche und expandiere.</p></div></div>
<div class="grid">
<div class="card span-8"><h3>◈ PRODUKTIONSSTATUS</h3><div class="quick-grid"><div class="quick"><b>${fmt(r.metal)}</b><small>METALL / STUNDE</small></div><div class="quick"><b>${fmt(r.crystal)}</b><small>KRISTALL / STUNDE</small></div><div class="quick"><b>${fmt(r.deut)}</b><small>DEUTERIUM / STUNDE</small></div></div><div class="statline"><span>Energieauslastung</span><b>${fmt(r.power)} / ${fmt(r.need)}</b></div><div class="progress"><span style="width:${r.need?Math.min(100,r.power/r.need*100):100}%"></span></div>${r.ratio<1?'<p class="notice">Energiedefizit: Deine Minen produzieren derzeit gedrosselt. Baue ein Solarkraftwerk.</p>':''}</div>
<div class="card span-4"><h3>⌖ KOLONIESTATUS</h3><div class="statline"><span>Gebäude-Level gesamt</span><b>${Object.values(state.buildings).reduce((a,b)=>a+b,0)}</b></div><div class="statline"><span>Schiffe in Hangar</span><b>${Object.values(state.ships).reduce((a,b)=>a+b,0)}</b></div><div class="statline"><span>Forschungen</span><b>${Object.values(state.research).reduce((a,b)=>a+b,0)}</b></div><div class="statline"><span>Aktive Missionen</span><b>${state.missions.length}</b></div></div>
<div class="card span-6"><h3>▦ INFRASTRUKTUR</h3><div class="item-list">${BUILDINGS.slice(0,4).map(b=>`<div class="statline"><span>${b[2]} ${b[1]}</span><b>Stufe ${level(b[0])}</b></div>`).join("")}</div>${btn("Gebäude verwalten →","tab:buildings",false,"muted-action")}</div>
<div class="card span-6"><h3>✧ FLOTTENKOMMANDO</h3><div class="statline"><span>Gesamtbestand</span><b>${Object.values(state.ships).reduce((a,b)=>a+b,0)} Schiffe</b></div><div class="statline"><span>Forschungslabor</span><b>Stufe ${level("lab")}</b></div><p class="sub">Errichte eine Werft, um deine ersten Raumschiffe zu bauen.</p>${btn("Zur Werft →","tab:shipyard",false,"muted-action")}</div></div><div class="footer-note">PROJECT GALAXY · BUILD 0.1.0 · Fortschritt wird lokal in diesem Browser gespeichert.</div>`}
function renderBuildings(){
 $("main").innerHTML=head("INFRASTRUCTURE","Gebäude","Sieh Produktion, Kapazität und den direkten Effekt deiner nächsten Ausbaustufe.","BAUVERWALTUNG")+
 '<div class="notice">Die Produktionswerte zeigen deine aktuelle Kolonie und den Vergleich, wenn du genau dieses Gebäude um eine Stufe erhöhst. Energieüberschüsse oder -defizite wirken sich direkt auf die Minenproduktion aus.</div>'+
 '<div class="section-title">PLANETARE INFRASTRUKTUR · PRODUKTION & NÄCHSTE STUFE</div><div class="item-list">'+BUILDINGS.map(b=>{
  const c=buildingCost(b[0]),full=(state.queues?.building||[]).length>=5;
  return '<div class="item building-item"><div class="item-icon">'+b[2]+'</div><div class="item-info"><b>'+b[1]+' <span style="color:var(--cyan)">Stufe '+level(b[0])+'</span></b><small>'+b[3]+'</small>'+buildingMetrics(b[0])+'</div><div class="item-meta"><b>'+costText(c)+'</b>'+btn("In Warteschlange","build:"+b[0],full||!canPay(c))+'</div></div>';
 }).join("")+'</div>';
}
function techRequirementText(r){const req=r[6]||{},parts=[];if(req.lab)parts.push("Forschungslabor Stufe "+req.lab);for(const [id,lvl] of Object.entries(req.tech||{})){const dep=RESEARCH.find(x=>x[0]===id);parts.push((dep?dep[1]:id)+" Stufe "+lvl);}return parts.join(" · ")||"Keine weiteren Voraussetzungen";}
function techUnlocked(r){const req=r[6]||{};return level("lab")>=(req.lab||1)&&Object.entries(req.tech||{}).every(([id,lvl])=>(state.research[id]||0)>=lvl);}
function renderResearch(){
 const branches=["Energie","Waffen","Antrieb","Verteidigung","Computer","Industrie","Expansion"];
 const completed=RESEARCH.filter(r=>(state.research[r[0]]||0)>0).length;
 const active=state.queues?.research?.[0];
 const cards=branches.map(branch=>'<section class="tech-branch"><div class="tech-branch-head"><span>'+branch+'</span><small>'+RESEARCH.filter(r=>r[7]===branch).length+' Technologien</small></div><div class="tech-branch-nodes">'+RESEARCH.filter(r=>r[7]===branch).map(r=>{
  const lvl=state.research[r[0]]||0,c=researchCost(r),unlocked=techUnlocked(r),isActive=active?.id===r[0],maxed=lvl>=10,affordable=canPay(c)&&Object.values(c).some(v=>v>0);
  const status=maxed?"MAXIMAL":isActive?"IN FORSCHUNG":unlocked?"FREIGESCHALTET":"GESPERRT";
  return '<article class="tech-node '+(maxed?"tech-maxed":isActive?"tech-active":unlocked?"tech-unlocked":"tech-locked")+'"><div class="tech-node-top"><span class="tech-symbol">⌘</span><span class="tech-status">'+status+'</span></div><h3>'+r[1]+'</h3><p>'+r[2]+'</p><div class="tech-level">AKTUELL <b>'+lvl+'</b> · NÄCHSTE STUFE <b>'+(lvl+1)+'</b> / 10</div><div class="tech-req"><small>VORAUSSETZUNGEN</small>'+techRequirementText(r)+'</div><div class="tech-cost"><small>KOSTEN DER NÄCHSTEN STUFE</small>'+(Object.values(c).some(v=>v>0)?costText(c):"Spezialanforderung")+'</div>'+btn(maxed?"Maximalstufe":isActive?"Läuft …":unlocked?"Erforschen":"Voraussetzungen fehlen","research:"+r[0],maxed||isActive||!unlocked||!affordable||!!active)+'</article>';
 }).join("")+'</div></section>').join("");
 $("main").innerHTML=head("TECHNOLOGY NETWORK","Technologiebaum","Entwickle dein Imperium entlang sieben miteinander verknüpfter Forschungszweige.","GALAKTISCHES FORSCHUNGSNETZWERK")+
 '<div class="tech-summary"><div><small>TECHNOLOGIEN ENTDECKT</small><b>'+completed+' / '+RESEARCH.length+'</b></div><div><small>FORSCHUNGSLABOR</small><b>STUFE '+level("lab")+'</b></div><div><small>AKTIVE FORSCHUNG</small><b>'+(active?escapeHtml(active.label):"Keine")+'</b></div></div>'+
 '<div class="notice">Jede Technologie besitzt Voraussetzungen und bis zu 10 Forschungsstufen. Gesperrte Knoten zeigen dir, welche Forschung oder Laborstufe noch fehlt. Der Forschungsauftrag wird in deiner bestehenden Warteschlange abgewickelt.</div>'+
 '<div class="tech-tree">'+cards+'</div>';
}
function renderShipyard(){
 const shipCards=SHIPS.map(s=>{const c=shipCost(s),st=shipStats(s),time=shipBuildSeconds(s);return '<article class="unit-card"><div class="unit-head"><span class="unit-icon">'+s[2]+'</span><div><h3>'+s[1]+'</h3><p>'+s[3]+'</p></div><b class="unit-count">'+(state.ships[s[0]]||0)+' im Hangar</b></div><div class="unit-stats"><span>Angriff <b>'+st.attack+'</b></span><span>Schild <b>'+st.shield+'</b></span><span>Hülle <b>'+st.hull+'</b></span><span>Geschwindigkeit <b>'+st.speed+'</b></span><span>Fracht <b>'+fmt(st.cargo)+'</b></span><span>Bauzeit <b>'+queueTime(time*1000)+'</b></span></div><div class="unit-footer"><span>'+costText(c)+'</span>'+btn("Schiff bauen","ship:"+s[0],level("shipyard")<1||!canPay(c)||!!state.queues.shipyard.length)+'</div></article>'}).join("");
 const defenseCards=DEFENSES.map(d=>{const c=defenseCost(d),time=defenseBuildSeconds(d);return '<article class="unit-card defense-unit"><div class="unit-head"><span class="unit-icon">'+d[2]+'</span><div><h3>'+d[1]+'</h3><p>'+d[3]+'</p></div><b class="unit-count">'+((state.defenses||{})[d[0]]||0)+' stationiert</b></div><div class="unit-stats"><span>Angriff <b>'+d[7]+'</b></span><span>Struktur <b>'+fmt(d[8])+'</b></span><span>Typ <b>Planetar</b></span><span>Bauzeit <b>'+queueTime(time*1000)+'</b></span></div><div class="unit-footer"><span>'+costText(c)+'</span>'+btn("Abwehr bauen","defenseunit:"+d[0],level("shipyard")<1||!canPay(c)||!!state.queues.shipyard.length)+'</div></article>'}).join("");
 $("main").innerHTML=head("FLEET PRODUCTION","Werft & Verteidigung","Vergleiche Kampfkraft, Schutz, Geschwindigkeit, Fracht und Bauzeiten.","PRODUKTIONSZENTRUM")+
 '<div class="notice">Die Werte sind die aktuellen Basiswerte deiner Einheiten. Waffen-, Schild- und Panzerungsforschung verbessern die Kampfeigenschaften. Schiffsbau und Abwehranlagen nutzen dieselbe Werft-Warteschlange.</div>'+
 '<div class="section-title">RAUMSCHIFFKLASSEN</div><div class="unit-grid">'+shipCards+'</div>'+
 '<div class="section-title">PLANETARE VERTEIDIGUNG</div><div class="notice">Abwehranlagen bleiben auf dem Planeten stationiert und werden nicht als Flotte verschickt. Kampfsimulation und Reparatur nach Gefechten werden später ergänzt.</div><div class="unit-grid">'+defenseCards+'</div>';
}

const BATTLE_TARGETS = [
 ["scout","Aufklärer-Patrouille","Leicht",[{id:"fighter",count:3}],[{id:"rocketTurret",count:2}]],
 ["raider","Piraten-Raidbasis","Mittel",[{id:"fighter",count:6},{id:"cruiser",count:1}],[{id:"rocketTurret",count:5},{id:"lightLaser",count:2}]],
 ["fortress","Korsaren-Festung","Schwer",[{id:"fighter",count:10},{id:"cruiser",count:3},{id:"bomber",count:1}],[{id:"rocketTurret",count:8},{id:"heavyLaser",count:4},{id:"gaussCannon",count:1}]]
];
function renderBattle(){
 const available=SHIPS.filter(s=>(state.ships[s[0]]||0)>0);
 const fleet=SHIPS.map(s=>'<label class="battle-pick"><span>'+s[2]+' '+s[1]+' <small>('+ (state.ships[s[0]]||0)+' verfügbar)</small></span><input type="number" min="0" max="'+(state.ships[s[0]]||0)+'" value="'+((state.ships[s[0]]||0)>0?Math.min(1,state.ships[s[0]]):0)+'" data-battle-ship="'+s[0]+'"></label>').join("");
 const reports=(state.battleReports||[]).slice(-5).reverse();
 $("main").innerHTML=head("COMBAT SIMULATION","Kampfsimulator","Teste deine Flottenaufstellung gegen simulierte NPC-Gegner. Keine Einheiten werden verbraucht.","TAKTIKZENTRALE")+
 '<div class="notice">⚠ SIMULATION: Dies ist ein lokaler Testkampf gegen vordefinierte Gegner. Deine Schiffe und Verteidigungen werden nicht verbraucht. Das ist noch kein echter PvP-Angriff.</div>'+
 '<div class="grid"><div class="card span-6"><h3>ANGRIFFSFLOTTE</h3><div class="battle-picks">'+fleet+'</div><p class="muted">Waffen-, Schild- und Panzerungsforschung fließen in die Werte ein.</p></div>'+
 '<div class="card span-6"><h3>VERTEIDIGER WÄHLEN</h3><select id="battleTarget" class="battle-select">'+BATTLE_TARGETS.map(t=>'<option value="'+t[0]+'">'+t[1]+' · '+t[2]+'</option>').join("")+'</select><div class="battle-target-info" id="battleTargetInfo">NPC-Verteidigung wird beim Start geladen.</div>'+btn("⚔ Kampf simulieren","battle:simulate",false)+'</div></div>'+
 '<div id="battleResult"></div><div class="section-title">LETZTE KAMPFBERICHTE</div><div class="card">'+(reports.length?reports.map(r=>'<div class="statline"><span>'+escapeHtml(r.target)+' · '+escapeHtml(r.result)+' · '+new Date(r.at).toLocaleString("de-DE")+'</span><b>'+fmt(r.rounds)+' Runden</b></div>').join(""):'<div class="empty">Noch keine Simulationen durchgeführt.</div>')+'</div>';
}
function runBattleSimulation(){
 const target=BATTLE_TARGETS.find(t=>t[0]===$("battleTarget")?.value)||BATTLE_TARGETS[0];
 const attacker=SHIPS.map(s=>({id:s[0],name:s[1],count:Math.max(0,Math.min(state.ships[s[0]]||0,Math.floor(Number($("main").querySelector('[data-battle-ship="'+s[0]+'"]')?.value)||0))),attack:Math.round(shipStats(s).attack*(1+(state.research.weaponsTech||0)*0.1)),shield:shipStats(s).shield,hull:shipStats(s).hull})).filter(x=>x.count>0);
 if(!attacker.length)return toast("Wähle mindestens ein verfügbares Schiff.");
 const defenderShips=target[3].map(x=>{const s=SHIPS.find(y=>y[0]===x.id);const st=shipStats(s);return {id:s[0],name:s[1],count:x.count,attack:st.attack,shield:st.shield,hull:st.hull};});
 const defenderDefs=target[4].map(x=>{const d=DEFENSES.find(y=>y[0]===x.id);return {id:d[0],name:d[1],count:x.count,attack:d[7],shield:0,hull:d[8]};});
 const side=(units)=>units.map(u=>({...u,shields:u.shield*u.count,hp:u.hull*u.count,initial:u.count}));
 const atk=side(attacker),def=side([...defenderShips,...defenderDefs]);
 const power=arr=>arr.reduce((v,u)=>v+u.count*u.attack,0);
 const alive=arr=>arr.filter(u=>u.count>0);
 function hit(units,damage){let pool=damage;for(const u of alive(units)){if(pool<=0)break;const sh=Math.min(u.shields,pool);u.shields-=sh;pool-=sh;const hp=Math.min(u.hp,pool);u.hp-=hp;pool-=hp;}for(const u of units){if(!u.count)continue;const unitHp=Math.max(1,u.hull);const lost=Math.min(u.count,Math.floor((u.count*unitHp-u.hp)/unitHp));if(lost>0){u.count-=lost;u.hp=Math.max(0,u.hp-lost*unitHp);u.shields=Math.min(u.shields,u.count*u.shield);}}}
 let rounds=0;while(rounds<6&&alive(atk).length&&alive(def).length){rounds++;const ad=power(atk)*1.0,dd=power(def)*1.0;hit(def,ad);hit(atk,dd);}
 const survivors=arr=>arr.reduce((n,u)=>n+u.count,0),losses=arr=>arr.reduce((n,u)=>n+u.initial-u.count,0);
 const win=survivors(atk)>0&&survivors(def)===0?"Sieg":survivors(atk)===0&&survivors(def)>0?"Niederlage":"Unentschieden";
 const lostAtk=losses(atk),lostDef=losses(def);
 const debrisMetal=Math.floor((lostAtk+lostDef)*95),debrisCrystal=Math.floor((lostAtk+lostDef)*45);
 const loot=win==="Sieg"?{metal:Math.floor(target[3].reduce((n,u)=>n+u.count,0)*90),crystal:Math.floor(target[4].reduce((n,u)=>n+u.count,0)*55)}:{metal:0,crystal:0};
 const report={at:Date.now(),target:target[1],result:win,rounds,attackerLosses:lostAtk,defenderLosses:lostDef,debrisMetal,debrisCrystal,loot};
 state.battleReports=state.battleReports||[];state.battleReports.push(report);state.battleReports=state.battleReports.slice(-30);
 state.battleLog.push("Simulation: "+win+" gegen "+target[1]+".");saveSilent();
 const breakdown=arr=>arr.map(u=>'<div class="statline"><span>'+escapeHtml(u.name)+'</span><b>'+u.count+' / '+u.initial+'</b></div>').join("");
 $("battleResult").innerHTML='<div class="section-title">KAMPFBERICHT · '+win.toUpperCase()+'</div><div class="grid"><div class="card span-6"><h3>ANGREIFER · VERLUSTE '+lostAtk+'</h3>'+breakdown(atk)+'</div><div class="card span-6"><h3>VERTEIDIGER · VERLUSTE '+lostDef+'</h3>'+breakdown(def)+'</div><div class="card span-12"><h3>GEFECHTSAUSWERTUNG</h3><div class="statline"><span>Kampfrunden</span><b>'+rounds+'</b></div><div class="statline"><span>Simuliertes Trümmerfeld</span><b>'+fmt(debrisMetal)+' Metall · '+fmt(debrisCrystal)+' Kristall</b></div><div class="statline"><span>Simulierte Beute</span><b>'+fmt(loot.metal)+' Metall · '+fmt(loot.crystal)+' Kristall</b></div><p class="muted">Verluste, Trümmer und Beute sind reine Testwerte. Es wurden keine Ressourcen oder Einheiten verändert.</p></div></div>';
}

function renderFleet(){$("main").innerHTML=head("FLEET COMMAND","Flotte","Verfügbare Schiffe und laufende Einsätze.","HANGAR")+`<div class="grid"><div class="card span-12"><h3>VERFÜGBARE SCHIFFE</h3><div class="item-list">${SHIPS.map(s=>`<div class="item"><div class="item-icon">${s[2]}</div><div class="item-info"><b>${s[1]}</b><small>${s[3]} · Geschwindigkeit ${s[7]||"—"}</small></div><div class="item-meta"><b>${state.ships[s[0]]||0} verfügbar</b></div></div>`).join("")}</div></div><div class="card span-12"><h3>AKTIVE MISSIONEN</h3><div id="missionPanel">${missionListHtml()}</div></div><div class="card span-12"><h3>LETZTE FLOTTENBERICHTE</h3><div id="missionReports">${missionReportsHtml()}</div></div></div>`}
const NPCS=[["npc1","Freie Händler","Friedlich","merchant"],["npc2","Verlassene Förderstation","Rohstoffziel","neutral"],["npc3","Piratenaußenposten","Feindlich","hostile"],["npc4","Korsarenflotte","Feindlich","hostile"],["npc5","Forschungs-Satellit","Friedlich","merchant"],["npc6","Plündererbasis","Feindlich","hostile"],["npc7","Alte Bergbaukolonie","Rohstoffziel","neutral"],["npc8","Söldnerstützpunkt","Feindlich","hostile"],["npc9","Versorgungskonvoi","Friedlich","merchant"],["npc10","Dunkle Signalquelle","Unbekannt","hostile"]];

function missionDuration(npc,ship){const idx=NPCS.findIndex(n=>n[0]===npc[0]);const base=24+idx*7;const speed=Math.max(35,ship[7]||35);return Math.max(20,Math.round(base*100/ speed));}
function sendMission(npcId){const npc=NPCS.find(n=>n[0]===npcId);if(!npc)return;const shipId=npc[3]==="hostile"?"fighter":npc[3]==="merchant"?"transport":"recycler";const ship=SHIPS.find(s=>s[0]===shipId);if((state.ships[shipId]||0)<1)return toast("Nicht genügend verfügbare Schiffe: "+ship[1]);state.ships[shipId]--;const duration=missionDuration(npc,ship)*1000;const now=Date.now();state.missions.push({id:"m"+now+Math.random().toString(36).slice(2,7),targetId:npcId,target:npc[1],type:npc[3],shipId,shipName:ship[1],phase:"outbound",sentAt:now,arrivalAt:now+duration,returnAt:null,shipLost:false,loot:{metal:0,crystal:0,deut:0}});state.battleLog.push("Flotte gestartet: "+ship[1]+" nach "+npc[1]+". Ankunft in "+queueTime(duration)+".");saveSilent();toast("Flotte gestartet · Ankunft in "+queueTime(duration));render();}
function processMissions(now=Date.now()){let changed=false;for(const m of [...(state.missions||[])]){if(m.phase==="outbound"&&m.arrivalAt<=now){m.phase="returning";const npc=NPCS.find(n=>n[0]===m.targetId);let event="";if(m.type==="hostile"){const win=Math.random()>.35;if(win){m.loot={metal:250,crystal:120,deut:0};state.metal+=250;state.crystal+=120;m.result="Sieg";event="KAMPFSIEG";state.battleLog.push("Kampfbericht – Sieg bei "+m.target+": Beute "+fmt(250)+" Metall, "+fmt(120)+" Kristall.");}else{m.shipLost=true;m.result="Niederlage";event="FLOTTE ZERSTÖRT";state.battleLog.push("Kampfbericht – Niederlage bei "+m.target+": "+m.shipName+" zerstört. Keine Beute.");}}else if(m.type==="merchant"){m.loot={metal:180,crystal:90,deut:0};state.metal+=180;state.crystal+=90;m.result="Handel";event="HANDEL ABGESCHLOSSEN";state.battleLog.push("Handelsbericht – "+m.target+": erhalten 180 Metall, 90 Kristall.");}else{m.loot={metal:220,crystal:130,deut:0};state.metal+=220;state.crystal+=130;m.result="Erfolg";event="EXPEDITION ERFOLGREICH";state.battleLog.push("Expeditionsbericht – "+m.target+": gefunden 220 Metall, 130 Kristall.");}const ship=SHIPS.find(s=>s[0]===m.shipId);const travel=missionDuration(npc||NPCS[0],ship)*1000;m.returnAt=now+travel;m.arrivedAt=now;m.lastEvent=event;toast(event+" · "+m.target+" · Rückflug "+queueTime(travel));changed=true;}else if(m.phase==="returning"&&m.returnAt<=now){if(!m.shipLost)state.ships[m.shipId]=(state.ships[m.shipId]||0)+1;const msg=m.shipLost?"Einsatz beendet: "+m.target+" – Flotte zerstört.":"Flotte zurückgekehrt: "+m.target+" – "+m.shipName+" wieder im Hangar.";state.battleLog.push(msg);toast(msg);state.missions=state.missions.filter(x=>x.id!==m.id);changed=true;}}if(changed)saveSilent();}
function missionReportsHtml(){const entries=(state.battleLog||[]).filter(x=>/Kampfbericht|Handelsbericht|Expeditionsbericht|Flotte zurückgekehrt|Einsatz beendet|Flotte gestartet/.test(x)).slice(-10).reverse();return entries.length?entries.map(x=>'<div class="statline"><span>'+escapeHtml(x)+'</span><b>✓</b></div>').join(""):'<div class="empty">Noch keine Flottenberichte vorhanden.</div>';}
function updateMissionPanels(){for(const id of ["missionPanel","galaxyMissionPanel"]){const el=$(id);if(el)el.innerHTML=missionListHtml();}for(const id of ["missionReports","galaxyMissionReports"]){const el=$(id);if(el)el.innerHTML=missionReportsHtml();}}

function missionListHtml(){
  const missions=Array.isArray(state.missions)?state.missions:[];
  if(!missions.length) return `<div class="empty">Keine aktiven Flottenmissionen.</div>`;
  return `<div class="mission-list">${missions.map(m=>{
    const outbound=m.phase==="outbound";
    const end=outbound?m.arrivalAt:m.returnAt;
    const left=Math.max(0,(Number(end)||Date.now())-Date.now());
    const total=Math.max(1,outbound
      ? (Number(m.arrivalAt)||Date.now())-(Number(m.sentAt)||Date.now())
      : (Number(m.returnAt)||Date.now())-(Number(m.arrivedAt)||Number(m.sentAt)||Date.now()));
    const pct=Math.max(0,Math.min(100,100-left/total*100));
    const symbol=m.type==="hostile"?"⚔":m.type==="merchant"?"⇄":"⌖";
    const direction=outbound?"Hinflug":"Rückflug";
    return `<div class="mission-row">
      <div class="mission-symbol">${symbol}</div>
      <div class="mission-details">
        <b>${escapeHtml(m.target||"Unbekanntes Ziel")}</b>
        <small>${escapeHtml(m.shipName||"Flotte")} · ${outbound?"Hinflug – Zielanflug":"Rückflug – Heimkehr"}${m.result?" · "+escapeHtml(m.result):""}</small>
        <div class="mission-progress"><i style="width:${pct}%"></i></div>
      </div>
      <strong>${queueTime(left)}</strong>${!outbound&&m.loot?`<small>Beute: ${fmt(m.loot.metal||0)} Metall · ${fmt(m.loot.crystal||0)} Kristall</small>`:""}
    </div>`;
  }).join("")}</div>`;
}
function renderGalaxy(){$("main").innerHTML=head("DEEP SPACE NETWORK","Galaxie 1","Finde andere Kommandanten und erkunde dein Sternensystem.","SEKTOR 001")+'<div class="notice">Spieler-Verzeichnis: Hier erscheinen registrierte Kommandanten und ihre öffentlichen Planetkoordinaten. Private Rohstoffe, E-Mail-Adressen und Flottenbestände werden nicht angezeigt. NPC-Missionen bleiben davon getrennt.</div><div class="section-title">SPIELER IN DER GALAXIE</div><div class="card"><div class="directory-toolbar"><span class="directory-note">Öffentliche Kommandantenliste</span><button class="action muted-action" data-action="players:refresh">Aktualisieren</button></div><div id="playerDirectory"><div class="empty">Spielerliste wird geladen …</div></div></div><div class="section-title">SYSTEM 001 · NPC-KONTAKTÜBERSICHT</div><div class="galaxy-grid">'+NPCS.map((n,i)=>{const shipId=n[3]==="hostile"?"fighter":n[3]==="merchant"?"transport":"recycler",ship=SHIPS.find(s=>s[0]===shipId),available=state.ships[shipId]||0;return '<div class="system '+(n[3]==="hostile"?"hostile":"")+'"><div class="planet-dot"></div><b>'+n[1]+'</b><small>'+n[2]+' · 1:001:'+String(i+2).padStart(2,"0")+'</small><div class="mission-ship">'+ship[1]+': '+available+'</div><div style="margin-top:10px">'+btn("Flotte senden","mission:"+n[0],available<1,"muted-action")+'</div></div>'}).join("")+'</div><div class="section-title">AKTIVE MISSIONEN</div><div class="card"><div id="galaxyMissionPanel">'+missionListHtml()+'</div></div><div class="section-title">LETZTE FLOTTENBERICHTE</div><div class="card"><div id="galaxyMissionReports">'+missionReportsHtml()+'</div></div><div class="section-title">LETZTE BERICHTE</div><div class="card">'+(state.battleLog.length?state.battleLog.slice(-8).reverse().map(x=>'<div class="statline"><span>'+escapeHtml(x)+'</span><b>✓</b></div>').join(""):'<div class="empty">Noch keine Missionsberichte vorhanden.</div>')+'</div>';loadPlayerDirectory();}
async function loadPlayerDirectory(){const box=$("playerDirectory");if(!box)return;box.innerHTML='<div class="empty">Spielerliste wird geladen …</div>';try{if(!window.PG_AUTH?.loadGalaxyDirectory)throw new Error("Bitte melde dich mit einem Spielerkonto an.");const players=await window.PG_AUTH.loadGalaxyDirectory();if(!Array.isArray(players)||!players.length){box.innerHTML='<div class="empty">Noch keine weiteren Kommandanten registriert.</div>';return;}box.innerHTML='<div class="player-directory">'+players.map(p=>'<div class="player-row '+(p.is_you?"player-self":"")+'"><div class="player-avatar">'+(p.is_you?"★":"✦")+'</div><div class="player-info"><b>'+escapeHtml(p.commander_name||"Kommandant")+(p.is_you?' <span class="you-label">DU</span>':"")+'</b><small>'+escapeHtml(p.planet_name||"Unbenannter Planet")+'</small></div><div class="player-coords">'+Number(p.galaxy_no)+':'+String(p.system_no).padStart(3,"0")+':'+String(p.position_no).padStart(2,"0")+'</div></div>').join("")+'</div><div class="directory-footnote">'+players.length+' Kommandant'+(players.length===1?"":"en")+' im Verzeichnis</div>';}catch(e){box.innerHTML='<div class="notice directory-error">'+escapeHtml(e.message||"Spielerliste konnte nicht geladen werden.")+'</div>';pgTranslateDom(box);}}


const PG_TRANSLATIONS={"en":{"Planetenübersicht":"Planet overview","Gebäude":"Buildings","Forschung":"Research","Raumschiffwerft":"Shipyard","Flotte":"Fleet","Galaxie":"Galaxy","Kampfsimulator":"Battle simulator","Kommandantenrang":"Commander ranking","Einstellungen":"Settings","Kommandant":"Commander","Heimatkolonie":"Home colony","Kommandozentrale":"Command center","Spiel zurücksetzen":"Reset game","Spielstand speichern":"Save game","Spielstand gespeichert.":"Game saved.","Nicht genügend Ressourcen.":"Not enough resources.","Warteschlange ist belegt.":"Queue is occupied.","Maximalstufe erreicht.":"Maximum level reached.","Metallmine":"Metal mine","Kristallmine":"Crystal mine","Deuteriumraffinerie":"Deuterium refinery","Solarkraftwerk":"Solar plant","Fusionsreaktor":"Fusion reactor","Roboterfabrik":"Robotics factory","Forschungslabor":"Research lab","Metalllager":"Metal storage","Kristallspeicher":"Crystal storage","Treibstofftank":"Fuel tank","Verteidigungszentrum":"Defense center","Leichter Jäger":"Light fighter","Abfangjäger":"Interceptor","Bomber":"Bomber","Kreuzer":"Cruiser","Schlachtschiff":"Battleship","Transporter":"Transporter","Recycler":"Recycler","Kolonieschiff":"Colony ship","Raketenwerfer":"Rocket launcher","Leichtes Lasergeschütz":"Light laser cannon","Schweres Lasergeschütz":"Heavy laser cannon","Gaußkanone":"Gauss cannon","Ionengeschütz":"Ion cannon","Plasmageschütz":"Plasma turret","Kleine Schildkuppel":"Small shield dome","Große Schildkuppel":"Large shield dome","Energie":"Energy","Waffen":"Weapons","Antrieb":"Propulsion","Verteidigung":"Defense","Computer":"Computer","Industrie":"Industry","Expansion":"Expansion","Aktuell":"Current","Nächste Stufe":"Next level","Produktion":"Production","Kapazität":"Capacity","Angriff":"Attack","Schild":"Shield","Hülle":"Hull","Geschwindigkeit":"Speed","Fracht":"Cargo","Bauzeit":"Build time","Schiff bauen":"Build ship","Abwehr bauen":"Build defense","im Hangar":"in hangar","stationiert":"deployed","verfügbar":"available","Aktive Missionen":"Active missions","Letzte Flottenberichte":"Latest fleet reports","Noch keine Flottenberichte vorhanden.":"No fleet reports yet.","Spielerliste wird geladen …":"Loading player directory…","Aktualisieren":"Refresh","Flotte senden":"Send fleet","Friedlich":"Peaceful","Feindlich":"Hostile","Rohstoffziel":"Resource target","Unbekannt":"Unknown","Öffentliche Kommandantenliste":"Public commander directory","Spieler in der Galaxie":"Players in the galaxy","Aktive Forschung":"Active research","Keine":"None","Höchster Rang erreicht":"Highest rank reached","Punkte bis":"points until","Kampfbericht":"Battle report","Noch keine Missionsberichte vorhanden.":"No mission reports yet.","Als Gast spielen":"Play as guest","Anmelden":"Sign in","Konto erstellen":"Create account","Gastmodus":"Guest mode","Konto":"Account","Speichern":"Save","Abmelden":"Sign out","Metall":"Metal","Kristall":"Crystal","Deuterium":"Deuterium","Planet":"Planet","Koordinaten":"Coordinates","Server-Ressourcen":"Server resources","Gesamtbestand":"Total inventory","Rangpunkte":"Rank points","Dein Fortschritt gemessen an investierten Ressourcen.":"Your progress measured by invested resources.","Bauverwaltung":"Construction management","Produktionszentrum":"Production center","Angriffsflotte":"Attacking fleet","Verteidiger":"Defender","Angreifer":"Attacker","Kampfrunden":"Combat rounds","Simulierte Beute":"Simulated loot","Simuliertes Trümmerfeld":"Simulated debris field","Keine Einheiten werden verbraucht.":"No units are consumed.","Wirklich den gesamten Spielstand löschen?":"Really delete the entire game save?","Neues Imperium gestartet.":"New empire started."},"fr":{"Planetenübersicht":"Vue de la planète","Gebäude":"Bâtiments","Forschung":"Recherche","Raumschiffwerft":"Chantier spatial","Flotte":"Flotte","Galaxie":"Galaxie","Kampfsimulator":"Simulateur de combat","Kommandantenrang":"Classement des commandants","Einstellungen":"Paramètres","Kommandant":"Commandant","Heimatkolonie":"Colonie principale","Kommandozentrale":"Centre de commandement","Spiel zurücksetzen":"Réinitialiser le jeu","Spielstand speichern":"Sauvegarder la partie","Spielstand gespeichert.":"Partie sauvegardée.","Nicht genügend Ressourcen.":"Ressources insuffisantes.","Metallmine":"Mine de métal","Kristallmine":"Mine de cristal","Deuteriumraffinerie":"Raffinerie de deutérium","Solarkraftwerk":"Centrale solaire","Fusionsreaktor":"Réacteur à fusion","Roboterfabrik":"Usine de robots","Forschungslabor":"Laboratoire de recherche","Metalllager":"Stockage de métal","Kristallspeicher":"Stockage de cristal","Treibstofftank":"Réservoir de carburant","Verteidigungszentrum":"Centre de défense","Leichter Jäger":"Chasseur léger","Abfangjäger":"Intercepteur","Bomber":"Bombardier","Kreuzer":"Croiseur","Schlachtschiff":"Vaisseau de combat","Transporter":"Transporteur","Kolonieschiff":"Vaisseau de colonisation","Raketenwerfer":"Lance-roquettes","Leichtes Lasergeschütz":"Canon laser léger","Schweres Lasergeschütz":"Canon laser lourd","Gaußkanone":"Canon Gauss","Ionengeschütz":"Canon à ions","Plasmageschütz":"Tourelle à plasma","Kleine Schildkuppel":"Petit bouclier","Große Schildkuppel":"Grand bouclier","Energie":"Énergie","Waffen":"Armes","Antrieb":"Propulsion","Verteidigung":"Défense","Computer":"Informatique","Industrie":"Industrie","Expansion":"Expansion","Aktuell":"Actuel","Nächste Stufe":"Niveau suivant","Produktion":"Production","Kapazität":"Capacité","Angriff":"Attaque","Schild":"Bouclier","Hülle":"Coque","Geschwindigkeit":"Vitesse","Fracht":"Cargaison","Bauzeit":"Temps de construction","Schiff bauen":"Construire un vaisseau","Abwehr bauen":"Construire une défense","Aktive Missionen":"Missions actives","Letzte Flottenberichte":"Derniers rapports de flotte","Noch keine Flottenberichte vorhanden.":"Aucun rapport de flotte.","Spielerliste wird geladen …":"Chargement de la liste des joueurs…","Aktualisieren":"Actualiser","Flotte senden":"Envoyer la flotte","Friedlich":"Pacifique","Feindlich":"Hostile","Rohstoffziel":"Cible de ressources","Unbekannt":"Inconnu","Öffentliche Kommandantenliste":"Liste publique des commandants","Spieler in der Galaxie":"Joueurs dans la galaxie","Aktive Forschung":"Recherche active","Keine":"Aucune","Als Gast spielen":"Jouer comme invité","Anmelden":"Connexion","Konto erstellen":"Créer un compte","Gastmodus":"Mode invité","Konto":"Compte","Speichern":"Enregistrer","Abmelden":"Déconnexion","Metall":"Métal","Kristall":"Cristal","Deuterium":"Deutérium","Planet":"Planète","Koordinaten":"Coordonnées","Server-Ressourcen":"Ressources du serveur","Gesamtbestand":"Stock total","Angreifer":"Attaquant","Verteidiger":"Défenseur","Kampfrunden":"Manches de combat","Simulierte Beute":"Butin simulé","Simuliertes Trümmerfeld":"Champ de débris simulé"},"es":{"Planetenübersicht":"Vista del planeta","Gebäude":"Edificios","Forschung":"Investigación","Raumschiffwerft":"Astillero","Flotte":"Flota","Galaxie":"Galaxia","Kampfsimulator":"Simulador de combate","Kommandantenrang":"Clasificación de comandantes","Einstellungen":"Ajustes","Kommandant":"Comandante","Heimatkolonie":"Colonia natal","Kommandozentrale":"Centro de mando","Spiel zurücksetzen":"Reiniciar juego","Spielstand speichern":"Guardar partida","Spielstand gespeichert.":"Partida guardada.","Nicht genügend Ressourcen.":"Recursos insuficientes.","Metallmine":"Mina de metal","Kristallmine":"Mina de cristal","Deuteriumraffinerie":"Refinería de deuterio","Solarkraftwerk":"Planta solar","Fusionsreaktor":"Reactor de fusión","Roboterfabrik":"Fábrica de robots","Forschungslabor":"Laboratorio de investigación","Metalllager":"Almacén de metal","Kristallspeicher":"Almacén de cristal","Treibstofftank":"Tanque de combustible","Verteidigungszentrum":"Centro de defensa","Leichter Jäger":"Caza ligero","Abfangjäger":"Interceptor","Bomber":"Bombardero","Kreuzer":"Crucero","Schlachtschiff":"Acorazado","Transporter":"Transporte","Kolonieschiff":"Nave colonizadora","Raketenwerfer":"Lanzamisiles","Leichtes Lasergeschütz":"Cañón láser ligero","Schweres Lasergeschütz":"Cañón láser pesado","Gaußkanone":"Cañón Gauss","Ionengeschütz":"Cañón iónico","Plasmageschütz":"Torreta de plasma","Kleine Schildkuppel":"Cúpula de escudo pequeña","Große Schildkuppel":"Cúpula de escudo grande","Energie":"Energía","Waffen":"Armas","Antrieb":"Propulsión","Verteidigung":"Defensa","Computer":"Informática","Industrie":"Industria","Expansion":"Expansión","Aktuell":"Actual","Nächste Stufe":"Siguiente nivel","Produktion":"Producción","Kapazität":"Capacidad","Angriff":"Ataque","Schild":"Escudo","Hülle":"Blindaje","Geschwindigkeit":"Velocidad","Fracht":"Carga","Bauzeit":"Tiempo de construcción","Schiff bauen":"Construir nave","Abwehr bauen":"Construir defensa","Aktive Missionen":"Misiones activas","Letzte Flottenberichte":"Últimos informes de flota","Noch keine Flottenberichte vorhanden.":"Aún no hay informes de flota.","Spielerliste wird geladen …":"Cargando lista de jugadores…","Aktualisieren":"Actualizar","Flotte senden":"Enviar flota","Friedlich":"Pacífico","Feindlich":"Hostil","Rohstoffziel":"Objetivo de recursos","Unbekannt":"Desconocido","Öffentliche Kommandantenliste":"Directorio público de comandantes","Spieler in der Galaxie":"Jugadores en la galaxia","Aktive Forschung":"Investigación activa","Keine":"Ninguna","Als Gast spielen":"Jugar como invitado","Anmelden":"Iniciar sesión","Konto erstellen":"Crear cuenta","Gastmodus":"Modo invitado","Konto":"Cuenta","Speichern":"Guardar","Abmelden":"Cerrar sesión","Metall":"Metal","Kristall":"Cristal","Deuterium":"Deuterio","Planet":"Planeta","Koordinaten":"Coordenadas","Server-Ressourcen":"Recursos del servidor","Gesamtbestand":"Inventario total","Angreifer":"Atacante","Verteidiger":"Defensor","Kampfrunden":"Rondas de combate","Simulierte Beute":"Botín simulado","Simuliertes Trümmerfeld":"Campo de escombros simulado"},"pl":{"Planetenübersicht":"Przegląd planety","Gebäude":"Budynki","Forschung":"Badania","Raumschiffwerft":"Stocznia","Flotte":"Flota","Galaxie":"Galaktyka","Kampfsimulator":"Symulator walki","Kommandantenrang":"Ranking dowódców","Einstellungen":"Ustawienia","Kommandant":"Dowódca","Heimatkolonie":"Kolonia macierzysta","Kommandozentrale":"Centrum dowodzenia","Spiel zurücksetzen":"Zresetuj grę","Spielstand speichern":"Zapisz grę","Spielstand gespeichert.":"Gra zapisana.","Nicht genügend Ressourcen.":"Za mało surowców.","Metallmine":"Kopalnia metalu","Kristallmine":"Kopalnia kryształu","Deuteriumraffinerie":"Rafineria deuteru","Solarkraftwerk":"Elektrownia słoneczna","Fusionsreaktor":"Reaktor fuzyjny","Roboterfabrik":"Fabryka robotów","Forschungslabor":"Laboratorium badawcze","Metalllager":"Magazyn metalu","Kristallspeicher":"Magazyn kryształu","Treibstofftank":"Zbiornik paliwa","Verteidigungszentrum":"Centrum obrony","Leichter Jäger":"Lekki myśliwiec","Abfangjäger":"Przechwytywacz","Bomber":"Bombowiec","Kreuzer":"Krążownik","Schlachtschiff":"Pancernik","Transporter":"Transportowiec","Kolonieschiff":"Statek kolonizacyjny","Raketenwerfer":"Wyrzutnia rakiet","Leichtes Lasergeschütz":"Lekka armata laserowa","Schweres Lasergeschütz":"Ciężka armata laserowa","Gaußkanone":"Działo Gaussa","Ionengeschütz":"Działo jonowe","Plasmageschütz":"Działo plazmowe","Kleine Schildkuppel":"Mała kopuła ochronna","Große Schildkuppel":"Duża kopuła ochronna","Energie":"Energia","Waffen":"Broń","Antrieb":"Napęd","Verteidigung":"Obrona","Computer":"Komputery","Industrie":"Przemysł","Expansion":"Ekspansja","Aktuell":"Obecnie","Nächste Stufe":"Następny poziom","Produktion":"Produkcja","Kapazität":"Pojemność","Angriff":"Atak","Schild":"Osłona","Hülle":"Kadłub","Geschwindigkeit":"Prędkość","Fracht":"Ładowność","Bauzeit":"Czas budowy","Schiff bauen":"Zbuduj statek","Abwehr bauen":"Zbuduj obronę","Aktive Missionen":"Aktywne misje","Letzte Flottenberichte":"Ostatnie raporty floty","Noch keine Flottenberichte vorhanden.":"Brak raportów floty.","Spielerliste wird geladen …":"Ładowanie listy graczy…","Aktualisieren":"Odśwież","Flotte senden":"Wyślij flotę","Friedlich":"Pokojowy","Feindlich":"Wrogi","Rohstoffziel":"Cel surowcowy","Unbekannt":"Nieznany","Öffentliche Kommandantenliste":"Publiczna lista dowódców","Spieler in der Galaxie":"Gracze w galaktyce","Aktive Forschung":"Aktywne badania","Keine":"Brak","Als Gast spielen":"Graj jako gość","Anmelden":"Zaloguj się","Konto erstellen":"Utwórz konto","Gastmodus":"Tryb gościa","Konto":"Konto","Speichern":"Zapisz","Abmelden":"Wyloguj","Metall":"Metal","Kristall":"Kryształ","Deuterium":"Deuter","Planet":"Planeta","Koordinaten":"Współrzędne","Server-Ressourcen":"Zasoby serwera","Gesamtbestand":"Łączny stan","Angreifer":"Atakujący","Verteidiger":"Obrońca","Kampfrunden":"Rundy walki","Simulierte Beute":"Symulowane łupy","Simuliertes Trümmerfeld":"Symulowane pole szczątków"}};
function pgTranslateText(value){const map=PG_TRANSLATIONS[pgPrefs.language];if(!map)return value;let out=value;for(const [de,translated] of Object.entries(map).sort((a,b)=>b[0].length-a[0].length)){out=out.replaceAll(de,translated);}return out;}
function pgTranslateDom(root=document.body){const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);for(const node of nodes){if(node.parentElement?.closest("script,style,code,textarea,input,select,.nav"))continue;if(node.__pgOriginal===undefined)node.__pgOriginal=node.nodeValue;node.nodeValue=pgPrefs.language==="de"?node.__pgOriginal:pgTranslateText(node.__pgOriginal);}}
function render(){renderResources();({overview:renderOverview,buildings:renderBuildings,research:renderResearch,shipyard:renderShipyard,fleet:renderFleet,galaxy:renderGalaxy,ranking:renderRanking,battle:renderBattle,settings:renderSettings}[currentTab]||renderOverview)();if(currentTab==="buildings")$("main").insertAdjacentHTML("afterbegin",queuePanel("building","BAUWARTESCHLANGE"));if(currentTab==="research")$("main").insertAdjacentHTML("afterbegin",queuePanel("research","FORSCHUNGSWARTESCHLANGE"));if(currentTab==="shipyard")$("main").insertAdjacentHTML("afterbegin",queuePanel("shipyard","WERFT-WARTESCHLANGE"));pgTranslateDom();}
function switchTab(tab){currentTab=tab;document.querySelectorAll(".nav").forEach(n=>n.classList.toggle("active",n.dataset.tab===tab));render()}
document.querySelectorAll(".nav").forEach(n=>n.addEventListener("click",()=>switchTab(n.dataset.tab)));
 pgApplyPrefs();
$("main").addEventListener("click",e=>{pgSettingsClick(e);const b=e.target.closest("[data-action]");if(!b)return;const a=b.dataset.action;if(a.startsWith("tab:"))return switchTab(a.split(":")[1]);if(a==="players:refresh"){loadPlayerDirectory();return;}if(a==="battle:simulate"){runBattleSimulation();return;}if(a.startsWith("build:")){const id=a.split(":")[1],c=buildingCost(id);if(state.queues.building.length>=5)return toast("Gebäudewarteschlange ist voll (max. 5).");if(!canPay(c))return toast("Nicht genügend Ressourcen.");pay(c);const duration=durationFor(c,30,1/Math.max(1,1+level("robot")*.08))*1000;enqueue("building",{id,label:BUILDINGS.find(x=>x[0]===id)[1],duration,finishAt:state.queues.building.length?null:Date.now()+duration});}
else if(a.startsWith("research:")){const id=a.split(":")[1],r=RESEARCH.find(x=>x[0]===id);if(!r)return;const c=researchCost(r);if(state.queues.research.length)return toast("Forschungswarteschlange ist belegt.");if((state.research[id]||0)>=10)return toast("Maximalstufe erreicht.");if(!techUnlocked(r)||!canPay(c))return toast("Forschungslabor, Technologie-Voraussetzungen oder Ressourcen fehlen.");pay(c);const duration=durationFor(c,90,1/Math.max(1,1+level("lab")*.05))*1000;enqueue("research",{id,label:r[1]+" Stufe "+((state.research[id]||0)+1),duration,finishAt:Date.now()+duration});}
else if(a.startsWith("ship:")){const id=a.split(":")[1],s=SHIPS.find(x=>x[0]===id);if(!s)return;const c=shipCost(s);if(state.queues.shipyard.length)return toast("Werft-Warteschlange ist belegt.");if(level("shipyard")<1||!canPay(c))return toast("Werft oder Ressourcen fehlen.");pay(c);const duration=shipBuildSeconds(s)*1000;enqueue("shipyard",{id,label:s[1],duration,finishAt:Date.now()+duration});}
else if(a.startsWith("defenseunit:")){const id=a.split(":")[1],d=DEFENSES.find(x=>x[0]===id);if(!d)return;const c=defenseCost(d);if(state.queues.shipyard.length)return toast("Werft-Warteschlange ist belegt.");if(level("shipyard")<1||!canPay(c))return toast("Werft oder Ressourcen fehlen.");pay(c);const duration=defenseBuildSeconds(d)*1000;enqueue("shipyard",{id,label:d[1],category:"defense",duration,finishAt:Date.now()+duration});}
else if(a.startsWith("mission:")){sendMission(a.split(":")[1]);}
saveSilent();render();});
function saveSilent(){state.last=Date.now();localStorage.setItem("pg_save",JSON.stringify(state));}
$("saveBtn").addEventListener("click",save);
$("resetBtn").addEventListener("click",()=>{if(confirm("Wirklich den gesamten Spielstand löschen?")){state=fresh();saveSilent();switchTab("overview");toast("Neues Imperium gestartet.");}});
// Expose the game API before the first render so account callbacks can never
// encounter an undefined PG_GAME object, even if a view fails to render.
window.PG_GAME = {
  getState: () => JSON.parse(JSON.stringify(state)),
  setState: (next) => {
    if (!next || typeof next !== "object") throw new Error("Ungültiger Spielstand.");
    const base=fresh();
    state = {
      ...base,...next,
      buildings:{...base.buildings,...(next.buildings||{})},
      ships:{...base.ships,...(next.ships||{})},
      defenses:{...base.defenses,...(next.defenses||{})},
      research:{...base.research,...(next.research||{})},
      queues:{
        building:Array.isArray(next.queues?.building)?next.queues.building:[],
        research:Array.isArray(next.queues?.research)?next.queues.research:[],
        shipyard:Array.isArray(next.queues?.shipyard)?next.queues.shipyard:[]
      },
      missions:Array.isArray(next.missions)?next.missions:[],
      battleLog:Array.isArray(next.battleLog)?next.battleLog:[],
       battleReports:Array.isArray(next.battleReports)?next.battleReports:[]
    };
    state.last = Number(state.last) || Date.now();
    saveSilent();
    render();
  },
  saveLocal: () => saveSilent(),
  setServerPlanet: (planet) => { serverPlanet=planet&&typeof planet==="object"?planet:null; if(currentTab==="overview")render(); }
};
setInterval(()=>{tick();saveSilent()},1000);
try { render(); }
catch(error) {
  console.error("PROJECT GALAXY render error:",error);
  const main=$("main");
  if(main) main.innerHTML='<div class="notice" style="margin:24px">Die Spieloberfläche konnte nicht vollständig geladen werden. Bitte lade die Seite neu. Technischer Fehler: '+escapeHtml(error?.message||String(error))+'</div>';
}
