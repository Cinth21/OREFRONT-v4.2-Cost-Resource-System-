import com.student.orefront.GameCore;
import com.student.orefront.GameCosts;

/** v4.2 authoritative price, affordability, build/training/upgrade timing and network state tests. */
public final class CostSystemTest {
    static void check(boolean ok,String description){if(!ok)throw new AssertionError(description);}
    public static void main(String[] args){
        GameCore w=new GameCore();
        w.addHuman("Commander","cost-test-0");w.addHuman("Opponent","cost-test-1");
        w.setReady(0,true);w.setReady(1,true);w.setConfig("MODE","1v1");
        check(w.start(),"start deterministic test without AI opponents");
        GameCore.Player me=w.player(0);
        check(GameCosts.buildings().size()==7,"all seven building prices declared centrally");
        check(GameCosts.units().size()==4,"all four troop/hero prices declared centrally");
        for(String name:GameCore.BUILDINGS)check(GameCosts.building(name)!=null,"building present: "+name);
        for(String name:GameCore.TROOPS)check(GameCosts.unit(name)!=null,"troop present: "+name);
        GameCosts.Cost mine=GameCosts.building("MINE").cost;
        int beforeGold=me.gold,beforeOil=me.oil,beforeIron=me.iron,beforeEnergy=me.energy;
        check(w.build(0,"MINE",3,2),"mine construction ordered");
        check(me.gold==beforeGold-mine.gold&&me.oil==beforeOil-mine.oil&&me.iron==beforeIron-mine.iron&&me.energy==beforeEnergy-mine.energy,"deducts all four exact costs once");
        check(w.buildings.get(0).remainingTicks==mine.seconds*2,"build timer authoritative");
        check(!w.build(0,"MINE",3,2),"occupied tile denied");
        check(me.gold==beforeGold-mine.gold,"rejected duplicate did not deduct again");
        for(int i=0;i<4;i++)w.tick();
        GameCore mirror=GameCore.decode(w.encode());
        check(mirror.buildings.get(0).remainingTicks==w.buildings.get(0).remainingTicks,"construction timer replicates in LAN snapshot");
        me.gold=0;me.oil=0;me.iron=0;me.energy=0;
        String missing=mine.missing(me);
        check(missing.contains("Gold")&&missing.contains("Oil")&&missing.contains("Iron")&&missing.contains("Energy"),"missing resource details names all four types");
        check(!w.build(0,"GENERATOR",2,3),"cannot build without resources");
        check(me.gold==0&&me.oil==0&&me.iron==0&&me.energy==0,"denied purchase never creates negative balances");
        me.gold=3000;me.oil=3000;me.iron=3000;me.energy=3000;
        check(w.build(0,"BARRACKS",2,3),"barracks placed");
        check(!w.recruit(0,"SOLDIER"),"cannot recruit before construction complete");
        for(int i=0;i<GameCosts.building("BARRACKS").cost.seconds*2;i++)w.tick();
        check(w.recruit(0,"SOLDIER"),"training starts after barracks completed");
        check(w.trainings.size()==1&&w.units.isEmpty(),"soldier appears only after training timer");
        String network=w.encode();GameCore copied=GameCore.decode(network);
        check(copied.trainings.size()==1&&copied.trainings.get(0).remainingTicks==w.trainings.get(0).remainingTicks,"training queue serialized to LAN clients");
        for(int i=0;i<GameCosts.unit("SOLDIER").cost.seconds*2;i++)w.tick();
        check(w.trainings.isEmpty()&&w.units.size()==1,"trained soldier deployed");
        GameCore.Unit soldier=w.units.get(0);check(soldier.level==1,"unit starts at level 1");
        check(w.upgradeUnit(0,soldier.id),"unit upgrade purchased");
        check(!w.upgradeUnit(0,soldier.id),"cannot buy upgrade twice while in progress");
        for(int i=0;i<GameCosts.unitUpgrade(1).seconds*2;i++)w.tick();
        check(soldier.level==2&&soldier.hp==77,"unit upgrade applies HP and level at completion");
        GameCore.Building barracks=w.buildings.stream().filter(b->b.type.equals("BARRACKS")).findFirst().get();
        check(w.upgrade(0,barracks.id),"building upgrade purchased");
        check(!w.upgrade(0,barracks.id),"duplicate building upgrade blocked");
        for(int i=0;i<GameCosts.buildingUpgrade(1).seconds*2;i++)w.tick();
        check(barracks.level==2&&barracks.hp==180,"building upgrade applies 70 HP only on completion");
        check(GameCosts.buildingUpgrade(3)==null&&GameCosts.unitUpgrade(3)==null,"level 3 maximum enforced");
        GameCore finalMirror=GameCore.decode(w.encode());
        check(finalMirror.buildings.stream().anyMatch(b->b.id==barracks.id&&b.level==2),"building upgrade replicates");
        check(finalMirror.units.stream().anyMatch(u->u.id==soldier.id&&u.level==2),"unit upgrade replicates");
        System.out.println("PASS: complete cost catalog, affordability, no double-charge, timed build/training, building/unit upgrades, LAN state encoding");
    }
}
