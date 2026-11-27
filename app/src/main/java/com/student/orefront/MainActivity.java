package com.student.orefront;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.pm.ActivityInfo;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.InputType;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import android.content.Intent;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.net.Uri;
import android.graphics.Color;
import org.json.*;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewClientCompat;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import java.util.*;
import java.util.concurrent.*;

/** Three.js presentation host; GameCore + LanRoom are preserved unchanged. */
public final class MainActivity extends Activity implements LanRoom.Listener {
    private enum Page { HOME, LOBBY, BATTLE }
    private Page page=Page.HOME;
    private final Handler ui=new Handler(Looper.getMainLooper());
    private final ScheduledExecutorService offlineClock=Executors.newSingleThreadScheduledExecutor();
    private AppWebView view;
    private volatile GameCore state;
    private LanRoom.Server server;
    private LanRoom.Client client;
    private boolean offline=false,connected=false,paused=false;
    private int offlineDifficulty=0;
    private String room="",hostIP="",info="",intel="",username="Commander";
    private String token=UUID.randomUUID().toString();
    private int myId=0,selectedPlayer=0,selectedUnit=-1,selectedBuilding=-1,tab=0;
    private String placement="",deployment="";

    @Override public void onCreate(Bundle b){super.onCreate(b);
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN,WindowManager.LayoutParams.FLAG_FULLSCREEN);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().getDecorView().setSystemUiVisibility(5894|1024|512);
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
        username=getPreferences(0).getString("name","Commander");
        token=getPreferences(0).getString("token",UUID.randomUUID().toString());
        getPreferences(0).edit().putString("token",token).apply();
        view=new AppWebView(this);setContentView(view);
        offlineClock.scheduleAtFixedRate(()->{
            if(!offline||paused||state==null||!state.phase.equals("PLAY"))return;
            ui.post(()->{if(offline&&!paused&&state!=null&&state.phase.equals("PLAY")){state.tick();view.invalidate();}});
        },500,500,TimeUnit.MILLISECONDS);
    }
    @Override protected void onDestroy(){leaveRoom();offlineClock.shutdownNow();super.onDestroy();}
    @Override public void onBackPressed(){if(page==Page.HOME)super.onBackPressed();else new AlertDialog.Builder(this)
        .setTitle("Leave OREFRONT?").setMessage("The host's match will end if the host leaves.")
        .setNegativeButton("Cancel",null).setPositiveButton("Leave",(d,w)->leaveRoom()).show();}
    private void toast(String text){ui.post(()->{info=text;Toast.makeText(this,text,Toast.LENGTH_SHORT).show();view.invalidate();});}
    private void refresh(GameCore w,int id){ui.post(()->{state=w;myId=id;connected=true;
        page=w.phase.equals("LOBBY")?Page.LOBBY:Page.BATTLE;view.invalidate();});}
    @Override public void onState(GameCore w,int id){refresh(w,id);}
    @Override public void onMessage(String msg){ui.post(()->{if(msg.startsWith("INTEL"))intel=msg;else info=msg;view.invalidate();});}
    @Override public void onDisconnected(String msg){ui.post(()->{connected=false;info=msg;view.invalidate();
        new AlertDialog.Builder(this).setTitle("Connection lost").setMessage(msg+"\nYour faction remains at the host. Use Join Room with the same phone to reconnect.")
        .setPositiveButton("OK",null).show();});}
    private void leaveRoom(){
        if(client!=null){client.command("LEAVE");client.close();client=null;}
        if(server!=null){server.close();server=null;}
        offline=false;paused=false;connected=false;page=Page.HOME;room="";hostIP="";state=null;
        placement="";deployment="";selectedUnit=-1;selectedBuilding=-1;tab=0;info="";intel="";
        if(view!=null){view.camera.reset();view.visualPositions.clear();view.invalidate();}
    }
    private void chooseName(Runnable next){EditText input=new EditText(this);input.setSingleLine(true);input.setText(username);input.setSelectAllOnFocus(true);
        new AlertDialog.Builder(this).setTitle("Commander username").setView(input).setNegativeButton("Cancel",null)
            .setPositiveButton("Continue",(d,w)->{username=GameCore.clean(input.getText().toString());
                getPreferences(0).edit().putString("name",username).apply();next.run();}).show();}
    private void startAI(){new AlertDialog.Builder(this).setTitle("Choose opponent intelligence")
        .setItems(new String[]{"EASY • 2 enemy factions","MEDIUM • 3 enemy factions","HARD • 5 enemy factions"},(d,which)->{
            leaveRoom();offline=true;paused=false;offlineDifficulty=which;connected=true;state=new GameCore();state.addOfflineAI(which==0?2:which==1?3:5,which);
            if(state.player(0)!=null)state.player(0).name=username;
            page=Page.BATTLE;myId=0;info="AI factions use economy, combat priorities and BFS routing.";view.invalidate();
        }).show();}
    private void restartOffline(){
        if(!offline)return;
        GameCore fresh=new GameCore();
        int n=offlineDifficulty==0?2:offlineDifficulty==1?3:5;
        fresh.addOfflineAI(n,offlineDifficulty);
        if(fresh.player(0)!=null)fresh.player(0).name=username;
        state=fresh;paused=false;deployment="";placement="";
        selectedUnit=-1;selectedBuilding=-1;tab=0;
        info="Battle restarted";view.invalidate();
    }
    private void host(){leaveRoom();new Thread(()->{try{
        LanRoom.Server s=new LanRoom.Server(username,token,this);
        ui.post(()->{server=s;room=s.code();hostIP=s.ip();connected=true;page=Page.LOBBY;
            info="Local room hosted on this Android phone";state=s.snapshot();view.invalidate();});
    }catch(Exception ex){toast("Host failed: "+ex.getMessage());}},"orefront-host-init").start();}
    private void manualJoin(){
        LinearLayout form=new LinearLayout(this);form.setPadding(32,18,32,6);form.setOrientation(LinearLayout.VERTICAL);
        TextView hint=new TextView(this);hint.setText("Use the same Wi-Fi or hotspot. Room code is required. Host IP is optional if discovery works.");form.addView(hint);
        EditText code=new EditText(this);code.setHint("6-digit room code");code.setInputType(InputType.TYPE_CLASS_NUMBER);form.addView(code);
        EditText ip=new EditText(this);ip.setHint("Host IP (optional)");ip.setSingleLine(true);form.addView(ip);
        new AlertDialog.Builder(this).setTitle("JOIN LOCAL LAN ROOM").setView(form).setNegativeButton("Cancel",null)
            .setPositiveButton("Join",(d,w)->{String c=code.getText().toString().trim(),addr=ip.getText().toString().trim();
                if(!c.matches("[0-9]{6}")){toast("Room code must contain six digits");return;}join(c,addr);}).show();
    }
    private void join(String c,String address){leaveRoom();info="Searching for the host phone...";view.invalidate();
        new Thread(()->{String ip=address;try{
            if(ip.isEmpty()){for(LanRoom.RoomInfo r:LanRoom.search(2300))if(r.code.equals(c)){ip=r.host;break;}
                if(ip.isEmpty())throw new IllegalStateException("Room not found. Enter the host IP displayed on its lobby.");}
            final String dest=ip;LanRoom.Client joined=new LanRoom.Client(dest,c,username,token,this);
            ui.post(()->{client=joined;room=c;hostIP=dest;connected=true;
                if(state==null||state.phase.equals("LOBBY"))page=Page.LOBBY;else page=Page.BATTLE;
                info="Connected to "+dest;view.invalidate();});
        }catch(Exception ex){toast("Join failed: "+ex.getMessage());}},"orefront-connect").start();}
    private void searchRooms(){info="Discovering rooms on Wi-Fi...";view.invalidate();new Thread(()->{
        List<LanRoom.RoomInfo> rooms=LanRoom.search(2400);
        ui.post(()->{if(rooms.isEmpty())new AlertDialog.Builder(this).setTitle("No rooms discovered")
            .setMessage("Broadcast discovery might be blocked by this hotspot. Use the room code + Host IP instead.")
            .setPositiveButton("Join manually",(d,w)->chooseName(this::manualJoin)).setNegativeButton("Close",null).show();
            else{String[] labels=new String[rooms.size()];for(int i=0;i<rooms.size();i++)labels[i]=rooms.get(i).toString();
                new AlertDialog.Builder(this).setTitle("LAN rooms nearby").setItems(labels,(d,n)->chooseName(()->join(rooms.get(n).code,rooms.get(n).host)))
                    .setNegativeButton("Cancel",null).show();}info="";view.invalidate();});
    },"orefront-discovery").start();}
    private boolean command(String order){
        if(offline){if(state==null||paused)return false;String[] c=order.split("\\|");boolean ok=false;
            try{switch(c[0]){
                case "BUILD":ok=state.build(0,c[1],Integer.parseInt(c[2]),Integer.parseInt(c[3]));break;
                case "UPGRADE":ok=state.upgrade(0,Integer.parseInt(c[1]));break;
                case "UPGRADE_UNIT":ok=state.upgradeUnit(0,Integer.parseInt(c[1]));break;
                case "TRAIN":ok=state.recruit(0,c[1]);break;
                case "TRAIN_AT":ok=state.recruitAt(0,c[1],Integer.parseInt(c[2]),Integer.parseInt(c[3]));break;
                case "MOVE":ok=state.move(0,Integer.parseInt(c[1]),Integer.parseInt(c[2]),Integer.parseInt(c[3]));break;
                case "ORDER":ok=state.unitOrder(0,Integer.parseInt(c[1]),c[2]);break;
                case "ATTACK":ok=state.attack(0,Integer.parseInt(c[1]),Integer.parseInt(c[2]),Integer.parseInt(c[3]));break;
                default:break;
            }}catch(Exception ignored){}
            if(!ok){String detail="Order rejected: check placement, facility, caps or ownership";
                GameCore.Player p=state.player(0);
                if(p!=null&&c.length>1){GameCosts.Cost cost=null;
                    if(c[0].equals("BUILD")&&GameCosts.building(c[1])!=null)cost=GameCosts.building(c[1]).cost;
                    if(c[0].equals("TRAIN")&&GameCosts.unit(c[1])!=null)cost=GameCosts.unit(c[1]).cost;
                    if(c[0].equals("UPGRADE"))for(GameCore.Building b:state.buildings)if(b.id==Integer.parseInt(c[1]))cost=GameCosts.buildingUpgrade(b.level);
                    if(c[0].equals("UPGRADE_UNIT"))for(GameCore.Unit u:state.units)if(u.id==Integer.parseInt(c[1]))cost=GameCosts.unitUpgrade(u.level);
                    if(cost!=null&&!cost.affordable(p))detail="Missing: "+cost.missing(p);
                }
                toast(detail);
            }view.invalidate();return ok;
        }
        if(server!=null)return server.command(order);
        return client!=null&&client.command(order);
    }
    private void configure(String field,String val){command("CFG|"+field+"|"+val);}
    private boolean amHost(){return server!=null;}
    private void takeoverDialog(){if(server==null||state==null)return;
        ArrayList<GameCore.Player> absent=new ArrayList<>();for(GameCore.Player p:state.players.values())if(!p.bot&&!p.connected)absent.add(p);
        if(absent.isEmpty()){toast("No disconnected players");return;}
        String[] names=new String[absent.size()];for(int i=0;i<names.length;i++)names[i]=absent.get(i).name+(absent.get(i).ai?" [AI enabled]":" [AI disabled]");
        new AlertDialog.Builder(this).setTitle("Host: AI control for disconnected faction")
            .setItems(names,(d,n)->{GameCore.Player p=absent.get(n);command("AI_TAKEOVER|"+p.id+"|"+(p.ai?"0":"1"));})
            .setNegativeButton("Cancel",null).show();
    }
    private void actionChoice(String choice){if(state==null||!state.phase.equals("PLAY"))return;
        if(Arrays.asList(GameCore.BUILDINGS).contains(choice)){
            deployment="";placement=placement.equals(choice)?"":choice;info="Green tiles are buildable. Drag pans camera; tap chooses tile for "+choice;
        }else if(Arrays.asList(GameCore.TROOPS).contains(choice)){command("TRAIN|"+choice);placement="";}
        else if(choice.equals("UPGRADE")){if(selectedBuilding<0)toast("Select one of your buildings first");else command("UPGRADE|"+selectedBuilding);}
        else if(choice.equals("AI CONTROL")){if(amHost())takeoverDialog();else toast("Only the host can assign AI takeover");}
        view.invalidate();
    }
    private void mapTapped(float sx,float sy){if(state==null||paused||!state.phase.equals("PLAY"))return;
        // The hit test is the exact inverse of the diamond-centre isometric projection.
        int[] tile=view.camera.tileAt(sx,sy);
        int col=tile[0],row=tile[1];
        if(!GameCore.in(col,row))return;
        if(!placement.isEmpty()){requestPurchasePrompt("BUILD",placement,col,row);return;}
        for(GameCore.Unit u:state.units)if(u.owner==myId&&u.x==col&&u.y==row){
            selectedUnit=u.id;selectedBuilding=-1;info=u.type+" selected • tap destination";view.invalidate();return;}
        for(GameCore.Building bld:state.buildings)if(bld.owner==myId&&bld.x==col&&bld.y==row){
            selectedBuilding=bld.id;selectedUnit=-1;info=bld.type+" Lv"+bld.level+" • select UPGRADE";view.invalidate();return;}
        if(selectedUnit>=0){command("MOVE|"+selectedUnit+"|"+col+"|"+row);info="Movement order sent";}
        else info="Select a unit, or tap BUILD then a nearby tile";
        view.invalidate();
    }


    /** Visual confirmation in the WebView; no resources are spent until CONFIRM arrives. */
    private void requestPurchasePrompt(String kind,String item,int x,int y){
        if(view==null||!view.loaded)return;
        view.evaluateJavascript("window.Game && window.Game.showPurchase("+
            JSONObject.quote(kind)+","+JSONObject.quote(item)+","+x+","+y+")",null);
    }
    private void confirmBuild(String arg){
        String[] c=arg.split("\\|",-1);
        if(c.length!=3||!placement.equals(c[0]))return;
        try{int x=Integer.parseInt(c[1]),y=Integer.parseInt(c[2]);
            if(command("BUILD|"+c[0]+"|"+x+"|"+y)){placement="";info="Construction started: "+c[0];}
        }catch(Exception ignored){toast("Invalid location");}
    }
    private void confirmTrainAt(String arg){
        String[] parts=arg.split("\\|",-1);
        if(parts.length!=3||!deployment.equals(parts[0]))return;
        try{int x=Integer.parseInt(parts[1]),y=Integer.parseInt(parts[2]);
            if(command("TRAIN_AT|"+parts[0]+"|"+x+"|"+y)){
                info=parts[0]+" queued: rally point "+x+","+y;
                deployment="";
            }
        }catch(NumberFormatException ignored){toast("Invalid rally coordinates");}
    }
    private void cycleSetting(int i){if(state==null||!amHost())return;GameCore w=state;
        switch(i){
            case 0:configure("MAX",""+(w.maxPlayers>=6?2:w.maxPlayers+1));break;
            case 1:configure("MODE",GameCore.MODES[(Arrays.asList(GameCore.MODES).indexOf(w.mode)+1)%GameCore.MODES.length]);break;
            case 2:configure("MAP",""+((w.map+1)%3));break;
            case 3:configure("TIME",""+(w.matchMinutes==5?10:w.matchMinutes==10?15:w.matchMinutes==15?20:5));break;
            case 4:configure("RESOURCES",""+((w.startResources+1)%3));break;
            case 5:configure("AI",""+((w.aiDifficulty+1)%3));break;
            case 6:configure("BOTS",""+((w.botCount+1)%6));break;
            default:break;
        }
    }
    /** Receives a grid coordinate from the Three.js raycaster. Rules are unchanged. */
    private void mapCellTapped(int col,int row){
        if(state==null||paused||!state.phase.equals("PLAY")||!GameCore.in(col,row))return;
        if(!deployment.isEmpty()){
            if(state.rock[col][row]){toast("Invalid rally point: blocked tile");return;}
            requestPurchasePrompt("TRAIN_AT",deployment,col,row);return;
        }
        if(!placement.isEmpty()){
            if(!state.canBuildAt(myId,placement,col,row)){toast("Blocked tile. Choose a glowing green building slot.");return;}
            requestPurchasePrompt("BUILD",placement,col,row);return;
        }
        for(GameCore.Unit u:state.units)if(u.owner==myId&&u.x==col&&u.y==row){
            selectedUnit=u.id;selectedBuilding=-1;info=u.type+" selected • tap destination";view.invalidate();return;}
        for(GameCore.Building b:state.buildings)if(b.owner==myId&&b.x==col&&b.y==row){
            selectedBuilding=b.id;selectedUnit=-1;
            if(Arrays.asList("BARRACKS","FACTORY","AIRFIELD").contains(b.type))tab=1;
            info=b.type+" Lv"+b.level+" • "+(b.remainingTicks>0?"construction in progress":"Unit production unlocked");
            view.invalidate();return;}
        if(selectedUnit>=0){
            boolean enemyHere=false;
            for(GameCore.Player p:state.players.values())if(p.id!=myId&&p.team!=state.player(myId).team&&p.baseHP>0&&p.baseX==col&&p.baseY==row)enemyHere=true;
            for(GameCore.Unit u:state.units)if(u.owner!=myId&&state.player(u.owner)!=null&&state.player(u.owner).team!=state.player(myId).team&&u.x==col&&u.y==row)enemyHere=true;
            for(GameCore.Building b:state.buildings)if(b.owner!=myId&&state.player(b.owner)!=null&&state.player(b.owner).team!=state.player(myId).team&&b.x==col&&b.y==row)enemyHere=true;
            if(enemyHere){command("ATTACK|"+selectedUnit+"|"+col+"|"+row);info="Attack target set";}
            else {command("MOVE|"+selectedUnit+"|"+col+"|"+row);info="Manual movement ordered";}
        }else info="Select a unit or building to command";
        view.invalidate();
    }
    private void publish(){if(view==null||!view.loaded)return;
        try{
            JSONObject j=new JSONObject();j.put("page",page.name());j.put("offline",offline);j.put("connected",connected);
            j.put("host",amHost());j.put("myId",myId);j.put("room",room);j.put("hostIP",hostIP);
            j.put("username",username);j.put("info",info);j.put("intel",intel);
            j.put("selectedPlayer",selectedPlayer);j.put("selectedUnit",selectedUnit);
            j.put("selectedBuilding",selectedBuilding);j.put("tab",tab);j.put("placement",placement);
            j.put("deployment",deployment).put("paused",paused);
            if(state!=null)j.put("world",SnapshotCodec.toJSON(state));
            view.evaluateJavascript("window.Game && window.Game.receive("+j.toString()+")",null);
        }catch(Exception ex){android.util.Log.e("OREFRONT3D","Snapshot error",ex);}
    }
    private final class NativeActions {
        @JavascriptInterface public void act(String name,String arg){ui.post(()->dispatch(name,arg==null?"":arg));}
        @JavascriptInterface public void tile(int x,int y){ui.post(()->mapCellTapped(x,y));}
    }
    private void dispatch(String a,String arg){
        switch(a){
            case "SYNC":break;
            case "AI":chooseName(this::startAI);break;
            case "HOST":chooseName(()->host());break;
            case "JOIN":chooseName(()->manualJoin());break;
            case "SEARCH":searchRooms();break;
            case "LEAVE":new AlertDialog.Builder(this).setTitle("Leave match?")
                .setMessage("Host departure ends the room. Connected factions may reconnect after other disconnects.")
                .setNegativeButton("Cancel",null).setPositiveButton("Leave",(d,w)->leaveRoom()).show();break;
            case "READY":if(state!=null&&state.player(myId)!=null)command("READY|"+(state.player(myId).ready?"0":"1"));break;
            case "START":if(amHost())command("START");break;
            case "BUILD":if(Arrays.asList(GameCore.BUILDINGS).contains(arg))actionChoice(arg);break;
            case "PAUSE":if(offline&&state!=null&&state.phase.equals("PLAY")){
                paused=!paused;info=paused?"GAME PAUSED":"Battle resumed";
            }break;
            case "RESTART":if(offline)new AlertDialog.Builder(this)
                .setTitle("Restart AI battle?")
                .setMessage("All progress in the current AI match will be lost.")
                .setNegativeButton("CANCEL",null)
                .setPositiveButton("RESTART",(d,w)->restartOffline()).show();break;
            case "UNIT_ORDER":if(state!=null&&selectedUnit>=0&&Arrays.asList("AUTO","HOLD").contains(arg)){
                if(command("ORDER|"+selectedUnit+"|"+arg))info="Unit mode: "+arg;
            }break;
            case "SELECT_UNIT":if(state!=null&&state.phase.equals("PLAY"))try{
                int id=Integer.parseInt(arg);
                for(GameCore.Unit u:state.units)if(u.owner==myId&&u.id==id){
                    selectedUnit=id;selectedBuilding=-1;placement="";deployment="";
                    info="Selected "+u.type+". Tap the map to command movement.";break;
                }
            }catch(NumberFormatException ignored){}break;
            case "CANCEL_TARGET":placement="";deployment="";info="Placement cancelled";break;
            case "DEPLOY_TYPE":if(state!=null&&state.phase.equals("PLAY")&&GameCosts.unit(arg)!=null){
                deployment=deployment.equals(arg)?"":arg;placement="";
                info=deployment.isEmpty()?"Deployment cancelled":"Tap a free tile: new "+arg+" will deploy there after training";
            }break;
            case "CANCEL_DEPLOY":deployment="";info="Deployment cancelled";break;
            case "CONFIRM_TRAIN_AT":confirmTrainAt(arg);break;
            case "TRAIN":if(Arrays.asList(GameCore.TROOPS).contains(arg))requestPurchasePrompt("TRAIN",arg,-1,-1);break;
            case "CONFIRM_BUILD":confirmBuild(arg);break;
            case "CONFIRM_TRAIN":if(GameCosts.unit(arg)!=null)command("TRAIN|"+arg);break;
            case "CONFIRM_UPGRADE_BUILD":try{int id=Integer.parseInt(arg);if(selectedBuilding==id)command("UPGRADE|"+id);}catch(Exception ignored){}break;
            case "CONFIRM_UPGRADE_UNIT":try{int id=Integer.parseInt(arg);if(selectedUnit==id)command("UPGRADE_UNIT|"+id);}catch(Exception ignored){}break;
            case "UPGRADE":if(selectedBuilding>=0)requestPurchasePrompt("UPGRADE_BUILD",""+selectedBuilding,-1,-1);
                else if(selectedUnit>=0)requestPurchasePrompt("UPGRADE_UNIT",""+selectedUnit,-1,-1);
                else toast("Select one of your buildings or units first");break;
            case "AI_TAKEOVER":if(amHost())takeoverDialog();break;
            case "TAB":try{int n=Integer.parseInt(arg);if(n>=0&&n<3){tab=n;placement="";deployment="";}}catch(Exception ignored){}break;
            case "SETTING":try{int n=Integer.parseInt(arg);if(n>=0&&n<=6)cycleSetting(n);}catch(Exception ignored){}break;
            case "SELECT_PLAYER":try{int n=Integer.parseInt(arg);if(n>=0&&n<6)selectedPlayer=n;}catch(Exception ignored){}break;
            case "TEAM":if(amHost()&&state!=null){GameCore.Player p=state.player(selectedPlayer);if(p!=null)command("TEAM|"+p.id+"|"+((p.team+1)%6));}break;
            case "FACTION":if(amHost()&&state!=null){GameCore.Player p=state.player(selectedPlayer);if(p!=null)command("FACTION|"+p.id+"|"+((p.faction+1)%6));}break;
            case "LEGACY":leaveRoom();startActivity(new Intent(this,LegacyActivity.class));break;
            default:break;
        }
        if(view!=null)view.invalidate();
    }
    private final class AppWebView extends WebView {
        final IsoCamera camera=new IsoCamera();
        final HashMap<Integer,float[]> visualPositions=new HashMap<>();
        boolean loaded=false;
        AppWebView(Context ctx){super(ctx);
            setBackgroundColor(Color.rgb(7,20,35));
            WebSettings ws=getSettings();ws.setJavaScriptEnabled(true);ws.setDomStorageEnabled(true);
            ws.setAllowFileAccess(false);ws.setAllowContentAccess(false);
            ws.setSupportZoom(false);ws.setBuiltInZoomControls(false);
            setWebChromeClient(new WebChromeClient());
            addJavascriptInterface(new NativeActions(),"OrefNative");
            final WebViewAssetLoader loader=new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/",new WebViewAssetLoader.AssetsPathHandler(ctx)).build();
            setWebViewClient(new WebViewClientCompat(){
                @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest request){
                    return loader.shouldInterceptRequest(request.getUrl());
                }
                @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest request){
                    return !request.getUrl().toString().startsWith("https://appassets.androidplatform.net/assets/www/");
                }
                @Override public void onPageFinished(WebView v,String url){loaded=true;publish();}
            });
            loadUrl("https://appassets.androidplatform.net/assets/www/index.html");
        }
        @Override public void invalidate(){super.invalidate();if(loaded&&Looper.myLooper()==Looper.getMainLooper())publish();}
    }
}
