package com.student.orefront;
import org.json.JSONArray;
import org.json.JSONObject;

/** Read-only game -> WebGL view model. Does not modify network or simulation. */
public final class SnapshotCodec {
    private SnapshotCodec(){}
    private static JSONObject costJSON(GameCosts.Cost c)throws Exception {
        return new JSONObject().put("gold",c.gold).put("oil",c.oil).put("iron",c.iron)
            .put("energy",c.energy).put("seconds",c.seconds);
    }
    private static JSONObject itemJSON(GameCosts.Item i)throws Exception {
        return new JSONObject().put("name",i.name).put("description",i.description)
            .put("ability",i.ability).put("prerequisite",i.prerequisite)
            .put("hp",i.hp).put("damage",i.damage).put("cost",costJSON(i.cost));
    }
    public static JSONObject toJSON(GameCore w)throws Exception {
        JSONObject out=new JSONObject();
        out.put("W",GameCore.W).put("H",GameCore.H).put("phase",w.phase)
            .put("mode",w.mode).put("roomCode",w.roomCode).put("map",w.map)
            .put("elapsedTicks",w.elapsedTicks).put("matchMinutes",w.matchMinutes)
            .put("startResources",w.startResources).put("aiDifficulty",w.aiDifficulty)
            .put("botCount",w.botCount).put("maxPlayers",w.maxPlayers)
            .put("winningTeam",w.winningTeam).put("result",w.result)
            .put("lastEvent",w.lastEvent).put("revision",w.revision);
        JSONArray rock=new JSONArray();for(int x=0;x<GameCore.W;x++)for(int y=0;y<GameCore.H;y++)if(w.rock[x][y])rock.put(x+GameCore.W*y);
        out.put("rock",rock);
        JSONArray players=new JSONArray();for(GameCore.Player p:w.players.values()){
            JSONObject a=new JSONObject().put("id",p.id).put("name",p.name)
                .put("team",p.team).put("faction",p.faction).put("baseX",p.baseX).put("baseY",p.baseY)
                .put("baseHP",p.baseHP).put("gold",p.gold).put("oil",p.oil).put("iron",p.iron)
                .put("energy",p.energy).put("score",p.score).put("ready",p.ready)
                .put("connected",p.connected).put("ai",p.ai).put("bot",p.bot);
            players.put(a);
        }
        out.put("players",players);
        JSONArray buildings=new JSONArray();for(GameCore.Building b:w.buildings)buildings.put(new JSONObject()
            .put("id",b.id).put("owner",b.owner).put("x",b.x).put("y",b.y)
            .put("type",b.type).put("hp",b.hp).put("level",b.level)
            .put("remainingTicks",b.remainingTicks).put("upgradeTicks",b.upgradeTicks));
        out.put("buildings",buildings);
        JSONArray units=new JSONArray();for(GameCore.Unit u:w.units)units.put(new JSONObject()
            .put("id",u.id).put("owner",u.owner).put("x",u.x).put("y",u.y)
            .put("tx",u.tx).put("ty",u.ty).put("type",u.type).put("hp",u.hp).put("cd",u.cd)
            .put("level",u.level).put("order",u.order).put("upgradeTicks",u.upgradeTicks));
        out.put("units",units);
        JSONArray trainings=new JSONArray();for(GameCore.Training t:w.trainings)trainings.put(new JSONObject()
            .put("id",t.id).put("owner",t.owner).put("type",t.type)
            .put("x",t.x).put("y",t.y).put("tx",t.tx).put("ty",t.ty).put("remainingTicks",t.remainingTicks));
        out.put("trainings",trainings);
        JSONObject catalog=new JSONObject();
        JSONObject buildCatalog=new JSONObject(),unitCatalog=new JSONObject();
        for(java.util.Map.Entry<String,GameCosts.Item> e:GameCosts.buildings().entrySet())buildCatalog.put(e.getKey(),itemJSON(e.getValue()));
        for(java.util.Map.Entry<String,GameCosts.Item> e:GameCosts.units().entrySet())unitCatalog.put(e.getKey(),itemJSON(e.getValue()));
        catalog.put("buildings",buildCatalog).put("units",unitCatalog);
        JSONObject bUp=new JSONObject(),uUp=new JSONObject();
        for(int level=1;level<3;level++){
            bUp.put(""+level,costJSON(GameCosts.buildingUpgrade(level)));
            uUp.put(""+level,costJSON(GameCosts.unitUpgrade(level)));
        }
        catalog.put("buildingUpgrades",bUp).put("unitUpgrades",uUp);
        out.put("catalog",catalog);
        JSONArray sectors=new JSONArray();for(GameCore.Sector s:w.sectors)sectors.put(new JSONObject()
            .put("x",s.x).put("y",s.y).put("owner",s.owner));
        out.put("sectors",sectors);
        return out;
    }
}
