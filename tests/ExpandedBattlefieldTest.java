import com.student.orefront.GameCore;
import com.student.orefront.GameCosts;
import java.util.*;

/** v4.4 rules / compatibility checks. No emulator or physical LAN claims. */
public final class ExpandedBattlefieldTest {
    static void ok(boolean condition,String reason){if(!condition)throw new AssertionError(reason);}
    static int[] emptyNear(GameCore w,int owner,String type){
        GameCore.Player p=w.player(owner);
        for(int radius=1;radius<=4;radius++)for(int x=p.baseX-radius;x<=p.baseX+radius;x++)
            for(int y=p.baseY-radius;y<=p.baseY+radius;y++)
                if(w.canBuildAt(owner,type,x,y))return new int[]{x,y};
        throw new AssertionError("No build location for "+type);
    }
    static void buildReady(GameCore w,int owner,String name){
        int[] loc=emptyNear(w,owner,name);
        ok(w.build(owner,name,loc[0],loc[1]),"build "+name);
        for(int i=0;i<GameCosts.building(name).cost.seconds*2;i++)w.tick();
    }
    public static void main(String[] args){
        ok(GameCore.W==48&&GameCore.H==32,"expanded map dimensions");
        GameCore w=new GameCore();w.addOfflineAI(5,0);
        ok(w.players.size()==6,"six spawn slots");
        HashSet<String> bases=new HashSet<>();
        for(GameCore.Player p:w.players.values()){
            ok(!w.rock[p.baseX][p.baseY],"unblocked spawn "+p.id);
            ok(bases.add(p.baseX+","+p.baseY),"unique bases");
            for(GameCore.Player q:w.players.values())if(p.id!=q.id)
                ok(Math.abs(p.baseX-q.baseX)+Math.abs(p.baseY-q.baseY)>=19,"base spacing");
            int[] step=w.nextStep(w.player(0).baseX,w.player(0).baseY,p.baseX,p.baseY);
            if(p.id!=0)ok(step[0]!=w.player(0).baseX||step[1]!=w.player(0).baseY,"spawn route "+p.id);
        }
        // Test manually operated player without AI, so orders are not overwritten.
        GameCore g=new GameCore();g.addHuman("A","token-A");g.addHuman("B","token-B");
        g.setReady(0,true);g.setReady(1,true);g.setConfig("MODE","1v1");ok(g.start(),"match start");
        GameCore.Player me=g.player(0);
        me.gold=me.oil=me.iron=me.energy=5000;
        ok(!g.recruit(0,"HERO"),"hero must have operational Barracks");
        buildReady(g,0,"BARRACKS");
        ok(g.recruit(0,"HERO"),"hero unlock after Barracks complete");
        ok(!g.recruit(0,"HERO"),"only one queued hero");
        ok(g.recruit(0,"SOLDIER"),"soldier unlocked");
        for(int i=0;i<GameCosts.unit("HERO").cost.seconds*2;i++)g.tick();
        ok(g.units.stream().anyMatch(u->u.type.equals("HERO")),"hero trained");
        GameCore.Unit soldier=g.units.stream().filter(u->u.type.equals("SOLDIER")).findFirst().get();
        ok("AUTO".equals(soldier.order),"new soldier auto-assaults");
        ok(!g.move(1,soldier.id,12,12),"cannot control opponent unit");
        ok(g.move(0,soldier.id,12,12)&&"MOVE".equals(soldier.order),"manual move override");
        int x=soldier.x,y=soldier.y;
        for(int i=0;i<4;i++)g.tick();
        ok(Math.abs(soldier.x-x)+Math.abs(soldier.y-y)<=1,"ground travel rate slows long advances");
        ok(g.unitOrder(0,soldier.id,"HOLD"),"hold order");
        x=soldier.x;y=soldier.y;for(int i=0;i<12;i++)g.tick();
        ok(soldier.x==x&&soldier.y==y,"hold stops movement");
        ok(g.unitOrder(0,soldier.id,"AUTO"),"resume auto assault");
        ok(g.attack(0,soldier.id,g.player(1).baseX,g.player(1).baseY),"attack enemy base order");
        ok(!g.attack(0,soldier.id,g.player(0).baseX,g.player(0).baseY),"can't attack friendly base");
        String wire=g.encode();GameCore copy=GameCore.decode(wire);
        ok("ATTACK".equals(copy.units.stream().filter(u->u.id==soldier.id).findFirst().get().order),"unit order synchronized");
        ok(copy.sectors.size()==9&&copy.rock.length==48,"large-map snapshot");
        buildReady(g,0,"FACTORY");ok(g.recruit(0,"TANK"),"factory unlocks tanks");
        buildReady(g,0,"AIRFIELD");ok(g.recruit(0,"AIRCRAFT"),"airfield unlocks aircraft");
        System.out.println("PASS: v4.4 map 48x32, six spawns, paths, barracks/hero/factory/airfield unlocks, player orders, slower travel, snapshot");
    }
}
