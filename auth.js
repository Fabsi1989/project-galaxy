(() => {
  const $ = id => document.getElementById(id);
  const modal = $("accountModal");
  const msg = (text, error=false) => {
    $("authMessage").textContent = text;
    $("authMessage").style.borderColor = error ? "#874354" : "#20384e";
    $("authMessage").style.color = error ? "#ff9aaa" : "#a9bfd3";
  };
  const configured = window.PG_SUPABASE_URL && window.PG_SUPABASE_ANON_KEY &&
    !window.PG_SUPABASE_URL.startsWith("YOUR_") && !window.PG_SUPABASE_ANON_KEY.startsWith("YOUR_");
  let client = null, user = null, syncEnabled = false, profileLoadedFor = null, selectedPlanetId = null;
  const CLOUD_SYNC_KEY="pg_cloud_sync_user_v1";
  let initPromise = null;

  function open(){ modal.hidden=false; if(configured) needClient().catch(e=>msg(e.message||"Sitzung konnte nicht geladen werden.",true)); }
  function close(){ modal.hidden=true; }
  $("accountBtn").addEventListener("click", open);
  $("closeAccount").addEventListener("click", close);
  modal.addEventListener("click", e => { if(e.target===modal) close(); });

  function showUser(u){
    user=u;
    $("authSignedOut").hidden=!!u;
    $("authSignedIn").hidden=!u;
    $("accountStatus").textContent=u ? "Konto verbunden" : "Gastmodus";
    $("accountBtn").textContent=u ? "Konto ✓" : "Konto";
    $("signedUser").textContent=u?.email || "Angemeldet";
    if(!u){
      $("commanderName").value="";
      $("commanderId").textContent="Nicht angemeldet";
      profileLoadedFor=null;
    }
  }

  async function loadCommanderProfile(u){
    $("commanderId").textContent=u.id;
    $("commanderName").disabled=true;
    $("saveCommanderProfile").disabled=true;
    const {data,error}=await client.from("commander_profiles")
      .select("user_id,commander_name").eq("user_id",u.id).maybeSingle();
    if(error) throw error;
    if(data){
      $("commanderName").value=data.commander_name;
      msg("Kommandantenprofil geladen. Deine Spieler-ID ist dauerhaft mit deinem Konto verknüpft.");
    } else {
      $("commanderName").value="";
      msg("Lege jetzt deinen öffentlichen Kommandantennamen fest. Er muss einzigartig sein.");
    }
    $("commanderName").disabled=false;
    $("saveCommanderProfile").disabled=false;
    profileLoadedFor=u.id;
  }

  async function needClient(){
    if(!configured){ msg("Cloud noch nicht eingerichtet: Supabase-URL und Publishable Key in config.js prüfen.",true); return false; }
    if(!client){
      if(!window.supabase?.createClient){msg("Supabase-Bibliothek konnte nicht geladen werden.",true);return false;}
      client=window.supabase.createClient(window.PG_SUPABASE_URL,window.PG_SUPABASE_ANON_KEY,{
        auth:{
          persistSession:true,
          autoRefreshToken:true,
          detectSessionInUrl:true,
        }
      });
      client.auth.onAuthStateChange((event,session)=>{
        // Ignore the initial empty event: getSession() below is the source of truth at startup.
        if(event==="INITIAL_SESSION") return;
        // A stale SIGNED_OUT/null event must not overwrite a session that is still in storage.
        setTimeout(async()=>{
          try{
            if(!session){
              const {data,error}=await client.auth.getSession();
              if(error) throw error;
              if(data.session){await onSession(data.session);return;}
            }
            await onSession(session);
          }catch(e){
            msg("Anmeldestatus konnte nicht geprüft werden: "+(e.message||"Unbekannter Fehler"),true);
          }
        },0);
      });
    }
    if(!initPromise){
      initPromise=(async()=>{
        const {data,error}=await client.auth.getSession();
        if(error) throw error;
        await onSession(data.session);
      })().catch(error=>{initPromise=null;throw error;});
    }
    await initPromise;
    return true;
  }
  let collectingServerResources=false;
  async function collectServerResources(){
    if(!user||collectingServerResources)return null;
    collectingServerResources=true;
    try{
      const {data,error}=selectedPlanetId
        ? await client.rpc("collect_planet_resources",{p_planet_id:selectedPlanetId})
        : await client.rpc("collect_my_planet_resources");
      if(error)throw error;
      if(!data||typeof data!=="object")throw new Error("Der Server hat keine gültigen Ressourcendaten zurückgegeben.");
      window.PG_SERVER_PLANET=data;
      window.PG_GAME?.setServerPlanet?.(data);
      return data;
    }finally{collectingServerResources=false;}
  }

  function showOfflineProduction(before,after){
    if(!before||!after)return;
    const hours=Math.max(0,Number(after.collected_hours)||0);
    const gains={
      metal:Math.max(0,Number(after.metal||0)-Number(before.metal||0)),
      crystal:Math.max(0,Number(after.crystal||0)-Number(before.crystal||0)),
      deuterium:Math.max(0,Number(after.deuterium||0)-Number(before.deuterium||0))
    };
    if(hours<0.01||gains.metal+gains.crystal+gains.deuterium<1)return;
    let modal=document.getElementById("offlineProductionModal");
    if(!modal){
      modal=document.createElement("div");
      modal.id="offlineProductionModal";
      modal.style.cssText="position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(2,7,16,.82);backdrop-filter:blur(8px)";
      modal.innerHTML='<section style="width:min(420px,100%);padding:24px;border:1px solid #29415d;border-radius:18px;background:linear-gradient(145deg,#111e30,#09111e);box-shadow:0 24px 80px #000b;color:#e8f2ff;font-family:inherit"><div style="font-size:11px;letter-spacing:2px;color:#75bfff;font-weight:800">GALACTIC COMMAND NETWORK</div><h2 style="margin:8px 0 5px;font-size:23px">Offline-Produktion</h2><p style="margin:0 0 18px;color:#9eb3ca;font-size:13px">Während deiner Abwesenheit wurden Rohstoffe gesammelt.</p><div id="offlineProductionTime" style="padding:10px 12px;border-radius:10px;background:#0a1726;color:#9eb3ca;font-size:12px;margin-bottom:12px"></div><div style="display:grid;gap:10px"><div style="display:flex;justify-content:space-between;padding:12px;border-radius:10px;background:#172334"><span style="color:#c2cbd5">▰ Metall</span><strong id="offlineMetal" style="color:#d8e1ea"></strong></div><div style="display:flex;justify-content:space-between;padding:12px;border-radius:10px;background:#172334"><span style="color:#65c8ff">◆ Kristall</span><strong id="offlineCrystal" style="color:#65c8ff"></strong></div><div style="display:flex;justify-content:space-between;padding:12px;border-radius:10px;background:#172334"><span style="color:#62dfb0">♦ Deuterium</span><strong id="offlineDeuterium" style="color:#62dfb0"></strong></div></div><button id="offlineProductionClose" style="width:100%;margin-top:20px;padding:12px;border:0;border-radius:10px;background:linear-gradient(90deg,#2679c8,#36a5d9);color:white;font-weight:800;font-size:14px;cursor:pointer">Weiter zum Imperium</button></section>';
      document.body.appendChild(modal);
      modal.addEventListener("click",e=>{if(e.target===modal||e.target.id==="offlineProductionClose")modal.remove();});
    }
    const format=n=>"+"+Math.floor(n).toLocaleString("de-DE");
    const mins=Math.floor(hours*60);
    const duration=mins>=60?Math.floor(mins/60)+" Std. "+(mins%60)+" Min.":mins+" Min.";
    modal.querySelector("#offlineProductionTime").textContent="Abwesenheit: "+duration;
    modal.querySelector("#offlineMetal").textContent=format(gains.metal);
    modal.querySelector("#offlineCrystal").textContent=format(gains.crystal);
    modal.querySelector("#offlineDeuterium").textContent=format(gains.deuterium);
  }

  async function syncServerBuildings(){
    if(!user)throw new Error("Bitte zuerst anmelden.");
    const buildings=window.PG_GAME?.getState?.()?.buildings;
    if(!buildings||typeof buildings!=="object")throw new Error("Lokale Gebäudedaten sind nicht verfügbar.");
    const {data,error}=selectedPlanetId
      ? await client.rpc("sync_planet_buildings",{p_planet_id:selectedPlanetId,p_buildings:buildings})
      : await client.rpc("sync_my_planet_buildings",{p_buildings:buildings});
    if(error)throw error;
    if(!data||typeof data!=="object")throw new Error("Der Server hat keine gültigen Gebäudedaten zurückgegeben.");
    window.PG_SERVER_PLANET=data;
    window.PG_GAME?.setServerPlanet?.(data);
    return data;
  }

  async function getMyPlanets(){
    if(!user)throw new Error("Bitte zuerst anmelden.");
    const {data,error}=await client.rpc("get_my_planets");
    if(error)throw error;
    const planets=Array.isArray(data)?data:(typeof data==="string"?JSON.parse(data||"[]"):[]);
    window.PG_GAME?.setMyPlanets?.(planets);
    return planets;
  }

  async function syncServerPlanetState(){
    if(!user||!selectedPlanetId)return null;
    const planetState=window.PG_GAME?.getPlanetState?.();
    if(!planetState)throw new Error("Planetenzustand ist nicht verfügbar.");
    const state=window.PG_GAME?.getState?.()||{};
    const {data,error}=await client.rpc("sync_planet_state",{
      p_planet_id:selectedPlanetId,p_planet_state:planetState,
      p_metal:Number(state.metal)||0,p_crystal:Number(state.crystal)||0,p_deuterium:Number(state.deut)||0
    });
    if(error)throw error;
    return data;
  }

  async function getCommanderResearch(){
    if(!user)throw new Error("Bitte zuerst anmelden.");
    const {data,error}=await client.rpc("get_commander_research");
    if(error)throw error;
    const result=typeof data==="string"?JSON.parse(data):data;
    window.PG_GAME?.setCommanderResearch?.(result||{});
    return result;
  }

  async function syncCommanderResearch(){
    if(!user)throw new Error("Bitte zuerst anmelden.");
    const global=window.PG_GAME?.getCommanderResearch?.();
    if(!global)throw new Error("Imperiums-Forschung ist nicht verfügbar.");
    const {data,error}=await client.rpc("sync_commander_research",{
      p_research:global.research||{},p_research_queue:global.research_queue||[]
    });
    if(error)throw error;
    return data;
  }

  async function selectPlanet(planetId){
    if(!user)throw new Error("Bitte zuerst anmelden.");
    const id=Number(planetId);
    if(!Number.isSafeInteger(id)||id<=0)throw new Error("Ungültige Planeten-ID.");
    if(selectedPlanetId&&selectedPlanetId!==id){
      await syncServerPlanetState();
      await syncCommanderResearch();
    }
    const owned=(await getMyPlanets()).find(p=>Number(p.id)===id);
    if(!owned)throw new Error("Dieser Planet gehört nicht zu deinem Imperium.");
    const {data,error}=await client.rpc("collect_planet_resources",{p_planet_id:id});
    if(error)throw error;
    if(!data||typeof data!=="object")throw new Error("Der Planet konnte nicht geladen werden.");
    selectedPlanetId=id;
    localStorage.setItem("pg_active_planet_id",String(id));
    window.PG_SERVER_PLANET=data;
    window.PG_GAME?.setServerPlanet?.(data);
    await getCommanderResearch();
    return data;
  }

  async function syncServerFleet(){
    if(!user)throw new Error("Bitte zuerst anmelden.");
    const ships=window.PG_GAME?.getState?.()?.ships;
    if(!ships||typeof ships!=="object")throw new Error("Lokale Flottendaten sind nicht verfügbar.");
    const {data,error}=selectedPlanetId
      ? await client.rpc("sync_planet_fleet",{p_planet_id:selectedPlanetId,p_ships:ships})
      : await client.rpc("sync_my_planet_fleet",{p_ships:ships});
    if(error)throw error;
    return data;
  }

  async function getMyTransportMissions(){
    if(!user)throw new Error("Bitte zuerst anmelden.");
    const {data,error}=await client.rpc("get_my_transport_missions");
    if(error)throw error;
    return Array.isArray(data)?data:(typeof data==="string"?JSON.parse(data||"[]"):[]);
  }

  async function refreshActiveServerPlanet(){
    if(!user||!selectedPlanetId)return null;
    const {data,error}=await client.rpc("collect_planet_resources",{p_planet_id:selectedPlanetId});
    if(error)throw error;
    window.PG_SERVER_PLANET=data;
    window.PG_GAME?.setServerPlanet?.(data);
    return data;
  }

  async function advanceTransportMissions(){
    if(!user)throw new Error("Bitte zuerst anmelden.");
    const {data,error}=await client.rpc("advance_my_transport_missions");
    if(error)throw error;
    const result=typeof data==="string"?JSON.parse(data||"{}"):data;
    const missions=await getMyTransportMissions();
    if(Number(result?.processed)>0)await refreshActiveServerPlanet();
    return missions;
  }

  async function sendPlanetTransport(targetPlanetId,transporterCount,metal,crystal,deuterium){
    if(!user)throw new Error("Bitte zuerst anmelden.");
    if(!selectedPlanetId)throw new Error("Bitte zuerst einen Startplaneten auswählen.");
    const {data,error}=await client.rpc("send_planet_transport",{
      p_source_planet_id:selectedPlanetId,p_target_planet_id:Number(targetPlanetId),
      p_transporter_count:Number(transporterCount),p_metal:Number(metal),
      p_crystal:Number(crystal),p_deuterium:Number(deuterium)
    });
    if(error)throw error;
    await refreshActiveServerPlanet();
    return data;
  }

  async function getColonyMissions(){
    if(!user)throw new Error("Bitte zuerst anmelden.");
    const {data,error}=await client.rpc("get_my_colony_missions");
    if(error)throw error;
    return Array.isArray(data)?data:(typeof data==="string"?JSON.parse(data||"[]"):[]);
  }

  async function launchColonyMission(galaxyNo,systemNo,positionNo){
    if(!user)throw new Error("Bitte zuerst anmelden.");
    await syncServerFleet();
    const {data,error}=await client.rpc("launch_colony_mission",{
      p_galaxy_no:galaxyNo,p_system_no:systemNo,p_position_no:positionNo
    });
    if(error)throw error;
    return data;
  }

  async function completeColonyMission(missionId){
    if(!user)throw new Error("Bitte zuerst anmelden.");
    const {data,error}=await client.rpc("complete_colony_mission",{p_mission_id:missionId});
    if(error)throw error;
    return data;
  }

  async function sendPresenceHeartbeat(){
    if(!client||!user)return false;
    const {error}=await client.rpc("starforge_heartbeat");
    if(error)throw error;
    return true;
  }

  async function refreshAdminAccess(){
    const nav=document.getElementById("adminNav");
    if(!user){if(nav)nav.hidden=true;return false;}
    const {data,error}=await client.rpc("is_starforge_admin");
    if(error){if(nav)nav.hidden=true;console.warn("STARFORGE admin check:",error.message);return false;}
    const allowed=data===true;
    if(nav)nav.hidden=!allowed;
    return allowed;
  }

  async function onSession(session){
    const u=session?.user||null;
    const changedUser=user?.id!==u?.id;
    if(changedUser){syncEnabled=false;profileLoadedFor=null;selectedPlanetId=null;}
    syncEnabled=!!u && localStorage.getItem(CLOUD_SYNC_KEY)===u.id;
    showUser(u);
    if(u){
      await refreshAdminAccess().catch(()=>false);
      await sendPresenceHeartbeat().catch(e=>console.warn("STARFORGE presence:",e.message||e));
      if(profileLoadedFor!==u.id){
        try{await loadCommanderProfile(u);}
        catch(e){msg("Profil konnte nicht geladen werden: "+(e.message||"Unbekannter Fehler"),true);}
      }
      try{
        const {data:planet,error}=await client.rpc("get_or_create_my_planet");
        if(error)throw error;
        if(!planet||typeof planet!=="object")throw new Error("Server hat keinen gültigen Planeten zurückgegeben.");
        window.PG_SERVER_PLANET=planet;
        if(window.PG_GAME?.setServerPlanet)window.PG_GAME.setServerPlanet(planet);
        const economy=await collectServerResources();
        showOfflineProduction(planet,economy);
        // The server is authoritative on login. Never overwrite an existing
        // colony with a stale local browser save during session restoration.
        const planets=await getMyPlanets();
        const rememberedId=Number(localStorage.getItem("pg_active_planet_id"));
        const active=planets.find(p=>Number(p.id)===rememberedId)||planets.find(p=>p.is_homeworld)||planets[0];
        if(active) await selectPlanet(active.id);
        else {
          selectedPlanetId=Number(planet.id);
          await getCommanderResearch();
        }
        window.PG_GAME?.setColonyMissions?.(await getColonyMissions());
        msg("Server-Planet verbunden: "+planet.galaxy_no+":"+planet.system_no+":"+planet.position_no+". Ressourcen und Planetenübersicht wurden geladen.");
      }catch(e){
        msg("Server-Planet konnte nicht geladen werden: "+(e.message||"Unbekannter Fehler")+". Bitte prüfen, ob MULTIPLAYER_SETUP_V1.sql erfolgreich ausgeführt wurde.",true);
      }
      // A successful login should always leave the entry/account screen, even if the optional planet RPC fails.
      window.PG_ENTER_GAME?.();
      // Re-render after the entry overlay is dismissed and all server data has arrived.
      window.PG_GAME?.render?.();
    } else {
      await refreshAdminAccess();
      selectedPlanetId=null;
      window.PG_SERVER_PLANET=null;
      if(window.PG_GAME?.setServerPlanet)window.PG_GAME.setServerPlanet(null);
      msg("Gastmodus: Dein Spielstand bleibt auf diesem Gerät.");
    }
  }
  async function authCall(fn){
    try{if(!(await needClient()))return; await fn();}
    catch(e){msg(e.message||"Anmeldung fehlgeschlagen.",true);}
  }
  $("emailSignIn").addEventListener("click",()=>authCall(async()=>{
    const email=$("authEmail").value.trim(),password=$("authPassword").value;
    if(!email||!password) throw new Error("Bitte E-Mail und Passwort eingeben.");
    const {error}=await client.auth.signInWithPassword({email,password});if(error)throw error;
    msg("Anmeldung erfolgreich.");
  }));
  $("emailSignUp").addEventListener("click",()=>authCall(async()=>{
    const email=$("authEmail").value.trim(),password=$("authPassword").value;
    if(!email||password.length<8) throw new Error("Bitte E-Mail und ein Passwort mit mindestens 8 Zeichen eingeben.");
    const {error}=await client.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname}});
    if(error)throw error;msg("Konto angelegt. Prüfe gegebenenfalls deine E-Mails zur Bestätigung.");
  }));
  async function oauth(provider){
    await authCall(async()=>{
      const {error}=await client.auth.signInWithOAuth({provider,options:{redirectTo:location.origin+location.pathname}});
      if(error)throw error;
    });
  }
  $("googleSignIn").addEventListener("click",()=>oauth("google"));
  $("appleSignIn").addEventListener("click",()=>oauth("apple"));

  $("saveCommanderProfile").addEventListener("click",()=>authCall(async()=>{
    if(!user) throw new Error("Bitte zuerst anmelden.");
    const name=$("commanderName").value.trim();
    if(name.length<3||name.length>20) throw new Error("Der Kommandantenname muss 3 bis 20 Zeichen lang sein.");
    const {error}=await client.from("commander_profiles").upsert({
      user_id:user.id,commander_name:name,updated_at:new Date().toISOString()
    },{onConflict:"user_id"});
    if(error){
      if(error.code==="23505") throw new Error("Dieser Kommandantenname ist bereits vergeben. Bitte wähle einen anderen.");
      throw error;
    }
    msg("Kommandantenprofil gespeichert! Dein Name ist jetzt öffentlich sichtbar.");
  }));

  let lastAutoUploadAt=0,autoUploadInProgress=false;
  async function upload(options={}){
    if(!user)throw new Error("Bitte zuerst anmelden.");
    const gameApi=window.PG_GAME;
    if(!gameApi||typeof gameApi.getState!=="function") throw new Error("Spielmodul game.js wurde nicht gestartet. Bitte Seite neu laden (Strg+F5); dein Cloud-Spielstand wurde nicht verändert.");
    const data=gameApi.getState();
    const {error}=await client.from("game_saves").upsert({user_id:user.id,save_data:data,updated_at:new Date().toISOString()},{onConflict:"user_id"});
    if(error)throw error;
    const {error:rankError}=await client.rpc("refresh_my_commander_ranking");
    if(rankError) throw new Error("Spielstand gespeichert, aber Rangpunkte konnten nicht aktualisiert werden: "+rankError.message);
    syncEnabled=true;localStorage.setItem(CLOUD_SYNC_KEY,user.id);lastAutoUploadAt=Date.now();if(!options.silent)msg("Spielstand und Rangpunkte wurden in der Cloud aktualisiert. Automatische Synchronisierung ist aktiv.");
  }
  async function download(){
    if(!user)throw new Error("Bitte zuerst anmelden.");
    const {data,error}=await client.from("game_saves").select("save_data,updated_at").eq("user_id",user.id).maybeSingle();
    if(error)throw error;
    if(!data){msg("Noch kein Cloud-Spielstand vorhanden. Lade zuerst deinen lokalen Spielstand hoch.");return;}
    if(!confirm("Cloud-Spielstand vom "+new Date(data.updated_at).toLocaleString("de-DE")+" laden? Dein aktueller lokaler Stand wird dadurch ersetzt."))return;
    const gameApi=window.PG_GAME;
    if(!gameApi||typeof gameApi.setState!=="function") throw new Error("Spielmodul game.js ist nicht verfügbar. Der Cloud-Spielstand wurde NICHT geladen oder verändert. Bitte Seite neu laden (Strg+F5).");
    if(!data.save_data||typeof data.save_data!=="object") throw new Error("Der Cloud-Spielstand ist leer oder beschädigt. Dein lokaler Spielstand bleibt erhalten.");
    gameApi.setState(data.save_data);
    syncEnabled=true;localStorage.setItem(CLOUD_SYNC_KEY,user.id);lastAutoUploadAt=Date.now();
    msg("Cloud-Spielstand geladen. Automatische Synchronisierung ist aktiv.");
  }
  $("cloudUpload").addEventListener("click",()=>authCall(upload));
  $("cloudDownload").addEventListener("click",()=>authCall(download));
  $("signOut").addEventListener("click",()=>authCall(async()=>{
    syncEnabled=false;localStorage.removeItem(CLOUD_SYNC_KEY);const {error}=await client.auth.signOut();if(error)throw error;showUser(null);msg("Abgemeldet. Du spielst weiter im Gastmodus.");
  }));
  window.PG_AUTH = {
    isAdmin: refreshAdminAccess,
    sendPresenceHeartbeat,
    getAdminNotifications: async () => {
      if(!(await needClient())) throw new Error("Supabase ist nicht verfügbar.");
      if(!user || !(await refreshAdminAccess())) throw new Error("Administratorrechte erforderlich.");
      const {data,error}=await client.rpc("get_starforge_admin_notifications");
      if(error) throw error;
      return typeof data==="string"?JSON.parse(data):data;
    },
    markAdminNotificationsRead: async () => {
      if(!(await needClient())) throw new Error("Supabase ist nicht verfügbar.");
      if(!user || !(await refreshAdminAccess())) throw new Error("Administratorrechte erforderlich.");
      const {data,error}=await client.rpc("mark_starforge_admin_notifications_read");
      if(error) throw error;
      return data;
    },
    getAdminOverview: async () => {
      if(!(await needClient())) throw new Error("Supabase ist nicht verfügbar.");
      if(!user) throw new Error("Bitte zuerst mit deinem Admin-Konto anmelden.");
      const allowed=await refreshAdminAccess();
      if(!allowed) throw new Error("Dieses Konto besitzt keine Administratorrechte.");
      const {data,error}=await client.rpc("get_starforge_admin_overview");
      if(error) throw error;
      return typeof data==="string"?JSON.parse(data):data;
    },
    getAdminPlayerDetail: async (playerId) => {
      if(!(await needClient())) throw new Error("Supabase ist nicht verfügbar.");
      if(!user) throw new Error("Bitte zuerst mit deinem Admin-Konto anmelden.");
      const allowed=await refreshAdminAccess();
      if(!allowed) throw new Error("Dieses Konto besitzt keine Administratorrechte.");
      if(!playerId) throw new Error("Spieler-ID fehlt.");
      const {data,error}=await client.rpc("get_starforge_admin_player_detail",{p_player_id:playerId});
      if(error) throw error;
      return typeof data==="string"?JSON.parse(data):data;
    },
    collectServerResources: collectServerResources,
    getMyPlanets: getMyPlanets,
    selectPlanet: selectPlanet,
    getColonyMissions: getColonyMissions,
    getMyTransportMissions: getMyTransportMissions,
    advanceTransportMissions: advanceTransportMissions,
    sendPlanetTransport: sendPlanetTransport,
    launchColonyMission: launchColonyMission,
    completeColonyMission: completeColonyMission,
    syncServerFleet: syncServerFleet,
    syncServerBuildings: syncServerBuildings,
    syncServerPlanetState: syncServerPlanetState,
    getCommanderResearch: getCommanderResearch,
    syncCommanderResearch: syncCommanderResearch,
    renamePlanet: async (name) => {
      if(!(await needClient())) throw new Error("Supabase ist nicht verfügbar.");
      if(!user) throw new Error("Bitte melde dich mit deinem Spielerkonto an.");
      const {data,error}=await client.rpc("rename_my_planet",{p_new_name:name});
      if(error) throw error;
      if(!data||typeof data!=="object") throw new Error("Der Server hat keine gültigen Planetendaten zurückgegeben.");
      window.PG_SERVER_PLANET=data;
      window.PG_GAME?.setServerPlanet?.(data);
      return data;
    },
    loadGalaxyDirectory: async () => {
      if(!(await needClient())) throw new Error("Supabase ist nicht verfügbar.");
      if(!user) throw new Error("Bitte melde dich mit einem Spielerkonto an.");
      const {data,error}=await client.rpc("get_galaxy_directory");
      if(error) throw error;
      return Array.isArray(data)?data:[];
    },
    loadLeaderboard: async () => {
      if(!(await needClient())) throw new Error("Supabase ist nicht verfügbar.");
      const {data:sessionData}=await client.auth.getSession();
      const currentUserId=sessionData.session?.user?.id||null;
      const {data,error}=await client.from("commander_rankings")
        .select("user_id,building_points,research_points,fleet_points,total_points,updated_at,commander_profiles!inner(commander_name)")
        .order("total_points",{ascending:false}).order("updated_at",{ascending:true}).limit(100);
      if(error) throw error;
      return {rows:data||[],currentUserId};
    }
  };

  // Keep the live-player indicator current. A player is online while a heartbeat arrived within 2 minutes.
  setInterval(async()=>{
    if(!client||!user||document.visibilityState==="hidden")return;
    try{await sendPresenceHeartbeat();}
    catch(e){console.warn("STARFORGE presence heartbeat:",e.message||e);}
  },30000);

  // Collect server resources once per minute while the commander is signed in.
  setInterval(async()=>{
    if(!client||!user)return;
    try{await collectServerResources();}
    catch(e){msg("Server-Wirtschaft konnte nicht aktualisiert werden: "+(e.message||"Unbekannter Fehler"),true);}
  },60000);

  // Configurable cloud autosave: 5 or 10 minutes, after the player has opted into cloud sync.
  setInterval(async()=>{
    if(!client||!user||!syncEnabled||autoUploadInProgress)return;
    let minutes=5;
    try{const prefs=JSON.parse(localStorage.getItem("pg_preferences_v1")||"{}");minutes=[5,10].includes(Number(prefs.cloudAutoSaveMinutes))?Number(prefs.cloudAutoSaveMinutes):5;}catch{}
    if(!lastAutoUploadAt)lastAutoUploadAt=Date.now();
    if(Date.now()-lastAutoUploadAt<minutes*60000)return;
    autoUploadInProgress=true;
    try{await upload({silent:true});msg("Cloud-Spielstand automatisch gespeichert.");}
    catch(e){msg("Automatischer Cloud-Upload fehlgeschlagen: "+(e.message||"Unbekannter Fehler"),true);}
    finally{autoUploadInProgress=false;}
  },15000);

  showUser(null);
  if(!configured) msg("Gastmodus aktiv. Für Konten und Cloud-Speicherung muss Supabase zuerst eingerichtet werden.");
  else {
    // Restore the saved login as soon as the game starts, without requiring a button click.
    needClient().catch(e=>msg("Anmeldesitzung konnte nicht wiederhergestellt werden: "+(e.message||"Bitte erneut anmelden."),true));
  }
})();
