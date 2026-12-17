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
  let client = null, user = null, syncEnabled = false, syncTimer = null;

  function open(){ modal.hidden=false; }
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
    $("signedUser").textContent=u.email || "Angemeldet";
  }
  async function needClient(){
    if(!configured){ msg("Cloud noch nicht eingerichtet: Zuerst Supabase-Projekt erstellen und URL + anon key in config.js eintragen.",true); return false; }
    if(!client){
      if(!window.supabase?.createClient){msg("Supabase-Bibliothek konnte nicht geladen werden.",true);return false;}
      client=window.supabase.createClient(window.PG_SUPABASE_URL,window.PG_SUPABASE_ANON_KEY);
      const {data,error}=await client.auth.getSession();
      if(error) throw error;
      if(data.session) await onSession(data.session);
      client.auth.onAuthStateChange((_event,session)=>{ setTimeout(()=>onSession(session),0); });
    }
    return true;
  }
  async function onSession(session){
    const u=session?.user||null;
    showUser(u);
    syncEnabled=false;
    if(u) msg("Angemeldet. Wähle, ob dein lokaler Spielstand hochgeladen oder ein vorhandener Cloud-Spielstand geladen werden soll.");
    else msg("Gastmodus: Dein Spielstand bleibt auf diesem Gerät.");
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

  async function upload(){
    if(!user)throw new Error("Bitte zuerst anmelden.");
    const data=window.PG_GAME.getState();
    const {error}=await client.from("game_saves").upsert({user_id:user.id,save_data:data,updated_at:new Date().toISOString()},{onConflict:"user_id"});
    if(error)throw error;
    syncEnabled=true;msg("Spielstand wurde in die Cloud hochgeladen. Automatische Synchronisierung ist aktiv.");
  }
  async function download(){
    if(!user)throw new Error("Bitte zuerst anmelden.");
    const {data,error}=await client.from("game_saves").select("save_data,updated_at").eq("user_id",user.id).maybeSingle();
    if(error)throw error;
    if(!data){msg("Noch kein Cloud-Spielstand vorhanden. Lade zuerst deinen lokalen Spielstand hoch.");return;}
    if(!confirm("Cloud-Spielstand vom "+new Date(data.updated_at).toLocaleString("de-DE")+" laden? Dein aktueller lokaler Stand wird dadurch ersetzt."))return;
    window.PG_GAME.setState(data.save_data);syncEnabled=true;msg("Cloud-Spielstand geladen. Automatische Synchronisierung ist aktiv.");
  }
  $("cloudUpload").addEventListener("click",()=>authCall(upload));
  $("cloudDownload").addEventListener("click",()=>authCall(download));
  $("signOut").addEventListener("click",()=>authCall(async()=>{
    syncEnabled=false;const {error}=await client.auth.signOut();if(error)throw error;showUser(null);msg("Abgemeldet. Du spielst weiter im Gastmodus.");
  }));
  // Autosave only after the player explicitly chooses upload or cloud restore.
  setInterval(async()=>{
    if(!client||!user||!syncEnabled)return;
    try{await upload();}catch(e){msg("Cloud-Synchronisierung fehlgeschlagen: "+(e.message||"Unbekannter Fehler"),true);}
  },30000);

  showUser(null);
  if(!configured) msg("Gastmodus aktiv. Für Konten und Cloud-Speicherung muss Supabase zuerst eingerichtet werden.");
})();
